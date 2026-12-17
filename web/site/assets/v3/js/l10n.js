// The website speaks the visitor's country (owner request 17 Dec 2026).
// The pages are written for India (and stay that way for search engines and without JavaScript). When the visitor
// has picked another country (the first-visit card, or by opening a country page), this swaps, on every page:
//   prices and currency, the country's name, and local words: GST → VAT or sales tax, GSTIN → TRN/VAT number/ABN,
//   UPI → card and tap to pay, udhar → credit tabs, Zomato and Swiggy → the country's delivery apps, CA → accountant.
// Country pages are already written for their country and are left alone. Sample bills (the printer and the
// machine) and the blog's India GST guides are left alone too. Only text is changed (textContent), never markup.
import { PLACES } from './l10n-data.js';
const KEY = 'kiro-country';
const SKIP = '.cpick, .lh-print, .hero-stage, .country, [data-blog-posts], [data-blog-filters], [data-l10n-skip], script, style, noscript';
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
        [/for your CA\b/g, 'for your accountant'],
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
    return window.localStorage.getItem(KEY);
}
catch {
    return null;
} }
export function initL10n() {
    const slug = chosenCountry();
    const page = (window.location.pathname.split('/').pop() || '').replace(/\.html$/, '');
    if (!slug || slug === 'india' || COUNTRY_PAGES.includes(page))
        return;
    const p = PLACES[slug];
    if (!p)
        return;
    const list = rules(p);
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
    // footer: say which country is showing
    document.querySelectorAll('[data-cpick-open]').forEach((b) => { b.textContent = 'Change country (' + p.flag + ' ' + p.name + ')'; });
}
