/** Makes one element: a class, attributes, and children or text. */
type Child = Node | string | null | undefined;
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, name: string, more: Record<string, string> = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (name) e.className = name;
  for (const [k, v] of Object.entries(more)) e.setAttribute(k, v);
  for (const c of children) if (c != null) e.append(c);
  return e;
}
export function svg<K extends keyof SVGElementTagNameMap>(tag: K, more: Record<string, string | number>, ...children: SVGElement[]): SVGElementTagNameMap[K] {
  const e = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [k, v] of Object.entries(more)) e.setAttribute(k, String(v));
  e.append(...children);
  return e;
}
