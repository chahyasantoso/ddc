/** Text and addresses, the same on the server and in the page. */

const ESCAPE: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" };
/** A caption as HTML: everything escaped, `*words*` set in italics. */
export const rich = (caption: string): string =>
  caption.replace(/[&<>"]/g, (c) => ESCAPE[c]!).replace(/\*([^*\n]+)\*/g, "<em>$1</em>");
export const plain = (caption: string): string => caption.replace(/\*([^*\n]+)\*/g, "$1");

/** A smaller copy of a photo, where its host makes one: Cloudinary does it from the address alone. */
export function sized(url: string, width: number): string {
  return /^https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/(?!.*\bw_\d)/.test(url)
    ? url.replace("/upload/", `/upload/f_auto,q_auto,c_limit,w_${width}/`)
    : url;
}

/** Names for the stops' anchors: `bandung`, then `bandung-2` for the second one. */
export function slugs(names: readonly string[]): string[] {
  const seen = new Map<string, number>();
  return names.map((name, i) => {
    const slug = name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || `henti-${i + 1}`;
    const n = (seen.get(slug) ?? 0) + 1;
    seen.set(slug, n);
    return n === 1 ? slug : `${slug}-${n}`;
  });
}
