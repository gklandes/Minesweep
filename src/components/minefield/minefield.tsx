import type { MouseEvent } from 'react';
import { Game } from '../../app/game';
import Tile from '../tile/tile';

export interface Move {
  kind: 'dig' | 'flag';
  row: number;
  col: number;
}

export interface MinefieldProps {
  game: Game;
  /**
   * Called with the move the player made. The board itself is applied by the
   * owner, so moves can never be lost to a stale copy when several land in the
   * same batch.
   */
  onMove: (move: Move) => void;
}

export function Minefield({ game, onMove }: MinefieldProps) {
  const flag = (row: number, col: number, e: MouseEvent) => {
    // leave the context menu alone when shift is held, as the original did
    if (!e.shiftKey) {
      e.preventDefault();
    }
    onMove({ kind: 'flag', row, col });
  };

  const rows = Array.from({ length: game.rows }, (_, r) => r);

  return (
    <div className={`field-container ${game.status}`}>
      {rows.map((r) => (
        <div className="field-row" key={r}>
          {game.row(r).map((t, c) => (
            <button
              type="button"
              key={c}
              className={`field-cell ${t === 'H' ? 'up' : 'down'}`}
              onClick={() => onMove({ kind: 'dig', row: r, col: c })}
              onContextMenu={(e) => flag(r, c, e)}
              aria-label={`row ${r + 1}, column ${c + 1}`}
            >
              <Tile value={t} />
            </button>
          ))}
        </div>
      ))}
    </div>
  );
}

export default Minefield;
