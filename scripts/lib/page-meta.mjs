/**
 * Search and link-preview metadata rules for check:site, as pure functions so tests
 * can pin them. Clients find the portfolio through search results and shared links,
 * so every crawled page needs exactly one non-empty <title>, one meta description
 * and one canonical link that points at its own path on the production site URL,
 * and no two pages may share a title, description or canonical. The X card says the same as
 * the Open Graph one: a page that sets only one of them inherits the home page's other. A crawled page must
 * not say `noindex`. The not-found page is the opposite case: exactly one robots tag,
 * `noindex`, and no canonical, so a crawler gets one clear answer for an unknown URL.
 */

/** Runs in the browser: the raw metadata of the current page. */
export function readPageMeta() {
  return {
    titles: [...document.querySelectorAll("head > title")].map((el) => el.textContent ?? ""),
    descriptions: [...document.querySelectorAll('meta[name="description"]')].map(
      (el) => el.getAttribute("content") ?? "",
    ),
    canonicals: [...document.querySelectorAll('link[rel="canonical"]')].map((el) => el.getAttribute("href") ?? ""),
    robots: [...document.querySelectorAll('meta[name="robots"]')].map((el) => el.getAttribute("content") ?? ""),
    share: Object.fromEntries(
      ["og:title", "og:description", "twitter:title", "twitter:description"].map((name) => [
        name,
        document.querySelector(`meta[property="${name}"], meta[name="${name}"]`)?.getAttribute("content") ?? "",
      ]),
    ),
  };
}

/** The production URL from src/data/site.ts (`url: "https://..."`), or null. */
export function siteUrlFrom(source) {
  const match = /\burl:\s*"(https:\/\/[^"]+)"/.exec(source);
  return match ? match[1].replace(/\/+$/, "") : null;
}

function saysNoindex(content) {
  return content
    .toLowerCase()
    .split(",")
    .some((d) => ["noindex", "none"].includes(d.trim()));
}

function samePath(a, b) {
  const trim = (p) => (p.length > 1 ? p.replace(/\/+$/, "") : p);
  return trim(a) === trim(b);
}

/** Problems with one page's metadata; an empty list when it is fine. */
export function metaProblems(meta, pathname, siteUrl) {
  const found = [];
  const one = (values, name) => {
    const filled = values.filter((v) => v.trim() !== "");
    if (values.length > 1) {
      found.push(`${values.length} ${name} tags (want exactly one)`);
      return null;
    }
    if (filled.length === 0) found.push(`no ${name}`);
    return filled[0] ?? null;
  };
  one(meta.titles, "title");
  one(meta.descriptions, "meta description");
  const robots = meta.robots ?? [];
  if (robots.length > 1) found.push(`${robots.length} robots meta tags (want at most one)`);
  if (robots.some(saysNoindex)) found.push(`robots meta says noindex: ${robots.join(" | ")}`);
  const canonical = one(meta.canonicals, "canonical link");
  if (canonical !== null) {
    let url = null;
    try {
      url = new URL(canonical);
    } catch {
      found.push(`canonical link is not an absolute URL: ${canonical}`);
    }
    if (url) {
      const site = new URL(siteUrl);
      if (url.origin !== site.origin) found.push(`canonical link ${canonical} is not on ${site.origin}`);
      else if (!samePath(url.pathname, pathname) || url.search || url.hash) {
        found.push(`canonical link ${canonical} does not point at ${pathname}`);
      }
    }
  }
  return found;
}

/**
 * Pages that share a title, description or canonical. `pages` maps a pathname to the
 * meta read from it; each repeated value is reported once, naming every page.
 */
export function duplicateProblems(pages) {
  const found = [];
  for (const [field, name] of [
    ["titles", "title"],
    ["descriptions", "meta description"],
    ["canonicals", "canonical link"],
  ]) {
    const byValue = new Map();
    for (const [pathname, meta] of Object.entries(pages)) {
      const value = (meta[field][0] ?? "").trim();
      if (!value) continue;
      byValue.set(value, [...(byValue.get(value) ?? []), pathname]);
    }
    for (const [value, paths] of byValue) {
      if (paths.length > 1) found.push(`same ${name} on ${paths.join(", ")}: "${value}"`);
    }
  }
  return found;
}

/** Problems with what a shared link shows: each field filled, and the same on X as elsewhere. */
export function shareProblems(share) {
  return ["title", "description"].flatMap((field) => {
    const og = share[`og:${field}`].trim();
    const x = share[`twitter:${field}`].trim();
    if (!og || !x) return [`no ${og ? "twitter" : "og"}:${field}`];
    return og === x ? [] : [`twitter:${field} "${x}" differs from og:${field} "${og}"`];
  });
}

/** Problems with the not-found page's metadata: one `noindex` robots tag, no canonical. */
export function notFoundMetaProblems(meta) {
  const found = [];
  const robots = meta.robots ?? [];
  if (robots.length !== 1) found.push(`${robots.length} robots meta tags (want exactly one, noindex)`);
  else if (!saysNoindex(robots[0])) found.push(`robots meta is "${robots[0]}", want noindex`);
  if (meta.canonicals.length > 0) found.push(`canonical link on the not-found page: ${meta.canonicals.join(", ")}`);
  return found;
}
