export interface TileProps {
  /** A single tile from `Game.state`. */
  value: string;
}

/** Renders one tile's face: blank, flag, mine, or its adjacent-mine count. */
export function Tile({ value }: TileProps) {
  switch (value) {
    case 'H':
    case '0':
      return <span>&nbsp;</span>;
    case 'F':
      return (
        <span role="img" aria-label="flag">
          🚩
        </span>
      );
    case 'B':
      return (
        <span role="img" aria-label="mine">
          💣
        </span>
      );
    case 'W':
      return (
        <span className="animate-pulse" role="img" aria-label="flag">
          🚩
        </span>
      );
    default:
      return <span>{value}</span>;
  }
}

export default Tile;
