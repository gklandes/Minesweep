export type GameStatus = 'init' | 'active' | 'won' | 'lost';

export interface GameData {
  rows: number;
  cols: number;
  status?: GameStatus;
  field?: string[];
  state?: string[];
  time?: number | null;
}

/** Share of tiles that get a mine. */
const MINE_DENSITY = 0.1;

/**
 * Board model and rules for Minesweep.
 *
 * Tiles are single-character strings, the same encoding the original Angular
 * implementation used:
 *   field  'B' for a mine, otherwise the adjacent-mine count as a digit
 *   state  'H' hidden, 'F' flagged, otherwise the revealed field value
 */
export class Game {
  rows = 8;
  cols = 8;
  status: GameStatus = 'init';
  field: string[] = [];
  state: string[] = [];
  time: number | null = null;

  constructor(data?: GameData) {
    if (data) {
      Object.assign(this, data);
    }
    if (this.field.length !== this.rows * this.cols) {
      this.initField();
    }
  }

  initField(): void {
    this.field = new Array(this.rows * this.cols);
    this.state = new Array(this.field.length).fill('H');

    // lay the mines
    for (let i = 0; i < this.field.length; i++) {
      this.field[i] = Math.random() < MINE_DENSITY ? 'B' : '';
    }

    this.countAdjacent();
  }

  /** Uncover a tile. `fromUser` distinguishes a click from the flood-fill. */
  dig(r: number, c: number, fromUser = false): void {
    const i = r * this.cols + c;

    // reject clicks on a flag, or anything once the game is over
    if ((fromUser && this.state[i] === 'F') || this.status !== 'active') {
      return;
    }

    // the opening move can never be a mine
    if (fromUser && !this.hasOpened()) {
      this.ensureSafeStart(i);
    }

    const val = this.field[i];
    this.state[i] = val;

    if (val === 'B') {
      this.booom();
    } else if (this.isWin()) {
      this.status = 'won';
    } else if (val === '0') {
      this.explore(i);
    }
  }

  /** Toggle a flag between hidden and flagged. */
  flag(r: number, c: number): void {
    // no flags after the game
    if (this.status !== 'active') {
      return;
    }

    const i = r * this.cols + c;
    const s = this.state[i];

    // you can't flag an opened tile
    if (s === 'H' || s === 'F') {
      this.state[i] = s === 'H' ? 'F' : 'H';
    }

    if (this.isWin()) {
      this.status = 'won';
    }
  }

  /** A copy, so React sees a new object after a move. */
  clone(): Game {
    return new Game({
      rows: this.rows,
      cols: this.cols,
      status: this.status,
      field: [...this.field],
      state: [...this.state],
      time: this.time,
    });
  }

  /** The tiles of row `r`, for rendering. */
  row(r: number): string[] {
    return this.state.slice(r * this.cols, r * this.cols + this.cols);
  }

  /**
   * Won once every tile that is not a mine has been uncovered.
   *
   * The original checked only for leftover 'H' tiles, which meant flagging the
   * whole board counted as a win. Flags are no longer progress.
   */
  private isWin(): boolean {
    for (let i = 0; i < this.field.length; i++) {
      const covered = this.state[i] === 'H' || this.state[i] === 'F';
      if (covered && this.field[i] !== 'B') {
        return false;
      }
    }
    return true;
  }

  private booom(): void {
    for (let i = 0; i < this.field.length; i++) {
      if (this.field[i] === 'B') {
        this.state[i] = 'B';
      }
    }
    this.status = 'lost';
  }

  /** Cascade through the blank region touching `i`. */
  private explore(i: number): void {
    for (const n of this.neighbors(i)) {
      // only step into tiles that are still hidden
      if (this.state[n] !== 'H') {
        continue;
      }
      this.dig(Math.floor(n / this.cols), n % this.cols);
    }
  }

  /** Has any tile been uncovered yet? Flags on their own don't count. */
  private hasOpened(): boolean {
    return this.state.some((s) => s !== 'H' && s !== 'F');
  }

  /**
   * Move mines out of the way of the opening dig.
   *
   * The mines are laid before anyone has clicked, so the first dig would
   * otherwise be a coin toss. Rather than re-deal until the click is safe, the
   * mines sitting in the way are relocated to free tiles elsewhere, which keeps
   * the mine count exactly as dealt.
   *
   * It clears the clicked tile *and its neighbours* where it can, so the dig
   * opens a region instead of a lone number — the same courtesy modern
   * Minesweeper extends. A board too crowded for that falls back to clearing
   * only the tile that was clicked.
   */
  private ensureSafeStart(i: number): void {
    for (const zone of [[i, ...this.neighbors(i)], [i]]) {
      const inZone = new Set(zone);
      const mines = zone.filter((t) => this.field[t] === 'B');

      // already safe; nothing to do
      if (mines.length === 0) {
        return;
      }

      const free: number[] = [];
      for (let t = 0; t < this.field.length; t++) {
        if (!inZone.has(t) && this.field[t] !== 'B') {
          free.push(t);
        }
      }

      // nowhere to put them: try a smaller zone
      if (free.length < mines.length) {
        continue;
      }

      for (const mine of mines) {
        const [pick] = free.splice(Math.floor(Math.random() * free.length), 1);
        this.field[mine] = '';
        this.field[pick] = 'B';
      }

      this.countAdjacent();
      return;
    }
  }

  /** Label every safe tile with the number of mines around it. */
  private countAdjacent(): void {
    for (let i = 0; i < this.field.length; i++) {
      if (this.field[i] === 'B') {
        continue;
      }
      const mines = this.neighbors(i).filter((n) => this.field[n] === 'B');
      this.field[i] = String(mines.length);
    }
  }

  /** Indices of the up-to-8 tiles adjacent to `i`. */
  private neighbors(i: number): number[] {
    const row = Math.floor(i / this.cols);
    const col = i % this.cols;
    const out: number[] = [];

    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) {
          continue;
        }
        const r = row + dr;
        const c = col + dc;
        if (r < 0 || r >= this.rows || c < 0 || c >= this.cols) {
          continue;
        }
        out.push(r * this.cols + c);
      }
    }

    return out;
  }
}
