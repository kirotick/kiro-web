// Contact form: checks every answer in plain words, then opens WhatsApp to KIRO with the details.
// Nothing is sent to a server, so there is nothing for spammers to flood. Every answer is cleaned and length-limited.
const WA = 'https://wa.me/919948966018?text=';
/** Removes control characters and angle brackets, joins spaces, cuts to a safe length. */
export function clean(x, max) {
    return String(x !== null && x !== void 0 ? x : '').replace(/[\u0000-\u001F\u007F<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
}
export function initContact() {
    var _a;
    const form = document.querySelector('form[data-contact]');
    const done = document.querySelector('[data-contact-done]');
    if (!form || !done)
        return;
    const val = (id) => document.getElementById(id).value;
    const setErr = (id, msg) => {
        const input = document.getElementById('f-' + id);
        const out = document.getElementById('e-' + id);
        out.textContent = msg;
        if (msg)
            input.setAttribute('aria-invalid', 'true');
        else
            input.removeAttribute('aria-invalid');
    };
    form.addEventListener('submit', (ev) => {
        ev.preventDefault();
        const v = { name: clean(val('f-name'), 60), phone: clean(val('f-phone'), 10), shop: clean(val('f-shop'), 80),
            type: clean(val('f-type'), 40), state: clean(val('f-state'), 40), plan: clean(val('f-plan'), 40) };
        const errs = {
            name: v.name ? '' : 'Please type your name.',
            phone: /^[6-9][0-9]{9}$/.test(v.phone) ? '' : 'Type a 10 digit mobile number that starts with 6 to 9.',
            shop: v.shop ? '' : 'Please type your shop’s name.',
            type: v.type ? '' : 'Choose the type of business.',
            state: v.state ? '' : 'Choose your state.',
        };
        let first = '';
        for (const k of Object.keys(errs)) {
            setErr(k, errs[k]);
            if (errs[k] && !first)
                first = k;
        }
        if (first) {
            document.getElementById('f-' + first).focus();
            return;
        }
        const msg = `Hi KIRO, please call me about a demo.\nName: ${v.name}\nMobile: +91 ${v.phone}\nShop: ${v.shop}\nType: ${v.type}\nState: ${v.state}\nOutlets: ${v.plan}`;
        window.open(WA + encodeURIComponent(msg), '_blank', 'noopener');
        done.querySelector('[data-done-name]').textContent = v.name;
        done.querySelector('[data-done-shop]').textContent = v.shop;
        done.querySelector('[data-done-phone]').textContent = '+91 ' + v.phone;
        form.hidden = true;
        done.hidden = false;
        done.querySelector('h2').tabIndex = -1;
        done.querySelector('h2').focus();
    });
    (_a = done.querySelector('[data-contact-again]')) === null || _a === void 0 ? void 0 : _a.addEventListener('click', () => {
        form.reset();
        done.hidden = true;
        form.hidden = false;
        document.getElementById('f-name').focus();
    });
}
