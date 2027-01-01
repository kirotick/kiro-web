// KIRO table QR ordering, customer page (owner request 25 Dec 2026). Talks only to the KIRO "table" function.
// Every price and total shown here comes from that server, priced from the menu the restaurant published; this page
// never decides a price and never decides that an order is paid. Everything from the server is shown as plain text.
(function () {
  'use strict';
  var API = 'https://smpqzjflsmtwkprrrbdw.supabase.co/functions/v1/table';
  var KEY = 'sb_publishable_5F9muO5Sx_1090cdYTC5bQ_LtVHwJzc'; // public, safe in a browser
  var $ = function (id) { return document.getElementById(id); };
  var fmt = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 0, maximumFractionDigits: 2 });
  function money(p) { return fmt.format((p || 0) / 100); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function rnd(n) {
    var a = new Uint8Array(n); crypto.getRandomValues(a);
    return Array.prototype.map.call(a, function (b) { return 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'.charAt(b & 63); }).join('');
  }
  function store(k, v) { try { if (v === undefined) return JSON.parse(localStorage.getItem(k) || 'null'); localStorage.setItem(k, JSON.stringify(v)); } catch (e) { return null; } }
  function call(body) {
    return fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: KEY }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) { var e = new Error(j.error || 'Something went wrong. Please ask the staff.'); e.shop = j.shop; throw e; } return j; }); },
        function () { throw new Error('No internet. Check your connection and try again.'); });
  }
  function hashParam(name) { var m = new RegExp('[#&]' + name + '=([^&]+)').exec(location.hash); return m ? decodeURIComponent(m[1]) : ''; }

  var M = null, cart = {}, quoteN = 0, token = '';
  function lineKey(id, variant) { return id + '|' + (variant || ''); }
  function picks() { return Object.keys(cart).filter(function (k) { return cart[k].qty > 0; }).map(function (k) { var c = cart[k]; return { id: c.id, variant: c.variant || undefined, qty: c.qty }; }); }
  function count() { return picks().reduce(function (s, p) { return s + p.qty; }, 0); }
  function itemById(id) { return M.items.filter(function (i) { return i.id === id; })[0]; }
  function unitOf(c) { var it = itemById(c.id); if (!it) return 0; if (c.variant) { var v = it.variants.filter(function (x) { return x.name === c.variant; })[0]; return v ? v.pricePaise : 0; } return it.pricePaise; }

  function showMsg(text) { $('msg').textContent = text; $('msg').hidden = false; }
  function renderMenu() {
    var menu = $('menu'), cats = $('cats');
    menu.textContent = ''; cats.textContent = '';
    var byCat = {};
    M.items.forEach(function (it) { (byCat[it.catId] = byCat[it.catId] || []).push(it); });
    var sections = M.cats.filter(function (c) { return byCat[c.id]; }).concat(byCat[''] ? [{ id: '', name: 'More' }] : []);
    sections.forEach(function (c, i) {
      var a = el('a', null, c.name); a.href = '#'; a.addEventListener('click', function (e) { e.preventDefault(); var s = $('sec-' + i); if (s) s.scrollIntoView({ behavior: 'smooth' }); });
      cats.appendChild(a);
      var h = el('h2', 'sec', c.name); h.id = 'sec-' + i; menu.appendChild(h);
      byCat[c.id].forEach(function (it) { menu.appendChild(itemRow(it)); });
    });
    cats.hidden = sections.length < 2;
    $('msg').hidden = true;
    updateBar();
  }
  function itemRow(it) {
    var row = el('div', 'item' + (it.soldOut ? ' out' : '')), txt = el('div', 'txt');
    var nm = el('div', 'nm'); if (it.foodType === 'veg' || it.foodType === 'nonveg' || it.foodType === 'egg') { var d = el('span', 'dot' + (it.foodType === 'veg' ? '' : ' nonveg')); d.setAttribute('aria-label', it.foodType === 'veg' ? 'Veg' : 'Non-veg'); nm.appendChild(d); }
    nm.appendChild(document.createTextNode(it.name)); txt.appendChild(nm);
    var sel = null;
    if (it.variants.length) {
      sel = el('select'); sel.setAttribute('aria-label', 'Size for ' + it.name);
      it.variants.forEach(function (v) { var o = el('option', null, v.name + ' · ' + money(v.pricePaise)); o.value = v.name; sel.appendChild(o); });
      txt.appendChild(sel);
    } else txt.appendChild(el('div', 'pr', it.soldOut ? 'Sold out' : money(it.pricePaise)));
    if (it.soldOut && it.variants.length) txt.appendChild(el('div', 'pr', 'Sold out'));
    row.appendChild(txt);
    var ctl = el('div', 'qty'); row.appendChild(ctl);
    function key() { return lineKey(it.id, sel ? sel.value : ''); }
    function draw() {
      ctl.textContent = '';
      if (it.soldOut) return;
      var c = cart[key()];
      if (!c || !c.qty) { var add = el('button', 'add', 'Add'); add.type = 'button'; add.setAttribute('aria-label', 'Add ' + it.name); add.addEventListener('click', function () { change(1); }); ctl.appendChild(add); return; }
      var m = el('button', null, '−'); m.type = 'button'; m.setAttribute('aria-label', 'One less ' + it.name); m.addEventListener('click', function () { change(-1); });
      var p = el('button', null, '+'); p.type = 'button'; p.setAttribute('aria-label', 'One more ' + it.name); p.addEventListener('click', function () { change(1); });
      ctl.appendChild(m); ctl.appendChild(el('span', null, String(c.qty))); ctl.appendChild(p);
    }
    function change(d) {
      var k = key(), c = cart[k] || (cart[k] = { id: it.id, variant: sel ? sel.value : '', qty: 0 });
      c.qty = Math.max(0, Math.min(50, c.qty + d));
      if (!c.qty) delete cart[k];
      draw(); updateBar();
    }
    if (sel) sel.addEventListener('change', draw);
    draw();
    return row;
  }
  function updateBar() {
    var n = count();
    $('bar').hidden = n === 0;
    if (!n) return;
    var est = picks().reduce(function (s, p) { return s + unitOf(p) * p.qty; }, 0);
    $('bar-n').textContent = n + (n === 1 ? ' item' : ' items') + ' · View order';
    $('bar-t').textContent = money(est) + (M.pricesIncludeTax ? '' : ' + tax');
  }

  // Review: the server prices the order (tax and round-off included) before the customer sends it.
  function openReview() {
    var dlg = $('review'), lines = $('rv-lines');
    lines.textContent = '';
    picks().forEach(function (p) {
      var it = itemById(p.id), r = el('div', 'rv-line');
      r.appendChild(el('span', null, p.qty + ' × ' + it.name + (p.variant ? ' (' + p.variant + ')' : '')));
      r.appendChild(el('span', null, money(unitOf(p) * p.qty)));
      lines.appendChild(r);
    });
    $('rv-total').textContent = '…'; $('rv-tax').textContent = 'Working out the total…'; $('rv-err').textContent = '';
    var send = $('rv-send'); send.disabled = true; send.textContent = M.payOnline ? 'Pay' : 'Send order to the restaurant';
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
    var n = ++quoteN;
    call({ action: 'quote', token: token, lines: picks() }).then(function (q) {
      if (n !== quoteN) return;
      $('rv-total').textContent = money(q.total);
      $('rv-tax').textContent = (q.tax ? 'Includes ' + money(q.tax) + ' tax' : 'No tax') + (q.roundOff ? ', round-off ' + money(q.roundOff) : '') + '.';
      send.disabled = false; send.textContent = M.payOnline ? 'Pay ' + money(q.total) : 'Send order · ' + money(q.total);
    }).catch(function (e) { if (n === quoteN) { $('rv-err').textContent = e.message; $('rv-tax').textContent = ''; } });
  }
  function place() {
    var send = $('rv-send'); send.disabled = true;
    var key = rnd(32), idem = rnd(20);
    call({ action: 'order', token: token, key: key, idem: idem, lines: picks(), note: $('rv-note').value.trim() }).then(function (r) {
      store('kiro-t-' + r.id, { key: key, token: token, at: Date.now() });
      store('kiro-t-last', r.id);
      cart = {}; var dlg = $('review'); if (dlg.close) dlg.close(); else dlg.removeAttribute('open');
      if (r.pay && r.pay.url) { location.href = r.pay.url; return; }
      location.hash = 'o=' + r.id;   // hashchange shows the order's status
    }).catch(function (e) { $('rv-err').textContent = e.message; send.disabled = false; });
  }

  // After ordering: what is happening to my order. Checks every 4 seconds until it is settled.
  var pollT = null;
  function showStatus(id) {
    var saved = store('kiro-t-' + id);
    $('menu').textContent = ''; $('cats').hidden = true; $('bar').hidden = true; $('msg').hidden = true;
    var box = $('status'); box.hidden = false;
    if (!saved) { box.textContent = ''; box.appendChild(el('p', 'big no', 'This order was made on another phone.')); box.appendChild(el('p', 'sub', 'Ask the staff about your order.')); return; }
    token = saved.token; callShow(token);
    clearTimeout(pollT);
    call({ action: 'status', id: id, key: saved.key }).then(function (s) { drawStatus(id, saved, s); }).catch(function (e) {
      box.textContent = ''; box.appendChild(el('p', 'big no', e.message));
      pollT = setTimeout(function () { showStatus(id); }, 8000);
    });
  }
  function drawStatus(id, saved, s) {
    var box = $('status'); box.textContent = '';
    $('top').hidden = false; if (s.table) $('table').textContent = 'Table ' + s.table;
    var big, sub, cls, again = true;
    if (s.status === 'placed') { big = 'Order sent'; sub = 'Waiting for the restaurant to accept it.'; cls = 'wait'; }
    else if (s.status === 'accepted') { big = 'Order accepted'; sub = 'Your food is being prepared. Pay at the end as usual.'; cls = 'ok'; again = false; }
    else if (s.status === 'paid') { big = 'Paid. Sent to the kitchen'; sub = 'Your food is being prepared.'; cls = 'ok'; }
    else if (s.status === 'awaiting_payment') { big = s.payFailed ? 'Payment did not go through' : 'Waiting for your payment'; sub = s.payFailed ? 'No money was taken for this try. Try again.' : 'Your order goes to the kitchen as soon as the payment is confirmed.'; cls = s.payFailed ? 'no' : 'wait'; }
    else if (s.status === 'rejected') { big = 'The restaurant could not take this order'; sub = s.reject_reason || 'Please ask the staff.'; cls = 'no'; again = false; }
    else if (s.status === 'expired') { big = 'This order timed out'; sub = 'It was not paid in time, so nothing was charged. You can order again.'; cls = 'no'; again = false; }
    else { big = 'Order ' + s.status; sub = 'Please ask the staff.'; cls = 'wait'; }
    box.appendChild(el('p', 'big ' + cls, big)); box.appendChild(el('p', 'sub', sub));
    (s.lines || []).forEach(function (l) { var r = el('div', 'rv-line'); r.appendChild(el('span', null, l.qty + ' × ' + l.name + (l.variant ? ' (' + l.variant + ')' : ''))); r.appendChild(el('span', null, money(l.unitPricePaise * l.qty))); box.appendChild(r); });
    var tot = el('div', 'rv-tot'); tot.appendChild(el('span', null, 'Total')); tot.appendChild(el('span', null, money(s.total_paise))); box.appendChild(tot);
    if (s.status === 'awaiting_payment') {
      var payBtn = el('button', 'go', s.pay && s.pay.upi ? 'Pay with a UPI app' : 'Pay ' + money(s.total_paise)); payBtn.type = 'button';
      payBtn.addEventListener('click', function () {
        if (s.pay && !s.payFailed) { location.href = s.pay.url || s.pay.upi; return; }
        payBtn.disabled = true;
        call({ action: 'pay', id: id, key: saved.key }).then(function (r) { if (r.pay) location.href = r.pay.url || r.pay.upi; else showStatus(id); })
          .catch(function (e) { payBtn.disabled = false; box.appendChild(el('p', 'err', e.message)); });
      });
      box.appendChild(payBtn);
    }
    if (!again || s.status === 'paid') {
      var more = el('button', 'ghost', 'Order more'); more.type = 'button';
      more.addEventListener('click', function () { clearTimeout(pollT); location.hash = 't=' + token; });
      box.appendChild(more);
    }
    if (['placed', 'awaiting_payment', 'paid'].indexOf(s.status) >= 0) pollT = setTimeout(function () { showStatus(id); }, 4000);
  }

  // Call staff (Stage 2, 1 Jan 2027; database 0035). One secret key per table on this phone, so asking again finds the
  // same call. The note shows "called" → "<first name> is coming" → gone when the waiter taps Done (or it times out).
  var CALL_WORD = { waiter: 'a waiter', bill: 'the bill', water: 'water', manager: 'the manager' }, callT = null;
  var CALL_DETAIL = { normal: 'normal water', bottle: 'bottled water', warm: 'warm water', cash: 'the bill (paying by cash)', upi: 'the bill (paying by UPI)', card: 'the bill (paying by card)' };
  function callAsked(kind, detail) { return 'You asked for ' + (CALL_DETAIL[detail] || CALL_WORD[kind] || 'help') + '. The staff have been told.'; }
  function callStep(which) { ['main', 'water', 'bill'].forEach(function (w) { $('cd-' + w).hidden = w !== which; });
    $('cd-h').textContent = which === 'water' ? 'Which water?' : which === 'bill' ? 'How will you pay?' : 'What do you need?'; }
  function callKey(t) { var k = store('kiro-t-ck-' + t); if (!k) { k = rnd(32); store('kiro-t-ck-' + t, k); } return k; }
  function callShow(t) { if (!/^[2-9A-HJ-NP-Z]{20}$/.test(t || '')) return; $('call-btn').hidden = false; $('top').hidden = false; callWatch(t); }
  function callNote(text, cls) { var n = $('call-note'); if (!text) { n.hidden = true; return; } n.textContent = text; n.className = 'callnote' + (cls ? ' ' + cls : ''); n.hidden = false; }
  function callWatch(t) {
    clearTimeout(callT);
    var c = store('kiro-t-call-' + t);
    if (!c || Date.now() - c.at > 35 * 60000) { callNote(''); return; }
    call({ action: 'call_status', id: c.id, key: callKey(t) }).then(function (s) {
      if (s.status === 'open') { callNote(callAsked(s.kind, s.detail)); callT = setTimeout(function () { callWatch(t); }, 5000); }
      else if (s.status === 'coming') { callNote((s.name || (s.kind === 'manager' ? 'The manager' : 'A waiter')) + ' is coming to your table' + (s.kind === 'bill' ? ' with your bill.' : '.'), 'coming'); callT = setTimeout(function () { callWatch(t); }, 5000); }
      else { store('kiro-t-call-' + t, null); callNote(s.status === 'done' ? '' : 'No one answered yet. Tap Call staff to ask again.', s.status === 'done' ? '' : 'gone'); }
    }).catch(function () { callT = setTimeout(function () { callWatch(t); }, 10000); });
  }
  function callSend(kind, detail) {
    var t = token, btns = document.querySelectorAll('.cd-opt');
    Array.prototype.forEach.call(btns, function (b) { b.disabled = true; });
    $('cd-err').textContent = '';
    call(detail ? { action: 'call', token: t, kind: kind, detail: detail, key: callKey(t) } : { action: 'call', token: t, kind: kind, key: callKey(t) }).then(function (r) {
      store('kiro-t-call-' + t, { id: r.id, at: Date.now() });
      var dlg = $('call-dlg'); if (dlg.close) dlg.close(); else dlg.removeAttribute('open');
      callNote(callAsked(kind, detail));
      clearTimeout(callT); callT = setTimeout(function () { callWatch(t); }, 5000);
    }).catch(function (e) { $('cd-err').textContent = e.message; })
      .then(function () { Array.prototype.forEach.call(btns, function (b) { b.disabled = false; }); });
  }
  function callOpen() { $('cd-err').textContent = ''; callStep('main'); var dlg = $('call-dlg'); if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', ''); }
  window.__kiroCall = { watch: callWatch };

  function start() {
    clearTimeout(pollT);
    $('status').hidden = true;
    var oid = hashParam('o');
    if (/^[0-9a-f-]{36}$/i.test(oid)) { showStatus(oid); return; }
    token = hashParam('t');
    if (!/^[2-9A-HJ-NP-Z]{20}$/.test(token)) { showMsg('This QR code is not complete. Please scan the QR on your table again, or ask the staff.'); return; }
    showMsg('Opening the menu…');
    call({ action: 'menu', token: token }).then(function (m) {
      M = m; cart = {};
      $('top').hidden = false; $('shop').textContent = m.shop || ''; $('table').textContent = 'Table ' + m.table;
      document.title = (m.shop ? m.shop + ' · ' : '') + 'Table ' + m.table;
      callShow(token);
      if (!m.items.length) { showMsg('The menu is empty right now. Please ask the staff.'); return; }
      renderMenu();
    }).catch(function (e) { if (e.shop) { $('top').hidden = false; $('shop').textContent = e.shop; } showMsg(e.message); });
  }
  document.addEventListener('DOMContentLoaded', function () {
    $('go').addEventListener('click', openReview);
    $('rv-send').addEventListener('click', place);
    $('call-btn').addEventListener('click', callOpen);
    Array.prototype.forEach.call(document.querySelectorAll('.cd-opt'), function (b) { b.addEventListener('click', function () {
      if (b.getAttribute('data-next')) { $('cd-err').textContent = ''; callStep(b.getAttribute('data-next')); return; }
      callSend(b.getAttribute('data-kind'), b.getAttribute('data-detail') || undefined); }); });
    Array.prototype.forEach.call(document.querySelectorAll('.cd-back'), function (b) { b.addEventListener('click', function () { callStep('main'); }); });
    document.addEventListener('visibilitychange', function () { if (!document.hidden && token) callWatch(token); });
    window.addEventListener('hashchange', start);
    start();
  });
})();
