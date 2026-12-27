import { loadProducts, productLinks } from "./catalog.js";

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function productCard(app) {
  const article = element("article", "", "app-showcase");
  const description = element("div");
  description.append(element("h3", app.displayName), element("p", app.summary));
  if (app.disclaimer) description.append(element("p", app.disclaimer, "disclaimer-note"));
  const actions = element("div", "", "app-actions");
  const links = productLinks(app);
  if (links.length === 1) actions.append(element("span", "In development", "release-state"));
  links.forEach(([label, url], i) => {
    const link = element("a", label, i === 0 && links.length > 1 ? "btn btn-primary" : "btn btn-outline");
    link.href = url;
    actions.append(link);
  });
  article.append(description, actions);
  return article;
}

// One selector and a fresh set of choices per example. No answer leaves
// the page. Only apps with an explicit public sample appear here.
function showSamples(apps) {
  const examples = apps.filter(app => app.sample && Array.isArray(app.sample.choices));
  if (!examples.length) return;
  const selector = document.getElementById("sample-app");
  const fieldset = document.getElementById("sample-choices");
  const answer = document.getElementById("answer");
  const result = document.getElementById("result");
  const retry = document.getElementById("retry");
  const source = document.getElementById("sample-source");
  for (const app of examples) {
    const option = element("option", app.displayName);
    option.value = app.appSlug;
    selector.append(option);
  }
  const initial = new URLSearchParams(window.location.search).get("app");
  selector.value = examples.find(app => app.appSlug === initial)?.appSlug ?? examples[0].appSlug;
  function render() {
    const { sample } = examples.find(app => app.appSlug === selector.value);
    answer.hidden = retry.hidden = true;
    result.textContent = "";
    source.hidden = !sample.url.startsWith("https://");
    if (!source.hidden) source.href = sample.url;
    source.textContent = sample.reference;
    document.getElementById("explanation").textContent = sample.explanation;
    const choices = sample.choices.map((label, index) => {
      const button = element("button", "", "option");
      button.type = "button";
      button.append(element("span", String.fromCharCode(65 + index)), label);
      button.addEventListener("click", () => {
        if (!answer.hidden) return;
        for (const choice of choices) choice.setAttribute("aria-disabled", "true");
        choices[sample.correct].classList.add("correct");
        if (index !== sample.correct) button.classList.add("incorrect");
        result.textContent = index === sample.correct ? "Correct." : "Review the answer.";
        answer.hidden = retry.hidden = false;
      });
      return button;
    });
    fieldset.replaceChildren(element("legend", sample.prompt, "preview-q"), ...choices);
    retry.onclick = () => {
      render();
      fieldset.querySelector("button").focus();
    };
  }
  selector.addEventListener("change", render);
  render();
  document.getElementById("preview").hidden = false;
}

loadProducts().then(apps => {
  if (apps.length) document.getElementById("catalog").replaceChildren(...apps.map(productCard));
  showSamples(apps);
});
