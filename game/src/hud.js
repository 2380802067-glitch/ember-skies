// HUD and screens: big readable ALT / SPD / HDG panels, compass tape,
// artificial horizon, throttle-fuel-hull bars, minimap, objective arrow,
// plus title, pause, help and results screens.

import { PALETTE as P, TITLE, SUBTITLE, clamp, fmt, pad3, headingDeg, wrapAngle } from "./config.js";
import { MISSIONS, objectiveOf, gradeFor } from "./missions.js";
import { MOUNTAINS, TOWNS } from "./world.js";
import { WORLD } from "./config.js";

function panel(ctx, x, y, w, h, r = 12) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = P.panel; ctx.fill();
  ctx.strokeStyle = P.panelEdge; ctx.lineWidth = 1.5; ctx.stroke();
}
function label(ctx, text, x, y, size = 13, colour = P.hudDim, align = "left", weight = 700) {
  ctx.fillStyle = colour; ctx.textAlign = align;
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.fillText(text, x, y);
}

export function paintHud(ctx, W, H, plane, state, opts = {}) {
  const altFt = Math.max(0, plane.y) * 3.281;
  const spdKt = plane.speed * 1.944;
  const hdg = headingDeg(plane.heading);

  // Left instrument stack: ALT and SPD huge, V/S beneath.
  panel(ctx, 18, 18, 196, 150);
  label(ctx, "ALT  FT", 36, 46);
  label(ctx, fmt(altFt), 36, 92, 46, P.hudText, "left", 800);
  label(ctx, "SPD  KT", 36, 118);
  label(ctx, fmt(spdKt), 118, 118, 30, spdKt < 55 ? P.warn : P.hudText, "left", 800);
  label(ctx, `V/S ${plane.vy >= 0 ? "+" : ""}${fmt(plane.vy * 196.85)} fpm`, 36, 150, 15,
    plane.vy < -6 ? P.warn : P.hudDim);

  // Right stack: heading, throttle, fuel, hull.
  panel(ctx, W - 214, 18, 196, 150);
  label(ctx, "HDG", W - 196, 46);
  label(ctx, `${pad3(hdg)}°`, W - 196, 92, 46, P.hudText, "left", 800);
  bar(ctx, W - 196, 104, 160, 12, plane.throttle, P.accent, "THR");
  bar(ctx, W - 196, 126, 160, 12, plane.fuel / 100, plane.fuel < 20 ? P.warn : P.good, "FUEL");
  bar(ctx, W - 196, 148, 160, 12, plane.hull / 100, plane.hull < 40 ? P.warn : "#7db6e4", "HULL");

  paintCompassTape(ctx, W, hdg);
  paintHorizon(ctx, 104, H - 92, 62, plane);
  paintMinimap(ctx, W - 196, H - 196, 178, plane, state);
  paintMissionBanner(ctx, W, plane, state);
  if (plane.stalled) {
    panel(ctx, W / 2 - 110, H * 0.30, 220, 52);
    label(ctx, "⚠ STALL — nose down, add power", W / 2, H * 0.30 + 33, 16, P.warn, "center", 800);
  }
  if (opts.mouseSteer) label(ctx, "MOUSE STEER ON (M)", W / 2, H - 18, 13, P.accent, "center");
}

function bar(ctx, x, y, w, h, frac, colour, name) {
  label(ctx, name, x, y + h - 1, 11);
  ctx.fillStyle = "rgba(255,255,255,0.16)";
  ctx.beginPath(); ctx.roundRect(x + 42, y, w - 42, h, 5); ctx.fill();
  ctx.fillStyle = colour;
  ctx.beginPath(); ctx.roundRect(x + 42, y, Math.max(4, (w - 42) * clamp(frac, 0, 1)), h, 5); ctx.fill();
}

function paintCompassTape(ctx, W, hdg) {
  const w = 420, x = W / 2 - w / 2, y = 16;
  panel(ctx, x, y, w, 46);
  const names = { 0: "N", 45: "NE", 90: "E", 135: "SE", 180: "S", 225: "SW", 270: "W", 315: "NW" };
  for (let d = -60; d <= 60; d += 15) {
    const deg = ((Math.round((hdg + d) / 15) * 15) % 360 + 360) % 360;
    const offset = ((deg - hdg + 540) % 360) - 180;
    const tx = W / 2 + offset * 3.4;
    if (tx < x + 14 || tx > x + w - 14) continue;
    ctx.strokeStyle = P.hudDim; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(tx, y + 30); ctx.lineTo(tx, y + 40); ctx.stroke();
    label(ctx, names[deg] || pad3(deg), tx, y + 24, names[deg] ? 17 : 12,
      names[deg] ? P.hudText : P.hudDim, "center", 800);
  }
  ctx.fillStyle = P.accent;
  ctx.beginPath(); ctx.moveTo(W / 2 - 8, y + 46); ctx.lineTo(W / 2 + 8, y + 46);
  ctx.lineTo(W / 2, y + 34); ctx.closePath(); ctx.fill();
}

export function paintHorizon(ctx, cx, cy, r, plane) {
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.clip();
  ctx.translate(cx, cy); ctx.rotate(-plane.bank);
  const pitchPx = clamp(plane.pitch, -0.6, 0.6) * r * 1.5;
  ctx.fillStyle = "#3d7ca8"; ctx.fillRect(-r * 1.6, -r * 1.6 + pitchPx, r * 3.2, r * 1.6);
  ctx.fillStyle = "#7a5c38"; ctx.fillRect(-r * 1.6, pitchPx, r * 3.2, r * 1.6);
  ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(-r * 1.6, pitchPx); ctx.lineTo(r * 1.6, pitchPx); ctx.stroke();
  ctx.strokeStyle = "rgba(255,255,255,0.65)"; ctx.lineWidth = 1.5;
  for (const off of [-0.45, 0.45]) {
    ctx.beginPath(); ctx.moveTo(-r * 0.4, pitchPx + off * r);
    ctx.lineTo(r * 0.4, pitchPx + off * r); ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = P.panelEdge; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.stroke();
  // Fixed aeroplane symbol.
  ctx.strokeStyle = P.accent; ctx.lineWidth = 4; ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.62, cy); ctx.lineTo(cx - r * 0.2, cy); ctx.lineTo(cx, cy + r * 0.14);
  ctx.lineTo(cx + r * 0.2, cy); ctx.lineTo(cx + r * 0.62, cy); ctx.stroke();
  ctx.fillStyle = P.accent; ctx.beginPath(); ctx.arc(cx, cy, 4, 0, 7); ctx.fill();
}

export function paintMinimap(ctx, x, y, size, plane, state, big = false) {
  panel(ctx, x, y, size, size, 14);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x, y, size, size, 14); ctx.clip();
  const toMap = (wx, wz) => [
    x + ((wx + WORLD.size / 2) / WORLD.size) * size,
    y + size - ((wz + WORLD.size / 2) / WORLD.size) * size,
  ];
  ctx.fillStyle = "#79a854"; ctx.fillRect(x, y, size, size);
  ctx.fillStyle = P.sea;
  const [coastX] = toMap(WORLD.coastX, 0);
  ctx.fillRect(x, y, coastX - x, size);
  ctx.fillStyle = "rgba(138,127,118,0.85)";
  for (const m of MOUNTAINS) {
    const [mx, my] = toMap(m.x, m.z);
    const r = (m.radius / WORLD.size) * size;
    ctx.beginPath(); ctx.moveTo(mx - r, my + r * 0.6); ctx.lineTo(mx, my - r);
    ctx.lineTo(mx + r, my + r * 0.6); ctx.closePath(); ctx.fill();
  }
  for (const town of TOWNS) {
    const [tx, ty] = toMap(town.x, town.z);
    ctx.fillStyle = "#e8dcc4"; ctx.beginPath(); ctx.arc(tx, ty, big ? 7 : 4, 0, 7); ctx.fill();
    if (big) label(ctx, town.name, tx, ty - 12, 14, "#10222e", "center", 800);
  }
  const r = WORLD.runway;
  const [rx1, ry1] = toMap(r.x, r.z - r.length / 2);
  const [rx2, ry2] = toMap(r.x, r.z + r.length / 2);
  ctx.strokeStyle = "#2c333a"; ctx.lineWidth = big ? 9 : 5; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(rx1, ry1); ctx.lineTo(rx2, ry2); ctx.stroke();
  if (big) label(ctx, "RWY 36", rx1 + 34, (ry1 + ry2) / 2, 14, "#10222e", "left", 800);

  if (state?.id === "rings") {
    state.rings.forEach((ring, i) => {
      const [gx, gy] = toMap(ring.x, ring.z);
      ctx.strokeStyle = ring.passed ? P.good : i === state.ringIndex ? P.ringNext : P.ring;
      ctx.lineWidth = big ? 4 : 2.5;
      ctx.beginPath(); ctx.arc(gx, gy, big ? 11 : 6, 0, 7); ctx.stroke();
      if (big) label(ctx, String(i + 1), gx, gy + 5, 13, "#10222e", "center", 800);
    });
    ctx.strokeStyle = "rgba(255,255,255,0.55)"; ctx.lineWidth = 2; ctx.setLineDash([6, 6]);
    ctx.beginPath();
    state.rings.forEach((ring, i) => { const [gx, gy] = toMap(ring.x, ring.z); i ? ctx.lineTo(gx, gy) : ctx.moveTo(gx, gy); });
    ctx.stroke(); ctx.setLineDash([]);
  }
  if (state?.id === "cargo" && state.cargo) {
    state.cargo.crates.forEach((crate, i) => {
      if (crate.delivered) return;
      const [gx, gy] = toMap(crate.x, crate.z);
      ctx.fillStyle = "#b5793a"; ctx.fillRect(gx - 6, gy - 6, 12, 12);
      const zone = state.cargo.zones[i];
      const [zx, zy] = toMap(zone.x, zone.z);
      ctx.strokeStyle = P.good; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(zx, zy, big ? 16 : 9, 0, 7); ctx.stroke();
    });
  }
  // The aeroplane, rotated to heading.
  const [px, py] = toMap(plane.x, plane.z);
  ctx.save(); ctx.translate(px, py); ctx.rotate(plane.heading);
  ctx.fillStyle = "#ffffff"; ctx.strokeStyle = P.liveryDark; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, -13); ctx.lineTo(9, 10); ctx.lineTo(0, 5);
  ctx.lineTo(-9, 10); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.restore();
  label(ctx, "N ↑", x + size - 14, y + 22, 14, P.hudText, "right", 800);
}

function paintMissionBanner(ctx, W, plane, state) {
  if (!state) return;
  const mission = MISSIONS.find((m) => m.id === state.id);
  const objective = objectiveOf(state);
  panel(ctx, W / 2 - 270, 74, 540, 58);
  const mins = Math.floor(state.time / 60), secs = Math.floor(state.time % 60);
  label(ctx, `${mission.icon} ${mission.name}   ⏱ ${mins}:${String(secs).padStart(2, "0")}   Score ${state.score}` +
    (state.id === "rings" ? `   Combo x${state.combo}` : ""),
    W / 2, 100, 19, P.hudText, "center", 800);
  if (objective) {
    const dist = Math.hypot(plane.x - objective.x, plane.z - objective.z);
    const rel = wrapAngle(Math.atan2(objective.x - plane.x, objective.z - plane.z) - plane.heading);
    label(ctx, `${objective.label}  ·  ${dist >= 1000 ? `${fmt(dist / 1000, 1)} km` : `${fmt(dist)} m`}`,
      W / 2 - 14, 124, 16, P.accent, "center", 700);
    // Objective arrow, rotated to relative bearing.
    ctx.save();
    ctx.translate(W / 2 + 238, 103); ctx.rotate(rel);
    ctx.fillStyle = P.ringNext;
    ctx.beginPath(); ctx.moveTo(0, -13); ctx.lineTo(9, 9); ctx.lineTo(0, 4);
    ctx.lineTo(-9, 9); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  if (state.message && state.time < state.messageUntil) {
    panel(ctx, W / 2 - 300, 142, 600, 44);
    label(ctx, state.message, W / 2, 170, 20, "#ffffff", "center", 800);
  }
}

export function paintTitle(ctx, W, H, selected, time = 0) {
  ctx.fillStyle = "rgba(8,24,38,0.42)"; ctx.fillRect(0, 0, W, H);
  label(ctx, "✈", W / 2, H * 0.16, 54, P.accent, "center");
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.45)"; ctx.shadowBlur = 18; ctx.shadowOffsetY = 4;
  label(ctx, TITLE.toUpperCase(), W / 2, H * 0.27, 84, "#ffffff", "center", 900);
  ctx.restore();
  label(ctx, `— ${SUBTITLE} —`, W / 2, H * 0.325, 30, P.ring, "center", 800);
  label(ctx, "Three sorties over the Ember coast: rings, cargo and one honest landing.",
    W / 2, H * 0.375, 19, P.hudText, "center", 600);
  MISSIONS.forEach((mission, i) => {
    const w = 620, h = 74, x = W / 2 - w / 2, y = H * 0.43 + i * (h + 16);
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 16);
    ctx.fillStyle = i === selected ? "rgba(226,84,62,0.92)" : "rgba(10,26,38,0.78)"; ctx.fill();
    ctx.strokeStyle = i === selected ? "#ffd23e" : P.panelEdge; ctx.lineWidth = i === selected ? 3 : 1.5; ctx.stroke();
    label(ctx, `${i + 1}.  ${mission.icon}  ${mission.name}`, x + 28, y + 34, 26, "#ffffff", "left", 800);
    label(ctx, mission.brief, x + 28, y + 60, 15, i === selected ? "#ffe9d9" : P.hudDim, "left", 600);
  });
  label(ctx, "↑ ↓ choose · Enter fly · Arrows pitch/roll · Shift/Ctrl throttle · M mouse steer · H help",
    W / 2, H * 0.94, 17, P.hudText, "center", 700);
}

export function paintPause(ctx, W, H) {
  ctx.fillStyle = "rgba(8,24,38,0.62)"; ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 240, H / 2 - 130, 480, 260, 20);
  label(ctx, "PAUSED", W / 2, H / 2 - 66, 44, "#ffffff", "center", 900);
  label(ctx, "P / Esc — resume", W / 2, H / 2 - 6, 20, P.hudText, "center");
  label(ctx, "R — restart sortie      Q — back to title", W / 2, H / 2 + 34, 20, P.hudText, "center");
  label(ctx, "C — camera      N — mute", W / 2, H / 2 + 74, 20, P.hudText, "center");
}

export function paintHelp(ctx, W, H) {
  ctx.fillStyle = "rgba(8,24,38,0.72)"; ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 330, H / 2 - 240, 660, 480, 20);
  label(ctx, "HOW TO FLY", W / 2, H / 2 - 190, 36, "#ffffff", "center", 900);
  const lines = [
    ["↑ / ↓", "pitch — pull up to climb, push to dive"],
    ["← →  or  A / D", "bank and turn"],
    ["Shift / Ctrl  (W / S)", "throttle up / down"],
    ["M", "mouse steering on/off"],
    ["B", "drop cargo"],
    ["G", "landing gear"],
    ["C", "chase / cockpit camera"],
    ["P / Esc", "pause        H — this help        N — mute"],
    ["", ""],
    ["Watch the stall: below ~50 kt the nose drops.", ""],
    ["Banking turns you and bleeds speed; diving buys it back.", ""],
    ["Land slow, gentle and on the centreline for an S grade.", ""],
  ];
  lines.forEach(([key, text], i) => {
    const y = H / 2 - 140 + i * 34;
    if (text) { label(ctx, key, W / 2 - 290, y, 18, P.ring, "left", 800);
      label(ctx, text, W / 2 - 30, y, 18, P.hudText, "left", 600); }
    else if (key) label(ctx, key, W / 2, y, 18, P.hudDim, "center", 600);
  });
}

export function paintResults(ctx, W, H, plane, state) {
  const grade = gradeFor(state, plane);
  const mission = MISSIONS.find((m) => m.id === state.id);
  ctx.fillStyle = "rgba(8,24,38,0.58)"; ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 300, H / 2 - 230, 600, 460, 22);
  label(ctx, mission.name.toUpperCase(), W / 2, H / 2 - 168, 24, P.hudDim, "center", 800);
  label(ctx, "SORTIE COMPLETE", W / 2, H / 2 - 122, 44, "#ffffff", "center", 900);
  label(ctx, "★".repeat(grade.stars) + "☆".repeat(3 - grade.stars), W / 2, H / 2 - 58, 54, P.ring, "center");
  ctx.beginPath(); ctx.arc(W / 2, H / 2 + 42, 56, 0, 7);
  ctx.fillStyle = P.livery; ctx.fill();
  ctx.strokeStyle = P.ring; ctx.lineWidth = 4; ctx.stroke();
  label(ctx, grade.letter, W / 2, H / 2 + 62, 58, "#ffffff", "center", 900);
  const mins = Math.floor(state.time / 60), secs = Math.floor(state.time % 60);
  label(ctx, `Score ${grade.points}   ·   Time ${mins}:${String(secs).padStart(2, "0")}   ·   Hull ${fmt(plane.hull)}%` +
    (state.id === "rings" ? `   ·   Best combo x${state.bestCombo}` : ""),
    W / 2, H / 2 + 148, 20, P.hudText, "center", 700);
  if (state.touchdown) {
    label(ctx, `Touchdown ${fmt(state.touchdown.speedKmh)} km/h · sink ${fmt(state.touchdown.sink, 1)} m/s` +
      (state.touchdown.onCentreline ? " · on the centreline" : ""),
      W / 2, H / 2 + 182, 17, P.accent, "center", 700);
  }
  label(ctx, "Enter — fly again      Q — title screen", W / 2, H / 2 + 216, 18, P.hudDim, "center");
}
