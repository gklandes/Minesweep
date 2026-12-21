import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Game } from '../../app/game';
import Minefield, { LONG_PRESS_MS } from './minefield';

/** 3x3, one mine dead centre. */
const CENTRE_MINE = ['1', '1', '1', '1', 'B', '1', '1', '1', '1'];

function board(state?: string[]): Game {
  return new Game({
    rows: 3,
    cols: 3,
    status: 'active',
    field: CENTRE_MINE,
    state: state ?? new Array(9).fill('H'),
  });
}

describe('Minefield', () => {
  it('renders a tile per cell', () => {
    render(<Minefield game={board()} onMove={vi.fn()} />);

    expect(screen.getAllByRole('button')).toHaveLength(9);
  });

  it('reports a dig when a tile is clicked', () => {
    const onMove = vi.fn();
    render(<Minefield game={board()} onMove={onMove} />);

    fireEvent.click(screen.getByLabelText('row 2, column 3'));

    expect(onMove).toHaveBeenCalledWith({ kind: 'dig', row: 1, col: 2 });
  });

  it('reports a flag on right-click', () => {
    const onMove = vi.fn();
    render(<Minefield game={board()} onMove={onMove} />);

    fireEvent.contextMenu(screen.getByLabelText('row 3, column 1'));

    expect(onMove).toHaveBeenCalledWith({ kind: 'flag', row: 2, col: 0 });
  });

  it('does not change the board itself', () => {
    const game = board();
    render(<Minefield game={game} onMove={vi.fn()} />);

    fireEvent.click(screen.getByLabelText('row 1, column 1'));

    expect(game.state[0]).toBe('H');
  });

  it('suppresses the context menu on a plain right-click', () => {
    render(<Minefield game={board()} onMove={vi.fn()} />);

    const notCancelled = fireEvent.contextMenu(screen.getByLabelText('row 1, column 1'));

    expect(notCancelled).toBe(false);
  });

  it('lets the context menu through when shift is held', () => {
    render(<Minefield game={board()} onMove={vi.fn()} />);

    const notCancelled = fireEvent.contextMenu(screen.getByLabelText('row 1, column 1'), {
      shiftKey: true,
    });

    expect(notCancelled).toBe(true);
  });

  it('raises hidden tiles and flattens uncovered ones', () => {
    const state = ['1', 'H', 'H', 'H', 'H', 'H', 'H', 'H', 'H'];
    render(<Minefield game={board(state)} onMove={vi.fn()} />);

    expect(screen.getByLabelText('row 1, column 1').className).toContain('down');
    expect(screen.getByLabelText('row 1, column 2').className).toContain('up');
  });

  describe('holding a tile, which is how a touch flags', () => {
    afterEach(() => {
      vi.useRealTimers();
    });

    /** A touch that is held on `label` for `ms`, without being lifted. */
    function hold(label: string, ms = LONG_PRESS_MS): void {
      fireEvent.pointerDown(screen.getByLabelText(label), { pointerType: 'touch' });
      act(() => {
        vi.advanceTimersByTime(ms);
      });
    }

    it('flags the tile once the hold is long enough', () => {
      vi.useFakeTimers();
      const onMove = vi.fn();
      render(<Minefield game={board()} onMove={onMove} />);

      hold('row 2, column 2');

      expect(onMove).toHaveBeenCalledWith({ kind: 'flag', row: 1, col: 1 });
    });

    it('does not also dig when the finger comes off', () => {
      vi.useFakeTimers();
      const onMove = vi.fn();
      render(<Minefield game={board()} onMove={onMove} />);

      hold('row 2, column 2');
      fireEvent.pointerUp(screen.getByLabelText('row 2, column 2'));
      fireEvent.click(screen.getByLabelText('row 2, column 2'));

      expect(onMove).toHaveBeenCalledTimes(1);
      expect(onMove).toHaveBeenCalledWith({ kind: 'flag', row: 1, col: 1 });
    });

    it('digs on a tap that is over before then', () => {
      vi.useFakeTimers();
      const onMove = vi.fn();
      render(<Minefield game={board()} onMove={onMove} />);

      hold('row 1, column 1', LONG_PRESS_MS - 100);
      fireEvent.pointerUp(screen.getByLabelText('row 1, column 1'));
      fireEvent.click(screen.getByLabelText('row 1, column 1'));
      act(() => {
        vi.advanceTimersByTime(LONG_PRESS_MS);
      });

      expect(onMove).toHaveBeenCalledTimes(1);
      expect(onMove).toHaveBeenCalledWith({ kind: 'dig', row: 0, col: 0 });
    });

    it('calls the hold off when the finger slides away', () => {
      vi.useFakeTimers();
      const onMove = vi.fn();
      render(<Minefield game={board()} onMove={onMove} />);

      hold('row 1, column 1', 100);
      fireEvent.pointerLeave(screen.getByLabelText('row 1, column 1'));
      act(() => {
        vi.advanceTimersByTime(LONG_PRESS_MS);
      });

      expect(onMove).not.toHaveBeenCalled();
    });

    it('calls the hold off when the gesture is cancelled', () => {
      vi.useFakeTimers();
      const onMove = vi.fn();
      render(<Minefield game={board()} onMove={onMove} />);

      hold('row 1, column 1', 100);
      fireEvent.pointerCancel(screen.getByLabelText('row 1, column 1'));
      act(() => {
        vi.advanceTimersByTime(LONG_PRESS_MS);
      });

      expect(onMove).not.toHaveBeenCalled();
    });

    it('leaves a held mouse button alone, which has a right button instead', () => {
      vi.useFakeTimers();
      const onMove = vi.fn();
      render(<Minefield game={board()} onMove={onMove} />);

      fireEvent.pointerDown(screen.getByLabelText('row 1, column 1'), { pointerType: 'mouse' });
      act(() => {
        vi.advanceTimersByTime(LONG_PRESS_MS * 2);
      });
      fireEvent.click(screen.getByLabelText('row 1, column 1'));

      expect(onMove).toHaveBeenCalledTimes(1);
      expect(onMove).toHaveBeenCalledWith({ kind: 'dig', row: 0, col: 0 });
    });

    it('flags once when Android raises its context menu as well', () => {
      vi.useFakeTimers();
      const onMove = vi.fn();
      render(<Minefield game={board()} onMove={onMove} />);

      hold('row 1, column 2');
      fireEvent.contextMenu(screen.getByLabelText('row 1, column 2'));

      expect(onMove).toHaveBeenCalledTimes(1);
    });

    it('buzzes where the device can, and does not mind where it cannot', () => {
      vi.useFakeTimers();
      const vibrate = vi.fn();
      Object.defineProperty(navigator, 'vibrate', { value: vibrate, configurable: true });
      render(<Minefield game={board()} onMove={vi.fn()} />);

      hold('row 1, column 1');

      expect(vibrate).toHaveBeenCalled();

      // jsdom has no vibrate of its own, so this is the unsupported case
      delete (navigator as unknown as Record<string, unknown>).vibrate;
      expect(() => hold('row 1, column 3')).not.toThrow();
    });
  });

  it('carries the game status onto the board', () => {
    const game = board();
    game.status = 'lost';
    const { container } = render(<Minefield game={game} onMove={vi.fn()} />);

    expect(container.querySelector('.field-container')?.className).toContain('lost');
  });
});
