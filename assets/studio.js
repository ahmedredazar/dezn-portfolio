/* ==========================================================================
   DEZN — publishing page.
   Signs in with the editor's own Supabase account and writes to
   public.portfolio_projects. Whether that account may publish is decided by
   public.is_editor() in the database, never here: this file only asks.
   Images go into the covers bucket under portfolio/, which the storage
   policies already allow an editor to write.
   ========================================================================== */
(function () {
  'use strict';

  var cfg = window.DEZN_CONFIG || {};
  var TOKEN_KEY = 'dezn_token';
  var state = { rows: [], editing: null, cover: '', gallery: [] };

  function base() { return (cfg.supabaseUrl || '').replace(/\/$/, ''); }
  function token() { try { return localStorage.getItem(TOKEN_KEY) || ''; } catch (e) { return ''; } }
  function setToken(t) { try { if (t) localStorage.setItem(TOKEN_KEY, t); else localStorage.removeItem(TOKEN_KEY); } catch (e) {} }
  function $(id) { return document.getElementById(id); }
  function show(el, on) { if (el) el.hidden = !on; }
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function api(path, opts) {
    opts = opts || {};
    var h = { apikey: cfg.supabaseAnonKey, 'Content-Type': 'application/json' };
    h.Authorization = 'Bearer ' + (token() || cfg.supabaseAnonKey);
    if (opts.headers) Object.keys(opts.headers).forEach(function (k) { h[k] = opts.headers[k]; });
    return fetch(base() + '/rest/v1/' + path, {
      method: opts.method || 'GET', headers: h,
      body: opts.body ? JSON.stringify(opts.body) : undefined
    }).then(function (r) {
      if (!r.ok) return r.text().then(function (x) { throw new Error(r.status + ' ' + x); });
      return r.status === 204 ? null : r.json();
    });
  }

  function signIn(email, password) {
    return fetch(base() + '/auth/v1/token?grant_type=password', {
      method: 'POST',
      headers: { apikey: cfg.supabaseAnonKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email, password: password })
    }).then(function (r) {
      return r.json().then(function (j) {
        if (!r.ok) throw new Error(j.error_description || j.msg || j.error || 'sign-in failed');
        return j;
      });
    });
  }

  function isEditor() {
    return api('rpc/is_editor', { method: 'POST', body: {} }).catch(function () { return false; });
  }

  /* ---------------- images ---------------- */
  /* shrink before upload: a phone photo should not be a 6 MB request */
  function prepare(file) {
    return new Promise(function (resolve, reject) {
      if (!file || !/^image\//.test(file.type || '')) return reject(new Error('not an image'));
      if (/png$/i.test(file.type || '')) return resolve(file);
      var src = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        try {
          var max = 1800, w = img.naturalWidth, h = img.naturalHeight;
          if (!w || !h) { URL.revokeObjectURL(src); return resolve(file); }
          if (w > max) { h = Math.round(h * max / w); w = max; }
          var c = document.createElement('canvas');
          c.width = w; c.height = h;
          var ctx = c.getContext('2d');
          ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          c.toBlob(function (blob) {
            URL.revokeObjectURL(src);
            if (!blob) return resolve(file);
            blob.name = 'photo.jpg';
            resolve(blob);
          }, 'image/jpeg', 0.86);
        } catch (e) { URL.revokeObjectURL(src); resolve(file); }
      };
      img.onerror = function () { URL.revokeObjectURL(src); reject(new Error('decode failed')); };
      img.src = src;
    });
  }

  function upload(file) {
    return prepare(file).then(function (blob) {
      var name = (cfg.prefix || 'portfolio/') + 'p' + Date.now() + '-' +
        String(blob.name || 'photo.jpg').replace(/[^A-Za-z0-9._-]/g, '_');
      return fetch(base() + '/storage/v1/object/' + cfg.bucket + '/' + encodeURIComponent(name), {
        method: 'POST',
        headers: {
          apikey: cfg.supabaseAnonKey,
          Authorization: 'Bearer ' + token(),
          'Content-Type': blob.type || 'image/jpeg',
          'cache-control': '31536000',
          'x-upsert': 'true'
        },
        body: blob
      }).then(function (r) {
        if (!r.ok) return r.text().then(function (x) { throw new Error(x); });
        return base() + '/storage/v1/object/public/' + cfg.bucket + '/' + encodeURIComponent(name);
      });
    });
  }

  /* ---------------- text <-> html ---------------- */
  function htmlToText(html) {
    if (!html) return '';
    var s = String(html);
    if (s.indexOf('<') === -1) return s;
    return s
      .replace(/<\s*br\s*\/?>/gi, '\n')
      .replace(/<\/(p|div|li|h[1-6]|blockquote)>/gi, '\n\n')
      .replace(/<li[^>]*>/gi, '- ')
      .replace(/<[^>]+>/g, '')
      .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
      .replace(/\n{3,}/g, '\n\n').trim();
  }

  function textToHtml(text) {
    var t = String(text || '').trim();
    if (!t) return '';
    if (t.indexOf('<p') !== -1 || t.indexOf('<h') !== -1) return t; /* already html */
    return t.split(/\n{2,}/).map(function (block) {
      var b = block.trim();
      if (!b) return '';
      if (/^##\s+/.test(b)) return '<h2>' + esc(b.replace(/^##\s+/, '')) + '</h2>';
      var lines = b.split('\n').filter(Boolean);
      if (lines.every(function (l) { return /^-\s+/.test(l); })) {
        return '<ul>' + lines.map(function (l) { return '<li>' + esc(l.replace(/^-\s+/, '')) + '</li>'; }).join('') + '</ul>';
      }
      return '<p>' + lines.map(esc).join('<br>') + '</p>';
    }).filter(Boolean).join('\n');
  }

  /* ---------------- the list ---------------- */
  function load() {
    return api(cfg.table + '?select=*&order=sort.asc,created_at.desc').then(function (rows) {
      state.rows = rows || [];
      renderList();
    });
  }

  function renderList() {
    var host = $('list');
    if (!host) return;
    if (!state.rows.length) {
      host.innerHTML = '<p class="st-card__sub">لا مشاريع بعد. اضغط «مشروع جديد» لتبدأ.</p>';
      return;
    }
    host.innerHTML = state.rows.map(function (r) {
      var img = r.thumb || r.cover || '';
      var year = '';
      (r.specs || []).forEach(function (s) { if (s && s[0] === 'السنة') year = s[1]; });
      return '<div class="st-row" data-id="' + esc(r.id) + '">' +
        (img ? '<img src="' + esc(img) + '" alt="" loading="lazy">' : '<img alt="">') +
        '<div>' +
          '<p class="st-row__title">' + esc(r.title) +
            '<span class="st-chip' + (r.published ? ' st-chip--live' : '') + '">' + (r.published ? 'منشور' : 'مسودة') + '</span>' +
          '</p>' +
          '<p class="st-row__meta">' + esc(r.slug) + (year ? ' · ' + esc(year) : '') + '</p>' +
          '<div class="st-row__acts">' +
            '<button class="st-btn st-btn--ghost" data-act="edit" type="button">تعديل</button>' +
            '<button class="st-btn st-btn--ghost" data-act="toggle" type="button">' + (r.published ? 'إخفاء' : 'نشر') + '</button>' +
            '<button class="st-btn st-btn--danger" data-act="del" type="button">حذف</button>' +
          '</div>' +
        '</div>' +
      '</div>';
    }).join('');

    host.querySelectorAll('.st-row').forEach(function (row) {
      var id = row.getAttribute('data-id');
      row.querySelectorAll('[data-act]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var act = btn.getAttribute('data-act');
          if (act === 'edit') openEditor(id);
          if (act === 'toggle') togglePublished(id);
          if (act === 'del') remove(id);
        });
      });
    });
  }

  function rowById(id) {
    return state.rows.filter(function (r) { return r.id === id; })[0] || null;
  }

  function togglePublished(id) {
    var r = rowById(id);
    if (!r) return;
    api(cfg.table + '?id=eq.' + id, {
      method: 'PATCH', body: { published: !r.published, updated_at: new Date().toISOString() },
      headers: { Prefer: 'return=minimal' }
    }).then(load).catch(function (e) { say('مش قادر أغيّر حالة النشر دلوقتي. جرب تاني.', true); console.error(e); });
  }

  function remove(id) {
    if (!confirm('حذف المشروع نهائيًا؟ الصور تفضل في التخزين، بس المشروع يختفي من الموقع.')) return;
    api(cfg.table + '?id=eq.' + id, { method: 'DELETE' })
      .then(function () { if (state.editing === id) closeEditor(); load(); })
      .catch(function (e) { say('مش قادر أحذف المشروع دلوقتي. جرب تاني.', true); console.error(e); });
  }

  /* ---------------- the editor ---------------- */
  function specValue(specs, key) {
    var v = '';
    (specs || []).forEach(function (s) { if (s && s[0] === key) v = s[1]; });
    return v;
  }

  function openEditor(id) {
    var f = $('projectForm');
    var r = id ? rowById(id) : null;
    state.editing = id || null;
    state.cover = r ? (r.cover || '') : '';
    state.gallery = r && Array.isArray(r.gallery) ? r.gallery.slice() : [];

    $('editorTitle').textContent = r ? 'تعديل مشروع' : 'مشروع جديد';
    f.reset();
    f.elements.title.value = r ? (r.title || '') : '';
    f.elements.title_en.value = r ? (r.title_en || '') : '';
    f.elements.slug.value = r ? (r.slug || '') : '';
    f.elements.category.value = r ? (r.category || 'residential') : 'residential';
    f.elements.cat_label.value = r ? (r.cat_label || '') : '';
    f.elements.meta.value = r ? (r.meta || '') : '';
    f.elements.year.value = r ? specValue(r.specs, 'السنة') : '';
    f.elements.location.value = r ? specValue(r.specs, 'الموقع') : '';
    f.elements.body.value = r ? htmlToText(r.body) : '';
    f.elements.published.checked = r ? !!r.published : false;
    show($('delBtn'), !!r);
    show($('editor'), true);
    drawImages();
    say('');
    $('editor').scrollIntoView({ block: 'start', behavior: 'smooth' });
  }

  function closeEditor() {
    state.editing = null;
    show($('editor'), false);
  }

  function drawImages() {
    var cover = $('coverPreview');
    if (state.cover) { cover.src = state.cover; show(cover, true); } else { show(cover, false); }
    var host = $('thumbs');
    host.innerHTML = state.gallery.map(function (src, i) {
      return '<div class="st-thumb"><img src="' + esc(src) + '" alt="">' +
        '<button type="button" data-i="' + i + '" aria-label="حذف الصورة">×</button></div>';
    }).join('');
    host.querySelectorAll('button').forEach(function (b) {
      b.addEventListener('click', function () {
        state.gallery.splice(Number(b.getAttribute('data-i')), 1);
        drawImages();
      });
    });
  }

  function say(msg, err) {
    var el = $('formMsg');
    if (!el) return;
    if (!msg) { el.hidden = true; return; }
    el.className = 'st-msg ' + (err ? 'st-msg--err' : 'st-msg--ok');
    el.textContent = msg;
    el.hidden = false;
  }

  function slugify(title) {
    var s = String(title || '').toLowerCase().trim()
      .replace(/[^a-z0-9\u0600-\u06FF]+/g, '-').replace(/^-+|-+$/g, '');
    if (!s || /[\u0600-\u06FF]/.test(s)) s = 'project-' + Date.now().toString(36);
    return s.slice(0, 60);
  }

  function save(e) {
    if (e) e.preventDefault();
    var f = $('projectForm');
    var title = f.elements.title.value.trim();
    if (!title) { say('العنوان مطلوب.', true); return; }
    var slug = f.elements.slug.value.trim() || slugify(title);
    if (!/^[a-z0-9\-]+$/.test(slug)) { say('الرابط لازم يكون حروف إنجليزية صغيرة وأرقام وشرطات.', true); return; }
    if (!state.cover) { say('صورة الغلاف مطلوبة: صورة المشروع اللي تظهر في القائمة.', true); return; }

    var existing = state.editing ? rowById(state.editing) : null;
    var specs = existing && Array.isArray(existing.specs) ? existing.specs.map(function (s) { return s.slice(); }) : [];
    function putSpec(key, val) {
      var found = false;
      specs = specs.filter(function (s) {
        if (s && s[0] === key) {
          if (val) { s[1] = val; found = true; return true; }
          return false;
        }
        return true;
      });
      if (val && !found) specs.push([key, val]);
    }
    putSpec('السنة', f.elements.year.value.trim());
    putSpec('الموقع', f.elements.location.value.trim());

    var payload = {
      slug: slug,
      title: title,
      title_en: f.elements.title_en.value.trim(),
      category: f.elements.category.value,
      cat_label: f.elements.cat_label.value.trim(),
      cat_label_en: existing ? (existing.cat_label_en || '') : '',
      meta: f.elements.meta.value.trim() || (f.elements.cat_label.value.trim() + (f.elements.year.value.trim() ? ' · ' + f.elements.year.value.trim() : '')),
      meta_en: existing ? (existing.meta_en || '') : '',
      specs: specs,
      specs_en: existing ? (existing.specs_en || []) : [],
      body: textToHtml(f.elements.body.value),
      body_en: existing ? (existing.body_en || '') : '',
      cover: state.cover,
      thumb: existing && existing.thumb && existing.cover === state.cover ? existing.thumb : state.cover,
      gallery: state.gallery,
      published: f.elements.published.checked,
      updated_at: new Date().toISOString()
    };

    var btn = $('saveBtn');
    btn.disabled = true;
    say('جارٍ الحفظ…');
    var req = state.editing
      ? api(cfg.table + '?id=eq.' + state.editing, { method: 'PATCH', body: payload, headers: { Prefer: 'return=minimal' } })
      : api(cfg.table, { method: 'POST', body: payload, headers: { Prefer: 'return=minimal' } });
    req.then(function () {
      say(payload.published ? 'تم الحفظ، والمشروع منشور على الموقع.' : 'تم الحفظ كمسودة، ومش ظاهر على الموقع لحد ما تعلّم «منشور».');
      closeEditor();
      return load();
    }).catch(function (err) {
      console.error(err);
      var raw = String(err && err.message || '');
      say(raw.indexOf('23505') > -1 || raw.indexOf('duplicate') > -1
        ? 'في مشروع تاني بنفس الرابط. غيّر الرابط.'
        : 'مش قادر أحفظ دلوقتي. جرب تاني.', true);
    }).then(function () { btn.disabled = false; });
  }

  /* ---------------- wiring ---------------- */
  function enterApp() {
    show($('gate'), false);
    show($('app'), true);
    show($('logout'), true);
    load().catch(function (e) {
      console.error(e);
      $('list').innerHTML = '<p class="st-msg st-msg--err">مش قادر أقرأ المشاريع. جرب تحديث الصفحة.</p>';
    });
  }

  function boot() {
    var gate = $('gate');
    var form = $('loginForm');
    if (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var msg = $('loginMsg');
        msg.hidden = true;
        signIn(form.elements.email.value.trim(), form.elements.password.value)
          .then(function (j) {
            setToken(j.access_token);
            return isEditor();
          })
          .then(function (ok) {
            if (!ok) {
              setToken('');
              msg.className = 'st-msg st-msg--err';
              msg.textContent = 'الحساب ده مش من حسابات النشر على DEZN.';
              msg.hidden = false;
              return;
            }
            enterApp();
          })
          .catch(function (err) {
            msg.className = 'st-msg st-msg--err';
            msg.textContent = /Invalid login/i.test(err.message) ? 'البريد أو كلمة السر مش صح.' : 'مش قادر أدخل دلوقتي. جرب تاني.';
            msg.hidden = false;
            console.error(err);
          });
      });
    }

    var logout = $('logout');
    if (logout) logout.addEventListener('click', function () { setToken(''); location.reload(); });

    var newBtn = $('newBtn');
    if (newBtn) newBtn.addEventListener('click', function () { openEditor(null); });

    var pf = $('projectForm');
    if (pf) {
      pf.addEventListener('submit', save);
      $('cancelBtn').addEventListener('click', closeEditor);
      $('delBtn').addEventListener('click', function () { if (state.editing) remove(state.editing); });

      $('coverFile').addEventListener('change', function () {
        var file = this.files && this.files[0];
        if (!file) return;
        say('جارٍ تجهيز صورة الغلاف…');
        upload(file).then(function (url) {
          state.cover = url;
          drawImages();
          say('الصورة اتضافت. اضغط حفظ.');
        }).catch(function (e) { console.error(e); say('مش قادر أرفع الصورة. جرب تاني.', true); });
        this.value = '';
      });

      $('galleryFile').addEventListener('change', function () {
        var files = Array.prototype.slice.call(this.files || []);
        if (!files.length) return;
        say('جارٍ رفع ' + files.length + ' صورة…');
        Promise.all(files.map(upload)).then(function (urls) {
          state.gallery = state.gallery.concat(urls);
          drawImages();
          say('الصور اتضافت. اضغط حفظ.');
        }).catch(function (e) { console.error(e); say('مش قادر أرفع الصور. جرب تاني.', true); });
        this.value = '';
      });
    }

    if (token()) {
      isEditor().then(function (ok) { if (ok) enterApp(); else { setToken(''); show(gate, true); } });
    } else {
      show(gate, true);
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
