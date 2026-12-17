// The website speaks the visitor's country (owner request 17 Dec 2026).
// The pages are written for India (and stay that way for search engines and without JavaScript). When the visitor
// has picked another country (the first-visit card, or by opening a country page), this swaps, on every page:
//   prices and currency, the country's name, and local words: GST → VAT or sales tax, GSTIN → TRN/VAT number/ABN,
//   UPI → card and tap to pay, udhar → credit tabs, Zomato and Swiggy → the country's delivery apps, CA → accountant.
// Country pages are already written for their country and are left alone. Sample bills (the printer and the
// machine) and the blog's India GST guides are left alone too. Only text is changed (textContent), never markup.
import { PLACES } from './l10n-data.js';
const KEY = 'kiro-country';
const SKIP = '.cpick, .lh-print, .hero-stage, .country, [data-blog-posts], [data-blog-filters], [data-l10n-skip], .pay-in, script, style, noscript';
const COUNTRY_PAGES = ['india', 'uae', 'uk', 'usa', 'canada', 'australia'];
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
function rules(p) {
    const before = 'before any local taxes';
    return [
        // whole sentences first
        [/One payment a year per business, with 18% GST already included\./g, 'One payment a year per business. Prices are ' + before + '.'],
        [/one payment a year per business, 18% GST included\./g, 'one payment a year per business, ' + before + '.'],
        [/Is GST included in the price\?/g, 'Are taxes included in the price?'],
        [/Is GST included\?/g, 'Are taxes included?'],
        [/Yes\. ₹9,999 and ₹24,999 already include 18% GST\./g, 'No. ' + p.basic + ' and ' + p.pro + ' are ' + before + '.'],
        [/Yes\. Basic is ₹8,474[^]*?= ₹7,999\./g, 'No. Basic is ' + p.basic + ', Pro is ' + p.pro + ' and each extra outlet on Custom is ' + p.outlet + ', all ' + before + '.'],
        [/Does UPI money go to my own account\?/g, 'Does card money go to my own account?'],
        [/Yes\. In-shop UPI goes to your own UPI ID\. Online payments go to your own Razorpay account\./g, 'Yes. Card payments go to your own card machine or payment account.'],
        [/Prices in rupees, for India\. Outside India\? See prices for\s*/g, 'Prices in ' + p.priceIn + ', for ' + p.the + '. See prices by country: '],
        [/,?\s*(with\s+)?18% GST (already )?included/g, ', ' + before],
        [/Made in India for Indian shops/g, 'Made for food businesses in ' + p.the],
        // the country's name
        [/across India/g, 'across ' + p.the],
        [/for Indian restaurants and cafés/g, 'for restaurants and cafés in ' + p.the],
        [/written for Indian restaurants, cafés and sweet shops/g, 'written for restaurants, cafés and bakeries in ' + p.the],
        [/Indian restaurants and cafés/g, 'restaurants and cafés in ' + p.the],
        [/Indian food businesses/g, 'food businesses in ' + p.the],
        [/the kitchens of India/g, 'the kitchens of ' + p.the],
        // money
        [/₹32,998/g, p.twoOutlets], [/₹24,999/g, p.pro], [/₹9,999/g, p.basic], [/₹7,999/g, p.outlet], [/₹0\b/g, p.zero],
        [/\brupees\b/g, p.priceIn],
        // how people pay
        [/UPI, cash, card and udhar/g, 'card, cash, tap to pay and credit tabs'],
        [/UPI, cash, card or udhar/g, 'card, cash, tap to pay or credit tabs'],
        [/Cash, UPI, card and udhar/g, 'Cash, card, tap to pay and credit tabs'],
        [/UPI, cash and card/g, 'card, cash and tap to pay'],
        [/Cash, UPI, card/g, 'Cash, card, tap to pay'],
        [/cash, UPI or card/g, 'cash, card or tap to pay'],
        [/Paid by UPI/g, 'Paid by card'],
        [/UPI paid/g, 'Card paid'],
        [/\bUPI\b/g, 'card'],
        [/credit book \(udhar\)/g, 'credit book'],
        [/Credit \(udhar\)/g, 'Credit tabs'],
        [/Udhar sorted/g, 'Tabs sorted'],
        [/\bUdhar\b/g, 'Credit tabs'],
        [/\budhar\b/g, 'credit tabs'],
        // tax
        [/\bGSTIN\b/g, p.taxId],
        [/HSN code/g, 'tax code'],
        [/CGST and SGST/g, p.taxLines],
        [/(^|[.!?]\s+|\n\s*)GST\b/g, (_m, a) => a + cap(p.tax)],
        [/\bGST\b/g, p.tax],
        // delivery apps and the accountant
        [/Zomato and Swiggy/g, p.apps], [/Swiggy and Zomato/g, p.apps], [/Zomato, Swiggy/g, p.apps],
        [/for your CA\b/g, 'for your accountant'], [/your CA calls/g, 'your accountant calls'],
        [/Every rupee/g, 'Every ' + p.unit], [/in paise, never rounded twice/g, 'to the last coin, never rounded twice'],
        // any other rupee sign (pictures of amounts)
        [/₹\s?/g, /[A-Z]$/.test(p.word) ? p.word + ' ' : p.word],
    ];
}
function swap(text, list) {
    let t = text;
    for (const [re, to] of list)
        t = typeof to === 'string' ? t.replace(re, to) : t.replace(re, to);
    return t;
}
export function chosenCountry() { try {
    return window.sessionStorage.getItem(KEY);
}
catch {
    return null;
} } // this visit's choice (see cpick.ts)
/** The country the visitor picked, or null for India (and on country pages, which are already written for one country). */
export function currentPlace() {
    const slug = chosenCountry();
    const page = (window.location.pathname.split('/').pop() || '').replace(/\.html$/, '');
    if (!slug || slug === 'india' || COUNTRY_PAGES.includes(page))
        return null;
    return PLACES[slug] || null;
}
let cachedRules = null;
/** Any sentence in the visitor's country's words (unchanged for India). */
export function localText(text) {
    const p = currentPlace();
    if (!p)
        return text;
    if (!cachedRules)
        cachedRules = rules(p);
    return swap(text, cachedRules);
}
// ----- sample bills in local money (whole cents, never floats in the sums) -----
/** A rupee sample price (paise) as a local menu price in cents: × k, rounded to the nearest 0.50. */
export function localPrice(p, inrPaise) { return Math.max(50, Math.round((inrPaise * p.k) / 50) * 50); }
const CENTS = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const WHOLE = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
export function money(p, cents, withCents = true) {
    const sym = /[A-Z]$/.test(p.word) ? p.word + ' ' : p.word;
    return sym + (withCents || cents % 100 !== 0 ? CENTS.format(cents / 100) : WHOLE.format(cents / 100));
}
const share = (cents, bp) => Math.floor((cents * bp + 5000) / 10000);
/** Items total → tax rows and the total, by the country's sample rule (included in prices, or added on top). */
export function localTax(p, itemsCents) {
    if (p.taxMode === 'incl') {
        const all = p.taxRates.reduce((a, r) => a + r[1], 0);
        const inside = Math.floor((itemsCents * all + (10000 + all) / 2) / (10000 + all));
        return { rows: [['Incl. ' + p.taxRates.map((r) => r[0]).join(' + '), inside]], total: itemsCents };
    }
    const rows = p.taxRates.map((r) => [r[0], share(itemsCents, r[1])]);
    return { rows, total: itemsCents + rows.reduce((a, r) => a + r[1], 0) };
}
/** The tax word for a big headline word: VAT, GST, or TAX. */
export function taxWord(p) { return p.tax.length <= 3 ? p.tax.toUpperCase() : 'TAX'; }
// The printer on the home page: four bills, re-priced and re-taxed for the country. Same dishes and drawings.
function localPrinter(p) {
    const box = document.querySelector('.lh-print');
    if (!box)
        return;
    box.querySelectorAll('.paper').forEach((paper) => {
        let items = 0;
        paper.querySelectorAll('.pp-item').forEach((li) => {
            const amt = li.querySelector('.pp-amt'), q = li.querySelector('small');
            const qty = Number(((q && q.textContent) || '1').replace(/[^0-9]/g, '')) || 1;
            const inr = Math.round(Number(((amt && amt.textContent) || '0').replace(/[^0-9.]/g, '')) * 100);
            const line = localPrice(p, Math.round(inr / qty)) * qty;
            items += line;
            if (amt)
                amt.textContent = money(p, line, false);
        });
        const t = localTax(p, items);
        const dl = paper.querySelector('.pp-sums');
        if (dl) {
            const row = (label, v, total = false) => {
                const d = document.createElement('div');
                if (total)
                    d.className = 'pp-total';
                const dt = document.createElement('dt');
                dt.textContent = label;
                const dd = document.createElement('dd');
                dd.textContent = money(p, v);
                d.append(dt, dd);
                return d;
            };
            dl.replaceChildren(row('Items', items), ...t.rows.map((r) => row(r[0], r[1])), row('Total', t.total, true));
        }
        const qr = paper.querySelector('.pp-qr span');
        if (qr)
            qr.textContent = 'Tap or scan to pay';
    });
    box.setAttribute('aria-label', 'A KIRO bill printer printing four bills in turn: a restaurant, a pub and club, a sweet shop and a bakery café. Each shows the dishes in ' + p.priceIn + ', the ' + p.tax + ', the total and a code to pay by card or phone.');
}
// The billing machine's keypad and the floating coin.
function localMachine(p) {
    const sym = p.word;
    document.querySelectorAll('.hero-stage .key, .hero-stage .float-coin').forEach((k) => { if ((k.textContent || '').trim() === '₹') {
        k.textContent = sym;
        if (sym.length > 2)
            k.classList.add('key-word');
    } });
}
export function initL10n() {
    const slug = chosenCountry();
    const p = currentPlace();
    if (!p || !slug)
        return;
    const list = rules(p);
    localPrinter(p);
    localMachine(p);
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
        acceptNode: (n) => (n.parentElement && !n.parentElement.closest(SKIP) && /[₹A-Za-z]/.test(n.nodeValue || '')) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT,
    });
    const nodes = [];
    for (let n = walker.nextNode(); n; n = walker.nextNode())
        nodes.push(n);
    nodes.forEach((n) => { const v = n.nodeValue || '', t = swap(v, list); if (t !== v)
        n.nodeValue = t; });
    // aria-labels and the big currency sign on the pricing page
    document.querySelectorAll('[aria-label]').forEach((el) => {
        if (el.closest(SKIP))
            return;
        const v = el.getAttribute('aria-label') || '', t = swap(v, list);
        if (t !== v)
            el.setAttribute('aria-label', t);
    });
    document.querySelectorAll('.page-word').forEach((el) => { if ((el.textContent || '').trim() === '₹')
        el.textContent = p.word; });
    document.title = swap(document.title, list);
    document.documentElement.setAttribute('data-country', slug);
    // India-only content (UPI apps, udhar): taken out of the page for other countries, not just hidden.
    document.querySelectorAll('.pay-in').forEach((el) => el.remove());
    // footer: say which country is showing
    document.querySelectorAll('[data-cpick-open]').forEach((b) => { b.textContent = 'Change country (' + p.flag + ' ' + p.name + ')'; });
}
