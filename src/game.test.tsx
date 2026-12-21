import { describe, expect, it } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import App from './App';
import { useGameStore } from './app/store/gameStore';
import {
  ECHO_MESSAGE,
  LEVELS,
  createGame,
  echo,
  echoReach,
  isAbsorbingWall,
  isWall,
  move,
  type LevelDef,
} from './entities/game/logic';

describe('logic', () => {
  it('blocks walls and counts moves', () => {
    const state = createGame(0);
    const blocked = move(state, 'up');
    expect(blocked.player).toEqual(state.player);
    const moved = move(state, 'right');
    expect(moved.player).toEqual({ x: 2, y: 1 });
    expect(moved.moves).toBe(1);
  });

  it('wins on reaching the exit', () => {
    const state = { ...createGame(0), player: { x: 4, y: 5 } };
    const result = move(state, 'right');
    expect(result.status).toBe('won');
  });

  it('loses when energy runs out', () => {
    const state = { ...createGame(0), energy: 1 };
    const result = move(state, 'right');
    expect(result.status).toBe('lost');
  });

  it('counts echoes without spending energy', () => {
    const before = createGame(0);
    const state = echo(before);
    expect(state.echoes).toBe(1);
    expect(state.energy).toBe(before.energy);
  });

  it('all levels are enclosed and exits reachable', () => {
    for (const level of LEVELS) {
      for (const row of level.walls) expect(row.length).toBe(level.width);
      expect(isWall(level, level.start[0], level.start[1])).toBe(false);
      expect(isWall(level, level.exit[0], level.exit[1])).toBe(false);
    }
  });

  const wallLevel: LevelDef = {
    id: 99,
    name: 'Тест стен',
    width: 7,
    height: 5,
    walls: [
      '#######',
      '#..~..#',
      '#.....#',
      '#.....#',
      '#######',
    ],
    start: [1, 1],
    exit: [5, 3],
  };

  it('treats absorbing walls as blocked', () => {
    expect(isWall(wallLevel, 3, 1)).toBe(true);
    expect(isAbsorbingWall(wallLevel, 3, 1)).toBe(true);
    expect(isAbsorbingWall(wallLevel, 0, 0)).toBe(false);
    const state = { ...createGame(0), level: wallLevel, player: { x: 2, y: 1 } };
    const blocked = move(state, 'right');
    expect(blocked.player).toEqual({ x: 2, y: 1 });
    expect(blocked.moves).toBe(0);
  });

  it('echo stops at absorbing walls and reveals nothing behind them', () => {
    const reach = echoReach(wallLevel, { x: 1, y: 1 });
    expect(reach.absorbing.has('3,1')).toBe(true);
    expect(reach.reflective.has('3,1')).toBe(false);
    expect(reach.reflective.has('5,1')).toBe(false);
    expect(reach.reflective.has('0,1')).toBe(true);
  });

  it('absorbing walls can leave echo silent when no reflective walls nearby', () => {
    const boxed: LevelDef = {
      id: 100,
      name: 'Поглотитель',
      width: 5,
      height: 5,
      walls: [
        '~~~~~',
        '~...~',
        '~...~',
        '~...~',
        '~~~~~',
      ],
      start: [1, 1],
      exit: [3, 3],
    };
    const state = echo({ ...createGame(0), level: boxed });
    expect(state.message).not.toBe(ECHO_MESSAGE);
    const normal = echo(createGame(0));
    expect(normal.message).toBe(ECHO_MESSAGE);
  });
});

describe('app', () => {
  it('shows menu, starts game, echoes and restarts', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /Уровень 1/ }));
    expect(screen.getByTestId('board')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Эхо' }));
    expect(screen.getByTestId('wave')).toBeTruthy();
    expect(useGameStore.getState().echoes).toBe(1);
    fireEvent.click(screen.getByRole('button', { name: 'Заново' }));
    expect(useGameStore.getState().echoes).toBe(0);
    fireEvent.click(screen.getByRole('button', { name: 'Вправо' }));
    expect(useGameStore.getState().player).toEqual({ x: 2, y: 1 });
  });

  it('shows win overlay with restart', () => {
    useGameStore.getState().startGame(0);
    useGameStore.setState({ player: { x: 4, y: 5 } });
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Вправо' }));
    expect(screen.getByRole('dialog').textContent).toMatch(/Выход найден/);
    fireEvent.click(screen.getByRole('button', { name: 'Рестарт' }));
    expect(useGameStore.getState().status).toBe('playing');
  });

  it('reveals the whole map including exit and absorbing walls on echo', () => {
    const boxed: LevelDef = {
      id: 101,
      name: 'Поглотитель',
      width: 5,
      height: 5,
      walls: [
        '~~~~~',
        '~...~',
        '~...~',
        '~...~',
        '~~~~~',
      ],
      start: [1, 1],
      exit: [3, 3],
    };
    useGameStore.getState().startGame(0);
    useGameStore.setState({ level: boxed, player: { x: 1, y: 1 } });
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Эхо' }));
    expect(screen.getByTestId('cell-3-3').textContent).toBe('⇥');
    expect(screen.getByTestId('cell-0-0').getAttribute('aria-label')).toBe(
      'поглощающая стена',
    );
    expect(screen.getByTestId('cell-0-0').textContent).toBe('≈');
  });

  it('shows loss overlay', () => {
    useGameStore.getState().startGame(0);
    useGameStore.setState({ status: 'lost' });
    render(<App />);
    expect(screen.getByRole('dialog').textContent).toMatch(/заблудился/);
  });
});
