// Ember Skies — Ring Runner: shared constants, palette and small math helpers.
// Everything is in metres, metres/second and radians unless a name says otherwise.

export const TITLE = "Ember Skies";
export const SUBTITLE = "Ring Runner";

export const WORLD = {
  size: 9000,            // playable square, centred on the origin
  runway: { x: 0, z: -600, length: 1400, width: 60, heading: 0 },
  coastX: -2600,         // west of this line the ground becomes sea
  ceiling: 1600,
};

export const PLANE = {
  maxSpeed: 92,          // m/s at full throttle, level
  stallSpeed: 26,
  cruiseThrottle: 0.62,
  maxBank: 1.05,         // radians of roll the pilot can hold
  maxPitch: 0.55,
  fuelBurn: 0.55,        // percent per second at full throttle
};

export const PALETTE = {
  skyTop: "#2e6fb8", skyMid: "#7db6e4", skyLow: "#f7c98b", sun: "#fff3c4",
  sea: "#1f6f9e", seaDeep: "#155a86", sand: "#e8d29a",
  fieldA: "#7fae4c", fieldB: "#a9bd55", fieldC: "#5d9440", fieldD: "#c9b96a",
  forest: "#3d7038", rock: "#8a7f76", rockDark: "#6b6058", snow: "#f4f7fa",
  town: "#c8b8a4", roof: "#a85a44",
  hull: "#f2f4f6", hullShade: "#c9d2da", livery: "#e2543e", liveryDark: "#b53a2a",
  accent: "#ffb347", ring: "#ffd23e", ringNext: "#ff7847", good: "#52d273",
  ink: "#10222e", panel: "rgba(10,26,38,0.72)", panelEdge: "rgba(255,255,255,0.28)",
  hudText: "#eaf6ff", hudDim: "#9fc4dd", warn: "#ff5a4e",
};

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const headingDeg = (rad) => ((rad * 180 / Math.PI) % 360 + 360) % 360;
export const fmt = (v, digits = 0) => Number(v).toFixed(digits);
export const pad3 = (v) => String(Math.round(v)).padStart(3, "0");

// Deterministic hash so terrain, towns and trees are identical on every load
// and in every screenshot render.
export function hash2(x, z) {
  let h = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return h - Math.floor(h);
}
export function seededRange(seed, lo, hi) { return lo + hash2(seed, seed * 1.7) * (hi - lo); }
