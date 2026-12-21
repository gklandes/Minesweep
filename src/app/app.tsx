import { memo, useCallback, useEffect, useState } from 'react';
import { Game } from './game';
import Minefield, { type Move } from '../components/minefield/minefield';
import { useOnline } from '../offline';
import { useCoarsePointer } from '../input';

const SAVE_KEY = 'save_game';
/** Tile footprint in px a board is dealt at, and the most one ever gets. */
const TILE = 50;
/** Small enough for a crowded board, still big enough for a fingertip. */
const MIN_TILE = 28;
/** Vertical space the title, status line, controls and hint need. */
const CHROME = 330;
/** The same, once the stylesheet shrinks all of it for a short screen. */
const SHORT_CHROME = 180;
/** The height at which it does that. Kept in step with styles.css. */
const SHORT_SCREEN = 500;
/** Side padding on .wrapper-inner, which the board does not get to use. */
const PADDING = 32;

const Board = memo(Minefield);

/** What the furniture takes up at this window height. */
function chromeFor(height: number): number {
  return height <= SHORT_SCREEN ? SHORT_CHROME : CHROME;
}

/** A board sized to the window, clamped so it stays playable. */
export function boardSize(): { rows: number; cols: number } {
  const rows = Math.floor((window.innerHeight - chromeFor(window.innerHeight)) / TILE);
  const cols = Math.floor((window.innerWidth - PADDING) / TILE);
  return {
    rows: Math.min(Math.max(rows, 5), 24),
    cols: Math.min(Math.max(cols, 5), 30),
  };
}

/**
 * The biggest tile that fits a board this size in a window this size.
 *
 * A board is dealt to fit the window it was dealt in, and then it is fixed —
 * turning a phone sideways, or dragging a window narrower, must not reshuffle
 * a game in progress. So the board keeps its shape and the tiles shrink to
 * suit, down to a size a finger can still hit; below that the page scrolls.
 */
export function tileSize(rows: number, cols: number, width: number, height: number): number {
  const byWidth = Math.floor((width - PADDING) / cols);
  const byHeight = Math.floor((height - chromeFor(height)) / rows);
  return Math.max(Math.min(TILE, byWidth, byHeight), MIN_TILE);
}

function newGame(): Game {
  const game = new Game(boardSize());
  game.status = 'active';
  return game;
}

/** Restore the saved board, or deal a new one. */
function loadGame(): Game {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    const data = raw ? JSON.parse(raw) : null;
    if (data && typeof data === 'object' && data.rows > 0 && data.cols > 0) {
      const game = new Game(data);
      if (game.status === 'init') {
        game.status = 'active';
      }
      return game;
    }
  } catch {
    // an unreadable save just deals a new board
  }
  return newGame();
}

function saveGame(game: Game, time: number): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({ ...game, time }));
  } catch {
    // storage can be unavailable; the game still plays
  }
}

export function formatTime(ms: number): string {
  const total = Math.floor(ms / 1000);
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

const MESSAGES: Record<string, string> = {
  won: 'Swept it.',
  lost: 'Boom.',
};

export function App() {
  const [game, setGame] = useState<Game>(loadGame);
  const [time, setTime] = useState<number>(() => game.time ?? 0);
  const online = useOnline();
  const touch = useCoarsePointer();

  // tick while a game is in progress
  useEffect(() => {
    if (game.status !== 'active') {
      return;
    }
    const id = setInterval(() => setTime((t) => t + 1000), 1000);
    return () => clearInterval(id);
  }, [game.status]);

  // refit the tiles whenever the window changes shape, this board included
  useEffect(() => {
    const fit = () => {
      const size = tileSize(game.rows, game.cols, window.innerWidth, window.innerHeight);
      document.documentElement.style.setProperty('--tile', `${size}px`);
    };

    fit();
    window.addEventListener('resize', fit);
    // older mobile browsers report the new size only on this one
    window.addEventListener('orientationchange', fit);

    return () => {
      window.removeEventListener('resize', fit);
      window.removeEventListener('orientationchange', fit);
    };
  }, [game.rows, game.cols]);

  // keep the save in step with the clock
  useEffect(() => {
    saveGame(game, time);
  }, [game, time]);

  // applied against the current board, never a copy captured at render time
  const applyMove = useCallback((move: Move) => {
    setGame((current) => {
      const next = current.clone();
      if (move.kind === 'dig') {
        next.dig(move.row, move.col, true);
      } else {
        next.flag(move.row, move.col);
      }
      return next;
    });
  }, []);

  const reset = useCallback(() => {
    setGame(newGame());
    setTime(0);
  }, []);

  return (
    <div className="wrapper">
      <div className="wrapper-inner">
        <h1>Minesweep</h1>

        {/* kept mounted so the change is announced, and empty when online */}
        <p className="offline" role="status">
          {online ? '' : 'Offline · still playable'}
        </p>

        <Board game={game} onMove={applyMove} />

        <p className="status" role="status">
          {MESSAGES[game.status] ?? '\u00a0'}
        </p>

        <ul className="controls">
          <li>
            <button type="button" onClick={reset}>
              Reset
            </button>
          </li>
          <li>Time: {formatTime(time)}</li>
        </ul>

        <p className="hint">
          {touch ? 'Tap to dig · hold to flag' : 'Click to dig · right-click to flag'}
        </p>
      </div>
    </div>
  );
}

export default App;
