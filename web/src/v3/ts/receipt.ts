// Draws the printed bill coming out of the machine. Built with DOM nodes and textContent only (no innerHTML),
// so nothing on the page can be turned into code.
import { makeBill, inr, type Bill } from './money.js';
import type { Slide } from './slides.js';

function row(cls: string, left: string, right: string): HTMLElement {
  const r = document.createElement('div');
  r.className = 'rc-row ' + cls;
  const a = document.createElement('span'); a.textContent = left;
  const b = document.createElement('span'); b.textContent = right;
  r.append(a, b);
  return r;
}

export function renderReceipt(paper: HTMLElement, slide: Slide): Bill {
  const bill = makeBill(slide.lines);
  const head = document.createElement('div');
  head.className = 'rc-head';
  const shop = document.createElement('strong'); shop.textContent = 'KIRO CAFÉ';
  const sub = document.createElement('span'); sub.textContent = slide.receiptTitle;
  head.append(shop, sub);

  const items = document.createElement('div');
  items.className = 'rc-items';
  for (const l of bill.lines) items.append(row('', `${l.qty} × ${l.name}`, inr(l.qty * l.pricePaise)));

  const sums = document.createElement('div');
  sums.className = 'rc-sums';
  sums.append(
    row('', 'Subtotal', inr(bill.subtotalPaise, true)),
    row('', 'CGST 2.5%', inr(bill.cgstPaise, true)),
    row('', 'SGST 2.5%', inr(bill.sgstPaise, true)),
    row('rc-total', 'Total', inr(bill.totalPaise, true)),
  );
  const foot = document.createElement('div');
  foot.className = 'rc-foot';
  foot.textContent = 'Thank you · Visit again';
  paper.replaceChildren(head, items, sums, foot);
  return bill;
}
