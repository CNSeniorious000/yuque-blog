// Accept-Language arrives raw: rank ranges by quality, keep only tags Intl accepts, treat "*" as absent
/** @param {string | null | undefined} acceptLanguage */
export function pickLocale(acceptLanguage) {
  const ranges = (acceptLanguage ?? "").split(",").map((range) => {
    const [tag, q] = range.trim().split(/;[ \t]*q=/i);
    const quality = Number(q);
    return { tag: tag.trim(), q: Number.isFinite(quality) ? quality : 1 };
  }).sort((a, b) => b.q - a.q);
  for (const { tag, q } of ranges) {
    if (!tag || tag === "*" || q <= 0) {
      continue;
    }
    try {
      return Intl.getCanonicalLocales(tag)[0];
    } catch {}
  }
  return undefined;
}

const locales = ["default", "en", "en-US", "en-GB", "zh", "zh-CN", "zh-TW", "ja-JP"];

// Dates omit the current year. Rotate the keys at New Year even without a content push.
/** @param {string} locale */
function variant(locale) {
  return `${new Date().getUTCFullYear()}-${locale}`;
}

export function variants() {
  return locales.map(variant);
}

/** @param {string | null} header */
export function variantFor(header) {
  const locale = pickLocale(header) ?? "default";
  if (locale === "ja") {
    return variant("ja-JP");
  }
  return locales.includes(locale) ? variant(locale) : undefined;
}
