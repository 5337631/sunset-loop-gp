// The race itself: car physics, rival AI, laps, coins, nitro, oil, damage
// and the score. The world advances in fixed 1/60 s steps and never reads
// the clock, so a seeded run always plays out the same way.
import { CAR, COIN, DRIVERS, LIVES, NITRO, OIL, PAD, RACE, SCORE, STEP } from './config.js';
import { createTrack, nearestSample, sampleAhead, wrapDistance } from './track.js';
import { createRandom } from './random.js';

export const EVENT_COIN = 1;
export const EVENT_LAP = 2;
export const EVENT_HIT = 4;
export const EVENT_FINISH = 8;
export const EVENT_OVER = 16;
export const EVENT_NITRO = 32;
export const EVENT_OIL = 64;
export const EVENT_COUNTDOWN = 128;

/** How far apart the grid slots sit behind the start line. */
const GRID_GAP = 56;
const GRID_LANE = 46;

function angleDelta(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return d;
}

function makeCar(driver, index, track) {
  const row = Math.floor(index / 2);
  const side = index % 2 === 0 ? -1 : 1;
  const start = track.samples[0];
  const back = sampleAhead(track, 0, -GRID_GAP * (row + 1));
  const nx = Math.cos(back.heading + Math.PI / 2) * side * GRID_LANE * 0.5;
  const ny = Math.sin(back.heading + Math.PI / 2) * side * GRID_LANE * 0.5;
  return {
    driver,
    index,
    x: back.x + nx,
    y: back.y + ny,
    heading: back.heading,
    vx: 0,
    vy: 0,
    speed: 0,
    lap: 1,
    dist: wrapDistance(track, back.dist),
    progress: 0,
    position: index + 1,
    finished: false,
    finishTime: 0,
    lapStart: 0,
    lapTimes: [],
    bestLap: 0,
    nitro: 60,
    boosting: false,
    invulnerable: 0,
    spin: 0,
    offTrack: false,
    distanceDriven: 0,
    scoreDistCount: 0,
    startDist: back.dist,
  };
}

function placeCoins(track, random) {
  const coins = [];
  for (let lap = 1; lap <= RACE.laps; lap += 1) {
    for (let i = 0; i < COIN.perLap; i += 1) {
      const at = track.samples[Math.floor(((i + 0.5) / COIN.perLap) * track.count)];
      const lateral = (i % 3 - 1) * 34;
      const nx = Math.cos(at.heading + Math.PI / 2) * lateral;
      const ny = Math.sin(at.heading + Math.PI / 2) * lateral;
      coins.push({ x: at.x + nx, y: at.y + ny, lap, taken: false, phase: random.next() * Math.PI * 2 });
    }
  }
  return coins;
}

function placeOil(track, random) {
  const oil = [];
  const spots = [0.16, 0.3, 0.44, 0.58, 0.72, 0.86];
  for (const spot of spots) {
    const at = track.samples[Math.floor(spot * track.count)];
    // Off the racing line, so a careful driver can dodge them.
    const lateral = (random.next() < 0.5 ? -1 : 1) * random.range(42, 62);
    const nx = Math.cos(at.heading + Math.PI / 2) * lateral;
    const ny = Math.sin(at.heading + Math.PI / 2) * lateral;
    oil.push({ x: at.x + nx, y: at.y + ny, hit: false });
  }
  return oil;
}

function placePads(track) {
  const pads = [];
  for (const spot of [0.08, 0.52, 0.94]) {
    const at = track.samples[Math.floor(spot * track.count)];
    pads.push({ x: at.x, y: at.y, heading: at.heading });
  }
  return pads;
}

export function createWorld(seed) {
  const track = createTrack(seed);
  const random = createRandom(seed + 101);
  let sparkSeed = seed * 2654435761 + 97;
  let hitEvent = false;
  const world = {
    track,
    state: null,
    reset,
    step,
  };
  reset();
  return world;

  function reset() {
    world.state = {
      track,
      time: 0,
      countdown: 3.6,
      phase: 'countdown',
      cars: DRIVERS.map((driver, index) => makeCar(driver, index, track)),
      coins: placeCoins(track, random),
      oil: placeOil(track, random),
      pads: placePads(track),
      score: 0,
      coinCount: 0,
      lives: LIVES,
      best: 0,
      message: '',
      messageTime: 0,
      raceTime: 0,
      finished: false,
      dnf: false,
      skid: [],
      sparks: [],
      dust: [],
    };
    const state = world.state;
    state.cars.forEach((car) => {
      car.progress = car.dist - car.startDist;
      if (car.progress < 0) car.progress += track.length;
    });
  }

  function step(dt, input, demo) {
    const state = world.state;
    let events = 0;
    if (state.phase === 'countdown') {
      const before = Math.ceil(state.countdown);
      state.countdown -= dt;
      if (Math.ceil(state.countdown) !== before && state.countdown > 0) events |= EVENT_COUNTDOWN;
      if (state.countdown <= 0) {
        state.phase = 'race';
        state.message = 'GO!';
        state.messageTime = 1.1;
      }
      return events;
    }
    if (state.phase !== 'race') return events;
    state.time += dt;
    state.raceTime += dt;
    if (state.messageTime > 0) state.messageTime -= dt;

    const player = state.cars[0];
    driveCar(player, input, dt, true);
    for (let i = 1; i < state.cars.length; i += 1) {
      driveCar(state.cars[i], autopilot(state.cars[i], state.time), dt, false);
    }
    collideCars(state);
    if (hitEvent) {
      events |= EVENT_HIT;
      hitEvent = false;
    }
    events |= collectPickups(state);
    rankCars(state);
    updateParticles(state, dt);

    if (player.lap > RACE.laps && !player.finished) {
      player.finished = true;
      player.finishTime = state.raceTime;
      state.finished = true;
      state.phase = 'over';
      const bonus = SCORE.finishBonus[player.position - 1] ?? 150;
      state.score += bonus;
      events |= EVENT_FINISH;
    }
    if (state.lives <= 0 && !state.dnf) {
      state.dnf = true;
      state.phase = 'over';
      events |= EVENT_OVER;
    }
    return events;
  }

  /** Steer a car: throttle, brake, steering with drift, grip and the walls. */
  function driveCar(car, input, dt, isPlayer) {
    const near = nearestSample(track.samples, car.x, car.y);
    car.dist = near.sample.dist;
    car.offTrack = Math.abs(near.lateral) > track.halfWidth - CAR.width * 0.5;
    const onRoad = Math.abs(near.lateral) <= track.halfWidth;
    const maxSpeed = car.boosting ? CAR.nitroMaxSpeed : onRoad ? CAR.maxSpeed : CAR.offTrackMax;
    const forward = { x: Math.cos(car.heading), y: Math.sin(car.heading) };
    const perp = { x: -forward.y, y: forward.x };
    let speedAlong = car.vx * forward.x + car.vy * forward.y;
    let lateral = car.vx * perp.x + car.vy * perp.y;

    if (car.spin > 0) {
      car.spin -= dt;
      car.heading += 5.2 * dt;
    } else {
      // Steering gets lighter as the car gets faster, so a straight stays fast.
      const steerAuthority = 1 - Math.min(0.45, Math.abs(speedAlong) / CAR.maxSpeed) * 0.45;
      const steer = input.steer * CAR.steerRate * steerAuthority * Math.min(1, Math.abs(speedAlong) / 160 + 0.25) * Math.sign(speedAlong || 1);
      car.heading += steer * dt;
      if (input.throttle) speedAlong += (car.boosting ? CAR.nitroAccel : CAR.accel) * dt;
      if (input.brake) {
        speedAlong -= (speedAlong > 20 ? CAR.brake : CAR.accel * 0.7) * dt;
      }
      // A hard turn at speed kicks the tail out; the grip pulls it back in.
      lateral += steer * speedAlong * 0.55 * dt;
    }

    if (!car.boosting) speedAlong -= speedAlong * (onRoad ? 0.22 : 1.3) * dt;
    if (speedAlong > maxSpeed) speedAlong = Math.max(maxSpeed, speedAlong - 700 * dt);
    if (speedAlong < -CAR.reverseMax) speedAlong = -CAR.reverseMax;
    if (!input.throttle && !input.brake && Math.abs(speedAlong) < 12) speedAlong = 0;
    lateral *= Math.exp(-CAR.grip * dt);

    // Nitro: hold it on a straight and the car surges past its top speed.
    // Rivals refill slowly and spend it in short bursts; the player earns
    // it back with coins and boost pads.
    if (!isPlayer) car.nitro = Math.min(NITRO.max, car.nitro + 9 * dt);
    if (input.nitro && car.nitro > 0 && speedAlong > 60 && car.spin <= 0) {
      car.boosting = true;
      car.nitro = Math.max(0, car.nitro - NITRO.drain * dt);
    } else {
      car.boosting = false;
    }

    const newForward = { x: Math.cos(car.heading), y: Math.sin(car.heading) };
    const newPerp = { x: -newForward.y, y: newForward.x };
    car.vx = newForward.x * speedAlong + newPerp.x * lateral;
    car.vy = newForward.y * speedAlong + newPerp.y * lateral;
    car.x += car.vx * dt;
    car.y += car.vy * dt;
    car.speed = Math.hypot(car.vx, car.vy);
    car.distanceDriven += car.speed * dt;
    if (car.invulnerable > 0) car.invulnerable -= dt;

    // The wall: the track edge pushes the car back and punishes a hard hit.
    const after = nearestSample(track.samples, car.x, car.y);
    if (Math.abs(after.lateral) > track.halfWidth) {
      const over = Math.abs(after.lateral) - track.halfWidth;
      const sign = Math.sign(after.lateral);
      const nx = Math.cos(after.sample.heading + Math.PI / 2) * sign;
      const ny = Math.sin(after.sample.heading + Math.PI / 2) * sign;
      car.x -= nx * (over + 1);
      car.y -= ny * (over + 1);
      const outward = car.vx * nx + car.vy * ny;
      if (outward > 0) {
        car.vx -= nx * outward * 1.6;
        car.vy -= ny * outward * 1.6;
      }
      if (isPlayer) {
        const impact = Math.abs(outward);
        if (impact > CAR.wallDamageSpeed && car.invulnerable <= 0) {
          damagePlayer(1);
          addSparks(car.x, car.y, 14);
        } else if (impact > 90) {
          addSparks(car.x, car.y, 4);
        }
      }
    }

    // Lap counting: crossing the start line wraps the distance along the loop.
    const prevDist = car.prevDist ?? car.dist;
    const lapDelta = car.dist - prevDist;
    if (lapDelta < -track.length * 0.5) {
      car.lap += 1;
      // The first crossing only ends the short run from the grid to the
      // line, so only full laps count as lap times.
      if (car.lap >= 3) {
        const lapTime = world.state.raceTime - car.lapStart;
        car.lapTimes.push(lapTime);
        if (!car.bestLap || lapTime < car.bestLap) car.bestLap = lapTime;
      }
      car.lapStart = world.state.raceTime;
      if (isPlayer) {
        world.state.score += SCORE.lapBonus;
        world.state.message = car.lap > RACE.laps ? 'FINISH!' : car.lap === RACE.laps ? 'FINAL LAP!' : `LAP ${car.lap}`;
        world.state.messageTime = 1.6;
      }
    } else if (lapDelta > track.length * 0.5) {
      car.lap = Math.max(1, car.lap - 1);
    }
    car.prevDist = car.dist;
    car.progress = (car.lap - 1) * track.length + car.dist - car.startDist;
    if (car.progress < 0) car.progress += track.length;
  }

  /** Rival drivers: follow the racing line, brake for corners, nitro on straights. */
  function autopilot(car, time) {
    const near = nearestSample(track.samples, car.x, car.y);
    let cornerMax = 0;
    let turnSign = 0;
    for (let d = 120; d <= 360; d += 30) {
      const t = sampleAhead(track, near.index, d).turn;
      if (Math.abs(t) > cornerMax) {
        cornerMax = Math.abs(t);
        turnSign = Math.sign(t);
      }
    }
    const aim = sampleAhead(track, near.index, 220);
    const inside = -turnSign * 22;
    const ax = aim.x + Math.cos(aim.heading + Math.PI / 2) * inside;
    const ay = aim.y + Math.sin(aim.heading + Math.PI / 2) * inside;
    const targetHeading = Math.atan2(ay - car.y, ax - car.x);
    const turn = angleDelta(targetHeading, car.heading);
    const targetSpeed = CAR.maxSpeed * car.driver.skill * (cornerMax > 0.6 ? 0.5 : cornerMax > 0.35 ? 0.75 : 1);
    const player = world.state.cars[0];
    const rubber = car.progress < player.progress ? 1.05 : 0.96;
    return {
      steer: Math.max(-1, Math.min(1, turn * 1.8)),
      throttle: car.speed < targetSpeed * rubber,
      brake: car.speed > targetSpeed * rubber + 60,
      nitro: cornerMax < 0.15 && car.speed > 300 && ((time * 0.7 + car.index) % 9 < 1.2),
    };
  }

  function collideCars(state) {
    const cars = state.cars;
    for (let i = 0; i < cars.length; i += 1) {
      for (let j = i + 1; j < cars.length; j += 1) {
        const a = cars[i];
        const b = cars[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        const min = CAR.radius * 2 - 4;
        if (d > 0 && d < min) {
          const push = (min - d) / 2;
          const nx = dx / d;
          const ny = dy / d;
          a.x -= nx * push;
          a.y -= ny * push;
          b.x += nx * push;
          b.y += ny * push;
          const rel = Math.abs((b.vx - a.vx) * nx + (b.vy - a.vy) * ny);
          const swap = 0.4;
          a.vx -= nx * rel * swap;
          a.vy -= ny * rel * swap;
          b.vx += nx * rel * swap;
          b.vy += ny * rel * swap;
          if (rel > 260) {
            if (i === 0 && a.invulnerable <= 0) damagePlayer(1);
            if (j === 0 && b.invulnerable <= 0) damagePlayer(1);
            addSparks((a.x + b.x) / 2, (a.y + b.y) / 2, 8);
          }
        }
      }
    }
  }

  function damagePlayer(amount) {
    const state = world.state;
    const player = state.cars[0];
    if (player.invulnerable > 0) return;
    state.lives -= amount;
    player.invulnerable = 1.5;
    hitEvent = true;
  }

  function collectPickups(state) {
    let events = 0;
    const player = state.cars[0];
    for (const coin of state.coins) {
      if (coin.taken || coin.lap !== player.lap) continue;
      if (Math.hypot(coin.x - player.x, coin.y - player.y) < COIN.radius + CAR.radius) {
        coin.taken = true;
        state.coinCount += 1;
        state.score += SCORE.coin;
        player.nitro = Math.min(NITRO.max, player.nitro + NITRO.coinGain);
        events |= EVENT_COIN;
      }
    }
    for (const pad of state.pads) {
      const along = (player.x - pad.x) * Math.cos(pad.heading) + (player.y - pad.y) * Math.sin(pad.heading);
      const across = Math.abs((player.x - pad.x) * -Math.sin(pad.heading) + (player.y - pad.y) * Math.cos(pad.heading));
      if (Math.abs(along) < PAD.length / 2 && across < PAD.width / 2 && player.speed > 40) {
        if (player.nitro < NITRO.max - 1) events |= EVENT_NITRO;
        player.nitro = Math.min(NITRO.max, player.nitro + NITRO.padGain);
        player.boosting = true;
      }
    }
    for (const slick of state.oil) {
      if (slick.hit) continue;
      if (Math.hypot(slick.x - player.x, slick.y - player.y) < OIL.radius + CAR.radius * 0.6) {
        slick.hit = true;
        player.spin = OIL.spinTime;
        player.vx *= 0.55;
        player.vy *= 0.55;
        events |= EVENT_OIL;
      }
    }
    // Distance points: one point per 100 px of road covered.
    const gained = Math.floor(player.distanceDriven / 100) - player.scoreDistCount;
    if (gained > 0) {
      player.scoreDistCount += gained;
      state.score += gained * SCORE.perMetre;
    }
    return events;
  }

  function rankCars(state) {
    const order = [...state.cars].sort((a, b) => b.progress - a.progress);
    order.forEach((car, i) => {
      car.position = i + 1;
    });
  }

  function addSparks(x, y, count) {
    const state = world.state;
    for (let i = 0; i < count; i += 1) {
      sparkSeed = (sparkSeed * 1664525 + 1013904223) >>> 0;
      const a = (sparkSeed / 4294967296) * Math.PI * 2;
      state.sparks.push({ x, y, vx: Math.cos(a) * 260, vy: Math.sin(a) * 260, life: 0.4 });
    }
  }

  function updateParticles(state, dt) {
    const player = state.cars[0];
    if (player.speed > 380 && Math.abs(player.vx * Math.sin(player.heading) - player.vy * Math.cos(player.heading)) > 60) {
      state.skid.push({ x: player.x - Math.cos(player.heading) * 14, y: player.y - Math.sin(player.heading) * 14, heading: player.heading, life: 1.2 });
      if (state.skid.length > 220) state.skid.shift();
    }
    for (const list of [state.skid, state.sparks, state.dust]) {
      for (let i = list.length - 1; i >= 0; i -= 1) {
        list[i].life -= dt;
        if (list[i].life <= 0) list.splice(i, 1);
      }
    }
    for (const spark of state.sparks) {
      spark.x += spark.vx * dt;
      spark.y += spark.vy * dt;
    }
  }
}
