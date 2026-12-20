// Keyboard, mouse-steer and basic touch input, normalised into the small
// input object the flight model consumes.

export function makeInput(canvas) {
  const keys = new Set();
  const input = {
    pitch: 0, roll: 0, throttleDelta: 0, dropCargo: false,
    mouseSteer: false, mouseX: 0, mouseY: 0, touch: null,
    pressed: new Set(), // edge-triggered keys, drained by the game loop
  };

  addEventListener("keydown", (e) => {
    const k = e.key.toLowerCase();
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) e.preventDefault();
    if (!keys.has(k)) input.pressed.add(k);
    keys.add(k);
    if (k === "m") input.mouseSteer = !input.mouseSteer;
  });
  addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));

  canvas.addEventListener("pointermove", (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouseX = ((e.clientX - r.left) / r.width) * 2 - 1;
    input.mouseY = ((e.clientY - r.top) / r.height) * 2 - 1;
    if (e.pointerType === "touch") input.touch = { x: input.mouseX, y: input.mouseY };
  });
  canvas.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "touch") input.pressed.add("touch");
  });

  input.poll = () => {
    let pitch = 0, roll = 0, throttleDelta = 0;
    if (keys.has("arrowup")) pitch += 1;      // pull back to climb, flight-stick style
    if (keys.has("arrowdown")) pitch -= 1;
    if (keys.has("arrowleft") || keys.has("a")) roll -= 1;
    if (keys.has("arrowright") || keys.has("d")) roll += 1;
    if (keys.has("shift") || keys.has("w")) throttleDelta += 1;
    if (keys.has("control") || keys.has("s")) throttleDelta -= 1;
    if (input.mouseSteer || input.touch) {
      roll = clampUnit(input.mouseX * 1.4);
      pitch = clampUnit(-input.mouseY * 1.3);
    }
    input.pitch = pitch; input.roll = roll; input.throttleDelta = throttleDelta;
    input.dropCargo = input.pressed.has("b");
    return input;
  };
  input.drainPressed = () => { const p = new Set(input.pressed); input.pressed.clear(); return p; };
  return input;
}

const clampUnit = (v) => Math.max(-1, Math.min(1, v));
