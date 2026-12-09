import {
  FTMS,
  OP,
  type PowerRange,
  type SimulationParams,
  type TrainerFeatures,
  encodeRequestControl,
  encodeSimulation,
  encodeStart,
  encodeTargetPower,
  parseControlResponse,
  parseFeatures,
  parseIndoorBikeData,
  parsePowerRange,
  resultMessage,
} from '../../domain/ftms/ftms';
import { ROAD_SIMULATION, type TrainerControl, type TrainerOrder } from '../trainer/control';
import { type BleDeps, BleSensor } from './bleSensor';

/** How long to wait for the trainer to answer an order. */
export const CONTROL_TIMEOUT_MS = 3000;

/**
 * Smart trainer over Web Bluetooth (FTMS 0x1826, phase 8): Indoor Bike Data as readings,
 * and the Control Point for ERG and simulation. Orders go one at a time, each waiting for
 * its answer (or 3 s). On every (re)connection it asks for control, starts, and sends the
 * last order again.
 */
export class FtmsSensor extends BleSensor<'trainer'> implements TrainerControl {
  protected readonly service = FTMS.service;
  protected readonly characteristic = FTMS.indoorBikeData;
  private cp: BluetoothRemoteGATTCharacteristic | null = null;
  private _features: TrainerFeatures | null = null;
  private _range: PowerRange | null = null;
  private last: TrainerOrder = { kind: 'free' };
  private queue: Promise<void> = Promise.resolve();
  private waiting: { op: number; done: (ok: boolean, result: number) => void } | null = null;

  constructor(deps?: BleDeps) {
    super('trainer', deps);
  }

  get features(): TrainerFeatures | null {
    return this._features;
  }
  get range(): PowerRange | null {
    return this._range;
  }

  protected handle(value: DataView, nowMs: number): void {
    const d = parseIndoorBikeData(value);
    this.emit({ atMs: nowMs, powerW: d.powerW, cadenceRpm: d.cadenceRpm, speedKmh: d.speedKmh });
  }

  protected async afterOpen(service: BluetoothRemoteGATTService): Promise<void> {
    this._features = await service
      .getCharacteristic(FTMS.feature)
      .then((c) => c.readValue())
      .then(parseFeatures)
      .catch(() => null);
    this._range = await service
      .getCharacteristic(FTMS.supportedPowerRange)
      .then((c) => c.readValue())
      .then(parsePowerRange)
      .catch(() => null);
    try {
      const cp = await service.getCharacteristic(FTMS.controlPoint);
      cp.addEventListener('characteristicvaluechanged', this.onControl);
      await cp.startNotifications();
      this.cp = cp;
    } catch {
      // A trainer without a control point still gives its readings.
      this.cp = null;
      return;
    }
    // Control and start, then whatever was asked before the connection (re)opened.
    void this.send(encodeRequestControl());
    void this.send(encodeStart());
    void this.replay();
  }

  async disconnect(): Promise<void> {
    this.cp?.removeEventListener('characteristicvaluechanged', this.onControl);
    this.cp = null;
    this.waiting?.done(false, 0);
    this.waiting = null;
    await super.disconnect();
  }

  setTargetPower(powerW: number): Promise<void> {
    this.last = { kind: 'erg', powerW };
    return this.replay();
  }

  setSimulation(params: SimulationParams): Promise<void> {
    this.last = { kind: 'simulation', params };
    return this.replay();
  }

  release(): Promise<void> {
    this.last = { kind: 'free' };
    return this.replay();
  }

  private replay(): Promise<void> {
    const o = this.last;
    if (o.kind === 'erg') return this.send(encodeTargetPower(o.powerW));
    if (o.kind === 'simulation') return this.send(encodeSimulation(o.params));
    return this.send(encodeSimulation({ ...ROAD_SIMULATION, gradePct: 0 }));
  }

  /** Queues one order; resolves when the trainer answers, fails or does not answer in 3 s. */
  private send(order: DataView): Promise<void> {
    this.queue = this.queue.then(() => this.writeAndWait(order));
    return this.queue;
  }

  private writeAndWait(order: DataView): Promise<void> {
    const cp = this.cp;
    if (!cp) return Promise.resolve();
    const op = order.getUint8(0);
    return new Promise<void>((resolve) => {
      const timer = setTimeout(() => finish(false, 0), CONTROL_TIMEOUT_MS);
      const finish = (ok: boolean, result: number) => {
        clearTimeout(timer);
        if (this.waiting?.op === op) this.waiting = null;
        // A refused order is shown, but the readings keep coming.
        if (!ok && result) this._error = resultMessage(result);
        if (ok && op === OP.requestControl) this._error = null;
        resolve();
      };
      this.waiting = { op, done: finish };
      cp.writeValueWithResponse(order as DataView<ArrayBuffer>).catch(() => finish(false, 0));
    });
  }

  private readonly onControl = (event: Event) => {
    const value = (event.target as BluetoothRemoteGATTCharacteristic | null)?.value;
    const response = value ? parseControlResponse(value) : null;
    if (response && this.waiting?.op === response.requestOp) {
      this.waiting.done(response.ok, response.result);
    }
  };
}
