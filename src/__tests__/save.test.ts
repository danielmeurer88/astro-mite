import { describe, it, expect, beforeEach } from 'vitest';
import { SaveManager, STORAGE_KEY, type StorageLike } from '../core/SaveManager';

/** In-memory stand-in for localStorage. */
class MemoryStorage implements StorageLike {
  private readonly map = new Map<string, string>();

  getItem(key: string): string | null {
    return this.map.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.map.set(key, value);
  }
}

describe('SaveManager', () => {
  let storage: MemoryStorage;

  beforeEach(() => {
    storage = new MemoryStorage();
  });

  it('seeds defaults when storage is empty', () => {
    const save = new SaveManager(storage);
    expect(save.getData().unlockedLevels).toEqual([1]);
    expect(save.getOptions()).toEqual({ sound: true, difficulty: 'normal' });
    expect(save.getBestTime(1)).toBeUndefined();
  });

  it('round-trips progress and options through storage', () => {
    const first = new SaveManager(storage);
    first.unlockLevel(2);
    first.recordBestTime(1, 42.3);
    first.setOption('sound', false);
    first.setOption('difficulty', 'hard');

    // A fresh manager reads what was persisted.
    const second = new SaveManager(storage);
    expect(second.isUnlocked(2)).toBe(true);
    expect(second.getBestTime(1)).toBe(42.3);
    expect(second.getOptions().sound).toBe(false);
    expect(second.getOptions().difficulty).toBe('hard');
  });

  it('unlockLevel is idempotent and keeps the list sorted', () => {
    const save = new SaveManager(storage);
    save.unlockLevel(2);
    save.unlockLevel(2);
    save.unlockLevel(3);
    expect(save.getData().unlockedLevels).toEqual([1, 2, 3]);
  });

  it('recordBestTime keeps the minimum time', () => {
    const save = new SaveManager(storage);
    expect(save.recordBestTime(1, 50)).toBe(true);
    expect(save.recordBestTime(1, 60)).toBe(false);
    expect(save.recordBestTime(1, 40)).toBe(true);
    expect(save.getBestTime(1)).toBe(40);
  });

  it('recovers gracefully from corrupt JSON', () => {
    storage.setItem(STORAGE_KEY, '{ not json');
    const save = new SaveManager(storage);
    expect(save.isUnlocked(1)).toBe(true);
    expect(save.getOptions().difficulty).toBe('normal');
  });

  it('works without any storage backend', () => {
    const save = new SaveManager(null);
    expect(save.isUnlocked(1)).toBe(true);
    save.unlockLevel(2);
    expect(save.isUnlocked(2)).toBe(true);
    save.recordBestTime(1, 12.5);
    expect(save.getBestTime(1)).toBe(12.5);
  });
});
