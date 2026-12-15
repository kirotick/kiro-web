// Money for the website's sample bills. Same rules as the POS app: whole paise only, never floats,
// and GST worked out in this one place so every printed figure adds up.

/** A dish on a sample bill. pricePaise is the price of ONE, before GST. */
export interface Line { readonly name: string; readonly qty: number; readonly pricePaise: number }

export interface Bill {
  readonly lines: readonly Line[];
  readonly subtotalPaise: number;
  readonly cgstPaise: number;
  readonly sgstPaise: number;
  readonly totalPaise: number;
}

/** Restaurant GST in India is 5% (2.5% CGST + 2.5% SGST) for most non-AC and AC restaurants without ITC. */
const HALF_RATE_BP = 250; // basis points: 250 = 2.5%

function assertPaise(n: number, what: string): void {
  if (!Number.isSafeInteger(n) || n < 0) throw new Error(`${what} must be whole paise`);
}

/** Rounds half up, in integers only. */
function pct(paise: number, bp: number): number {
  return Math.floor((paise * bp + 5000) / 10000);
}

export function makeBill(lines: readonly Line[]): Bill {
  let sub = 0;
  for (const l of lines) {
    assertPaise(l.pricePaise, 'price');
    if (!Number.isSafeInteger(l.qty) || l.qty < 1) throw new Error('qty must be a whole number from 1');
    sub += l.qty * l.pricePaise;
  }
  const half = pct(sub, HALF_RATE_BP);
  return { lines, subtotalPaise: sub, cgstPaise: half, sgstPaise: half, totalPaise: sub + half + half };
}

const RUPEES = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });
const RUPEES_PAISE = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** ₹1,23,456 (lakh grouping). Shows paise only when there are some, or when forced. */
export function inr(paise: number, withPaise = false): string {
  assertPaise(paise, 'amount');
  const whole = paise % 100 === 0 && !withPaise;
  return '₹' + (whole ? RUPEES.format(paise / 100) : RUPEES_PAISE.format(paise / 100));
}
