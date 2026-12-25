/** The kinds of things that the engine moves. */
import type { Element as Moved } from "gerak";
import type { Object3D } from "three";
import type { Drop } from "./drops";

/** A thing the page moves but never shows: numbers that others derive from. */
export class Ghost {
  constructor(readonly name: string) {}
}
export type Thing = HTMLElement | Object3D | Drop | Ghost;
export type Mover = Moved<Thing>;
