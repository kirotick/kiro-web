// Phone menu (full screen, like a native app): opens from the ☰ button, closes with ✕, Escape or a link tap.
// Focus moves into the menu and back to ☰ when it closes; the page behind cannot scroll while it is open.
export function initNav() {
    const btn = document.querySelector('[data-nav-toggle]');
    const menu = document.getElementById('site-menu');
    const close = document.querySelector('[data-nav-close]');
    if (!btn || !menu)
        return;
    const focusables = () => Array.from(menu.querySelectorAll('a[href], button, summary')).filter((el) => el.offsetParent !== null);
    const set = (open) => {
        var _a;
        btn.setAttribute('aria-expanded', String(open));
        menu.hidden = !open;
        document.documentElement.classList.toggle('nav-open', open);
        if (open)
            (_a = (close || focusables()[0])) === null || _a === void 0 ? void 0 : _a.focus();
        else
            btn.focus();
    };
    btn.addEventListener('click', () => set(true));
    close === null || close === void 0 ? void 0 : close.addEventListener('click', () => set(false));
    menu.addEventListener('click', (e) => { if (e.target.closest('a'))
        set(false); });
    document.addEventListener('keydown', (e) => {
        if (menu.hidden)
            return;
        if (e.key === 'Escape') {
            set(false);
            return;
        }
        if (e.key !== 'Tab')
            return;
        const f = focusables();
        if (!f.length)
            return;
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) {
            e.preventDefault();
            last.focus();
        }
        else if (!e.shiftKey && document.activeElement === last) {
            e.preventDefault();
            first.focus();
        }
    });
    matchMedia('(min-width: 960px)').addEventListener('change', (m) => { if (m.matches && !menu.hidden)
        set(false); });
}
