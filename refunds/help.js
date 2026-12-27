import { loadProducts } from "../catalog.js";

const slug = new URLSearchParams(location.search).get("app");
if (slug) {
  const apps = await loadProducts();
  if (apps.some(app => app.appSlug === slug)) {
    const link = document.getElementById("refund-help");
    const url = new URL(link.href);
    url.searchParams.set("app", slug);
    link.href = url.href;
  }
}
