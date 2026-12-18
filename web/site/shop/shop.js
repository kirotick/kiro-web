// Shop card from a paid KIRO bill. Reads name (n), phone (p), Google link (g) and city (c) from the part of the
// link after "#". Everything is checked and shown with textContent; links are built only from safe, checked values.
(function () {
  'use strict';
  var q = {};
  String(location.hash || '').replace(/^#/, '').split('&').forEach(function (kv) {
    var i = kv.indexOf('=');
    if (i < 1) return;
    try { q[kv.slice(0, i)] = decodeURIComponent(kv.slice(i + 1)); } catch (e) { /* bad part: ignored */ }
  });
  var clean = function (s, max) { return String(s || '').replace(/[\u0000-\u001F\u007F<>]/g, '').trim().slice(0, max); };
  var name = clean(q.n, 60), city = clean(q.c, 40);
  var phone = String(q.p || '').replace(/[^0-9+]/g, '');
  if (!/^\+?[0-9]{6,15}$/.test(phone)) phone = '';
  var g = String(q.g || '');
  var gm = /^https:\/\/([a-z0-9.-]+)(\/[^\s<>"']*)?$/i.exec(g);
  var gOk = !!gm && g.length <= 300 && /^(maps\.app\.goo\.gl|goo\.gl|g\.page|g\.co|(maps\.|www\.|business\.|search\.)?google\.(com|[a-z]{2}|co\.[a-z]{2}|com\.[a-z]{2}))$/.test(gm[1].toLowerCase());
  var $ = function (id) { return document.getElementById(id); };
  if (name) { $('name').textContent = name; document.title = name + ' · KIRO'; }
  if (city) { $('city').textContent = city; $('city').hidden = false; }
  if (phone) {
    $('call').href = 'tel:' + phone; $('call').hidden = false;
    var digits = phone.replace(/\D/g, '');
    if (digits.length >= 10) { $('wa').href = 'https://wa.me/' + digits; $('wa').hidden = false; }
    $('phone').textContent = phone; $('phone').hidden = false;
  }
  if (gOk) { $('google').href = g; $('google').hidden = false; }
  if (name && phone) {
    var esc = function (s) { return s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,'); };
    var vcf = 'BEGIN:VCARD\r\nVERSION:3.0\r\nFN:' + esc(name) + '\r\nORG:' + esc(name) + '\r\nTEL;TYPE=WORK,VOICE:' + phone + (gOk ? '\r\nURL:' + g : '') + '\r\nEND:VCARD\r\n';
    $('save').href = URL.createObjectURL(new Blob([vcf], { type: 'text/vcard' }));
    $('save').setAttribute('download', name.replace(/[^\w\- ]+/g, '').trim().slice(0, 40) + '.vcf');
    $('save').hidden = false;
  }
  if (!name && !phone && !gOk) { $('name').textContent = 'Shop details'; $('empty').hidden = false; $('paid').hidden = true; }
})();
