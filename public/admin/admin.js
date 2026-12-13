// Admin of stream.mantraproduction.org (LEVEL 1, the manual CMS: no AI, no API cost). Every field of a stream can be changed after
// creation, the address too. Talks only to /api/* on this site; all user text goes in by textContent / value, never innerHTML.
(function () {
  var $ = function (id) { return document.getElementById(id); }, csrf = '', me = null, cur = null, slugTouched = false, pendingPoster = null;
  var FIELDS = ['title', 'start', 'end', 'tz', 'place', 'status', 'visibility', 'lang', 'text', 'source', 'driveFolder', 'replayUrl', 'replayEmbed', 'titleEn', 'placeEn', 'textEn'];
  var STATUS = { soon: 'Coming soon', live: 'Live', ended: 'Ended', replay: 'Replay' };
  function slugify(t) {
    var map = { 'č': 'c', 'ć': 'c', 'š': 's', 'ž': 'z', 'đ': 'dj', 'Č': 'c', 'Ć': 'c', 'Š': 's', 'Ž': 'z', 'Đ': 'dj' };
    return String(t || '').replace(/[čćšžđČĆŠŽĐ]/g, function (c) { return map[c]; }).normalize('NFKD').replace(/[̀-ͯ]/g, '')
      .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);
  }
  function api(path, opt) {
    opt = opt || {}; var h = opt.headers || {};
    if (opt.method && opt.method !== 'GET') { h['X-CSRF'] = csrf; if (!(opt.body instanceof Blob) && typeof opt.body !== 'undefined' && !h['Content-Type']) h['Content-Type'] = 'application/json'; }
    opt.headers = h; opt.credentials = 'same-origin'; opt.cache = 'no-store';
    return fetch(path, opt).then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { j._status = r.status; return j; }); });
  }
  var post = function (path, obj) { return api(path, { method: 'POST', body: JSON.stringify(obj) }); };
  function el(tag, attrs, kids) { var e = document.createElement(tag); for (var k in attrs || {}) { if (k === 'text') e.textContent = attrs[k]; else if (k.slice(0, 2) === 'on') e[k] = attrs[k]; else e.setAttribute(k, attrs[k]); } (kids || []).forEach(function (c) { if (c) e.appendChild(c); }); return e; }
  // ---------- sign in ----------
  function boot() {
    api('/api/me').then(function (j) {
      if (j._status !== 200) { $('login').hidden = false; $('app').hidden = true; $('lu').focus(); return; }
      me = j; csrf = j.csrf; $('who').textContent = j.name; $('pwu').value = j.user; $('login').hidden = true; $('app').hidden = false;
      if (j.mustChange) { tab('account'); $('pwok').textContent = 'Please choose a new password first.'; } else { tab('list'); }
    });
  }
  $('lf').onsubmit = function (e) {
    e.preventDefault(); $('lerr').textContent = '';
    post('/api/login', { user: $('lu').value, password: $('lp').value }).then(function (j) {
      $('lp').value = ''; if (j.ok) boot(); else $('lerr').textContent = j.error || 'Could not sign in.';
    });
  };
  $('out').onclick = function () { post('/api/logout', {}).then(function () { location.reload(); }); };
  // ---------- tabs ----------
  function tab(t) {
    document.querySelectorAll('.tabs [data-t]').forEach(function (b) { b.classList.toggle('on', b.dataset.t === t); });
    ['list', 'edit', 'account', 'users', 'keys'].forEach(function (x) { $('t-' + x).hidden = x !== t; });
    if (t === 'list') loadList(); if (t === 'users') loadUsers(); if (t === 'keys') loadKeys();
  }
  document.querySelectorAll('.tabs [data-t]').forEach(function (b) { b.onclick = function () { if (b.dataset.t === 'edit') openEditor(null); else tab(b.dataset.t); }; });
  // ---------- the list ----------
  function fmt(e) { return e.start ? e.start.replace('T', ' ') : 'no date'; }
  function loadList() {
    var box = $('evs'); box.textContent = 'Loading…';
    api('/api/admin/events').then(function (j) {
      box.textContent = '';
      if (!j.events || !j.events.length) { box.appendChild(el('p', { class: 'dim', text: 'No streams yet. Press "+ New stream".' })); return; }
      j.events.forEach(function (e) {
        box.appendChild(el('div', { class: 'ev' }, [
          e.poster ? el('img', { src: '/poster/' + e.slug + '.jpg?v=' + e.poster, alt: '' }) : el('div', { class: 'ni' }),
          el('div', { class: 't' }, [el('b', { text: e.title }), el('span', { text: fmt(e) + (e.place ? ' · ' + e.place : '') }), el('span', { text: 'stream.mantraproduction.org/' + e.slug + (e.visibility !== 'public' ? ' · ' + e.visibility : '') })]),
          el('span', { class: 'st' + (e.status === 'live' ? ' live' : ''), text: STATUS[e.status] || e.status }),
          el('button', { class: 'ghost', text: 'Edit', onclick: function () { openEditor(e); } })
        ]));
      });
    });
  }
  // ---------- the editor ----------
  function openEditor(e) {
    cur = e; slugTouched = !!e; pendingPoster = null; tab('edit'); $('eerr').textContent = ''; $('eok').textContent = '';
    $('eh').textContent = e ? 'Edit stream' : 'New stream';
    FIELDS.forEach(function (f) { var x = $('f-' + f); if (x) x.value = e ? (e[f] || '') : ({ tz: 'Europe/Zagreb', status: 'soon', visibility: 'public', lang: 'hr' }[f] || ''); });
    $('f-slug').value = e ? e.slug : ''; slugMsg();
    $('en-box').open = !!(e && (e.titleEn || e.textEn || e.placeEn));
    $('view').hidden = !e; $('dup').hidden = !e; $('del').hidden = !e; if (e) $('view').href = '/' + e.slug;
    showPoster(e && e.poster ? '/poster/' + e.slug + '.jpg?v=' + e.poster : null); $('f-title').focus();
    loadObs(e);
  }
  // ---------- OBS / streaming software: the event's own stream key (masked; Show, Copy, New random key) ----------
  var obsVals = {}, MASK = '••••••••••••••••••••••••';
  function setCode(id, v, secret) { obsVals[id] = v || ''; var c = $(id); c.dataset.shown = ''; c.textContent = secret && v ? MASK : (v || '—'); var b = document.querySelector('[data-show="' + id + '"]'); if (b) b.textContent = 'Show · Prikaži'; }
  function fillObs(j) {
    $('obs-err').textContent = j.pathOk ? '' : (j.path ? 'The relay path "' + j.path + '" cannot take an OBS key (it must look like ev-name).' : 'This stream has no relay path yet: "New random key" sets it to ev-' + (cur ? cur.slug : '') + '.');
    setCode('o-rtmp', j.rtmpServer); setCode('o-rtmps', j.rtmpsServer); setCode('o-whip', j.whipUrl);
    setCode('o-key', j.streamKey, true); setCode('o-srt', j.srtUrl, true); setCode('o-bearer', j.whipBearer, true);
    $('o-new').textContent = j.hasKey ? 'New random key · Novi nasumični ključ' : 'Make the key · Napravi ključ';
    $('o-when').textContent = j.hasKey ? 'Key made · Ključ napravljen: ' + (j.created || '').slice(0, 16).replace('T', ' ') + ' UTC · relay path · put: ' + j.path : 'No key yet. · Ključa još nema.';
  }
  // ---------- the recording switch (one per event, the same value every helper app reads: /api/admin/record) ----------
  var REC_ST = { waiting: 'waiting for the stream to end · čeka kraj prijenosa', assembling: 'joining the pieces · spaja dijelove', uploading: 'uploading to Drive · šalje na Drive', done: 'Recorded · Snimljeno', failed: 'FAILED · NIJE USPJELO' };
  function hms(s) { s = Math.round(s || 0); var h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return h + ':' + String(m).padStart(2, '0') + ':' + String(x).padStart(2, '0'); }
  function fillRec(j) {
    document.querySelectorAll('[data-rec]').forEach(function (c) { c.checked = !!j.record; c.disabled = false; });
    var ul = $('o-recs'); ul.textContent = '';
    (j.recordings || []).slice(0, 6).forEach(function (r) {
      var li = el('li'), st = el('b', { text: (REC_ST[r.state] || r.state || '') + (r.state === 'done' ? ':' : '') + ' ', class: r.state === 'done' && r.ok ? 'okr' : r.state === 'failed' ? 'bad' : '' });
      li.appendChild(st);
      if (r.link) li.appendChild(el('a', { href: r.link, target: '_blank', rel: 'noopener', text: r.file || r.link }));
      li.appendChild(document.createTextNode((r.duration ? ', ' + hms(r.duration) : '') + (r.state === 'done' ? (r.ok ? ', OK' : ', CHECK FAILED') : '') + (r.pieces ? ' · ' + r.pieces + ' pieces · dijelova' : '') + (r.note ? ' · ' + r.note : '') + ' · ' + String(r.at || '').slice(0, 16).replace('T', ' ') + ' UTC'));
      ul.appendChild(li);
    });
  }
  function loadRec(e) { if (!e) return; api('/api/admin/record?slug=' + encodeURIComponent(e.slug)).then(function (j) { if (j._status === 200 && cur && cur.slug === e.slug) fillRec(j); }); }
  document.querySelectorAll('[data-rec]').forEach(function (c) { c.onchange = function () {
    if (!cur) { c.checked = false; return; }
    var on = c.checked; document.querySelectorAll('[data-rec]').forEach(function (x) { x.checked = on; x.disabled = true; });
    post('/api/admin/record', { slug: cur.slug, on: on }).then(function (j) {
      if (!j.ok) { $('obs-err').textContent = j.error || 'The recording switch was not saved.'; loadRec(cur); return; }
      cur.record = on; fillRec(j); $('eok').textContent = on ? 'Recording to Google Drive: ON · Snimanje na Google Drive: UKLJUČENO' : 'Recording to Google Drive: OFF · Snimanje na Google Drive: ISKLJUČENO';
    });
  }; });
  function loadObs(e) {
    document.querySelectorAll('[data-rec]').forEach(function (c) { c.checked = !!(e && e.record); c.disabled = !e; }); $('o-recs').textContent = ''; loadRec(e);
    $('obs').hidden = !e; obsVals = {}; if (!e) return;
    api('/api/admin/obs?slug=' + encodeURIComponent(e.slug)).then(function (j) { if (j._status !== 200) { $('obs-err').textContent = j.error || 'Could not load the OBS settings.'; return; } if (cur && cur.slug === e.slug) fillObs(j); });
  }
  document.querySelectorAll('[data-show]').forEach(function (b) { b.onclick = function () {
    var id = b.dataset.show, c = $(id); if (!obsVals[id]) return;
    if (c.dataset.shown) { c.textContent = MASK; c.dataset.shown = ''; b.textContent = 'Show · Prikaži'; } else { c.textContent = obsVals[id]; c.dataset.shown = '1'; b.textContent = 'Hide · Sakrij'; }
  }; });
  document.querySelectorAll('[data-copy]').forEach(function (b) { b.onclick = function () {
    var v = obsVals[b.dataset.copy]; if (!v) return;
    navigator.clipboard.writeText(v).then(function () { b.textContent = 'Copied · Kopirano'; setTimeout(function () { b.textContent = 'Copy · Kopiraj'; }, 1600); }, function () { $('obs-err').textContent = 'Copy failed: press Show and copy by hand.'; });
  }; });
  $('o-new').onclick = function () {
    if (!cur) return;
    if (obsVals['o-key'] && !confirm('Make a new random key? The old key stops working on the relay within about a minute (a stream already running is not cut).\nNapraviti novi nasumični ključ? Stari ključ prestaje raditi za otprilike minutu.')) return;
    post('/api/admin/obs', { action: 'new', slug: cur.slug }).then(function (j) {
      if (!j.ok) { $('obs-err').textContent = j.error || 'No new key.'; return; }
      if (cur && j.path) { cur.source = j.path; $('f-source').value = j.path; }
      fillObs(j); $('eok').textContent = 'New stream key made. · Novi ključ prijenosa napravljen.';
    });
  };
  var slugTimer = null;
  function slugMsg() {
    var s = $('f-slug').value, m = $('slugmsg'); clearTimeout(slugTimer);
    if (!s) { m.textContent = 'Type the name: the address follows it.'; m.className = ''; return; }
    if (cur && s === cur.slug) { m.textContent = 'stream.mantraproduction.org/' + s; m.className = 'ok'; return; }
    m.textContent = 'stream.mantraproduction.org/' + s + ' · checking…'; m.className = '';
    slugTimer = setTimeout(function () { api('/api/admin/events?slug=' + encodeURIComponent(s)).then(function (j) {
      if ($('f-slug').value !== s) return;
      if (j._status === 404) { m.textContent = 'stream.mantraproduction.org/' + s + ' · free'; m.className = 'ok'; }
      else { m.textContent = 'stream.mantraproduction.org/' + s + ' · already used by another stream'; m.className = 'err'; }
    }); }, 350);
  }
  $('f-title').oninput = function () { if (!slugTouched) { $('f-slug').value = slugify($('f-title').value); if (!$('f-source').value || !cur) $('f-source').value = 'ev-' + $('f-slug').value; } slugMsg(); };
  $('f-slug').oninput = function () { slugTouched = true; var p = this.selectionStart, v = slugify(this.value.replace(/ /g, '-')) + (/[-\s]$/.test(this.value) ? '-' : ''); this.value = v; try { this.setSelectionRange(p, p); } catch (x) {} slugMsg(); };
  function wrap(before, after, ph) { var t = $('f-text'), a = t.selectionStart, b = t.selectionEnd, s = t.value.slice(a, b) || ph; t.setRangeText(before + s + after, a, b, 'select'); t.focus(); }
  $('bb').onclick = function () { wrap('**', '**', 'bold text'); };
  $('bl').onclick = function () { var u = prompt('Link address (https://…)'); if (u && /^https?:\/\//.test(u)) wrap('', (($('f-text').selectionEnd > $('f-text').selectionStart) ? ' ' : '') + u, ''); };
  function body() { var o = {}; FIELDS.forEach(function (f) { var x = $('f-' + f); if (x) o[f] = x.value; }); return o; }
  $('ef').onsubmit = function (ev) {
    ev.preventDefault(); $('eerr').textContent = ''; $('eok').textContent = ''; $('save').disabled = true;
    var o = body(); o.action = cur ? 'update' : 'create'; if (cur) { o.slug = cur.slug; o.newSlug = $('f-slug').value; } else o.slug = $('f-slug').value;
    post('/api/admin/events', o).then(function (j) {
      if (!j.ok) { $('save').disabled = false; $('eerr').textContent = j.error || 'Not saved.'; return; }
      var done = function (e2) { $('save').disabled = false; openEditor(e2); $('eok').textContent = 'Saved: stream.mantraproduction.org/' + e2.slug; };
      if (pendingPoster) uploadPoster(j.event.slug, pendingPoster).then(function (p) { if (p.ok) j.event.poster = (j.event.poster || 0) + 1; else $('eerr').textContent = p.error || 'The poster was not saved.'; done(j.event); });
      else done(j.event);
    });
  };
  $('dup').onclick = function () { if (!cur) return; post('/api/admin/events', { action: 'duplicate', slug: cur.slug }).then(function (j) { if (j.ok) { openEditor(j.event); $('eok').textContent = 'Copy made: rename it and set its date.'; } else $('eerr').textContent = j.error; }); };
  $('del').onclick = function () {
    if (!cur || !confirm('Delete "' + cur.title + '" and its poster? The page stream.mantraproduction.org/' + cur.slug + ' stops working. This cannot be undone.')) return;
    post('/api/admin/events', { action: 'delete', slug: cur.slug }).then(function (j) { if (j.ok) tab('list'); else $('eerr').textContent = j.error; });
  };
  // ---------- the poster ----------
  function showPoster(src) { $('pv').hidden = !src; $('droptxt').hidden = !!src; if (src) $('pv').src = src; else $('pv').removeAttribute('src'); $('prm').hidden = !src; }
  function uploadPoster(slug, f) { return api('/api/admin/poster?slug=' + encodeURIComponent(slug), { method: 'POST', body: f, headers: { 'Content-Type': f.type || 'application/octet-stream' } }); }
  function takeFile(f) {
    if (!f) return; if (!/^image\/(jpeg|png|webp)$/.test(f.type)) { $('eerr').textContent = 'The poster must be a JPEG, PNG or WebP picture.'; return; }
    if (f.size > 8 * 1024 * 1024) { $('eerr').textContent = 'The poster is bigger than 8 MB.'; return; }
    showPoster(URL.createObjectURL(f));
    if (cur) uploadPoster(cur.slug, f).then(function (j) { if (j.ok) { cur.poster = (cur.poster || 0) + 1; $('eok').textContent = 'Poster saved.'; } else $('eerr').textContent = j.error || 'The poster was not saved.'; });
    else { pendingPoster = f; $('eok').textContent = 'The poster is saved together with the stream.'; }
  }
  var drop = $('drop');
  drop.onclick = function () { $('pf').click(); }; drop.onkeydown = function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('pf').click(); } };
  $('pf').onchange = function () { takeFile(this.files[0]); this.value = ''; };
  drop.ondragover = function (e) { e.preventDefault(); drop.classList.add('over'); }; drop.ondragleave = function () { drop.classList.remove('over'); };
  drop.ondrop = function (e) { e.preventDefault(); drop.classList.remove('over'); takeFile(e.dataTransfer.files[0]); };
  $('prm').onclick = function () { if (!cur) { pendingPoster = null; showPoster(null); return; } if (!confirm('Remove the poster?')) return; api('/api/admin/poster?slug=' + encodeURIComponent(cur.slug), { method: 'DELETE' }).then(function (j) { if (j.ok) { cur.poster = 0; showPoster(null); } }); };
  // ---------- my password ----------
  $('pwf').onsubmit = function (e) {
    e.preventDefault(); $('pwerr').textContent = ''; $('pwok').textContent = '';
    if ($('pw1').value !== $('pw2').value) { $('pwerr').textContent = 'The two new passwords are not the same.'; return; }
    post('/api/admin/password', { current: $('pw0').value, password: $('pw1').value }).then(function (j) {
      $('pw0').value = $('pw1').value = $('pw2').value = '';
      if (j.ok) { $('pwok').textContent = 'Password changed. Other sessions are signed out.'; api('/api/me').then(function (m) { csrf = m.csrf; }); } else $('pwerr').textContent = j.error || 'Not changed.';
    });
  };
  // ---------- admins ----------
  function loadUsers() {
    var t = $('ut'); t.textContent = '';
    t.appendChild(el('tr', {}, ['Username', 'Display name', 'Set a new password', 'Must change', 'Disabled', ''].map(function (h) { return el('th', { text: h }); })));
    api('/api/admin/users').then(function (j) {
      (j.users || []).forEach(function (u) {
        var dn = el('input', { value: u.name }), pw = el('input', { type: 'password', autocomplete: 'new-password', placeholder: 'unchanged' }), mc = el('input', { type: 'checkbox' }), ds = el('input', { type: 'checkbox' });
        mc.checked = u.mustChange; ds.checked = u.disabled; if (u.me) ds.disabled = true;
        t.appendChild(el('tr', {}, [el('td', { text: u.user + (u.me ? ' (you)' : '') }), el('td', {}, [dn]), el('td', {}, [pw]), el('td', {}, [mc]), el('td', {}, [ds]),
          el('td', {}, [el('button', { text: 'Save', onclick: function () { post('/api/admin/users', { action: 'update', user: u.user, display: dn.value, password: pw.value, mustChange: mc.checked, disabled: ds.checked }).then(function (r) { $('uerr').textContent = r.ok ? '' : r.error; if (r.ok) loadUsers(); }); } }),
            u.me ? null : el('button', { class: 'danger', text: 'Delete', onclick: function () { if (confirm('Delete the admin ' + u.user + '?')) post('/api/admin/users', { action: 'delete', user: u.user }).then(function (r) { $('uerr').textContent = r.ok ? '' : r.error; loadUsers(); }); } })])]));
      });
    });
  }
  $('uf').onsubmit = function (e) { e.preventDefault(); post('/api/admin/users', { action: 'create', user: $('nu').value, display: $('nd').value, password: $('np').value, mustChange: $('nm').checked }).then(function (r) { $('uerr').textContent = r.ok ? '' : r.error; if (r.ok) { $('nu').value = $('nd').value = $('np').value = ''; loadUsers(); } }); };
  // ---------- API keys ----------
  function showKey(k) { $('knew').hidden = !k; $('kv').textContent = k || ''; }
  function loadKeys() {
    var t = $('kt'); t.textContent = '';
    t.appendChild(el('tr', {}, ['Label', 'Ends with', 'Created', ''].map(function (h) { return el('th', { text: h }); })));
    api('/api/admin/keys').then(function (j) {
      (j.keys || []).forEach(function (k) {
        var lb = el('input', { value: k.label });
        t.appendChild(el('tr', {}, [el('td', {}, [lb]), el('td', { text: '…' + (k.tail || '') }), el('td', { text: (k.created || '').slice(0, 16).replace('T', ' ') }),
          el('td', {}, [el('button', { class: 'ghost', text: 'Rename', onclick: function () { post('/api/admin/keys', { action: 'rename', id: k.id, label: lb.value }).then(loadKeys); } }),
            el('button', { class: 'ghost', text: 'Rotate', onclick: function () { if (confirm('Make a new key and stop the old one now?')) post('/api/admin/keys', { action: 'rotate', id: k.id }).then(function (r) { showKey(r.key); loadKeys(); }); } }),
            el('button', { class: 'danger', text: 'Revoke', onclick: function () { if (confirm('Stop this key now?')) post('/api/admin/keys', { action: 'revoke', id: k.id }).then(function () { showKey(null); loadKeys(); }); } })])]));
      });
    });
  }
  $('kf').onsubmit = function (e) { e.preventDefault(); post('/api/admin/keys', { action: 'create', label: $('kl').value }).then(function (r) { if (r.ok) { showKey(r.key); $('kl').value = ''; loadKeys(); } else $('kerr').textContent = r.error; }); };
  $('kc').onclick = function () { try { navigator.clipboard.writeText($('kv').textContent); $('kc').textContent = 'Copied'; } catch (x) {} };
  boot();
})();
