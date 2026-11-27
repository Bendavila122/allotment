/** Screen-space labels: DOM elements in the HUD, positioned each frame from 3D anchors (no per-label React roots). */
export const labels = new Map<string, { el: HTMLElement; anchor: [number, number, number] }>();
