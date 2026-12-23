import { useEffect, useState } from 'react';
import { LEVELS, MAX_STARS, echoLimit, isEchoBlocked, shortestPathLength } from '../../entities/game/logic';
import { useGameStore } from '../../app/store/gameStore';
import { formatTime } from '../../entities/game/records';
import { EchoBoard } from '../../widgets/board/ui/EchoBoard';
import type { LevelDef } from '../../entities/game/logic';
import { isSoundEnabled, setSoundEnabled } from '../../shared/sound/audio';

export function GamePage() {
  const screen = useGameStore((s) => s.screen);
  const level = useGameStore((s) => s.level);
  const levelIndex = useGameStore((s) => s.levelIndex);
  const player = useGameStore((s) => s.player);
  const status = useGameStore((s) => s.status);
  const moves = useGameStore((s) => s.moves);
  const echoes = useGameStore((s) => s.echoes);
  const energy = useGameStore((s) => s.energy);
  const stars = useGameStore((s) => s.stars);
  const message = useGameStore((s) => s.message);
  const startGame = useGameStore((s) => s.startGame);
  const restart = useGameStore((s) => s.restart);
  const toMenu = useGameStore((s) => s.toMenu);
  const nextLevel = useGameStore((s) => s.nextLevel);
  const newGeneratedLevel = useGameStore((s) => s.newGeneratedLevel);
  const move = useGameStore((s) => s.move);
  const echo = useGameStore((s) => s.echo);
  const expireEcho = useGameStore((s) => s.expireEcho);
  const progress = useGameStore((s) => s.progress);
  const resetProgress = useGameStore((s) => s.resetProgress);
  const startBlind = useGameStore((s) => s.startBlind);
  const advanceBlind = useGameStore((s) => s.advanceBlind);
  const blindElapsed = useGameStore((s) => s.blindElapsed);
  const blindRunning = useGameStore((s) => s.blindRunning);
  const records = useGameStore((s) => s.records);
  const bestBlindId = useGameStore((s) => s.bestBlindId);
  const [feedbackOn, setFeedbackOn] = useState(() => isSoundEnabled());

  useEffect(() => {
    if (screen !== 'blind' || !blindRunning) return;
    const started = performance.now();
    const base = useGameStore.getState().blindElapsed;
    const timer = window.setInterval(() => {
      advanceBlind(base + (performance.now() - started));
    }, 100);
    return () => window.clearInterval(timer);
  }, [screen, blindRunning, advanceBlind]);

  const boardKey = `${level.id}-${screen}-${levelIndex}`;
  const limit = echoLimit(level);
  const echoBlocked = isEchoBlocked(useGameStore.getState());
  const bestStars = progress.stars?.[level.id] ?? 0;
  const isGenerated = Boolean(level.generated) || levelIndex >= LEVELS.length;
  const pathLength = shortestPathLength(level, {
    x: level.start[0],
    y: level.start[1],
  });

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
            Короткий тап по лабиринту или кнопка «ЭХО» раскрывает всю карту уровня:
            все стены, поглощающие стены и выход. Раскрытое остаётся видимым до конца
            уровня. За эхо силы не тратятся.
          </li>
          <li>
            Только каждый шаг тратит силу. Запас сил рассчитывается под длину пути до
            выхода с небольшим резервом, так что уровень всегда проходим.
          </li>
          <li>
            После рукотворных лабиринтов идут бесконечные процедурные —
            каждый гарантированно имеет путь от старта к выходу.
          </li>
          <li>
            Стены бывают отражающими и поглощающими (≈): оба типа непроходимы, а
            поглощающие обозначены символом ≈ на раскрытой карте.
          </li>
          <li>
            «Слепой забег» — отдельный режим на время: до выхода не показываются
            стены и выход, а секундомер идёт с первого шага. Лучшие забеги
            попадают в таблицу личных рекордов.
          </li>
          <li>
            На уровень даётся ограниченное число импульсов. Чем меньше эхо успел
            потратить — тем больше звёзд (до {MAX_STARS}) за прохождение.
          </li>
        </ul>
        <div className="level-grid" aria-label="Сетка уровней">
          {LEVELS.map((item: LevelDef, index: number) => {
            const done = progress.completed.includes(item.id);
            const unlocked = unlockedIndices.has(index);
            const earned = progress.stars?.[item.id] ?? 0;
            const rating = done ? '★'.repeat(earned) + '☆'.repeat(MAX_STARS - earned) : '';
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
                aria-label={`Уровень ${index + 1}${done ? `, пройден, звёзд: ${earned} из ${MAX_STARS}` : unlocked ? '' : ', закрыт'}`}
                onClick={() => startGame(index)}
              >
                <span className="level-tile__num">{index + 1}</span>
                <span className="level-tile__name">{item.name}</span>
                <span className="level-tile__mark">
                  {done ? '✓' : unlocked ? '▶' : '🔒'}
                </span>
                {done && (
                  <span className="level-tile__stars" aria-hidden="true">
                    {rating}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        {records.length > 0 && (
          <section className="records" aria-label="Таблица личных рекордов">
            <h2>Личные рекорды</h2>
            <ol className="records-list">
              {records.map((rec) => (
                <li key={rec.at} className="records-row">
                  <span className="records-time">{formatTime(rec.ms)}</span>
                  <span className="records-name">{rec.levelName}</span>
                  <span className="records-moves">{rec.moves} ход.</span>
                </li>
              ))}
            </ol>
          </section>
        )}
        <div className="menu-actions">
          <button type="button" className="cta" onClick={startBlind}>
            Слепой забег
          </button>
          <button
            type="button"
            className="cta cta--ghost"
            aria-pressed={feedbackOn}
            onClick={() => {
              const next = !feedbackOn;
              setSoundEnabled(next);
              setFeedbackOn(next);
            }}
          >
            {feedbackOn ? '🔊 Звук и вибрация: вкл' : '🔇 Звук и вибрация: выкл'}
          </button>
          <button type="button" className="cta cta--ghost" onClick={newGeneratedLevel}>
            Сгенерировать лабиринт
          </button>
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

  const isBlind = screen === 'blind';

  return (
    <main className="page page--game">
      <header className="hud">
        <button type="button" className="link-btn" onClick={toMenu}>
          ← Меню
        </button>
        <div className="hud-info">
          <span>
            {isBlind
              ? `Слепой забег · ${formatTime(blindElapsed)}`
              : isGenerated
                ? `Бесконечный режим · ${level.name}`
                : `Уровень ${levelIndex + 1}/${LEVELS.length}: ${level.name}`}
          </span>
          {isBlind ? (
            <span>
              Время: {formatTime(blindElapsed)} · Ходов: {moves}
              {records[0] && ` · Рекорд: ${formatTime(records[0].ms)}`}
            </span>
          ) : (
            <span>
              Ходов: {moves} · Импульсы: {echoes}/{limit} · Силы: {energy}
              {pathLength >= 0 && ` · Путь до выхода: ${pathLength}`}
            </span>
          )}
        </div>
        <div className="hud-actions">
          <button
            type="button"
            className="link-btn"
            aria-pressed={feedbackOn}
            aria-label="Звук и вибрация"
            onClick={() => {
              const next = !feedbackOn;
              setSoundEnabled(next);
              setFeedbackOn(next);
            }}
          >
            {feedbackOn ? '🔊' : '🔇'}
          </button>
          <button type="button" className="link-btn" onClick={restart}>
            Заново
          </button>
        </div>
      </header>

      <p className="hint" aria-live="polite">
        {isBlind ? 'Слепой забег: стены не видны. Ищи выход на ощупь и время!' : message}
      </p>

      <EchoBoard
        state={{ ...useGameStore.getState(), player, echoes: isBlind ? 0 : echoes }}
        onMove={move}
        onEcho={echo}
        onEchoEnd={expireEcho}
        echoBlocked={isBlind ? true : echoBlocked}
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
            <h2>{isBlind ? 'Забег завершён!' : 'Выход найден!'}</h2>
            <div className="star-rating" aria-label={`Рейтинг: ${stars} из ${MAX_STARS}`}>
              {Array.from({ length: MAX_STARS }, (_, i) => (
                <span
                  key={i}
                  className={i < stars ? 'star star--on' : 'star'}
                  aria-hidden="true"
                >
                  ★
                </span>
              ))}
            </div>
            {isBlind && (
              <p className="blind-result" data-testid="blind-result">
                Время: {formatTime(blindElapsed)} · Ходов: {moves}
                {bestBlindId ? ' · Новый личный рекорд!' : ''}
              </p>
            )}
            <p>
              Ходов: {moves}, импульсов: {echoes}/{limit}, осталось сил: {energy}. Игрок на позиции{' '}
              {player.x + 1}, {player.y + 1}.
              {bestStars > stars && ` Лучший результат: ${bestStars} ★`}
            </p>
            <div className="overlay-actions">
              <button type="button" className="cta" onClick={restart}>
                Рестарт
              </button>
              {isBlind ? (
                <>
                  <button type="button" className="cta cta--ghost" onClick={startBlind}>
                    Ещё забег
                  </button>
                  <button type="button" className="cta cta--ghost" onClick={toMenu}>
                    В меню
                  </button>
                </>
              ) : isGenerated ? (
                <>
                  <button type="button" className="cta cta--ghost" onClick={nextLevel}>
                    Новый лабиринт
                  </button>
                  <button type="button" className="cta cta--ghost" onClick={() => startGame(0)}>
                    В меню
                  </button>
                </>
              ) : levelIndex < LEVELS.length - 1 ? (
                <button type="button" className="cta cta--ghost" onClick={nextLevel}>
                  Дальше
                </button>
              ) : (
                <button type="button" className="cta cta--ghost" onClick={newGeneratedLevel}>
                  Бесконечный лабиринт
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
