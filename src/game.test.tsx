import { describe, expect, it } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import App from './App';
import { useGameStore } from './app/store/gameStore';
import { LEVELS, createGame, move, echo, isWall } from './entities/game/logic';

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

  it('counts echoes and spends energy', () => {
    const state = echo(createGame(0));
    expect(state.echoes).toBe(1);
    expect(state.energy).toBe(2);
  });

  it('all levels are enclosed and exits reachable', () => {
    for (const level of LEVELS) {
      for (const row of level.walls) expect(row.length).toBe(level.width);
      expect(isWall(level, level.start[0], level.start[1])).toBe(false);
      expect(isWall(level, level.exit[0], level.exit[1])).toBe(false);
    }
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

  it('shows loss overlay', () => {
    useGameStore.getState().startGame(0);
    useGameStore.setState({ status: 'lost' });
    render(<App />);
    expect(screen.getByRole('dialog').textContent).toMatch(/заблудился/);
  });
});
