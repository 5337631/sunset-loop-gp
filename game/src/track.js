// The Sunset Loop: one closed circuit, built from a Catmull-Rom spline
// through hand-placed control points, then sampled into a dense polyline
// the cars, the camera and the minimap all share.
//
// The loop has a shape you can remember: a long start straight along the
// bottom, a fast right-hand sweeper, a tight hairpin at the top, a downhill
// S through the middle and a last-corner kink back onto the straight.
import { createRandom } from './random.js';

/** Control points of the centreline, in world pixels. */
const CONTROL = [
  { x: 420, y: 1420 },
  { x: 1050, y: 1440 },
  { x: 1750, y: 1420 },
  { x: 2280, y: 1360 },
  { x: 2520, y: 1120 },
  { x: 2560, y: 780 },
  { x: 2420, y: 480 },
  { x: 2080, y: 320 },
  { x: 1620, y: 300 },
  { x: 1180, y: 340 },
  { x: 820, y: 430 },
  { x: 560, y: 680 },
  { x: 470, y: 1020 },
  { x: 400, y: 1240 },
];

export const TRACK = {
  halfWidth: 82,
  /** World bounds the camera clamps to. */
  bounds: { x: 120, y: 60, width: 2680, height: 1560 },
};

/** One Catmull-Rom segment between p1 and p2, eased by p0 and p3. */
function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return {
    x: 0.5 * (2 * p1.x + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
    y: 0.5 * (2 * p1.y + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
  };
}

/**
 * Build the track: dense centreline samples with heading and distance along
 * the loop, the start/finish line, and the scenery the renderer draws.
 * Everything is derived from the seed, so one seed always builds one track.
 */
export function createTrack(seed) {
  const random = createRandom(seed);
  const samples = [];
  const perSegment = 48;
  for (let i = 0; i < CONTROL.length; i += 1) {
    const p0 = CONTROL[(i - 1 + CONTROL.length) % CONTROL.length];
    const p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % CONTROL.length];
    const p3 = CONTROL[(i + 2) % CONTROL.length];
    for (let k = 0; k < perSegment; k += 1) {
      samples.push(catmullRom(p0, p1, p2, p3, k / perSegment));
    }
  }
  // Distance along the loop and heading at every sample.
  let length = 0;
  for (let i = 0; i < samples.length; i += 1) {
    const a = samples[i];
    const b = samples[(i + 1) % samples.length];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    a.heading = Math.atan2(dy, dx);
    a.dist = length;
    length += Math.hypot(dx, dy);
  }
  const count = samples.length;
  const step = length / count;

  // Curvature ahead of a sample: how sharply the road turns, for AI braking.
  for (let i = 0; i < count; i += 1) {
    const ahead = samples[(i + 24) % count];
    const behind = samples[(i - 24 + count) % count];
    let turn = ahead.heading - behind.heading;
    while (turn > Math.PI) turn -= 2 * Math.PI;
    while (turn < -Math.PI) turn += 2 * Math.PI;
    samples[i].turn = turn;
  }

  // Scenery: trees, tyre stacks and grandstands, kept off the asphalt.
  const trees = [];
  const tyres = [];
  for (let i = 0; i < 130; i += 1) {
    const x = random.range(TRACK.bounds.x, TRACK.bounds.x + TRACK.bounds.width);
    const y = random.range(TRACK.bounds.y, TRACK.bounds.y + TRACK.bounds.height);
    const near = nearestSample(samples, x, y);
    if (near.dist > TRACK.halfWidth + 90) trees.push({ x, y, r: random.range(10, 18) });
  }
  for (let i = 0; i < 26; i += 1) {
    const at = samples[Math.floor(random.next() * count)];
    const side = random.next() < 0.5 ? -1 : 1;
    const nx = Math.cos(at.heading + Math.PI / 2) * side;
    const ny = Math.sin(at.heading + Math.PI / 2) * side;
    tyres.push({ x: at.x + nx * (TRACK.halfWidth + 26), y: at.y + ny * (TRACK.halfWidth + 26) });
  }
  const stands = [];
  for (const [atIndex, side, seats] of [[4, -1, 3], [110, 1, 2], [330, -1, 3], [520, 1, 2]]) {
    const at = samples[atIndex % count];
    const nx = Math.cos(at.heading + Math.PI / 2) * side;
    const ny = Math.sin(at.heading + Math.PI / 2) * side;
    stands.push({ x: at.x + nx * (TRACK.halfWidth + 78), y: at.y + ny * (TRACK.halfWidth + 78), heading: at.heading, seats });
  }

  return { samples, count, step, length, halfWidth: TRACK.halfWidth, trees, tyres, stands };
}

/** The sample nearest a point, with its signed distance from the centreline. */
export function nearestSample(samples, x, y) {
  let best = null;
  let bestD2 = Infinity;
  for (let i = 0; i < samples.length; i += 1) {
    const s = samples[i];
    const dx = s.x - x;
    const dy = s.y - y;
    const d2 = dx * dx + dy * dy;
    if (d2 < bestD2) {
      bestD2 = d2;
      best = s;
    }
  }
  const nx = Math.cos(best.heading + Math.PI / 2);
  const ny = Math.sin(best.heading + Math.PI / 2);
  return { sample: best, index: samples.indexOf(best), dist: Math.hypot(best.x - x, best.y - y), lateral: (x - best.x) * nx + (y - best.y) * ny };
}

/** Sample `ahead` metres further along the loop from sample `index` (negative goes backwards). */
export function sampleAhead(track, index, ahead) {
  const jump = Math.round(ahead / track.step);
  return track.samples[((index + jump) % track.count + track.count) % track.count];
}

/** Wrap a distance-along-track value into [0, length). */
export function wrapDistance(track, dist) {
  let d = dist % track.length;
  if (d < 0) d += track.length;
  return d;
}
