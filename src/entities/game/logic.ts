export type Direction = 'up' | 'down' | 'left' | 'right';

export type LevelDef = {
  id: number;
  name: string;
  width: number;
  height: number;
  walls: string[];
  start: [number, number];
  exit: [number, number];
};

export type GameStatus = 'playing' | 'won' | 'lost';

export type EchoState = {
  level: LevelDef;
  player: { x: number; y: number };
  status: GameStatus;
  moves: number;
  echoes: number;
  energy: number;
  message: string;
};

export const START_ENERGY = 3;

export const LEVELS: LevelDef[] = [
  {
    id: 1,
    name: 'Первый отклик',
    width: 7,
    height: 7,
    walls: [
      '#######',
      '#.....#',
      '#.###.#',
      '#.#...#',
      '#...#.#',
      '#.....#',
      '#######',
    ],
    start: [1, 1],
    exit: [5, 5],
  },
  {
    id: 2,
    name: 'Слепые коридоры',
    width: 7,
    height: 7,
    walls: [
      '#######',
      '#.....#',
      '#.###.#',
      '#..#..#',
      '#.....#',
      '#.###.#',
      '#######',
    ],
    start: [1, 5],
    exit: [5, 1],
  },
  {
    id: 3,
    name: 'Эхо-спираль',
    width: 9,
    height: 9,
    walls: [
      '#########',
      '#.......#',
      '#.#####.#',
      '#.#...#.#',
      '#.#.#.#.#',
      '#.#.#...#',
      '#.#.#.#.#',
      '#.......#',
      '#########',
    ],
    start: [1, 1],
    exit: [7, 7],
  },
  {
    id: 4,
    name: 'Ловушка тишины',
    width: 9,
    height: 9,
    walls: [
      '#########',
      '#...#...#',
      '#.#.#.#.#',
      '#.#...#.#',
      '#.###.#.#',
      '#...#...#',
      '#.#.###.#',
      '#...#...#',
      '#########',
    ],
    start: [1, 1],
    exit: [7, 7],
  },
  {
    id: 5,
    name: 'Затерянный проход',
    width: 9,
    height: 9,
    walls: [
      '#########',
      '#.#.....#',
      '#.#.###.#',
      '#...#...#',
      '###.#.#.#',
      '#...#.#.#',
      '#.###.#.#',
      '#.....#.#',
      '#########',
    ],
    start: [1, 1],
    exit: [7, 1],
  },
];

export function cellAt(level: LevelDef, x: number, y: number): string {
  if (y < 0 || y >= level.height || x < 0 || x >= level.width) return '#';
  return level.walls[y][x];
}

export function isWall(level: LevelDef, x: number, y: number): boolean {
  return cellAt(level, x, y) === '#';
}

export function isExit(level: LevelDef, x: number, y: number): boolean {
  return level.exit[0] === x && level.exit[1] === y;
}

export function step(
  from: { x: number; y: number },
  dir: Direction,
): { x: number; y: number } {
  const delta: Record<Direction, [number, number]> = {
    up: [0, -1],
    down: [0, 1],
    left: [-1, 0],
    right: [1, 0],
  };
  const [dx, dy] = delta[dir];
  return { x: from.x + dx, y: from.y + dy };
}

export function createGame(levelIndex: number): EchoState {
  const level = LEVELS[Math.max(0, Math.min(levelIndex, LEVELS.length - 1))];
  return {
    level,
    player: { x: level.start[0], y: level.start[1] },
    status: 'playing',
    moves: 0,
    echoes: 0,
    energy: START_ENERGY,
    message: 'Включи эхо, чтобы увидеть стены рядом.',
  };
}

export function move(state: EchoState, dir: Direction): EchoState {
  if (state.status !== 'playing') return state;
  const next = step(state.player, dir);
  if (isWall(state.level, next.x, next.y)) {
    return { ...state, message: 'Стена. Попробуй другое направление.' };
  }
  const energy = state.energy - 1;
  const won = isExit(state.level, next.x, next.y);
  const status: GameStatus = won ? 'won' : energy <= 0 ? 'lost' : 'playing';
  const message = won
    ? 'Выход найден!'
    : status === 'lost'
      ? 'Силы кончились во тьме...'
      : 'Эхо стихло.';
  return {
    ...state,
    player: next,
    moves: state.moves + 1,
    energy: Math.max(0, energy),
    status,
    message,
  };
}

export function echo(state: EchoState): EchoState {
  if (state.status !== 'playing' || state.energy <= 0) return state;
  return {
    ...state,
    echoes: state.echoes + 1,
    energy: state.energy - 1,
    message: 'Эхо отразилось от ближайших стен.',
  };
}

export function getLevel(levelId: number): LevelDef {
  return LEVELS.find((level) => level.id === levelId) ?? LEVELS[0];
}
