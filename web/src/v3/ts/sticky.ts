// Phone's red "Try free for 3 days" bar: hidden only while the first screen's own buttons are on screen,
// so every phone, even a very small one, always has a button to tap.
export function initSticky(): void {
  const bar = document.querySelector<HTMLElement>('.sticky-cta');
  const lead = document.querySelector<HTMLElement>('.lh-ctas');
  if (!bar || !lead || !('IntersectionObserver' in window)) return;
  const io = new IntersectionObserver(([e]) => { bar.classList.toggle('is-away', !!e && e.isIntersecting); }, { threshold: 0.6 });
  io.observe(lead);
}
