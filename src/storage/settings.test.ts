import { describe, expect, it } from 'vitest';
import { defaultSettings, normalizeSettings } from './settings';

describe('backup reminder settings (T19)', () => {
  it('start empty, and older settings without them read as never', () => {
    expect(defaultSettings().lastBackupExportMs).toBeNull();
    expect(defaultSettings().backupReminderSnoozedUntilMs).toBeNull();
    const old = { ...defaultSettings() } as Partial<ReturnType<typeof defaultSettings>>;
    delete old.lastBackupExportMs;
    delete old.backupReminderSnoozedUntilMs;
    const n = normalizeSettings(old);
    expect(n.lastBackupExportMs).toBeNull();
    expect(n.backupReminderSnoozedUntilMs).toBeNull();
  });

  it('keep valid times and drop anything else', () => {
    const t = Date.UTC(2026, 11, 9);
    const n = normalizeSettings({
      ...defaultSettings(),
      lastBackupExportMs: t,
      backupReminderSnoozedUntilMs: t + 1,
    });
    expect(n.lastBackupExportMs).toBe(t);
    expect(n.backupReminderSnoozedUntilMs).toBe(t + 1);
    const bad = normalizeSettings({
      ...defaultSettings(),
      lastBackupExportMs: 'ayer' as unknown as number,
      backupReminderSnoozedUntilMs: NaN,
    });
    expect(bad.lastBackupExportMs).toBeNull();
    expect(bad.backupReminderSnoozedUntilMs).toBeNull();
  });

  it('have virtual gears on by default, also for older settings, and keep a choice', () => {
    expect(defaultSettings().virtualGears).toBe(true);
    expect(normalizeSettings({}).virtualGears).toBe(true);
    expect(normalizeSettings({ virtualGears: false }).virtualGears).toBe(false);
    expect(normalizeSettings({ virtualGears: 'no' as unknown as boolean }).virtualGears).toBe(true);
  });

  it('have automatic 3D quality on by default, also for older settings, and keep a choice', () => {
    expect(defaultSettings().autoQuality).toBe(true);
    expect(normalizeSettings({}).autoQuality).toBe(true);
    expect(normalizeSettings({ autoQuality: false }).autoQuality).toBe(false);
    expect(normalizeSettings({ autoQuality: 1 as unknown as boolean }).autoQuality).toBe(true);
  });

  it('have the fps counter off by default, also for older settings, and keep a choice', () => {
    expect(defaultSettings().showFps).toBe(false);
    expect(defaultSettings().cameraDistance).toBe('near');
    expect(defaultSettings().fpsLimit).toBe('auto');
    expect(normalizeSettings({ fpsLimit: '30' }).fpsLimit).toBe('30');
    expect(normalizeSettings({ fpsLimit: '45' as never }).fpsLimit).toBe('auto');
    expect(normalizeSettings({ graphicsQuality: 'verylow' }).graphicsQuality).toBe('verylow');
    expect(normalizeSettings({}).cameraDistance).toBe('near');
    expect(normalizeSettings({ cameraDistance: 'far' }).cameraDistance).toBe('far');
    expect(normalizeSettings({ cameraDistance: 'lejos' as never }).cameraDistance).toBe('near');
    expect(normalizeSettings({}).showFps).toBe(false);
    expect(normalizeSettings({ showFps: true }).showFps).toBe(true);
    expect(normalizeSettings({ showFps: 'yes' as unknown as boolean }).showFps).toBe(false);
  });

  it('show the first-time guide only on a new install (T25)', () => {
    expect(defaultSettings().onboardingDone).toBe(false);
    expect(normalizeSettings(undefined).onboardingDone).toBe(false);
    // Settings saved before the guide existed: someone already using the app.
    expect(normalizeSettings({}).onboardingDone).toBe(true);
    expect(normalizeSettings({ onboardingDone: false }).onboardingDone).toBe(false);
  });
});
