import { create } from 'zustand';
import {
  LEVELS,
  createGame,
  createGameForLevel,
  levelForIndex,
  ECHO_MESSAGE,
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

export type Screen = 'menu' | 'game';

type Store = EchoState & {
  screen: Screen;
  levelIndex: number;
  progress: Progress;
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

function persist(progress: Progress) {
  saveProgress(progress);
}

export const useGameStore = create<Store>((set, get) => ({
  ...initial,
  screen: 'menu',
  levelIndex: initialProgress.lastLevel,
  progress: initialProgress,
  startGame: (levelIndex) => {
    const next = Math.max(
      0,
      levelIndex ?? Math.min(get().progress.lastLevel, LEVELS.length - 1),
    );
    set({ ...createGame(next), levelIndex: next, screen: 'game' });
  },
  restart: () => {
    const { levelIndex } = get();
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
  echo: () => set((state) => doEcho(state)),
  expireEcho: () =>
    set((state) =>
      state.status === 'playing' && state.message === ECHO_MESSAGE
        ? { ...state, message: 'Импульс стих. Куда идти дальше?' }
        : state,
    ),
  resetProgress: () => {
    const progress: Progress = { completed: [], lastLevel: 0 };
    persist(progress);
    set({ progress });
  },
}));
