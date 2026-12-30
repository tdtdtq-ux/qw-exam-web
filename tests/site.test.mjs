import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { productLinks } from "../catalog.js";
import { renderPages } from "../landing.mjs";
import { subjects } from "../subjects.mjs";
import { startQuiz } from "../practice.js";
import { publicFiles, versionAssets } from "../build.mjs";

const read = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const existingApps = JSON.parse(read("products.json")).apps;
const pages = renderPages(read("index.html"), existingApps);
const homepage = pages.get("index.html");
const contact = read("contact/index.html");

test("the Pages build publishes only website resources and includes all required assets", () => {
  const files = publicFiles();
  for (const file of files) {
    assert.ok(read(file).length > 0, file);
    assert.doesNotMatch(file, /(^|\/)(?:\.|tests\/|README|build\.mjs)/i);
  }
  for (const file of ["_headers", "index.html", "404.html", "contact/index.html", "contact/form.js",
    "privacy/index.html", "terms/index.html", "catalog.js", "home.js", "products.json", "styles.css", "practice.js", "showcase.css"]) {
    assert.ok(files.includes(file), file);
  }
});

test("new script versions bypass stale browser caches without changing product links", () => {
  const versions = new Map([["home.js", "site2"], ["showcase.css", "design2"]]);
  const html = versionAssets(homepage, versions);
  assert.ok(html.includes('src="/home.js?v=site2"'));
  assert.ok(html.includes('href="/showcase.css?v=design2"'));
  for (const app of existingApps) assert.ok(html.includes('href="/' + app.appSlug + '/"'));
  assert.equal(versionAssets(html, versions), html);
});

test("the build keeps website artwork separate from exam figures and private photos", t => {
  const prefix = join(tmpdir(), "qw-web-test-");
  const dir = mkdtempSync(prefix);
  t.after(() => {
    assert.ok(dir.startsWith(prefix) && dirname(dir) === dirname(prefix));
    rmSync(dir, { recursive: true, force: true });
  });
  writeFileSync(join(dir, "products.json"), JSON.stringify({ apps: [{ appSlug: "demo-a" }] }));
  const wanted = ["assets/hero.webp", "assets/about/logo.png"];
  const excluded = ["assets/.hidden/image.png", "assets/notes.txt", "questions/demo-b/private.png",
    "questions/demo-a/unit/figure-v1.webp", "questions/demo-a/x.jpg", "avatars/private.jpg"];
  for (const path of [...wanted, ...excluded]) {
    const file = join(dir, path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, "test");
  }
  const manifest = publicFiles(dir);
  for (const path of wanted) assert.ok(manifest.includes(path), path);
  for (const path of excluded) assert.ok(!manifest.includes(path), path);
});

test("only explicitly released store IDs yield store links", () => {
  assert.ok(existingApps.length);
  const preview = { appSlug: "practice", displayName: "Practice" };
  assert.deepEqual(productLinks(preview), [["Get support", "/contact/?app=practice"]]);
  const published = productLinks({ ...preview, iosAppStoreId: "12345678", androidPackage: "com.example.app" });
  assert.deepEqual(published.map(([, target]) => target), [
    "https://apps.apple.com/app/id12345678",
    "https://play.google.com/store/apps/details?id=com.example.app",
    "/contact/?app=practice",
  ]);
  assert.deepEqual(productLinks({ ...preview, iosAppStoreId: "123?debug=test", androidPackage: "bad/link" }), productLinks(preview));
  for (const app of existingApps) {
    assert.deepEqual(Object.keys(app).filter(k => !["appSlug", "displayName", "summary", "disclaimer", "sample", "iosAppStoreId", "androidPackage"].includes(k)), []);
  }
  assert.doesNotMatch(homepage, /apps\.apple\.com\/app\/id|play\.google\.com\/store\/apps\/details|\/contact\/\?app=/);
});

test("every internal navigation, policy, script and anchor target exists", () => {
  for (const path of [...pages.keys(), "refunds/index.html", "contact/index.html", "terms/index.html", "privacy/index.html", "404.html"]) {
    const html = pages.get(path) ?? read(path);
    for (const [, link] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
      const url = new URL(link, "https://qwapps.fyi/" + path);
      if (url.protocol === "mailto:") {
        assert.equal(url.pathname, "support@qwapps.fyi");
      } else if (url.origin === "https://qwapps.fyi") {
        const file = url.pathname.slice(1) + (url.pathname.endsWith("/") ? "index.html" : "");
        const target = pages.get(file) ?? read(file);
        if (url.hash) assert.ok(target.includes('id="' + url.hash.slice(1) + '"'), path + " missing " + link);
      } else {
        assert.equal(url.protocol, "https:");
      }
    }
    assert.doesNotMatch(html, /\sstyle=|<script(?![^>]*src=)|\son(?:click|submit)=/i);
  }
  const headers = read("_headers");
  assert.match(headers, /frame-ancestors 'none'/);
  assert.match(headers, /^  Strict-Transport-Security: max-age=2592000$/m);
  assert.match(headers, /connect-src 'self' https:\/\/api\.qwapps\.fyi/);
  assert.match(contact, /<form[^>]*method="post"/);
  assert.match(contact, /name="referrer" content="no-referrer"/);
});

class Element {
  constructor() {
    this.value = "";
    this.classList = new Set();
    this.classList.remove = (...keys) => keys.forEach(key => this.classList.delete(key));
    this.validity = { valid: true };
    this.events = {};
    this.options = [];
    this.hidden = false;
    this.attributes = {};
  }
  addEventListener(name, listener) { this.events[name] = listener; }
  add(option) { this.options.push(option); }
  focus() { this.focused = true; }
  setAttribute(name, value) { this.attributes[name] = value; }
  removeAttribute(name) { delete this.attributes[name]; }
  reset() { this.resetCount = (this.resetCount || 0) + 1; }
}

let caseId = 0;
async function openForm(t, href, respond) {
  const initial = { window: globalThis.window, document: globalThis.document, fetch: globalThis.fetch, Option: globalThis.Option };
  t.after(() => {
    for (const [key, value] of Object.entries(initial)) {
      if (value === undefined) delete globalThis[key];
      else globalThis[key] = value;
    }
  });
  const elements = new Map([...contact.matchAll(/\sid="([^"]+)"/g)].map(([, id]) => [id, new Element()]));
  const ids = Object.fromEntries(elements);
  ids.category.options = [...contact.matchAll(/<option value="([a-z_]+)"/g)].map(([, value]) => ({ value }));
  ids.category.value = "general";
  ids.submitBtn.disabled = true;
  const requests = [];
  let scrubbed;
  globalThis.Option = class { constructor(name, value) { this.textContent = name; this.value = value; } };
  globalThis.document = { getElementById(id) { assert.ok(elements.has(id), id); return elements.get(id); } };
  const listeners = {};
  globalThis.window = {
    location: new URL(href),
    addEventListener(name, handler) { listeners[name] = handler; },
    history: { replaceState(_, __, path) {
      scrubbed = path;
      window.location = new URL(path, window.location);
    } },
  };
  globalThis.fetch = async (url, options) => {
    if (url === "/products.json") {
      return Response.json({ apps: [{ appSlug: "app-a", displayName: "Practice A" }, { appSlug: "app-b", displayName: "Practice B" }] });
    }
    requests.push({ url, options, data: JSON.parse(options.body) });
    return respond ? respond(requests.length) : Response.json({ referenceCode: "ABCD0123EFEF" }, { status: 201 });
  };
  await import("../contact/form.js?test=" + ++caseId);
  await new Promise(resolve => setImmediate(resolve));
  const send = () => ids.contactForm.events.submit({ preventDefault() {} });
  const navigate = hash => { window.location.hash = hash; listeners.hashchange(); };
  return { ids, requests, scrubbed, send, navigate };
}

const linked = "https://qwapps.fyi/contact/?app=app-a&category=subscription&api_base=https://invalid.example&user_id=fake&email=forged@example.com#context=proof&subject=Test%20subscription";
const populate = ids => {
  ids.email.value = "reply@example.com";
  ids.message.value = "I need help with my subscription.";
};

test("only explicit consent forwards the opaque handoff and duplicate clicks send once", async t => {
  const { ids, requests, scrubbed, send } = await openForm(t, linked);
  assert.equal(scrubbed, "/contact/?app=app-a&category=subscription");
  assert.equal(ids.contextBanner.hidden, false);
  assert.equal(ids.linkAccount.checked, false);
  assert.equal(ids.email.value, "");
  assert.equal(ids.subject.value, "Test subscription");
  populate(ids);
  ids.linkAccount.checked = true;
  await Promise.all([send(), send()]);
  assert.equal(requests.length, 1);
  const request = requests[0];
  assert.equal(request.url, "https://api.qwapps.fyi/v1/public/contact");
  assert.equal(request.options.redirect, "error");
  assert.equal(request.options.referrerPolicy, "no-referrer");
  assert.equal(request.options.credentials, "omit");
  assert.deepEqual(request.data, {
    appSlug: "app-a", category: "subscription", context: "proof", email: ids.email.value,
    message: ids.message.value, subject: ids.subject.value, website: "",
  });
  assert.equal(ids.contactForm.hidden, true);
  assert.match(ids.alertSuccess.textContent, /ABCD0123EFEF/);
});

test("Apple data sharing is separate from contact permission and only sent by explicit choice", async t => {
  const { ids, requests, send } = await openForm(t, linked, () =>
    Response.json({ referenceCode: "ABCD0123EFEF", refundChoiceSaved: true }, { status: 201 }));
  window.navigator = { userAgent: "iPhone" };
  populate(ids);
  assert.equal(ids.refundChoice.hidden, true);
  ids.linkAccount.checked = true;
  ids.linkAccount.events.change();
  assert.equal(ids.refundChoice.hidden, false);
  assert.equal(ids.refundConsent.value, "");
  ids.refundConsent.value = "allow";
  ids.category.value = "general";
  ids.category.events.change();
  assert.equal(ids.refundConsent.value, "");
  assert.equal(ids.refundChoice.hidden, true);
  ids.category.value = "subscription";
  ids.category.events.change();
  ids.refundConsent.value = "withdraw";
  await send();
  assert.equal(requests[0].data.appleRefundConsent, false);
  assert.match(ids.alertSuccess.textContent, /reviews is off/);
});

test("a second handoff clears the first buyer and ignores a late response", async t => {
  let finish;
  const { ids, send, requests, navigate } = await openForm(t, linked, n =>
    n === 1 ? new Promise(resolve => { finish = resolve; }) : Response.json({ referenceCode: "ABCDE123" }, { status: 201 }));
  window.navigator = { userAgent: "iPhone" };
  populate(ids);
  ids.linkAccount.checked = true;
  ids.linkAccount.events.change();
  ids.refundConsent.value = "allow";
  const pending = send();
  navigate("#context=fresh&subject=Second");
  assert.equal(window.location.hash, "");
  assert.equal(ids.email.value, "");
  assert.equal(ids.message.value, "");
  assert.equal(ids.subject.value, "Second");
  assert.equal(ids.linkAccount.checked, false);
  assert.equal(ids.refundConsent.value, "");
  assert.ok(ids.refundChoice.hidden);
  finish(Response.json({ referenceCode: "ABCD1234" }, { status: 201 }));
  await pending;
  assert.equal(ids.contactForm.hidden, false);
  assert.equal(ids.alertSuccess.textContent, "");
  populate(ids);
  ids.linkAccount.checked = true;
  await send();
  assert.equal(requests[1].data.context, "fresh");
  assert.ok(!("appleRefundConsent" in requests[1].data));
});

test("a new app selection drops consent and cannot reuse a different app’s handoff", async t => {
  const { ids, requests, send } = await openForm(t, linked);
  assert.equal(ids.app.options.find(o => o.value === "app-b").textContent, "Practice B");
  populate(ids);
  ids.linkAccount.checked = true;
  ids.app.value = "app-b";
  ids.app.events.change();
  assert.equal(ids.contextBanner.hidden, true);
  assert.equal(ids.linkAccount.checked, false);
  await send();
  assert.equal(requests[0].data.appSlug, "app-b");
  assert.equal(requests[0].data.context, undefined);
});

test("expired app links keep the draft and require a manual retry without association", async t => {
  const { ids, requests, send } = await openForm(t, linked, attempt => attempt === 1
    ? Response.json({ error: { code: "SUPPORT_CONTEXT_INVALID" } }, { status: 409 })
    : Response.json({ referenceCode: "ABCD1234" }, { status: 201 }));
  populate(ids);
  ids.linkAccount.checked = true;
  await send();
  assert.equal(ids.contextBanner.hidden, true);
  assert.equal(ids.contactForm.resetCount, undefined);
  assert.equal(requests.length, 1);
  assert.match(ids.alertError.textContent, /expired/);
  await send();
  assert.equal(requests[1].data.context, undefined);
  assert.equal(ids.contactForm.resetCount, 1);
});

test("failed or malformed responses preserve messages without faking a ticket", async t => {
  const { ids, requests, send } = await openForm(t, "http://127.0.0.1:4312/contact/?category=data_deletion&context=invalid", attempt => {
    if (attempt === 1) throw new Error("Unavailable");
    if (attempt === 2) return new Response("<p>Proxy error</p>");
    return Response.json({}, { status: 429 });
  });
  assert.equal(ids.deletionHint.hidden, false);
  assert.equal(ids.contextBanner.hidden, true);
  await send();
  assert.equal(requests.length, 0);
  populate(ids);
  for (let i = 0; i < 3; i++) {
    await send();
    assert.equal(requests[i].url, "http://127.0.0.1:4312/v1/public/contact");
    assert.equal(ids.submitBtn.disabled, false);
    assert.equal(ids.contactForm.resetCount, undefined);
    assert.equal(ids.alertSuccess.classList.has("visible"), false);
    assert.equal(ids.alertError.classList.has("visible"), true);
  }
});

test("local previews announce real submissions and never relay a linked account", async t => {
  const { ids, requests, send } = await openForm(t, linked.replace("https://qwapps.fyi", "http://localhost:4312"));
  assert.match(ids.submitBtn.textContent, /live support request/);
  assert.equal(ids.contextBanner.hidden, true);
  populate(ids);
  ids.linkAccount.checked = true;
  await send();
  assert.equal(requests.length, 1);
  assert.equal(requests[0].data.context, undefined);
});

test("untrusted previews cannot send to production", async t => {
  const { ids, requests, send } = await openForm(t, "https://preview.invalid/contact/?app=app-a#context=proof");
  populate(ids);
  await send();
  assert.equal(ids.submitBtn.disabled, true);
  assert.equal(requests.length, 0);
});

test("each catalog app has a matching sample, support destination and artwork", () => {
  for (const app of existingApps) {
    const html = pages.get(app.appSlug + "/index.html");
    assert.ok(homepage.includes('href="/' + app.appSlug + '/"'));
    assert.ok(html.includes(app.displayName));
    assert.ok(html.includes(app.sample.prompt));
    assert.ok(html.includes(app.sample.url));
    assert.ok(html.includes('href="/contact/?app=' + app.appSlug + '"'));
    assert.equal((html.match(/class="item"/g) ?? []).length, 3);
    assert.ok(html.includes('data-correct="' + app.sample.correct + '"'));
    for (const choice of app.sample.choices) assert.ok(html.includes(choice));
    for (const part of ["cover", "scene", "icon", "props"]) {
      const path = "assets/" + app.appSlug + "-" + part + ".webp";
      assert.ok(publicFiles().includes(path), path);
    }
    assert.equal(html.includes("App coming soon"), productLinks(app).length === 1);
    assert.equal(html.includes("apps.apple.com/app/id"), Boolean(app.iosAppStoreId));
    assert.equal(html.includes("play.google.com/store/apps/details"), Boolean(app.androidPackage));
  }
});

test("catalog input cannot overwrite other pages or inject markup and links", () => {
  const app = existingApps[0];
  const render = apps => renderPages(read("index.html"), apps);
  for (const appSlug of ["../admin", "privacy", "contact", "assets", "terms"]) {
    assert.throws(() => render([{ ...app, appSlug }]));
  }
  assert.throws(() => render([app, app]));
  assert.throws(() => render([{ ...app, sample: { ...app.sample, url: "javascript:alert(1)" } }]));
  const published = { ...app, iosAppStoreId: "12345678", displayName: "A <script>bad()</script>" };
  const output = render([published]);
  const detail = output.get(app.appSlug + "/index.html");
  assert.doesNotMatch(detail, /<script>bad|App coming soon/);
  assert.match(detail, /apps\.apple\.com\/app\/id12345678/);
  assert.doesNotMatch(output.get("index.html"), /Coming soon/);
});

test("sample navigation checks answers, resets the round and never submits data", async t => {
  const original = globalThis.fetch;
  t.after(() => { globalThis.fetch = original; });
  globalThis.fetch = () => assert.fail("Practice must stay in the browser");
  const node = (children = {}) => Object.assign(new Element(), {
    querySelector: key => children[key], querySelectorAll: key => children[key],
  });
  for (const app of existingApps) {
    const samples = [app.sample, ...subjects[app.appSlug].questions];
    const questions = samples.map((sample, index) => {
      const inputs = sample.choices.map((_,n) => ({ value: String(n), parentElement: node() }));
      const children = { ".feedback": node({ strong: node() }), legend: node(), input: inputs };
      const item = node(children);
      item.dataset = { correct: String(sample.correct) };
      item.hidden = index > 0;
      children[".feedback"].hidden = true;
      Object.defineProperty(children, "input:checked", { get: () => inputs.find(input => input.checked) });
      return item;
    });
    const summary = node({ h2: node(), p: node() });
    summary.hidden = true;
    const check = node({ span: node() });
    const root = node({ ".item": questions, ".progress i": samples.map(()=>({classList:{toggle(){}}})),
      "#position":node(), ".check": check, "#summary": summary });
    startQuiz(root);
    for (const [i,item] of questions.entries()) {
      assert.equal(item.hidden, false);
      const choices = item.querySelectorAll("input");
      const correct = choices[samples[i].correct];
      const chosen = i === 0 ? choices[(samples[i].correct + 1) % choices.length] : correct;
      chosen.checked = true;
      root.events.change({ target: { type: "radio" } });
      check.events.click();
      assert.ok(correct.parentElement.classList.has("right"));
      if (!i) assert.ok(chosen.parentElement.classList.has("wrong"));
      assert.equal(item.querySelector(".feedback").hidden, false);
      check.events.click();
    }
    assert.equal(summary.hidden, false);
    assert.equal(summary.querySelector("h2").textContent, "2 out of 3 correct");
    check.events.click();
    assert.equal(summary.hidden, true);
    assert.equal(check.disabled, true);
    assert.ok(questions[0].querySelectorAll("input").every(input => !input.checked && !input.disabled));
  }
});

test("App Store refund support explains who decides and preserves product-specific help", () => {
  assert.ok(publicFiles().includes("refunds/index.html"));
  assert.ok(publicFiles().includes("refunds/help.js"));
  const policy = read("refunds/index.html");
  assert.match(policy, /Apple decides whether to approve/);
  assert.match(policy, /support\.google\.com\/googleplay\/workflow\/9813244/);
  assert.match(policy, /play\.google\.com\/store\/account\/subscriptions/);
  assert.match(policy, /Refunds and renewals are separate/);
  assert.doesNotMatch(pages.get("servsafe/index.html"), /your iPhone|Apple makes the final decision/);
  assert.match(policy, /optionally allow/);
  assert.match(policy, /Contact Us/);
  assert.doesNotMatch(policy, /Pass Guarantee &amp; refunds in the app/);
  assert.match(policy, /https:\/\/reportaproblem\.apple\.com/);
  assert.match(policy, /category=subscription/);
  for (const app of existingApps) {
    assert.ok(pages.get(app.appSlug + "/index.html").includes('/refunds/?app=' + app.appSlug));
  }
  assert.match(read("privacy/index.html"), /id="refund-data"/);
  assert.doesNotMatch(read("terms/index.html"), /No Exam Pass Guarantee/);
});
