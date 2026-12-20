// The Ember coast: deterministic terrain features the renderer projects.
// Coast and sea to the west, patchwork fields in the middle, a mountain
// wall to the east, one runway, two towns and scattered tree clusters.

import { WORLD, hash2, seededRange } from "./config.js";

export const MOUNTAINS = [];
for (let i = 0; i < 26; i++) {
  MOUNTAINS.push({
    x: 2400 + hash2(i, 3) * 2200,
    z: -4200 + i * 340 + hash2(i, 7) * 260,
    height: 420 + hash2(i, 11) * 620,
    radius: 620 + hash2(i, 13) * 620,
  });
}
// A nearer ridge south-east so the cover shot has layered depth.
for (let i = 0; i < 8; i++) {
  MOUNTAINS.push({ x: 1500 + i * 260, z: -2600 - hash2(i, 21) * 700,
    height: 300 + hash2(i, 23) * 320, radius: 520 + hash2(i, 29) * 380 });
}

export const TOWNS = [
  { x: -900, z: 700, radius: 520, name: "Emberwick" },
  { x: 950, z: 1500, radius: 430, name: "Port Sable" },
  { x: -1500, z: -1900, radius: 380, name: "Lowmarsh" },
];

export const BUILDINGS = [];
for (const town of TOWNS) {
  for (let i = 0; i < 90; i++) {
    const a = hash2(i, town.x) * Math.PI * 2;
    const r = Math.sqrt(hash2(i, town.z)) * town.radius;
    BUILDINGS.push({
      x: town.x + Math.cos(a) * r, z: town.z + Math.sin(a) * r * 0.8,
      w: seededRange(i + town.x, 22, 46), h: seededRange(i + town.z, 14, 58),
      tone: hash2(i, 41),
    });
  }
}

export const TREES = [];
for (let i = 0; i < 900; i++) {
  const x = -2400 + hash2(i, 51) * 4600;
  const z = -4200 + hash2(i, 53) * 8400;
  if (Math.abs(x - WORLD.runway.x) < 160 && Math.abs(z - WORLD.runway.z) < 900) continue;
  TREES.push({ x, z, s: 0.7 + hash2(i, 57) * 0.9 });
}

export const CLOUDS = [];
for (let i = 0; i < 46; i++) {
  CLOUDS.push({
    x: -4200 + hash2(i, 61) * 8400, z: -4200 + hash2(i, 67) * 8400,
    y: 620 + hash2(i, 71) * 520, s: 90 + hash2(i, 73) * 190,
  });
}

// Ground colour for one terrain cell. Sea west of the coast, a sand fringe,
// then a patchwork of fields with the odd forest block.
export function groundTone(cx, cz) {
  const coast = WORLD.coastX + Math.sin(cz * 0.00045) * 420;
  if (cx < coast - 140) return hash2(cx, cz) > 0.5 ? "sea" : "seaDeep";
  if (cx < coast + 120) return "sand";
  const h = hash2(Math.floor(cx / 300), Math.floor(cz / 300));
  if (h > 0.86) return "forest";
  return ["fieldA", "fieldB", "fieldC", "fieldD"][Math.floor(h * 16) % 4];
}

export function terrainHeight(x, z) {
  let h = 0;
  for (const m of MOUNTAINS) {
    const d = Math.hypot(x - m.x, z - m.z);
    if (d < m.radius) h = Math.max(h, m.height * (1 - d / m.radius));
  }
  return h;
}

export function onRunway(x, z) {
  const r = WORLD.runway;
  return Math.abs(x - r.x) <= r.width / 2 && Math.abs(z - r.z) <= r.length / 2;
}
