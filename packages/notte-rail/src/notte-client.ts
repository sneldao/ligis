import { RailError } from "@ligis/procurement";

type FetchLike = typeof fetch;

export interface StartSessionOptions {
  persist?: boolean;
  profileId?: string;
  proxies?: boolean;
  maxDurationMinutes?: number;
  idleTimeoutMinutes?: number;
  solveCaptchas?: boolean;
}

export interface NotteSession {
  session_id: string;
  status?: string;
  viewer_url?: string;
  [key: string]: unknown;
}

export interface NotteExecuteResult {
  success?: boolean;
  message?: string;
  [key: string]: unknown;
}

export interface NotteObserveResult {
  space?: unknown;
  actions?: unknown[];
  [key: string]: unknown;
}

export interface NotteScrapeResult {
  markdown?: string;
  data?: unknown;
  [key: string]: unknown;
}

export interface NotteClientOptions {
  apiKey: string;
  baseUrl?: string;
  fetch?: FetchLike;
}

/** Zero-dep REST client for api.notte.cc (cloud browser sessions). */
export class NotteRestClient {
  private baseUrl: string;
  private f: FetchLike;

  constructor(private opts: NotteClientOptions) {
    this.baseUrl = opts.baseUrl ?? "https://api.notte.cc";
    this.f = opts.fetch ?? fetch;
  }

  private async api(path: string, init: RequestInit = {}): Promise<unknown> {
    const res = await this.f(`${this.baseUrl}${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${this.opts.apiKey}`,
        "Content-Type": "application/json",
        ...(init.headers ?? {}),
      },
    });
    const body = res.status === 204 ? null : await res.json().catch(() => null);
    if (!res.ok) {
      const msg =
        (body as { detail?: string; message?: string } | null)?.detail ??
        (body as { message?: string } | null)?.message ??
        `http_${res.status}`;
      throw new RailError(
        `notte ${path} failed: ${res.status} ${msg}`,
        msg,
        res.status,
      );
    }
    return body;
  }

  async startSession(opts: StartSessionOptions = {}): Promise<NotteSession> {
    // Notte's REST schema is strict snake_case; unknown camelCase fields 422.
    const payload: Record<string, unknown> = {};
    if (opts.profileId !== undefined) {
      payload.profile = { id: opts.profileId, persist: opts.persist ?? false };
    }
    if (opts.proxies !== undefined) payload.proxies = opts.proxies;
    if (opts.maxDurationMinutes !== undefined)
      payload.max_duration_minutes = opts.maxDurationMinutes;
    if (opts.idleTimeoutMinutes !== undefined)
      payload.idle_timeout_minutes = opts.idleTimeoutMinutes;
    if (opts.solveCaptchas !== undefined)
      payload.solve_captchas = opts.solveCaptchas;
    return (await this.api("/sessions/start", {
      method: "POST",
      body: JSON.stringify(payload),
    })) as NotteSession;
  }

  async stopSession(sessionId: string): Promise<void> {
    try {
      await this.api(`/sessions/${sessionId}/stop`, { method: "DELETE" });
    } catch (err) {
      // Already closed / gone is a clean stop.
      if (err instanceof RailError && err.status === 404) return;
      throw err;
    }
  }

  async execute(
    sessionId: string,
    action: Record<string, unknown>,
  ): Promise<NotteExecuteResult> {
    return (await this.api(`/sessions/${sessionId}/page/execute`, {
      method: "POST",
      body: JSON.stringify(action),
    })) as NotteExecuteResult;
  }

  async observe(
    sessionId: string,
    body: Record<string, unknown> = {},
  ): Promise<NotteObserveResult> {
    return (await this.api(`/sessions/${sessionId}/page/observe`, {
      method: "POST",
      body: JSON.stringify(body),
    })) as NotteObserveResult;
  }

  async scrape(
    sessionId: string,
    body: Record<string, unknown> = {},
  ): Promise<NotteScrapeResult> {
    return (await this.api(`/sessions/${sessionId}/page/scrape`, {
      method: "POST",
      body: JSON.stringify(body),
    })) as NotteScrapeResult;
  }

  async check(
    sessionId: string,
    question: string,
  ): Promise<{ probability: number; answer?: string }> {
    return (await this.api(`/sessions/${sessionId}/page/check`, {
      method: "POST",
      body: JSON.stringify({ question }),
    })) as { probability: number; answer?: string };
  }

  async createProfile(name: string): Promise<{ profile_id: string }> {
    return (await this.api("/profiles/create", {
      method: "POST",
      body: JSON.stringify({ name }),
    })) as { profile_id: string };
  }

  async getProfile(profileId: string): Promise<{ profile_id: string }> {
    return (await this.api(`/profiles/${profileId}`)) as {
      profile_id: string;
    };
  }

  async listSessions(): Promise<{ items: NotteSession[] }> {
    return (await this.api("/sessions?page=1&page_size=10")) as {
      items: NotteSession[];
    };
  }

  embedViewerUrl(viewerUrl: string): string {
    const sep = viewerUrl.includes("?") ? "&" : "?";
    return `${viewerUrl}${sep}mode=embed-minimal&interactive=1`;
  }
}
