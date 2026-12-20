const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { test } = require("node:test");
const ts = require("typescript");

function load(path, imports = {}) {
  const code = readFileSync(join(__dirname, "..", path), "utf8");
  const result = ts.transpileModule(code, { compilerOptions: { module: ts.ModuleKind.CommonJS } });
  const module = { exports: {} };
  new Function("require", "module", "exports", result.outputText)(
    id => {
      if (!Object.hasOwn(imports, id)) throw Error("Unexpected import: " + id);
      return imports[id];
    },
    module,
    module.exports,
  );
  return module.exports;
}
const { DriverInviteFlow } = load("src/lib/driver-invite-flow.ts");
const person = { name: "Pessoa Teste", email: "pessoa@example.invalid" };
const seed = { codes: ["FICTICIO"], expiresAt: "2026-12-22T12:00:00.000Z" };
const reviewed = (recipient = person) => ({
  recipient,
  from: "TMJ QA",
  subject: "Convite Motorista",
  parts: [{ kind: "code", value: "FICTICIO" }],
  stores: [],
  canSend: true,
  reviewToken: "mock-review",
});
const sent = { status: "sent", sentAt: "2026-12-20T15:00:00.000Z" };
const fixture = overrides => ({
  mode: async () => "invite_only",
  issue: async () => seed,
  review: async () => reviewed(),
  send: async () => sent,
  ...overrides,
});

test("GET ausente, perfil OFF ou cadastro pausado/aberto não expõe emissão", async () => {
  for (const mode of ["unavailable", "paused", "open", null]) {
    const flow = new DriverInviteFlow(fixture({
      mode: async () => { if (mode) return mode; throw Error("offline"); },
      issue: () => assert.fail("não deve emitir"),
      send: () => assert.fail("não deve enviar"),
    }));
    await flow.check();
    assert.equal(flow.getSnapshot().step, mode === "paused" || mode === "open" ? "inactive" : "unavailable");
    await flow.issueFor(person);
    await flow.confirm();
  }
});

test("envio depende da revisão; dois cliques em cada ação geram só uma emissão e um pedido", async () => {
  const calls = [];
  const flow = new DriverInviteFlow(fixture({
    issue: async () => { calls.push("issue"); return seed; },
    review: async draft => { calls.push(["review", draft]); return reviewed(); },
    send: async (draft, token) => { calls.push(["send", draft, token]); return sent; },
  }));
  await flow.check();
  await flow.confirm();
  const draft = { ...person, code: "FICTICIO" };
  const dirty = { name: " " + person.name, email: person.email + " " };
  await Promise.all([flow.issueFor(dirty), flow.issueFor(dirty)]);
  assert.deepEqual(calls, ["issue", ["review", draft]]);
  assert.equal(flow.getSnapshot().step, "reviewed");
  await Promise.all([flow.confirm(), flow.confirm()]);
  await flow.confirm();
  assert.deepEqual(calls, ["issue", ["review", draft], ["send", draft, "mock-review"]]);
  assert.deepEqual(flow.getSnapshot(), { step: "accepted" });
});

test("flag de e-mail OFF ou revisão sem autorização impede confirmação", async () => {
  for (const blocked of [
    { ...reviewed(), canSend: false, reviewToken: null },
    { ...reviewed(), reviewToken: null },
  ]) {
    let issued = 0;
    const flow = new DriverInviteFlow(fixture({
      issue: async () => { issued++; return seed; },
      review: async () => blocked,
      send: () => assert.fail("não deve enviar"),
    }));
    await flow.check();
    await flow.issueFor(person);
    assert.equal(flow.getSnapshot().step, "reviewed");
    await flow.confirm();
    await flow.retryReview();
    assert.equal(issued, 1);
  }
});

test("revisão inválida, falha ou divergência mantém o código já emitido para nova revisão", async () => {
  let issued = 0;
  let calls = 0;
  const flow = new DriverInviteFlow(fixture({
    issue: async () => { issued++; return seed; },
    review: async ({ code }) => {
      assert.equal(code, seed.codes[0]);
      if (++calls === 1) throw Error("resposta ausente");
      if (calls === 2) return reviewed({ ...person, email: "outro@example.invalid" });
      return reviewed();
    },
    send: () => assert.fail("não deve enviar"),
  }));
  await flow.check();
  await flow.issueFor(person);
  assert.equal(flow.getSnapshot().step, "review_failed");
  await flow.confirm();
  await flow.retryReview();
  assert.equal(flow.getSnapshot().step, "review_failed");
  await flow.retryReview();
  assert.equal(flow.getSnapshot().step, "reviewed");
  assert.equal(issued, 1);
});

test("falha na emissão ou confirmação não tenta gerar ou enviar novamente", async () => {
  let issued = 0;
  const flow1 = new DriverInviteFlow(fixture({
    issue: async () => { issued++; throw Error("resposta perdida"); },
    send: () => assert.fail("não deve enviar"),
  }));
  await flow1.check();
  await flow1.issueFor(person);
  await flow1.issueFor(person);
  assert.equal(issued, 1);
  assert.equal(flow1.getSnapshot().step, "issue_unconfirmed");

  let sends = 0;
  const flow2 = new DriverInviteFlow(fixture({
    send: async () => { sends++; throw Error("retorno do SMTP ausente"); },
  }));
  await flow2.check();
  await flow2.issueFor(person);
  await flow2.confirm();
  await flow2.confirm();
  assert.deepEqual(flow2.getSnapshot(), { step: "send_unconfirmed" });
  assert.equal(sends, 1);
});

test("cliente usa exclusivamente as rotas Motorista e emite quantidade um", async () => {
  const calls = [];
  class AdminApiError extends Error { constructor(status) { super("fake"); this.status = status; } }
  const responses = [{ role: "driver", mode: "invite_only" }, seed, reviewed(), sent];
  const { driverInviteApi } = load("src/services/admin-driver-invite-service.ts", {
    "@/services/admin-content-service": {
      AdminApiError,
      async fetchAdminJson(url, options) {
        calls.push({ url, method: options?.method || "GET", data: options?.body ? JSON.parse(options.body) : null });
        if (responses.length === 0) throw new AdminApiError(404);
        return { data: responses.shift() };
      },
    },
  });
  const draft = { ...person, code: "FICTICIO" };
  assert.equal(await driverInviteApi.mode(), "invite_only");
  await driverInviteApi.issue();
  await driverInviteApi.review(draft);
  await driverInviteApi.send(draft, "mock-review");
  assert.equal(await driverInviteApi.mode(), "unavailable");
  assert.deepEqual(calls, [
    { url: "/admin/registration/driver", method: "GET", data: null },
    { url: "/admin/registration/driver/invites", method: "POST", data: { quantity: 1 } },
    { url: "/admin/registration/driver/invite-email/preview", method: "POST", data: draft },
    { url: "/admin/registration/driver/invite-email/send", method: "POST", data: { ...draft, reviewToken: "mock-review" } },
    { url: "/admin/registration/driver", method: "GET", data: null },
  ]);
});
