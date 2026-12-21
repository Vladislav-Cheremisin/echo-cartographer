export type Direction = 'up' | 'down' | 'left' | 'right';

export type LevelDef = {
  id: number;
  name: string;
  width: number;
  height: number;
  walls: string[];
  start: [number, number];
  exit: [number, number];
  echoLimit?: number;
};

export type GameStatus = 'playing' | 'won' | 'lost';

export const MAX_STARS = 3;

export type EchoState = {
  level: LevelDef;
  player: { x: number; y: number };
  status: GameStatus;
  moves: number;
  echoes: number;
  energy: number;
  message: string;
  stars: number;
};

export const START_ENERGY = 3;

export const DEFAULT_ECHO_LIMIT = 3;

export function echoLimit(level: LevelDef): number {
  if (level.echoLimit && level.echoLimit > 0) return level.echoLimit;
  return level.width >= 9 ? 4 : DEFAULT_ECHO_LIMIT;
}

export function isEchoBlocked(state: EchoState): boolean {
  return state.echoes >= echoLimit(state.level);
}

export function starsFor(state: EchoState): number {
  const limit = echoLimit(state.level);
  const ratio = state.echoes / limit;
  if (ratio <= 0.5) return 3;
  if (ratio <= 0.85) return 2;
  return 1;
}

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

export const ABSORBING_WALL = '~';

export function isWall(level: LevelDef, x: number, y: number): boolean {
  const cell = cellAt(level, x, y);
  return cell === '#' || cell === ABSORBING_WALL;
}

export function isAbsorbingWall(level: LevelDef, x: number, y: number): boolean {
  return cellAt(level, x, y) === ABSORBING_WALL;
}

export type EchoReach = {
  absorbing: Set<string>;
  reflective: Set<string>;
};

export function echoReach(level: LevelDef, from: { x: number; y: number }): EchoReach {
  const absorbing = new Set<string>();
  const reflective = new Set<string>();
  const dirs: [number, number][] = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];
  for (const [dx, dy] of dirs) {
    for (let i = 1; i <= level.width + level.height; i += 1) {
      const x = from.x + dx * i;
      const y = from.y + dy * i;
      const cell = cellAt(level, x, y);
      if (cell !== ABSORBING_WALL && cell !== '#') continue;
      const key = `${x},${y}`;
      if (cell === ABSORBING_WALL) {
        absorbing.add(key);
        break;
      }
      reflective.add(key);
    }
  }
  return { absorbing, reflective };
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
    stars: 0,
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
  const stars = won ? starsFor(state) : state.stars;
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
    stars,
    message,
  };
}

export const ECHO_MESSAGE = 'Эхо отразилось от ближайших стен.';
export const ECHO_ABSORBED_MESSAGE = 'Эхо поглощено мягкой стеной.';
export const ECHO_LIMIT_MESSAGE = 'Импульсы кончились. Дальше только по памяти.';

export function echo(state: EchoState): EchoState {
  if (state.status !== 'playing' || state.energy <= 0) return state;
  if (isEchoBlocked(state)) return { ...state, message: ECHO_LIMIT_MESSAGE };
  const reach = echoReach(state.level, state.player);
  const ring = new Set<string>();
  for (const [dx, dy] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]) {
    const x = state.player.x + dx;
    const y = state.player.y + dy;
    if (isAbsorbingWall(state.level, x, y)) ring.add(`${x},${y}`);
  }
  const hasReflective = reach.reflective.size > ring.size;
  const message =
    ring.size > 0 && !hasReflective ? ECHO_ABSORBED_MESSAGE : ECHO_MESSAGE;
  return {
    ...state,
    echoes: state.echoes + 1,
    energy: state.energy - 1,
    message,
  };
}

export function getLevel(levelId: number): LevelDef {
  return LEVELS.find((level) => level.id === levelId) ?? LEVELS[0];
}
