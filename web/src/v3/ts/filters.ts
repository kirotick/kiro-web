// Blog topic buttons: show only the guides in the pressed topic.
export function initBlogFilters(): void {
  const group = document.querySelector<HTMLElement>('[data-blog-filters]');
  const posts = Array.from(document.querySelectorAll<HTMLElement>('[data-blog-posts] [data-cat]'));
  const empty = document.querySelector<HTMLElement>('[data-blog-empty]');
  if (!group) return;
  const buttons = Array.from(group.querySelectorAll<HTMLButtonElement>('button[data-cat]'));
  buttons.forEach((b) => b.addEventListener('click', () => {
    const cat = b.dataset.cat || 'All';
    buttons.forEach((o) => o.setAttribute('aria-pressed', String(o === b)));
    let shown = 0;
    posts.forEach((p) => { const on = cat === 'All' || p.dataset.cat === cat; p.hidden = !on; if (on) shown++; });
    if (empty) empty.hidden = shown > 0;
  }));
}
