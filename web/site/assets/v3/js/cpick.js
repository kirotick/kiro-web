// First visit: a card asks which country the business is in (owner request 17 Dec 2026).
// Six countries open their own page; "Others" (red words) keeps the visitor on the main site.
// Asked on every visit (owner request 17 Dec 2026, 09:55): the choice lasts for this visit only (sessionStorage), so
// the visitor is not asked again on each page, but a new visit asks again with the last choice already highlighted
// (localStorage, 'kiro-country-last'). Opening a country page counts as choosing it for this visit.
// "Change country" in the footer opens the card again. The app, sign-in, the LUX shop, the privacy policy and the
// delete-account page never show it.
const KEY = 'kiro-country';
const LAST = 'kiro-country-last';
const SLUGS = ['india', 'uae', 'uk', 'usa', 'canada', 'australia'];
function load() { try {
    return window.sessionStorage.getItem(KEY);
}
catch {
    return null;
} }
function last() { try {
    return window.localStorage.getItem(LAST);
}
catch {
    return null;
} }
function save(v) {
    try {
        window.sessionStorage.setItem(KEY, v);
    }
    catch { /* private mode: ask again */ }
    try {
        window.localStorage.setItem(LAST, v);
    }
    catch { /* not kept: fine */ }
}
// Start the home printer again from its first bill (its animations were paused while the card was up).
function restartPrinter() {
    document.querySelectorAll('.lh-print *').forEach((el) => { el.style.animation = 'none'; });
    void document.body.offsetWidth;
    document.querySelectorAll('.lh-print *').forEach((el) => { el.style.animation = ''; });
}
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
    // The privacy and delete-account pages are opened from the app stores and the app: no country card there.
    const skip = SLUGS.includes(page) || page === 'login' || page === 'privacy' || page === 'delete-account' || /\/(app|lux)\//.test(path);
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
        back = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        box.hidden = false;
        document.documentElement.classList.add('cpick-on');
        document.addEventListener('keydown', onKey);
        // Last visit's choice gets a small "Last time" mark; the page itself takes focus, so no flag looks pre-selected.
        const cur = load() || last();
        box.querySelectorAll('[data-cpick-slug]').forEach((a) => a.classList.toggle('is-last', !!cur && a.dataset['cpickSlug'] === cur));
        card === null || card === void 0 ? void 0 : card.focus();
    };
    const close = () => {
        box.hidden = true;
        document.documentElement.classList.remove('cpick-on');
        document.removeEventListener('keydown', onKey);
        if (back)
            back.focus();
    };
    // Picking a country keeps the visitor where they started (owner request 17 Dec 2026, 10:00): the home page (or the
    // page they were on) reloads at the top, in that country's money and words. The links still open the country page
    // when JavaScript is off.
    // No flash (owner, 17 Dec 2026, screen recording): the card stays on screen until the page has changed, so the half-
    // printed bill behind it never shows and then jumps. If nothing on the page changes (India, the page's own words, on
    // the first choice), there is no reload at all: the card closes and the printer starts from the first bill.
    const applied = () => document.documentElement.getAttribute('data-country');
    const choose = (v) => {
        const before = applied();
        save(v);
        const onCountryPage = SLUGS.includes(page);
        try {
            window.history.scrollRestoration = 'manual';
            window.scrollTo(0, 0);
        }
        catch { /* old browser */ }
        if (!onCountryPage && !before && v === 'india') {
            close();
            restartPrinter();
            return;
        }
        box.classList.add('is-leaving');
        if (onCountryPage)
            window.location.href = 'index.html';
        else
            window.location.reload();
    };
    box.querySelectorAll('[data-cpick-slug]').forEach((a) => {
        a.addEventListener('click', (e) => { e.preventDefault(); choose(a.dataset['cpickSlug'] || ''); });
    });
    (_a = box.querySelector('[data-cpick-other]')) === null || _a === void 0 ? void 0 : _a.addEventListener('click', () => choose('other'));
    document.querySelectorAll('[data-cpick-open]').forEach((b) => b.addEventListener('click', open));
    if (!load() && !skip)
        open();
}
