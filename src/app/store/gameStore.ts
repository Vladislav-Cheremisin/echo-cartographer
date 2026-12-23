import { create } from 'zustand';
import {
  LEVELS,
  createGame,
  createGameForLevel,
  levelForIndex,
  echo as doEcho,
  move as doMove,
  type Direction,
  type EchoState,
} from '../../entities/game/logic';
import {
  completeLevel,
  loadProgress,
  saveProgress,
  type Progress,
} from '../../entities/game/progress';
import {
  addRecord,
  loadRecords,
  saveRecords,
  type RunRecord,
} from '../../entities/game/records';
import { feedback } from '../../features/feedback';

export type Screen = 'menu' | 'game' | 'blind';

export const BLIND_LEVEL_INDEX = 1;

type Store = EchoState & {
  screen: Screen;
  levelIndex: number;
  progress: Progress;
  blindElapsed: number;
  blindRunning: boolean;
  records: RunRecord[];
  bestBlindId: number | null;
  startBlind: () => void;
  advanceBlind: (elapsed: number) => void;
  startGame: (levelIndex?: number) => void;
  restart: () => void;
  toMenu: () => void;
  nextLevel: () => void;
  newGeneratedLevel: () => void;
  move: (dir: Direction) => void;
  echo: () => void;
  expireEcho: () => void;
  resetProgress: () => void;
};

const initialProgress = loadProgress(LEVELS.length);
const initial = createGame(initialProgress.lastLevel);
const initialRecords = loadRecords();

function persist(progress: Progress) {
  saveProgress(progress);
}

export const useGameStore = create<Store>((set, get) => ({
  ...initial,
  screen: 'menu',
  levelIndex: initialProgress.lastLevel,
  progress: initialProgress,
  blindElapsed: 0,
  blindRunning: false,
  records: initialRecords,
  bestBlindId: null,
  startBlind: () => {
    set({
      ...createGame(BLIND_LEVEL_INDEX),
      levelIndex: BLIND_LEVEL_INDEX,
      screen: 'blind',
      blindElapsed: 0,
      blindRunning: true,
      bestBlindId: null,
    });
  },
  startGame: (levelIndex) => {
    const next = Math.max(
      0,
      levelIndex ?? Math.min(get().progress.lastLevel, LEVELS.length - 1),
    );
    set({ ...createGame(next), levelIndex: next, screen: 'game' });
  },
  restart: () => {
    const { levelIndex, screen } = get();
    if (screen === 'blind') {
      set({ ...createGame(BLIND_LEVEL_INDEX), levelIndex: BLIND_LEVEL_INDEX, blindElapsed: 0, blindRunning: true, bestBlindId: null });
      return;
    }
    const game =
      levelIndex < LEVELS.length
        ? createGame(levelIndex)
        : createGameForLevel(levelForIndex(levelIndex));
    set({ ...game, screen: 'game' });
  },
  toMenu: () => set({ screen: 'menu' }),

  nextLevel: () => {
    const { levelIndex } = get();
    get().startGame(levelIndex + 1);
  },
  newGeneratedLevel: () => {
    const { levelIndex } = get();
    const next = Math.max(levelIndex + 1, LEVELS.length);
    set({ ...createGameForLevel(levelForIndex(next)), levelIndex: next, screen: 'game' });
  },
  move: (dir) => {
    const prev = get();
    const next = doMove(prev, dir);
    if (prev.status === 'playing') {
      if (next.status === 'won') feedback('win');
      else if (next.status === 'lost') feedback('lose');
      else if (next.player.x === prev.player.x && next.player.y === prev.player.y) feedback('bump');
      else feedback('step');
    }
    if (prev.screen === 'blind' && prev.status === 'playing' && next.status === 'won') {
      const record: RunRecord = {
        levelName: next.level.name,
        levelId: next.level.id,
        ms: Math.max(1, prev.blindElapsed),
        moves: next.moves,
        at: Date.now(),
      };
      const records = addRecord(prev.records, record);
      saveRecords(records);
      const improved = prev.records.length === 0 || record.ms < prev.records[0].ms;
      set({
        ...next,
        blindRunning: false,
        records,
        bestBlindId: improved ? record.at : null,
      });
      return;
    }
    if (prev.status === 'playing' && next.status === 'won') {
      const prevProgress = prev.progress;
      const progress = completeLevel(
        prevProgress,
        prev.level.id,
        LEVELS.length,
        next.stars,
      );
      const hasNext = prev.levelIndex < LEVELS.length - 1;
      const lastLevel = Math.min(prev.levelIndex + 1, LEVELS.length - 1);
      const merged: Progress = {
        completed: progress.completed,
        lastLevel: hasNext ? lastLevel : prev.progress.lastLevel,
        ...(progress.stars ? { stars: progress.stars } : {}),
      };
      persist(merged);
      set({ ...next, progress: merged });
      return;
    }
    set(next);
  },
  advanceBlind: (elapsed) =>
    set((state) =>
      state.screen === 'blind' && state.blindRunning
        ? { blindElapsed: Math.max(state.blindElapsed, elapsed) }
        : state,
    ),
  echo: () => {
    const prev = get();
    const next = doEcho(prev);
    if (next.echoes > prev.echoes) {
      feedback(next.message === 'Эхо поглощено мягкой стеной.' ? 'absorb' : 'echo');
    }
    set(next);
  },
  expireEcho: () =>
    set((state) =>
      state.status === 'playing' ? { ...state, message: 'Импульс стих. Карта запомнена.' } : state,
    ),
  resetProgress: () => {
    const progress: Progress = { completed: [], lastLevel: 0 };
    persist(progress);
    set({ progress });
  },
}));
