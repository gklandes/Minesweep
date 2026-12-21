import { useCallback, useRef } from 'react';
import type { MouseEvent, PointerEvent } from 'react';
import { Game } from '../../app/game';
import Tile from '../tile/tile';

export interface Move {
  kind: 'dig' | 'flag';
  row: number;
  col: number;
}

/** How long a touch has to be held before it plants a flag. */
export const LONG_PRESS_MS = 450;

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
  /**
   * The press in progress. A touch has no right button, so holding a tile is
   * how you flag it: `timer` is the wait for that, and `flagged` records that
   * it has already happened, so the tap that follows is not also a dig.
   */
  const press = useRef<{ timer: number; flagged: boolean }>({ timer: 0, flagged: false });

  const cancel = useCallback(() => {
    if (press.current.timer) {
      clearTimeout(press.current.timer);
      press.current.timer = 0;
    }
  }, []);

  const hold = (row: number, col: number, e: PointerEvent) => {
    // a mouse has a right button already, and should dig the instant it clicks
    if (e.pointerType === 'mouse') {
      return;
    }

    cancel();
    press.current.flagged = false;
    press.current.timer = window.setTimeout(() => {
      press.current.timer = 0;
      press.current.flagged = true;
      // a short buzz, where the device does that, so the flag is felt
      navigator.vibrate?.(15);
      onMove({ kind: 'flag', row, col });
    }, LONG_PRESS_MS);
  };

  const dig = (row: number, col: number) => {
    cancel();

    // the hold already flagged this tile; the tap ending it is not a dig
    if (press.current.flagged) {
      press.current.flagged = false;
      return;
    }

    onMove({ kind: 'dig', row, col });
  };

  const flag = (row: number, col: number, e: MouseEvent) => {
    // leave the context menu alone when shift is held, as the original did
    if (!e.shiftKey) {
      e.preventDefault();
    }

    // Android raises a context menu on a long press too. Whichever of the two
    // lands first does the flagging, and the other is dropped.
    if (press.current.flagged) {
      return;
    }
    cancel();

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
              onClick={() => dig(r, c)}
              onContextMenu={(e) => flag(r, c, e)}
              onPointerDown={(e) => hold(r, c, e)}
              onPointerUp={cancel}
              onPointerLeave={cancel}
              onPointerCancel={cancel}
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
