// Flight model: a forgiving arcade aeroplane with real-feeling couplings —
// bank turns you, pitch trades speed for height, low speed stalls, hard
// arrivals bend the hull, and the wind never quite leaves you alone.

import { PLANE, WORLD, clamp, wrapAngle } from "./config.js";
import { terrainHeight, onRunway } from "./world.js";
import { objectiveOf } from "./missions.js";

export function newPlane(start) {
  return {
    x: start.x, z: start.z, y: start.y, heading: start.heading,
    speed: start.speed, throttle: PLANE.cruiseThrottle,
    bank: 0, pitch: 0, vy: 0, fuel: 100, hull: 100,
    gearDown: true, stalled: false, onGround: false, propAngle: 0,
    windPhase: 0,
  };
}

function say(state, text) { state.message = text; state.messageUntil = state.time + 3.2; }

// Advance one step. `input` is {pitch, roll, throttleDelta} in [-1, 1]-ish,
// plus discrete flags the caller consumes (dropCargo).
export function stepFlight(plane, state, input, dt) {
  state.time += dt;
  plane.windPhase += dt;
  const gust = Math.sin(plane.windPhase * 0.7) * 0.5 + Math.sin(plane.windPhase * 1.9) * 0.3;

  plane.throttle = clamp(plane.throttle + input.throttleDelta * dt * 0.55, 0, 1);
  plane.bank += (input.roll * PLANE.maxBank - plane.bank) * Math.min(1, dt * 3.2);
  plane.pitch += (input.pitch * PLANE.maxPitch - plane.pitch) * Math.min(1, dt * 2.6);

  const thrust = plane.throttle * PLANE.maxSpeed;
  const drag = plane.speed + Math.abs(plane.bank) * 9 + (plane.gearDown ? 4 : 0);
  plane.speed += (thrust - drag) * dt * 0.35 - Math.sin(plane.pitch) * 26 * dt;
  plane.speed = clamp(plane.speed, 0, 130);

  plane.stalled = plane.speed < PLANE.stallSpeed && !plane.onGround;
  const lift = plane.stalled ? -14 : Math.sin(plane.pitch) * plane.speed * 0.62;
  plane.vy += (lift - plane.vy) * Math.min(1, dt * 2.2);
  if (plane.stalled) plane.pitch -= dt * 0.5; // nose drops, as it should

  const turnRate = Math.tan(plane.bank) * 9.81 / Math.max(plane.speed, 18);
  plane.heading = wrapAngle(plane.heading + turnRate * dt + gust * dt * 0.004);

  const fwd = Math.cos(plane.pitch) * plane.speed;
  plane.x += Math.sin(plane.heading) * fwd * dt + gust * dt * 1.6;
  plane.z += Math.cos(plane.heading) * fwd * dt;
  plane.y += plane.vy * dt;
  plane.y = Math.min(plane.y, WORLD.ceiling);
  plane.propAngle += dt * (6 + plane.throttle * 46);
  plane.fuel = Math.max(0, plane.fuel - PLANE.fuelBurn * plane.throttle * dt);
  if (plane.fuel <= 0) plane.throttle = Math.max(0, plane.throttle - dt * 0.4);

  // Ground contact: runway is kind, fields are not, mountains are rude.
  const ground = Math.max(terrainHeight(plane.x, plane.z), 0);
  plane.onGround = false;
  if (plane.y <= ground + 2) {
    const sink = -plane.vy;
    const strip = onRunway(plane.x, plane.z);
    if (plane.wasAirborne && (sink > 9 || (!strip && plane.speed > 62))) {
      plane.hull = Math.max(0, plane.hull - (sink * 2.4 + (strip ? 0 : 14)));
      say(state, strip ? "Heavy arrival — hull damaged!" : "Rough ground — hull damaged!");
    }
    if (state.id === "landing" && !state.touchdown && strip) {
      state.touchdown = {
        speedKmh: plane.speed * 3.6, sink: Math.max(0, sink),
        onCentreline: Math.abs(plane.x - WORLD.runway.x) < 14,
      };
      say(state, "Touchdown! Roll out and stop on the strip.");
    }
    plane.y = ground + 2;
    plane.vy = 0;
    plane.onGround = true;
    plane.speed = Math.max(0, plane.speed - dt * (plane.throttle > 0.4 ? 2 : 16));
    if (state.id === "landing" && state.touchdown && plane.speed < 2) state.done = true;
  }
  plane.wasAirborne = !plane.onGround;
  if (plane.hull <= 0) { state.done = true; say(state, "Hull gone — sortie over."); }

  updateMission(plane, state, input);
  return plane;
}

function updateMission(plane, state, input) {
  if (state.done) return;
  if (state.id === "rings") {
    const ring = state.rings[state.ringIndex];
    if (ring) {
      const d = Math.hypot(plane.x - ring.x, plane.y - ring.y, plane.z - ring.z);
      if (d < ring.radius) {
        const quality = 1 - d / ring.radius;
        ring.passed = true; ring.quality = quality;
        const gained = Math.round((100 + quality * 120) * state.combo);
        state.score += gained;
        state.combo = quality > 0.55 ? Math.min(5, state.combo + 1) : 1;
        state.bestCombo = Math.max(state.bestCombo, state.combo);
        say(state, quality > 0.75 ? `Dead centre! +${gained}  combo x${state.combo}`
          : quality > 0.4 ? `Clean ring +${gained}` : `Clipped it +${gained}`);
        state.ringIndex += 1;
        if (state.ringIndex >= state.rings.length) { state.done = true; say(state, "Course complete!"); }
      }
    }
  }
  if (state.id === "cargo" && state.cargo) {
    const c = state.cargo;
    if (c.carrying < 0) {
      const i = c.crates.findIndex((k) => !k.delivered && !k.taken);
      if (i >= 0) {
        const k = c.crates[i];
        if (Math.hypot(plane.x - k.x, plane.z - k.z) < 90 && plane.y < 85) {
          k.taken = true; c.carrying = i;
          say(state, `Crate hooked! Deliver to ${c.zones[i].name} — press B to drop.`);
        }
      }
    } else if (input.dropCargo) {
      const zone = c.zones[c.carrying];
      const d = Math.hypot(plane.x - zone.x, plane.z - zone.z);
      const hit = d < zone.radius;
      state.score += hit ? Math.max(120, Math.round(420 - d)) : 25;
      c.crates[c.carrying].delivered = true;
      say(state, hit ? `Delivered to ${zone.name}!` : "Dropped wide of the zone.");
      c.carrying = -1;
      if (c.crates.every((k) => k.delivered)) { state.done = true; say(state, "All cargo delivered!"); }
    }
  }
}

export function objectiveDistance(plane, state) {
  const o = objectiveOf(state);
  if (!o) return null;
  return { ...o, distance: Math.hypot(plane.x - o.x, plane.z - o.z),
    bearing: Math.atan2(o.x - plane.x, o.z - plane.z) };
}
