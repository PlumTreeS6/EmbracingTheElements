(function () {
  'use strict';
  var C = window.SHOP || {}, app = document.getElementById('app');
  var CATS = ['Soap', 'Balms & lotions', 'Cutting boards', 'Charcuterie boards'];
  var BUCKET = 'product-images', IDLE = 15 * 60 * 1000;
  if (!C.supabaseUrl || !C.supabaseKey || /PLACEHOLDER/.test(C.supabaseUrl + C.supabaseKey)) {
    app.textContent = 'Add your Supabase URL and public key to products.js first.'; return;
  }
  // Session lives in sessionStorage so it ends when the tab closes. Only the public key is used here.
  var sb = window.supabase.createClient(C.supabaseUrl, C.supabaseKey, {
    auth: { storage: window.sessionStorage, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, flowType: 'pkce' }
  });
  var rows = [], filter = 'all', w = null, idleT;

  /* ---- tiny DOM helpers (all data is inserted as text, never as HTML) ---- */
  function add(e, c) { if (c == null || c === false) return; if (Array.isArray(c)) c.forEach(function (x) { add(e, x); }); else e.appendChild(c.nodeType ? c : document.createTextNode(String(c))); }
  function h(tag, props) {
    var e = document.createElement(tag); props = props || {};
    Object.keys(props).forEach(function (k) {
      var v = props[k]; if (v == null || v === false) return;
      if (k.indexOf('on') === 0) e.addEventListener(k.slice(2), v);
      else if (k === 'class') e.className = v;
      else if (['value', 'checked', 'disabled', 'selected'].indexOf(k) > -1) e[k] = v;
      else e.setAttribute(k, v === true ? '' : v);
    });
    for (var i = 2; i < arguments.length; i++) add(e, arguments[i]);
    return e;
  }
  function view() { app.textContent = ''; for (var i = 0; i < arguments.length; i++) add(app, arguments[i]); window.scrollTo(0, 0); }
  function toast(m) { var t = document.getElementById('toast'); t.textContent = m; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(function () { t.classList.remove('show'); }, 2600); }
  function rnd(n) { var a = new Uint8Array(n); crypto.getRandomValues(a); return Array.prototype.map.call(a, function (b) { return (b % 36).toString(36); }).join(''); }
  function slug(s) { return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'item'; }
  function money(n) { return '$' + Number(n).toFixed(2); }
  function imgUrl(i) { return !i ? '' : i.indexOf('u/') === 0 ? C.supabaseUrl + '/storage/v1/object/public/' + BUCKET + '/' + i : 'images/' + i; }
  function bump() { clearTimeout(idleT); idleT = setTimeout(function () { sb.auth.signOut().then(function () { loginView('You were signed out after 15 minutes of inactivity.'); }); }, IDLE); }
  ['click', 'keydown', 'touchstart', 'mousemove'].forEach(function (ev) { document.addEventListener(ev, bump, { passive: true }); });

  /* ---- sign-in, two-step verification ---- */
  function loginView(msg) {
    var em = h('input', { type: 'email', autocomplete: 'username', required: true, maxlength: 200 });
    var pw = h('input', { type: 'password', autocomplete: 'current-password', required: true, maxlength: 200 });
    var err = h('p', { class: 'err', role: 'alert' }, msg || ''), btn = h('button', { class: 'btn', type: 'submit' }, 'Sign in');
    var wait = Math.min(loginView.f || 0, 5) * 1000; // slows repeated wrong guesses
    view(h('form', { class: 'panel narrow', onsubmit: function (e) {
      e.preventDefault(); btn.disabled = true; err.textContent = '';
      setTimeout(function () {
        sb.auth.signInWithPassword({ email: em.value.trim(), password: pw.value }).then(function (r) {
          if (r.error) { loginView.f = (loginView.f || 0) + 1; return loginView('Sign-in failed. Check your email and password.'); }
          loginView.f = 0; route();
        });
      }, wait);
    } }, h('h1', null, 'Owner sign-in'), h('p', { class: 'hint' }, 'Embracing the Elements'),
      h('label', null, 'Email', em), h('label', null, 'Password', pw), err, btn));
  }
  function codeForm(title, intro, extra, onCode) {
    var code = h('input', { inputmode: 'numeric', pattern: '[0-9]{6}', maxlength: 6, autocomplete: 'one-time-code', required: true });
    var err = h('p', { class: 'err', role: 'alert' }), btn = h('button', { class: 'btn', type: 'submit' }, 'Verify');
    view(h('form', { class: 'panel narrow', onsubmit: function (e) {
      e.preventDefault(); btn.disabled = true; err.textContent = '';
      onCode(code.value.trim()).then(function (ok) { if (ok) route(); else { err.textContent = 'That code did not work. Use the newest code.'; btn.disabled = false; } });
    } }, h('h1', null, title), h('p', { class: 'hint' }, intro), extra, h('label', null, '6-digit code', code), err, btn,
      h('p', null, h('button', { class: 'btn alt sm', type: 'button', onclick: signOut }, 'Cancel'))));
  }
  function verify(id) { return function (c) { return sb.auth.mfa.challengeAndVerify({ factorId: id, code: c }).then(function (r) { return !r.error; }); }; }
  function enrollView() {
    sb.auth.mfa.listFactors().then(function (r) {
      var stale = ((r.data && r.data.all) || []).filter(function (f) { return f.status === 'unverified'; });
      return Promise.all(stale.map(function (f) { return sb.auth.mfa.unenroll({ factorId: f.id }); }));
    }).then(function () { return sb.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'owner-' + rnd(6) }); })
      .then(function (r) {
        if (r.error) throw r.error;
        var d = r.data;
        codeForm('Set up two-step sign-in', 'Scan this with an authenticator app (Google Authenticator, Authy, 1Password), then enter the 6-digit code it shows.',
          [h('img', { src: d.totp.qr_code, alt: 'QR code for your authenticator app', width: 200, height: 200 }),
           h('p', { class: 'hint' }, 'Can\'t scan? Enter this key instead: ', h('code', { class: 'secret' }, d.totp.secret))], verify(d.id));
      }).catch(function () { view(h('div', { class: 'panel narrow' }, 'Could not start two-step setup. Reload the page and try again.')); });
  }
  function signOut() { sb.auth.signOut().then(function () { rows = []; loginView(); }); }
  function route() {
    bump();
    sb.auth.getSession().then(function (s) {
      if (!s.data.session) return loginView();
      return sb.auth.mfa.getAuthenticatorAssuranceLevel().then(function (a) {
        if (a.data && a.data.currentLevel === 'aal2') return dashView();
        return sb.auth.mfa.listFactors().then(function (f) {
          var ok = (f.data && f.data.totp) || [];
          if (ok.length) codeForm('Two-step sign-in', 'Enter the 6-digit code from your authenticator app.', null, verify(ok[0].id));
          else enrollView();
        });
      });
    }).catch(function () { loginView('Something went wrong. Please sign in again.'); });
  }

  /* ---- product list ---- */
  function dashView() {
    sb.rpc('is_owner').then(function (r) {
      if (r.error || r.data !== true) {
        return view(h('div', { class: 'panel narrow' }, h('h1', null, 'No access'), h('p', null, 'This account is not set up as an owner.'),
          h('button', { class: 'btn', onclick: signOut }, 'Sign out')));
      }
      return load();
    });
  }
  function load() {
    return sb.from('products').select('*').order('created_at', { ascending: false }).then(function (r) {
      if (r.error) toast('Could not load products'); else rows = r.data; renderList();
    });
  }
  function setStatus(p, s, msg) { sb.from('products').update({ status: s }).eq('sku', p.sku).then(function (r) { toast(r.error ? 'Update failed' : msg); load(); }); }
  function saveQty(p, inp) {
    var q = Number(inp.value);
    if (!Number.isInteger(q) || q < 0 || q > 100000) return toast('Enter a whole number from 0 up');
    sb.from('products').update({ qty: q }).eq('sku', p.sku).then(function (r) { toast(r.error ? 'Update failed' : 'Stock saved'); if (r.error) load(); });
  }
  function del(btn, p) {
    if (!btn.dataset.sure) { btn.dataset.sure = 1; btn.classList.add('armed'); btn.textContent = 'Click again to delete'; setTimeout(function () { delete btn.dataset.sure; btn.classList.remove('armed'); btn.textContent = 'Delete'; }, 3000); return; }
    sb.from('products').delete().eq('sku', p.sku).then(function (r) {
      if (r.error) return toast('Delete failed');
      if (p.image && p.image.indexOf('u/') === 0) sb.storage.from(BUCKET).remove([p.image]);
      toast('Deleted'); load();
    });
  }
  function renderList() {
    var cnt = function (s) { return rows.filter(function (p) { return p.status === s; }).length; };
    var shown = rows.filter(function (p) { return filter === 'all' || p.status === filter; });
    var chips = [['all', 'All (' + rows.length + ')'], ['active', 'Active (' + cnt('active') + ')'], ['hidden', 'Hidden (' + cnt('hidden') + ')'], ['archived', 'Archived (' + cnt('archived') + ')']]
      .map(function (c) { return h('button', { type: 'button', 'aria-pressed': String(filter === c[0]), onclick: function () { filter = c[0]; renderList(); } }, c[1]); });
    var cards = shown.map(function (p) {
      var q = h('input', { class: 'qty', type: 'number', min: 0, max: 100000, step: 1, value: p.qty, 'aria-label': 'Stock for ' + p.name });
      var acts = [h('button', { class: 'btn alt sm', onclick: function () { openWizard(p); } }, 'Edit')];
      if (p.status === 'active') acts.push(h('button', { class: 'btn alt sm', onclick: function () { setStatus(p, 'hidden', 'Hidden from shop'); } }, 'Hide'));
      if (p.status === 'hidden') acts.push(h('button', { class: 'btn alt sm', onclick: function () { setStatus(p, 'active', 'Now showing in shop'); } }, 'Show'));
      if (p.status === 'archived') acts.push(h('button', { class: 'btn alt sm', onclick: function () { setStatus(p, 'hidden', 'Restored (hidden)'); } }, 'Restore'));
      else acts.push(h('button', { class: 'btn alt sm', onclick: function () { setStatus(p, 'archived', 'Archived'); } }, 'Archive'));
      acts.push(h('button', { class: 'btn bad sm', onclick: function (e) { del(e.target, p); } }, 'Delete'));
      var low = p.status === 'active' && p.qty <= 3 ? h('span', { class: 'badge low' }, p.qty === 0 ? 'Sold out' : 'Low stock') : null;
      return h('article', { class: 'item' },
        p.image ? h('img', { class: 'thumb', src: imgUrl(p.image), alt: '' }) : h('div', { class: 'thumb empty' }, 'No photo'),
        h('div', { class: 'info' }, h('h3', null, p.name), h('div', { class: 'meta' }, p.category + ' \u00b7 ' + money(p.price) + ' \u00b7 ' + p.oz + ' oz'), h('div', { class: 'sku' }, p.sku)),
        h('div', { class: 'stock' }, h('div', { class: 'badges' }, h('span', { class: 'badge ' + p.status }, p.status), low),
          h('div', { class: 'qtyl' }, h('span', null, 'In stock'), h('div', { class: 'row' }, q, h('button', { class: 'btn alt sm', onclick: function () { saveQty(p, q); } }, 'Save')))),
        h('div', { class: 'acts' }, acts));
    });
    view(h('header', { class: 'top' }, h('div', { class: 'brand' }, h('strong', null, 'Embracing the Elements'), h('span', null, 'Owner portal')),
        h('button', { class: 'btn alt', onclick: signOut }, 'Sign out')),
      h('div', { class: 'toolbar' }, h('div', { class: 'chips row' }, chips), h('button', { class: 'btn', onclick: function () { openWizard(null); } }, '+ Add product')),
      h('p', { class: 'hint' }, 'Hide: off the shop, easy to bring back. Archive: retired but kept. Delete: gone for good.'),
      h('div', { class: 'list' }, cards.length ? cards : h('div', { class: 'empty-state' }, filter === 'all' ? 'No products yet. Click "+ Add product" to create your first one.' : 'No ' + filter + ' products.')));
  }

  /* ---- add / edit wizard ---- */
  function openWizard(p) {
    w = p ? { mode: 'edit', sku: p.sku, name: p.name, category: p.category, description: p.description || '', price: String(p.price), qty: String(p.qty), oz: String(p.oz), image: p.image || '', blob: null, preview: '', status: p.status, step: 1 }
          : { mode: 'new', sku: '', name: '', category: CATS[0], description: '', price: '', qty: '1', oz: '8', image: '', blob: null, preview: '', status: 'active', step: 1 };
    wizView('');
  }
  function validStep(n) {
    if (n === 1) { if (w.name.trim().length < 2 || w.name.length > 100) return 'Enter a name (2 to 100 characters).'; if (w.description.length > 600) return 'Keep the description under 600 characters.'; }
    if (n === 2) {
      var pr = Number(w.price), q = Number(w.qty), oz = Number(w.oz);
      if (w.price === '' || !(pr >= 0 && pr <= 5000)) return 'Enter a price from $0 to $5,000.';
      if (!Number.isInteger(q) || q < 0 || q > 100000) return 'Stock must be a whole number.';
      if (!Number.isInteger(oz) || oz < 1 || oz > 2400) return 'Weight must be a whole number of ounces (1 to 2400).';
    }
    return '';
  }
  function processImage(file) {
    return new Promise(function (res, rej) {
      if (['image/jpeg', 'image/png', 'image/webp'].indexOf(file.type) < 0 || file.size > 15e6) return rej(new Error('type'));
      var u = URL.createObjectURL(file), im = new Image();
      im.onload = function () { // re-encoding drops hidden metadata such as GPS location
        var s = Math.min(1, 1200 / Math.max(im.width, im.height)), c = document.createElement('canvas');
        c.width = Math.round(im.width * s); c.height = Math.round(im.height * s);
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u);
        c.toBlob(function (b) { b ? res(b) : rej(new Error('encode')); }, 'image/jpeg', 0.85);
      };
      im.onerror = function () { URL.revokeObjectURL(u); rej(new Error('read')); };
      im.src = u;
    });
  }
  function wizView(err) {
    var steps = ['Basics', 'Price & stock', 'Photo', 'Review'], f = [], errEl = h('p', { class: 'err', role: 'alert' }, err || '');
    var bind = function (k) { return function (e) { w[k] = e.target.value; }; };
    if (w.step === 1) f = [
      h('label', null, 'Product name', h('input', { value: w.name, maxlength: 100, oninput: bind('name') })),
      h('label', null, 'Category', h('select', { onchange: bind('category') }, CATS.map(function (c) { return h('option', { value: c, selected: c === w.category }, c); }))),
      h('label', null, 'Description (shown to customers)', h('textarea', { maxlength: 600, oninput: bind('description') }, w.description))];
    if (w.step === 2) f = [
      h('label', null, 'Price ($)', h('input', { type: 'number', min: 0, max: 5000, step: '0.01', value: w.price, oninput: bind('price') })),
      h('label', null, 'Number in stock', h('input', { type: 'number', min: 0, step: 1, value: w.qty, oninput: bind('qty') })),
      h('label', null, 'Packed weight (ounces)', h('input', { type: 'number', min: 1, max: 2400, step: 1, value: w.oz, oninput: bind('oz') })),
      h('p', { class: 'hint' }, 'Weight is used for the shipping estimate. Include a little for the box.')];
    if (w.step === 3) {
      var prev = h('img', { class: 'preview', alt: 'Photo preview', src: w.preview || imgUrl(w.image) });
      if (!w.preview && !w.image) prev.hidden = true;
      f = [h('label', null, 'Product photo (JPG, PNG or WebP, up to 15 MB)', h('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp', onchange: function (e) {
        var file = e.target.files[0]; if (!file) return;
        processImage(file).then(function (b) { w.blob = b; if (w.preview) URL.revokeObjectURL(w.preview); w.preview = URL.createObjectURL(b); prev.src = w.preview; prev.hidden = false; errEl.textContent = ''; })
          .catch(function () { errEl.textContent = 'Could not use that file. Try a JPG, PNG or WebP under 15 MB.'; });
      } })), prev, h('p', { class: 'hint' }, 'Photos are resized and re-saved automatically. You can skip this and add one later.')];
    }
    if (w.step === 4) f = [
      h('div', { class: 'panel' }, h('h2', null, w.name), h('p', null, w.category + ' · ' + money(w.price || 0) + ' · ' + w.qty + ' in stock · ' + w.oz + ' oz'),
        h('p', null, w.description || 'No description.'), (w.preview || w.image) ? h('img', { class: 'preview', alt: '', src: w.preview || imgUrl(w.image) }) : h('p', { class: 'hint' }, 'No photo yet.')),
      h('label', null, 'Visibility', h('select', { onchange: bind('status') }, [['active', 'Show in the shop now'], ['hidden', 'Save as hidden (not visible to customers)'], ['archived', 'Archive']].map(function (o) { return h('option', { value: o[0], selected: o[0] === w.status }, o[1]); })))];
    var next = h('button', { class: 'btn', type: 'submit' }, w.step === 4 ? (w.mode === 'new' ? 'Publish product' : 'Save changes') : 'Next');
    view(h('form', { class: 'panel', onsubmit: function (e) {
      e.preventDefault();
      var m = validStep(w.step); if (m) { errEl.textContent = m; return; }
      if (w.step < 4) { w.step++; wizView(''); } else publish(next, errEl);
    } }, h('h1', null, w.mode === 'new' ? 'Add a product' : 'Edit product'),
      h('ol', { class: 'steps' }, steps.map(function (s, i) { return h('li', { class: i + 1 === w.step ? 'on' : '' }, (i + 1) + '. ' + s); })),
      f, errEl, h('div', { class: 'row' },
        h('button', { class: 'btn alt', type: 'button', onclick: function () { if (w.step > 1) { w.step--; wizView(''); } else { w = null; renderList(); } } }, w.step > 1 ? 'Back' : 'Cancel'), next)));
  }
  function publish(btn, errEl) {
    btn.disabled = true; errEl.textContent = '';
    var isNew = w.mode === 'new', sku = isNew ? slug(w.name) + '-' + rnd(4) : w.sku, old = w.image;
    var newPath = w.blob ? 'u/' + sku + '-' + rnd(6) + '.jpg' : null;
    var rec = { name: w.name.trim(), category: w.category, description: w.description.trim(), price: Number(Number(w.price).toFixed(2)), qty: parseInt(w.qty, 10), oz: parseInt(w.oz, 10), status: w.status };
    var up = newPath ? sb.storage.from(BUCKET).upload(newPath, w.blob, { contentType: 'image/jpeg', upsert: false }).then(function (r) { if (r.error) throw r.error; }) : Promise.resolve();
    up.then(function () {
      if (newPath) rec.image = newPath;
      return isNew ? sb.from('products').insert(Object.assign({ sku: sku }, rec)) : sb.from('products').update(rec).eq('sku', sku);
    }).then(function (r) {
      if (r.error) throw r.error;
      if (newPath && !isNew && old && old.indexOf('u/') === 0) sb.storage.from(BUCKET).remove([old]);
      if (w.preview) URL.revokeObjectURL(w.preview);
      w = null; toast('Saved'); return load();
    }).catch(function () {
      if (newPath) sb.storage.from(BUCKET).remove([newPath]);
      errEl.textContent = 'Could not save. Check your details and connection, then try again.'; btn.disabled = false;
    });
  }

  route();
})();
