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
  // Phone: rebuilt one character at a time from a fixed list (digits and a leading +), so nothing else can get in.
  var DIG = '0123456789+', raw = String(q.p || ''), phone = '';
  for (var k = 0; k < raw.length && phone.length < 16; k++) { var at = DIG.indexOf(raw.charAt(k)); if (at >= 0 && (at < 10 || phone === '')) phone += DIG.charAt(at); }
  if (!/^\+?[0-9]{6,15}$/.test(phone)) phone = '';
  // Google link: only Google's own addresses. The address is rebuilt from our fixed list of Google hosts plus a path
  // of safe characters, so a link can never send a customer to another site.
  var HOSTS = ['maps.app.goo.gl', 'goo.gl', 'g.page', 'g.co', 'maps.google.com', 'www.google.com', 'google.com', 'business.google.com', 'search.google.com', 'www.google.co.in', 'google.co.in', 'maps.google.co.in'];
  var g = '', gm = /^https:\/\/([a-z0-9.-]+)(\/[A-Za-z0-9\/_\-.~?=&%+:@,]*)?$/i.exec(String(q.g || ''));
  if (gm && String(q.g).length <= 300) {
    var hostC = '';
    for (var h = 0; h < HOSTS.length; h++) if (HOSTS[h] === gm[1].toLowerCase()) hostC = HOSTS[h];
    var path = gm[2] || '/', safeP = '';
    var OKP = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789/_-.~?=&%+:@,';
    for (var m = 0; m < path.length; m++) { var pi = OKP.indexOf(path.charAt(m)); if (pi >= 0) safeP += OKP.charAt(pi); }
    if (hostC && safeP.charAt(0) === '/') g = 'https://' + hostC + safeP;
  }
  var gOk = g !== '';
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
