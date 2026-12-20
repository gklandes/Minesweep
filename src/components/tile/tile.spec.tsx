import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import Tile from './tile';

describe('Tile', () => {
  it('shows a blank face for a hidden tile', () => {
    const { container } = render(<Tile value="H" />);

    expect(container.textContent).toBe('\u00a0');
  });

  it('shows a blank face for a tile with no adjacent mines', () => {
    const { container } = render(<Tile value="0" />);

    expect(container.textContent).toBe('\u00a0');
  });

  it('shows a flag', () => {
    const { getByLabelText } = render(<Tile value="F" />);

    expect(getByLabelText('flag').textContent).toBe('🚩');
  });

  it('shows a mine', () => {
    const { getByLabelText } = render(<Tile value="B" />);

    expect(getByLabelText('mine').textContent).toBe('💣');
  });

  it('shows the adjacent mine count', () => {
    const { container } = render(<Tile value="3" />);

    expect(container.textContent).toBe('3');
  });
});
