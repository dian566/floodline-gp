// The circuit: a closed Catmull-Rom loop sampled into a dense polyline, plus every
// query the race needs — where a car is along the lap, whether it is on the asphalt,
// whether it is standing in flood water, and where the boost pads sit.
// One sample about every 4 px keeps the nearest-sample search cheap and the racing
// line smooth; the samples are walked in order, so a lap is just an index.
import { BOOST_PADS, FLOOD_ZONES, TRACK_CONTROL, TRACK_HALF_WIDTH } from './config.js';

/** Distance between neighbouring samples, in px (the loop is re-sampled to this step). */
const SAMPLE_STEP = 4;

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

function buildSamples() {
  const n = TRACK_CONTROL.length;
  const raw = [];
  for (let i = 0; i < n; i += 1) {
    const p0 = TRACK_CONTROL[(i - 1 + n) % n];
    const p1 = TRACK_CONTROL[i];
    const p2 = TRACK_CONTROL[(i + 1) % n];
    const p3 = TRACK_CONTROL[(i + 2) % n];
    for (let t = 0; t < 1; t += 0.05) raw.push(catmullRom(p0, p1, p2, p3, t));
  }
  // Re-sample to an even step so arc distance is just index * SAMPLE_STEP.
  const samples = [];
  let carry = 0;
  for (let i = 0; i < raw.length; i += 1) {
    const a = raw[i];
    const b = raw[(i + 1) % raw.length];
    let seg = Math.hypot(b[0] - a[0], b[1] - a[1]);
    let x = a[0];
    let y = a[1];
    while (carry + seg >= SAMPLE_STEP) {
      const need = SAMPLE_STEP - carry;
      const f = need / seg;
      x += (b[0] - x) * f;
      y += (b[1] - y) * f;
      samples.push([x, y]);
      seg -= need;
      carry = 0;
    }
    carry += seg;
  }
  // Heading per sample, from the next sample, so cars and pads can face down the track.
  const headings = samples.map((s, i) => {
    const next = samples[(i + 1) % samples.length];
    return Math.atan2(next[1] - s[1], next[0] - s[0]);
  });
  return { points: samples, headings, length: samples.length * SAMPLE_STEP };
}

const track = buildSamples();

export const TRACK_POINTS = track.points;
export const TRACK_HEADINGS = track.headings;
export const TRACK_LENGTH = track.length;
export const SAMPLE_COUNT = track.points.length;

/** The start/finish sample: the first sample east of the bottom straight's start. */
export const START_INDEX = (() => {
  let best = 0;
  let bestScore = Infinity;
  for (let i = 0; i < SAMPLE_COUNT; i += 1) {
    const [x, y] = TRACK_POINTS[i];
    const score = Math.hypot(x - 340, y - 592);
    if (score < bestScore) { bestScore = score; best = i; }
  }
  return best;
})();

/** Nearest sample to a point, as { index, dist, lateral }: lateral is signed, positive
 *  to the left of the direction of travel. Scans the whole loop; ~700 samples is cheap. */
export function nearestSample(x, y) {
  let best = 0;
  let bestD2 = Infinity;
  for (let i = 0; i < SAMPLE_COUNT; i += 1) {
    const dx = TRACK_POINTS[i][0] - x;
    const dy = TRACK_POINTS[i][1] - y;
    const d2 = dx * dx + dy * dy;
    if (d2 < bestD2) { bestD2 = d2; best = i; }
  }
  const [px, py] = TRACK_POINTS[best];
  const h = TRACK_HEADINGS[best];
  const lateral = -(x - px) * Math.sin(h) + (y - py) * Math.cos(h);
  return { index: best, dist: Math.sqrt(bestD2), lateral };
}

/** Arc distance, in px, from the start line to a sample index (wrapping the loop). */
export function arcAt(index) {
  return ((index - START_INDEX + SAMPLE_COUNT) % SAMPLE_COUNT) * SAMPLE_STEP;
}

/** A point on the track `ahead` px past a sample index, with its heading. */
export function pointAhead(index, ahead) {
  const steps = Math.round(ahead / SAMPLE_STEP);
  const at = (((index + steps) % SAMPLE_COUNT) + SAMPLE_COUNT) % SAMPLE_COUNT;
  return { x: TRACK_POINTS[at][0], y: TRACK_POINTS[at][1], heading: TRACK_HEADINGS[at] };
}

/** The flood zones that are under water on a given lap, with their centres. */
export function activeFloodZones(lap) {
  return FLOOD_ZONES.filter((z) => lap >= z.fromLap);
}

/** Which flood zone, if any, a point is standing in on this lap — and only while the
 *  point is on or just beside the asphalt, so the infield stays dry grass. */
export function floodAt(x, y, lap) {
  const near = nearestSample(x, y);
  if (near.dist > TRACK_HALF_WIDTH + 14) return null;
  for (const z of FLOOD_ZONES) {
    if (lap < z.fromLap) continue;
    if (Math.hypot(x - z.x, y - z.y) < z.r) return z;
  }
  return null;
}

/** True when a point is on the asphalt (a little forgiving at the edge). */
export function onTrack(x, y) {
  return nearestSample(x, y).dist <= TRACK_HALF_WIDTH + 2;
}

/** The boost pad under a point, if the car is crossing one right now. */
export function boostPadAt(x, y) {
  for (const pad of BOOST_PADS) {
    const dx = x - pad.x;
    const dy = y - pad.y;
    const along = dx * Math.cos(pad.angle) + dy * Math.sin(pad.angle);
    const across = -dx * Math.sin(pad.angle) + dy * Math.cos(pad.angle);
    if (Math.abs(along) < 14 && Math.abs(across) < TRACK_HALF_WIDTH) return pad;
  }
  return null;
}
