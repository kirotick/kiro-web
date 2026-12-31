// Stand-in for supabase-js in the portal tests: same calls, data kept in memory. Records every rpc.
(function () {
  var role = (location.hash.match(/role=(\w+)/) || [])[1] || 'founder';
  var calls = window.__calls = [];
  var shops = [{ company_id: 'c1', shop_no: 'KR-IN-00001', licence_no: 'K7QX-M2PA-9RTD-4WZB', name: 'Chai Corner', country_code: 'IN', created_at: '2026-12-20T10:00:00Z', plan_code: 'pro', status: 'trial', current_period_end: new Date(Date.now() + 2 * 864e5).toISOString(), outlets: 1, owner_email: role === 'cmo' ? null : 'ravi@x.in', staff_count: 2, bills_count: 14, last_sync: new Date().toISOString() }];
  var people = { c1: [{ staff_id: 's1', name: 'Ravi', role: 'owner', mobile: '9876543210', email: null, active: true, device_linked: true, last_sign_in_at: new Date().toISOString(), invite_open_until: null },
                      { staff_id: 's2', name: 'Sita', role: 'cashier', mobile: null, email: null, active: true, device_linked: false, last_sign_in_at: null, invite_open_until: null }] };
  var n = 1;
  function err(m) { return Promise.resolve({ data: null, error: { message: m } }); }
  function ok(d) { return Promise.resolve({ data: d, error: null }); }
  var api = {
    admin_me: function () { return ok({ role: role, name: role === 'founder' ? 'Founder' : role.toUpperCase(), email: role + '@kiro.in' }); },
    admin_overview: function () { return ok({ shops: shops.length, new_7d: 1, new_30d: 1, paying_shops: 0, by_status: { trial: 1 }, trials_ending_48h: 1, signups_30d: [], by_country: { IN: 1 }, by_plan: { pro: 1 } }); },
    admin_list_shops: function () { return ok(shops.slice()); },
    admin_delete_shop: function (a) {
      var s = shops.filter(function (x) { return x.company_id === a.p_company; })[0];
      if (role !== 'founder') return err('not_allowed: your portal role (' + role + ') cannot do this');
      if (!s) return err('not_found: no such shop');
      if (String(a.p_shop_no_typed).toUpperCase() !== s.shop_no) return err('invalid_input: type the shop number exactly');
      if (window.__paidShop === s.company_id && !a.p_paid_ok) return ok({ ok: false, reason: 'paid' });
      shops = shops.filter(function (x) { return x !== s; }); return ok({ ok: true, shop_no: s.shop_no, logins_removed: 1 });
    },
    team_my_attendance: function () { var t = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10); return ok({ today: t, start_time: '10:00', days: (window.__myAtt || []).slice() }); },
    team_check_in: function () { var t = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10); window.__myAtt = [{ day: t, in_at: new Date().toISOString(), out_at: null, status: 'present', minutes: 0, late: false }]; return ok(window.__myAtt[0]); },
    team_check_out: function () { if (!window.__myAtt || !window.__myAtt.length) return err('not_checked_in: check in first'); window.__myAtt[0].out_at = new Date().toISOString(); window.__myAtt[0].minutes = 1; return ok(window.__myAtt[0]); },
    admin_team_attendance: function (a) {
      if (role !== 'founder' && role !== 'ceo') return err('not_allowed: your portal role (' + role + ') cannot do this');
      var t = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10), y = new Date(Date.now() + 330 * 60000 - 864e5).toISOString().slice(0, 10);
      return ok({ today: t, start_time: window.__start || '10:00', people: [
        { user_id: 'u1', name: 'Sana', role: 'sales', days: [{ day: y, in_at: y + 'T10:40:00+05:30', out_at: y + 'T18:00:00+05:30', status: 'present', minutes: 440, late: true }].concat(window.__fixed || []) },
        { user_id: 'u2', name: 'Teja', role: 'team', days: [] }] });
    },
    admin_team_attendance_fix: function (a) { window.__fixed = [{ day: a.p_day, in_at: a.p_in, out_at: a.p_out, status: a.p_status, minutes: 0, late: false, corrected: true, correction: a.p_reason }]; return ok(window.__fixed[0]); },
    admin_switches: function () { if (role !== 'founder' && role !== 'ceo') return err('not_allowed: your portal role cannot do this'); return ok(window.__sw || { razorpay_on: true, changed_at: null, reason: null }); },
    admin_set_razorpay: function (a) { if (role !== 'founder') return err('not_allowed: your portal role (' + role + ') cannot do this'); if (!a.p_on && !(a.p_reason && a.p_reason.length >= 3)) return err('invalid_input: say why payments are turned off'); window.__sw = { razorpay_on: a.p_on, changed_at: new Date().toISOString(), reason: a.p_reason }; return ok({ ok: true, razorpay_on: a.p_on }); },
    admin_team_set_start: function (a) { window.__start = a.p_time; return ok({ ok: true, start_time: a.p_time }); },
    admin_offers: function () { return ok(Object.keys(window.__offers || {}).map(function (k) { return window.__offers[k]; })); },
    admin_set_offer: function (a) {
      var p = a.p, list = 1499900, base = p.kind === 'percent' ? Math.round(list * (100 - p.value) / 100) : p.kind === 'amount_off' ? list - p.value : p.value;
      base = Math.max(85, Math.min(base, list)); var gst = Math.round(base * 0.18), end = new Date(Date.now() + p.days * 864e5).toISOString();
      var q = { total_paise: base + gst, base_paise: base, gst_paise: gst, list_paise: list };
      window.__offers = window.__offers || {}; window.__offers[p.company_id] = { company_id: p.company_id, kind: p.kind, value: p.value, ends_at: end, reason: p.reason, live: true, quote: q };
      return ok({ ok: true, ends_at: end, quote: q });
    },
    admin_clear_offer: function (a) { if (window.__offers) delete window.__offers[a.p_company]; return ok({ ok: true }); },
    admin_accounts: function () { return ok([{ user_id: 'u1', company_id: 'c1', shop_no: 'KR-IN-00001', shop: 'Chai Corner', person: 'Ravi', role: 'owner', email: 'ravi@x.in', phone: null, last_sign_in_at: null, email_confirmed: true, locked: false }]); },
    admin_create_shop: function (a) {
      if (role === 'cmo') return err('not_allowed: your portal role (cmo) cannot do this');
      if (!a.p_reason || a.p_reason.length < 3) return err('invalid_input: give a reason');
      n++; var no = 'KR-' + a.p.country_code + '-' + String(n).padStart(5, '0'), id = 'c' + n;
      shops.unshift({ company_id: id, shop_no: no, licence_no: 'N3HB-' + String(n).padStart(4, '7') + '-W8EV-2KTP', name: a.p.name, country_code: a.p.country_code, created_at: new Date().toISOString(), plan_code: a.p.plan_code, status: a.p.status, current_period_end: a.p.period_end || new Date(Date.now() + 3 * 864e5).toISOString(), outlets: 1, owner_email: a.p.owner_email, staff_count: 1, bills_count: 0, last_sync: null });
      people[id] = [{ staff_id: 'o' + n, name: a.p.owner_name, role: 'owner', mobile: a.p.owner_mobile, email: a.p.owner_email, active: true, device_linked: false, last_sign_in_at: null, invite_open_until: null }];
      return ok({ company_id: id, shop_no: no, owner_staff_id: 'o' + n, status: a.p.status });
    },
    admin_shop_people: function (a) { return ok((people[a.p_company] || []).slice()); },
    admin_add_person: function (a) { var id = 'p' + (++n); people[a.p_company].push({ staff_id: id, name: a.p_name, role: a.p_role, mobile: a.p_mobile, email: a.p_email, active: true, device_linked: false, last_sign_in_at: null, invite_open_until: null }); return ok(id); },
    admin_device_invite: function (a) {
      var all = [].concat.apply([], Object.keys(people).map(function (k) { return people[k]; })), p = all.filter(function (x) { return x.staff_id === a.p_staff; })[0];
      if (p.device_linked) return err('already_linked: unlink the old device first');
      var exp = new Date(Date.now() + (window.__qrSeconds || 900) * 1000).toISOString(); p.invite_open_until = exp;
      var shop = shops.filter(function (s) { return (people[s.company_id] || []).indexOf(p) >= 0; })[0];
      return ok({ shop_no: shop.shop_no, person: p.name, role: p.role, expires_at: exp, qr: 'KIRO1:' + shop.shop_no + ':AbCdEfGhIjKlMnOpQrStUvWxYz012345' });
    },
    admin_deletion_requests: function (a) { var r = window.__del || (window.__del = [
        { id: 'd1', created_at: new Date().toISOString(), source: 'app', scope: 'shop', shop_no: 'KR-IN-00001', shop_name: 'Chai Corner', who: 'ravi@x.in', contact: null, reason: 'closing', status: 'received', due_by: new Date(Date.now() + 2 * 864e5).toISOString(), finished_at: null, note: null },
        { id: 'd2', created_at: new Date().toISOString(), source: 'web', scope: 'unknown', shop_no: null, shop_name: null, who: null, contact: 'x@y.in', reason: '', status: 'received', due_by: new Date(Date.now() + 29 * 864e5).toISOString(), finished_at: null, note: null }]);
      return ok(r.filter(function (x) { return !a.p_status || x.status === a.p_status; })); },
    admin_finish_deletion: function (a) {
      if (!a.p_reason || a.p_reason.length < 3) return err('invalid_input: give a reason');
      var r = window.__del.filter(function (x) { return x.id === a.p_id; })[0]; r.status = a.p_action === 'delete' ? 'done' : 'rejected'; r.finished_at = new Date().toISOString();
      return ok(a.p_action === 'delete' ? { status: 'done', shop_no: 'KR-IN-00001', sign_ins_deleted: 2 } : { status: 'rejected' }); },
    admin_review_code: function (a) {
      if (a.p_days > 30) return err('invalid_input: 1 to 30 days');
      return ok({ shop_no: 'KR-IN-00001', expires_at: new Date(Date.now() + a.p_days * 864e5).toISOString(), max_devices: 25, code: 'KIRO1:KR-IN-00001:ReviewReviewReviewReviewReview12' }); },
    admin_review_code_cancel: function () { return ok(null); },
    admin_team: function () { return ok([{ user_id: 'me', name: 'Founder', email: 'founder@kiro.in', role: 'founder', last_sign_in_at: new Date().toISOString() }].concat(window.__team || [])); },
    my_login_status: function () { return ok(/mustchange/.test(location.hash) && !window.__ownSet ? { kind: 'team', must_change_password: true, username: 'ravi.sales' } : /demologin/.test(location.hash) ? { kind: 'demo', username: 'demo4821' } : { kind: 'team', must_change_password: false }); },
    admin_demos: function () { return ok((window.__demos || []).slice()); },
    admin_end_demo: function (a) { (window.__demos || []).forEach(function (d) { if (d.company_id === a.p_company) d.ended = true; }); return ok({ ok: true }); },
    admin_unlink_device: function (a) { Object.keys(people).forEach(function (k) { people[k].forEach(function (x) { if (x.staff_id === a.p_staff) x.device_linked = false; }); }); return ok(null); }
  };
  window.supabase = { createClient: function () {
    return {
      rpc: function (name, args) { calls.push([name, args]); return (api[name] || function () { return err('unknown ' + name); })(args || {}); },
      functions: { invoke: function (name, o) {
        calls.push(['fn:' + name, o && o.body]);
        var b = (o && o.body) || {};
        function bad(status, msg) { return Promise.resolve({ data: null, error: { message: 'Edge Function returned a non-2xx status code', context: { status: status, json: function () { return Promise.resolve({ error: msg }); } } } }); }
        if (name !== 'team') return bad(404, 'not found');
        var PW = 'K7QX-M2PA-9RTD';
        if (b.action === 'own_password') { if (b.password.length < 10) return bad(400, 'Use at least 10 letters and numbers.'); window.__ownSet = true; return ok({ ok: true }); }
        if (b.action === 'demo_create') {
          var dn = 'demo' + (4820 + (++n)), until = new Date(Date.now() + b.days * 864e5).toISOString();
          window.__demos = [{ company_id: 'dc' + n, shop_no: 'KR-IN-0009' + n, shop_name: b.shop || 'KIRO Demo Cafe', username: dn, created_at: new Date().toISOString(), expires_at: until, ended: false, note: b.note, last_seen_at: null }].concat(window.__demos || []);
          return ok({ ok: true, username: dn, password: PW, shop_no: 'KR-IN-0009' + n, expires_at: until });
        }
        if (b.action === 'demo_reset') return ok({ ok: true, username: 'demo4821', password: 'NEWP-ASS2-WORD' });
        if (role !== 'founder') return bad(403, 'Only the founder, signed in with the authenticator code, can add people to the KIRO team.');
        if (b.action === 'team_login') {
          if ((window.__team || []).some(function (t) { return t.username === b.username; })) return bad(400, 'That username is taken. Choose another.');
          window.__team = (window.__team || []).concat([{ user_id: 'u' + (++n), name: b.name, email: b.username + '@team.kirobill.com', username: b.username, must_change_password: true, role: b.role, last_sign_in_at: null }]);
          return ok({ ok: true, username: b.username, password: PW });
        }
        if (b.action === 'team_reset') return ok({ ok: true, username: 'ravi.sales', password: 'R3ST-PASS-WRD9' });
        if (/shop/.test(b.email)) return bad(400, 'This email runs a shop; use a separate email for the KIRO team.');
        window.__team = (window.__team || []).concat([{ user_id: 'u' + (++n), name: b.name, email: b.email, role: b.role, last_sign_in_at: null }]);
        return ok({ ok: true, new_login: true, code: '482913' });
      } },
      auth: { signInWithPassword: function (a) { calls.push(['signIn', { email: a.email }]); return Promise.resolve(a.password === 'wrong' ? { data: {}, error: { message: 'Invalid login credentials' } } : { data: { session: {} }, error: null }); },
        getSession: function () { return Promise.resolve({ data: { session: /nosession/.test(location.hash) ? null : { user: {} } } }); },
        resetPasswordForEmail: function (em) { calls.push(['reset', em]); return Promise.resolve({ data: {}, error: null }); },
        verifyOtp: function (a) { calls.push(['verifyOtp', a]); return Promise.resolve(a.token === '482913' || a.token === '48291357' ? { data: { session: {} }, error: null } : { data: {}, error: { message: 'Token has expired or is invalid' } }); },
        updateUser: function (a) { calls.push(['updateUser', { len: a.password.length }]); return Promise.resolve({ data: {}, error: null }); },
        mfa: { getAuthenticatorAssuranceLevel: function () { return Promise.resolve({ data: { currentLevel: 'aal2' } }); } },
        onAuthStateChange: function () {}, signOut: function () { return Promise.resolve({}); } }
    };
  } };
})();
