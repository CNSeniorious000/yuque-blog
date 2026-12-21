import type { RequestEvent } from "@sveltejs/kit";

import { error } from "@sveltejs/kit";
import { getPostOr404 } from "#lib/api/each.js";
import { postFromMarkdown } from "#lib/api/frontmatter.js";
import { fetchCorpus, fetchHeadOid } from "#lib/api/github.js";
import { loadPosts } from "#lib/api/store.js";
import { variants } from "#lib/locale.js";
import { GITHUB_TOKEN, ISR_BYPASS_TOKEN } from "$app/env/private";

// Without a revalidation token a newly deployed cache would never get updates.
export const config = { isr: ISR_BYPASS_TOKEN ? { expiration: false, bypassToken: ISR_BYPASS_TOKEN, allowQuery: [] } : false } as const;

export function languageFor({ params: { variant }, request }: RequestEvent) {
  if (!variant) {
    return request.headers.get("accept-language");
  }
  if (!variants().includes(variant)) {
    error(404);
  }
  // The path alone determines the cached response, even on a headerless revalidation.
  const locale = variant.slice(5);
  return locale === "default" ? null : locale;
}

let snapshot: { oid: string; posts: Awaited<ReturnType<typeof loadPosts>> } | undefined;
let refreshing: ReturnType<typeof refresh> | undefined;

export async function documentPosts(event?: RequestEvent) {
  if ((event && !event.params.variant) || !config.isr) {
    return loadPosts();
  }
  // A push can arrive mid-fetch. Wait for the in-flight read, then check HEAD again before reusing it.
  for (let pending = refreshing; pending; pending = refreshing) {
    await pending;
  }
  refreshing = refresh().finally(() => {
    refreshing = undefined;
  });
  return refreshing;
}

async function refresh() {
  // A push can arrive inside the store's 60s TTL. Never persist stale or partially parsed snapshots in ISR.
  if (snapshot && (await fetchHeadOid(GITHUB_TOKEN)) === snapshot.oid) {
    return snapshot.posts;
  }
  const { oid, files } = await fetchCorpus(GITHUB_TOKEN);
  const posts = files.map(([name, text]) => postFromMarkdown(name, text));
  snapshot = { oid, posts: new Map(posts.map(post => [post.meta.slug, post])) };
  return snapshot.posts;
}

export async function documentArticle(event: RequestEvent, slug: string) {
  if (!event.params.variant || !config.isr) {
    return getPostOr404(slug);
  }
  const post = (await documentPosts()).get(slug);
  if (!post) {
    error(404, `Post not found: ${slug}`);
  }
  return { ...post.meta, body: post.body };
}

export async function documentList(event?: RequestEvent) {
  return [...(await documentPosts(event)).values()].map(post => post.meta).sort((a, b) => Date.parse(b.content_updated_at) - Date.parse(a.content_updated_at) || a.slug.localeCompare(b.slug));
}
