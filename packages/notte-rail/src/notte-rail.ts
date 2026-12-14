import { randomUUID } from "node:crypto";
import {
  destinationFingerprint,
  RailError,
  type CreateTransferInput,
  type PayoutRail,
  type TransferHandle,
} from "@ligis/procurement";
import type { NotteRestClient, NotteSession } from "./notte-client.js";

/** The slice of the Notte client the rail drives — easy to stub in tests. */
export interface NotteBrowserDriver {
  startSession(opts?: {
    persist?: boolean;
    profileId?: string;
  }): Promise<NotteSession>;
  stopSession(sessionId: string): Promise<void>;
  check(
    sessionId: string,
    question: string,
  ): Promise<{ probability: number; answer?: string }>;
  execute?(
    sessionId: string,
    action: Record<string, unknown>,
  ): Promise<unknown>;
  observe?(sessionId: string, body?: Record<string, unknown>): Promise<unknown>;
  scrape?(sessionId: string, body?: Record<string, unknown>): Promise<unknown>;
  embedViewerUrl?(viewerUrl: string): string;
}

export interface DestinationDetails {
  fingerprint: string;
  accountNumber?: string;
  routingNumber?: string;
  iban?: string;
  payeeName?: string;
}

export interface PortalBinding {
  portalUrl: string;
  profileId?: string;
  /** Reads live payee/bank details from the portal DOM before any payment. */
  readDestination: (
    sessionId: string,
    driver: NotteBrowserDriver,
  ) => Promise<DestinationDetails>;
  /** Drives the portal's payment flow; returns a yes/no question the page
   *  can be independently checked against afterwards. */
  submitPayment: (
    sessionId: string,
    input: CreateTransferInput,
    driver: NotteBrowserDriver,
  ) => Promise<{ confirmationQuestion: string; referenceId?: string }>;
  minConfirmProbability?: number;
}

export interface BrowserTransferEvidence {
  sessionId: string;
  viewerUrl?: string;
  embedUrl?: string;
  confirmationProbability: number;
  portalUrl: string;
  verifiedAt: string;
}

interface BrowserTransfer {
  id: string;
  requestId: string;
  beneficiaryId: string;
  amount: { amount: number; currency: string };
  reference: string;
  reason: string;
  status: string;
  evidence?: BrowserTransferEvidence;
}

export interface NotteRailHooks {
  /** Fires right after a session is live, before any portal interaction —
   *  e.g. to hand a live viewer URL to a presenter during stage demos. */
  onSessionReady?: (
    session: NotteSession,
    phase: "read" | "submit",
  ) => void | Promise<void>;
  /** Fires right before the session is stopped — e.g. a hold so a live
   *  confirmation page stays visible before cleanup. */
  onBeforeStop?: (
    session: NotteSession,
    phase: "read" | "submit",
  ) => void | Promise<void>;
}

function defaultEmbed(u: string): string {
  return `${u}${u.includes("?") ? "&" : "?"}mode=embed-minimal&interactive=1`;
}

/**
 * PayoutRail over Notte cloud-browser sessions. Pays through a real web
 * portal, then independently verifies the confirmation page with
 * `driver.check`. An unverified confirmation throws a non-definite RailError
 * (502-ish) so the ProcurementExecutor marks the attempt UNKNOWN and refuses
 * to blind-retry.
 */
export class NotteBrowserRail implements PayoutRail {
  private driver: NotteBrowserDriver;
  private transfers = new Map<string, BrowserTransfer>();
  private byRequestId = new Map<string, string>();
  private balances = new Map<string, number>();
  private portals = new Map<string, PortalBinding>();

  constructor(
    client: NotteRestClient | NotteBrowserDriver,
    initialBalances: Record<string, number> = {},
    portals?: Map<string, PortalBinding>,
    private hooks?: NotteRailHooks,
  ) {
    this.driver = client;
    for (const [cur, amt] of Object.entries(initialBalances)) {
      this.balances.set(cur, amt);
    }
    if (portals) for (const [k, v] of portals) this.portals.set(k, v);
  }

  registerPortal(beneficiaryId: string, binding: PortalBinding): void {
    this.portals.set(beneficiaryId, binding);
  }

  private portal(beneficiaryId: string): PortalBinding {
    const b = this.portals.get(beneficiaryId);
    if (!b) {
      throw new RailError("beneficiary not found", "not_found", 404);
    }
    return b;
  }

  async getBeneficiaryFingerprint(beneficiaryId: string): Promise<string> {
    const binding = this.portal(beneficiaryId);
    const session = await this.driver.startSession({
      persist: false,
      profileId: binding.profileId,
    });
    try {
      await this.hooks?.onSessionReady?.(session, "read");
      const dest = await binding.readDestination(
        session.session_id,
        this.driver,
      );
      if (!dest?.fingerprint) {
        throw new RailError(
          "destination read returned no fingerprint",
          "destination_unverified",
        );
      }
      return dest.fingerprint;
    } catch (err) {
      if (err instanceof RailError) throw err;
      // Fail closed: an unreadable DOM means an unverifiable destination.
      throw new RailError(
        `destination read failed: ${(err as Error).message}`,
        "destination_unverified",
      );
    } finally {
      await this.driver.stopSession(session.session_id).catch(() => {});
    }
  }

  async createTransfer(input: CreateTransferInput): Promise<TransferHandle> {
    const existing = this.byRequestId.get(input.requestId);
    if (existing) {
      const prior = this.transfers.get(existing)!;
      const same =
        prior.beneficiaryId === input.beneficiaryId &&
        prior.amount.amount === input.amount.amount &&
        prior.amount.currency === input.amount.currency;
      if (!same) {
        throw new RailError(
          "request_id reused for a different operation",
          "duplicate_request_id",
          400,
        );
      }
      return this.handle(prior);
    }

    const binding = this.portal(input.beneficiaryId);
    const session = await this.driver.startSession({
      persist: false,
      profileId: binding.profileId,
    });
    const transfer: BrowserTransfer = {
      id: randomUUID(),
      requestId: input.requestId,
      beneficiaryId: input.beneficiaryId,
      amount: input.amount,
      reference: input.reference,
      reason: input.reason,
      status: "RECEIVED",
    };
    this.transfers.set(transfer.id, transfer);
    this.byRequestId.set(input.requestId, transfer.id);

    try {
      await this.hooks?.onSessionReady?.(session, "submit");
      const submitted = await binding.submitPayment(
        session.session_id,
        input,
        this.driver,
      );
      const check = await this.driver.check(
        session.session_id,
        submitted.confirmationQuestion,
      );
      const min = binding.minConfirmProbability ?? 0.5;
      if (check.probability < min) {
        // Not definite — the payment may have gone through. UNKNOWN at the
        // executor; never a blind retry.
        throw new RailError(
          `page confirmation unverified (probability ${check.probability} < ${min})`,
          "confirmation_unverified",
          502,
        );
      }
      const viewerUrl = session.viewer_url;
      const embed = this.driver.embedViewerUrl ?? defaultEmbed;
      transfer.status = "PAID";
      transfer.evidence = {
        sessionId: session.session_id,
        viewerUrl,
        embedUrl: viewerUrl ? embed(viewerUrl) : undefined,
        confirmationProbability: check.probability,
        portalUrl: binding.portalUrl,
        verifiedAt: new Date().toISOString(),
      };
      const balance = this.balances.get(input.amount.currency) ?? 0;
      this.balances.set(input.amount.currency, balance - input.amount.amount);
      return this.handle(transfer);
    } finally {
      await this.hooks?.onBeforeStop?.(session, "submit");
      await this.driver.stopSession(session.session_id).catch(() => {});
    }
  }

  async getTransfer(transferId: string): Promise<TransferHandle> {
    const t = this.transfers.get(transferId);
    if (!t) throw new RailError("transfer not found", "not_found");
    return this.handle(t);
  }

  async findByRequestId(requestId: string): Promise<TransferHandle | null> {
    const id = this.byRequestId.get(requestId);
    return id ? this.handle(this.transfers.get(id)!) : null;
  }

  async getBalance(currency: string): Promise<number> {
    return this.balances.get(currency) ?? 0;
  }

  getTransferEvidence(transferId: string): BrowserTransferEvidence | undefined {
    return this.transfers.get(transferId)?.evidence;
  }

  private handle(t: BrowserTransfer): TransferHandle {
    return { transferId: t.id, status: t.status };
  }
}

export { destinationFingerprint };
