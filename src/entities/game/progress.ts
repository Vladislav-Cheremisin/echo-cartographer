import { MAX_STARS } from './logic';

export const STORAGE_KEY = 'echo-cartographer:progress';
export const STORAGE_VERSION = 1;

export type Progress = {
  completed: number[];
  lastLevel: number;
  stars?: Record<number, number>;
};

export const emptyProgress: Progress = { completed: [], lastLevel: 0 };

type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;

function defaultStorage(): StorageLike | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    return localStorage;
  } catch {
    return null;
  }
}

export function sanitizeProgress(raw: unknown, levelCount: number): Progress {
  if (!raw || typeof raw !== 'object') return emptyProgress;
  const data = raw as { completed?: unknown; lastLevel?: unknown; stars?: unknown };
  const completed = Array.isArray(data.completed)
    ? Array.from(
        new Set(
          data.completed.filter(
            (id): id is number =>
              typeof id === 'number' && Number.isInteger(id) && id >= 1 && id <= levelCount,
          ),
        ),
      ).sort((a, b) => a - b)
    : [];
  const lastLevel =
    typeof data.lastLevel === 'number' &&
    Number.isInteger(data.lastLevel) &&
    data.lastLevel >= 0 &&
    data.lastLevel < levelCount
      ? data.lastLevel
      : 0;
  const stars: Record<number, number> = {};
  if (data.stars && typeof data.stars === 'object') {
    for (const [key, value] of Object.entries(data.stars as Record<string, unknown>)) {
      const levelId = Number(key);
      if (
        Number.isInteger(levelId) &&
        levelId >= 1 &&
        levelId <= levelCount &&
        typeof value === 'number' &&
        Number.isInteger(value) &&
        value >= 1 &&
        value <= MAX_STARS
      ) {
        stars[levelId] = value;
      }
    }
  }
  return Object.keys(stars).length > 0 ? { completed, lastLevel, stars } : { completed, lastLevel };
}

export function loadProgress(
  levelCount: number,
  storage: StorageLike | null = defaultStorage(),
): Progress {
  if (!storage) return emptyProgress;
  try {
    const text = storage.getItem(STORAGE_KEY);
    if (!text) return emptyProgress;
    const parsed = JSON.parse(text) as {
      version?: unknown;
      completed?: unknown;
      lastLevel?: unknown;
      stars?: unknown;
    };
    if (!parsed || typeof parsed !== 'object' || parsed.version !== STORAGE_VERSION) {
      return emptyProgress;
    }
    return sanitizeProgress(parsed, levelCount);
  } catch {
    return emptyProgress;
  }
}

export function saveProgress(progress: Progress, storage: StorageLike | null = defaultStorage()): void {
  if (!storage) return;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify({ version: STORAGE_VERSION, ...progress }));
  } catch {
    // storage may be full or unavailable; progress simply stays in memory
  }
}

export function completeLevel(
  progress: Progress,
  levelId: number,
  levelCount: number,
  stars = 0,
): Progress {
  const completed = progress.completed.includes(levelId)
    ? progress.completed
    : [...progress.completed, levelId].sort((a, b) => a - b);
  const lastLevel = Math.min(Math.max(levelId, 0), Math.max(levelCount - 1, 0));
  const starMap = { ...(progress.stars ?? {}) };
  const best = Math.min(MAX_STARS, Math.max(0, Math.floor(stars)));
  if (best > (starMap[levelId] ?? 0)) starMap[levelId] = best;
  return Object.keys(starMap).length > 0
    ? { completed, lastLevel, stars: starMap }
    : { completed, lastLevel };
}
