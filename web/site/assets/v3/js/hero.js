// The hero: four slides (Billing, Kitchen, Payments, GST). Each changes the colours, the giant word,
// the headline and the bill the machine prints. Turns by itself every 6 s; stops when the visitor
// points at it, focuses it, presses Pause, or has "reduce motion" on (WCAG 2.2.2).
import { SLIDES } from './slides.js';
import { renderReceipt } from './receipt.js';
import { currentPlace, localText, localTax, taxWord } from './l10n.js';
import { countTo, reducedMotion, onMotionChange } from './motion.js';
const TURN_MS = 6000;
function req(root, sel) {
    const el = root.querySelector(sel);
    if (!el)
        throw new Error('KIRO hero: missing ' + sel);
    return el;
}
export function initHero(root) {
    const word = req(root, '[data-hero-word]');
    const lead = req(root, '[data-hero-lead]');
    const tail = req(root, '[data-hero-tail]');
    const sub = req(root, '[data-hero-sub]');
    const amount = req(root, '[data-pos-amount]');
    const status = req(root, '[data-pos-status]');
    const chip = req(root, '[data-hero-chip]');
    const paper = req(root, '[data-receipt]');
    const live = req(root, '[data-hero-live]');
    const pauseBtn = req(root, '[data-hero-pause]');
    const tabs = Array.from(root.querySelectorAll('[data-hero-tab]'));
    const themed = Array.from(document.querySelectorAll('[data-theme-follow]'));
    let index = 0;
    let lastTotal = 0;
    let timer = 0;
    let hovering = false;
    let focused = false;
    let paused = reducedMotion();
    function show(i, announce) {
        index = (i + SLIDES.length) % SLIDES.length;
        const s = SLIDES[index];
        root.dataset.theme = s.theme;
        for (const el of themed)
            el.dataset.theme = s.theme;
        const p = currentPlace();
        word.textContent = !p ? s.word : s.word === 'UPI' ? 'PAY' : s.word === 'GST' ? taxWord(p) : s.word;
        lead.textContent = p && s.theme === 'gst' ? taxWord(p) === 'TAX' ? 'Tax,' : taxWord(p) + ',' : localText(s.lead);
        tail.textContent = localText(s.tail);
        sub.textContent = localText(s.sub);
        status.textContent = p && s.theme === 'gst' ? localTax(p, 10000).rows.map((r) => r[0]).join(' + ') + (p.taxMode === 'incl' ? '' : ' added') : localText(s.status);
        chip.textContent = localText(s.chip);
        // Re-start the print animation: remove the class, force a layout, add it back.
        paper.classList.remove('is-printing');
        const bill = renderReceipt(paper, s);
        void paper.offsetWidth;
        paper.classList.add('is-printing');
        countTo(amount, lastTotal, bill.totalPaise, bill.fmt); // same format as the printed total
        lastTotal = bill.totalPaise;
        tabs.forEach((t, n) => {
            t.setAttribute('aria-selected', String(n === index));
            t.tabIndex = n === index ? 0 : -1;
        });
        if (announce)
            live.textContent = `${localText(s.tab)}: ${lead.textContent} ${tail.textContent}`;
    }
    function schedule() {
        clearTimeout(timer);
        if (paused || hovering || focused || document.hidden)
            return;
        timer = window.setTimeout(() => { show(index + 1, false); schedule(); }, TURN_MS);
    }
    function setPaused(p) {
        paused = p;
        pauseBtn.setAttribute('aria-pressed', String(p));
        pauseBtn.querySelector('span').textContent = p ? 'Play' : 'Pause';
        root.classList.toggle('is-paused', p);
        schedule();
    }
    tabs.forEach((t, n) => {
        t.addEventListener('click', () => { show(n, true); schedule(); });
        t.addEventListener('keydown', (e) => {
            const k = e.key;
            if (k !== 'ArrowRight' && k !== 'ArrowLeft' && k !== 'Home' && k !== 'End')
                return;
            e.preventDefault();
            const next = k === 'Home' ? 0 : k === 'End' ? tabs.length - 1 : index + (k === 'ArrowRight' ? 1 : -1);
            show(next, true);
            tabs[index].focus();
        });
    });
    pauseBtn.addEventListener('click', () => setPaused(!paused));
    root.addEventListener('pointerenter', () => { hovering = true; schedule(); });
    root.addEventListener('pointerleave', () => { hovering = false; schedule(); });
    root.addEventListener('focusin', () => { focused = true; schedule(); });
    root.addEventListener('focusout', (e) => { if (!root.contains(e.relatedTarget)) {
        focused = false;
        schedule();
    } });
    document.addEventListener('visibilitychange', schedule);
    onMotionChange((r) => setPaused(r));
    show(0, false);
    setPaused(paused);
}
