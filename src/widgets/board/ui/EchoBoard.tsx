import { useEffect, useRef, useState } from 'react';
import type { Direction, EchoState, LevelDef } from '../../../entities/game/logic';
import { isAbsorbingWall, isExit, isWall } from '../../../entities/game/logic';

type Props = {
  state: EchoState;
  onMove: (dir: Direction) => void;
  onEcho: () => void;
  onEchoEnd?: () => void;
  echoBlocked?: boolean;
};

function allWalls(level: LevelDef): Set<string> {
  const keys = new Set<string>();
  for (let y = 0; y < level.height; y += 1) {
    for (let x = 0; x < level.width; x += 1) {
      if (isWall(level, x, y)) keys.add(`${x},${y}`);
    }
  }
  return keys;
}

export function EchoBoard({ state, onMove, onEcho, onEchoEnd, echoBlocked }: Props) {
  const { level, player, status } = state;
  const cols = level.walls[0].length;
  const rows = level.walls.length;
  const levelRef = useRef(level);
  const [pulse, setPulse] = useState(0);
  const [absorbed, setAbsorbed] = useState(false);
  const [knownWalls, setKnownWalls] = useState<Set<string>>(() => new Set());
  const [exitVisible, setExitVisible] = useState(false);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const onEchoEndRef = useRef(onEchoEnd);
  onEchoEndRef.current = onEchoEnd;

  useEffect(() => {
    if (levelRef.current !== level) {
      levelRef.current = level;
      setKnownWalls(state.echoes > 0 ? allWalls(level) : new Set());
      setExitVisible(state.echoes > 0);
      setPulse(0);
      setAbsorbed(false);
      return;
    }
    if (state.echoes > 0) {
      setKnownWalls(allWalls(level));
      setExitVisible(true);
      return;
    }
    setKnownWalls((prev) => {
      const keys = new Set(prev);
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const x = player.x + dx;
        const y = player.y + dy;
        if (isWall(level, x, y)) keys.add(`${x},${y}`);
      }
      if (keys.size === prev.size && [...keys].every((k) => prev.has(k))) return prev;
      return keys;
    });
  }, [level, player.x, player.y, state.echoes]);

  useEffect(() => {
    if (pulse === 0) return;
    const timer = window.setTimeout(() => {
      setPulse(0);
      onEchoEndRef.current?.();
    }, 700);
    return () => window.clearTimeout(timer);
  }, [pulse]);

  const fireEcho = () => {
    if (status !== 'playing' || echoBlocked) return;
    setAbsorbed(state.message === 'Эхо поглощено мягкой стеной.');
    setPulse((n) => n + 1);
    onEcho();
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    touchStart.current = { x: e.clientX, y: e.clientY };
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    const start = touchStart.current;
    touchStart.current = null;
    if (!start) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) {
      fireEcho();
      return;
    }
    if (Math.abs(dx) > Math.abs(dy)) onMove(dx > 0 ? 'right' : 'left');
    else onMove(dy > 0 ? 'down' : 'up');
  };

  return (
    <div className="board-wrap">
      <div
        className={`board${pulse ? ' board--pulse' : ''}`}
        style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}
        role="grid"
        aria-label="Лабиринт"
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        data-testid="board"
      >
        {Array.from({ length: rows * cols }, (_, i) => {
          const x = i % cols;
          const y = Math.floor(i / cols);
          const key = `${x},${y}`;
          const wall = isWall(level, x, y);
          const absorbingWall = isAbsorbingWall(level, x, y);
          const exit = isExit(level, x, y);
          const known = knownWalls.has(key);
          const isPlayer = player.x === x && player.y === y;
          const showExit = exit && exitVisible;
          return (
            <div
              key={key}
              className={[
                'cell',
                wall ? 'cell--wall' : 'cell--open',
                wall && absorbingWall ? 'cell--absorb' : '',
                exit ? 'cell--exit' : '',
                isPlayer ? 'cell--player' : '',
                known ? 'cell--known' : 'cell--fog',
                showExit ? 'cell--exit-visible' : '',
              ].join(' ')}
              data-testid={`cell-${x}-${y}`}
              aria-label={
                wall
                  ? absorbingWall
                    ? 'поглощающая стена'
                    : 'стена'
                  : exit
                    ? 'выход'
                    : isPlayer
                      ? 'игрок'
                      : 'проход'
              }
            >
              {isPlayer ? '◉' : showExit ? '⇥' : wall && absorbingWall && known ? '≈' : ''}
            </div>
          );
        })}
        {pulse > 0 && (
          <>
            <div
              className={`wave${absorbed ? ' wave--absorb' : ''}`}
              key={pulse}
              data-testid="wave"
              aria-hidden="true"
            />
            {!absorbed && (
              <div
                className="wave wave--second"
                key={`${pulse}-2`}
                data-testid="wave-second"
                aria-hidden="true"
              />
            )}
          </>
        )}
      </div>
      <div className="controls" aria-label="Управление">
        <button type="button" className="pad pad--up" onClick={() => onMove('up')} aria-label="Вверх">
          ▲
        </button>
        <button type="button" className="pad pad--left" onClick={() => onMove('left')} aria-label="Влево">
          ◀
        </button>
        <button
          type="button"
          className={`pad pad--echo${echoBlocked ? ' pad--disabled' : ''}`}
          onClick={fireEcho}
          disabled={echoBlocked}
          aria-label="Эхо"
        >
          ЭХО
        </button>
        <button type="button" className="pad pad--right" onClick={() => onMove('right')} aria-label="Вправо">
          ▶
        </button>
        <button type="button" className="pad pad--down" onClick={() => onMove('down')} aria-label="Вниз">
          ▼
        </button>
      </div>
    </div>
  );
}
