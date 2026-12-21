import { isReachable, type LevelDef } from './logic';

export type Rng = () => number;

export function createRng(seed: number): Rng {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

function shuffle<T>(items: T[], rng: Rng): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export type GenerateOptions = {
  width: number;
  height: number;
  seed?: number;
  id?: number;
  name?: string;
  absorbingChance?: number;
};

export function generateMaze(options: GenerateOptions): LevelDef {
  const width = options.width % 2 === 0 ? options.width + 1 : options.width;
  const height = options.height % 2 === 0 ? options.height + 1 : options.height;
  const rng = createRng(options.seed ?? Math.floor(Math.random() * 0xffffffff));
  const grid: string[][] = Array.from({ length: height }, () =>
    Array.from({ length: width }, () => '#'),
  );

  const startX = 1;
  const startY = 1;
  grid[startY][startX] = '.';
  const stack: [number, number][] = [[startX, startY]];
  const steps: [number, number][] = [
    [2, 0],
    [-2, 0],
    [0, 2],
    [0, -2],
  ];

  while (stack.length > 0) {
    const [x, y] = stack[stack.length - 1];
    const candidates = shuffle(steps, rng).filter(([dx, dy]) => {
      const nx = x + dx;
      const ny = y + dy;
      return (
        nx > 0 &&
        ny > 0 &&
        nx < width - 1 &&
        ny < height - 1 &&
        grid[ny][nx] === '#'
      );
    });
    if (candidates.length === 0) {
      stack.pop();
      continue;
    }
    const [dx, dy] = candidates[0];
    const nx = x + dx;
    const ny = y + dy;
    grid[y + dy / 2][x + dx / 2] = '.';
    grid[ny][nx] = '.';
    stack.push([nx, ny]);
  }

  const exitX = width - 2;
  const exitY = height - 2;
  grid[exitY][exitX] = '.';

  const absorbingChance = options.absorbingChance ?? 0.08;
  if (absorbingChance > 0) {
    for (let y = 1; y < height - 1; y += 1) {
      for (let x = 1; x < width - 1; x += 1) {
        if (grid[y][x] !== '#') continue;
        if ((x === startX && y === startY) || (x === exitX && y === exitY)) continue;
        const nearStart = Math.abs(x - startX) + Math.abs(y - startY) <= 1;
        const nearExit = Math.abs(x - exitX) + Math.abs(y - exitY) <= 1;
        if (nearStart || nearExit) continue;
        if (rng() < absorbingChance) grid[y][x] = '~';
      }
    }
  }

  return {
    id: options.id ?? 0,
    name: options.name ?? 'Сгенерированный лабиринт',
    width,
    height,
    walls: grid.map((row) => row.join('')),
    start: [startX, startY],
    exit: [exitX, exitY],
    generated: true,
  };
}

export function isSolvable(level: LevelDef): boolean {
  return (
    level.walls.length === level.height &&
    level.walls.every((row) => row.length === level.width) &&
    isReachable(level)
  );
}

export function generateSolvableMaze(
  options: GenerateOptions,
  maxAttempts = 8,
): LevelDef {
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const seed = (options.seed ?? Math.floor(Math.random() * 0xffffffff)) + attempt;
    const candidate = generateMaze({ ...options, seed });
    if (isSolvable(candidate)) return candidate;
  }
  const fallback = generateMaze({ ...options, absorbingChance: 0 });
  return fallback;
}

export const GENERATED_SIZE = 9;

export function generatedMazeName(index: number): string {
  return `Эхо-порождение ${index + 1}`;
}

export function generateLevel(id: number, index: number): LevelDef {
  const size = GENERATED_SIZE;
  return generateSolvableMaze({
    id,
    name: generatedMazeName(index),
    width: size,
    height: size,
    seed: id * 7919,
    absorbingChance: 0.08 + (index % 2) * 0.04,
  });
}
