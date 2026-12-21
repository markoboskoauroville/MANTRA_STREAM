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
          e.source ? el('span', { class: 'vw', 'data-vw': e.slug, hidden: '' }) : null,
          el('span', { class: 'st' + (e.status === 'live' ? ' live' : ''), text: STATUS[e.status] || e.status }),
          el('button', { class: 'ghost', text: 'Edit', onclick: function () { openEditor(e); } })
        ]));
      });
      watchers();
    });
  }
  // "N watching (peak M)" on every stream that is on air or still has viewers (13.12.2026, Marko: "How many users are watching now?"),
  // from /api/viewers (player heartbeats counted in a Durable Object), every 10 s while the list is open
  var vwTimer = null;
  function watchers() {
    clearTimeout(vwTimer);
    if ($('t-list').hidden || document.visibilityState !== 'visible') { vwTimer = setTimeout(watchers, 10000); return; }
    document.querySelectorAll('[data-vw]').forEach(function (b) {
      api('/api/viewers?slug=' + encodeURIComponent(b.dataset.vw)).then(function (j) {
        if (j._status !== 200) return;
        var show = j.onAir || j.watching > 0;
        b.hidden = !show; b.classList.toggle('on', !!j.onAir);
        b.textContent = j.watching + ' watching · gleda' + (j.peak ? ' (peak ' + j.peak + ')' : '');
        b.title = 'Viewers whose player played in the last 45 s. Peak = most at once in this stream. Updated ' + (j.updated || '').slice(11, 19) + ' UTC';
      });
    });
    vwTimer = setTimeout(watchers, 10000);
  }
  // ---------- the editor ----------
  function openEditor(e) {
    cur = e; slugTouched = !!e; pendingPoster = null; tab('edit'); $('eerr').textContent = ''; $('eok').textContent = '';
    $('eh').textContent = e ? 'Edit stream' : 'New stream';
    ['full', 'half', 'quarter'].forEach(function (q) { var x = $('f-rf-' + q), f = e && (e.replayFiles || []).filter(function (r) { return r.q === q; })[0]; if (x) x.value = f ? 'https://drive.google.com/file/d/' + f.id + '/view' : ''; });   // the replay's three Drive versions (21.12.2026)
    FIELDS.forEach(function (f) { var x = $('f-' + f); if (x) x.value = e ? (e[f] || '') : ({ tz: 'Europe/Zagreb', status: 'soon', visibility: 'public', lang: 'hr' }[f] || ''); });
    $('f-slug').value = e ? e.slug : ''; slugMsg();
    $('en-box').open = !!(e && (e.titleEn || e.textEn || e.placeEn));
    $('view').hidden = !e; $('dup').hidden = !e; $('del').hidden = !e; if (e) $('view').href = '/' + e.slug;
    showPoster(e && e.poster ? '/poster/' + e.slug + '.jpg?v=' + e.poster : null); $('f-title').focus();
    loadObs(e); loadOvl(e); loadChatAdmin(e);
  }
  // ---------- the live chat of the event (13.12.2026): switch, messages with Delete, the chat files (.txt) ----------
  var chTimer = null;
  function chTime(ts) { var d = new Date(ts); return d.toLocaleDateString('hr-HR') + ' ' + d.toLocaleTimeString('hr-HR'); }
  function loadChatAdmin(e) {
    clearTimeout(chTimer); $('chs').hidden = !e || !e.source; if (!e || !e.source) return;
    api('/api/admin/chat?slug=' + encodeURIComponent(e.slug)).then(function (j) {
      if (!cur || cur.slug !== e.slug) return;
      if (j._status !== 200) { $('ch-err').textContent = j.error || 'Could not load the chat.'; return; }
      $('ch-err').textContent = ''; $('ch-on').checked = j.chat !== false;
      var box = $('ch-list'); box.textContent = '';
      $('ch-cnt').textContent = j.sess ? '(' + (j.current ? 'on air now · uživo' : 'last stream · zadnji prijenos') + ', ' + (j.msgs || []).length + ')' : '';
      if (!(j.msgs || []).length) box.appendChild(el('p', { class: 'dim', text: 'No messages yet. · Još nema poruka.' }));
      (j.msgs || []).slice().reverse().forEach(function (m) {
        box.appendChild(el('div', { class: 'chm' + (m.del ? ' del' : '') }, [el('time', { text: new Date(m.ts).toLocaleTimeString('hr-HR') }), el('b', { text: m.name }), el('span', { text: m.text }),
          m.del ? el('i', { text: 'deleted · obrisano' }) : el('button', { class: 'ghost danger', text: 'Delete · Obriši', onclick: function () {
            post('/api/admin/chat', { slug: e.slug, action: 'delete', id: m.id }).then(function (r) { if (r.ok) loadChatAdmin(cur); else $('ch-err').textContent = r.error || 'Not deleted.'; }); } })]));
      });
      var fl = $('ch-files'); fl.textContent = '';
      (j.streams || []).forEach(function (s) {
        fl.appendChild(el('li', {}, [el('a', { href: '/api/admin/chat?slug=' + encodeURIComponent(e.slug) + '&sess=' + s.since + '&format=txt', text: chTime(s.since) + ' – ' + new Date(s.last).toLocaleTimeString('hr-HR') }),
          el('span', { class: 'dim', text: ' · ' + s.n + ' messages · poruka, peak ' + (s.peak || 0) + (j.current === s.since ? ' · on air · uživo' : '') })]));
      });
      if (!(j.streams || []).length) fl.appendChild(el('li', { class: 'dim', text: 'No stream yet. · Još nema prijenosa.' }));
    });
    chTimer = setTimeout(function () { if (cur && cur.slug === e.slug && !$('t-edit').hidden) loadChatAdmin(cur); }, 10000);
  }
  $('ch-on').onchange = function () {
    if (!cur) return; var on = this.checked; this.disabled = true;
    post('/api/admin/chat', { slug: cur.slug, action: 'switch', on: on }).then(function (r) { $('ch-on').disabled = false; if (r.ok) { cur.chat = r.chat; } else { $('ch-on').checked = !on; $('ch-err').textContent = r.error || 'Not saved.'; } });
  };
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
  function body() { var o = {}; FIELDS.forEach(function (f) { var x = $('f-' + f); if (x) o[f] = x.value; }); if ($('f-rf-full')) o.replayFiles = ['full', 'half', 'quarter'].map(function (q) { return { q: q, link: $('f-rf-' + q).value.trim() }; }).filter(function (f) { return f.link; }); return o; }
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

  // ---------- overlays over the picture (functions/_overlay.js, /api/admin/overlay): create, see, change every field, on/off, order, delete ----------
  var OVL = [], POSN = [['tl', 'Top left · Gore lijevo'], ['tr', 'Top right · Gore desno'], ['bl', 'Bottom left · Dolje lijevo'], ['br', 'Bottom right · Dolje desno'],
    ['tc', 'Top centre · Gore sredina'], ['bc', 'Bottom centre · Dolje sredina'], ['c', 'Centre · Sredina'], ['full', 'Full frame · Cijeli kadar']];
  function ovErr(t) { $('ov-err').textContent = t || ''; if (t) $('ov-ok').textContent = ''; }
  function ovOk(t) { $('ov-ok').textContent = t || ''; if (t) $('ov-err').textContent = ''; }
  function ovSrc(o) { return '/ovl/' + cur.slug + '.' + o.id + '.png?v=' + o.img; }
  function ovPlace(n, o, W, H) {   // the same rules as public/player/overlay.js, on the preview box
    var X = o.x / 100 * W, Y = o.y / 100 * H, p = o.pos, st = n.style;
    st.opacity = o.opacity / 100;
    if (p === 'full') { st.left = st.top = '0'; if (o.kind === 'image') { st.width = W + 'px'; st.height = H + 'px'; } else st.fontSize = (o.size / 100 * H) + 'px'; return; }
    if (p === 'tl' || p === 'bl') st.left = X + 'px'; if (p === 'tr' || p === 'br') st.right = X + 'px';
    if (p === 'tl' || p === 'tr' || p === 'tc') st.top = Y + 'px'; if (p === 'bl' || p === 'br' || p === 'bc') st.bottom = Y + 'px';
    if (p === 'tc' || p === 'bc') { st.left = '50%'; st.transform = 'translateX(-50%)'; }
    if (p === 'c') { st.left = '50%'; st.top = '50%'; st.transform = 'translate(-50%,-50%)'; }
    if (o.kind === 'image') st.width = (o.size / 100 * W) + 'px'; else st.fontSize = (o.size / 100 * H) + 'px';
  }
  function ovPreview() {
    var L = $('ov-layer'), W = $('ov-prev').clientWidth, H = $('ov-prev').clientHeight; L.textContent = '';
    OVL.forEach(function (o) {
      if (!o.on || (o.kind === 'image' && !o.img) || (o.kind === 'text' && !o.text)) return;
      var n = o.kind === 'image' ? el('img', { alt: '', src: ovSrc(o) }) : el('div', { class: 'ot', text: o.text });
      if (o.kind === 'text') { n.style.background = o.bg; n.style.color = o.fg; }
      L.appendChild(n); ovPlace(n, o, W, H);
    });
  }
  function ovSend(body, msg) {
    body.slug = cur.slug; ovErr('');
    return post('/api/admin/overlay', body).then(function (j) { if (!j.ok) { ovErr(j.error || 'Not saved.'); return null; } OVL = j.overlays; ovDraw(); if (msg) ovOk(msg); return j; });
  }
  function ovUpload(o, file) {
    if (!file) return; if (file.size > 4 * 1024 * 1024) { ovErr('The picture is bigger than 4 MB.'); return; }
    ovOk('Uploading… · Šaljem…');
    return api('/api/admin/overlay?slug=' + encodeURIComponent(cur.slug) + '&id=' + o.id, { method: 'PUT', body: file, headers: { 'Content-Type': file.type || 'application/octet-stream' } })
      .then(function (j) { if (!j.ok) { ovErr(j.error || 'Upload failed.'); return; } OVL = j.overlays; ovDraw(); ovOk('Picture saved · Slika spremljena'); });
  }
  function field(lab, input) { return el('label', {}, [document.createTextNode(lab), input]); }
  function ovCard(o, i) {
    var f = {}, box = el('div', { class: 'ov' + (o.on ? '' : ' off'), 'data-id': o.id });
    function inp(k, type, attrs) { var x = el('input', Object.assign({ type: type || 'text' }, attrs || {})); x.value = o[k]; f[k] = x; return x; }
    var on = el('input', { type: 'checkbox' }); on.checked = o.on; f.on = on;
    on.onchange = function () { ovSend({ action: 'update', id: o.id, on: on.checked }, on.checked ? 'Shown to viewers · Prikazano' : 'Hidden from viewers · Skriveno'); };
    var head = el('div', { class: 'head' }, [
      o.kind === 'image' ? (o.img ? el('img', { class: 'thumb', alt: '', src: ovSrc(o) }) : el('span', { class: 'thumb' })) : null,
      el('b', { text: (o.name || (o.kind === 'image' ? 'Picture' : o.text) || 'Overlay') + (o.kind === 'image' ? '  · PNG' : '  · text') }),
      el('label', { class: 'sw' }, [on, document.createTextNode(' On · Uključeno')])]);
    var pos = el('select', {}); POSN.forEach(function (p) { var op = el('option', { value: p[0], text: p[1] }); if (p[0] === o.pos) op.selected = true; pos.appendChild(op); }); f.pos = pos;
    var g = [field('Name (admin only) · Naziv', inp('name', 'text', { maxlength: 80 }))];
    if (o.kind === 'text') g.push(field('Text · Tekst', inp('text', 'text', { maxlength: 120 })), field('Text in English (empty = same)', inp('textEn', 'text', { maxlength: 120 })),
      field('Background · Pozadina', inp('bg', 'color')), field('Letters · Slova', inp('fg', 'color')));
    g.push(field('Position · Položaj', pos), field('From the side, % · Od ruba, %', inp('x', 'number', { min: 0, max: 100, step: 0.5 })),
      field('From top/bottom, % · Od vrha/dna, %', inp('y', 'number', { min: 0, max: 100, step: 0.5 })),
      field(o.kind === 'image' ? 'Width, % of the picture · Širina, %' : 'Letter size, % of the height · Veličina slova, %', inp('size', 'number', { min: 1, max: o.kind === 'image' ? 100 : 30, step: 0.5 })),
      field('Opacity, % · Neprozirnost, %', inp('opacity', 'number', { min: 0, max: 100, step: 5 })));
    var file = el('input', { type: 'file', accept: 'image/png,image/webp,image/jpeg', hidden: '' }); file.onchange = function () { ovUpload(o, file.files[0]); };
    var save = el('button', { type: 'button', text: 'Save · Spremi', onclick: function () {
      var b = { action: 'update', id: o.id }; Object.keys(f).forEach(function (k) { if (k !== 'on') b[k] = f[k].type === 'number' ? Number(f[k].value) : f[k].value; });
      ovSend(b, 'Saved · Spremljeno');
    } });
    var acts = el('div', { class: 'acts' }, [save,
      o.kind === 'image' ? el('button', { type: 'button', class: 'ghost', text: o.img ? 'Replace picture · Zamijeni sliku' : 'Choose picture · Odaberi sliku', onclick: function () { file.click(); } }) : null, file,
      i > 0 ? el('button', { type: 'button', class: 'ghost', text: '↓ Behind · Iza', onclick: function () { var ids = OVL.map(function (x) { return x.id; }); ids.splice(i, 1); ids.splice(i - 1, 0, o.id); ovSend({ action: 'order', ids: ids }); } }) : null,
      i < OVL.length - 1 ? el('button', { type: 'button', class: 'ghost', text: '↑ In front · Ispred', onclick: function () { var ids = OVL.map(function (x) { return x.id; }); ids.splice(i, 1); ids.splice(i + 1, 0, o.id); ovSend({ action: 'order', ids: ids }); } }) : null,
      el('button', { type: 'button', class: 'danger', text: 'Delete · Obriši', onclick: function () { if (confirm('Delete this overlay? · Obrisati ovu grafiku?')) ovSend({ action: 'delete', id: o.id }, 'Deleted · Obrisano'); } })]);
    Object.keys(f).forEach(function (k) { if (k !== 'on') f[k].oninput = function () { var t = Object.assign({}, o); Object.keys(f).forEach(function (q) { if (q !== 'on') t[q] = f[q].type === 'number' ? Number(f[q].value) : f[q].value; }); var keep = OVL[i]; OVL[i] = t; ovPreview(); OVL[i] = keep; }; });
    box.appendChild(head); box.appendChild(el('div', { class: 'grid' }, g)); box.appendChild(acts); return box;
  }
  function ovDraw() { var L = $('ov-list'); L.textContent = ''; OVL.slice().reverse().forEach(function (o) { L.appendChild(ovCard(o, OVL.indexOf(o))); }); ovPreview(); }
  function loadOvl(e) {
    $('ovs').hidden = !e; OVL = []; $('ov-list').textContent = ''; ovErr(''); ovOk(''); if (!e) return;
    api('/api/admin/overlay?slug=' + encodeURIComponent(e.slug)).then(function (j) { if (j._status === 200 && cur && cur.slug === e.slug) { OVL = j.overlays || []; ovDraw(); } });
  }
  $('ov-addtxt').onclick = function () { ovSend({ action: 'create', kind: 'text', name: 'Tag', text: 'TEST STREAM', on: true }, 'Text tag added · Natpis dodan'); };
  $('ov-addimg').onclick = function () { $('ov-file').value = ''; $('ov-file').click(); };
  $('ov-file').onchange = function () {
    var file = $('ov-file').files[0]; if (!file) return;
    ovSend({ action: 'create', kind: 'image', name: file.name.replace(/\.[a-z]+$/i, '').slice(0, 80), on: true }).then(function (j) { if (j) ovUpload(j.overlay, file); });
  };
  window.addEventListener('resize', function () { if (!$('ovs').hidden) ovPreview(); });
  boot();
})();
