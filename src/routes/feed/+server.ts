import type { RequestHandler } from "./$types";

import { documentPosts } from "#lib/server/documents.js";
import { toLocalNlark, xmlResponse } from "#lib/utils.js";
import { escape } from "#lib/xml.js";
import { marked } from "marked";

export { config } from "#lib/server/documents.js";

export const GET: RequestHandler = async ({ url: { origin } }) => {
  const posts = await documentPosts();
  const articles = [...posts.values()].sort((a, b) => Date.parse(b.meta.content_updated_at) - Date.parse(a.meta.content_updated_at) || a.meta.slug.localeCompare(b.meta.slug));

  const entries = articles.map(({ meta: { id, slug, title, summary, created_at, content_updated_at }, body }) => {
    const content = marked.parse(toLocalNlark(body, `${origin}/nlark/`), { async: false });

    return `
      <entry>
        <id>${escape(id)}</id>
        <title>${escape(title)}</title>
        <link href="${escape(`${origin}/blog/${slug}`)}" />
        <author>
          <name>Muspi Merol 庄毅辉</name>
        </author>
        <summary>${escape(summary)}</summary>
        <content type="html">${escape(content)}</content>
        <published>${escape(created_at)}</published>
        <updated>${escape(content_updated_at)}</updated>
      </entry>`;
  }).join("\n");

  const xml = `
    <?xml version="1.0" encoding="UTF-8" ?>
    <feed xmlns="http://www.w3.org/2005/Atom">
      <title>Muspi Merol</title>
      <subtitle>Muspi Merol's Blog</subtitle>
      <link href="${escape(`${origin}/blog`)}" />
      <updated>${escape(articles[0]?.meta.content_updated_at ?? "1970-01-01T00:00:00Z")}</updated>
      <id>${escape(origin)}</id>
      ${entries}
    </feed>
  `.trim();
  // Edits and deletions can change the feed without advancing its latest post timestamp.
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(xml));
  const response = xmlResponse(xml);
  response.headers.set("ETag", `"${btoa(String.fromCharCode(...new Uint8Array(digest)))}"`);
  return response;
};
