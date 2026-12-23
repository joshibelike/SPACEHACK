import test from "node:test";
import assert from "node:assert/strict";
import apply from "./api/apply.js";
test("applications", async (t) => {
  process.env.TELEGRAM_BOT_TOKEN = "fake";
  process.env.TELEGRAM_CHAT_ID = "123";
  let sent;
  t.mock.method(global, "fetch", async (url, options) => {
    assert.equal(url, "https://api.telegram.org/botfake/sendMessage");
    sent = JSON.parse(options.body);
    return Response.json({ ok: true });
  });
  async function send(body) {
    const res = { end() {} };
    await apply(
      {
        headers: { "content-type": "application/json" },
        method: "POST",
        socket: {},
        body,
      },
      res,
    );
    return res.statusCode;
  }
  const body = {
    name: "Иван",
    contact: "@username",
    details: "Сделать новый сайт",
    type: "project",
  };
  assert.equal(await send({ ...body, contact: "abc" }), 400);
  assert.equal(await send(body), 200);
  assert.equal(sent.chat_id, "123");
  assert.ok(sent.text.includes(body.details));
  body.type = "join";
  assert.equal(await send(body), 400);
  assert.equal(
    await send({ ...body, role: "UX", url: "https://example.org" }),
    200,
  );
  assert.ok(sent.text.includes("UX"));
  global.fetch = async () => Response.json({ ok: false });
  assert.equal(await send(bodyWithRole()), 502);
  function bodyWithRole() {
    return { ...body, role: "UX", url: "https://example.org" };
  }
  delete process.env.TELEGRAM_BOT_TOKEN;
  assert.equal(await send(bodyWithRole()), 503);
});
