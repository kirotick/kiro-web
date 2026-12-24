// Delete account page (App Store and Google Play rules, 24 Dec 2026): sends the request to KIRO's server
// (Supabase function web_request_account_deletion, kiro-database 0016) with the public key only.
// If the server cannot be reached, the visitor is offered email with the request already written.
import { clean } from './forms.js';
const API = 'https://smpqzjflsmtwkprrrbdw.supabase.co/rest/v1/rpc/web_request_account_deletion';
const KEY = 'sb_publishable_5F9muO5Sx_1090cdYTC5bQ_LtVHwJzc'; // public key, safe in a browser
/** A message for the visitor in plain words (anything else, such as no internet, offers email instead). */
class Plain extends Error {
}
export function normContact(x) {
    const v = x.trim().toLowerCase();
    if (/^[+0-9 ()-]{10,20}$/.test(v)) {
        let d = v.replace(/[^0-9]/g, '');
        if (d.length === 12 && d.startsWith('91'))
            d = d.slice(2);
        else if (d.length === 11 && d.startsWith('0'))
            d = d.slice(1);
        return d;
    }
    return v;
}
export function contactOk(v) { return /^[6-9][0-9]{9}$/.test(v) || /^[^\s@]{1,64}@[^\s@]+\.[^\s@]{2,}$/.test(v); }
export function initDeletion() {
    const form = document.querySelector('form[data-del]');
    const done = document.querySelector('[data-del-done]');
    if (!form || !done)
        return;
    const el = (id) => document.getElementById(id);
    const err = (id, msg) => {
        el('e-' + id).textContent = msg;
        const input = id === 'del' ? null : el('d-' + id);
        if (input) {
            if (msg)
                input.setAttribute('aria-invalid', 'true');
            else
                input.removeAttribute('aria-invalid');
        }
    };
    const btn = form.querySelector('[data-del-send]');
    form.addEventListener('submit', (ev) => {
        ev.preventDefault();
        const contact = normContact(clean(el('d-contact').value, 120));
        const shop = clean(el('d-shop').value, 20).toUpperCase();
        const reason = clean(el('d-reason').value, 300);
        err('contact', contactOk(contact) ? '' : 'Type the 10 digit mobile number or the email you use with KIRO.');
        err('shop', !shop || /^KR-[A-Z]{2}-[0-9]{5,}$/.test(shop) ? '' : 'The shop number looks like KR-IN-00001. Leave it empty if you do not know it.');
        err('del', '');
        if (!contactOk(contact)) {
            el('d-contact').focus();
            return;
        }
        if (shop && !/^KR-[A-Z]{2}-[0-9]{5,}$/.test(shop)) {
            el('d-shop').focus();
            return;
        }
        btn.disabled = true;
        btn.textContent = 'Sending…';
        fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: KEY, Authorization: 'Bearer ' + KEY },
            body: JSON.stringify({ p_contact: contact, p_shop_no: shop || null, p_reason: reason || null }) })
            .then((r) => r.json().catch(() => ({})).then((j) => ({ ok: r.ok, j })))
            .then(({ ok, j }) => {
            if (!ok) {
                const m = String(j.message || '');
                if (m.startsWith('too_many'))
                    throw new Plain('We already have your request from today. We will contact you.');
                if (m.startsWith('invalid_input'))
                    throw new Plain(m.replace(/^invalid_input:\s*/, '').replace(/^./, (c) => c.toUpperCase()) + '.');
                throw new Error('server');
            }
            done.querySelector('[data-del-ref]').textContent = String(j.ref || '');
            form.hidden = true;
            done.hidden = false;
            done.focus();
        })
            .catch((e) => {
            const mail = 'mailto:kirotick@gmail.com?subject=' + encodeURIComponent('Delete my KIRO account') + '&body=' +
                encodeURIComponent('Please delete my KIRO account.\nMobile or email: ' + contact + '\nShop number: ' + (shop || 'not known') + (reason ? '\nNote: ' + reason : ''));
            const out = el('e-del');
            out.textContent = '';
            if (e instanceof Plain) {
                out.textContent = e.message;
                return;
            }
            out.append('Could not send right now. ');
            const a = document.createElement('a');
            a.href = mail;
            a.textContent = 'Send it by email instead';
            out.append(a, '.');
        })
            .finally(() => { btn.disabled = false; btn.textContent = 'Send delete request'; });
    });
    done.tabIndex = -1;
}
