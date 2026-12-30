import { loadProducts } from "../catalog.js";

const slug = new URLSearchParams(location.search).get("app");
if (slug) {
  const apps = await loadProducts();
  if (apps.some(app => app.appSlug === slug)) {
    for (const link of document.querySelectorAll("#refund-help, [data-refund-contact], .nav a[href='/contact/']")) {
      const url = new URL(link.href);
      url.searchParams.set("app", slug);
      link.href = url.href;
    }
  }
}
