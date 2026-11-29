import type { ZoneId } from '../zones/zones';
import { type Block, type BlockKind, type Workout, makeBlock, makeRepeat } from './types';

/** Block from a duration in minutes, to keep the library readable. */
const B = (min: number, zone: ZoneId, kind: BlockKind = 'steady', note = ''): Block =>
  makeBlock(Math.round(min * 60), zone, kind, note);

/** Block at a % of FTP, from a duration in minutes. */
const P = (min: number, pctFtp: number, kind: BlockKind = 'steady', note = ''): Block =>
  makeBlock(Math.round(min * 60), { type: 'power', pctFtp }, kind, note);

const R = makeRepeat;

const WARM_UP = [B(10, 'Z1', 'warm'), B(5, 'Z2', 'warm', 'Sube cadencia poco a poco')];

const POWER_WARM_UP = [P(10, 55, 'warm'), P(5, 70, 'warm', 'Sube cadencia poco a poco')];

/**
 * Guided threshold test (phase 15b, T20): 15′ warm-up, 30′ as hard as can be
 * held steadily, 10′ easy. The threshold is the mean heart rate of the last
 * 20′ of the test block (domain/zones/suggest.ts). Found in the history by
 * its name, so keep it unique.
 */
export const THRESHOLD_TEST: Workout = {
  id: 'b-test-umbral',
  name: 'Test de umbral 30′',
  description:
    'Para revisar tus zonas: 30′ a lo más fuerte que puedas mantener. Cuentan los últimos 20′. Necesita banda de pulso.',
  blocks: [
    ...WARM_UP,
    B(30, 'Z4', 'work', 'Test: lo más fuerte que aguantes 30′, constante. Cuentan los últimos 20′'),
    B(10, 'Z1', 'cool'),
  ],
};
/** Where the test block sits in the session, if it was ridden without skipping or adding time. */
export const THRESHOLD_TEST_LAYOUT = {
  blockStartSec: 15 * 60,
  blockSec: 30 * 60,
  totalSec: 55 * 60,
};

/** Built-in sessions. Read-only: users duplicate them to edit. */
export const BUILTIN_WORKOUTS: readonly Workout[] = [
  {
    id: 'b-fondo',
    name: 'Fondo Z2',
    description: 'Rodaje aeróbico continuo. Base para todo lo demás.',
    blocks: [B(10, 'Z1', 'warm'), B(55, 'Z2', 'steady', 'Cadencia 85–95 rpm'), B(5, 'Z1', 'cool')],
  },
  {
    id: 'b-tempo',
    name: 'Tempo 3×12′ Z3',
    description: 'Ritmo sostenido por debajo del umbral, recuperaciones cortas.',
    blocks: [...WARM_UP, R(3, [B(12, 'Z3', 'work'), B(4, 'Z1', 'rec')]), B(8, 'Z1', 'cool')],
  },
  {
    id: 'b-ua3x10',
    name: 'Umbral 3×10′',
    description: 'Series en Z4, el entrenamiento clave para subir el umbral.',
    blocks: [...WARM_UP, R(3, [B(10, 'Z4', 'work'), B(4, 'Z1', 'rec')]), B(10, 'Z1', 'cool')],
  },
  {
    id: 'b-ua2x20',
    name: 'Umbral 2×20′',
    description: 'Versión larga del umbral. Para cuando 3×10′ ya sale cómodo.',
    blocks: [
      ...WARM_UP,
      R(2, [B(20, 'Z4', 'work', 'Constante, sin picos'), B(5, 'Z1', 'rec')]),
      B(10, 'Z1', 'cool'),
    ],
  },
  {
    id: 'b-overunder',
    name: 'Over-unders 3×10′',
    description: 'Alterna Z4 y Z5 dentro de la serie: enseña a recuperar bajo carga.',
    blocks: [
      ...WARM_UP,
      R(3, [
        B(4, 'Z4', 'work'),
        B(1, 'Z5', 'work'),
        B(4, 'Z4', 'work'),
        B(1, 'Z5', 'work'),
        B(5, 'Z1', 'rec'),
      ]),
      B(8, 'Z1', 'cool'),
    ],
  },
  {
    id: 'b-vo2x5',
    name: 'VO2máx 5×3′',
    description: 'Esfuerzos cortos al máximo sostenible, recuperación igual a la serie.',
    blocks: [
      ...WARM_UP,
      B(2, 'Z3', 'warm', 'Activación'),
      B(3, 'Z1', 'warm'),
      R(5, [B(3, 'Z6', 'work'), B(3, 'Z1', 'rec')]),
      B(10, 'Z1', 'cool'),
    ],
  },
  {
    id: 'b-3030',
    name: '30/30 · 2×10',
    description: 'Diez repeticiones de 30″ fuerte y 30″ suave, dos bloques.',
    blocks: [
      ...WARM_UP,
      R(10, [B(0.5, 'Z6', 'work'), B(0.5, 'Z1', 'rec')]),
      B(6, 'Z1', 'rec'),
      R(10, [B(0.5, 'Z6', 'work'), B(0.5, 'Z1', 'rec')]),
      B(10, 'Z1', 'cool'),
    ],
  },
  {
    id: 'b-piramide',
    name: 'Pirámide',
    description: 'Sube de Z3 a Z6 y baja, con 2′ suaves entre escalones.',
    blocks: [
      ...WARM_UP,
      B(4, 'Z3', 'work'),
      B(2, 'Z1', 'rec'),
      B(4, 'Z4', 'work'),
      B(2, 'Z1', 'rec'),
      B(3, 'Z5', 'work'),
      B(2, 'Z1', 'rec'),
      B(2, 'Z6', 'work'),
      B(2, 'Z1', 'rec'),
      B(3, 'Z5', 'work'),
      B(2, 'Z1', 'rec'),
      B(4, 'Z4', 'work'),
      B(2, 'Z1', 'rec'),
      B(4, 'Z3', 'work'),
      B(8, 'Z1', 'cool'),
    ],
  },
  {
    id: 'b-sweetspot',
    name: 'Sweet spot 3×12′',
    description: 'Por potencia. Series al 90 % del FTP: mucho estímulo con poca fatiga.',
    blocks: [
      ...POWER_WARM_UP,
      R(3, [P(12, 90, 'work', 'Cadencia 85–95 rpm'), P(4, 55, 'rec')]),
      P(8, 50, 'cool'),
    ],
  },
  {
    id: 'b-ftp2x20',
    name: 'Umbral 2×20′ (potencia)',
    description: 'Por potencia. Dos bloques largos al 97 % del FTP.',
    blocks: [
      ...POWER_WARM_UP,
      R(2, [P(20, 97, 'work', 'Constante, sin picos'), P(5, 55, 'rec')]),
      P(10, 50, 'cool'),
    ],
  },
  THRESHOLD_TEST,
];
