// Deterministic showcase scenes, shared by the browser (?shot=cover etc.)
// and the offline screenshot render, so the pictures are the game's own
// paint code in staged-but-honest moments of each sortie.

import { newPlane } from "./aircraft.js";
import { newMissionState } from "./missions.js";
import { paintScene } from "./render.js";
import { paintHud, paintTitle, paintMinimap } from "./hud.js";

function staged(missionId, planePatch, statePatch = {}) {
  const state = newMissionState(missionId);
  Object.assign(state, statePatch);
  const plane = newPlane({ x: 0, z: 0, y: 350, heading: 0, speed: 60 });
  Object.assign(plane, planePatch);
  return { plane, state };
}

export const SHOT_NAMES = ["cover", "cockpit", "map", "landing"];

export function paintShot(ctx, W, H, name) {
  if (name === "cover") {
    // Chase view, gentle bank, ring 1 dead ahead over fields toward the
    // mountain wall, runway behind-left, HUD lit.
    const { plane, state } = staged("rings",
      { x: -18, z: -790, y: 332, heading: 0.06, speed: 61, bank: 0.22, pitch: 0.05,
        throttle: 0.72, vy: 3.2, fuel: 86, propAngle: 0.7 },
      { time: 14, score: 0, message: "Ring 1 ahead — fly through the hoop!", messageUntil: 99 });
    paintScene(ctx, W, H, plane, state, { time: 14 });
    paintHud(ctx, W, H, plane, state);
    return;
  }
  if (name === "cockpit") {
    // Cockpit view threading ring 4, gauges and compass live.
    const { plane, state } = staged("rings",
      { x: 330, z: 1720, y: 528, heading: 0.24, speed: 64, bank: -0.3, pitch: 0.08,
        throttle: 0.78, vy: 4.6, fuel: 74, propAngle: 2.1 },
      { time: 58, score: 1240, combo: 3, ringIndex: 3,
        message: "Clean ring +320  combo x3", messageUntil: 99 });
    state.rings.forEach((r, i) => { r.passed = i < 3; });
    paintScene(ctx, W, H, plane, state, { view: "cockpit", time: 58 });
    paintHud(ctx, W, H, plane, state);
    return;
  }
  if (name === "map") {
    // Title screen over a scenic bank, with the full course map inset.
    const { plane, state } = staged("rings",
      { x: -1150, z: -350, y: 470, heading: 0.85, speed: 58, bank: 0.42, pitch: 0.03,
        throttle: 0.66, propAngle: 1.3 },
      { time: 30, ringIndex: 1 });
    state.rings[0].passed = true;
    paintScene(ctx, W, H, plane, state, { time: 30 });
    paintTitle(ctx, W, H, 0, 30);
    paintMinimap(ctx, 20, 20, 262, plane, state, true);
    return;
  }
  // Landing: short final over the threshold, gear down, runway filling frame.
  const { plane, state } = staged("landing",
    { x: 155, z: -1680, y: 72, heading: -0.17, speed: 34, bank: -0.2, pitch: -0.06,
      throttle: 0.34, vy: -3.1, fuel: 61, gearDown: true, propAngle: 3.4 },
    { time: 74, message: "Short final — 66 kt, gentle sink. Flare over the numbers.", messageUntil: 99 });
  paintScene(ctx, W, H, plane, state, { time: 74 });
  paintHud(ctx, W, H, plane, state);
}
