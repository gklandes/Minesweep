import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Game } from '../../app/game';
import Minefield from './minefield';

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

  it('carries the game status onto the board', () => {
    const game = board();
    game.status = 'lost';
    const { container } = render(<Minefield game={game} onMove={vi.fn()} />);

    expect(container.querySelector('.field-container')?.className).toContain('lost');
  });
});
