// The two layout breakpoints (PLAN.md Prompt 13, CLAUDE.md Section 6). Phone is under 640 px, tablet is 640 to 1023 px,
// laptop is 1024 px and wider. The CSS media queries use the same two numbers; nothing sniffs the device.
export const BREAKPOINTS = Object.freeze({ tablet: 640, laptop: 1024 });

/** Which layout a viewport width gets: 'phone', 'tablet' or 'laptop'. */
export function layoutFor(width) {
  if (width >= BREAKPOINTS.laptop) return 'laptop';
  if (width >= BREAKPOINTS.tablet) return 'tablet';
  return 'phone';
}
