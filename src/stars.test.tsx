import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import App from './App';
import { useGameStore } from './app/store/gameStore';
import {
  ECHO_LIMIT_MESSAGE,
  LEVELS,
  MAX_STARS,
  createGame,
  echo,
  echoLimit,
  isEchoBlocked,
  move,
  starsFor,
} from './entities/game/logic';
import {
  STORAGE_KEY,
  completeLevel,
  emptyProgress,
  sanitizeProgress,
} from './entities/game/progress';

describe('echo limit and stars', () => {
  it('caps echoes per level', () => {
    const level = { ...createGame(0).level, echoLimit: 2 };
    let state: ReturnType<typeof createGame> = { ...createGame(0), level, energy: 10 };
    state = echo(echo(state));
    expect(state.echoes).toBe(2);
    expect(state.energy).toBe(10);
    expect(isEchoBlocked(state)).toBe(true);
    const blocked = echo(state);
    expect(blocked.echoes).toBe(2);
    expect(blocked.energy).toBe(10);
    expect(blocked.message).toBe(ECHO_LIMIT_MESSAGE);
  });

  it('awards more stars for fewer echoes', () => {
    const base = createGame(0);
    expect(starsFor({ ...base, echoes: 0 })).toBe(3);
    expect(starsFor({ ...base, echoes: 1 })).toBe(3);
    expect(starsFor({ ...base, echoes: echoLimit(base.level) - 1 })).toBe(2);
    expect(starsFor({ ...base, echoes: echoLimit(base.level) })).toBe(1);
  });

  it('records stars on win and keeps the best result', () => {
    const state = { ...createGame(0), player: { x: 4, y: 5 }, echoes: 1 };
    const won = move(state, 'right');
    expect(won.status).toBe('won');
    expect(won.stars).toBe(MAX_STARS);
    const once = completeLevel(emptyProgress, 1, LEVELS.length, 3);
    expect(once.stars).toEqual({ 1: 3 });
    const worse = completeLevel(once, 1, LEVELS.length, 1);
    expect(worse.stars).toEqual({ 1: 3 });
  });

  it('sanitizes stored stars', () => {
    expect(
      sanitizeProgress({ completed: [1], lastLevel: 1, stars: { 1: 9, 2: 2, x: 3, 3: 0 } }, 5).stars,
    ).toEqual({ 2: 2 });
  });

  it('hides loss of stars on win overlay and shows rating', () => {
    localStorage.clear();
    useGameStore.getState().resetProgress();
    useGameStore.getState().startGame(0);
    useGameStore.setState({ player: { x: 4, y: 5 }, echoes: 1 });
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Вправо' }));
    expect(screen.getByLabelText(`Рейтинг: ${MAX_STARS} из ${MAX_STARS}`)).toBeTruthy();
    expect(useGameStore.getState().progress.stars).toEqual({ [LEVELS[0].id]: MAX_STARS });
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');
    expect(stored.stars[LEVELS[0].id]).toBe(MAX_STARS);
  });

  it('disables echo button once the limit is reached', () => {
    useGameStore.getState().startGame(0);
    const limit = echoLimit(useGameStore.getState().level);
    render(<App />);
    for (let i = 0; i < limit; i += 1) {
      fireEvent.click(screen.getByRole('button', { name: 'Эхо' }));
    }
    const button = screen.getByRole('button', { name: 'Эхо' }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(useGameStore.getState().echoes).toBe(limit);
  });

  it('shows earned stars on completed level tiles', () => {
    localStorage.clear();
    useGameStore.getState().resetProgress();
    useGameStore.getState().startGame(0);
    useGameStore.setState({ player: { x: 4, y: 5 }, echoes: 1 });
    useGameStore.getState().move('right');
    useGameStore.getState().toMenu();
    render(<App />);
    expect(screen.getByRole('button', { name: /Уровень 1/ }).textContent).toContain('★★★');
  });

  beforeEach(() => {
    localStorage.clear();
    useGameStore.getState().resetProgress();
    useGameStore.getState().toMenu();
  });
});
