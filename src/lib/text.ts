/** Text and addresses of photos, the same on the server and in the page. */

/** A caption without the stars that set `*words*` in italics. */
export const plain = (caption: string): string => caption.replace(/\*([^*\n]+)\*/g, '$1');

/** A smaller copy of a photo, where its host makes one: Cloudinary does it from the address alone. */
export function sized(url: string, width: number): string {
  return /^https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/(?!.*\bw_\d)/.test(url)
    ? url.replace('/upload/', `/upload/f_auto,q_auto,c_limit,w_${width}/`)
    : url;
}
