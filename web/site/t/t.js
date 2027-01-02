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
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) { var e = new Error(j.error || 'Something went wrong. Please ask the staff.'); e.shop = j.shop; e.wait = j.wait; e.left = j.left; throw e; } return j; }); },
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
      reviewGate();
    }).catch(function (e) { if (n === quoteN) { $('rv-err').textContent = e.message; $('rv-tax').textContent = ''; } });
  }
  // ---------- Secure table sessions (2 Jan 2027; database 0039) ----------
  // When the restaurant checks phones, this phone must be allowed by the staff before it can order. The phone keeps its
  // own random secret for this table (never shown); the server stores only a fingerprint of it. Closing the table at
  // the end of the meal ends the secret's use; the next visit asks again.
  var GATE = { state: 'none', by: null, t: null };
  function devKey(t) { var k = store('kiro-t-dk-' + t); if (!k) { k = rnd(32); store('kiro-t-dk-' + t, k); } return k; }
  function devLabel() {
    var u = navigator.userAgent || '';
    return /iPad/.test(u) ? 'iPad' : /iPhone/.test(u) ? 'iPhone' : /Android/.test(u) ? 'Android phone' : /Macintosh|Windows|Linux/.test(u) ? 'Computer' : 'A phone';
  }
  function gateNeeded() { return !!(M && M.checkPhones) && GATE.state !== 'allowed'; }
  function gateDraw() {
    var g = $('gate'); if (!M || !M.checkPhones || (M.askGuest && !GS.done)) { g.hidden = true; return; }
    var t = $('gate-t'), b = $('gate-go'), st = GATE.state;
    g.className = 'gate ' + st;
    if (st === 'allowed') { g.hidden = true; return; }
    g.hidden = false;
    t.textContent = st === 'waiting' ? 'Waiting for the staff to allow this phone… Keep this page open.'
      : st === 'denied' ? 'The staff did not allow this phone. Please ask them if you are at this table.'
      : st === 'closed' ? 'This table was closed. To order again, tap Start ordering.'
      : 'To order from your phone, tap Start ordering. The staff will allow your phone.';
    b.hidden = st === 'waiting' || st === 'denied';
  }
  function gateSet(s) {
    var st = !s || !s.check ? 'allowed' : s.device === 'allowed' && s.session === 'open' ? 'allowed' : s.device === 'waiting' ? 'waiting'
      : s.device === 'denied' || s.device === 'revoked' ? 'denied' : s.session === 'closed' ? 'closed' : 'none';
    var was = GATE.state; GATE.state = st; GATE.by = s && s.by;
    gateDraw();
    if (was === 'waiting' && st === 'allowed') callNote((GATE.by || 'The staff') + ' allowed this phone. You can order now.', 'coming');
    clearTimeout(GATE.t);
    if (st === 'waiting' || st === 'allowed') GATE.t = setTimeout(gateCheck, st === 'waiting' ? 4000 : 20000);
    var send = $('rv-send'); if (send && $('review').open) reviewGate();
  }
  function gateCheck() {
    if (!M || !M.checkPhones) return;
    call({ action: 'join_status', token: token, device: devKey(token) }).then(gateSet).catch(function () { clearTimeout(GATE.t); GATE.t = setTimeout(gateCheck, 8000); });
  }
  function gateJoin() {
    if (M && M.askGuest && !GS.done) { gsCheck(); return; }
    var b = $('gate-go'); b.disabled = true;
    call({ action: 'join', token: token, device: devKey(token), label: devLabel() }).then(gateSet)
      .catch(function (e) { $('gate-t').textContent = e.message; })
      .then(function () { b.disabled = false; });
  }
  function reviewGate() {
    var send = $('rv-send');
    if (gateNeeded()) { send.disabled = GATE.state === 'waiting' || GATE.state === 'denied'; send.textContent = GATE.state === 'waiting' ? 'Waiting for the staff…' : 'Start ordering'; send.dataset.gate = '1'; }
    else if (send.dataset.gate) { delete send.dataset.gate; openReview(); }
  }

  function place() {
    if (gateNeeded()) { if (GATE.state !== 'waiting' && GATE.state !== 'denied') gateJoin(); return; }
    var send = $('rv-send'); send.disabled = true;
    var key = rnd(32), idem = rnd(20);
    call(Object.assign({ action: 'order', token: token, key: key, idem: idem, lines: picks(), note: $('rv-note').value.trim() }, M && (M.checkPhones || M.askGuest) ? { device: devKey(token) } : {})).then(function (r) {
      store('kiro-t-' + r.id, { key: key, token: token, at: Date.now() });
      store('kiro-t-last', r.id);
      cart = {}; var dlg = $('review'); if (dlg.close) dlg.close(); else dlg.removeAttribute('open');
      if (r.pay && r.pay.url) { location.href = r.pay.url; return; }
      location.hash = 'o=' + r.id;   // hashchange shows the order's status
    }).catch(function (e) { $('rv-err').textContent = e.message; send.disabled = false; if (M && M.checkPhones) gateCheck();
      if (M && M.askGuest && /name and mobile/.test(e.message)) { var dl = $('review'); if (dl.close) dl.close(); gsCheck(); } });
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


  // ---------- Guest details (2 Jan 2027, database 0040) ----------
  // When the restaurant asks for them: name and mobile (required), birthday day + month (optional), and a consent
  // tick, before the menu. With OTP on, a 6-digit code checks the number (by SMS; in test mode the staff tell it).
  // The phone's own secret (the same as Start ordering) ties the details to this phone; the last details are kept
  // on this phone only, to fill the form next time.
  var GS = { done: true, otp: false, test: false, t: null };
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  function gsInit() {
    var d = $('gs-day'), m = $('gs-month');
    if (d.options.length < 2) { for (var i = 1; i <= 31; i++) { var o = el('option', null, String(i)); o.value = String(i); d.appendChild(o); } }
    if (m.options.length < 2) MONTHS.forEach(function (n, i) { var o = el('option', null, n); o.value = String(i + 1); m.appendChild(o); });
  }
  function gsShow(which) {
    var on = which !== 'none';
    $('guest').hidden = !on; $('gs-form').hidden = which !== 'form'; $('gs-otp').hidden = which !== 'code';
    $('menu').hidden = on; $('cats').hidden = on || !$('cats').childNodes.length; if (on) $('bar').hidden = true; else updateBar();
    gateDraw();
    if (which === 'form') { var f = $('gs-name'); if (f && !f.value) setTimeout(function () { try { f.focus(); } catch (e) {} }, 50); }
    if (which === 'code') setTimeout(function () { try { $('gs-code').focus(); } catch (e) {} }, 50);
  }
  function gsFill() {
    gsInit();
    var last = store('kiro-t-guest') || {};
    if (last.name && !$('gs-name').value) $('gs-name').value = last.name;
    if (last.phone && !$('gs-phone').value) $('gs-phone').value = last.phone;
    if (last.month && !$('gs-month').value) { $('gs-month').value = String(last.month); $('gs-day').value = String(last.day); }
    $('gs-consent-t').textContent = 'I agree that ' + ((M && M.shop) || 'this restaurant') + ' keeps my name, mobile number and birthday for my orders and offers. I can ask them to delete it.';
    $('gs-go').textContent = M && M.guestOtp ? 'Send code' : 'Continue';
    $('gs-sub').textContent = M && M.guestOtp ? 'We will send a 6-digit code to your mobile. Then you can see the menu and order.' : 'Then you can see the menu and order.';
  }
  function gsCodeText(end, test) {
    var p = $('gs-otp-t'); p.textContent = test ? '' : 'We sent it by SMS to the number ending ' + end + '.';
    if (test) { p.appendChild(document.createTextNode('Number ending ' + end + '.')); p.appendChild(el('span', 'gs-test', 'Test mode: SMS is not switched on yet. Please ask the staff for your code.')); }
  }
  function gsAgainTimer(sec) {
    var b = $('gs-again'); clearInterval(GS.t); var left = Math.max(0, sec | 0);
    function tick() { b.disabled = left > 0; b.textContent = left > 0 ? 'Send again in ' + left + ' s' : 'Send again'; left--; if (left < -1) clearInterval(GS.t); }
    tick(); GS.t = setInterval(tick, 1000);
  }
  function gsCheck() {
    if (!M || !M.askGuest) { GS.done = true; gsShow('none'); return Promise.resolve(); }
    return call({ action: 'guest_state', token: token, device: devKey(token) }).then(function (r) {
      GS.done = !!r.done || !r.ask; GS.otp = !!r.otp; GS.test = !!r.test;
      if (GS.done) { gsShow('none'); return; }
      gsFill();
      if (r.status === 'code_sent') { gsCodeText(r.phoneEnd || '', r.test); gsAgainTimer(r.wait || 0); gsShow('code'); }
      else gsShow('form');
    }).catch(function (e) { gsFill(); gsShow('form'); $('gs-err').textContent = e.message; });
  }
  function gsGive(ev) {
    if (ev) ev.preventDefault();
    var name = $('gs-name').value.trim(), phone = $('gs-phone').value.replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '').replace(/^0(?=\d{10}$)/, '');
    var m = $('gs-month').value, d = $('gs-day').value, err = $('gs-err');
    err.textContent = '';
    if (name.length < 2) { err.textContent = 'Please type your name.'; $('gs-name').focus(); return; }
    if (!/^[6-9]\d{9}$/.test(phone)) { err.textContent = 'Please type a 10-digit Indian mobile number.'; $('gs-phone').focus(); return; }
    if (!!m !== !!d) { err.textContent = 'Pick both the day and the month of your birthday, or leave both empty.'; return; }
    if (!$('gs-consent').checked) { err.textContent = 'Please tick the box to agree, so the restaurant can keep your details.'; $('gs-consent').focus(); return; }
    var b = $('gs-go'); b.disabled = true;
    var body = { action: 'guest_give', token: token, device: devKey(token), name: name, phone: phone, consent: true };
    if (m && d) body.birthday = { month: +m, day: +d };
    call(body).then(function (r) {
      store('kiro-t-guest', { name: name, phone: phone, month: m ? +m : null, day: d ? +d : null });
      if (r.done) { GS.done = true; gsShow('none'); if (M && M.checkPhones) gateCheck(); return; }
      $('gs-code').value = ''; $('gs-otp-err').textContent = '';
      gsCodeText(r.phoneEnd || phone.slice(-4), r.test); gsAgainTimer(30); gsShow('code');
    }).catch(function (e) { err.textContent = e.message; if (e.wait) { gsCodeText(phone.slice(-4), GS.test); gsAgainTimer(e.wait); gsShow('code'); } })
      .then(function () { b.disabled = false; });
  }
  function gsVerify(ev) {
    if (ev) ev.preventDefault();
    var code = $('gs-code').value.replace(/\D/g, ''), err = $('gs-otp-err');
    err.textContent = '';
    if (!/^\d{6}$/.test(code)) { err.textContent = 'Type the 6 digits of the code.'; $('gs-code').focus(); return; }
    var b = $('gs-verify'); b.disabled = true;
    call({ action: 'guest_verify', token: token, device: devKey(token), code: code }).then(function (r) {
      if (r.done) { GS.done = true; clearInterval(GS.t); gsShow('none'); callNote('Thank you! Your number is checked. You can order now.', 'coming'); if (M && M.checkPhones) gateCheck(); }
    }).catch(function (e) { err.textContent = e.message + (e.left != null ? ' (' + e.left + ' tries left)' : ''); $('gs-code').select(); })
      .then(function () { b.disabled = false; });
  }

  function start() {
    clearTimeout(pollT);
    $('status').hidden = true;
    var oid = hashParam('o');
    if (/^[0-9a-f-]{36}$/i.test(oid)) { showStatus(oid); return; }
    token = hashParam('t');
    if (!/^[2-9A-HJ-NP-Z]{20}$/.test(token)) { showMsg('This QR code is not complete. Please scan the QR on your table again, or ask the staff.'); return; }
    showMsg('Opening the menu…');
    call({ action: 'menu', token: token }).then(function (m) {
      M = m; cart = {}; GS.done = !m.askGuest; GATE.state = 'none'; gateDraw(); if (M.checkPhones) gateCheck();
      $('top').hidden = false; $('shop').textContent = m.shop || ''; $('table').textContent = 'Table ' + m.table;
      document.title = (m.shop ? m.shop + ' · ' : '') + 'Table ' + m.table;
      callShow(token);
      if (!m.items.length) { showMsg('The menu is empty right now. Please ask the staff.'); return; }
      renderMenu();
      if (m.askGuest) { $('menu').hidden = true; $('cats').hidden = true; $('bar').hidden = true; }
      gsCheck();
    }).catch(function (e) { if (e.shop) { $('top').hidden = false; $('shop').textContent = e.shop; } showMsg(e.message); });
  }
  document.addEventListener('DOMContentLoaded', function () {
    $('go').addEventListener('click', openReview);
    $('rv-send').addEventListener('click', place);
    $('gate-go').addEventListener('click', gateJoin);
    $('gs-form').addEventListener('submit', gsGive);
    $('gs-otp').addEventListener('submit', gsVerify);
    $('gs-again').addEventListener('click', function () { gsShow('form'); gsGive(); });
    $('gs-change').addEventListener('click', function () { clearInterval(GS.t); gsShow('form'); $('gs-phone').focus(); });
    $('call-btn').addEventListener('click', callOpen);
    Array.prototype.forEach.call(document.querySelectorAll('.cd-opt'), function (b) { b.addEventListener('click', function () {
      if (b.getAttribute('data-next')) { $('cd-err').textContent = ''; callStep(b.getAttribute('data-next')); return; }
      callSend(b.getAttribute('data-kind'), b.getAttribute('data-detail') || undefined); }); });
    Array.prototype.forEach.call(document.querySelectorAll('.cd-back'), function (b) { b.addEventListener('click', function () { callStep('main'); }); });
    document.addEventListener('visibilitychange', function () { if (!document.hidden && token) { callWatch(token); if (M && M.checkPhones) gateCheck(); } });
    window.addEventListener('hashchange', start);
    start();
  });
})();
