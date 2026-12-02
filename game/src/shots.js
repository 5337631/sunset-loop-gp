// The screenshot scenes behind ?shot=start|play|lap|end. Each one plays the
// real rules forward from a fresh world for a fixed stretch, steered by a
// simple autopilot (aim at a point up the road, brake for the sharp
// corners, nitro on the straights), so the frame is what a real race looks
// like and the same seed always gives the same frame.
import { STEP } from './config.js';
import { nearestSample, sampleAhead } from './track.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_HOLD = 0;
const PLAY_SECONDS = 20;
const LAP_LIMIT_SECONDS = 300;
const END_LIMIT_SECONDS = 400;
const SAMPLE_AHEAD = 380;

function angleDelta(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return d;
}

/** Drive the player's car along the racing line, like a careful driver. */
function autopilot(world) {
  const state = world.state;
  const player = state.cars[0];
  const near = nearestSample(world.track.samples, player.x, player.y);
  // The sharpest bend in the next stretch of road decides the target speed.
  let cornerMax = 0;
  let turnSign = 0;
  for (let d = 120; d <= 450; d += 30) {
    const t = sampleAhead(world.track, near.index, d).turn;
    if (Math.abs(t) > cornerMax) {
      cornerMax = Math.abs(t);
      turnSign = Math.sign(t);
    }
  }
  // Aim for the inside of the bend ahead, so the car cuts the corner
  // instead of running wide into the outside wall.
  const aim = sampleAhead(world.track, near.index, SAMPLE_AHEAD);
  const inside = -turnSign * 26;
  const ax = aim.x + Math.cos(aim.heading + Math.PI / 2) * inside;
  const ay = aim.y + Math.sin(aim.heading + Math.PI / 2) * inside;
  const targetHeading = Math.atan2(ay - player.y, ax - player.x);
  const turn = angleDelta(targetHeading, player.heading);
  const targetSpeed = 560 * (cornerMax > 0.6 ? 0.5 : cornerMax > 0.35 ? 0.75 : 1);
  return {
    steer: Math.max(-1, Math.min(1, turn * 1.6)),
    throttle: player.speed < targetSpeed,
    brake: player.speed > targetSpeed + 40,
    nitro: cornerMax < 0.12 && player.speed > 320 && player.nitro > 20,
  };
}

/** Run the world forward for `seconds` of race time with the autopilot. */
function driveFor(world, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    world.step(STEP, autopilot(world), false);
    if (world.state.phase === 'over') break;
  }
}

/**
 * Set `world` to the named scene (start, play, lap or end; any other name is
 * start) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'lap' && name !== 'end') {
    void START_HOLD;
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    driveFor(world, PLAY_SECONDS);
    return { screen: world.state.phase === 'over' ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'lap') {
    const steps = Math.round(LAP_LIMIT_SECONDS / STEP);
    for (let i = 0; i < steps; i += 1) {
      world.step(STEP, autopilot(world), false);
      if (world.state.cars[0].lap >= 3 || world.state.phase === 'over') break;
    }
    return { screen: world.state.phase === 'over' ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
  }
  const steps = Math.round(END_LIMIT_SECONDS / STEP);
  for (let i = 0; i < steps; i += 1) {
    world.step(STEP, autopilot(world), false);
    if (world.state.phase === 'over') break;
  }
  return { screen: SCREEN_OVER, best: world.state.score };
}
