export const RECORDS_KEY = 'echo-cartographer:records';

export const MAX_RECORDS = 5;

export type RunRecord = {
  levelName: string;
  levelId: number;
  ms: number;
  moves: number;
  at: number;
};

type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;

function defaultStorage(): StorageLike | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    return localStorage;
  } catch {
    return null;
  }
}

export function sanitizeRecords(raw: unknown): RunRecord[] {
  if (!Array.isArray(raw)) return [];
  const list: RunRecord[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const r = item as Record<string, unknown>;
    if (
      typeof r.levelName === 'string' &&
      typeof r.levelId === 'number' &&
      typeof r.ms === 'number' &&
      r.ms > 0 &&
      typeof r.moves === 'number' &&
      typeof r.at === 'number'
    ) {
      list.push({
        levelName: r.levelName,
        levelId: r.levelId,
        ms: Math.round(r.ms),
        moves: r.moves,
        at: r.at,
      });
    }
  }
  return list.sort((a, b) => a.ms - b.ms).slice(0, MAX_RECORDS);
}

export function loadRecords(storage: StorageLike | null = defaultStorage()): RunRecord[] {
  if (!storage) return [];
  try {
    const text = storage.getItem(RECORDS_KEY);
    if (!text) return [];
    return sanitizeRecords(JSON.parse(text));
  } catch {
    return [];
  }
}

export function saveRecords(
  records: RunRecord[],
  storage: StorageLike | null = defaultStorage(),
): void {
  if (!storage) return;
  try {
    storage.setItem(RECORDS_KEY, JSON.stringify(records));
  } catch {
    // storage may be unavailable; records stay in memory
  }
}

export function addRecord(records: RunRecord[], record: RunRecord): RunRecord[] {
  return sanitizeRecords([...records, record]);
}

export function formatTime(ms: number): string {
  const safe = Math.max(0, Math.round(ms));
  const totalSeconds = Math.floor(safe / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  const tenths = Math.floor((safe % 1000) / 100);
  return `${minutes}:${String(seconds).padStart(2, '0')}.${tenths}`;
}
