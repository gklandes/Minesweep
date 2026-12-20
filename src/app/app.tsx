import { memo, useCallback, useEffect, useState } from 'react';
import { Game } from './game';
import Minefield, { type Move } from '../components/minefield/minefield';
import { useOnline } from '../offline';

const SAVE_KEY = 'save_game';
/** Tile footprint in px, used to fit the board to the viewport. */
const TILE = 50;
/** Vertical space the title, status line, controls and hint need. */
const CHROME = 330;

const Board = memo(Minefield);

/** A board sized to the window, clamped so it stays playable. */
export function boardSize(): { rows: number; cols: number } {
  const rows = Math.floor((window.innerHeight - CHROME) / TILE);
  const cols = Math.floor(window.innerWidth / TILE);
  return {
    rows: Math.min(Math.max(rows, 5), 24),
    cols: Math.min(Math.max(cols, 5), 30),
  };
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

  // tick while a game is in progress
  useEffect(() => {
    if (game.status !== 'active') {
      return;
    }
    const id = setInterval(() => setTime((t) => t + 1000), 1000);
    return () => clearInterval(id);
  }, [game.status]);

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

        <p className="hint">Click to dig · right-click to flag</p>
      </div>
    </div>
  );
}

export default App;
