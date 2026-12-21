import type { RequestHandler } from "./$types";

import header from "./header.md?raw";
import { documentList, languageFor } from "#lib/server/documents.js";
import { formatDate, markdownResponse } from "#lib/utils.js";

export const GET: RequestHandler = async (event) => {
  const language = languageFor(event);
  const { origin } = event.url;

  const blocks = [header.replace("{}", origin).trim()];
  const posts = await documentList(event);

  blocks.push(`## Posts / more like Random Thoughts (top ${posts.length})`);

  blocks.push(posts.map(({ slug, title, created_at }) => {
    return `- [${title}](/blog/${slug}/llms.txt)` + ` (${formatDate(created_at, language)})`;
  }).join("\n"));

  const markdownOutput = blocks.join("\n\n");

  return markdownResponse(markdownOutput);
};
