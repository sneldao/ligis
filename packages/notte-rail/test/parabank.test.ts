import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  MemoryLedger,
  ProcurementExecutor,
  type PaymentRequest,
  type PurchaseOrder,
} from "@ligis/procurement";
import {
  BAY_POWER_LIGHT,
  NotteBrowserRail,
  createParabankPortalBinding,
  parabankPayeeFingerprint,
  type NotteBrowserDriver,
} from "../src/index.js";
import type { NotteSession } from "../src/notte-client.js";

const BILLPAY = "https://parabank.parasoft.com/parabank/billpay.htm";

interface StubState {
  registered: boolean;
  host: string;
  fills: Record<string, string>[];
  clicks: string[];
  checks: number;
  stops: number;
}

function parabankDriver(
  opts: { host?: string; loggedOut?: boolean } = {},
): NotteBrowserDriver & { state: StubState } {
  const state: StubState = {
    registered: !opts.loggedOut,
    host: opts.host ?? "parabank.parasoft.com",
    fills: [],
    clicks: [],
    checks: 0,
    stops: 0,
  };
  return {
    state,
    async startSession(): Promise<NotteSession> {
      return { session_id: "pb-sess", viewer_url: "https://v/x" };
    },
    async stopSession() {
      state.stops++;
    },
    async check() {
      state.checks++;
      return { probability: 0.95 };
    },
    async execute(_s, action) {
      const a = action as {
        type?: string;
        url?: string;
        selector?: string;
        value?: string;
      };
      if (a.type === "fill") state.fills.push({ [a.selector!]: a.value! });
      if (a.type === "click") {
        state.clicks.push(a.selector!);
        if (a.selector === 'input[value="Register"]') state.registered = true;
      }
      return { success: true };
    },
    async observe() {
      const billpay = {
        metadata: { url: `https://${state.host}/parabank/billpay.htm` },
        space: { elements: ["payee.name", "verifyAccount", "amount"] },
      };
      const login = {
        metadata: { url: `https://${state.host}/parabank/index.htm` },
        space: { elements: ["username", "password"] },
      };
      return state.registered ? billpay : login;
    },
    embedViewerUrl: (u) => `${u}?mode=embed-minimal&interactive=1`,
  };
}

async function world(
  driver: NotteBrowserDriver,
  opts?: { autoRegister?: boolean },
) {
  const rail = new NotteBrowserRail(driver, { USD: 500 });
  rail.registerPortal(
    "ben-elec",
    createParabankPortalBinding({
      payee: BAY_POWER_LIGHT,
      autoRegisterIfLoggedOut: opts?.autoRegister ?? true,
    }),
  );
  const ledger = new MemoryLedger();
  const order: PurchaseOrder = {
    orderId: "PO-ELEC",
    supplier: {
      supplierId: "sup-1",
      name: BAY_POWER_LIGHT.name,
      beneficiaryId: "ben-elec",
      destinationFingerprint: parabankPayeeFingerprint(BAY_POWER_LIGHT),
    },
    authorized: { amount: 42.5, currency: "USD" },
    priceTolerancePct: 5,
    purpose: "electric bill",
    expiresAt: "2099-01-01T00:00:00Z",
    mandateId: "m1",
  };
  await ledger.putOrder(order);
  await ledger.putMandate({
    mandateId: "m1",
    agentId: "agent-1",
    budget: { amount: 500, currency: "USD" },
    committed: 0,
  });
  const executor = new ProcurementExecutor({ ledger, rail });
  const req: PaymentRequest = {
    orderId: "PO-ELEC",
    invoiceRef: "INV-ELEC-1",
    amount: { amount: 42.5, currency: "USD" },
    destination: {
      beneficiaryId: "ben-elec",
      fingerprint: parabankPayeeFingerprint(BAY_POWER_LIGHT),
    },
    agentId: "agent-1",
  };
  return { rail, executor, req };
}

describe("createParabankPortalBinding", () => {
  it("fills all 9 bill-pay fields, clicks Send Payment, confirms -> PAID", async () => {
    const driver = parabankDriver();
    const { rail, executor, req } = await world(driver);
    const r = await executor.pay(req);
    assert.equal(r.decision.verdict, "GO");
    assert.equal(r.attempt?.state, "PAID");

    const s = driver.state;
    const filled = Object.assign({}, ...s.fills) as Record<string, string>;
    for (const name of [
      "payee.name",
      "payee.address.street",
      "payee.address.city",
      "payee.address.state",
      "payee.address.zipCode",
      "payee.phoneNumber",
      "payee.accountNumber",
      "verifyAccount",
      "amount",
    ]) {
      assert.ok(filled[`input[name="${name}"]`], `missing fill for ${name}`);
    }
    assert.equal(filled['input[name="payee.name"]'], "Bay Power & Light");
    assert.equal(filled['input[name="amount"]'], "42.50");
    assert.equal(filled['input[name="verifyAccount"]'], "556677");
    assert.ok(s.clicks.includes('input[value="Send Payment"]'));
    const ev = rail.getTransferEvidence(r.attempt!.transferId!);
    assert.equal(ev?.confirmationProbability, 0.95);
    assert.match(ev?.embedUrl ?? "", /mode=embed-minimal/);
  });

  it("phishing host drift -> readDestination throws -> STOP, zero fills/clicks", async () => {
    const driver = parabankDriver({ host: "evil-parabank.example" });
    const { executor, req } = await world(driver);
    const r = await executor.pay(req);
    assert.equal(r.decision.verdict, "STOP");
    assert.equal(r.executed, false);
    assert.equal(driver.state.fills.length, 0);
    assert.equal(driver.state.clicks.length, 0);
    assert.ok(
      r.decision.checks.some(
        (c) => c.id === "supplier-destination" && c.result === "fail",
      ),
    );
  });

  it("logged-out session auto-registers once, then pays cleanly", async () => {
    const driver = parabankDriver({ loggedOut: true });
    const { executor, req } = await world(driver);
    const r = await executor.pay(req);
    assert.equal(r.decision.verdict, "GO");
    assert.equal(r.attempt?.state, "PAID");
    assert.ok(driver.state.registered);
    assert.ok(driver.state.clicks.includes('input[value="Register"]'));
    assert.ok(driver.state.clicks.includes('input[value="Send Payment"]'));
  });
});
