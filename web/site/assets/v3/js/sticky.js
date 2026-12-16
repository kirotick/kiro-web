// Phone's red "Try free for 3 days" bar (QA 16 Dec 2026: it covered controls on several pages).
// It shows only after the visitor scrolls down a little, and stays hidden while the page's own first-screen
// controls are on screen (Home: the country buttons and the two big buttons; other pages: the hero buttons).
// So it never covers what someone sees when a page opens, and there is always a button to tap after scrolling.
export function initSticky() {
    const bar = document.querySelector('.sticky-cta');
    if (!bar)
        return;
    const leads = Array.from(document.querySelectorAll('.lh-flags, .lh-ctas, main .hero-ctas'));
    const seen = new Set();
    const update = () => { bar.classList.toggle('is-away', seen.size > 0 || window.scrollY < 160); };
    if ('IntersectionObserver' in window && leads.length) {
        const io = new IntersectionObserver((entries) => {
            entries.forEach((e) => { if (e.isIntersecting)
                seen.add(e.target);
            else
                seen.delete(e.target); });
            update();
        }, { threshold: 0 });
        leads.forEach((el) => io.observe(el));
    }
    window.addEventListener('scroll', update, { passive: true });
    update();
}
