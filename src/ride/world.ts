/** What every scene is built from: the stage, the score, the stops and the way between them. */
import type { Route } from "./geo";
import type { Score, Stop } from "./score";
import type { Stage } from "./stage";

export interface World {
  stage: Stage;
  score: Score;
  stops: readonly Stop[];
  route: Route;
}
