import { useEffect, useState } from 'react';

/** Matches a device whose main pointer is a fingertip rather than a cursor. */
const COARSE = '(pointer: coarse)';

function coarseNow(): boolean {
  // anything without media queries at all is taken to have a mouse
  return window.matchMedia?.(COARSE).matches ?? false;
}

/**
 * Whether the player is using a finger.
 *
 * Only used to word the hint: telling someone on a phone to right-click is
 * no help. A device can gain or lose a pointer — a tablet with a keyboard
 * case — so this follows the query rather than reading it once.
 */
export function useCoarsePointer(): boolean {
  const [coarse, setCoarse] = useState(coarseNow);

  useEffect(() => {
    const query = window.matchMedia?.(COARSE);
    if (!query) {
      return;
    }

    const update = () => setCoarse(query.matches);
    query.addEventListener('change', update);
    update();

    return () => query.removeEventListener('change', update);
  }, []);

  return coarse;
}
