// FLOODLINE GP — every tuning number, colour and track fact in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const RACE = {
  laps: 3,
  cars: 4,
  /** Countdown lights before the cars may move, in seconds. */
  countdown: 3,
  /** A car slower than this on the racing line still counts as racing (anti-stall). */
  minRaceSpeed: 40,
};

export const CAR = {
  length: 34,
  width: 18,
  /** Top speed on dry asphalt, px/s. */
  maxSpeed: 430,
  accel: 300,
  brake: 520,
  reverseMax: 120,
  /** Steering, radians per second at full lock and full speed factor. */
  steerRate: 2.9,
  /** How much speed a car keeps when it leaves the asphalt. */
  grassMaxSpeed: 170,
  /** Top speed while ploughing through flood water. */
  waterMaxSpeed: 205,
  /** Extra drag per second inside flood water. */
  waterDrag: 190,
};

/** The circuit, as control points for a closed Catmull-Rom loop. Start/finish is on the
 *  long bottom straight, heading east, so the first thing a player sees is a straight
 *  with the chequered line and the grandstand behind it. */
export const TRACK_CONTROL = [
  [340, 592], [700, 602], [1000, 586], [1120, 520], [1152, 400],
  [1102, 288], [982, 224], [822, 194], [662, 206], [542, 262],
  [472, 190], [332, 170], [212, 232], [152, 352], [172, 492],
  [232, 572],
];

/** Half the asphalt width, in px. */
export const TRACK_HALF_WIDTH = 46;

/**
 * The flood: three low dips on the circuit that the tide takes over as the race goes on.
 * Each zone is a disc centred on the track; `fromLap` is the first lap it is under water.
 * Lap 1 is dry, lap 2 drowns the south hairpin, lap 3 takes the top chicane and the
 * dip on the main straight too — the racing line itself changes every lap.
 */
export const FLOOD_ZONES = [
  { x: 1092, y: 545, r: 125, fromLap: 2, name: 'SOUTH HAIRPIN' },
  { x: 505, y: 228, r: 105, fromLap: 3, name: 'CHICANE DIP' },
  { x: 700, y: 600, r: 135, fromLap: 3, name: 'STRAIGHT DIP' },
];

/** Boost pads: chevron strips across the asphalt that slingshot a car for a short burst. */
export const BOOST_PADS = [
  { x: 520, y: 597, angle: 0, label: 'BOOST' },
  { x: 905, y: 210, angle: Math.PI, label: 'BOOST' },
  { x: 165, y: 420, angle: Math.PI / 2, label: 'BOOST' },
];

/** The four cars on the grid: the player plus three rivals, each with its own colour,
 *  name and pace, so the field stays close for a whole race. */
export const DRIVERS = [
  { name: 'YOU', colour: '#00c2a8', dark: '#008573', number: '7', player: true, pace: 1.0 },
  { name: 'CORAL', colour: '#ff5d73', dark: '#b32e40', number: '21', player: false, pace: 0.985 },
  { name: 'PIER', colour: '#ffb02e', dark: '#b57a12', number: '44', player: false, pace: 0.965 },
  { name: 'GULL', colour: '#7a6cff', dark: '#4d42b8', number: '9', player: false, pace: 0.94 },
];

export const PALETTE = {
  grass: '#3f9e4d',
  grassDark: '#378a43',
  grassLight: '#4cb25c',
  sand: '#d9c27a',
  asphalt: '#3a3f47',
  asphaltEdge: '#e8e8e8',
  curbRed: '#d23b3b',
  curbWhite: '#f2f2f2',
  water: '#1f8fe8',
  waterDeep: '#0f5fb8',
  spray: '#cfeeff',
  boost: '#ff8c1a',
  panel: '#141a24',
  panelEdge: '#2a3345',
  text: '#f4f7fa',
  muted: '#9aa7b8',
  gold: '#ffd34d',
  stand: '#8a5a3b',
  tree: '#2c7a35',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best total race time is kept between visits (this browser only). */
export const BEST_KEY = 'floodline-gp.best-ms';
