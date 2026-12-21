import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App, { formatTime, tileSize } from './app';
import { LONG_PRESS_MS } from '../components/minefield/minefield';

/** 3x3, one mine dead centre. */
const CENTRE_MINE = ['1', '1', '1', '1', 'B', '1', '1', '1', '1'];

function save(state: string[], time = 0, status = 'active') {
  localStorage.setItem(
    'save_game',
    JSON.stringify({ rows: 3, cols: 3, status, field: CENTRE_MINE, state, time }),
  );
}

/** Resizes the window jsdom pretends to have, and tells the page about it. */
function resizeTo(width: number, height: number): void {
  Object.defineProperty(window, 'innerWidth', { value: width, configurable: true });
  Object.defineProperty(window, 'innerHeight', { value: height, configurable: true });
  act(() => {
    window.dispatchEvent(new Event('resize'));
  });
}

function tilePx(): string {
  return document.documentElement.style.getPropertyValue('--tile');
}

/** A touch held on a tile for long enough to plant a flag. */
function holdTile(label: string): void {
  fireEvent.pointerDown(screen.getByLabelText(label), { pointerType: 'touch' });
  act(() => {
    vi.advanceTimersByTime(LONG_PRESS_MS);
  });
  fireEvent.pointerUp(screen.getByLabelText(label));
  fireEvent.click(screen.getByLabelText(label));
}

/**
 * jsdom has no matchMedia at all, so the hook falls back to "mouse". This puts
 * one in place that answers for a touchscreen, and hands back the listener so
 * a test can say the device changed.
 */
function stubCoarsePointer(coarse: boolean): { change: (to: boolean) => void } {
  let matches = coarse;
  const listeners = new Set<() => void>();
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    value: () => ({
      get matches() {
        return matches;
      },
      addEventListener: (_: string, fn: () => void) => listeners.add(fn),
      removeEventListener: (_: string, fn: () => void) => listeners.delete(fn),
    }),
  });
  return {
    change: (to: boolean) => {
      matches = to;
      act(() => {
        listeners.forEach((fn) => fn());
      });
    },
  };
}

function clearPointerStub(): void {
  delete (window as unknown as Record<string, unknown>).matchMedia;
}

/** jsdom reports navigator.onLine as a read-only true. */
function setOnline(value: boolean): void {
  Object.defineProperty(navigator, 'onLine', { value, configurable: true });
}

const HIDDEN = new Array(9).fill('H');
/**
 * A board already in play: the bottom-right tile is uncovered, so the next
 * click is not the protected opening dig and the mine stays dead centre.
 */
const STARTED = ['H', 'H', 'H', 'H', 'H', 'H', 'H', 'H', '1'];

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  vi.useRealTimers();
  localStorage.clear();
  setOnline(true);
  clearPointerStub();
});

describe('formatTime', () => {
  it('formats a duration as minutes and seconds', () => {
    expect(formatTime(0)).toBe('0:00');
    expect(formatTime(5000)).toBe('0:05');
    expect(formatTime(65000)).toBe('1:05');
    expect(formatTime(600000)).toBe('10:00');
  });

  it('rounds down to the second', () => {
    expect(formatTime(1999)).toBe('0:01');
  });
});

describe('tileSize', () => {
  it('uses the full tile when there is room for it', () => {
    expect(tileSize(5, 5, 1000, 1000)).toBe(50);
  });

  it('shrinks to fit a narrow window', () => {
    expect(tileSize(5, 12, 500, 2000)).toBe(39);
  });

  it('shrinks to fit a short window', () => {
    expect(tileSize(10, 5, 2000, 700)).toBe(37);
  });

  it('gets more room once the furniture shrinks for a short screen', () => {
    // 501px tall reserves the full 330 of furniture, leaving 28 a row;
    // 500px reserves the smaller 180, which is room for a full-size tile
    expect(tileSize(6, 6, 2000, 501)).toBe(28);
    expect(tileSize(6, 6, 2000, 500)).toBe(50);
  });

  it('stops shrinking at a size a finger can still hit', () => {
    // far too big for the window; the page scrolls rather than go smaller
    expect(tileSize(24, 30, 320, 400)).toBe(28);
  });
});

describe('App', () => {
  it('renders the title and a board', () => {
    render(<App />);

    expect(screen.getByRole('heading', { name: 'Minesweep' })).toBeTruthy();
    expect(screen.getAllByLabelText(/row \d+, column \d+/).length).toBeGreaterThan(0);
  });

  it('restores a saved board', () => {
    save(['1', 'H', 'H', 'H', 'H', 'H', 'H', 'H', 'H'], 7000);

    render(<App />);

    expect(screen.getAllByLabelText(/row \d+, column \d+/)).toHaveLength(9);
    expect(screen.getByLabelText('row 1, column 1').textContent).toBe('1');
    expect(screen.getByText('Time: 0:07')).toBeTruthy();
  });

  it('deals a new board when the save is unreadable', () => {
    localStorage.setItem('save_game', 'not json');

    render(<App />);

    expect(screen.getAllByLabelText(/row \d+, column \d+/).length).toBeGreaterThan(0);
  });

  it('saves the board as it is played', () => {
    save(STARTED);
    render(<App />);

    fireEvent.click(screen.getByLabelText('row 1, column 1'));

    const saved = JSON.parse(localStorage.getItem('save_game') ?? 'null');
    expect(saved.state[0]).toBe('1');
  });

  it('reports a loss', () => {
    save(STARTED);
    render(<App />);

    fireEvent.click(screen.getByLabelText('row 2, column 2'));

    expect(screen.getByText('Boom.')).toBeTruthy();
  });

  it('reports a win', () => {
    save(STARTED);
    render(<App />);

    for (const label of [
      'row 1, column 1',
      'row 1, column 2',
      'row 1, column 3',
      'row 2, column 1',
      'row 2, column 3',
      'row 3, column 1',
      'row 3, column 2',
      'row 3, column 3',
    ]) {
      fireEvent.click(screen.getByLabelText(label));
    }

    expect(screen.getByText('Swept it.')).toBeTruthy();
  });

  it('covers the board again on reset', () => {
    save(STARTED);
    render(<App />);
    fireEvent.click(screen.getByLabelText('row 1, column 1'));
    expect(screen.getByLabelText('row 1, column 1').className).toContain('down');

    fireEvent.click(screen.getByRole('button', { name: 'Reset' }));

    const tiles = screen.getAllByLabelText(/row \d+, column \d+/);
    expect(tiles.every((t) => t.className.includes('up'))).toBe(true);
  });

  it('applies every move when several land in one batch', () => {
    save(HIDDEN);
    render(<App />);
    const tiles = screen.getAllByLabelText(/row \d+, column \d+/);

    act(() => {
      for (const tile of tiles.slice(0, 3)) {
        fireEvent.contextMenu(tile);
      }
    });

    const saved = JSON.parse(localStorage.getItem('save_game') ?? 'null');
    expect(saved.state.slice(0, 3)).toEqual(['F', 'F', 'F']);
  });

  it('counts the clock up while the game is active', () => {
    vi.useFakeTimers();
    save(HIDDEN);
    render(<App />);

    expect(screen.getByText('Time: 0:00')).toBeTruthy();

    act(() => {
      vi.advanceTimersByTime(3000);
    });

    expect(screen.getByText('Time: 0:03')).toBeTruthy();
  });

  it('stops the clock once the game is over', () => {
    vi.useFakeTimers();
    save(STARTED);
    render(<App />);

    act(() => {
      vi.advanceTimersByTime(2000);
    });
    fireEvent.click(screen.getByLabelText('row 2, column 2'));
    act(() => {
      vi.advanceTimersByTime(5000);
    });

    expect(screen.getByText('Time: 0:02')).toBeTruthy();
  });

  it('says nothing about the network while online', () => {
    render(<App />);

    expect(screen.queryByText(/offline/i)).toBeNull();
    // the live region is there all the same, so the change gets announced
    expect(document.querySelector('.offline')?.textContent).toBe('');
  });

  it('shows the notice when the network drops, and clears it on return', () => {
    render(<App />);

    act(() => {
      setOnline(false);
      window.dispatchEvent(new Event('offline'));
    });
    expect(screen.getByText(/offline · still playable/i)).toBeTruthy();

    act(() => {
      setOnline(true);
      window.dispatchEvent(new Event('online'));
    });
    expect(screen.queryByText(/offline/i)).toBeNull();
  });

  it('shows the notice straight away when it starts up offline', () => {
    setOnline(false);

    render(<App />);

    expect(screen.getByText(/offline · still playable/i)).toBeTruthy();
  });

  it('stays playable while offline', () => {
    setOnline(false);
    save(STARTED);
    render(<App />);

    fireEvent.click(screen.getByLabelText('row 1, column 1'));

    expect(screen.getByLabelText('row 1, column 1').textContent).toBe('1');
  });

  it('fits the tiles to the window, and again when it changes shape', () => {
    save(HIDDEN);
    resizeTo(1024, 768);
    render(<App />);

    expect(tilePx()).toBe('50px');

    // the same 3x3 board in a window too short for full-size tiles
    resizeTo(1024, 320);

    expect(tilePx()).toBe('46px');
  });

  it('keeps the game it is in the middle of when the window changes', () => {
    save(['1', 'H', 'H', 'H', 'H', 'H', 'H', 'H', 'H'], 9000);
    resizeTo(1024, 768);
    render(<App />);

    resizeTo(380, 820);

    // turning a phone sideways must not reshuffle the board
    expect(screen.getAllByLabelText(/row \d+, column \d+/)).toHaveLength(9);
    expect(screen.getByLabelText('row 1, column 1').textContent).toBe('1');
    expect(screen.getByText('Time: 0:09')).toBeTruthy();
  });

  it('flags by touch, with no right button to press', () => {
    vi.useFakeTimers();
    save(STARTED);
    render(<App />);

    holdTile('row 1, column 1');

    expect(screen.getByLabelText('row 1, column 1').textContent).toContain('🚩');
  });

  it('is safe on an opening dig made by touch', () => {
    vi.useFakeTimers();
    render(<App />);

    const tile = screen.getAllByLabelText(/row \d+, column \d+/)[0];
    fireEvent.pointerDown(tile, { pointerType: 'touch' });
    act(() => {
      vi.advanceTimersByTime(80);
    });
    fireEvent.pointerUp(tile);
    fireEvent.click(tile);

    expect(screen.queryByText('Boom.')).toBeNull();
  });

  it('tells a mouse about right-click', () => {
    render(<App />);

    expect(screen.getByText('Click to dig · right-click to flag')).toBeTruthy();
  });

  it('tells a touchscreen to hold instead, since it has no right button', () => {
    stubCoarsePointer(true);

    render(<App />);

    expect(screen.getByText('Tap to dig · hold to flag')).toBeTruthy();
  });

  it('follows a device that gains or loses its pointer', () => {
    const pointer = stubCoarsePointer(true);
    render(<App />);

    pointer.change(false);

    expect(screen.getByText('Click to dig · right-click to flag')).toBeTruthy();
  });

  it('never loses on the first click of a fresh board', () => {
    render(<App />);

    fireEvent.click(screen.getAllByLabelText(/row \d+, column \d+/)[0]);

    expect(screen.queryByText('Boom.')).toBeNull();
  });
});
