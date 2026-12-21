import { beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import App from './App';
import { useGameStore } from './app/store/gameStore';
import {
  DIRECTIONS,
  LEVELS,
  createGame,
  echo,
  echoLimit,
  energyFor,
  isWall,
  move,
  shortestPathLength,
  type Direction,
  type EchoState,
  type LevelDef,
} from './entities/game/logic';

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

describe('owner feedback regressions', () => {
  beforeEach(() => {
    localStorage.clear();
    useGameStore.getState().resetProgress();
    useGameStore.getState().toMenu();
  });

  it('walks level 1 step by step from the store start to win', () => {
    useGameStore.getState().startGame(0);
    const start = useGameStore.getState();
    expect(start.level.id).toBe(1);
    expect(start.status).toBe('playing');
    expect(start.energy).toBe(energyFor(LEVELS[0]));
    const path = bfsPath(start.level);
    expect(path.length).toBe(shortestPathLength(start.level, start.player));
    path.forEach((dir, i) => {
      useGameStore.getState().move(dir);
      const now = useGameStore.getState();
      if (i < path.length - 1) {
        expect(now.status).toBe('playing');
      }
    });
    const end = useGameStore.getState();
    expect(end.status).toBe('won');
    expect(end.moves).toBe(path.length);
  });

  it('spends energy only on moves, not on echo', () => {
    const start = createGame(0);
    const afterEcho = echo(start);
    expect(afterEcho.energy).toBe(start.energy);
    expect(afterEcho.moves).toBe(0);
    const afterMove = move(afterEcho, 'right');
    expect(afterMove.energy).toBe(start.energy - 1);
    expect(afterMove.moves).toBe(1);
  });

  it('echoes do not make any level unwinnable', () => {
    LEVELS.forEach((level, index) => {
      let state = createGame(index);
      const limit = echoLimit(level);
      expect(limit).toBeGreaterThanOrEqual(5);
      for (let i = 0; i < limit; i += 1) state = echo(state);
      expect(state.energy).toBeGreaterThanOrEqual(
        shortestPathLength(level, { x: level.start[0], y: level.start[1] }),
      );
      const won = play(state, bfsPath(level));
      expect(won.status).toBe('won');
    });
  });

  it('every level has energy at least the shortest path', () => {
    for (const level of LEVELS) {
      const path = shortestPathLength(level, {
        x: level.start[0],
        y: level.start[1],
      });
      expect(energyFor(level)).toBeGreaterThanOrEqual(path);
      const started = createGame(LEVELS.indexOf(level));
      expect(started.energy).toBeGreaterThanOrEqual(path);
    }
  });

  it('echo reveals all walls, absorbing walls and the exit, and memory survives a move', () => {
    useGameStore.getState().startGame(0);
    const { level } = useGameStore.getState();
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Эхо' }));
    const energyAfterEcho = useGameStore.getState().energy;

    const assertFullyRevealed = () => {
      for (let y = 0; y < level.height; y += 1) {
        for (let x = 0; x < level.width; x += 1) {
          const cell = screen.getByTestId(`cell-${x}-${y}`);
          if (isWall(level, x, y)) {
            expect(cell.className).toContain('cell--known');
            expect(cell.className).not.toContain('cell--fog');
          }
        }
      }
      const exitCell = screen.getByTestId(`cell-${level.exit[0]}-${level.exit[1]}`);
      expect(exitCell.textContent).toBe('⇥');
      expect(exitCell.className).toContain('cell--exit-visible');
    };

    assertFullyRevealed();

    fireEvent.click(screen.getByRole('button', { name: 'Вправо' }));
    expect(useGameStore.getState().moves).toBe(1);
    expect(useGameStore.getState().energy).toBe(energyAfterEcho - 1);
    assertFullyRevealed();
    cleanup();
  });
});
