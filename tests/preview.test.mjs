import assert from "node:assert/strict";
import { once } from "node:events";
import { test } from "node:test";
import { previewServer } from "../preview.mjs";

test("local preview forwards only same-origin contact submissions, without credentials", async t => {
  const calls = [];
  const server = previewServer(new Set(), async (url, options) => {
    calls.push({ url, options });
    return Response.json({ received: true }, { status: 201 });
  });
  server.listen(0, "127.0.0.1");
  t.after(() => server.close());
  await once(server, "listening");
  const origin = "http://127.0.0.1:" + server.address().port;
  const path = "/v1/public/contact";
  const post = (route, from, body = "{}") => fetch(origin + route, {
    method: "POST", body, headers: {
      origin: from, "content-type": "application/json", cookie: "local-only", authorization: "local-only",
    },
  });
  assert.equal((await post(path, "https://preview.invalid")).status, 403);
  assert.equal((await post("/v1/admin/auth/login", origin)).status, 405);
  assert.equal((await post(path, origin, "x".repeat(32769))).status, 413);
  assert.equal(calls.length, 0);
  const result = await post(path, origin);
  assert.equal(result.status, 201);
  assert.deepEqual(await result.json(), { received: true });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "https://api.qwapps.fyi/v1/public/contact");
  assert.deepEqual(calls[0].options.headers, { "content-type": "application/json" });
  assert.equal(calls[0].options.body.toString(), "{}");
});
