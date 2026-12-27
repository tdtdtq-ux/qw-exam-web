// Preserve links shared by the apps without accepting arbitrary destinations.
const requested = new URLSearchParams(location.search).get("app");
if (requested) {
  const match = [...document.querySelectorAll(".cover")].find(card => card.dataset.app === requested);
  if (match) location.replace(match.pathname + (match.dataset.sample ? "#question" : ""));
}
