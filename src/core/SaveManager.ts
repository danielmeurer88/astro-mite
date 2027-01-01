/**
 * Persistence via localStorage. Loads/saves unlocked levels, best times and
 * options under a single key. The storage backend is injectable so the logic
 * can be unit-tested without a browser (see src/__tests__/save.test.ts).
 */

export interface SaveOptions {
  sound: boolean;
  difficulty: 'easy' | 'normal' | 'hard';
}

export interface SaveData {
  unlockedLevels: number[];
  bestTimes: Record<string, number>;
  options: SaveOptions;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export const STORAGE_KEY = 'astroMite';

function defaultData(): SaveData {
  return {
    unlockedLevels: [0], // Introduction is always available first.
    bestTimes: {},
    options: { sound: true, difficulty: 'normal' },
  };
}

function browserStorage(): StorageLike | null {
  try {
    const storage = globalThis.localStorage;
    if (!storage) {
      return null;
    }
    return {
      getItem: (key) => storage.getItem(key),
      setItem: (key, value) => storage.setItem(key, value),
    };
  } catch {
    // localStorage can throw in sandboxed/private contexts.
    return null;
  }
}

export class SaveManager {
  private readonly storage: StorageLike | null;
  private data: SaveData;

  constructor(storage: StorageLike | null = browserStorage()) {
    this.storage = storage;
    this.data = this.load();
  }

  /** Load from storage, seeding defaults when absent or corrupt. */
  load(): SaveData {
    const fallback = defaultData();
    if (!this.storage) {
      this.data = fallback;
      return this.data;
    }
    try {
      const raw = this.storage.getItem(STORAGE_KEY);
      if (!raw) {
        this.data = fallback;
        return this.data;
      }
      const parsed = JSON.parse(raw) as Partial<SaveData>;
      const unlocked =
        Array.isArray(parsed.unlockedLevels) && parsed.unlockedLevels.length > 0
          ? [...new Set(parsed.unlockedLevels)]
          : fallback.unlockedLevels;
      // The Introduction level is always unlocked, even for older saves.
      if (!unlocked.includes(0)) {
        unlocked.push(0);
        unlocked.sort((a, b) => a - b);
      }
      this.data = {
        unlockedLevels: unlocked,
        bestTimes:
          parsed.bestTimes && typeof parsed.bestTimes === 'object' ? { ...parsed.bestTimes } : {},
        options: { ...fallback.options, ...(parsed.options ?? {}) },
      };
      return this.data;
    } catch {
      this.data = fallback;
      return this.data;
    }
  }

  /** Persist the current state immediately. */
  save(): void {
    if (!this.storage) {
      return;
    }
    try {
      this.storage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch {
      // Storage full/unavailable — ignore, the game keeps running in-memory.
    }
  }

  getData(): SaveData {
    return this.data;
  }

  isUnlocked(level: number): boolean {
    return this.data.unlockedLevels.includes(level);
  }

  /** Unlock level n (idempotent) and persist. */
  unlockLevel(level: number): void {
    if (!this.isUnlocked(level)) {
      this.data.unlockedLevels.push(level);
      this.data.unlockedLevels.sort((a, b) => a - b);
      this.save();
    }
  }

  /**
   * Record a completion time for a level. Returns true when it is a new best.
   */
  recordBestTime(level: number, seconds: number): boolean {
    const key = String(level);
    const previous = this.data.bestTimes[key];
    if (previous === undefined || seconds < previous) {
      this.data.bestTimes[key] = seconds;
      this.save();
      return true;
    }
    return false;
  }

  getBestTime(level: number): number | undefined {
    return this.data.bestTimes[String(level)];
  }

  getOptions(): SaveOptions {
    return this.data.options;
  }

  setOption<K extends keyof SaveOptions>(key: K, value: SaveOptions[K]): void {
    this.data.options[key] = value;
    this.save();
  }
}
