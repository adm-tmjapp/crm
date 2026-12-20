export type InviteRecipient = { name: string; email: string };
export type InviteDraft = InviteRecipient & { code: string };
export type InviteReview = {
  recipient: InviteRecipient;
  from: string;
  subject: string;
  parts: Array<{ kind: "text" | "code"; value: string } | { kind: "stores" }>;
  stores: Array<{ platform: "android" | "ios"; label: string; url: string | null }>;
  canSend: boolean;
  reason: string | null;
  reviewToken: string | null;
};

export type DriverInviteApi = {
  mode(): Promise<"invite_only" | "open" | "paused" | "unavailable">;
  issue(): Promise<{ codes: string[]; expiresAt: string }>;
  review(draft: InviteDraft): Promise<InviteReview>;
  send(draft: InviteDraft, reviewToken: string): Promise<{ status: "sent"; sentAt: string }>;
};

type Invite = { draft: InviteDraft; expiresAt: string };
export type FlowState =
  | { step: "checking" | "unavailable" | "ready" | "issuing" | "issue_unconfirmed" | "accepted" | "send_unconfirmed" }
  | { step: "inactive"; mode: "open" | "paused" }
  | { step: "reviewing" | "review_failed" | "sending"; invite: Invite }
  | { step: "reviewed"; invite: Invite; review: InviteReview };

export class DriverInviteFlow {
  private state: FlowState = { step: "checking" };
  private listeners = new Set<() => void>();
  private checking = false;

  constructor(private readonly api: DriverInviteApi) {}

  getSnapshot = () => this.state;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };

  private go(state: FlowState) {
    this.state = state;
    this.listeners.forEach(listener => listener());
  }

  async check() {
    if (this.checking || !["checking", "unavailable", "inactive"].includes(this.state.step)) return;
    this.checking = true;
    this.go({ step: "checking" });
    try {
      const mode = await this.api.mode();
      if (mode === "invite_only") this.go({ step: "ready" });
      else if (mode === "open" || mode === "paused") this.go({ step: "inactive", mode });
      else this.go({ step: "unavailable" });
    } catch {
      this.go({ step: "unavailable" });
    } finally {
      this.checking = false;
    }
  }

  async issueFor(recipient: InviteRecipient) {
    if (this.state.step !== "ready") return;
    const name = recipient.name.trim();
    const email = recipient.email.trim();
    if (!name || name.length > 100 || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return;

    // Set before awaiting, so a double click does not issue another invite.
    this.go({ step: "issuing" });
    let batch;
    try {
      batch = await this.api.issue();
      if (batch?.codes?.length !== 1 || !batch.codes[0] || !Number.isFinite(Date.parse(batch.expiresAt))) {
        throw new Error("Unexpected response from invitation issue");
      }
    } catch {
      this.go({ step: "issue_unconfirmed" });
      return;
    }
    await this.review({ draft: { name, email, code: batch.codes[0] }, expiresAt: batch.expiresAt });
  }

  async retryReview() {
    const state = this.state;
    if (state.step !== "review_failed" && !(state.step === "reviewed" && (!state.review.canSend || !state.review.reviewToken))) return;
    await this.review(state.invite);
  }

  private async review(invite: Invite) {
    this.go({ step: "reviewing", invite });
    try {
      const review = await this.api.review(invite.draft);
      if (!review?.recipient || !Array.isArray(review.parts) || !Array.isArray(review.stores) ||
          review.recipient.name !== invite.draft.name ||
          review.recipient.email.toLowerCase() !== invite.draft.email.toLowerCase()) {
        throw new Error("Unexpected response from invitation review");
      }
      this.go({ step: "reviewed", invite, review });
    } catch {
      this.go({ step: "review_failed", invite });
    }
  }

  async confirm() {
    const state = this.state;
    if (state.step !== "reviewed" || !state.review.canSend || !state.review.reviewToken) return;
    // Server-side reservation also protects the same invite across clients.
    this.go({ step: "sending", invite: state.invite });
    try {
      const result = await this.api.send(state.invite.draft, state.review.reviewToken);
      if (result?.status !== "sent") throw new Error("Unconfirmed invitation send");
      this.go({ step: "accepted" });
    } catch {
      // Do not resend after any unconfirmed outcome, even a network timeout.
      this.go({ step: "send_unconfirmed" });
    }
  }
}
