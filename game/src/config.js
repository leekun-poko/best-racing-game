// Every tuning number and colour for Emberfall Volcano GP in one place.
// The playfield is a fixed 1280x720 logical circuit; the renderer scales it
// to the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

/** A race is three laps of the volcano circuit against five rivals. */
export const RACE = { laps: 3, rivals: 5, countdown: 3.2 };

export const TRACK = {
  /** Half the road width in pixels: the asphalt runs 96 px across. */
  halfWidth: 48,
  /** Samples taken around the closed spline; more samples, smoother kerbs. */
  samples: 1400,
};

export const CAR = {
  length: 34,
  width: 17,
  /** Top speed on asphalt, px/s. The speedo multiplies up to km/h. */
  maxSpeed: 472,
  maxReverse: 130,
  engine: 300,
  brake: 430,
  /** Lateral grip: how fast sideways slide dies on each surface. */
  gripRoad: 9.0,
  gripDrift: 2.4,
  gripDirt: 5.2,
  /** Steering bite, radians per second at full lock and full speed. */
  steerRate: 3.05,
  /** Past this sideways speed the car is visibly drifting. */
  driftSlip: 52,
  /** Off the asphalt the car bogs down toward this speed. */
  dirtSpeed: 168,
  collisionRadius: 15,
};

/** km/h shown per px/s of travel: top speed reads a believable ~310 km/h. */
export const SPEEDO_SCALE = 0.66;

export const PALETTE = {
  backdrop: '#17100d',
  ash: '#3a2f28',
  ashDark: '#2c231d',
  ashLight: '#4a3a2f',
  lava: '#ff5a1f',
  lavaHot: '#ffb03a',
  road: '#33363d',
  roadEdge: '#e8e4da',
  kerbRed: '#d8402e',
  kerbWhite: '#f2ede2',
  grassTuft: '#5d5348',
  text: '#fff6e8',
  muted: '#cbb99e',
  panel: 'rgba(16,12,10,0.82)',
  gold: '#ffc53d',
  player: '#ffd21f',
};

export const FONT = '"Arial Black", Arial, system-ui, sans-serif';
export const FONT_BODY = 'Arial, system-ui, sans-serif';

/** The six entrants: colour, accent and the shape cues that tell them apart. */
export const ENTRANTS = [
  { name: 'YOU', color: '#ffd21f', accent: '#1c1c22', style: 'wing', stripe: '#ffffff' },
  { name: 'MAGMA', color: '#e83a24', accent: '#ffe9d6', style: 'wing', stripe: '#2b0f0a' },
  { name: 'TEAL', color: '#12b5a5', accent: '#06231f', style: 'fin', stripe: '#eafffb' },
  { name: 'VIOLET', color: '#7a4fd0', accent: '#f1e8ff', style: 'wing', stripe: '#ffd21f' },
  { name: 'PEARL', color: '#e8e6df', accent: '#23232a', style: 'fin', stripe: '#e83a24' },
  { name: 'AZURE', color: '#2470e8', accent: '#eaf3ff', style: 'nose', stripe: '#ffffff' },
];
