import { describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import App from './App';
import { useGameStore } from './app/store/gameStore';
import {
  DIRECTIONS,
  LEVELS,
  createGame,
  createGameForLevel,
  echo,
  echoLimit,
  energyFor,
  isWall,
  isReachable,
  move,
  shortestPathLength,
  type Direction,
  type EchoState,
  type LevelDef,
} from './entities/game/logic';
import {
  generateLevel,
  generateMaze,
  generateSolvableMaze,
  isSolvable,
} from './entities/game/maze';

function bfsPath(level: LevelDef): Direction[] {
  const start = { x: level.start[0], y: level.start[1] };
  const goal = `${level.exit[0]},${level.exit[1]}`;
  const prev = new Map<string, { key: string; dir: Direction } | null>([
    [`${start.x},${start.y}`, null],
  ]);
  const queue = [start];
  let head = 0;
  while (head < queue.length) {
    const cur = queue[head];
    head += 1;
    const curKey = `${cur.x},${cur.y}`;
    if (curKey === goal) break;
    for (const [dir, [dx, dy]] of Object.entries(DIRECTIONS) as [
      Direction,
      [number, number],
    ][]) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      const key = `${nx},${ny}`;
      if (isWall(level, nx, ny) || prev.has(key)) continue;
      prev.set(key, { key: curKey, dir });
      queue.push({ x: nx, y: ny });
    }
  }
  const path: Direction[] = [];
  let key: string | undefined = goal;
  while (key) {
    const entry = prev.get(key);
    if (!entry) break;
    path.push(entry.dir);
    key = entry.key;
  }
  return path.reverse();
}

function play(state: EchoState, dirs: Direction[]): EchoState {
  return dirs.reduce((acc, dir) => move(acc, dir), state);
}

describe('energy budget and solvability', () => {
  it('every level has enough energy to reach the exit', () => {
    for (const level of LEVELS) {
      const path = shortestPathLength(level, {
        x: level.start[0],
        y: level.start[1],
      });
      expect(path).toBeGreaterThan(0);
      const state = createGame(LEVELS.indexOf(level));
      expect(state.energy).toBe(energyFor(level));
      expect(state.energy).toBeGreaterThan(path);
    }
  });

  it('emulates clearing every level without echo', () => {
    LEVELS.forEach((level, index) => {
      const dirs = bfsPath(level);
      expect(dirs.length).toBe(
        shortestPathLength(level, { x: level.start[0], y: level.start[1] }),
      );
      const won = play(createGame(index), dirs);
      expect(won.status).toBe('won');
      expect(won.stars).toBeGreaterThanOrEqual(1);
    });
  });

  it('emulates clearing every level with a max-echo run', () => {
    LEVELS.forEach((level, index) => {
      let state = createGame(index);
      const limit = echoLimit(level);
      for (let i = 0; i < limit; i += 1) {
        state = echo(state);
      }
      expect(state.echoes).toBe(limit);
      expect(state.status).toBe('playing');
      const path = shortestPathLength(level, {
        x: level.start[0],
        y: level.start[1],
      });
      expect(state.energy).toBeGreaterThanOrEqual(path);
      const won = play(state, bfsPath(level));
      expect(won.status).toBe('won');
    });
  });
});

describe('procedural maze generation', () => {
  it('generates deterministic mazes for the same seed', () => {
    const a = generateMaze({ width: 9, height: 9, seed: 42, absorbingChance: 0 });
    const b = generateMaze({ width: 9, height: 9, seed: 42, absorbingChance: 0 });
    expect(a.walls).toEqual(b.walls);
    const c = generateMaze({ width: 9, height: 9, seed: 43, absorbingChance: 0 });
    expect(c.walls).not.toEqual(a.walls);
  });

  it('every generated maze has a valid path and enough energy', () => {
    for (let i = 0; i < 20; i += 1) {
      const level = generateLevel(1001 + i, i);
      expect(isSolvable(level)).toBe(true);
      expect(isReachable(level)).toBe(true);
      for (const row of level.walls) expect(row.length).toBe(level.width);
      expect(isWall(level, level.start[0], level.start[1])).toBe(false);
      expect(isWall(level, level.exit[0], level.exit[1])).toBe(false);
      const path = shortestPathLength(level, {
        x: level.start[0],
        y: level.start[1],
      });
      expect(path).toBeGreaterThan(0);
      const game = createGameForLevel(level);
      expect(game.energy).toBe(energyFor(level));
      expect(game.energy).toBeGreaterThan(path);
      const won = play(game, bfsPath(level));
      expect(won.status).toBe('won');
    }
  });

  it('generateSolvableMaze rejects blocked layouts', () => {
    const blocked = generateMaze({
      width: 7,
      height: 7,
      seed: 7,
      absorbingChance: 0,
    });
    const sealed: LevelDef = {
      ...blocked,
      walls: blocked.walls.map((row) => row.replace(/\./g, '#')),
    };
    expect(isSolvable(sealed)).toBe(false);
    const safe = generateSolvableMaze({
      width: 7,
      height: 7,
      seed: 7,
      absorbingChance: 0.2,
    });
    expect(isSolvable(safe)).toBe(true);
  });
});

describe('generated level flow', () => {
  it('starts a solvable generated level from the menu', () => {
    localStorage.clear();
    useGameStore.getState().resetProgress();
    useGameStore.getState().toMenu();
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Сгенерировать лабиринт' }));
    const state = useGameStore.getState();
    expect(state.screen).toBe('game');
    expect(state.level.generated).toBe(true);
    expect(isSolvable(state.level)).toBe(true);
    expect(state.levelIndex).toBeGreaterThanOrEqual(LEVELS.length);
    fireEvent.click(screen.getByRole('button', { name: 'Заново' }));
    expect(useGameStore.getState().level.generated).toBe(true);
    cleanup();
  });
});
