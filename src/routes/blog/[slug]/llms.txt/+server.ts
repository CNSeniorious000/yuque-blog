import type { RequestHandler } from "./$types";

import { documentArticle, languageFor } from "#lib/server/documents.js";
import { formatDate, markdownResponse, toLocalNlark } from "#lib/utils.js";

export const GET: RequestHandler = async (event) => {
  const language = languageFor(event);
  const { slug } = event.params;
  const { title, body, created_at } = await documentArticle(event, slug);

  return markdownResponse(`

# ${title} (${formatDate(created_at, language)})

${toLocalNlark(body)}

    `.trim());
};
