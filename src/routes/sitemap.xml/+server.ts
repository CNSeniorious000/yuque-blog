import type { RequestHandler } from "./$types";

import { documentList } from "#lib/server/documents.js";
import { xmlResponse } from "#lib/utils.js";
import { escape } from "#lib/xml.js";

export { config } from "#lib/server/documents.js";

export const GET: RequestHandler = async ({ url: { origin } }) => {
  const articles = await documentList();

  const entries = articles.map(({ slug, content_updated_at }) => `
    <url>
      <loc>${escape(`${origin}/blog/${slug}`)}</loc>
      <lastmod>${escape(content_updated_at)}</lastmod>
      <priority>0.8</priority>
    </url>`).join("\n");

  return xmlResponse(`
    <?xml version="1.0" encoding="UTF-8"?>
    <urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.sitemaps.org/schemas/sitemap/0.9 http://www.sitemaps.org/schemas/sitemap/0.9/sitemap.xsd">
      <url>
        <loc>${escape(origin)}</loc>
        ${articles.length ? `<lastmod>${escape(articles[0].content_updated_at)}</lastmod>` : ""}
        <priority>1.0</priority>
      </url>
      <url>
        <loc>${escape(`${origin}/blog`)}</loc>
        ${articles.length ? `<lastmod>${escape(articles[0].content_updated_at)}</lastmod>` : ""}
        <priority>1.0</priority>
        <changefreq>daily</changefreq>
      </url>
      ${entries}
    </urlset>
  `.trim());
};
