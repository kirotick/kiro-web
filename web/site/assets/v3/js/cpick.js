// First visit: a card asks which country the business is in (owner request 17 Dec 2026).
// Six countries open their own page; "Others" (red words) keeps the visitor on the main site.
// The choice is kept on this device (localStorage), so the card shows once. Visiting a country page counts as
// choosing it. "Change country" in the footer opens the card again. The app, sign-in and the LUX shop never show it.
const KEY = 'kiro-country';
const SLUGS = ['india', 'uae', 'uk', 'usa', 'canada', 'australia'];
function load() { try {
    return window.localStorage.getItem(KEY);
}
catch {
    return null;
} }
function save(v) { try {
    window.localStorage.setItem(KEY, v);
}
catch { /* private mode: ask again next time */ } }
export function initCountryPick() {
    var _a;
    const box = document.querySelector('[data-cpick]');
    if (!box)
        return;
    const card = box.querySelector('.cpick-card');
    const path = window.location.pathname;
    const page = (path.split('/').pop() || '').replace(/\.html$/, '');
    if (SLUGS.includes(page))
        save(page);
    const skip = SLUGS.includes(page) || page === 'login' || /\/(app|lux)\//.test(path);
    let back = null;
    const focusables = () => Array.from(box.querySelectorAll('a[href], button'));
    const onKey = (e) => {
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
    };
    const open = () => {
        var _a;
        back = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        box.hidden = false;
        document.documentElement.classList.add('cpick-on');
        document.addEventListener('keydown', onKey);
        const cur = load(), pick = cur ? box.querySelector('[data-cpick-slug="' + cur + '"]') : null;
        (_a = (pick || focusables()[0] || card)) === null || _a === void 0 ? void 0 : _a.focus();
    };
    const close = () => {
        box.hidden = true;
        document.documentElement.classList.remove('cpick-on');
        document.removeEventListener('keydown', onKey);
        if (back)
            back.focus();
    };
    box.querySelectorAll('[data-cpick-slug]').forEach((a) => {
        a.addEventListener('click', () => { save(a.dataset['cpickSlug'] || ''); });
    });
    (_a = box.querySelector('[data-cpick-other]')) === null || _a === void 0 ? void 0 : _a.addEventListener('click', () => { save('other'); close(); window.location.reload(); });
    document.querySelectorAll('[data-cpick-open]').forEach((b) => b.addEventListener('click', open));
    if (!load() && !skip)
        open();
}
