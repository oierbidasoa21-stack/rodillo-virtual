/**
 * Keyboard shortcuts of the player and the race view (T25). «Terminar» has none on
 * purpose: a stray key must never end a session. The gears (↑/↓, + and −) and full
 * screen (F) are handled where they live; they are listed here for the help.
 */
export type KeyAction = 'play' | 'count' | 'view' | 'help' | 'close';

export interface KeyLike {
  key: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
  /** Tag of the focused element: typing in a field is never a shortcut. */
  targetTag?: string;
}

const TYPING = new Set(['INPUT', 'TEXTAREA', 'SELECT']);

export function keyAction(e: KeyLike): KeyAction | null {
  if (e.ctrlKey || e.metaKey || e.altKey) return null;
  if (e.targetTag && TYPING.has(e.targetTag.toUpperCase())) return null;
  switch (e.key) {
    case ' ':
    case 'Spacebar':
      return 'play';
    case 'c':
    case 'C':
      return 'count';
    case 'v':
    case 'V':
      return 'view';
    case '?':
      return 'help';
    case 'Escape':
      return 'close';
    default:
      return null;
  }
}

/** What the help lists, in order: keys and what they do. */
export const KEY_HELP: readonly { keys: string[]; what: string; where?: 'player' | 'ride' }[] = [
  { keys: ['Espacio'], what: 'Empezar, pausar o reanudar' },
  { keys: ['↑', '+'], what: 'Marcha más dura (cambios virtuales)' },
  { keys: ['↓', '−'], what: 'Marcha más suave' },
  { keys: ['C'], what: 'Contar el pulso (bloques por pulso)', where: 'player' },
  { keys: ['V'], what: 'Cambiar entre la vista 2D y la 3D', where: 'ride' },
  { keys: ['F'], what: 'Pantalla completa' },
  { keys: ['?'], what: 'Esta ayuda' },
  { keys: ['Esc'], what: 'Cerrar la ayuda o el contador' },
];
