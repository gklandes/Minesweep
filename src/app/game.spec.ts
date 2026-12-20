import { afterEach, describe, expect, it, vi } from 'vitest';
import { Game } from './game';

/** A board with a known field, bypassing the random mine layout. */
function board(rows: number, cols: number, field: string[], state?: string[]): Game {
  return new Game({
    rows,
    cols,
    status: 'active',
    field,
    state: state ?? new Array(rows * cols).fill('H'),
  });
}

/** 3x3, one mine dead centre; every other tile touches exactly one mine. */
const CENTRE_MINE = ['1', '1', '1', '1', 'B', '1', '1', '1', '1'];

/**
 * A 1x7 corridor, two blank regions split by the mine and its neighbours:
 *   index  0    1    2    3    4    5    6
 *   field  0    0    1    B    1    0    0
 */
const CORRIDOR = ['0', '0', '1', 'B', '1', '0', '0'];

/** Every safe tile on the board. */
function safeTiles(game: Game): number[] {
  return game.field.map((_, i) => i).filter((i) => game.field[i] !== 'B');
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Game', () => {
  describe('initField', () => {
    it('fills the board and hides every tile', () => {
      const game = new Game({ rows: 6, cols: 7 });

      expect(game.field).toHaveLength(42);
      expect(game.state).toHaveLength(42);
      expect(game.state.every((s) => s === 'H')).toBe(true);
    });

    it('marks every tile as either a mine or a digit', () => {
      const game = new Game({ rows: 9, cols: 9 });

      for (const tile of game.field) {
        expect(tile === 'B' || /^[0-8]$/.test(tile)).toBe(true);
      }
    });

    it('labels each safe tile with its adjacent mine count', () => {
      const game = new Game({ rows: 9, cols: 9 });

      for (let i = 0; i < game.field.length; i++) {
        if (game.field[i] === 'B') {
          continue;
        }

        const row = Math.floor(i / game.cols);
        const col = i % game.cols;
        let expected = 0;

        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            const r = row + dr;
            const c = col + dc;
            if (dr === 0 && dc === 0) continue;
            if (r < 0 || r >= game.rows || c < 0 || c >= game.cols) continue;
            if (game.field[r * game.cols + c] === 'B') expected++;
          }
        }

        expect(game.field[i]).toBe(String(expected));
      }
    });

    it('does not count neighbours across a row edge', () => {
      // Force a single mine at index 5 — row 1, col 2 of a 3x3 board.
      let i = 0;
      vi.spyOn(Math, 'random').mockImplementation(() => (i++ === 5 ? 0 : 1));

      const game = new Game({ rows: 3, cols: 3 });

      expect(game.field).toEqual(['0', '1', '1', '0', '1', 'B', '0', '1', '1']);
      // index 3 sits at the far end of the row from the mine, not beside it
      expect(game.field[3]).toBe('0');
    });
  });

  describe('dig', () => {
    it('uncovers the tile it is given', () => {
      const game = board(3, 3, CENTRE_MINE);

      game.dig(0, 0, true);

      expect(game.state[0]).toBe('1');
      expect(game.status).toBe('active');
    });

    it('ends the game and shows every mine when one is dug', () => {
      const game = board(3, 3, CENTRE_MINE);

      game.dig(1, 1, true);

      expect(game.status).toBe('lost');
      expect(game.state[4]).toBe('B');
    });

    it('ignores a click on a flagged tile', () => {
      const game = board(3, 3, CENTRE_MINE);
      game.flag(0, 0);

      game.dig(0, 0, true);

      expect(game.state[0]).toBe('F');
    });

    it('ignores clicks once the game is over', () => {
      const game = board(3, 3, CENTRE_MINE);
      game.dig(1, 1, true);
      expect(game.status).toBe('lost');

      game.dig(0, 0, true);

      expect(game.state[0]).toBe('H');
    });

    it('cascades through blanks and stops at the numbered edge', () => {
      const game = board(1, 7, CORRIDOR);

      game.dig(0, 0, true);

      // the two blanks open, the '1' beside the mine opens, nothing beyond
      expect(game.state).toEqual(['0', '0', '1', 'H', 'H', 'H', 'H']);
      expect(game.status).toBe('active');
    });

    it('does not cascade past a numbered tile that is clicked directly', () => {
      const game = board(1, 7, CORRIDOR);

      game.dig(0, 2, true);

      expect(game.state).toEqual(['H', 'H', '1', 'H', 'H', 'H', 'H']);
    });
  });

  describe('flag', () => {
    it('toggles a hidden tile between flagged and hidden', () => {
      const game = board(3, 3, CENTRE_MINE);

      game.flag(0, 0);
      expect(game.state[0]).toBe('F');

      game.flag(0, 0);
      expect(game.state[0]).toBe('H');
    });

    it('leaves an uncovered tile alone', () => {
      const game = board(3, 3, CENTRE_MINE);
      game.dig(0, 0, true);

      game.flag(0, 0);

      expect(game.state[0]).toBe('1');
    });

    it('does nothing once the game is over', () => {
      const game = board(3, 3, CENTRE_MINE);
      game.dig(1, 1, true);

      game.flag(0, 0);

      expect(game.state[0]).toBe('H');
    });
  });

  describe('winning', () => {
    it('is won when every safe tile has been uncovered', () => {
      const game = board(3, 3, CENTRE_MINE);

      for (const i of safeTiles(game)) {
        game.dig(Math.floor(i / 3), i % 3, true);
      }

      expect(game.status).toBe('won');
      // the mine itself is never uncovered by a win
      expect(game.state[4]).toBe('H');
    });

    it('is not won by flagging the whole board', () => {
      const game = board(3, 3, CENTRE_MINE);

      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 3; c++) {
          game.flag(r, c);
        }
      }

      expect(game.state).not.toContain('H');
      expect(game.status).toBe('active');
    });

    it('is still won when the remaining mine is flagged', () => {
      const game = board(3, 3, CENTRE_MINE);
      game.flag(1, 1);

      for (const i of safeTiles(game)) {
        game.dig(Math.floor(i / 3), i % 3, true);
      }

      expect(game.status).toBe('won');
    });
  });

  describe('clone', () => {
    it('copies the board', () => {
      const game = board(3, 3, CENTRE_MINE);
      game.time = 4000;

      const copy = game.clone();

      expect(copy.rows).toBe(game.rows);
      expect(copy.cols).toBe(game.cols);
      expect(copy.status).toBe(game.status);
      expect(copy.field).toEqual(game.field);
      expect(copy.state).toEqual(game.state);
      expect(copy.time).toBe(4000);
    });

    it('does not share its arrays with the original', () => {
      const game = board(3, 3, CENTRE_MINE);

      const copy = game.clone();
      copy.dig(0, 0, true);

      expect(copy.state[0]).toBe('1');
      expect(game.state[0]).toBe('H');
    });
  });

  describe('row', () => {
    it('returns the tiles of one row', () => {
      const game = board(3, 3, CENTRE_MINE);
      game.dig(0, 0, true);

      expect(game.row(0)).toEqual(['1', 'H', 'H']);
      expect(game.row(1)).toEqual(['H', 'H', 'H']);
    });
  });

  describe('restoring a saved board', () => {
    it('keeps a board whose field is intact', () => {
      const saved = board(3, 3, CENTRE_MINE);
      saved.dig(0, 0, true);

      const restored = new Game(JSON.parse(JSON.stringify(saved)));

      expect(restored.field).toEqual(CENTRE_MINE);
      expect(restored.state[0]).toBe('1');
    });

    it('deals a fresh field when the saved one is the wrong size', () => {
      const restored = new Game({ rows: 4, cols: 4, field: ['B', '1'], state: ['H', 'H'] });

      expect(restored.field).toHaveLength(16);
      expect(restored.state).toHaveLength(16);
      expect(restored.state.every((s) => s === 'H')).toBe(true);
    });
  });
});
