import { describe, expect, it, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import App from './App';
import { useGameStore } from './app/store/gameStore';
import { LEVELS } from './entities/game/logic';
import {
  STORAGE_KEY,
  completeLevel,
  emptyProgress,
  loadProgress,
  saveProgress,
  sanitizeProgress,
} from './entities/game/progress';

function memoryStorage() {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, value);
    },
  };
}

describe('progress', () => {
  beforeEach(() => {
    localStorage.clear();
    useGameStore.getState().resetProgress();
    useGameStore.getState().toMenu();
  });

  it('marks levels complete without duplicates', () => {
    const once = completeLevel(emptyProgress, 2, 5);
    expect(once.completed).toEqual([2]);
    expect(once.lastLevel).toBe(2);
    const twice = completeLevel(once, 2, 5);
    expect(twice.completed).toEqual([2]);
  });

  it('saves and loads progress', () => {
    const storage = memoryStorage();
    saveProgress({ completed: [1, 3], lastLevel: 3 }, storage);
    expect(loadProgress(5, storage)).toEqual({ completed: [1, 3], lastLevel: 3 });
  });

  it('ignores corrupt or foreign storage data', () => {
    const corrupt = { ...memoryStorage(), getItem: () => '{oops' };
    expect(loadProgress(5, corrupt)).toEqual(emptyProgress);
    const storage = memoryStorage();
    storage.setItem(STORAGE_KEY, JSON.stringify({ version: 99, completed: [1], lastLevel: 1 }));
    expect(loadProgress(5, storage)).toEqual(emptyProgress);
    expect(sanitizeProgress({ completed: [0, 9, 'x', 2], lastLevel: 42 }, 5)).toEqual({
      completed: [2],
      lastLevel: 0,
    });
  });

  it('persists completion when winning a level', () => {
    useGameStore.getState().startGame(0);
    useGameStore.setState({ player: { x: 4, y: 5 } });
    useGameStore.getState().move('right');
    expect(useGameStore.getState().status).toBe('won');
    expect(useGameStore.getState().progress.completed).toContain(LEVELS[0].id);
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');
    expect(stored.completed).toContain(LEVELS[0].id);
    expect(stored.lastLevel).toBe(1);
  });

  it('shows level grid and unlocks next level after completion', () => {
    useGameStore.getState().startGame(0);
    useGameStore.setState({ player: { x: 4, y: 5 } });
    useGameStore.getState().move('right');
    useGameStore.getState().toMenu();
    render(<App />);
    const first = screen.getByRole('button', { name: /Уровень 1/ });
    expect(first.textContent).toContain('✓');
    const second = screen.getByRole('button', { name: /Уровень 2/ }) as HTMLButtonElement;
    expect(second.disabled).toBe(false);
    fireEvent.click(second);
    expect(useGameStore.getState().levelIndex).toBe(1);
  });

  it('shows continue button and unlocks levels from stored progress', () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ version: 1, completed: [1, 2], lastLevel: 2 }),
    );
    useGameStore.setState({ progress: loadProgress(LEVELS.length) });
    render(<App />);
    const third = screen.getByRole('button', { name: /Уровень 3/ }) as HTMLButtonElement;
    expect(third.disabled).toBe(false);
    const fourth = screen.getByRole('button', { name: /Уровень 4/ }) as HTMLButtonElement;
    expect(fourth.disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: /Продолжить/ }));
    expect(useGameStore.getState().levelIndex).toBe(2);
  });
});
