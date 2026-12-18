import { create } from 'zustand';
import {
  LEVELS,
  createGame,
  echo as doEcho,
  move as doMove,
  type Direction,
  type EchoState,
} from '../../entities/game/logic';

export type Screen = 'menu' | 'game';

type Store = EchoState & {
  screen: Screen;
  levelIndex: number;
  startGame: (levelIndex?: number) => void;
  restart: () => void;
  toMenu: () => void;
  nextLevel: () => void;
  move: (dir: Direction) => void;
  echo: () => void;
  expireEcho: () => void;
};

const initial = createGame(0);

export const useGameStore = create<Store>((set, get) => ({
  ...initial,
  screen: 'menu',
  levelIndex: 0,
  startGame: (levelIndex = 0) => {
    set({ ...createGame(levelIndex), levelIndex, screen: 'game' });
  },
  restart: () => {
    const { levelIndex } = get();
    set({ ...createGame(levelIndex), screen: 'game' });
  },
  toMenu: () => set({ screen: 'menu' }),
  nextLevel: () => {
    const { levelIndex } = get();
    get().startGame(Math.min(levelIndex + 1, LEVELS.length - 1));
  },
  move: (dir) => set((state) => doMove(state, dir)),
  echo: () => set((state) => doEcho(state)),
  expireEcho: () =>
    set((state) =>
      state.status === 'playing' && state.message === 'Эхо отразилось от ближайших стен.'
        ? { ...state, message: 'Импульс стих. Куда идти дальше?' }
        : state,
    ),
}));
