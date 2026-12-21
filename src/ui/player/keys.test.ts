import { describe, expect, it } from 'vitest';
import { KEY_HELP, keyAction } from './keys';

describe('keyAction', () => {
  it('maps the player and race view shortcuts', () => {
    expect(keyAction({ key: ' ' })).toBe('play');
    expect(keyAction({ key: 'c' })).toBe('count');
    expect(keyAction({ key: 'V' })).toBe('view');
    expect(keyAction({ key: '?' })).toBe('help');
    expect(keyAction({ key: 'Escape' })).toBe('close');
    expect(keyAction({ key: 'x' })).toBeNull();
  });

  it('never fires with a modifier or while typing in a field', () => {
    expect(keyAction({ key: ' ', ctrlKey: true })).toBeNull();
    expect(keyAction({ key: 'c', metaKey: true })).toBeNull();
    expect(keyAction({ key: ' ', targetTag: 'input' })).toBeNull();
    expect(keyAction({ key: 'v', targetTag: 'SELECT' })).toBeNull();
    // A focused button is no field: Space still pauses.
    expect(keyAction({ key: ' ', targetTag: 'BUTTON' })).toBe('play');
  });

  it('has no key to end a session', () => {
    expect(KEY_HELP.some((h) => /terminar/i.test(h.what))).toBe(false);
  });
});
