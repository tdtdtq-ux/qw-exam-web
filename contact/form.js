import { isAppSlug, loadProducts } from "../catalog.js";

const byId = id => document.getElementById(id);
const form = byId("contactForm");
const email = byId("email");
const app = byId("app");
const category = byId("category");
const subject = byId("subject");
const message = byId("message");
const linkAccount = byId("linkAccount");
const refundChoice = byId("refundChoice");
const refundConsent = byId("refundConsent");
const submit = byId("submitBtn");
const error = byId("alertError");
const success = byId("alertSuccess");

// Consume only routing hints and a short-lived app handoff. In particular,
// legacy URLs cannot set a reply email, account, device, subscription or API.
const url = new URL(window.location.href);
const official = url.origin === "https://qwapps.fyi" || url.origin === "https://www.qwapps.fyi";
const preview = url.origin === "http://127.0.0.1:4312" || url.origin === "http://localhost:4312";
const sendLabel = preview ? "Send live support request" : "Send support request";
const slug = url.searchParams.get("app") || url.searchParams.get("app_name");
const requestedApp = isAppSlug(slug) ? slug : "";
const topic = url.searchParams.get("category");
let context;
let generation = 0;

function consumeLink(link) {
  const fragment = new URLSearchParams(link.hash.slice(1));
  context = official && requestedApp && fragment.get("context");
  subject.value = (fragment.get("subject") || link.searchParams.get("subject") || "")
    .replace(/[\r\n\0]+/g, " ").slice(0, 160);
  app.value = requestedApp;
  category.value = [...category.options].some(option => option.value === topic) ? topic : "general";
  linkAccount.checked = false;
  refundConsent.value = "";
  refreshOptions();

  const clean = new URL(link.pathname, link.origin);
  if (requestedApp) clean.searchParams.set("app", requestedApp);
  if (topic && category.value === topic) clean.searchParams.set("category", topic);
  window.history.replaceState(null, "", clean.pathname + clean.search);
}

function supportEndpoint() {
  if (official) {
    return "https://api.qwapps.fyi/v1/public/contact";
  }
  if (preview) {
    return url.origin + "/v1/public/contact";
  }
  return null;
}

function showError(text, invalidField) {
  error.textContent = text;
  error.classList.add("visible");
  if (invalidField) {
    invalidField.setAttribute("aria-invalid", "true");
    invalidField.focus();
  } else {
    error.focus();
  }
}

function refreshOptions() {
  const steps = byId("refundSteps");
  if (steps) steps.href = app.value ? "/refunds/?app=" + encodeURIComponent(app.value) : "/refunds/";
  byId("deletionHint").hidden = category.value !== "data_deletion";
  const canLink = Boolean(context && app.value === requestedApp);
  byId("contextBanner").hidden = !canLink;
  if (!canLink) linkAccount.checked = false;
  refundChoice.hidden = !canLink || !linkAccount.checked || category.value !== "subscription" ||
    !/iPhone|iPad|iPod/.test(window.navigator?.userAgent || "");
  if (refundChoice.hidden) refundConsent.value = "";
}

if (requestedApp) app.add(new Option("App from your link", requestedApp));
consumeLink(url);
url.search = "";
url.hash = "";

// A second handoff in this tab can change only the fragment. Never reuse
// the first account's draft, permissions, or outstanding response.
window.addEventListener("hashchange", () => {
  generation++;
  form.reset();
  email.value = message.value = "";
  for (const field of [email, app, message]) field.removeAttribute("aria-invalid");
  for (const banner of [success, error]) {
    banner.textContent = "";
    banner.classList.remove("visible");
  }
  form.hidden = false;
  submit.disabled = !endpoint;
  submit.textContent = sendLabel;
  consumeLink(new URL(window.location.href));
  if (!endpoint) showError("This preview cannot send requests. Please email support@qwapps.fyi.");
});
category.addEventListener("change", refreshOptions);
app.addEventListener("change", refreshOptions);
linkAccount.addEventListener("change", refreshOptions);
loadProducts().then(products => {
  for (const product of products) {
    const option = [...app.options].find(item => item.value === product.appSlug);
    if (option) option.textContent = product.displayName;
    else app.add(new Option(product.displayName, product.appSlug));
  }
});

const endpoint = supportEndpoint();
submit.textContent = sendLabel;
if (endpoint) submit.disabled = false;
else showError("This preview cannot send requests. Please email support@qwapps.fyi.");

form.addEventListener("submit", async event => {
  event.preventDefault();
  if (!endpoint || submit.disabled || form.hidden) return;
  error.classList.remove("visible");
  for (const field of [email, app, message]) field.removeAttribute("aria-invalid");

  const submittedGeneration = generation;
  const payload = {
    email: email.value.trim(),
    category: category.value,
    subject: subject.value.trim() || null,
    message: message.value.trim(),
    appSlug: app.value || null,
    website: byId("website").value,
  };
  if (context && linkAccount.checked && payload.appSlug === requestedApp) {
    payload.context = context;
    if (!refundChoice.hidden && category.value === "subscription" &&
        ["allow", "withdraw"].includes(refundConsent.value)) {
      payload.appleRefundConsent = refundConsent.value === "allow";
    }
  }
  if (!email.validity.valid || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email)) {
    showError("Please enter a valid reply email.", email);
    return;
  }
  if (payload.message.length < 10 || payload.message.length > 4000) {
    showError("Please describe your request in 10 to 4,000 characters.", message);
    return;
  }

  submit.disabled = true;
  submit.textContent = "Sending…";
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25000);
  try {
    const response = await fetch(endpoint, {
      method: "POST",
      credentials: "omit",
      redirect: "error",
      referrerPolicy: endpoint.startsWith(url.origin + "/") ? "same-origin" : "no-referrer",
      signal: controller.signal,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await response.json().catch(() => null);
    if (submittedGeneration !== generation) return;
    if (!response.ok) {
      const code = data?.error?.code;
      if (code === "SUPPORT_CONTEXT_INVALID" || code === "SUPPORT_CONTEXT_USED") {
        context = null;
        refreshOptions();
        showError("This app link expired or was already used. Open a fresh link from your app or send again without linking your account.");
      } else if (code === "SUPPORT_APP_UNKNOWN") {
        showError("Please select a listed app or choose Website or app not listed.", app);
      } else if (response.status === 429) {
        showError("Please wait a few minutes before retrying, or email support@qwapps.fyi.");
      } else if (response.status === 400) {
        showError("Please check your reply email and message, then try again.");
      } else {
        showError("We could not confirm your request. Please try again or email support@qwapps.fyi.");
      }
      return;
    }
    if (response.status !== 201 || !/^[A-F0-9]{8,12}$/.test(data?.referenceCode || "")) {
      showError("We could not confirm your request. Please email support@qwapps.fyi.");
      return;
    }
    context = null;
    form.reset();
    form.hidden = true;
    success.textContent = "Request #" + data.referenceCode + " received. Keep this number for follow-up. We’ll reply to " + payload.email + ".";
    if ("appleRefundConsent" in payload) {
      success.textContent += data.refundChoiceSaved === true
        ? (payload.appleRefundConsent ? " Sharing for Apple refund reviews is on." : " Sharing for Apple refund reviews is off.")
        : " We could not confirm your refund data choice. Please contact support before relying on the change.";
    }
    success.classList.add("visible");
    success.focus();
  } catch {
    if (submittedGeneration !== generation) return;
    showError("We could not confirm your request. Please try again or email support@qwapps.fyi.");
  } finally {
    clearTimeout(timeout);
    if (submittedGeneration === generation) {
      submit.disabled = false;
      submit.textContent = sendLabel;
    }
  }
});
