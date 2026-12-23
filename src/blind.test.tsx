import { beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import App from './App';
import { useGameStore } from './app/store/gameStore';
import {
  RECORDS_KEY,
  addRecord,
  formatTime,
  loadRecords,
  sanitizeRecords,
} from './entities/game/records';

beforeEach(() => {
  cleanup();
  localStorage.clear();
  useGameStore.getState().toMenu();
  useGameStore.setState({ records: [], bestBlindId: null, blindElapsed: 0 });
});

describe('blind run records', () => {
  it('formats time as m:ss.t', () => {
    expect(formatTime(0)).toBe('0:00.0');
    expect(formatTime(12500)).toBe('0:12.5');
    expect(formatTime(65000)).toBe('1:05.0');
  });

  it('keeps only the fastest records', () => {
    let list = addRecord([], { levelName: 'a', levelId: 1, ms: 5000, moves: 4, at: 1 });
    list = addRecord(list, { levelName: 'b', levelId: 1, ms: 3000, moves: 3, at: 2 });
    expect(list[0].ms).toBe(3000);
    expect(sanitizeRecords([{ levelName: 1 }, { levelName: 'x', levelId: 1, ms: 1000, moves: 1, at: 3 }])).toHaveLength(1);
  });

  it('persists records to storage', () => {
    useGameStore.getState().startBlind();
    useGameStore.setState({ blindElapsed: 2500, player: { x: 5, y: 2 } });
    useGameStore.getState().move('up');
    expect(useGameStore.getState().records).toHaveLength(1);
    expect(useGameStore.getState().records[0].ms).toBe(2500);
    expect(loadRecords()).toHaveLength(1);
    expect(JSON.parse(localStorage.getItem(RECORDS_KEY) ?? '[]')).toHaveLength(1);
  });

  it('hides walls and exit in blind mode and shows timer', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /Слепой забег/ }));
    expect(useGameStore.getState().screen).toBe('blind');
    expect(screen.getByTestId('cell-5-5').textContent).toBe('');
    expect(screen.getAllByText(/Слепой забег/).length).toBeGreaterThan(0);
    expect((screen.getByRole('button', { name: 'Эхо' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('finishes blind run with record and shows it in menu', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /Слепой забег/ }));
    useGameStore.setState({ blindElapsed: 4200, player: { x: 5, y: 2 } });
    fireEvent.click(screen.getByRole('button', { name: 'Вверх' }));
    expect(useGameStore.getState().status).toBe('won');
    expect(screen.getByTestId('blind-result').textContent).toMatch(/0:04\.2/);
    expect(screen.getByTestId('blind-result').textContent).toMatch(/рекорд/);
    fireEvent.click(screen.getByRole('button', { name: 'В меню' }));
    expect(screen.getByRole('region', { name: 'Таблица личных рекордов' })).toBeTruthy();
    expect(screen.getByText('0:04.2')).toBeTruthy();
  });
});
