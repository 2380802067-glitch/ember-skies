// Pseudo-3D renderer: a chase camera projects the flat-shaded Ember coast —
// patchwork fields, sea, mountain wall, towns, runway — then the aeroplane
// is painted big in frame with banking, livery and a ground shadow.

import { PALETTE as P, WORLD, clamp, hash2 } from "./config.js";
import { MOUNTAINS, BUILDINGS, TREES, CLOUDS, groundTone } from "./world.js";

export function makeProjector(W, H, plane, view = "chase") {
  const back = view === "cockpit" ? 0 : 58;
  const cam = {
    x: plane.x - Math.sin(plane.heading) * back,
    z: plane.z - Math.cos(plane.heading) * back,
    y: plane.y + (view === "cockpit" ? 3 : 17),
  };
  const focal = H * 0.95;
  const horizon = H * (0.46 + plane.pitch * 0.35);
  const sinH = Math.sin(plane.heading), cosH = Math.cos(plane.heading);
  return {
    cam, horizon, focal,
    project(x, y, z) {
      const dx = x - cam.x, dz = z - cam.z;
      const fwd = dx * sinH + dz * cosH;
      const right = dx * cosH - dz * sinH;
      if (fwd < 8) return null;
      return { x: W / 2 + (right / fwd) * focal, y: horizon - ((y - cam.y) / fwd) * focal,
        scale: focal / fwd, fwd };
    },
  };
}

function poly(ctx, pts, fill) {
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
}

export function paintSky(ctx, W, H, horizon, time = 0) {
  const g = ctx.createLinearGradient(0, 0, 0, horizon * 1.25);
  g.addColorStop(0, P.skyTop); g.addColorStop(0.55, P.skyMid); g.addColorStop(1, P.skyLow);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // Golden-hour sun with a soft halo, upper right.
  const sx = W * 0.78, sy = H * 0.16;
  const halo = ctx.createRadialGradient(sx, sy, 4, sx, sy, H * 0.42);
  halo.addColorStop(0, "rgba(255,243,196,0.95)"); halo.addColorStop(0.18, "rgba(255,214,140,0.45)");
  halo.addColorStop(1, "rgba(255,214,140,0)");
  ctx.fillStyle = halo; ctx.fillRect(0, 0, W, horizon + 4);
  ctx.fillStyle = P.sun; ctx.beginPath(); ctx.arc(sx, sy, H * 0.045, 0, 7); ctx.fill();
}

function paintTerrain(ctx, W, H, proj, plane) {
  const step = 300, range = 5600;
  const cells = [];
  const cx0 = Math.round(plane.x / step), cz0 = Math.round(plane.z / step);
  for (let i = -19; i <= 19; i++) for (let j = -19; j <= 19; j++) {
    const cx = (cx0 + i) * step, cz = (cz0 + j) * step;
    const dist = Math.hypot(cx - plane.x, cz - plane.z);
    if (dist > range) continue;
    cells.push({ cx, cz, dist });
  }
  cells.sort((a, b) => b.dist - a.dist);
  for (const { cx, cz } of cells) {
    const corners = [[cx, cz], [cx + step, cz], [cx + step, cz + step], [cx, cz + step]]
      .map(([x, z]) => proj.project(x, 0, z));
    if (corners.some((c) => !c)) continue;
    poly(ctx, corners, P[groundTone(cx + step / 2, cz + step / 2)]);
    // Field furrows / sea sparkle on nearer cells, cheap texture.
    if (corners[0].fwd < 1800 && hash2(cx, cz) > 0.55) {
      ctx.strokeStyle = "rgba(255,255,255,0.13)"; ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo((corners[0].x + corners[3].x) / 2, (corners[0].y + corners[3].y) / 2);
      ctx.lineTo((corners[1].x + corners[2].x) / 2, (corners[1].y + corners[2].y) / 2);
      ctx.stroke();
    }
  }
}

function paintMountains(ctx, proj) {
  const sorted = [...MOUNTAINS].map((m) => ({ m, p: proj.project(m.x, 0, m.z) }))
    .filter((e) => e.p).sort((a, b) => b.p.fwd - a.p.fwd);
  for (const { m, p } of sorted) {
    const peak = proj.project(m.x, m.height, m.z);
    if (!peak) continue;
    const half = m.radius * p.scale;
    const left = { x: p.x - half, y: p.y }, right = { x: p.x + half, y: p.y };
    poly(ctx, [left, peak, { x: p.x, y: p.y }], P.rockDark);
    poly(ctx, [peak, right, { x: p.x, y: p.y }], P.rock);
    // Snow cap and a sunlit ridge line.
    const t = 0.34;
    poly(ctx, [
      { x: peak.x + (left.x - peak.x) * t, y: peak.y + (left.y - peak.y) * t }, peak,
      { x: peak.x + (right.x - peak.x) * t, y: peak.y + (right.y - peak.y) * t },
      { x: peak.x, y: peak.y + (p.y - peak.y) * t * 0.8 },
    ], P.snow);
  }
}

function paintRunway(ctx, proj) {
  const r = WORLD.runway, hw = r.width / 2, hl = r.length / 2;
  const quad = [[r.x - hw, r.z - hl], [r.x + hw, r.z - hl], [r.x + hw, r.z + hl], [r.x - hw, r.z + hl]]
    .map(([x, z]) => proj.project(x, 1, z));
  if (quad.some((c) => !c)) return;
  poly(ctx, quad, "#3c434a");
  poly(ctx, [quad[0], quad[1], { x: (quad[1].x + quad[2].x) / 2, y: (quad[1].y + quad[2].y) / 2 },
    { x: (quad[0].x + quad[3].x) / 2, y: (quad[0].y + quad[3].y) / 2 }], "#454d55");
  // Centreline dashes and threshold piano keys.
  ctx.fillStyle = "#f5f7f8";
  for (let z = r.z - hl + 90; z < r.z + hl - 60; z += 120) {
    const a = proj.project(r.x - 3, 2, z), b = proj.project(r.x + 3, 2, z),
      c = proj.project(r.x + 3, 2, z + 55), d = proj.project(r.x - 3, 2, z + 55);
    if (a && b && c && d) poly(ctx, [a, b, c, d], "#f5f7f8");
  }
  for (let i = -2; i <= 2; i++) {
    const x = r.x + i * 11;
    const a = proj.project(x - 3, 2, r.z - hl + 18), b = proj.project(x + 3, 2, r.z - hl + 18),
      c = proj.project(x + 3, 2, r.z - hl + 95), d = proj.project(x - 3, 2, r.z - hl + 95);
    if (a && b && c && d) poly(ctx, [a, b, c, d], "#ffffff");
  }
  const num = proj.project(r.x, 2, r.z - hl + 190);
  if (num && num.fwd < 2600) {
    ctx.fillStyle = "#ffffff"; ctx.textAlign = "center";
    ctx.font = `700 ${Math.max(10, 46 * num.scale)}px system-ui, sans-serif`;
    ctx.fillText("36", num.x, num.y);
  }
  // Edge lights.
  for (let z = r.z - hl; z <= r.z + hl; z += 140) {
    for (const side of [-1, 1]) {
      const p = proj.project(r.x + side * (hw + 7), 3, z);
      if (p) { ctx.fillStyle = "#ffe9a3"; ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1.4, 3 * p.scale), 0, 7); ctx.fill(); }
    }
  }
}

function paintSettlements(ctx, proj) {
  const items = [];
  for (const b of BUILDINGS) { const p = proj.project(b.x, 0, b.z); if (p && p.fwd < 4200) items.push({ b, p }); }
  items.sort((a, b) => b.p.fwd - a.p.fwd);
  for (const { b, p } of items) {
    const w = Math.max(2, b.w * p.scale), h = Math.max(2, b.h * p.scale);
    ctx.fillStyle = b.tone > 0.5 ? P.town : "#b7a58e";
    ctx.fillRect(p.x - w / 2, p.y - h, w, h);
    poly(ctx, [{ x: p.x - w / 2 - 1, y: p.y - h }, { x: p.x, y: p.y - h - w * 0.32 },
      { x: p.x + w / 2 + 1, y: p.y - h }], P.roof);
    if (p.fwd < 1500) { ctx.fillStyle = "rgba(255,236,170,0.9)"; ctx.fillRect(p.x - w / 4, p.y - h * 0.62, Math.max(1.5, w * 0.16), Math.max(1.5, h * 0.16)); }
  }
  const trees = [];
  for (const t of TREES) { const p = proj.project(t.x, 0, t.z); if (p && p.fwd < 3000) trees.push({ t, p }); }
  trees.sort((a, b) => b.p.fwd - a.p.fwd);
  for (const { t, p } of trees) {
    const s = Math.max(1.6, 17 * t.s * p.scale);
    ctx.fillStyle = "#5a4632"; ctx.fillRect(p.x - s * 0.06, p.y - s * 0.4, s * 0.12, s * 0.4);
    ctx.fillStyle = hash2(t.x, t.z) > 0.5 ? "#2f6034" : "#3d7a3c";
    ctx.beginPath(); ctx.arc(p.x, p.y - s * 0.72, s * 0.52, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(p.x - s * 0.34, p.y - s * 0.5, s * 0.36, 0, 7); ctx.fill();
  }
}

function paintClouds(ctx, proj, time) {
  const items = CLOUDS.map((c) => ({ c, p: proj.project(c.x + Math.sin(time * 0.01 + c.z) * 30, c.y, c.z) }))
    .filter((e) => e.p).sort((a, b) => b.p.fwd - a.p.fwd);
  for (const { c, p } of items) {
    const s = c.s * p.scale;
    if (s < 4) continue;
    ctx.fillStyle = "rgba(255,252,248,0.88)";
    for (const [ox, oy, r] of [[0, 0, 0.5], [-0.45, 0.1, 0.36], [0.45, 0.08, 0.4], [0.1, -0.22, 0.38]]) {
      ctx.beginPath(); ctx.ellipse(p.x + ox * s, p.y + oy * s, r * s, r * s * 0.52, 0, 0, 7); ctx.fill();
    }
    ctx.fillStyle = "rgba(190,205,225,0.35)";
    ctx.beginPath(); ctx.ellipse(p.x, p.y + s * 0.16, s * 0.52, s * 0.16, 0, 0, 7); ctx.fill();
  }
}

function paintRings(ctx, proj, state, time) {
  if (!state || state.id !== "rings") return;
  const sorted = state.rings.map((ring) => ({ ring, p: proj.project(ring.x, ring.y, ring.z) }))
    .filter((e) => e.p).sort((a, b) => b.p.fwd - a.p.fwd);
  for (const { ring, p } of sorted) {
    const r = Math.max(3, ring.radius * p.scale);
    const isNext = ring.index === state.ringIndex;
    const pulse = isNext ? 1 + Math.sin(time * 5) * 0.045 : 1;
    ctx.save();
    ctx.globalAlpha = ring.passed ? 0.35 : isNext ? 1 : 0.75;
    ctx.strokeStyle = ring.passed ? P.good : isNext ? P.ringNext : P.ring;
    ctx.lineWidth = Math.max(2.5, r * 0.11);
    ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = isNext ? 26 : 10;
    ctx.beginPath(); ctx.arc(p.x, p.y, r * pulse, 0, 7); ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "rgba(255,255,255,0.9)"; ctx.lineWidth = Math.max(1.2, r * 0.035);
    ctx.beginPath(); ctx.arc(p.x, p.y, r * pulse * 0.93, 0, 7); ctx.stroke();
    // Chevron ticks around the hoop so it reads as a gate, not a bubble.
    ctx.fillStyle = ring.passed ? P.good : isNext ? P.ringNext : P.ring;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + time * (isNext ? 0.7 : 0.15);
      ctx.beginPath();
      ctx.arc(p.x + Math.cos(a) * r * pulse, p.y + Math.sin(a) * r * pulse, Math.max(1.6, r * 0.05), 0, 7);
      ctx.fill();
    }
    if (r > 26) {
      ctx.fillStyle = "#ffffff"; ctx.textAlign = "center";
      ctx.font = `800 ${Math.min(30, r * 0.34)}px system-ui, sans-serif`;
      ctx.fillText(String(ring.index + 1), p.x, p.y - r * pulse - 10);
    }
    ctx.restore();
  }
}

function paintCargo(ctx, proj, state, time) {
  if (!state || state.id !== "cargo") return;
  const c = state.cargo;
  c.zones.forEach((zone, i) => {
    if (c.crates[i].delivered) return;
    const pts = [];
    for (let k = 0; k < 20; k++) {
      const a = (k / 20) * Math.PI * 2;
      const p = proj.project(zone.x + Math.cos(a) * zone.radius, 2, zone.z + Math.sin(a) * zone.radius);
      if (p) pts.push(p);
    }
    if (pts.length > 6) {
      ctx.save(); ctx.globalAlpha = c.carrying === i ? 0.5 : 0.28;
      poly(ctx, pts, c.carrying === i ? P.good : P.accent); ctx.restore();
    }
    const label = proj.project(zone.x, 30, zone.z);
    if (label) { ctx.fillStyle = "#fff"; ctx.textAlign = "center";
      ctx.font = "700 15px system-ui, sans-serif"; ctx.fillText(zone.name.toUpperCase(), label.x, label.y); }
  });
  c.crates.forEach((crate) => {
    if (crate.taken || crate.delivered) return;
    const p = proj.project(crate.x, 0, crate.z);
    if (!p) return;
    const s = clamp(46 * p.scale, 4, 90);
    ctx.fillStyle = "#b5793a"; ctx.fillRect(p.x - s / 2, p.y - s, s, s);
    ctx.strokeStyle = "#7c4f22"; ctx.lineWidth = Math.max(1.5, s * 0.07);
    ctx.strokeRect(p.x - s / 2, p.y - s, s, s);
    ctx.beginPath(); ctx.moveTo(p.x - s / 2, p.y - s); ctx.lineTo(p.x + s / 2, p.y);
    ctx.moveTo(p.x + s / 2, p.y - s); ctx.lineTo(p.x - s / 2, p.y); ctx.stroke();
    // Beacon so the pickup reads from altitude.
    ctx.fillStyle = `rgba(255,210,62,${0.55 + Math.sin(time * 6) * 0.3})`;
    ctx.beginPath(); ctx.arc(p.x, p.y - s - 14, 6, 0, 7); ctx.fill();
  });
}

// The hero aeroplane, painted from behind-above: broad wing, tapered
// fuselage, glass canopy, striped tail, blurred prop disc peeking ahead.
export function drawAircraft(ctx, cx, cy, s, plane, time = 0) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(plane.bank * 0.82);
  ctx.scale(s, s * (1 - Math.abs(plane.pitch) * 0.12));
  const wing = (dir) => {
    poly(ctx, [{ x: dir * 18, y: -6 }, { x: dir * 215, y: 26 }, { x: dir * 228, y: 44 },
      { x: dir * 30, y: 30 }], P.hull);
    poly(ctx, [{ x: dir * 150, y: 15 }, { x: dir * 215, y: 26 }, { x: dir * 228, y: 44 },
      { x: dir * 158, y: 33 }], P.livery);
    ctx.strokeStyle = "rgba(16,34,46,0.35)"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(dir * 60, 4); ctx.lineTo(dir * 66, 30);
    ctx.moveTo(dir * 118, 11); ctx.lineTo(dir * 124, 32); ctx.stroke();
    // Nav light: red port, green starboard, strobing.
    ctx.fillStyle = dir < 0 ? "#ff4444" : "#38e06a";
    ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = Math.sin(time * 7) > 0.4 ? 18 : 4;
    ctx.beginPath(); ctx.arc(dir * 224, 36, 6, 0, 7); ctx.fill(); ctx.shadowBlur = 0;
  };
  wing(-1); wing(1);
  // Horizontal stabiliser.
  poly(ctx, [{ x: -80, y: 82 }, { x: 80, y: 82 }, { x: 68, y: 100 }, { x: -68, y: 100 }], P.hullShade);
  poly(ctx, [{ x: -80, y: 82 }, { x: -54, y: 82 }, { x: -48, y: 100 }, { x: -68, y: 100 }], P.livery);
  poly(ctx, [{ x: 80, y: 82 }, { x: 54, y: 82 }, { x: 48, y: 100 }, { x: 68, y: 100 }], P.livery);
  // Fuselage, nose far (small, up-screen) to tail near (large, down-screen).
  const body = ctx.createLinearGradient(-34, 0, 34, 0);
  body.addColorStop(0, P.hullShade); body.addColorStop(0.5, "#ffffff"); body.addColorStop(1, P.hullShade);
  poly(ctx, [{ x: -17, y: -96 }, { x: 17, y: -96 }, { x: 38, y: -14 }, { x: 29, y: 62 },
    { x: 13, y: 100 }, { x: -13, y: 100 }, { x: -29, y: 62 }, { x: -38, y: -14 }], body);
  // Livery cheatline sweeping to the tail.
  poly(ctx, [{ x: -33, y: 6 }, { x: -27, y: 74 }, { x: -13, y: 112 }, { x: -24, y: 40 }, { x: -30, y: 12 }], P.livery);
  poly(ctx, [{ x: 33, y: 6 }, { x: 27, y: 74 }, { x: 13, y: 112 }, { x: 24, y: 40 }, { x: 30, y: 12 }], P.livery);
  // Canopy glass with a sky reflection streak.
  const glass = ctx.createLinearGradient(0, -86, 0, -18);
  glass.addColorStop(0, "#bfe6ff"); glass.addColorStop(0.6, "#3d7ca8"); glass.addColorStop(1, "#1d4a68");
  ctx.fillStyle = glass;
  ctx.beginPath(); ctx.ellipse(0, -44, 21, 31, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = "rgba(16,34,46,0.55)"; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.fillStyle = "rgba(255,255,255,0.65)";
  ctx.beginPath(); ctx.ellipse(-7, -58, 6, 14, 0.35, 0, 7); ctx.fill();
  // Vertical fin with ember stripe and registration.
  poly(ctx, [{ x: -11, y: 104 }, { x: 11, y: 104 }, { x: 9, y: 34 }, { x: 0, y: 24 }, { x: -9, y: 34 }], P.hull);
  poly(ctx, [{ x: -11, y: 104 }, { x: 11, y: 104 }, { x: 10, y: 74 }, { x: -10, y: 74 }], P.liveryDark);
  ctx.fillStyle = "#10222e"; ctx.textAlign = "center";
  ctx.font = "800 13px system-ui, sans-serif";
  ctx.fillText("E-1", 0, 62);
  // Propeller blur disc ahead of the nose.
  ctx.save(); ctx.translate(0, -104);
  ctx.fillStyle = "rgba(30,40,50,0.20)";
  ctx.beginPath(); ctx.ellipse(0, 0, 74, 15, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = "rgba(30,40,50,0.4)"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(0, 0, 74, 15, 0, 0, 7); ctx.stroke();
  for (let i = 0; i < 3; i++) {
    const a = plane.propAngle + (i * Math.PI * 2) / 3;
    ctx.strokeStyle = "rgba(24,32,40,0.55)"; ctx.lineWidth = 7; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * 70, Math.sin(a) * 13); ctx.stroke();
  }
  ctx.fillStyle = P.livery; ctx.beginPath(); ctx.arc(0, 0, 9, 0, 7); ctx.fill();
  ctx.restore();
  // Fixed gear with wheel spats.
  if (plane.gearDown) {
    for (const dir of [-1, 1]) {
      ctx.strokeStyle = "#33414d"; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(dir * 22, 34); ctx.lineTo(dir * 40, 66); ctx.stroke();
      ctx.fillStyle = "#1c242c";
      ctx.beginPath(); ctx.ellipse(dir * 42, 74, 11, 15, 0, 0, 7); ctx.fill();
      ctx.fillStyle = P.livery;
      ctx.beginPath(); ctx.ellipse(dir * 42, 68, 12, 10, 0, Math.PI, 7); ctx.fill();
    }
  }
  ctx.restore();
}

function paintCockpit(ctx, W, H, plane, time) {
  // Nose and prop arc over a glareshield; gauges are drawn by the HUD layer.
  ctx.save();
  ctx.translate(W / 2, H * 1.02); ctx.rotate(plane.bank * 0.55);
  poly(ctx, [{ x: -W * 0.16, y: 0 }, { x: -W * 0.045, y: -H * 0.34 },
    { x: W * 0.045, y: -H * 0.34 }, { x: W * 0.16, y: 0 }], P.hullShade);
  poly(ctx, [{ x: -W * 0.16, y: 0 }, { x: -W * 0.045, y: -H * 0.34 },
    { x: -W * 0.02, y: -H * 0.34 }, { x: -W * 0.05, y: 0 }], P.livery);
  ctx.fillStyle = "rgba(30,40,50,0.16)";
  ctx.beginPath(); ctx.ellipse(0, -H * 0.37, W * 0.17, H * 0.05, 0, 0, 7); ctx.fill();
  ctx.restore();
  const dash = ctx.createLinearGradient(0, H * 0.78, 0, H);
  dash.addColorStop(0, "#223140"); dash.addColorStop(1, "#0d1822");
  ctx.fillStyle = dash;
  ctx.beginPath();
  ctx.moveTo(0, H); ctx.lineTo(0, H * 0.86);
  ctx.quadraticCurveTo(W / 2, H * 0.74, W, H * 0.86);
  ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.22)"; ctx.lineWidth = 2; ctx.stroke();
  // Round dials across the panel: airspeed, altimeter, heading, VSI, fuel.
  const dials = [
    ["KT", plane.speed * 1.944 / 200], ["ALT", (plane.y * 3.281 % 1000) / 1000],
    ["HDG", ((plane.heading * 180 / Math.PI) % 360 + 360) % 360 / 360],
    ["VSI", 0.5 + plane.vy / 30], ["FUEL", plane.fuel / 100],
  ];
  dials.forEach(([name, frac], i) => {
    const cx = W * (0.30 + i * 0.10), cy = H * 0.925, r = H * 0.052;
    ctx.fillStyle = "#0a141e"; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.5)"; ctx.lineWidth = 2; ctx.stroke();
    for (let t = 0; t < 10; t++) {
      const a = Math.PI * 0.75 + (t / 9) * Math.PI * 1.5;
      ctx.strokeStyle = "rgba(255,255,255,0.65)"; ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r * 0.78, cy + Math.sin(a) * r * 0.78);
      ctx.lineTo(cx + Math.cos(a) * r * 0.92, cy + Math.sin(a) * r * 0.92);
      ctx.stroke();
    }
    const a = Math.PI * 0.75 + Math.max(0, Math.min(1, frac)) * Math.PI * 1.5;
    ctx.strokeStyle = "#ffb347"; ctx.lineWidth = 3.5; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a) * r * 0.8, cy + Math.sin(a) * r * 0.8); ctx.stroke();
    ctx.fillStyle = "#eaf6ff"; ctx.textAlign = "center";
    ctx.font = "700 11px system-ui, sans-serif";
    ctx.fillText(name, cx, cy + r * 0.62);
  });
  // Yoke.
  ctx.strokeStyle = "#101c26"; ctx.lineWidth = 13; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(W * 0.44, H * 0.99); ctx.lineTo(W * 0.44, H * 0.93);
  ctx.moveTo(W * 0.56, H * 0.99); ctx.lineTo(W * 0.56, H * 0.93); ctx.stroke();
  ctx.strokeStyle = "#2c3e4f"; ctx.lineWidth = 9;
  ctx.beginPath(); ctx.moveTo(W * 0.425, H * 0.925); ctx.lineTo(W * 0.575, H * 0.925); ctx.stroke();
}

export function paintScene(ctx, W, H, plane, state, opts = {}) {
  const view = opts.view || "chase";
  const time = opts.time ?? state?.time ?? 0;
  const proj = makeProjector(W, H, plane, view);
  paintSky(ctx, W, H, proj.horizon, time);
  paintTerrain(ctx, W, H, proj, plane);
  paintMountains(ctx, proj);
  paintRunway(ctx, proj);
  paintSettlements(ctx, proj);
  paintCargo(ctx, proj, state, time);
  paintRings(ctx, proj, state, time);
  paintClouds(ctx, proj, time);

  if (view === "cockpit") {
    paintCockpit(ctx, W, H, plane, time);
  } else {
    // Ground shadow first, then the aeroplane big in frame.
    const shadow = proj.project(plane.x + 26, 1, plane.z + 18);
    if (shadow && plane.y < 700) {
      ctx.fillStyle = `rgba(10,30,20,${clamp(0.34 - plane.y / 2600, 0.05, 0.34)})`;
      ctx.beginPath();
      ctx.ellipse(shadow.x, shadow.y, W * 0.13, H * 0.028, plane.bank * 0.4, 0, 7);
      ctx.fill();
    }
    drawAircraft(ctx, W / 2, H * 0.65, Math.min(W, H * 1.6) / 800, plane, time);
  }
  // Gentle vignette to seat the HUD.
  const v = ctx.createRadialGradient(W / 2, H / 2, H * 0.45, W / 2, H / 2, H * 1.05);
  v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(6,18,28,0.32)");
  ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
  return proj;
}
