import type { RequestHandler } from "./$types";

import header from "../llms.txt/header.md?raw";
import { documentPosts, languageFor } from "#lib/server/documents.js";
import { formatDate, markdownResponse, toLocalNlark } from "#lib/utils.js";

export const GET: RequestHandler = async (event) => {
  const language = languageFor(event);
  const { origin } = event.url;

  let blocks = [header.replace("{}", origin).trim()];
  const posts = [...(await documentPosts(event)).values()].sort((a, b) => Date.parse(b.meta.content_updated_at) - Date.parse(a.meta.content_updated_at) || a.meta.slug.localeCompare(b.meta.slug));

  blocks.push(`## Posts / more like Random Thoughts (top ${posts.length})`);

  blocks = blocks.concat(posts.map(({ meta: { slug, title, created_at }, body }) => {
    const md = toLocalNlark(body).trim();
    return `# [${title}](/blog/${slug})` + ` (${formatDate(created_at, language)})` + `\n\n${md}`;
  }));

  const markdownOutput = blocks.join("\n\n");

  return markdownResponse(markdownOutput);
};
