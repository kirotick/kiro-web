// KIRO Founder Portal (17 Dec 2026). For the founder, the CEO and the CMO.
// What each role sees is decided by the database (migration 0011_founder_portal), not by this page: this page only
// hides tabs the role cannot use. Every call needs two-step sign-in (aal2). Passwords and PINs are never readable.
// Only the public project address and publishable key are here. Never put a service_role key in this file.
(function () {
  'use strict';
  var SB_URL = 'https://smpqzjflsmtwkprrrbdw.supabase.co', SB_KEY = 'sb_publishable_5F9muO5Sx_1090cdYTC5bQ_LtVHwJzc';
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var fmtD = function (iso) { return iso ? new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : ''; };
  var fmtDT = function (iso) { return iso ? new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''; };
  var plainErr = function (e) { var m = (e && (e.message || e.error_description)) || String(e); return m.replace(/^[a-z_]+: /, ''); };
  // amount in the smallest unit (paise, fils, pence, cents) → "₹24,999" / "AED 1,099.00"
  function money(minor, cur) {
    cur = cur || 'INR';
    try { return new Intl.NumberFormat(cur === 'INR' ? 'en-IN' : 'en-GB', { style: 'currency', currency: cur, maximumFractionDigits: minor % 100 ? 2 : 0 }).format(minor / 100); }
    catch (e) { return cur + ' ' + (minor / 100).toFixed(2); }
  }
  var ROLE_NAME = { founder: 'Founder', ceo: 'CEO', cmo: 'CMO', team: 'Team member', sales: 'Sales' };
  var TABS = [
    ['overview', 'Overview', ['founder', 'ceo', 'cmo', 'team', 'sales']],
    ['renewals', 'Renewals', ['founder', 'ceo', 'cmo', 'team']],
    ['payments', 'Payments', ['founder', 'ceo']],
    ['accounts', 'Accounts', ['founder', 'ceo']],
    ['shops', 'Shops', ['founder', 'ceo', 'cmo', 'team', 'sales']],
    ['demos', 'Demos', ['founder', 'ceo', 'cmo', 'team', 'sales']],
    ['attendance', 'Attendance', ['founder', 'ceo', 'cmo', 'team', 'sales']],
    ['newshop', 'New shop', ['founder', 'ceo']],
    ['stores', 'App stores', ['founder', 'ceo']],
    ['team', 'Team', ['founder']],
    ['activity', 'Activity', ['founder']]
  ];
  if (!window.supabase) { $('login-err').textContent = 'Could not load the sign-in library. Check the internet connection.'; return; }
  var sb = window.supabase.createClient(SB_URL, SB_KEY, { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'kiro-portal-auth' } });
  var me = null, factorId = null, shops = [], accounts = [], team = [], act = null, planShop = null;
  var canEdit = function () { return me && (me.role === 'founder' || me.role === 'ceo'); };

  function show(which) {
    ['s-login', 's-setup', 's-ownpw', 's-mfa', 's-portal'].forEach(function (s) { $(s).classList.toggle('hidden', s !== which); });
    $('who').classList.toggle('hidden', which !== 's-portal');
  }
  function say(ok, msg) { $('p-ok').textContent = ok ? msg : ''; $('p-err').textContent = ok ? '' : msg; }
  function rpc(name, args) {
    return sb.rpc(name, args || {}).then(function (r) {
      if (r.error) throw new Error(/not_allowed/.test(r.error.message) && /two-step/.test(r.error.message) ? 'Two-step sign-in is needed. Sign out and in again.' : plainErr(r.error));
      return r.data;
    });
  }

  // ----- sign-in: email + password, then the authenticator code (the database refuses everything without it)
  function afterPassword() {
    return sb.auth.mfa.getAuthenticatorAssuranceLevel().then(function (r) {
      if (r.error) throw r.error;
      if (r.data.currentLevel === 'aal2') return start();
      return sb.auth.mfa.listFactors().then(function (f) {
        if (f.error) throw f.error;
        var t = (f.data.totp || []).filter(function (x) { return x.status === 'verified'; })[0];
        show('s-mfa'); $('code').value = ''; $('mfa-err').textContent = '';
        if (t) { factorId = t.id; $('enroll').classList.add('hidden'); $('mfa-hint').classList.remove('hidden'); return; }
        var stale = (f.data.all || []).filter(function (x) { return x.factor_type === 'totp' && x.status !== 'verified'; });
        return Promise.all(stale.map(function (x) { return sb.auth.mfa.unenroll({ factorId: x.id }); })).then(function () {
          return sb.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'KIRO portal' });
        }).then(function (e) {
          if (e.error) throw e.error;
          factorId = e.data.id; $('qrimg').src = e.data.totp.qr_code; $('secret').textContent = e.data.totp.secret;
          $('enroll').classList.remove('hidden'); $('mfa-hint').classList.add('hidden');
        });
      });
    }).catch(function (e) { show('s-login'); $('login-err').textContent = plainErr(e); });
  }
  var EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/, USERNAME = /^[a-z0-9][a-z0-9._-]{2,29}$/;
  // A username (no @) is a KIRO team login made by the founder: kept as <username>@team.kirobill.com (no mailbox).
  function loginEmail(v) { v = String(v || '').trim(); if (v.indexOf('@') >= 0) return EMAIL.test(v) ? v : ''; v = v.toLowerCase(); return USERNAME.test(v) ? v + '@team.kirobill.com' : ''; }
  $('login').onclick = function () {
    var em = loginEmail($('em').value), pw = $('pw').value;
    if (!em || !pw) { $('login-err').textContent = 'Type your email or username, and your password.'; return; }
    $('login-err').textContent = ''; $('login').disabled = true;
    sb.auth.signInWithPassword({ email: em, password: pw }).then(function (r) {
      $('login').disabled = false; $('pw').value = '';
      if (r.error) { $('login-err').textContent = 'The username or email, or the password, is wrong.'; return; }
      checkOwnPassword();
    });
  };
  // A login with a password the founder handed over must choose its own first (the server checks this too).
  function checkOwnPassword() {
    return sb.rpc('my_login_status').then(function (r) {
      var st = r.data || {};
      if (!r.error && st.kind === 'team' && st.must_change_password) { show('s-ownpw'); $('op-err').textContent = ''; $('op-pw').focus(); return; }
      if (!r.error && st.kind === 'demo') { sb.auth.signOut({ scope: 'local' }); show('s-login'); $('login-err').textContent = 'This is a demo login. Open it in the KIRO app: www.kirobill.com/app → Sign in.'; return; }
      afterPassword();
    }, function () { afterPassword(); });
  }
  function callTeam(body) {
    return sb.functions.invoke('team', { body: body }).then(function (r) {
      if (!r.error) return r.data;
      var ctx = r.error.context;
      return (ctx && ctx.json ? ctx.json().catch(function () { return {}; }) : Promise.resolve({})).then(function (j) { throw new Error((j && j.error) || 'Could not reach the server. Try again.'); });
    });
  }
  $('op-go').onclick = function () {
    var pw = $('op-pw').value, pw2 = $('op-pw2').value;
    if (pw.length < 10 || !/[A-Za-z]/.test(pw) || !/[0-9]/.test(pw)) { $('op-err').textContent = 'Use at least 10 signs, with letters and numbers.'; return; }
    if (pw !== pw2) { $('op-err').textContent = 'The two passwords are not the same.'; return; }
    $('op-go').disabled = true; $('op-err').textContent = '';
    callTeam({ action: 'own_password', password: pw }).then(function () {
      $('op-go').disabled = false; $('op-pw').value = ''; $('op-pw2').value = '';
      afterPassword();
    }).catch(function (e) { $('op-go').disabled = false; $('op-err').textContent = e.message; });
  };
  $('op-out').onclick = function () { sb.auth.signOut({ scope: 'local' }).then(function () { show('s-login'); }); };
  $('pw').addEventListener('keydown', function (e) { if (e.key === 'Enter') $('login').click(); });
  // Forgot password (owner 27 Dec 2026): we email a 6-digit code; they type it here with a new password.
  // Same screen and same check as the first-time setup code (a Supabase recovery code), so one path is tested.
  var resetMode = false;
  function setupScreen(reset) {
    resetMode = reset;
    $('su-title').textContent = reset ? 'Reset your password' : 'Set up your login';
    $('su-intro').textContent = reset ? 'We emailed you a 6-digit code. Type it here with a new password. The code works once.' : 'The KIRO founder gave you a setup code. It works once.';
    $('su-code-l').textContent = reset ? 'Code from the email' : 'Setup code';
    $('su-go').textContent = reset ? 'Set new password' : 'Set password and continue';
    $('su-resend').classList.toggle('hidden', !reset);
    $('su-err').textContent = ''; show('s-setup'); $(reset ? 'su-code' : 'su-em').focus();
  }
  function sendReset(em) {
    return sb.auth.resetPasswordForEmail(em, { redirectTo: location.origin + location.pathname });
  }
  $('forgot').onclick = function () {
    var em = $('em').value.trim();
    if (!EMAIL.test(em)) { $('login-err').textContent = 'Type your email first, then click Forgot password.'; return; }
    $('forgot').disabled = true;
    sendReset(em).then(function () {
      $('forgot').disabled = false; $('su-em').value = em; setupScreen(true);
    }, function () { $('forgot').disabled = false; $('login-err').textContent = 'Could not send the code. Check the internet and try again.'; });
  };
  $('su-resend').onclick = function () {
    var em = $('su-em').value.trim();
    if (!EMAIL.test(em)) { $('su-err').textContent = 'Type your email.'; return; }
    $('su-resend').disabled = true;
    sendReset(em).then(function () { $('su-err').textContent = 'A new code is on its way. Use the newest email.'; },
      function () { $('su-err').textContent = 'Could not send the code. Try again.'; })
      .then(function () { setTimeout(function () { $('su-resend').disabled = false; }, 30000); });
  };
  // First time: the founder's setup code (a one-time Supabase recovery code) + a new password, then the authenticator.
  var settingUp = false;
  $('first').onclick = function () { $('su-em').value = $('em').value.trim(); setupScreen(false); };
  $('su-back').onclick = function () { show('s-login'); };
  $('su-go').onclick = function () {
    var em = $('su-em').value.trim(), code = $('su-code').value.trim(), pw = $('su-pw').value, pw2 = $('su-pw2').value;
    if (!EMAIL.test(em)) { $('su-err').textContent = 'Type your email.'; return; }
    code = code.replace(/\s/g, '');
    if (!/^[0-9]{6,10}$/.test(code)) { $('su-err').textContent = resetMode ? 'Type the 6-digit code from the email.' : 'Type the setup code (numbers only).'; return; }
    if (pw.length < 10) { $('su-err').textContent = 'The password needs at least 10 characters.'; return; }
    if (pw !== pw2) { $('su-err').textContent = 'The two passwords are not the same.'; return; }
    $('su-err').textContent = ''; $('su-go').disabled = true; settingUp = true;
    sb.auth.verifyOtp({ email: em, token: code, type: 'recovery' }).then(function (r) {
      if (r.error) throw new Error(resetMode ? 'That code is wrong, used or expired. Click Send a new code.' : 'That code is wrong, used or expired. Ask the founder for a new one.');
      return sb.auth.updateUser({ password: pw }).then(function (u) { if (u.error) throw new Error(plainErr(u.error)); });
    }).then(function () {
      settingUp = false; $('su-go').disabled = false; $('su-code').value = ''; $('su-pw').value = ''; $('su-pw2').value = '';
      afterPassword();
    }).catch(function (e) { settingUp = false; $('su-go').disabled = false; $('su-err').textContent = e.message; });
  };
  $('verify').onclick = function () {
    var code = $('code').value.trim();
    if (!/^[0-9]{6}$/.test(code)) { $('mfa-err').textContent = 'Type the 6-digit code.'; return; }
    $('verify').disabled = true;
    sb.auth.mfa.challengeAndVerify({ factorId: factorId, code: code }).then(function (r) {
      $('verify').disabled = false;
      if (r.error) { $('mfa-err').textContent = 'That code is wrong or expired. Try the new code.'; return; }
      start();
    });
  };
  $('code').addEventListener('keydown', function (e) { if (e.key === 'Enter') $('verify').click(); });
  $('out').onclick = function () { $('tm-code').textContent = ''; $('tm-out').classList.add('hidden'); sb.auth.signOut({ scope: 'local' }).then(function () { me = null; shops = []; accounts = []; show('s-login'); }); };

  // ----- the portal
  function start() {
    return rpc('admin_me').then(function (m) {
      me = m; show('s-portal');
      $('who-role').textContent = ROLE_NAME[m.role] || m.role;
      $('who-name').textContent = m.name || m.email || '';
      $('tabs').innerHTML = TABS.filter(function (t) { return t[2].indexOf(m.role) >= 0; }).map(function (t, i) {
        return '<button type="button" class="tab" role="tab" data-tab="' + t[0] + '" aria-selected="' + (i === 0) + '" aria-controls="t-' + t[0] + '">' + t[1] + '</button>';
      }).join('');
      openTab('overview');
    }).catch(function (e) {
      show('s-login');
      $('login-err').textContent = /role|not_allowed|portal/i.test(e.message) ? 'This login is not in the KIRO team.' : e.message;
    });
  }
  $('tabs').addEventListener('click', function (e) { var b = e.target.closest('[data-tab]'); if (b) openTab(b.dataset.tab); });
  $('tabs').addEventListener('keydown', function (e) {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    var all = Array.prototype.slice.call($('tabs').querySelectorAll('.tab')), i = all.indexOf(document.activeElement);
    if (i < 0) return; var n = all[(i + (e.key === 'ArrowRight' ? 1 : all.length - 1)) % all.length]; n.focus(); openTab(n.dataset.tab);
  });
  function openTab(name) {
    say(true, '');
    document.querySelectorAll('.tab').forEach(function (t) { t.setAttribute('aria-selected', String(t.dataset.tab === name)); t.tabIndex = t.dataset.tab === name ? 0 : -1; });
    TABS.forEach(function (t) { $('t-' + t[0]).classList.toggle('hidden', t[0] !== name); });
    ({ overview: loadOverview, renewals: loadShops, payments: loadPayments, accounts: loadAccounts, shops: loadShops, newshop: resetNewShop, stores: loadStores, team: loadTeam, demos: loadDemos, attendance: loadAttendance, activity: loadLog }[name] || function () {})();
  }

  // Overview
  function kpi(k, v, s, dark) { return '<div class="kpi' + (dark ? ' dark' : '') + '"><span class="k">' + esc(k) + '</span><span class="v">' + esc(v) + '</span>' + (s ? '<span class="s">' + esc(s) + '</span>' : '') + '</div>'; }
  function loadOverview() {
    rpc('admin_overview').then(function (o) {
      var st = o.by_status || {}, rev = o.plan_revenue || [], inr = rev.filter(function (r) { return r.currency === 'INR'; })[0];
      var cards = kpi('Shops', o.shops, '+' + o.new_7d + ' this week · +' + o.new_30d + ' in 30 days') +
        kpi('Paying shops', o.paying_shops, (st.active || 0) + ' active plans') +
        kpi('On free trial', st.trial || 0, o.trials_ending_48h + ' ending in 48 hours') +
        kpi('Ended or stopped', (st.expired || 0) + (st.cancelled || 0) + (st.paused || 0), 'Ready to win back');
      if (o.plan_revenue) {
        cards = kpi('Revenue this month', inr ? money(inr.month || 0, 'INR') : money(0, 'INR'), 'Plan payments', true) +
          kpi('Revenue, last 30 days', inr ? money(inr.d30 || 0, 'INR') : money(0, 'INR'), rev.filter(function (r) { return r.currency !== 'INR' && r.d30; }).map(function (r) { return money(r.d30, r.currency); }).join(' + ') || 'All in rupees', true) +
          kpi('Revenue, all time', inr ? money(inr.all || 0, 'INR') : money(0, 'INR'), rev.length > 1 ? 'Plus ' + (rev.length - 1) + ' other currencies' : '', true) + cards;
        var op = (o.online_payments_30d || [])[0];
        cards += kpi('Shops\u2019 online payments, 30 days', op ? money(op.amount, op.currency) : money(0, 'INR'), op ? op.count + ' paid by customers (to the shops)' : 'None yet');
      }
      $('kpis').innerHTML = cards;
      var days = o.signups_30d || [], max = Math.max.apply(null, days.map(function (d) { return d.n; }).concat([1]));
      $('bars').replaceChildren.apply($('bars'), days.map(function (d) {   // heights set through the DOM (no inline style text, for the page's security policy)
        var i = document.createElement('i'); if (!d.n) i.className = 'zero';
        i.style.height = Math.max(3, Math.round(d.n / max * 100)) + '%'; i.title = fmtD(d.day) + ': ' + d.n; return i;
      }));
      $('bars').setAttribute('aria-label', 'Sign-ups per day for 30 days: ' + days.reduce(function (a, d) { return a + d.n; }, 0) + ' in total');
      var list = function (obj, names) { var k = Object.keys(obj || {}).sort(function (a, b) { return obj[b] - obj[a]; }); return k.length ? k.map(function (x) { return '<div><span>' + esc((names && names[x]) || x) + '</span><b>' + esc(obj[x]) + '</b></div>'; }).join('') : '<p class="muted">No shops yet.</p>'; };
      $('by-country').innerHTML = list(o.by_country, { IN: 'India', AE: 'UAE', GB: 'United Kingdom', US: 'United States', CA: 'Canada', AU: 'Australia' });
      $('by-plan').innerHTML = list(o.by_plan, { basic: 'KIRO (old Basic)', pro: 'KIRO', custom: 'KIRO, more outlets', none: 'No plan' });
    }).catch(function (e) { say(false, e.message); });
  }

  // Shops and renewals (both from admin_list_shops)
  function liveOf(s) { return s.status && ['active', 'trial', 'cancelled'].indexOf(s.status) >= 0 && new Date(s.current_period_end) > new Date(); }
  function statusTag(s) {
    if (!s.status) return '<span class="tag t-wait">No plan</span>';
    var live = liveOf(s), soon = live && new Date(s.current_period_end) - new Date() < 30 * 864e5;
    return '<span class="tag ' + (!live ? 't-bad' : soon ? 't-wait' : 't-ok') + '">' + esc(!live && (s.status === 'active' || s.status === 'trial') ? 'ended' : s.status) + '</span>';
  }
  function subButtons(k) {
    if (!canEdit()) return '';
    var s = shops[k], live = liveOf(s);
    return '<div class="acts"><button type="button" class="gold sm" data-sub="mark_paid" data-k="' + k + '">Mark paid · 1 year</button>' +
      (live ? '<button type="button" class="red sm" data-sub="stop" data-k="' + k + '">Stop</button>' : '') +
      (!live && s.status && new Date(s.current_period_end) > new Date() ? '<button type="button" class="ghost sm" data-sub="resume" data-k="' + k + '">Resume</button>' : '') + '</div>';
  }
  // ---------- plan discounts (owner 29 Dec 2026): Founder and CEO; one per shop, with an end date and a reason ----------
  var offers = {};
  function offerText(o) {
    var v = o.kind === 'percent' ? o.value + '% off' : o.kind === 'amount_off' ? money(o.value, 'INR') + ' off' : 'special price ' + money(o.value, 'INR') + ' + GST';
    return v + (o.live ? ' till ' + fmtD(o.ends_at) : ' (ended)');
  }
  function openDisc(s) {
    disc = s; var o = offers[s.company_id];
    $('disc-title').textContent = 'Discount: ' + s.name + ' (' + (s.shop_no || '') + ')';
    $('disc-now').textContent = o ? 'Now: ' + offerText(o) + '. Total ' + money(o.quote.total_paise, 'INR') + ' incl. GST. Reason: ' + o.reason : 'No discount now. Normal price: Rs 14,999 + 18% GST = ' + money(1769882, 'INR') + ' a year.';
    $('disc-kind').value = o && o.live ? o.kind : 'percent';
    $('disc-val').value = o && o.live ? (o.kind === 'percent' ? o.value : String(o.value / 100)) : '';
    $('disc-days').value = '30'; $('disc-reason').value = ''; $('disc-err').textContent = '';
    $('disc-clear').classList.toggle('hidden', !o); discHint();
    $('d-disc').showModal();
  }
  var disc = null;
  function discHint() { $('disc-unit').textContent = $('disc-kind').value === 'percent' ? '% off (1 to 99)' : $('disc-kind').value === 'amount_off' ? 'Rs off the yearly price' : 'Rs a year, before GST'; }
  $('disc-kind').addEventListener('change', discHint);
  $('disc-cancel').onclick = function () { $('d-disc').close(); };
  $('disc-go').onclick = function () {
    var kind = $('disc-kind').value, raw = $('disc-val').value.replace(/[, ]/g, ''), reason = $('disc-reason').value.trim(), v;
    if (kind === 'percent') { if (!/^\d{1,2}$/.test(raw) || +raw < 1) { $('disc-err').textContent = 'Type a percent from 1 to 99.'; return; } v = +raw; }
    else { if (!/^\d+(\.\d{1,2})?$/.test(raw) || Number(raw) <= 0) { $('disc-err').textContent = 'Type an amount in rupees, like 3000.'; return; } v = Math.round(Number(raw) * 100); }
    if (reason.length < 3) { $('disc-err').textContent = 'Type a short reason.'; return; }
    $('disc-go').disabled = true;
    rpc('admin_set_offer', { p: { company_id: disc.company_id, kind: kind, value: v, days: +$('disc-days').value, reason: reason } }).then(function (r) {
      $('disc-go').disabled = false; $('d-disc').close();
      say(true, 'Discount saved for ' + disc.name + '. They now pay ' + money(r.quote.total_paise, 'INR') + ' incl. GST, till ' + fmtD(r.ends_at) + '.');
      loadShops();
    }).catch(function (e) { $('disc-go').disabled = false; $('disc-err').textContent = e.message.replace(/^invalid_input:\s*/, ''); });
  };
  $('disc-clear').onclick = function () {
    rpc('admin_clear_offer', { p_company: disc.company_id }).then(function () { $('d-disc').close(); say(true, 'Discount removed for ' + disc.name + '. Normal price again.'); loadShops(); })
      .catch(function (e) { $('disc-err').textContent = e.message; });
  };
  function loadShops() {
    var offersP = canEdit() ? rpc('admin_offers').then(function (d) { offers = {}; (d || []).forEach(function (o) { offers[o.company_id] = o; }); }).catch(function () { offers = {}; }) : Promise.resolve();
    return Promise.all([rpc('admin_list_shops'), offersP]).then(function (r) { shops = r[0] || []; drawShops(); drawRenewals(); }).catch(function (e) { say(false, e.message); });
  }
  function drawRenewals() {
    var soon = shops.map(function (s, k) { return { s: s, k: k }; }).filter(function (x) { return !x.s.current_period_end || new Date(x.s.current_period_end) - new Date() < 30 * 864e5 || !liveOf(x.s); })
      .sort(function (a, b) { return new Date(a.s.current_period_end || 0) - new Date(b.s.current_period_end || 0); });
    $('ren-rows').innerHTML = soon.map(function (x) {
      var s = x.s;
      return '<tr><td><b>' + esc(s.name) + '</b><div class="muted"><span class="shopno">' + esc(s.shop_no || '') + '</span> · ' + esc(s.country_code) + '</div></td><td>' + esc(s.plan_code || '') + '</td><td>' + statusTag(s) + '</td><td>' + fmtD(s.current_period_end) + '</td><td>' + esc(s.owner_email || '') + '</td><td>' + subButtons(x.k) + '</td></tr>';
    }).join('') || '<tr><td colspan="6" class="muted">Nothing due in the next 30 days.</td></tr>';
  }
  function drawShops() {
    var q = $('shop-q').value.trim().toLowerCase();
    $('shop-count').textContent = shops.length + (shops.length === 1 ? ' shop' : ' shops');
    $('shop-rows').innerHTML = shops.map(function (s, k) { return { s: s, k: k }; }).filter(function (x) { var lic = (x.s.licence_no || '').toLowerCase(); return !q || ((x.s.shop_no || '') + ' ' + x.s.name + ' ' + (x.s.owner_email || '') + ' ' + lic + ' ' + lic.replace(/-/g, '')).toLowerCase().indexOf(q) >= 0; }).map(function (x) {
      var s = x.s, k = x.k;
      var of = offers[s.company_id];
      return '<tr><td><span class="shopno">' + esc(s.shop_no || '') + '</span>' + (of && of.live ? '<div><span class="tag t-wait" title="' + esc(of.reason) + '">' + esc(offerText(of)) + '</span></div>' : '') + (s.licence_no ? '<div class="muted lic" title="Licence number">' + esc(s.licence_no) + '</div>' : '') + '</td><td><b>' + esc(s.name) + '</b><div class="muted">' + esc(s.country_code) + ' · since ' + fmtD(s.created_at) + '</div></td><td>' + esc(s.plan_code || '') + '</td><td>' + statusTag(s) + '</td><td>' + fmtD(s.current_period_end) + '</td>' +
        '<td>' + esc(s.outlets) + '</td><td>' + esc(s.owner_email || (me.role === 'cmo' ? '—' : '')) + '</td><td class="num">' + esc(s.staff_count) + '</td><td class="num">' + esc(s.bills_count) + '</td><td>' + (s.last_sync ? fmtD(s.last_sync) : '<span class="muted">never</span>') + '</td>' +
        '<td>' + (canEdit() ? '<div class="acts"><button type="button" class="ghost sm" data-people="' + k + '">People &amp; devices</button><button type="button" class="ghost sm" data-plan="' + k + '">Plan</button><button type="button" class="ghost sm" data-disc="' + k + '">Discount</button>' + (s.licence_no ? '<button type="button" class="ghost sm" data-lic="' + k + '">Send licence</button>' : '') + (me.role === 'founder' ? '<button type="button" class="ghost sm danger" data-del="' + k + '">Delete</button>' : '') + '</div>' + subButtons(k) : '') + '</td></tr>';
    }).join('') || '<tr><td colspan="11" class="muted">No shops' + (q ? ' match.' : ' yet.') + '</td></tr>';
  }
  $('shop-q').addEventListener('input', drawShops);

  // Razorpay payments to KIRO: on or off (founder only; the CEO sees it). Server: 0034 admin_switches / admin_set_razorpay.
  var rzpOn = true;
  function drawRzp(d) {
    rzpOn = d.razorpay_on !== false;
    var sw = $('rzp-sw'), founder = me && me.role === 'founder';
    sw.setAttribute('aria-checked', String(rzpOn)); sw.classList.toggle('off', !rzpOn); $('rzp-lbl').textContent = rzpOn ? 'On' : 'Off';
    sw.disabled = !founder; sw.title = founder ? '' : 'Only the founder can change this';
    $('rzp-state').textContent = (rzpOn ? 'On: new shops can pay online.' : 'Off: new shops cannot pay online right now.') +
      (d.changed_at ? ' Changed ' + fmtDT(d.changed_at) + (d.reason ? ' (' + d.reason + ')' : '') + '.' : '');
  }
  function loadRzp() {
    rpc('admin_switches', {}).then(drawRzp).catch(function (e) {
      $('rzp-state').textContent = /admin_switches|function/i.test(e.message) ? 'The switch is not on the server yet (database update 0034).' : e.message;
      $('rzp-sw').disabled = true;
    });
  }
  function setRzp(on, why) {
    $('rzp-sw').disabled = true;
    return rpc('admin_set_razorpay', { p_on: on, p_reason: why || null }).then(function () {
      say(true, on ? 'Razorpay payments to KIRO are on.' : 'Razorpay payments to KIRO are off.'); loadRzp();
    }).catch(function (e) { $('rzp-sw').disabled = false; throw e; });
  }
  $('rzp-sw').onclick = function () {
    if (rzpOn) { $('rzp-reason').value = ''; $('rzp-err').textContent = ''; $('d-rzp').showModal(); $('rzp-reason').focus(); return; }
    setRzp(true).catch(function (e) { say(false, e.message); });
  };
  $('rzp-cancel').onclick = function () { $('d-rzp').close(); };
  $('rzp-go').onclick = function () {
    var why = $('rzp-reason').value.trim();
    if (why.length < 3) { $('rzp-err').textContent = 'Write the reason (it is saved in the activity log).'; return; }
    $('rzp-go').disabled = true;
    setRzp(false, why).then(function () { $('rzp-go').disabled = false; $('d-rzp').close(); }, function (e) { $('rzp-go').disabled = false; $('rzp-err').textContent = e.message; });
  };

  // Payments
  function loadPayments() {
    loadRzp();
    rpc('admin_plan_payments', { p_limit: 200, p_offset: 0 }).then(function (d) {
      d = d || [];
      var by = {}; d.forEach(function (p) { by[p.currency_code] = (by[p.currency_code] || 0) + Number(p.amount_minor); });
      $('pay-total').textContent = d.length ? d.length + ' payments · ' + Object.keys(by).map(function (c) { return money(by[c], c); }).join(' + ') : '';
      $('pay-rows').innerHTML = d.map(function (p) {
        return '<tr><td>' + fmtD(p.paid_at) + '</td><td>' + esc(p.shop || '') + '</td><td class="num"><b>' + esc(money(Number(p.amount_minor), p.currency_code)) + '</b></td><td>' + esc(p.payment_gateway === 'manual' ? 'Recorded by hand' : p.payment_gateway) + '</td><td><code>' + esc(p.gateway_payment_id || '') + '</code></td></tr>';
      }).join('') || '<tr><td colspan="5" class="muted">No plan payments yet.</td></tr>';
    }).catch(function (e) { say(false, e.message); });
  }

  // Accounts
  function loadAccounts() {
    rpc('admin_accounts', { p_search: $('acc-q').value.trim() }).then(function (d) {
      accounts = d || [];
      $('acc-rows').innerHTML = accounts.map(function (a, k) {
        return '<tr><td><b>' + esc(a.person) + '</b><div class="muted">' + esc(a.role === 'owner' ? 'Owner' : 'Manager') + '</div></td><td>' + esc(a.shop) + '</td><td>' + esc(a.email || '') + (a.phone ? '<div class="muted">' + esc(a.phone) + '</div>' : '') + '</td>' +
          '<td>' + (a.last_sign_in_at ? fmtDT(a.last_sign_in_at) : '<span class="muted">never</span>') + '</td>' +
          '<td>' + (a.locked ? '<span class="tag t-bad">Locked</span>' : a.email_confirmed ? '<span class="tag t-ok">Active</span>' : '<span class="tag t-wait">Email not confirmed</span>') + '</td>' +
          '<td><div class="acts"><button type="button" class="ghost sm" data-acc="reset" data-k="' + k + '"' + (a.email ? '' : ' disabled') + '>Send reset email</button>' +
          '<button type="button" class="ghost sm" data-acc="sign_out" data-k="' + k + '">Sign out everywhere</button>' +
          (a.locked ? '<button type="button" class="gold sm" data-acc="unlock" data-k="' + k + '">Unlock</button>' : '<button type="button" class="red sm" data-acc="lock" data-k="' + k + '">Lock</button>') + '</div></td></tr>';
      }).join('') || '<tr><td colspan="6" class="muted">No accounts found.</td></tr>';
    }).catch(function (e) { say(false, e.message); });
  }
  $('acc-go').onclick = loadAccounts;
  $('acc-q').addEventListener('keydown', function (e) { if (e.key === 'Enter') loadAccounts(); });

  // One confirm box for every change: a reason is always asked, and it goes in the activity logs.
  var ACT_TEXT = {
    mark_paid: ['Mark paid · 1 year', 'Records the payment and adds one year from the later of today or the current end date.'],
    stop: ['Stop subscription', 'The plan ends now. The shop can still sign in and download its data, but cannot make new bills.'],
    resume: ['Resume subscription', 'Switches the plan back on until its paid end date.'],
    reset: ['Send password reset email', 'Supabase emails the owner a link to choose a new password. Nobody else sees it.'],
    sign_out: ['Sign out everywhere', 'Ends every session of this account on every device. They can sign in again.'],
    lock: ['Lock account', 'Signs them out everywhere and stops them signing in until unlocked.'],
    unlock: ['Unlock account', 'They can sign in again.']
  };
  function openAct(kind, target) {
    act = { kind: kind, target: target };
    $('act-title').textContent = ACT_TEXT[kind][0] + ': ' + (target.name || target.person || '');
    $('act-desc').textContent = ACT_TEXT[kind][1];
    $('act-pay').classList.toggle('hidden', kind !== 'mark_paid');
    if (kind === 'mark_paid') {
      var cur = { IN: 'INR', AE: 'AED', GB: 'GBP', US: 'USD', CA: 'CAD', AU: 'AUD' }[target.country_code] || 'INR';
      $('act-cur').value = cur; $('act-amount').value = ''; $('act-ref').value = '';
    }
    $('act-reason').value = kind === 'mark_paid' ? 'Yearly renewal' : ''; $('act-err').textContent = '';
    $('d-act').showModal();
  }
  $('act-cancel').onclick = function () { $('d-act').close(); };
  $('act-go').onclick = function () {
    var reason = $('act-reason').value.trim(), k = act.kind, t = act.target, p;
    if (reason.length < 3) { $('act-err').textContent = 'Type a reason.'; return; }
    if (k === 'mark_paid') {
      var amt = $('act-amount').value.replace(/[, ]/g, ''), ref = $('act-ref').value.trim();
      if (!/^\d+(\.\d{1,2})?$/.test(amt) || Number(amt) <= 0) { $('act-err').textContent = 'Type the amount received, like 24999.'; return; }
      if (ref.length < 3) { $('act-err').textContent = 'Type the payment reference.'; return; }
      var minor = Math.round(Number(amt) * 100);   // whole paise/cents from here on
      p = rpc('admin_subscription_action', { p_company: t.company_id, p_action: k, p_reason: reason, p_amount_minor: minor, p_currency: $('act-cur').value, p_reference: ref });
    } else if (k === 'stop' || k === 'resume') {
      p = rpc('admin_subscription_action', { p_company: t.company_id, p_action: k, p_reason: reason });
    } else if (k === 'reset') {
      p = rpc('admin_password_reset', { p_user: t.user_id, p_reason: reason }).then(function (email) {
        return sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + '/app/' }).then(function (r) { if (r.error) throw new Error(plainErr(r.error)); });
      });
    } else {
      p = rpc('admin_account_action', { p_user: t.user_id, p_action: k, p_reason: reason });
    }
    $('act-go').disabled = true;
    p.then(function () {
      $('act-go').disabled = false; $('d-act').close();
      say(true, ACT_TEXT[k][0] + ': done for ' + (t.name || t.person || t.email) + '.');
      if (['reset', 'sign_out', 'lock', 'unlock'].indexOf(k) >= 0) loadAccounts(); else loadShops();
    }).catch(function (e) { $('act-go').disabled = false; $('act-err').textContent = e.message; });
  };
  document.addEventListener('click', function (e) {
    var b = e.target.closest('button[data-sub], button[data-acc], button[data-plan], button[data-people], button[data-lic], button[data-disc], button[data-del]'); if (!b) return;
    if (b.dataset.del != null) { openDel(shops[+b.dataset.del]); return; }
    if (b.dataset.disc != null) { openDisc(shops[+b.dataset.disc]); return; }
    if (b.dataset.people != null) { openPeople(shops[+b.dataset.people]); return; }
    if (b.dataset.lic != null) { openLicence(shops[+b.dataset.lic]); return; }
    if (b.dataset.sub) openAct(b.dataset.sub, shops[+b.dataset.k]);
    else if (b.dataset.acc) openAct(b.dataset.acc, accounts[+b.dataset.k]);
    else openPlan(shops[+b.dataset.plan]);
  });


  // ----- Delete a test or demo shop (founder only, 31 Dec 2026). Typed shop number + reason; a paid shop asks twice.
  var delShop = null, delPaidOk = false;
  function openDel(s) {
    delShop = s; delPaidOk = false;
    $('del-title').textContent = 'Delete ' + s.name + ' (' + (s.shop_no || '') + ')';
    $('del-no').value = ''; $('del-reason').value = ''; $('del-err').textContent = ''; $('del-go').textContent = 'Delete for good'; $('del-go').disabled = false;
    $('d-del').showModal();
  }
  $('del-cancel').onclick = function () { $('d-del').close(); };
  $('del-go').onclick = function () {
    var no = $('del-no').value.trim().toUpperCase(), why = $('del-reason').value.trim();
    if (no !== String(delShop.shop_no || '').toUpperCase()) { $('del-err').textContent = 'Type the shop number exactly: ' + delShop.shop_no; return; }
    if (why.length < 3) { $('del-err').textContent = 'Give a reason.'; return; }
    $('del-go').disabled = true;
    rpc('admin_delete_shop', { p_company: delShop.company_id, p_shop_no_typed: no, p_reason: why, p_paid_ok: delPaidOk }).then(function (d) {
      $('del-go').disabled = false;
      if (d && d.reason === 'paid') { delPaidOk = true; $('del-err').textContent = 'This shop has paid KIRO. Press the button again only if you are sure.'; $('del-go').textContent = 'Yes, delete a paid shop'; return; }
      $('d-del').close(); say(true, (d.shop_no || delShop.shop_no) + ' deleted' + (d.logins_removed ? ', ' + d.logins_removed + ' logins removed.' : '.')); loadShops();
    }).catch(function (e) { $('del-go').disabled = false; $('del-err').textContent = e.message; });
  };

  // ----- KIRO team attendance (31 Dec 2026): everyone checks in and out; founder and CEO see the team and correct days.
  var atData = null, atFix = null;
  function tHM(t) { return t ? new Date(t).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' }) : ''; }
  function hm24(t) { return t ? new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Kolkata' }) : ''; }
  function hrs(m) { return m == null ? '' : (Math.floor(m / 60) + 'h ' + String(m % 60).padStart(2, '0') + 'm'); }
  function dayName(d) { return new Date(d + 'T12:00:00+05:30').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' }); }
  var ST_NAME = { present: 'Present', absent: 'Absent', leave: 'On leave', holiday: 'Holiday' };
  function stTag(a) {
    if (!a) return '<span class="tag t-bad">Absent</span>';
    if (a.status !== 'present') return '<span class="tag ' + (a.status === 'absent' ? 't-bad' : 't-wait') + '">' + ST_NAME[a.status] + '</span>';
    return '<span class="tag t-ok">Present</span>' + (a.late ? ' <span class="tag t-wait">Late</span>' : '') + (a.corrected ? ' <span class="muted" title="' + esc(a.correction || '') + '">corrected</span>' : '');
  }
  function istDate(off) { var d = new Date(Date.now() + 330 * 60000 - (off || 0) * 864e5); return d.toISOString().slice(0, 10); }
  function loadAttendance() {
    rpc('team_my_attendance', { p_days: 14 }).then(function (d) {
      var today = (d.days || []).filter(function (x) { return x.day === d.today; })[0];
      $('at-today').textContent = !today ? 'Not checked in today. Work starts at ' + d.start_time + '.' :
        today.out_at ? 'Today: in ' + tHM(today.in_at) + ', out ' + tHM(today.out_at) + ' (' + hrs(today.minutes) + ').' : 'Checked in at ' + tHM(today.in_at) + (today.late ? ' (late)' : '') + '. Working ' + hrs(today.minutes) + '.';
      $('at-in').disabled = !!(today && !today.out_at && today.in_at);
      $('at-out').disabled = !(today && today.in_at && !today.out_at);
      $('at-mine').innerHTML = (d.days || []).map(function (a) { return '<tr><td>' + dayName(a.day) + '</td><td>' + tHM(a.in_at) + '</td><td>' + tHM(a.out_at) + '</td><td>' + hrs(a.minutes) + '</td><td>' + stTag(a) + '</td></tr>'; }).join('') || '<tr><td colspan="5" class="muted">No days yet.</td></tr>';
    }).catch(function (e) { say(false, e.message); });
    var boss = me.role === 'founder' || me.role === 'ceo';
    $('at-team-card').classList.toggle('hidden', !boss);
    $('at-start-wrap').classList.toggle('hidden', me.role !== 'founder'); $('at-start-save').classList.toggle('hidden', me.role !== 'founder');
    if (boss) { if (!$('at-from').value) { $('at-from').value = istDate(6); $('at-to').value = istDate(0); } loadTeamAtt(); }
  }
  $('at-in').onclick = function () { $('at-in').disabled = true; rpc('team_check_in', {}).then(function () { say(true, 'Checked in.'); loadAttendance(); }).catch(function (e) { $('at-in').disabled = false; say(false, e.message); }); };
  $('at-out').onclick = function () { $('at-out').disabled = true; rpc('team_check_out', {}).then(function () { say(true, 'Checked out.'); loadAttendance(); }).catch(function (e) { $('at-out').disabled = false; say(false, e.message); }); };
  function workDays(from, to) { var out = [], d = new Date(from + 'T12:00:00Z'); while (d.toISOString().slice(0, 10) <= to) { if (d.getUTCDay() !== 0) out.push(d.toISOString().slice(0, 10)); d = new Date(d.getTime() + 864e5); } return out; }
  function loadTeamAtt() {
    var from = $('at-from').value, to = $('at-to').value;
    rpc('admin_team_attendance', { p_from: from, p_to: to }).then(function (d) {
      atData = d; $('at-start').value = d.start_time;
      var days = workDays(from, to < d.today ? to : d.today), rows = [], tot = { p: 0, l: 0, a: 0 };
      $('at-team').innerHTML = (d.people || []).map(function (p, i) {
        var by = {}; p.days.forEach(function (a) { by[a.day] = a; });
        var c = { p: 0, late: 0, a: 0, lv: 0, m: 0 };
        days.forEach(function (day) {
          var a = by[day];
          if (!a) { if (day < d.today) c.a++; } else if (a.status === 'present') { c.p++; if (a.late) c.late++; c.m += a.minutes || 0; } else if (a.status === 'absent') c.a++; else c.lv++;
          if (a || day < d.today) rows.push({ day: day, p: p, i: i, a: a });
        });
        tot.p += c.p; tot.l += c.late; tot.a += c.a;
        var t = by[d.today];
        return '<tr><td><b>' + esc(p.name) + '</b></td><td>' + esc(ROLE_NAME[p.role] || p.role) + '</td><td class="num">' + c.p + '</td><td class="num">' + c.late + '</td><td class="num">' + c.a + '</td><td class="num">' + c.lv + '</td><td class="num">' + hrs(c.m) + '</td><td>' + (t ? (t.in_at ? 'In ' + tHM(t.in_at) + (t.out_at ? ' · out ' + tHM(t.out_at) : '') : stTag(t)) : '<span class="muted">Not in</span>') + '</td><td><button type="button" class="ghost sm" data-atfix="' + i + '|' + d.today + '">Correct</button></td></tr>';
      }).join('') || '<tr><td colspan="9" class="muted">No team yet.</td></tr>';
      rows.sort(function (x, y) { return x.day < y.day ? 1 : x.day > y.day ? -1 : x.p.name.localeCompare(y.p.name); });
      $('at-days').innerHTML = rows.map(function (r) { var a = r.a; return '<tr><td>' + dayName(r.day) + '</td><td>' + esc(r.p.name) + '</td><td>' + tHM(a && a.in_at) + '</td><td>' + tHM(a && a.out_at) + '</td><td>' + hrs(a && a.minutes) + '</td><td>' + stTag(a) + '</td><td><button type="button" class="ghost sm" data-atfix="' + r.i + '|' + r.day + '">Correct</button></td></tr>'; }).join('') || '<tr><td colspan="7" class="muted">No days in this range.</td></tr>';
      $('at-sum').textContent = days.length + ' work days (Sundays left out). Present ' + tot.p + ', late ' + tot.l + ', absent ' + tot.a + '. Late = more than 10 minutes after ' + d.start_time + '.';
    }).catch(function (e) { say(false, e.message); });
  }
  $('at-load').onclick = loadTeamAtt;
  $('at-start-save').onclick = function () { rpc('admin_team_set_start', { p_time: $('at-start').value }).then(function (d) { say(true, 'Start time is now ' + d.start_time + '.'); loadTeamAtt(); }).catch(function (e) { say(false, e.message); }); };
  document.addEventListener('click', function (e) {
    var b = e.target.closest('button[data-atfix]'); if (!b || !atData) return;
    var parts = b.dataset.atfix.split('|'), p = atData.people[+parts[0]], a = p.days.filter(function (x) { return x.day === parts[1]; })[0];
    atFix = p; $('atfix-title').textContent = 'Correct a day: ' + p.name;
    $('atfix-day').value = parts[1]; $('atfix-day').max = atData.today;
    $('atfix-status').value = a ? a.status : 'present'; $('atfix-in').value = a && a.in_at ? hm24(a.in_at) : atData.start_time; $('atfix-out').value = a && a.out_at ? hm24(a.out_at) : '';
    $('atfix-reason').value = ''; $('atfix-err').textContent = ''; $('d-atfix').showModal();
  });
  $('atfix-cancel').onclick = function () { $('d-atfix').close(); };
  $('atfix-go').onclick = function () {
    var day = $('atfix-day').value, st = $('atfix-status').value, why = $('atfix-reason').value.trim();
    var t = function (v) { return v ? day + 'T' + v + ':00+05:30' : null; };
    if (!day) { $('atfix-err').textContent = 'Choose the day.'; return; }
    if (st === 'present' && !$('atfix-in').value) { $('atfix-err').textContent = 'Present needs an in time.'; return; }
    if (why.length < 3) { $('atfix-err').textContent = 'Give a reason.'; return; }
    rpc('admin_team_attendance_fix', { p_user: atFix.user_id, p_day: day, p_status: st, p_in: st === 'present' ? t($('atfix-in').value) : null, p_out: st === 'present' ? t($('atfix-out').value) : null, p_reason: why })
      .then(function () { $('d-atfix').close(); say(true, 'Saved for ' + atFix.name + '.'); loadTeamAtt(); })
      .catch(function (e) { $('atfix-err').textContent = e.message; });
  };

  // Send licence: the owner keeps their shop number and licence number for support. It never signs anyone in,
  // so it is safe to send by WhatsApp, SMS or email. Nothing is sent by KIRO: WhatsApp opens with the text typed.
  var licShop = null;
  function licenceText(s) {
    return 'Welcome to KIRO! Your shop: ' + s.name + ' (' + s.shop_no + ')\n\n' +
      'Licence no.: ' + s.licence_no + '\n\n' +
      'To open your shop:\n' +
      '1. Tap this link: https://www.kirobill.com/app/#login=' + s.licence_no + '\n' +
      '2. Type your mobile number or email (the one you gave KIRO) and the 6-digit code we send you.\n' +
      '3. Tap Open my shop. Your 3-day free trial starts then.\n\n' +
      'Keep this message for support. KIRO will never ask for your code or password.';
  }
  function openLicence(s) {
    if (!s || !s.licence_no) return;
    licShop = s;
    $('lic-title').textContent = 'Send licence: ' + s.name;
    $('lic-text').textContent = licenceText(s);
    $('lic-mobile').value = ''; $('lic-err').textContent = ''; $('lic-ok').textContent = '';
    $('d-lic').showModal();
  }
  window.__openLicenceByNo = function (no) { openLicence(shops.filter(function (x) { return x.shop_no === no; })[0]); };
  $('lic-wa').onclick = function () {
    if (!licShop) return;
    var m = $('lic-mobile').value.replace(/[\s-]/g, '').replace(/^\+?91/, '');
    if (m && !/^[6-9][0-9]{9}$/.test(m)) { $('lic-err').textContent = 'The mobile must be a 10-digit Indian number, or leave it empty and choose the contact in WhatsApp.'; return; }
    $('lic-err').textContent = '';
    var url = 'https://wa.me/' + (m ? '91' + m : '') + '?text=' + encodeURIComponent(licenceText(licShop));
    window.open(url, '_blank', 'noopener');
  };
  $('lic-copy').onclick = function () {
    if (!licShop) return;
    var t = licenceText(licShop);
    var done = function () { $('lic-ok').textContent = 'Copied. Paste it into SMS, email or WhatsApp.'; };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(done, function () { selectLic(); });
    else selectLic();
  };
  function selectLic() { var r = document.createRange(); r.selectNodeContents($('lic-text')); var sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(r); $('lic-ok').textContent = 'Selected. Press copy on your keyboard or phone.'; }
  $('lic-close').onclick = function () { $('d-lic').close(); licShop = null; };
  $('qr-lic-send').onclick = function () { var no = $('qr-no').textContent; $('d-qr').close(); stopQr(); window.__openLicenceByNo(no); };

  // Plan dialog (plan type, outlets, dates by hand)
  function openPlan(s) {
    planShop = s; $('plan-err').textContent = '';
    $('plan-title').textContent = 'Plan: ' + s.name;
    $('p-plan').value = 'pro';                                  // one plan (26 Dec 2026); every old code means it
    $('p-status').value = ['active', 'trial', 'paused', 'cancelled', 'expired'].indexOf(s.status) >= 0 ? s.status : 'active';
    var end = s.current_period_end ? new Date(s.current_period_end) : new Date(Date.now() + 365 * 864e5);
    $('p-end').value = end.toISOString().slice(0, 10); $('p-outlets').value = s.outlets || 1; $('p-reason').value = '';
    syncOutlets(); $('d-plan').showModal();
  }
  function syncOutlets() { $('p-outlets').disabled = false; }
  $('plan-cancel').onclick = function () { $('d-plan').close(); };
  $('plan-save').onclick = function () {
    var reason = $('p-reason').value.trim(), outlets = parseInt($('p-outlets').value, 10), end = $('p-end').value;
    if (reason.length < 3) { $('plan-err').textContent = 'Type a reason.'; return; }
    if (!end) { $('plan-err').textContent = 'Choose the date it is valid till.'; return; }
    if (!(outlets >= 1 && outlets <= 500)) { $('plan-err').textContent = 'Outlets must be 1 to 500.'; return; }
    $('plan-save').disabled = true;
    rpc('admin_set_plan_logged', { p_company: planShop.company_id, p_plan_code: outlets > 1 ? 'custom' : 'pro', p_status: $('p-status').value,
      p_period_end: new Date(end + 'T23:59:59+05:30').toISOString(), p_outlets: outlets, p_reason: reason }).then(function () {
      $('plan-save').disabled = false; $('d-plan').close(); say(true, 'Plan saved for ' + planShop.name + '.'); loadShops();
    }).catch(function (e) { $('plan-save').disabled = false; $('plan-err').textContent = e.message; });
  };

  // ----- New shop (founder, CEO). Only the KIRO team creates shops (owner decision 24 Dec 2026).
  var MOBILE = /^[6-9][0-9]{9}$/;
  function resetNewShop() {
    $('ns-err').textContent = '';
    if (!$('ns-end').value) $('ns-end').value = new Date(Date.now() + 365 * 864e5).toISOString().slice(0, 10);
    syncNewShop();
  }
  function syncNewShop() { $('ns-end-l').classList.toggle('hidden', $('ns-status').value !== 'active'); }
  $('ns-status').onchange = syncNewShop;
  $('ns-go').onclick = function () {
    var name = $('ns-name').value.trim(), owner = $('ns-owner').value.trim(), mobile = $('ns-mobile').value.replace(/\D/g, ''),
      email = $('ns-email').value.trim(), reason = $('ns-reason').value.trim(), status = $('ns-status').value, end = $('ns-end').value;
    var err = !name ? 'Type the shop name.' : !owner ? 'Type the owner\u2019s name.' :
      (!mobile && !email) ? 'Type the owner\u2019s mobile or email.' : (mobile && !MOBILE.test(mobile)) ? 'The mobile must be a 10-digit Indian number.' :
      (email && !EMAIL.test(email)) ? 'The email does not look right.' : (status === 'active' && !end) ? 'Choose the date the plan is paid till.' :
      reason.length < 3 ? 'Type a reason.' : '';
    if (err) { $('ns-err').textContent = err; return; }
    var p = { name: name, country_code: $('ns-country').value, outlet_type: $('ns-type').value, owner_name: owner,
      owner_mobile: mobile || null, owner_email: email || null, plan_code: $('ns-plan').value, status: status };
    if (status === 'active') p.period_end = new Date(end + 'T23:59:59+05:30').toISOString();
    $('ns-go').disabled = true; $('ns-err').textContent = '';
    rpc('admin_create_shop', { p: p, p_reason: reason }).then(function (r) {
      $('ns-go').disabled = false;
      ['ns-name', 'ns-owner', 'ns-mobile', 'ns-email', 'ns-reason'].forEach(function (id) { $(id).value = ''; });
      say(true, name + ' is created: shop number ' + r.shop_no + '. Now show the owner their QR.');
      loadShops().then(function () {
        showQr(r.owner_staff_id, { name: owner, role: 'owner' }, { name: name, shop_no: r.shop_no }, 'First sign-in for the owner');
      });
    }).catch(function (e) { $('ns-go').disabled = false; $('ns-err').textContent = e.message; });
  };

  // ----- People and devices of one shop
  var ROLE_LABEL = { owner: 'Owner', manager: 'Manager', cashier: 'Cashier', waiter: 'Captain / waiter', kitchen: 'Kitchen' };
  var pShop = null, people = [];
  function openPeople(s) {
    pShop = s; $('pp-title').textContent = 'People and devices: ' + s.name + ' (' + (s.shop_no || '') + ')';
    $('pp-err').textContent = ''; $('pp-ok').textContent = '';
    loadPeople(); if (!$('d-people').open) $('d-people').showModal();
  }
  function loadPeople() {
    return rpc('admin_shop_people', { p_company: pShop.company_id }).then(function (d) {
      people = d || [];
      $('pp-rows').innerHTML = people.map(function (x, k) {
        var dev = x.device_linked ? '<span class="tag t-ok">Linked</span>' + (x.last_sign_in_at ? '<div class="muted">last ' + fmtDT(x.last_sign_in_at) + '</div>' : '') :
          x.invite_open_until ? '<span class="tag t-wait">QR open</span><div class="muted">till ' + fmtDT(x.invite_open_until) + '</div>' : x.mobile || x.email ? '<span class="muted">No device</span>' : '<span class="muted">PIN only</span>';
        var btn = !x.active ? '<span class="muted">Turned off</span>' : x.device_linked ? '<button type="button" class="red sm" data-unlink="' + k + '">Unlink device</button>' :
          (x.mobile || x.email) ? '<button type="button" class="gold sm" data-qr="' + k + '">Show QR</button>' : '';
        return '<tr><td><b>' + esc(x.name) + '</b></td><td>' + esc(ROLE_LABEL[x.role] || x.role) + '</td><td>' + esc(x.mobile || '') + (x.email ? '<div class="muted">' + esc(x.email) + '</div>' : '') + '</td><td>' + dev + '</td><td><div class="acts">' + btn + '</div></td></tr>';
      }).join('') || '<tr><td colspan="5" class="muted">Nobody yet.</td></tr>';
    }).catch(function (e) { $('pp-err').textContent = e.message; });
  }
  $('pp-close').onclick = function () { $('d-people').close(); };
  $('pp-rows').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    if (b.dataset.qr != null) { var x = people[+b.dataset.qr]; showQr(x.staff_id, x, pShop, 'Device for ' + x.name); }
    if (b.dataset.unlink != null) {
      var y = people[+b.dataset.unlink];
      var why = window.prompt('Unlink ' + y.name + '\u2019s device? It loses access to this shop at once.\nType a reason (saved in the activity log):');
      if (!why || why.trim().length < 3) return;
      rpc('admin_unlink_device', { p_staff: y.staff_id, p_reason: why.trim() }).then(function () { $('pp-ok').textContent = y.name + '\u2019s device is unlinked.'; loadPeople(); })
        .catch(function (x2) { $('pp-err').textContent = x2.message; });
    }
  });
  $('pp-add').onclick = function () {
    var nm = $('pp-name').value.trim(), mob = $('pp-mobile').value.replace(/\D/g, ''), em = $('pp-email').value.trim(), why = $('pp-reason').value.trim();
    var err = !nm ? 'Type a name.' : (!mob && !em) ? 'Type a mobile or an email.' : (mob && !MOBILE.test(mob)) ? 'The mobile must be a 10-digit Indian number.' :
      (em && !EMAIL.test(em)) ? 'The email does not look right.' : why.length < 3 ? 'Type a reason.' : '';
    if (err) { $('pp-err').textContent = err; return; }
    $('pp-err').textContent = '';
    rpc('admin_add_person', { p_company: pShop.company_id, p_name: nm, p_role: $('pp-role').value, p_mobile: mob || null, p_email: em || null, p_reason: why }).then(function () {
      $('pp-ok').textContent = nm + ' is added. Tap Show QR when they are ready to scan.';
      ['pp-name', 'pp-mobile', 'pp-email', 'pp-reason'].forEach(function (id) { $(id).value = ''; }); loadPeople();
    }).catch(function (e) { $('pp-err').textContent = e.message; });
  };

  // ----- Sign-in QR: one-time, 15 minutes. The secret lives only in this dialog and is wiped when it closes.
  // The QR is a web address (www.kirobill.com/app/#join=...), so the owner's own Camera app can scan it and open KIRO.
  // The secret is after "#": browsers never send that part to the server.
  var qrTimer = null, qrFor = null;
  function stopQr() { clearInterval(qrTimer); qrTimer = null; $('qr-box').replaceChildren(); $('qr-no').textContent = ''; $('qr-lic').textContent = ''; }
  function showQr(staffId, person, shop, reason) {
    qrFor = { staffId: staffId, person: person, shop: shop, reason: reason };
    $('qr-title').textContent = 'Scan to sign in: ' + shop.name;
    $('qr-who').textContent = person.name + ' \u00b7 ' + (ROLE_LABEL[person.role] || person.role);
    $('qr-time').textContent = 'Making the QR\u2026'; $('qr-time').classList.remove('late');
    stopQr(); if (!$('d-qr').open) $('d-qr').showModal();
    rpc('admin_device_invite', { p_staff: staffId, p_reason: reason }).then(function (r) {
      var q = window.KiroQR.encode('https://www.kirobill.com/app/#join=' + r.qr, 'M'), path = window.KiroQR.toSvgPath(q, 4), ns = 'http://www.w3.org/2000/svg';
      var svg = document.createElementNS(ns, 'svg'); svg.setAttribute('viewBox', path.viewBox); svg.setAttribute('shape-rendering', 'crispEdges');
      svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', 'Sign-in QR for ' + person.name);
      var bg = document.createElementNS(ns, 'rect'); bg.setAttribute('width', '100%'); bg.setAttribute('height', '100%'); bg.setAttribute('fill', '#FFFFFF');
      var pa = document.createElementNS(ns, 'path'); pa.setAttribute('d', path.d); pa.setAttribute('fill', '#111111');
      svg.appendChild(bg); svg.appendChild(pa);
      $('qr-box').classList.remove('expired'); $('qr-box').replaceChildren(svg); $('qr-no').textContent = r.shop_no;
      var hit = shops.filter(function (x) { return x.shop_no === r.shop_no; })[0];
      $('qr-lic').textContent = (shop && shop.licence_no) || (hit && hit.licence_no) || '';
      var until = new Date(r.expires_at).getTime();
      var tick = function () {
        var left = Math.max(0, Math.round((until - Date.now()) / 1000));
        if (!left) { clearInterval(qrTimer); $('qr-box').classList.add('expired'); $('qr-time').textContent = 'This QR has expired. Tap Make a new QR.'; $('qr-time').classList.add('late'); return; }
        $('qr-time').textContent = 'Valid for ' + Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0');
        $('qr-time').classList.toggle('late', left < 60);
      };
      tick(); qrTimer = setInterval(tick, 1000);
      if (pShop && $('d-people').open) loadPeople();
    }).catch(function (e) { $('qr-time').textContent = e.message; $('qr-time').classList.add('late'); });
  }
  $('qr-new').onclick = function () { if (qrFor) showQr(qrFor.staffId, qrFor.person, qrFor.shop, 'New QR (' + qrFor.reason + ')'); };
  $('qr-close').onclick = function () { $('d-qr').close(); };
  $('d-qr').addEventListener('close', function () { stopQr(); qrFor = null; if (pShop && $('d-people').open) loadPeople(); });

  // App stores (24 Dec 2026): account deletion requests (Apple 5.1.1(v), Google Play) and the review code for
  // App Review / Google Play reviewers. Every action is in the portal log.
  var delReqs = [];
  function loadStores() {
    var keep = $('rv-shop').value;
    (shops.length ? Promise.resolve() : loadShops()).then(function () {
      $('rv-shop').innerHTML = '<option value="">Choose the review shop</option>' + shops.map(function (s) {
        return '<option value="' + esc(s.company_id) + '">' + esc((s.shop_no || '') + ' \u00b7 ' + s.name) + '</option>';
      }).join('');
      $('rv-shop').value = keep;
    });
    rpc('admin_deletion_requests', { p_status: $('del-filter').value || null }).then(function (d) { delReqs = d || []; drawDel(); }).catch(function (e) { say(false, e.message); });
  }
  function drawDel() {
    $('del-rows').innerHTML = delReqs.map(function (r, k) {
      var late = r.status === 'received' && new Date(r.due_by) - new Date() < 5 * 864e5;
      return '<tr><td>' + fmtD(r.created_at) + '<div class="muted">' + (r.source === 'app' ? 'In the app' : 'Web page') + '</div></td>' +
        '<td>' + (r.scope === 'shop' ? 'Whole shop' : r.scope === 'person' ? 'One sign-in' : 'Not known yet') + '</td>' +
        '<td><span class="shopno">' + esc(r.shop_no || '') + '</span><div>' + esc(r.shop_name || '') + '</div></td>' +
        '<td>' + esc(r.who || r.contact || '') + '<div class="muted">' + esc(r.reason || '') + '</div></td>' +
        '<td' + (late ? ' class="late"' : '') + '>' + (r.status === 'received' ? fmtD(r.due_by) : esc(r.status) + ' ' + fmtD(r.finished_at)) + '<div class="muted">' + esc(r.note || '') + '</div></td>' +
        '<td>' + (r.status === 'received' ? '<div class="acts"><button type="button" class="danger sm" data-delgo="' + k + '">Delete data</button><button type="button" class="ghost sm" data-delno="' + k + '">Reject</button></div>' : '') + '</td></tr>';
    }).join('') || '<tr><td colspan="6" class="muted">No requests.</td></tr>';
  }
  $('del-filter').addEventListener('change', loadStores);
  $('del-rows').addEventListener('click', function (e) {
    var go = e.target.closest('[data-delgo]'), no = e.target.closest('[data-delno]');
    var r = go ? delReqs[+go.dataset.delgo] : no ? delReqs[+no.dataset.delno] : null; if (!r) return;
    var company = null;
    if (go && !r.shop_name && r.scope !== 'person') {
      var sn = window.prompt('Which shop is this? Type its shop number after you have checked with the person (for example KR-IN-00001).', r.shop_no || '');
      if (!sn) return;
      var hit = shops.filter(function (s) { return (s.shop_no || '').toUpperCase() === sn.trim().toUpperCase(); })[0];
      if (!hit) { say(false, 'No shop with number ' + sn + '.'); return; }
      company = hit.company_id;
    }
    var label = go ? 'DELETE everything for ' + (r.shop_name || r.shop_no || r.who || 'this person') + '. This cannot be undone. How did you check it is really them?' : 'Why is this request rejected?';
    var why = window.prompt(label, ''); if (!why || why.trim().length < 3) return;
    rpc('admin_finish_deletion', { p_id: r.id, p_action: go ? 'delete' : 'reject', p_reason: why.trim(), p_company: company }).then(function (x) {
      say(true, go ? 'Deleted' + (x && x.shop_no ? ' shop ' + x.shop_no : '') + ' and ' + ((x && x.sign_ins_deleted) || 0) + ' sign-in(s).' : 'Request rejected.');
      shops = []; loadStores();
    }).catch(function (x) { say(false, x.message); });
  });
  $('rv-make').onclick = function () {
    var c = $('rv-shop').value, days = parseInt($('rv-days').value, 10);
    if (!c) { say(false, 'Choose the review shop first (make one in New shop, named KIRO App Review).'); return; }
    if (!(days >= 1 && days <= 30)) { say(false, 'Days must be 1 to 30.'); return; }
    rpc('admin_review_code', { p_company: c, p_days: days, p_reason: 'App Store / Google Play review' }).then(function (r) {
      $('rv-code').value = r.code; $('rv-out').classList.remove('hidden');
      $('rv-until').textContent = 'Works on up to ' + r.max_devices + ' devices until ' + fmtD(r.expires_at) + '. Making a new code stops the old one.';
      say(true, 'Review code made for ' + r.shop_no + '.');
    }).catch(function (e) { say(false, e.message); });
  };
  $('rv-copy').onclick = function () { var i = $('rv-code'); i.select(); (navigator.clipboard ? navigator.clipboard.writeText(i.value) : Promise.reject()).then(function () { say(true, 'Copied.'); }, function () { document.execCommand('copy'); }); };
  $('rv-stop').onclick = function () {
    var c = $('rv-shop').value; if (!c) return;
    rpc('admin_review_code_cancel', { p_company: c, p_reason: 'Review finished' }).then(function () { $('rv-out').classList.add('hidden'); $('rv-code').value = ''; say(true, 'Review code stopped.'); }).catch(function (e) { say(false, e.message); });
  };

  // Team (founder)
  function loadTeam() {
    rpc('admin_team').then(function (d) {
      team = d || [];
      $('team-rows').innerHTML = team.map(function (t, k) {
        var sign = t.username ? 'Username: <b>' + esc(t.username) + '</b>' + (t.must_change_password ? ' <span class="muted">(has not set own password yet)</span>' : '') : esc(t.email);
        return '<tr><td><b>' + esc(t.name || '') + '</b></td><td>' + sign + '</td><td><span class="badge">' + esc(ROLE_NAME[t.role] || t.role) + '</span></td><td>' + (t.last_sign_in_at ? fmtDT(t.last_sign_in_at) : '<span class="muted">never</span>') + '</td>' +
          '<td>' + (t.email === (me && me.email) ? '<span class="muted">You</span>' : (t.username ? '<button type="button" class="ghost sm" data-tm-reset="' + k + '">New password</button> ' : '<button type="button" class="ghost sm" data-tm-edit="' + k + '">Change</button> ') + '<button type="button" class="red sm" data-tm-del="' + k + '">Remove</button>') + '</td></tr>';
      }).join('');
    }).catch(function (e) { say(false, e.message); });
  }
  $('team-rows').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    if (b.dataset.tmEdit != null) { var t = team[+b.dataset.tmEdit]; $('tm-email').value = t.email; $('tm-name').value = t.name || ''; $('tm-role').value = t.role; $('tm-email').focus(); }
    if (b.dataset.tmReset != null) {
      var u = team[+b.dataset.tmReset];
      if (!window.confirm('Make a new one-time password for ' + (u.name || u.username) + '? Their old password stops working at once.')) return;
      b.disabled = true;
      callTeam({ action: 'team_reset', user_id: u.user_id }).then(function (d) { b.disabled = false; showPw('New password for ' + (u.name || d.username), d.username, d.password, 'They sign in at www.kirobill.com/admin/ with this, then choose their own password.'); loadTeam(); })
        .catch(function (x) { b.disabled = false; say(false, x.message); });
    }
    if (b.dataset.tmDel != null) {
      var r = team[+b.dataset.tmDel];
      if (!window.confirm('Remove ' + (r.name || r.email) + ' from the KIRO team? They are signed out at once.')) return;
      rpc('admin_remove_team', { p_user: r.user_id }).then(function () { say(true, 'Removed ' + (r.name || r.email) + '.'); loadTeam(); }).catch(function (x) { say(false, x.message); });
    }
  });
  $('tm-save').onclick = function () {
    var em = $('tm-email').value.trim(), nm = $('tm-name').value.trim();
    if (!EMAIL.test(em)) { say(false, 'Type their email.'); return; }
    if (!nm) { say(false, 'Type their name.'); return; }
    var role = $('tm-role').value;
    $('tm-save').disabled = true; $('tm-out').classList.add('hidden'); $('tm-code').textContent = '';
    // Server function "team": makes their login if needed, gives the role as you (database rules + portal log), returns a setup code.
    sb.functions.invoke('team', { body: { email: em, name: nm, role: role } }).then(function (r) {
      if (!r.error) return r.data;
      var ctx = r.error.context;
      return (ctx && ctx.json ? ctx.json().catch(function () { return {}; }) : Promise.resolve({})).then(function (j) { throw new Error((j && j.error) || 'Could not reach the server. Try again.'); });
    }).then(function (d) {
      $('tm-save').disabled = false;
      say(true, nm + ' is now ' + ROLE_NAME[role] + '.'); $('tm-email').value = ''; $('tm-name').value = ''; loadTeam();
      if (d && d.code) { $('tm-who').textContent = nm; $('tm-code').textContent = d.code; $('tm-out').classList.remove('hidden'); }
    }).catch(function (e) { $('tm-save').disabled = false; say(false, e.message); });
  };
  $('tm-done').onclick = function () { $('tm-code').textContent = ''; $('tm-out').classList.add('hidden'); };

  // ----- hand-out logins (26 Dec 2026): a username and one password, shown once
  function showPw(title, user, pass, how) {
    $('pw-title').textContent = title; $('pw-user').textContent = user; $('pw-pass').textContent = pass; $('pw-how').textContent = how;
    $('pw-out').classList.remove('hidden');
    var box = $('pw-out'); if (box.parentNode !== document.querySelector('.pane:not(.hidden) .card')) { var c = document.querySelector('.pane:not(.hidden) .card'); if (c) c.appendChild(box); }
    box.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  function hidePw() { $('pw-user').textContent = ''; $('pw-pass').textContent = ''; $('pw-out').classList.add('hidden'); }
  $('pw-done').onclick = hidePw;
  $('pw-copy').onclick = function () {
    var t = $('pw-title').textContent + '\nUsername: ' + $('pw-user').textContent + '\nPassword: ' + $('pw-pass').textContent + '\n' + $('pw-how').textContent;
    (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { say(true, 'Copied. Send it to them privately.'); }, function () { say(false, 'Could not copy. Select the text and copy it.'); });
  };
  $('tu-make').onclick = function () {
    var u = $('tu-user').value.trim().toLowerCase(), nm = $('tu-name').value.trim(), role = $('tu-role').value;
    if (!USERNAME.test(u)) { say(false, 'Username: 3 to 30 small letters or numbers (dot, dash and underscore allowed).'); return; }
    if (!nm) { say(false, 'Type their name.'); return; }
    $('tu-make').disabled = true; hidePw();
    callTeam({ action: 'team_login', username: u, name: nm, role: role }).then(function (d) {
      $('tu-make').disabled = false; $('tu-user').value = ''; $('tu-name').value = '';
      say(true, nm + ' can now sign in as ' + d.username + '.'); loadTeam();
      showPw(nm + ' (' + (ROLE_NAME[role] || role) + ')', d.username, d.password, 'Sign in at www.kirobill.com/admin/ with this username and password. You will choose your own password, then set up the authenticator app.');
    }).catch(function (e) { $('tu-make').disabled = false; say(false, e.message); });
  };

  // Demos (founder, CEO, CMO, team)
  var demos = [];
  function loadDemos() {
    rpc('admin_demos').then(function (d) {
      demos = d || [];
      $('demo-rows').innerHTML = demos.map(function (x, k) {
        var live = !x.ended;
        return '<tr><td><b>' + esc(x.username) + '</b></td><td>' + esc(x.shop_name || '') + ' <span class="muted">' + esc(x.shop_no || '') + '</span></td><td class="muted">' + esc(x.note || '') + '</td>' +
          '<td>' + (live ? fmtD(x.expires_at) : '<span class="muted">Ended</span>') + '</td><td>' + (x.last_seen_at ? fmtDT(x.last_seen_at) : '<span class="muted">not yet</span>') + '</td>' +
          '<td>' + (live ? '<button type="button" class="ghost sm" data-dm-reset="' + k + '">New password</button> <button type="button" class="red sm" data-dm-end="' + k + '">End now</button>' : '') + '</td></tr>';
      }).join('') || '<tr><td colspan="6" class="muted">No demos yet.</td></tr>';
    }).catch(function (e) { say(false, e.message); });
  }
  // KIRO app v3.9 (27 Dec 2026): the first screen is one Sign in box; a device that already has a shop cannot open a demo.
  var DEMO_HOW = 'Open www.kirobill.com/app on a phone, tablet or computer that does not have a KIRO shop (or in a private browser window), tap Sign in, then type this username and password. It is a practice shop: no real money.';
  $('dm-make').onclick = function () {
    $('dm-make').disabled = true; hidePw();
    callTeam({ action: 'demo_create', shop: $('dm-shop').value.trim(), country: 'IN', type: $('dm-type').value, days: +$('dm-days').value, note: $('dm-note').value.trim() }).then(function (d) {
      $('dm-make').disabled = false; $('dm-shop').value = ''; $('dm-note').value = '';
      say(true, 'Demo ready until ' + fmtD(d.expires_at) + '.'); loadDemos();
      showPw('KIRO demo, until ' + fmtD(d.expires_at), d.username, d.password, DEMO_HOW);
    }).catch(function (e) { $('dm-make').disabled = false; say(false, e.message); });
  };
  $('demo-rows').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    if (b.dataset.dmReset != null) {
      var x = demos[+b.dataset.dmReset]; b.disabled = true;
      callTeam({ action: 'demo_reset', company_id: x.company_id }).then(function (d) { b.disabled = false; showPw('KIRO demo, new password', d.username, d.password, DEMO_HOW); })
        .catch(function (er) { b.disabled = false; say(false, er.message); });
    }
    if (b.dataset.dmEnd != null) {
      var y = demos[+b.dataset.dmEnd];
      if (!window.confirm('End the demo ' + y.username + ' now? It stops working at once.')) return;
      rpc('admin_end_demo', { p_company: y.company_id }).then(function () { say(true, 'Demo ' + y.username + ' ended.'); loadDemos(); }).catch(function (er) { say(false, er.message); });
    }
  });

  // Activity (founder)
  function loadLog() {
    rpc('admin_portal_log', { p_limit: 300 }).then(function (d) {
      $('log-rows').innerHTML = (d || []).map(function (l) {
        return '<tr><td>' + fmtDT(l.at) + '</td><td>' + esc(l.who) + ' <span class="muted">' + esc(ROLE_NAME[l.actor_role] || l.actor_role) + '</span></td><td>' + esc(l.action) + '</td><td>' + esc(l.target) + '</td><td class="muted">' + esc(l.detail) + '</td></tr>';
      }).join('') || '<tr><td colspan="5" class="muted">Nothing yet.</td></tr>';
    }).catch(function (e) { say(false, e.message); });
  }

  sb.auth.getSession().then(function (r) { if (r.data && r.data.session) checkOwnPassword(); else show('s-login'); });
  sb.auth.onAuthStateChange(function (ev) {
    if (ev !== 'PASSWORD_RECOVERY' || settingUp) return;
    var np = window.prompt('Type a new password (at least 10 characters).');
    if (!np || np.length < 10) { window.alert('Not changed: the password must be at least 10 characters.'); return; }
    sb.auth.updateUser({ password: np }).then(function (r) { window.alert(r.error ? plainErr(r.error) : 'Password changed.'); afterPassword(); });
  });
})();
