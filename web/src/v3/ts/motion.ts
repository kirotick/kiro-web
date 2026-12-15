// One place that knows whether the visitor asked for less motion.
const query = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;

export function reducedMotion(): boolean {
  return !!query && query.matches;
}

export function onMotionChange(fn: (reduced: boolean) => void): void {
  if (query) query.addEventListener('change', () => fn(query.matches));
}

/** Counts a number up on the machine's screen. Jumps straight to the end when motion is reduced. */
export function countTo(el: HTMLElement, from: number, to: number, format: (n: number) => string, ms = 900): void {
  const prior = Number(el.dataset.anim || 0);
  if (prior) cancelAnimationFrame(prior);
  if (reducedMotion() || from === to) { el.textContent = format(to); return; }
  const start = performance.now();
  const step = (now: number): void => {
    // A frame's timestamp can be slightly earlier than `start`; clamp so the figure never goes below zero.
    const t = Math.min(1, Math.max(0, (now - start) / ms));
    const eased = 1 - Math.pow(1 - t, 3);
    // Whole rupees while counting, exact paise at the end, so the last figure always matches the bill.
    el.textContent = t < 1 ? format(Math.round((from + (to - from) * eased) / 100) * 100) : format(to);
    if (t < 1) el.dataset.anim = String(requestAnimationFrame(step));
    else delete el.dataset.anim;
  };
  el.dataset.anim = String(requestAnimationFrame(step));
}
