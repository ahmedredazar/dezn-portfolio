/* ==========================================================================
   DEZN portfolio — the projects, from the database when it answers.

   Every page keeps the projects it was written with. This module asks the
   database for the published ones and, only when it gets a non-empty answer,
   hands them back in the same shape the pages already use. If the database is
   unreachable, or the table is not there yet, or it holds nothing, it returns
   null and the page stays exactly as it was: the site is never emptier than
   the files it shipped with.
   ========================================================================== */
(function () {
  'use strict';

  function cfg() { return window.DEZN_CONFIG || {}; }
  function base() { return (cfg().supabaseUrl || '').replace(/\/$/, ''); }

  function get(path) {
    return fetch(base() + '/rest/v1/' + path, {
      headers: {
        apikey: cfg().supabaseAnonKey,
        Authorization: 'Bearer ' + cfg().supabaseAnonKey
      }
    }).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      return r.json();
    });
  }

  /* one row, in the shape project.html and script.js already understand */
  function mapRow(r) {
    var gallery = Array.isArray(r.gallery) ? r.gallery.filter(Boolean) : [];
    var imgs = [];
    if (r.cover) imgs.push(r.cover);
    gallery.forEach(function (g) { if (g !== r.cover) imgs.push(g); });
    return {
      id: r.slug,
      slug: r.slug,
      title: r.title || '',
      titleEn: r.title_en || '',
      category: r.category || 'residential',
      catLabel: r.cat_label || '',
      catLabelEn: r.cat_label_en || '',
      meta: r.meta || '',
      metaEn: r.meta_en || '',
      specs: Array.isArray(r.specs) ? r.specs : [],
      specsEn: Array.isArray(r.specs_en) ? r.specs_en : [],
      body: r.body || '',
      bodyEn: r.body_en || '',
      cover: r.cover || '',
      thumb: r.thumb || r.cover || '',
      gallery: gallery,
      imgs: imgs,
      published: !!r.published
    };
  }

  function published() {
    return get(cfg().table + '?select=*&published=eq.true&order=sort.asc,created_at.asc')
      .then(function (rows) {
        if (!rows || !rows.length) return null;
        return rows.map(mapRow);
      })
      .catch(function () { return null; });
  }

  /* English titles for the cards: the pages read them through the site's own
     dictionary, so the language switch keeps working for projects that were
     never in the files */
  function registerEnglish(list) {
    var I = window.DEZN_I18N;
    if (!I || !I.STRINGS || !I.STRINGS.en) return;
    list.forEach(function (p) {
      if (p.titleEn) I.STRINGS.en['p.' + p.id] = p.titleEn;
    });
  }

  window.DEZNP = { published: published, mapRow: mapRow, registerEnglish: registerEnglish };
})();
