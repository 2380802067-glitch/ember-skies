// Ember Skies — Ring Runner: game loop and screen state machine.
// Title → flying ⇄ paused/help → results, three sorties, chase/cockpit cams.

import { MISSIONS, newMissionState } from "./missions.js";
import { newPlane, stepFlight } from "./aircraft.js";
import { makeInput } from "./input.js";
import { makeAudio } from "./audio.js";
import { paintScene } from "./render.js";
import { paintHud, paintTitle, paintPause, paintHelp, paintResults } from "./hud.js";
import { paintShot, SHOT_NAMES } from "./shots.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const W = 1280, H = 720;
canvas.width = W; canvas.height = H;

const params = new URLSearchParams(location.search);
const shot = params.get("shot");
if (shot && SHOT_NAMES.includes(shot)) {
  paintShot(ctx, W, H, shot);
} else {
  runGame();
}

function runGame() {
  const input = makeInput(canvas);
  const audio = makeAudio();
  let screen = "title";           // title | flying | paused | help | results
  let selected = 0;
  let view = "chase";
  let plane = null, state = null;
  let lastScore = 0, lastMessage = "";
  // A scenic backdrop plane for the title screen.
  const backdrop = newPlane({ x: -1150, z: -350, y: 470, heading: 0.85, speed: 58 });
  backdrop.bank = 0.42;
  const backdropState = newMissionState("rings");

  function startSortie(index) {
    const mission = MISSIONS[index];
    plane = newPlane(mission.start);
    state = newMissionState(mission.id);
    state.message = mission.brief;
    state.messageUntil = 5;
    lastScore = 0; lastMessage = "";
    screen = "flying";
    audio.unlock();
  }

  let previous = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - previous) / 1000);
    previous = now;
    const pressed = input.drainPressed();
    if (pressed.size) audio.unlock();

    if (screen === "title") {
      if (pressed.has("arrowup")) selected = (selected + MISSIONS.length - 1) % MISSIONS.length;
      if (pressed.has("arrowdown")) selected = (selected + 1) % MISSIONS.length;
      for (let i = 0; i < MISSIONS.length; i++) if (pressed.has(String(i + 1))) selected = i;
      if (pressed.has("enter") || pressed.has(" ") || pressed.has("touch")) startSortie(selected);
      if (pressed.has("h")) screen = "help";
      backdrop.propAngle += dt * 30;
      paintScene(ctx, W, H, backdrop, backdropState, { time: now / 1000 });
      paintTitle(ctx, W, H, selected, now / 1000);
    } else if (screen === "help") {
      if (pressed.has("h") || pressed.has("escape") || pressed.has("enter")) {
        screen = plane ? "paused" : "title";
      }
      paintScene(ctx, W, H, plane || backdrop, state || backdropState, { view, time: now / 1000 });
      paintHelp(ctx, W, H);
    } else if (screen === "paused") {
      if (pressed.has("p") || pressed.has("escape")) screen = "flying";
      if (pressed.has("r")) startSortie(MISSIONS.findIndex((m) => m.id === state.id));
      if (pressed.has("q")) screen = "title";
      if (pressed.has("h")) screen = "help";
      paintScene(ctx, W, H, plane, state, { view });
      paintHud(ctx, W, H, plane, state, { mouseSteer: input.mouseSteer });
      paintPause(ctx, W, H);
    } else if (screen === "results") {
      if (pressed.has("enter") || pressed.has(" ")) startSortie(MISSIONS.findIndex((m) => m.id === state.id));
      if (pressed.has("q") || pressed.has("escape")) screen = "title";
      paintScene(ctx, W, H, plane, state, { view });
      paintResults(ctx, W, H, plane, state);
    } else { // flying
      if (pressed.has("p") || pressed.has("escape")) screen = "paused";
      if (pressed.has("h")) screen = "help";
      if (pressed.has("c")) view = view === "chase" ? "cockpit" : "chase";
      if (pressed.has("g")) plane.gearDown = !plane.gearDown;
      if (pressed.has("n")) audio.toggleMute();
      if (pressed.has("r")) startSortie(MISSIONS.findIndex((m) => m.id === state.id));

      const controls = input.poll();
      if (screen === "flying") {
        stepFlight(plane, state, controls, dt);
        if (state.score > lastScore) { audio.chime("ring"); lastScore = state.score; }
        if (state.message !== lastMessage) {
          lastMessage = state.message;
          if (/damaged|wide|gone/.test(state.message)) audio.chime("bad");
        }
        if (state.done) { screen = "results"; audio.chime("win"); }
      }
      audio.engine(plane.throttle, screen === "flying");
      paintScene(ctx, W, H, plane, state, { view });
      paintHud(ctx, W, H, plane, state, { mouseSteer: input.mouseSteer });
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
