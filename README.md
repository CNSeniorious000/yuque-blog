# SvelteKit + Unocss + Yuque

> a simple blog template using Yuque as CMS

## Development

Content is read from [yuque-blog-content](https://github.com/CNSeniorious000/yuque-blog-content) through the GitHub API. Set `GITHUB_TOKEN` in `.env.local` (a fine-grained PAT scoped to read-only **Contents** on that repo is enough — prefer it over a full OAuth token) — without it the site has no posts to serve. The image-size collector (`bun run collect`) prefers a sibling `yuque-blog-content` checkout and falls back to the same API.

## Vercel ISR

Configure `GITHUB_TOKEN` in Vercel Production with read access to the content repository. The deployment doesn't include `.env.local`.

Set a private build-time `ISR_BYPASS_TOKEN` (at least 32 characters) on Vercel Production and the same value as the `BLOG_ISR_BYPASS_TOKEN` Actions secret in `yuque-blog-content`. Redeploy after changing it. Without a token these document routes stay dynamic.

The feed and sitemap refresh on every content push. For Markdown, Middleware rewrites common locales to separate ISR paths. Other locales keep server-side negotiation. The workflow reads `/isr` to refresh all active variants of the indexes and both the old and new post slugs. The year in each variant tracks the date formatter's omission of the current year.

Run `node --test tests/isr.test.mjs` after a Vercel build with a test token. The test substitutes a local GitHub response and needs no GitHub credentials.
