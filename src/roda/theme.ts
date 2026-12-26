/** The colours that more than one place uses. The page's CSS reads the same ones, as `--yellow` and so on. */
export const COLOR = {
  yellow: "#ffc21a",
  ink: "#17150f",
  cream: "#fff3dc",
  coral: "#ff6a3d",
  night: "#07383a",
  yolk: "#ffd045",
  sky: "#9bd6f2",
  navy: "#12305c",
  lime: "#c6dc3f",
  red: "#c21f30",
  jungle: "#0a3f2e",
  bamboo: "#ffd98a",
  water: "#14a9ad",
  foam: "#eafaf6",
  pink: "#d62f6b",
  blue: "#2a3bf0",
  paper: "#fffaf0",
  pave: "#042628",
  counter: "#1f8a5b",
} as const;
export type Color = keyof typeof COLOR;

/** The colour of a scene's ground, and whether what is printed on it has to be dark or light to show. */
export interface Ground {
  readonly color: Color;
  readonly print: "dark" | "light";
}

/** A colour as the CSS knows it. */
export const cssColor = (name: Color) => `var(--${name})`;

/** The colours as CSS variables, for the page's `<html style>`. */
export const colorVariables = Object.entries(COLOR)
  .map(([name, value]) => `--${name}:${value}`)
  .join(";");
