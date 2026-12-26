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

loadProducts().then(apps => {
  if (apps.length) document.getElementById("catalog").replaceChildren(...apps.map(productCard));
});

// This sample stays on the device and does not create an account or save a score.
const choices = document.querySelectorAll(".preview-card .option");
const answer = document.getElementById("answer");
const result = document.getElementById("result");
const reset = document.getElementById("retry");
choices.forEach(choice => {
  choice.disabled = false;
  choice.addEventListener("click", () => {
    if (!answer.hidden) return;
    for (const option of choices) {
      option.setAttribute("aria-disabled", "true");
      if (option.dataset.correct) option.classList.add("correct");
    }
    const correct = Boolean(choice.dataset.correct);
    if (!correct) choice.classList.add("incorrect");
    result.textContent = correct ? "Correct." : "Check the temperature again.";
    answer.hidden = false;
    reset.hidden = false;
  });
});
reset.addEventListener("click", () => {
  for (const choice of choices) {
    choice.removeAttribute("aria-disabled");
    choice.classList.remove("correct", "incorrect");
  }
  result.textContent = "";
  answer.hidden = true;
  reset.hidden = true;
  choices[0].focus();
});
