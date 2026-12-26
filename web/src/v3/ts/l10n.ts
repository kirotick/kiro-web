// The website speaks the visitor's country (owner request 17 Dec 2026).
// The pages are written for India (and stay that way for search engines and without JavaScript). When the visitor
// has picked another country (the first-visit card, or by opening a country page), this swaps, on every page:
//   prices and currency, the country's name, and local words: GST → VAT or sales tax, GSTIN → TRN/VAT number/ABN,
//   UPI → card and tap to pay, udhar → credit tabs, Zomato and Swiggy → the country's delivery apps, CA → accountant.
// Country pages are already written for their country and are left alone. Sample bills (the printer and the
// machine) and the blog's India GST guides are left alone too. Only text is changed (textContent), never markup.
import { PLACES, type Place } from './l10n-data.js';

const KEY = 'kiro-country';
const SKIP = '.cpick, .lh-print, .hero-stage, .country, [data-blog-posts], [data-blog-filters], [data-l10n-skip], .pay-in, script, style, noscript';
const COUNTRY_PAGES = ['india', 'uae', 'uk', 'usa', 'canada', 'australia'];

type Rule = [RegExp, string | ((m: string, ...g: string[]) => string)];
const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

function rules(p: Place): Rule[] {
  const before = 'before any local taxes';
  return [
    // whole sentences first
    [/One payment a year per business, with 18% GST already included\./g, 'One payment a year per business. Prices are ' + before + '.'],
    [/one payment a year per business, 18% GST included\./g, 'one payment a year per business, ' + before + '.'],
    [/Is GST included in the price\?/g, 'Are taxes included in the price?'],
    [/Is GST included\?/g, 'Are taxes included?'],
    [/No\. ₹14,999 is before GST\.[^]*?a year\./g, 'No. ' + p.plan + ' is ' + before + '. Local taxes are added on top.'],
    [/₹14,999 a year for each outlet, plus 18% GST/g, p.plan + ' a year for each outlet, ' + before],
    [/(a year)?,? plus 18% GST/g, (_m, y) => (y ? y + ', ' : ', ') + before],
    [/\+ 18% GST/g, '+ local taxes'],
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
    [/₹29,998/g, p.twoOutlets], [/₹14,999/g, p.plan], [/₹1,250/g, p.month], [/₹0\b/g, p.zero],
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

function swap(text: string, list: Rule[]): string {
  let t = text;
  for (const [re, to] of list) t = typeof to === 'string' ? t.replace(re, to) : t.replace(re, to as (m: string, ...g: string[]) => string);
  return t;
}

export function chosenCountry(): string | null { try { return window.sessionStorage.getItem(KEY); } catch { return null; } }   // this visit's choice (see cpick.ts)

/** The country the visitor picked, or null for India (and on country pages, which are already written for one country). */
export function currentPlace(): Place | null {
  const slug = chosenCountry();
  const page = (window.location.pathname.split('/').pop() || '').replace(/\.html$/, '');
  if (!slug || slug === 'india' || COUNTRY_PAGES.includes(page)) return null;
  return PLACES[slug] || null;
}
let cachedRules: Rule[] | null = null;
/** Any sentence in the visitor's country's words (unchanged for India). */
export function localText(text: string): string {
  const p = currentPlace(); if (!p) return text;
  if (!cachedRules) cachedRules = rules(p);
  return swap(text, cachedRules);
}

// ----- sample bills in local money (whole cents, never floats in the sums) -----
/** A rupee sample price (paise) as a local menu price in cents: × k, rounded to the nearest 0.50. */
export function localPrice(p: Place, inrPaise: number): number { return Math.max(50, Math.round((inrPaise * p.k) / 50) * 50); }
const CENTS = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const WHOLE = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
export function money(p: Place, cents: number, withCents = true): string {
  const sym = /[A-Z]$/.test(p.word) ? p.word + ' ' : p.word;
  return sym + (withCents || cents % 100 !== 0 ? CENTS.format(cents / 100) : WHOLE.format(cents / 100));
}
const share = (cents: number, bp: number): number => Math.floor((cents * bp + 5000) / 10000);
/** Items total → tax rows and the total, by the country's sample rule (included in prices, or added on top). */
export function localTax(p: Place, itemsCents: number): { rows: [string, number][]; total: number } {
  if (p.taxMode === 'incl') {
    const all = p.taxRates.reduce((a, r) => a + r[1], 0);
    const inside = Math.floor((itemsCents * all + (10000 + all) / 2) / (10000 + all));
    return { rows: [['Incl. ' + p.taxRates.map((r) => r[0]).join(' + '), inside]], total: itemsCents };
  }
  const rows = p.taxRates.map((r) => [r[0], share(itemsCents, r[1])] as [string, number]);
  return { rows, total: itemsCents + rows.reduce((a, r) => a + r[1], 0) };
}
/** The tax word for a big headline word: VAT, GST, or TAX. */
export function taxWord(p: Place): string { return p.tax.length <= 3 ? p.tax.toUpperCase() : 'TAX'; }

// The printer on the home page (owner request 17 Dec 2026): four bills from four countries, each in its own money
// and tax (Mumbai ₹ with CGST and SGST, London £ with VAT, Dubai AED with VAT, New York $ with sales tax).
// The visitor's own country prints first; Canada sees the New York bill first, Australia the London one.
const FIRST_BILL: Record<string, string> = { india: 'india', uk: 'uk', uae: 'uae', usa: 'usa', canada: 'usa', australia: 'uk' };
export function orderPrinter(slug: string): void {
  const box = document.querySelector<HTMLElement>('.lh-print'); if (!box) return;
  const want = FIRST_BILL[slug]; if (!want) return;
  const first = box.querySelector<HTMLElement>('.paper.p1');
  const mine = box.querySelector<HTMLElement>('.paper[data-bill-country="' + want + '"]');
  if (!first || !mine || first === mine) return;
  const slot = (['p2', 'p3', 'p4'].find((c) => mine.classList.contains(c))) as string;
  mine.classList.replace(slot, 'p1'); first.classList.replace('p1', slot);
  mine.removeAttribute('aria-hidden'); first.setAttribute('aria-hidden', 'true');
}
// The billing machine's keypad and the floating coin.
function localMachine(p: Place): void {
  const sym = p.word;
  document.querySelectorAll<HTMLElement>('.hero-stage .key, .hero-stage .float-coin').forEach((k) => { if ((k.textContent || '').trim() === '₹') { k.textContent = sym; if (sym.length > 2) k.classList.add('key-word'); } });
}

export function initL10n(): void {
  const slug = chosenCountry();
  const p = currentPlace(); if (!p || !slug) return;
  const list = rules(p);
  orderPrinter(slug);
  localMachine(p);
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (n.parentElement && !n.parentElement.closest(SKIP) && /[₹A-Za-z]/.test(n.nodeValue || '')) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT,
  });
  const nodes: Text[] = [];
  for (let n = walker.nextNode(); n; n = walker.nextNode()) nodes.push(n as Text);
  nodes.forEach((n) => { const v = n.nodeValue || '', t = swap(v, list); if (t !== v) n.nodeValue = t; });
  // aria-labels and the big currency sign on the pricing page
  document.querySelectorAll<HTMLElement>('[aria-label]').forEach((el) => {
    if (el.closest(SKIP)) return;
    const v = el.getAttribute('aria-label') || '', t = swap(v, list); if (t !== v) el.setAttribute('aria-label', t);
  });
  document.querySelectorAll<HTMLElement>('.page-word').forEach((el) => { if ((el.textContent || '').trim() === '₹') el.textContent = p.word; });
  document.title = swap(document.title, list);
  document.documentElement.setAttribute('data-country', slug);
  // India-only content (UPI apps, udhar): taken out of the page for other countries, not just hidden.
  document.querySelectorAll<HTMLElement>('.pay-in').forEach((el) => el.remove());
  // footer: say which country is showing
  document.querySelectorAll<HTMLElement>('[data-cpick-open]').forEach((b) => { b.textContent = 'Change country (' + p.flag + ' ' + p.name + ')'; });
}
