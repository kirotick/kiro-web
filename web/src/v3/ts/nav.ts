// Phone menu: opens with the Menu button, closes with Escape, a link tap, or a tap outside.
export function initNav(): void {
  const btn = document.querySelector<HTMLButtonElement>('[data-nav-toggle]');
  const panel = document.getElementById('site-nav');
  if (!btn || !panel) return;
  const set = (open: boolean): void => {
    btn.setAttribute('aria-expanded', String(open));
    document.documentElement.classList.toggle('nav-open', open);
  };
  btn.addEventListener('click', () => set(btn.getAttribute('aria-expanded') !== 'true'));
  panel.addEventListener('click', (e) => { if ((e.target as Element).closest('a')) set(false); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && btn.getAttribute('aria-expanded') === 'true') { set(false); btn.focus(); }
  });
  document.addEventListener('click', (e) => {
    const t = e.target as Node;
    if (btn.getAttribute('aria-expanded') === 'true' && !panel.contains(t) && !btn.contains(t)) set(false);
  });
  matchMedia('(min-width: 960px)').addEventListener('change', (m) => { if (m.matches) set(false); });
}
