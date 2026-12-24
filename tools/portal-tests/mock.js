// Stand-in for supabase-js in the portal tests: same calls, data kept in memory. Records every rpc.
(function () {
  var role = (location.hash.match(/role=(\w+)/) || [])[1] || 'founder';
  var calls = window.__calls = [];
  var shops = [{ company_id: 'c1', shop_no: 'KR-IN-00001', name: 'Chai Corner', country_code: 'IN', created_at: '2026-12-20T10:00:00Z', plan_code: 'pro', status: 'trial', current_period_end: new Date(Date.now() + 2 * 864e5).toISOString(), outlets: 1, owner_email: role === 'cmo' ? null : 'ravi@x.in', staff_count: 2, bills_count: 14, last_sync: new Date().toISOString() }];
  var people = { c1: [{ staff_id: 's1', name: 'Ravi', role: 'owner', mobile: '9876543210', email: null, active: true, device_linked: true, last_sign_in_at: new Date().toISOString(), invite_open_until: null },
                      { staff_id: 's2', name: 'Sita', role: 'cashier', mobile: null, email: null, active: true, device_linked: false, last_sign_in_at: null, invite_open_until: null }] };
  var n = 1;
  function err(m) { return Promise.resolve({ data: null, error: { message: m } }); }
  function ok(d) { return Promise.resolve({ data: d, error: null }); }
  var api = {
    admin_me: function () { return ok({ role: role, name: role === 'founder' ? 'Founder' : role.toUpperCase(), email: role + '@kiro.in' }); },
    admin_overview: function () { return ok({ shops: shops.length, new_7d: 1, new_30d: 1, paying_shops: 0, by_status: { trial: 1 }, trials_ending_48h: 1, signups_30d: [], by_country: { IN: 1 }, by_plan: { pro: 1 } }); },
    admin_list_shops: function () { return ok(shops.slice()); },
    admin_accounts: function () { return ok([{ user_id: 'u1', company_id: 'c1', shop_no: 'KR-IN-00001', shop: 'Chai Corner', person: 'Ravi', role: 'owner', email: 'ravi@x.in', phone: null, last_sign_in_at: null, email_confirmed: true, locked: false }]); },
    admin_create_shop: function (a) {
      if (role === 'cmo') return err('not_allowed: your portal role (cmo) cannot do this');
      if (!a.p_reason || a.p_reason.length < 3) return err('invalid_input: give a reason');
      n++; var no = 'KR-' + a.p.country_code + '-' + String(n).padStart(5, '0'), id = 'c' + n;
      shops.unshift({ company_id: id, shop_no: no, name: a.p.name, country_code: a.p.country_code, created_at: new Date().toISOString(), plan_code: a.p.plan_code, status: a.p.status, current_period_end: a.p.period_end || new Date(Date.now() + 3 * 864e5).toISOString(), outlets: 1, owner_email: a.p.owner_email, staff_count: 1, bills_count: 0, last_sync: null });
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
    admin_unlink_device: function (a) { Object.keys(people).forEach(function (k) { people[k].forEach(function (x) { if (x.staff_id === a.p_staff) x.device_linked = false; }); }); return ok(null); }
  };
  window.supabase = { createClient: function () {
    return {
      rpc: function (name, args) { calls.push([name, args]); return (api[name] || function () { return err('unknown ' + name); })(args || {}); },
      auth: { getSession: function () { return Promise.resolve({ data: { session: { user: {} } } }); },
        mfa: { getAuthenticatorAssuranceLevel: function () { return Promise.resolve({ data: { currentLevel: 'aal2' } }); } },
        onAuthStateChange: function () {}, signOut: function () { return Promise.resolve({}); } }
    };
  } };
})();
