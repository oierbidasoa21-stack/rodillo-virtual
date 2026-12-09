import { useSensorsStore } from '../store/sensorsStore';
import { useSettingsStore } from '../store/settingsStore';
import { useSimulationStore } from '../store/simulationStore';
import { BleSensor } from './ble/bleSensor';
import { CscSensor } from './ble/cscSensor';
import { FtmsSensor } from './ble/ftmsSensor';
import { HeartRateSensor } from './ble/heartRateSensor';
import { rememberSensor, rememberedSensor } from './remembered';
import { SimulatedCscSensor } from './simulated/simulatedCsc';
import { SimulatedHrSensor } from './simulated/simulatedHr';
import { SimulatedTrainer } from './simulated/simulatedTrainer';
import type { TrainerControl } from './trainer/control';
import type { Sensor, SensorKind } from './types';

type AnySensor = Sensor<'hr'> | Sensor<'csc'> | Sensor<'trainer'>;

const wheelMm = () => useSettingsStore.getState().settings.athlete.wheelCircumferenceMm;

function create(kind: SensorKind, simulate: boolean): AnySensor {
  if (kind === 'trainer') {
    return simulate
      ? new SimulatedTrainer(() => {
          const { athlete } = useSettingsStore.getState().settings;
          return {
            cadenceRpm: useSimulationStore.getState().cadenceRpm,
            massKg: athlete.weightKg + athlete.bikeWeightKg,
            wheelCircumferenceMm: athlete.wheelCircumferenceMm,
          };
        })
      : new FtmsSensor();
  }
  if (kind === 'hr') {
    return simulate
      ? new SimulatedHrSensor(() => useSimulationStore.getState())
      : new HeartRateSensor();
  }
  return simulate
    ? new SimulatedCscSensor(() => ({
        ...useSimulationStore.getState(),
        wheelCircumferenceMm: wheelMm(),
      }))
    : new CscSensor(wheelMm);
}

/**
 * Owns one sensor per kind and mirrors its status and readings into the
 * sensors store. Real or simulated depends on Ajustes → Desarrollo.
 */
class SensorManager {
  private sensors = new Map<SensorKind, { sensor: AnySensor; unsubscribe: () => void }>();

  private ensure(kind: SensorKind): AnySensor {
    const existing = this.sensors.get(kind);
    if (existing) return existing.sensor;

    const sensor = create(kind, useSettingsStore.getState().settings.simulateSensors);
    const patch = useSensorsStore.getState().patch;
    const sync = () =>
      patch(kind, {
        status: sensor.status,
        source: sensor.source,
        deviceName: sensor.deviceName,
        error: sensor.error,
      });
    const offStatus = sensor.onStatus(sync);
    const offReading = (sensor as Sensor).onReading((last) => patch(kind, { last }));
    this.sensors.set(kind, { sensor, unsubscribe: () => (offStatus(), offReading()) });
    return sensor;
  }

  /** Real sensors open Chrome's device chooser: call from a click. */
  async connect(kind: SensorKind): Promise<void> {
    const sensor = this.ensure(kind);
    const done = sensor.connect();
    useSensorsStore.getState().patch(kind, { status: sensor.status, source: sensor.source });
    await done;
    this.syncAfterConnect(kind, sensor);
  }

  /**
   * At start-up, reconnects the real sensors chosen last time, without
   * Chrome's chooser, where Chrome allows it (see BleSensor.reconnectRemembered).
   */
  async reconnectRemembered(): Promise<void> {
    if (useSettingsStore.getState().settings.simulateSensors) return;
    await Promise.all(
      (['hr', 'csc', 'trainer'] as const).map(async (kind) => {
        const id = rememberedSensor(kind);
        if (!id) return;
        const sensor = this.ensure(kind);
        if (!(sensor instanceof BleSensor)) return;
        await sensor.reconnectRemembered(id);
        this.syncAfterConnect(kind, sensor);
      }),
    );
  }

  private syncAfterConnect(kind: SensorKind, sensor: AnySensor): void {
    useSensorsStore.getState().patch(kind, {
      status: sensor.status,
      deviceName: sensor.deviceName,
      error: sensor.error,
    });
    // Remember the real sensor that just connected; forget one that was not found.
    if (sensor instanceof BleSensor) {
      if (sensor.status === 'connected') rememberSensor(kind, sensor.deviceId);
      else if (sensor.status === 'disconnected' && sensor.error) rememberSensor(kind, null);
    }
  }

  /** A manual disconnect also forgets the sensor: it will not reconnect by itself. */
  async disconnect(kind: SensorKind): Promise<void> {
    const sensor = this.sensors.get(kind)?.sensor;
    await sensor?.disconnect();
    if (sensor instanceof BleSensor) rememberSensor(kind, null);
  }

  /** Simulated sensors only: rehearse a lost connection. */
  simulateDrop(kind: SensorKind): void {
    const sensor = this.sensors.get(kind)?.sensor;
    if (
      sensor instanceof SimulatedHrSensor ||
      sensor instanceof SimulatedCscSensor ||
      sensor instanceof SimulatedTrainer
    ) {
      sensor.simulateDrop();
    }
  }

  /** The smart trainer's controls, while one is connected (phase 8). */
  trainer(): TrainerControl | null {
    const sensor = this.sensors.get('trainer')?.sensor;
    if (!(sensor instanceof FtmsSensor || sensor instanceof SimulatedTrainer)) return null;
    return sensor.status === 'connected' ? sensor : null;
  }

  /** Disconnects and forgets every sensor, e.g. when switching real ↔ simulated. */
  async reset(): Promise<void> {
    const entries = [...this.sensors.entries()];
    this.sensors.clear();
    const patch = useSensorsStore.getState().patch;
    for (const [kind, { sensor, unsubscribe }] of entries) {
      unsubscribe();
      await sensor.disconnect();
      patch(kind, {
        status: 'disconnected',
        source: null,
        deviceName: null,
        error: null,
        last: null,
      });
    }
  }
}

export const sensorManager = new SensorManager();

/** Resets sensors whenever the real/simulated switch changes. Call once at startup. */
export function watchSimulationSetting(): () => void {
  let simulate = useSettingsStore.getState().settings.simulateSensors;
  return useSettingsStore.subscribe((state) => {
    if (state.settings.simulateSensors === simulate) return;
    simulate = state.settings.simulateSensors;
    void sensorManager.reset();
  });
}
