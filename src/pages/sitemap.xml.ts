/** The pages that search engines should know. The others say `noindex` themselves. */
import type { APIRoute } from "astro";

const PAGES = ["/"];

export const GET: APIRoute = ({ site }) => {
  const entries = PAGES.map((page) => `<url><loc>${new URL(page, site)}</loc></url>`).join("");
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${entries}</urlset>\n`,
    { headers: { "content-type": "application/xml; charset=utf-8" } },
  );
};
