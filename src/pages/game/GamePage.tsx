import { LEVELS } from '../../entities/game/logic';
import { useGameStore } from '../../app/store/gameStore';
import { EchoBoard } from '../../widgets/board/ui/EchoBoard';
import { START_ENERGY } from '../../entities/game/logic';
import type { LevelDef } from '../../entities/game/logic';

export function GamePage() {
  const screen = useGameStore((s) => s.screen);
  const level = useGameStore((s) => s.level);
  const levelIndex = useGameStore((s) => s.levelIndex);
  const player = useGameStore((s) => s.player);
  const status = useGameStore((s) => s.status);
  const moves = useGameStore((s) => s.moves);
  const echoes = useGameStore((s) => s.echoes);
  const energy = useGameStore((s) => s.energy);
  const message = useGameStore((s) => s.message);
  const startGame = useGameStore((s) => s.startGame);
  const restart = useGameStore((s) => s.restart);
  const toMenu = useGameStore((s) => s.toMenu);
  const nextLevel = useGameStore((s) => s.nextLevel);
  const move = useGameStore((s) => s.move);
  const echo = useGameStore((s) => s.echo);
  const expireEcho = useGameStore((s) => s.expireEcho);
  const progress = useGameStore((s) => s.progress);
  const resetProgress = useGameStore((s) => s.resetProgress);

  const boardKey = `${level.id}-${moves}-${status}-${screen}`;

  const unlockedIndices = new Set<number>([0, progress.lastLevel]);
  LEVELS.forEach((item, index) => {
    if (progress.completed.includes(item.id) && index + 1 < LEVELS.length) {
      unlockedIndices.add(index + 1);
    }
  });

  if (screen === 'menu') {
    return (
      <main className="page page--menu">
        <h1>Эхо-Картограф</h1>
        <p className="tagline">
          Ты — картограф в тёмном лабиринте. Тапай, чтобы испустить звуковую волну,
          и по её отражениям запоминай стены и проходы.
        </p>
        <ul className="rules">
          <li>Свайпай по лабиринту или используй кнопки-стрелки, чтобы идти.</li>
          <li>
            Короткий тап по лабиринту или кнопка «ЭХО» показывает все стены и выход,
            но тратит одну единицу сил ({START_ENERGY} на уровень).
          </li>
          <li>Каждый шаг тоже тратит силу. Найди скрытый выход до того, как она кончится.</li>
          <li>
            Стены бывают отражающими и поглощающими (≈): эхо не проходит сквозь
            поглощающую стену и не подсвечивает, что за ней.
          </li>
        </ul>
        <div className="level-grid" aria-label="Сетка уровней">
          {LEVELS.map((item: LevelDef, index: number) => {
            const done = progress.completed.includes(item.id);
            const unlocked = unlockedIndices.has(index);
            return (
              <button
                key={item.id}
                type="button"
                className={[
                  'level-tile',
                  done ? 'level-tile--done' : '',
                  unlocked ? '' : 'level-tile--locked',
                ].join(' ')}
                disabled={!unlocked}
                aria-label={`Уровень ${index + 1}${done ? ', пройден' : unlocked ? '' : ', закрыт'}`}
                onClick={() => startGame(index)}
              >
                <span className="level-tile__num">{index + 1}</span>
                <span className="level-tile__name">{item.name}</span>
                <span className="level-tile__mark">{done ? '✓' : unlocked ? '▶' : '🔒'}</span>
              </button>
            );
          })}
        </div>
        <div className="menu-actions">
          {progress.lastLevel > 0 && unlockedIndices.has(progress.lastLevel) && (
            <button
              type="button"
              className="cta cta--ghost"
              onClick={() => startGame(progress.lastLevel)}
            >
              Продолжить
            </button>
          )}
          {progress.completed.length > 0 && (
            <button type="button" className="link-btn" onClick={resetProgress}>
              Сбросить прогресс
            </button>
          )}
        </div>
      </main>
    );
  }

  return (
    <main className="page page--game">
      <header className="hud">
        <button type="button" className="link-btn" onClick={toMenu}>
          ← Меню
        </button>
        <div className="hud-info">
          <span>
            Уровень {levelIndex + 1}/{LEVELS.length}: {level.name}
          </span>
          <span>
            Ходов: {moves} · Эхо: {echoes} · Силы: {energy}
          </span>
        </div>
        <button type="button" className="link-btn" onClick={restart}>
          Заново
        </button>
      </header>

      <p className="hint" aria-live="polite">
        {message}
      </p>

      <EchoBoard
        state={{ ...useGameStore.getState(), player }}
        onMove={move}
        onEcho={echo}
        onEchoEnd={expireEcho}
        key={boardKey}
      />

      {status === 'lost' && (
        <div className="overlay" role="dialog" aria-label="Ты заблудился">
          <div className="overlay-card">
            <h2>Ты заблудился</h2>
            <p>Лабиринт тебя поглотил. Попробуй ещё раз.</p>
            <button type="button" className="cta" onClick={restart}>
              Рестарт
            </button>
          </div>
        </div>
      )}

      {status === 'won' && (
        <div className="overlay" role="dialog" aria-label="Выход найден">
          <div className="overlay-card">
            <h2>Выход найден!</h2>
            <p>
              Ходов: {moves}, эхов: {echoes}, осталось сил: {energy}. Игрок на позиции {player.x + 1},{' '}
              {player.y + 1}.
            </p>
            <div className="overlay-actions">
              <button type="button" className="cta" onClick={restart}>
                Рестарт
              </button>
              {levelIndex < LEVELS.length - 1 ? (
                <button type="button" className="cta cta--ghost" onClick={nextLevel}>
                  Дальше
                </button>
              ) : (
                <button type="button" className="cta cta--ghost" onClick={() => startGame(0)}>
                  С начала
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
