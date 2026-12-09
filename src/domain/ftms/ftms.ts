/**
 * Fitness Machine Service (FTMS 1.0, Bluetooth SIG), the part a smart trainer uses
 * (phase 8): Indoor Bike Data, the trainer's features and power range, and the Control
 * Point orders with their responses. Pure functions over DataView, little endian, so
 * they run in Node and the simulated trainer shares them with the real one.
 */

export const FTMS = {
  service: 0x1826,
  feature: 0x2acc,
  indoorBikeData: 0x2ad2,
  supportedPowerRange: 0x2ad8,
  controlPoint: 0x2ad9,
  status: 0x2ada,
} as const;

/** What the app reads from Indoor Bike Data. A field the trainer does not send is null. */
export interface IndoorBikeData {
  speedKmh: number | null;
  cadenceRpm: number | null;
  powerW: number | null;
  heartRateBpm: number | null;
}

/**
 * Indoor Bike Data (0x2AD2): 16 bits of flags, then the fields they announce, in order.
 * Bit 0 is «More Data»: when it is 0, the instantaneous speed IS present. Fields the app
 * does not use are skipped by their size. A packet cut short gives what was read so far.
 */
export function parseIndoorBikeData(view: DataView): IndoorBikeData {
  const out: IndoorBikeData = {
    speedKmh: null,
    cadenceRpm: null,
    powerW: null,
    heartRateBpm: null,
  };
  if (view.byteLength < 2) return out;
  const flags = view.getUint16(0, true);
  let o = 2;
  const has = (bit: number) => (flags & (1 << bit)) !== 0;
  const fits = (n: number) => o + n <= view.byteLength;

  if (!has(0)) {
    if (!fits(2)) return out;
    out.speedKmh = view.getUint16(o, true) / 100;
    o += 2;
  }
  if (has(1)) o += 2; // average speed
  if (has(2)) {
    if (!fits(2)) return out;
    out.cadenceRpm = view.getUint16(o, true) / 2;
    o += 2;
  }
  if (has(3)) o += 2; // average cadence
  if (has(4)) o += 3; // total distance (uint24)
  if (has(5)) o += 2; // resistance level
  if (has(6)) {
    if (!fits(2)) return out;
    out.powerW = view.getInt16(o, true);
    o += 2;
  }
  if (has(7)) o += 2; // average power
  if (has(8)) o += 5; // expended energy: total, per hour, per minute
  if (has(9)) {
    if (!fits(1)) return out;
    const bpm = view.getUint8(o);
    out.heartRateBpm = bpm > 0 ? bpm : null;
    o += 1;
  }
  return out;
}

/**
 * Encodes Indoor Bike Data with speed, cadence and power, so the simulated trainer goes
 * through the same decoding as a real one.
 */
export function encodeIndoorBikeData(d: {
  speedKmh: number;
  cadenceRpm: number;
  powerW: number;
}): DataView {
  const view = new DataView(new ArrayBuffer(8));
  view.setUint16(0, (1 << 2) | (1 << 6), true); // speed (bit 0 = 0), cadence, power
  view.setUint16(2, clamp(Math.round(d.speedKmh * 100), 0, 0xffff), true);
  view.setUint16(4, clamp(Math.round(d.cadenceRpm * 2), 0, 0xffff), true);
  view.setInt16(6, clamp(Math.round(d.powerW), -32768, 32767), true);
  return view;
}

/** What the trainer says it can do (0x2ACC). */
export interface TrainerFeatures {
  cadence: boolean;
  powerMeasurement: boolean;
  powerTarget: boolean;
  simulation: boolean;
}

/** Fitness Machine Feature: two 32-bit words, the machine's features and its target settings. */
export function parseFeatures(view: DataView): TrainerFeatures {
  const machine = view.byteLength >= 4 ? view.getUint32(0, true) : 0;
  const target = view.byteLength >= 8 ? view.getUint32(4, true) : 0;
  return {
    cadence: (machine & (1 << 1)) !== 0,
    powerMeasurement: (machine & (1 << 14)) !== 0,
    powerTarget: (target & (1 << 3)) !== 0,
    simulation: (target & (1 << 13)) !== 0,
  };
}

export interface PowerRange {
  minW: number;
  maxW: number;
  stepW: number;
}

/** Supported Power Range (0x2AD8): minimum and maximum (sint16) and the step (uint16). */
export function parsePowerRange(view: DataView): PowerRange | null {
  if (view.byteLength < 6) return null;
  return {
    minW: view.getInt16(0, true),
    maxW: view.getInt16(2, true),
    stepW: view.getUint16(4, true) || 1,
  };
}

/** Control Point opcodes the app uses. */
export const OP = {
  requestControl: 0x00,
  reset: 0x01,
  setTargetPower: 0x05,
  startOrResume: 0x07,
  stopOrPause: 0x08,
  setSimulation: 0x11,
  response: 0x80,
} as const;

const bytes = (...b: number[]) => new DataView(new Uint8Array(b).buffer);

export const encodeRequestControl = () => bytes(OP.requestControl);
export const encodeReset = () => bytes(OP.reset);
export const encodeStart = () => bytes(OP.startOrResume);
/** Stop (1) or pause (2). */
export const encodeStop = (pause = false) => bytes(OP.stopOrPause, pause ? 2 : 1);

/** Set Target Power (ERG): sint16, in watts. */
export function encodeTargetPower(powerW: number): DataView {
  const view = new DataView(new ArrayBuffer(3));
  view.setUint8(0, OP.setTargetPower);
  view.setInt16(1, clamp(Math.round(powerW), -32768, 32767), true);
  return view;
}

export interface SimulationParams {
  /** Head wind positive, in m/s. */
  windMs: number;
  /** Road grade in percent (5 = 5 %). */
  gradePct: number;
  /** Rolling resistance coefficient. */
  crr: number;
  /** Wind resistance coefficient, ½ · air density · CdA, in kg/m (0.5 · 1.225 · 0.32 ≈ 0.20). */
  cwa: number;
}

/**
 * Set Indoor Bike Simulation Parameters: wind sint16 (0.001 m/s), grade sint16 (0.01 %),
 * Crr uint8 (0.0001) and CwA uint8 (0.01 kg/m). Values outside a field's range are clipped.
 */
export function encodeSimulation(p: SimulationParams): DataView {
  const view = new DataView(new ArrayBuffer(7));
  view.setUint8(0, OP.setSimulation);
  view.setInt16(1, clamp(Math.round(p.windMs * 1000), -32768, 32767), true);
  view.setInt16(3, clamp(Math.round(p.gradePct * 100), -32768, 32767), true);
  view.setUint8(5, clamp(Math.round(p.crr * 10000), 0, 255));
  view.setUint8(6, clamp(Math.round(p.cwa * 100), 0, 255));
  return view;
}

/** Decodes an order (the simulated trainer reads what the app writes with this). */
export type ControlOrder =
  | { op: 'requestControl' }
  | { op: 'reset' }
  | { op: 'start' }
  | { op: 'stop'; pause: boolean }
  | { op: 'targetPower'; powerW: number }
  | { op: 'simulation'; params: SimulationParams }
  | { op: 'unknown'; code: number };

export function parseControlOrder(view: DataView): ControlOrder {
  const code = view.byteLength ? view.getUint8(0) : -1;
  switch (code) {
    case OP.requestControl:
      return { op: 'requestControl' };
    case OP.reset:
      return { op: 'reset' };
    case OP.startOrResume:
      return { op: 'start' };
    case OP.stopOrPause:
      return { op: 'stop', pause: view.byteLength > 1 && view.getUint8(1) === 2 };
    case OP.setTargetPower:
      if (view.byteLength < 3) break;
      return { op: 'targetPower', powerW: view.getInt16(1, true) };
    case OP.setSimulation:
      if (view.byteLength < 7) break;
      return {
        op: 'simulation',
        params: {
          windMs: view.getInt16(1, true) / 1000,
          gradePct: view.getInt16(3, true) / 100,
          crr: view.getUint8(5) / 10000,
          cwa: view.getUint8(6) / 100,
        },
      };
  }
  return { op: 'unknown', code };
}

/** Result codes of a Control Point response. */
export const RESULT = {
  success: 0x01,
  notSupported: 0x02,
  invalidParameter: 0x03,
  failed: 0x04,
  notPermitted: 0x05,
} as const;

export interface ControlResponse {
  /** The opcode the response answers. */
  requestOp: number;
  result: number;
  ok: boolean;
}

/** A Control Point indication: 0x80, the request's opcode, the result. Null if it is not one. */
export function parseControlResponse(view: DataView): ControlResponse | null {
  if (view.byteLength < 3 || view.getUint8(0) !== OP.response) return null;
  const result = view.getUint8(2);
  return { requestOp: view.getUint8(1), result, ok: result === RESULT.success };
}

export const encodeControlResponse = (requestOp: number, result: number) =>
  bytes(OP.response, requestOp, result);

/** The response's meaning for the user, in Spanish. */
export function resultMessage(result: number): string {
  switch (result) {
    case RESULT.success:
      return 'Hecho.';
    case RESULT.notSupported:
      return 'El rodillo no admite esa orden.';
    case RESULT.invalidParameter:
      return 'El rodillo rechaza ese valor.';
    case RESULT.notPermitted:
      return 'El rodillo no deja que la app lo controle (¿lo controla otra app?).';
    default:
      return 'El rodillo no ha podido hacerlo.';
  }
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}
