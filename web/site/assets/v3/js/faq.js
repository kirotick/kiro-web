// FAQ: tapping a question opens its answer and closes the one that was open.
export function initFaq() {
    const qs = Array.from(document.querySelectorAll('[data-faq]'));
    const panelOf = (b) => document.getElementById(b.getAttribute('aria-controls') || '');
    const set = (b, open) => {
        b.setAttribute('aria-expanded', String(open));
        const p = panelOf(b);
        if (p)
            p.hidden = !open;
    };
    qs.forEach((b) => {
        set(b, false);
        b.addEventListener('click', () => {
            const open = b.getAttribute('aria-expanded') !== 'true';
            qs.forEach((o) => { if (o !== b)
                set(o, false); });
            set(b, open);
        });
    });
}
