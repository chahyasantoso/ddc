type Child = Node | string | null | undefined;

/** Adds children or text at the end of a parent. (The Workers types claim `append` for their own HTML rewriter.) */
export function put(parent: Node, ...children: Child[]): void {
  for (const c of children) if (c != null) parent.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
}

/** Makes one element: a class, attributes, and children or text. */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, name: string, more: Record<string, string> = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (name) e.className = name;
  for (const [k, v] of Object.entries(more)) e.setAttribute(k, v);
  put(e, ...children);
  return e;
}

export function svg<K extends keyof SVGElementTagNameMap>(tag: K, more: Record<string, string | number>, ...children: SVGElement[]): SVGElementTagNameMap[K] {
  const e = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [k, v] of Object.entries(more)) e.setAttribute(k, String(v));
  put(e, ...children);
  return e;
}
