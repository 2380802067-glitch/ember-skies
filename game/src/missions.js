// Three sorties over the Ember coast. Each mission is plain data plus a
// small state object the flight model advances; grading lives here too.

export const MISSIONS = [
  {
    id: "rings", name: "Ring Course", icon: "◎",
    brief: "Thread every glowing ring in order. Clean, centred passes build your combo.",
    start: { x: 0, z: -1500, y: 320, heading: 0, speed: 58 },
  },
  {
    id: "cargo", name: "Cargo Run", icon: "▣",
    brief: "Swoop low over a crate to hook it, then drop it (B) into the lit target zone.",
    start: { x: -600, z: -1200, y: 280, heading: 0.3, speed: 55 },
  },
  {
    id: "landing", name: "Landing Challenge", icon: "✈",
    brief: "Bring her home: touch down on the runway, slow and gentle, and stop on the strip.",
    start: { x: 0, z: -3400, y: 420, heading: 0, speed: 52 },
  },
];

export function makeRings() {
  // A slalom that climbs, banks east toward the mountains, then sweeps home
  // over the coast so the whole map gets shown off in one sortie.
  const pts = [
    [0, 330, -500], [260, 380, 350], [-180, 450, 1200], [420, 540, 2050],
    [1150, 640, 2600], [1500, 720, 1500], [900, 620, 450], [-250, 520, -250],
    [-1250, 440, -950], [-700, 370, -1850],
  ];
  return pts.map(([x, y, z], i) => ({ x, y, z, radius: 62, index: i, passed: false, quality: 0 }));
}

export function makeCargo() {
  return {
    crates: [
      { x: -900, z: 250, taken: false, delivered: false },
      { x: 950, z: 950, taken: false, delivered: false },
      { x: -1450, z: -1450, taken: false, delivered: false },
    ],
    zones: [
      { x: 950, z: 1900, radius: 190, name: "Port Sable" },
      { x: -900, z: 1100, radius: 190, name: "Emberwick" },
      { x: 250, z: 250, radius: 190, name: "the strip" },
    ],
    carrying: -1,
  };
}

export function newMissionState(id) {
  return {
    id, time: 0, score: 0, combo: 1, bestCombo: 1, done: false,
    rings: id === "rings" ? makeRings() : [],
    ringIndex: 0,
    cargo: id === "cargo" ? makeCargo() : null,
    message: "", messageUntil: 0,
    touchdown: null,
  };
}

export function objectiveOf(state) {
  if (!state) return null;
  if (state.id === "rings") {
    const ring = state.rings[state.ringIndex];
    return ring ? { x: ring.x, y: ring.y, z: ring.z, label: `Ring ${state.ringIndex + 1}/${state.rings.length}` } : null;
  }
  if (state.id === "cargo" && state.cargo) {
    const c = state.cargo;
    if (c.carrying >= 0) {
      const zone = c.zones[c.carrying];
      return { x: zone.x, y: 60, z: zone.z, label: `Drop at ${zone.name} (B)` };
    }
    const next = c.crates.findIndex((k) => !k.delivered);
    if (next >= 0) return { x: c.crates[next].x, y: 40, z: c.crates[next].z, label: "Hook the crate — fly low over it" };
    return null;
  }
  if (state.id === "landing") return { x: 0, y: 0, z: -600, label: "Land on runway 36" };
  return null;
}

export function gradeFor(state, plane) {
  let points = state.score;
  if (state.id === "rings") points += Math.max(0, 900 - state.time * 4) + plane.hull * 4;
  if (state.id === "cargo") points += Math.max(0, 700 - state.time * 3) + plane.hull * 3;
  if (state.id === "landing" && state.touchdown) {
    const t = state.touchdown;
    points += Math.max(0, 600 - Math.abs(t.speedKmh - 95) * 4 - Math.max(0, t.sink - 1.5) * 90)
      + (t.onCentreline ? 250 : 0) + plane.hull * 3;
  }
  const stars = points >= 1500 ? 3 : points >= 950 ? 2 : points >= 450 ? 1 : 0;
  const letter = points >= 1700 ? "S" : points >= 1350 ? "A" : points >= 950 ? "B" : points >= 550 ? "C" : "D";
  return { points: Math.round(points), stars, letter };
}
