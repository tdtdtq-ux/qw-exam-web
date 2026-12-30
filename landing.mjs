import { productLinks, isAppSlug } from "./catalog.js";
import { subjects } from "./subjects.mjs";

const esc = text => String(text).replaceAll("&","&amp;").replaceAll("<","&lt;")
  .replaceAll(">","&gt;").replaceAll('"',"&quot;");
const arrow = '<svg class="arrow" aria-hidden="true" viewBox="0 0 24 24"><path d="M3 12h18m-8-8 8 8-8 8"/></svg>';
const mark = '<a href="/" class="wordmark"><span class="book" aria-hidden="true"></span>QWApps</a>';
const detailPath = app => "/" + app.appSlug + "/";
const support = app => "/contact/?app=" + app.appSlug;
const stores = app => productLinks(app).filter(([, url]) => url.startsWith("https://"));

function card(app) {
  const subject = Object.hasOwn(subjects, app.appSlug) ? subjects[app.appSlug] : null;
  const name = esc(app.displayName);
  return `<a class="cover" data-app="${app.appSlug}" ${app.sample ? 'data-sample="true"' : ""} href="${detailPath(app)}">
    ${subject ? `<img src="/assets/${app.appSlug}-cover.webp" alt="" fetchpriority="high" width="1360" height="1088">` : ""}
    ${stores(app).length ? "" : '<span class="soon">Coming soon</span>'}
    <div class="cover-copy"><span class="overline">${esc(subject?.category ?? "Exam prep")}</span>
      <h2>${name}</h2>
      <p>${esc(subject?.tagline ?? app.summary)}</p>
    </div>
    <span class="round">${arrow}</span>
  </a>`;
}

function faq(items) {
  return items.map(([title, body, link, url]) => `<details><summary>${esc(title)}</summary>
    <p>${esc(body)}${url ? ` <a href="${esc(url)}">${esc(link)} ↗</a>` : ""}</p></details>`).join("\n");
}

const glyphs = {
  bolt: "M19 2 5 18h9l-2 12 15-17h-10Z",
  wrong: "M29 16a13 13 0 1 1-26 0 13 13 0 0 1 26 0ZM11 11l10 10m0-10L11 21",
  chart: "m2 6 9-3 10 4 9-3v22l-9 3-10-4-9 3ZM11 3v22m10-18v22",
  trophy: "M8 3h16v8c0 16-16 16-16 0ZM8 7H2q0 10 7 10M24 7h6q0 10-7 10M16 23v6m-6 0h12",
  saved: "M7 4h18v25l-9-6-9 6Z",
  star: "M16 2l4 9 10 1-7 7 2 10-9-5-9 5 2-10-7-7 10-1Z",
  layers: "m2 10 14-7 14 7-14 7ZM2 16l14 7 14-7M2 22l14 7 14-7",
};
const glyph = name => `<svg aria-hidden="true" viewBox="0 0 32 32"><path d="${glyphs[name]}"/></svg>`;

// Text and icons keep the preview legible at any size. No phone or app data is fetched.
function device(app) {
  const rows = [["bolt","Daily Quiz"],["layers","10 Questions"],["layers","20 Questions"],
    ["saved","Saved Questions"],["wrong","Missed Questions"],["trophy","Exam Simulation"]];
  return `<div class="device" aria-hidden="true">
    <img class="props" src="/assets/${app.appSlug}-props.webp" alt="" fetchpriority="high" width="1050" height="1050">
    <div class="phone"><div class="screen">
      <div class="status"><b>9:41</b><i></i><span>▴ ▮</span></div>
      <div class="mobile-brand">${esc(app.displayName)}<span>●</span></div>
      <div class="welcome">Ready for your next step?</div>
      <div class="daily">${glyph("star")} Question of the Day <b>›</b></div>
      <div class="practice">Practice</div>
      <div class="phone-list">${rows.map(([icon,name]) => `<div>${glyph(icon)}${name}<b>›</b></div>`).join("")}</div>
      <div class="tabs">Home　 Stats　 Quiz　 History　 Settings</div>
    </div></div>
  </div>`;
}

function quiz(app, subject) {
  if (!app.sample) return "";
  const samples = [app.sample, ...(subject?.questions ?? [])];
  const questions = samples.map(({prompt,choices,correct,explanation,url,reference},i) => {
    if (!prompt || !Array.isArray(choices) || choices.length < 2 || !Number.isInteger(correct) ||
        !choices[correct] || !explanation || !reference || !/^https:\/\//.test(url) ||
        new URL(url).username || new URL(url).password) throw Error("Invalid sample for " + app.appSlug);
    return `<div class="item" data-correct="${correct}" ${i ? "hidden" : ""}>
      <fieldset><legend tabindex="-1">${esc(prompt)}</legend>
        ${choices.map((label, n) => `<label><input type="radio" name="sample-${i}" value="${n}">
          <span class="letter">${String.fromCharCode(65+n)}</span>${esc(label)}</label>`).join("")}
      </fieldset>
      <div class="feedback" tabindex="-1" hidden><strong></strong>
        <p>${esc(explanation)}</p><a href="${esc(url)}" target="_blank" rel="noopener">${esc(reference)} ↗</a>
      </div></div>`;
  }).join("\n");
  return `<section class="demo" id="question" aria-label="Free sample questions">
    ${subject ? `<div class="scene"><img src="/assets/${app.appSlug}-scene.webp" width="1050" height="1050" loading="lazy" alt="${esc(subject.alt)}"><strong>${esc(subject.scene)}</strong></div>` : ""}
    <div class="quiz">
      <div class="quiz-head"><span class="overline">Practice round</span><span id="position">01 / ${String(samples.length).padStart(2,"0")}</span></div>
      <div class="progress" aria-hidden="true">${samples.map((_,i)=>`<i class="${i ? "" : "on"}"></i>`).join("")}</div>
      ${questions}
      <div id="summary" tabindex="-1" hidden><h2></h2><p></p></div>
      <button type="button" class="check" disabled><span>Check answer</span>${arrow}</button>
      <div class="quiz-meta"><span>No sign-up needed</span><a href="${support(app)}&amp;category=content">Report an issue</a></div>
      <noscript>Turn on JavaScript to check your answers and practice more questions.</noscript>
    </div>
  </section>`;
}

function productPage(app, apps) {
  const subject = Object.hasOwn(subjects, app.appSlug) ? subjects[app.appSlug] : null;
  const name = esc(app.displayName);
  const links = stores(app);
  const head = subject?.headline ?? [app.displayName, ""];
  const available = links.length > 0;
  const ask = support(app);
  const actions = links.map(([label,url])=>`<a class="action" href="${esc(url)}">${esc(label)} ${arrow}</a>`).join("");
  const next = apps.filter(a => a.appSlug !== app.appSlug);
  return `<!DOCTYPE html>
<html lang="en"><head>
  <meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${name} | QWApps</title>
  <meta name="description" content="${esc(app.summary)}">
  <link rel="canonical" href="https://qwapps.fyi${detailPath(app)}">
  <link rel="icon" href="/assets/${subject ? app.appSlug + "-icon.webp" : "book.svg"}">
  <link rel="stylesheet" href="/showcase.css">
  ${app.sample ? '<script type="module" src="/practice.js"></script>' : ""}
</head>
<body class="product ${subject?.theme || "kitchen generic"}">
  <div class="hero">
    <header class="bar wrap">${mark}
      <nav aria-label="Main"><a href="/#apps">Exam apps</a>${app.sample ? '<a href="#question">Practice</a>' : ""}<a href="#faq">FAQ</a></nav>
      <a class="support" href="${ask}">Support <span aria-hidden="true">↗</span></a>
    </header>
    <div class="hero-body wrap">
      <div class="copy">
        <p class="product-name">${subject ? `<img src="/assets/${app.appSlug}-icon.webp" alt="" width="72" height="72">` : ""}${name}</p>
        <h1>${esc(head[0])}<br><em>${esc(head[1])}</em></h1>
        <p class="lead">${esc(subject?.lead ?? app.summary)}</p>
        <div class="actions">${actions}
          ${app.sample ? `<a class="${available ? "quiet" : "action"}" href="#question">Try a quiz ${arrow}</a>` : ""}
          ${available ? "" : '<span class="availability">App coming soon</span>'}
        </div>
        <p class="guarantee"><a href="/refunds/?app=${app.appSlug}">Pass Guarantee ↗</a> · Didn’t pass? We’ll help you request a full refund from your store.</p>
      </div>
      ${subject ? device(app) : ""}
    </div>
  </div>
  <main>
    ${subject ? `<ul class="modes wrap">${subject.modes.map((mode,i)=>`<li>${glyph(["bolt",subject.theme==="flight" ? "chart":"wrong","trophy"][i])}${esc(mode)}</li>`).join("")}</ul>` : ""}
    ${quiz(app,subject)}
    <section class="faq wrap" id="faq"><div><h2>Before you start.</h2><a href="${ask}">Contact support ↗</a></div>
      <div>${faq([...(subject?.tips ?? []),
        ["Do I need an account?", "You can try the sample questions here without signing in. Your answers stay in this tab. In the app, you can start as a guest."],
        ["What if I don’t pass?", "We’ll help you request a full refund. We don’t ask for a score report. Apple or Google reviews your request under the store’s refund policy.", "Pass Guarantee", "/refunds/?app=" + app.appSlug],
        ["Is this an official exam?", app.disclaimer || "No. QWApps is an independent study tool."],
        ["Where can I get the app?", available ? "Use the store link at the top of this page. Some features require a subscription." : "This app is in development. We’ll add the store link here when it’s available."],
      ])}</div>
    </section>
  </main>
  <footer><div class="wrap">
    <div class="footlinks">${mark}<a href="/#apps">All exams</a>${next.map(a=>`<a href="${detailPath(a)}">${esc(a.displayName)}</a>`).join("")}
      <a href="${ask}">Support</a><a href="/privacy/">Privacy</a><a href="/terms/">Terms</a></div>
    <p>${esc(app.disclaimer || "")}</p><p>© 2026 Beijing qingwen Technology Co., Ltd. (QWApps)</p>
  </div></footer>
</body></html>`;
}

export function renderPages(template, apps) {
  const pages = new Map();
  const reserved = new Set(["assets", "contact", "terms", "privacy", "refunds"]);
  for (const app of apps) {
    if (!isAppSlug(app.appSlug) || reserved.has(app.appSlug) || !app.displayName?.trim()) {
      throw Error("Invalid or duplicate public product " + app.appSlug);
    }
    reserved.add(app.appSlug);
    pages.set(app.appSlug + "/index.html", productPage(app, apps));
  }
  const cards = apps.length ? apps.map(card).join("\n") : '<a href="/contact/">Contact support for app availability.</a>';
  pages.set("index.html", template.replace("<!-- EXAM_CARDS -->", () => cards));
  return pages;
}
