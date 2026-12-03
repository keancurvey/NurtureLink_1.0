import { useSyncExternalStore } from 'react';
import { BREAKPOINTS, layoutFor } from '../../lib/layout.js';

const queries = Object.values(BREAKPOINTS).map((width) => `(min-width: ${width}px)`);

function subscribe(onChange) {
  const lists = queries.map((query) => window.matchMedia(query));
  lists.forEach((list) => list.addEventListener('change', onChange));
  return () => lists.forEach((list) => list.removeEventListener('change', onChange));
}

// Read from the same media queries the CSS uses, so a script and a style rule never disagree about the layout.
function snapshot() {
  if (window.matchMedia(`(min-width: ${BREAKPOINTS.laptop}px)`).matches) return layoutFor(BREAKPOINTS.laptop);
  if (window.matchMedia(`(min-width: ${BREAKPOINTS.tablet}px)`).matches) return layoutFor(BREAKPOINTS.tablet);
  return layoutFor(0);
}

/** 'phone', 'tablet' or 'laptop' now, and again whenever a rotation or a resize crosses 640 or 1024 px. */
export function useLayout() {
  return useSyncExternalStore(subscribe, snapshot, () => 'phone');
}
