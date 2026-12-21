import { Server } from "../.svelte-kit/output/server/index.js";
import { manifest } from "../.svelte-kit/output/server/manifest.js";
import middleware from "../middleware.js";
import assert from "node:assert/strict";
// eslint-disable-next-line test/no-import-node-test -- Exercise the built server in Node without a Vite transform.
import { it } from "node:test";

it("revalidation uses the path locale and a fresh revision even within the store TTL", async (t) => {
  const server = new Server(manifest);
  await server.init({ env: { GITHUB_TOKEN: "test" } });

  const date = "2020-08-15T12:00:00Z";
  const meta = { title: "Example", slug: "example", id: 1, updated_at: date, content_updated_at: date, created_at: date };
  const header = Object.entries(meta).map(([key, value]) => `${key}: ${JSON.stringify(value)}`).join("\n");
  let body = "Original";
  let corpusReads = 0;
  t.mock.method(globalThis, "fetch", (url, options) => {
    assert.equal(url, "https://api.github.com/graphql");
    if (JSON.parse(options.body).query.includes("tree:")) {
      corpusReads++;
    }
    const entries = body ? [{ name: "example.md", object: { text: `---\n${header}\n---\n\n${body}` } }] : [];
    if (body === "Edited") {
      entries.push({ name: "broken.md", object: { text: "missing front matter" } });
      // Equal update times exercise the slug tie-breaker in the document indexes.
      const invalidSlug = header.replace(/^slug: .+$/m, "slug: 123");
      entries.push({ name: "numeric.md", object: { text: `---\n${invalidSlug}\n---\n\nInvalid slug` } });
    }
    return Response.json({ data: { repository: { head: { oid: body || "empty" }, object: { oid: body || "empty" }, tree: { entries } } } });
  });

  const request = (path, language = "") => new Request(`https://example.org${path}`, { headers: { "Accept-Language": language } });
  const read = (path, language) => server.respond(request(path, language), { getClientAddress: () => "127.0.0.1" });
  const variants = await (await read("/isr")).json();
  const year = new Date().getUTCFullYear();
  assert.deepEqual(variants, ["default", "en", "en-US", "en-GB", "zh", "zh-CN", "zh-TW", "ja-JP"].map(locale => `${year}-${locale}`), "Build with ISR_BYPASS_TOKEN set");
  const path = "/blog/example/llms.txt";
  assert.equal(new URL(middleware(request(path, "ja")).headers.get("x-middleware-rewrite")).pathname, `/isr/${year}-ja-JP${path}`);
  const cold = await Promise.all(variants.map(variant => read(`/isr/${variant}${path}`)));
  assert.equal(corpusReads, 1);
  assert.equal(await cold.at(-1).text(), await (await read(path, "ja")).text());
  assert.equal(middleware(request(path, "fr-FR")).headers.get("x-middleware-next"), "1");
  assert.match(middleware(request(path, "zh;q=0.1,en-GB;q=0.9")).headers.get("x-middleware-rewrite"), /-en-GB\//);

  for (const variant of variants) {
    const locale = variant.split("-").slice(1).join("-");
    const lang = locale === "default" ? "" : locale;
    const target = `/isr/${variant}${path}`;
    assert.equal(new URL(middleware(request(path, lang)).headers.get("x-middleware-rewrite")).pathname, target);
    assert.equal(await (await read(target, lang === "zh" ? "en" : "zh")).text(), await (await read(path, lang)).text());
  }

  const feed = await read("/feed");
  const tag = feed.headers.get("etag");
  assert.ok(tag);
  assert.equal((await server.respond(new Request("https://example.org/feed", { headers: { "If-None-Match": tag } }), {})).status, 304);
  body = "Edited";
  const editedFeed = await read("/feed");
  assert.equal(editedFeed.status, 200);
  assert.ok(editedFeed.headers.get("etag"));
  assert.notEqual(editedFeed.headers.get("etag"), tag);
  const xml = await editedFeed.text();
  assert.match(xml, /Edited/);
  assert.doesNotMatch(xml, /Invalid slug/);
  assert.match(await (await read(`/isr/${variants[0]}/llms.txt`)).text(), /Example/);
  for (const variant of variants) {
    assert.match(await (await read(`/isr/${variant}${path}`)).text(), /Edited/);
  }
  // No matching article should survive a deletion.
  body = "";
  assert.equal((await read(`/isr/${variants[0]}${path}`)).status, 404);
});
