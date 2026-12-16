// Tabs (Sign in page): click or use the arrow keys; only the chosen panel shows.
export function initTabs() {
    document.querySelectorAll('[data-tabs]').forEach((list) => {
        const tabs = Array.from(list.querySelectorAll('[role="tab"]'));
        const pick = (t, focus) => {
            tabs.forEach((o) => {
                const on = o === t;
                o.setAttribute('aria-selected', String(on));
                o.tabIndex = on ? 0 : -1;
                const panel = document.getElementById(o.getAttribute('aria-controls') || '');
                if (panel)
                    panel.hidden = !on;
            });
            if (focus)
                t.focus();
        };
        tabs.forEach((t, i) => {
            t.addEventListener('click', () => pick(t, false));
            t.addEventListener('keydown', (e) => {
                if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft')
                    return;
                e.preventDefault();
                pick(tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length], true);
            });
        });
    });
}
