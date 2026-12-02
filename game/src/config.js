// Sunset Loop GP — tuning numbers and palette in one place.
// The camera shows a 1280x480 window onto a much larger circuit, so one
// screenshot always shows a recognisable stretch of track with the cars on it.
export const VIEW = { width: 1280, height: 480 };

/** Fixed simulation step: 60 updates a second whatever the display rate. */
export const STEP = 1 / 60;

/** A race is 3 laps around the Sunset Loop against 5 rival drivers. */
export const RACE = { laps: 3, rivals: 5, totalCars: 6 };

export const CAR = {
  length: 34,
  width: 18,
  radius: 15,
  accel: 560,
  brake: 900,
  reverseMax: 170,
  maxSpeed: 560,
  nitroMaxSpeed: 790,
  nitroAccel: 620,
  steerRate: 2.7,
  grip: 7.5,
  offTrackMax: 250,
  wallDamageSpeed: 380,
};

/** Durability: three hard hits and the car is out. */
export const LIVES = 3;

export const SCORE = {
  coin: 50,
  lapBonus: 500,
  perMetre: 1,
  finishBonus: [1000, 700, 500, 350, 250, 150],
};

export const NITRO = { max: 100, drain: 55, coinGain: 25, padGain: 60 };

export const COIN = { radius: 11, perLap: 14 };
export const OIL = { radius: 20, spinTime: 0.7 };
export const PAD = { length: 90, width: 110 };

/** The six cars: the player drives the amber comet; each rival has its own colour and silhouette. */
export const DRIVERS = [
  { name: 'YOU', colour: '#ffb020', dark: '#c47a00', body: 'comet', skill: 1.0 },
  { name: 'ROSA', colour: '#ff5d8f', dark: '#b32a56', body: 'coupe', skill: 0.94 },
  { name: 'JUNO', colour: '#37c8ff', dark: '#0e7fb5', body: 'hatch', skill: 0.9 },
  { name: 'KITO', colour: '#7dff6a', dark: '#2f9e2a', body: 'pickup', skill: 0.86 },
  { name: 'MIRA', colour: '#c77dff', dark: '#7a34b8', body: 'coupe', skill: 0.82 },
  { name: 'BARN', colour: '#ff7a3c', dark: '#b34a12', body: 'van', skill: 0.78 },
];

export const PALETTE = {
  grass: '#3f7a3a',
  grassDark: '#356b31',
  grassLight: '#4c8a44',
  sand: '#c9a86a',
  asphalt: '#3a3f4a',
  asphaltEdge: '#2c3038',
  curbRed: '#e5484d',
  curbWhite: '#f2f2f2',
  line: '#ffd166',
  startWhite: '#ffffff',
  startBlack: '#141414',
  panel: 'rgba(10, 14, 26, 0.72)',
  panelEdge: '#2a3a6e',
  text: '#f4f7ff',
  muted: '#aab6d8',
  gold: '#ffd166',
  danger: '#ff5964',
  nitro: '#37e0ff',
  sky: '#1b2a5e',
  standA: '#e5484d',
  standB: '#ffd166',
  standC: '#37c8ff',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Best score between visits (this browser only). */
export const BEST_KEY = 'sunset-loop-gp.best';
/** Default seed for staged screenshots. */
export const SEED_DEFAULT = 7;
