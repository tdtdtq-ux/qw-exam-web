// The demo has no session, storage, analytics or network writes.
export function startQuiz(root) {
  const items = [...root.querySelectorAll(".item")];
  const segments = [...root.querySelectorAll(".progress i")];
  const position = root.querySelector("#position");
  const button = root.querySelector(".check");
  const text = button.querySelector("span");
  const summary = root.querySelector("#summary");
  const pad = n => String(n).padStart(2, "0");
  let index = 0;
  let score = 0;

  function show(n) {
    index = n;
    items.forEach((item, i) => { item.hidden = i !== n; });
    segments.forEach((part, i) => part.classList.toggle("on", i <= n));
    summary.hidden = n !== items.length;
    if (!summary.hidden) {
      position.textContent = "Complete";
      summary.querySelector("h2").textContent = score + " out of " + items.length + " correct";
      summary.querySelector("p").textContent = score === items.length
        ? "You got every question right. Try explaining each answer without looking at the choices."
        : "Try the round again and use the explanations to check your reasoning.";
      text.textContent = "Try again";
      summary.focus();
      return;
    }
    if (!index) score = 0;
    const item = items[n];
    position.textContent = pad(n + 1) + " / " + pad(items.length);
    for (const option of item.querySelectorAll("input")) {
      option.disabled = false;
      option.checked = false;
      option.parentElement.classList.remove("right", "wrong");
    }
    item.querySelector(".feedback").hidden = true;
    text.textContent = "Check answer";
    button.disabled = true;
    item.querySelector("legend").focus();
  }

  root.addEventListener("change", event => {
    if (event.target.type === "radio") button.disabled = false;
  });
  button.addEventListener("click", () => {
    if (!summary.hidden) return show(0);
    const item = items[index];
    const feedback = item.querySelector(".feedback");
    if (!feedback.hidden) return show(index + 1);
    const choice = item.querySelector("input:checked");
    if (!choice) return;

    const correct = choice.value === item.dataset.correct;
    if (correct) score++;
    for (const option of item.querySelectorAll("input")) {
      option.disabled = true;
      if (option.value === item.dataset.correct) option.parentElement.classList.add("right");
      else if (option.checked) option.parentElement.classList.add("wrong");
    }
    const letter = String.fromCharCode(65 + Number(item.dataset.correct));
    feedback.querySelector("strong").textContent = correct ? "Correct!" : "The answer is " + letter + ".";
    feedback.hidden = false;
    text.textContent = index + 1 < items.length ? "Next question" : "See results";
    feedback.focus();
  });
}

if (typeof document !== "undefined") startQuiz(document.querySelector(".quiz"));
