import { variantFor } from "./src/lib/locale.js";
import { next, rewrite } from "@vercel/functions/middleware";

export const config = { runtime: "nodejs", matcher: ["/llms.txt", "/llms-full.txt", "/blog/:slug/llms.txt"] };

/** @param {Request} request */
export default function middleware(request) {
  const variant = variantFor(request.headers.get("accept-language"));
  if (!variant || !["GET", "HEAD"].includes(request.method)) {
    return next();
  }
  const url = new URL(request.url);
  url.pathname = `/isr/${variant}${url.pathname}`;
  url.search = "";
  return rewrite(url);
}
