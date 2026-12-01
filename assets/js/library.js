/* ============================================================
   library.js — 字卡库
   ============================================================ */
(function (global) {
  'use strict';

  var Z = global.Z, S = Z.store, U = Z.ui;
  var owner = 'ta', query = '', tag = '', editingId = null, editOwner = 'ta';
  var grid, empty, searchEl, tagsEl, modal, form;

  function init() {
    grid = U.$('#cardGrid');
    empty = U.$('#cardsEmpty');
    searchEl = U.$('#cardSearch');
    tagsEl = U.$('#cardTags');
    modal = U.$('#modalCard');

    U.$$('#view-cards .seg-btn').forEach(function (b) {
      b.addEventListener('click', function () {
        owner = b.dataset.owner;
        tag = '';
        U.$$('#view-cards .seg-btn').forEach(function (x) { x.classList.toggle('is-active', x === b); });
        render();
      });
    });

    searchEl.addEventListener('input', U.debounce(function () {
      query = searchEl.value.trim();
      render();
    }, 140));

    U.$('#btnAddCard').addEventListener('click', function () { openEditor(null, owner); });
    U.$('#emptyAdd').addEventListener('click', function () { openEditor(null, owner); });
    U.$('#emptyPreset').addEventListener('click', function () {
      var n = S.loadPresetPack(owner);
      render();
      U.toast(n ? '载入了 ' + n + ' 张预设卡' : '预设卡包已经在了');
    });
    U.$('#emptyImport').addEventListener('click', openImport);
    U.$('#btnImport').addEventListener('click', openImport);
    U.$('#importText').addEventListener('input', growImport);
    U.$('#btnExport').addEventListener('click', function () {
      U.downloadJSON('字卡-' + owner + '-' + S.dayKey() + '.json', S.exportCards(owner));
      U.toast('导出好了');
    });

    // 编辑器
    U.$$('#modalCard [data-close]').forEach(function (b) { b.addEventListener('click', function () { U.closeModal('modalCard'); }); });
    U.$$('#cardOwnerSeg .seg-btn').forEach(function (b) {
      b.addEventListener('click', function () {
        editOwner = b.dataset.owner;
        U.$$('#cardOwnerSeg .seg-btn').forEach(function (x) { x.classList.toggle('is-active', x === b); });
      });
    });
    U.$('#cardSave').addEventListener('click', saveCard);
    U.$('#cardDelete').addEventListener('click', function () {
      if (!editingId) return;
      S.s.cards = S.s.cards.filter(function (c) { return c.id !== editingId; });
      S.save(); U.closeModal('modalCard'); render(); U.toast('删掉了');
    });

    render();
  }

  function presetRemaining(who) {
    var src = who === 'me' ? Z.DATA.me : Z.DATA.ta;
    var have = {};
    S.s.cards.forEach(function (c) { have[c.owner + '|' + c.text] = 1; });
    var n = 0;
    Object.keys(src).forEach(function (t) {
      src[t].forEach(function (x) { if (!have[who + '|' + x]) n++; });
    });
    return n;
  }

  function tagsOf(list) {
    var map = {};
    list.forEach(function (c) { map[c.tag || '其他'] = (map[c.tag || '其他'] || 0) + 1; });
    return Object.keys(map).sort(function (a, b) { return map[b] - map[a]; });
  }

  function filtered() {
    var q = query.toLowerCase();
    return S.s.cards.filter(function (c) {
      if (c.owner !== owner) return false;
      if (tag && (c.tag || '其他') !== tag) return false;
      if (q && String(c.text).toLowerCase().indexOf(q) === -1) return false;
      return true;
    });
  }

  function render() {
    var list = filtered();
    var all = S.s.cards.filter(function (c) { return c.owner === owner; });

    // 标签栏
    tagsEl.innerHTML = '';
    var allChip = U.el('button', 'chip' + (tag ? '' : ' is-active'), '全部 ' + all.length);
    allChip.addEventListener('click', function () { tag = ''; render(); });
    tagsEl.appendChild(allChip);
    tagsOf(all).forEach(function (t) {
      var b = U.el('button', 'chip' + (tag === t ? ' is-active' : ''), U.esc(t));
      b.addEventListener('click', function () { tag = tag === t ? '' : t; render(); });
      tagsEl.appendChild(b);
    });

    // 卡片
    grid.innerHTML = '';
    list.forEach(function (c, i) {
      grid.appendChild(cardNode(c, i));
    });
    empty.hidden = list.length > 0;
    U.$('#view-cards').classList.toggle('is-empty', list.length === 0);
    var presetBtn = U.$('#emptyPreset');
    if (presetBtn) presetBtn.hidden = presetRemaining(owner) === 0;

    U.$('#cardCountHint').textContent = '· TA ' + S.s.cards.filter(function (c) { return c.owner === 'ta'; }).length +
      ' / 我 ' + S.s.cards.filter(function (c) { return c.owner === 'me'; }).length;

    // datalist
    var dl = U.$('#tagList');
    dl.innerHTML = tagsOf(S.s.cards).map(function (t) { return '<option value="' + U.esc(t) + '">'; }).join('');
  }

  function cardNode(c, i) {
    var node = U.el('article', 'lib-card');
    node.style.setProperty('--i', i % 12);
    var faved = S.isFav('card:' + c.text);
    node.innerHTML =
      '<div class="lib-actions">' +
      '<button class="mini-btn" data-edit title="编辑">✎</button>' +
      '<button class="mini-btn' + (faved ? ' is-on' : '') + '" data-fav title="收藏">★</button>' +
      '</div>' +
      '<p class="lib-text">' + U.esc(c.text) + '</p>' +
      '<div class="lib-meta"><span class="tag">' + U.esc(c.tag || '其他') + '</span>' +
      (Number(c.weight) > 1 ? '<span class="dot">·</span><span>权重 ' + Number(c.weight) + '</span>' : '') +
      (c.preset ? '<span class="dot">·</span><span>预设</span>' : '') +
      '</div>';

    node.querySelector('[data-edit]').addEventListener('click', function () { openEditor(c.id); });
    node.querySelector('[data-fav]').addEventListener('click', function (e) {
      var on = S.toggleFav({ key: 'card:' + c.text, text: c.text, tag: c.tag, kind: 'card' });
      e.currentTarget.classList.toggle('is-on', on);
      U.toast(on ? '收进收藏夹了' : '取消收藏');
    });
    return node;
  }

  /* ---------- 编辑器 ---------- */
  function openEditor(id, presetOwner) {
    editingId = id || null;
    var c = id ? S.cardById(id) : null;
    editOwner = c ? c.owner : (presetOwner || 'ta');
    U.$('#cardTitle').textContent = id ? '改这张字卡' : '写一张字卡';
    U.$('#cardText').value = c ? c.text : '';
    U.$('#cardTag').value = c ? (c.tag || '') : '';
    U.$('#cardWeight').value = c ? (c.weight || 1) : 1;
    U.$$('#cardOwnerSeg .seg-btn').forEach(function (b) {
      b.classList.toggle('is-active', b.dataset.owner === editOwner);
    });
    U.$('#cardDelete').hidden = !id;
    U.openModal('modalCard');
    setTimeout(function () { U.$('#cardText').focus(); }, 220);
  }

  function saveCard() {
    var text = U.$('#cardText').value.trim();
    if (!text) { U.toast('还没写字呢'); return; }
    var tagv = (U.$('#cardTag').value.trim() || '其他').slice(0, 12);
    var weight = Math.min(9, Math.max(1, Number(U.$('#cardWeight').value) || 1));
    if (editingId) {
      var c = S.cardById(editingId);
      if (c) { c.text = text; c.tag = tagv; c.weight = weight; c.owner = editOwner; }
    } else {
      S.s.cards.push({ id: S.uid('c'), owner: editOwner, tag: tagv, text: text, weight: weight });
    }
    S.save();
    U.closeModal('modalCard');
    owner = editOwner;
    U.$$('#view-cards .seg-btn').forEach(function (b) { b.classList.toggle('is-active', b.dataset.owner === owner); });
    render();
    U.toast(editingId ? '改好了' : '收进卡盒了');
    editingId = null;
  }

  /* ---------- 导入 ---------- */
  var importOwner = 'ta';
  function growImport() {
    var el = U.$('#importText');
    el.style.height = 'auto';
    el.style.height = Math.min(240, el.scrollHeight) + 'px';
  }

  function openImport() {
    U.$('#importText').value = '';
    growImport();
    importOwner = owner;
    U.$$('#importOwnerSeg .seg-btn').forEach(function (b) { b.classList.toggle('is-active', b.dataset.owner === importOwner); });
    U.openModal('modalImport');
  }

  function parsePaste(raw) {
    var txt = raw.trim();
    if (!txt) return { list: [], bad: 0 };
    if (txt[0] === '{' || txt[0] === '[') {
      try {
        var obj = JSON.parse(txt);
        var arr = Array.isArray(obj) ? obj : (obj.cards || []);
        return { list: arr.map(function (c) {
          return { text: String(c.text || c.content || ''), tag: c.tag || c.category || '其他', weight: c.weight || 1, owner: c.owner };
        }), bad: 0 };
      } catch (e) { /* 当成文本行处理 */ }
    }
    var list = [], bad = 0;
    txt.split(/\r?\n/).forEach(function (line) {
      line = line.trim();
      if (!line) return;
      line = line.replace(/^[-*•]\s*/, '');
      var parts = line.split(/\s*[|｜\t]\s*/);
      if (parts.length >= 2) {
        var t = parts.shift().trim();
        list.push({ tag: t || '其他', text: parts.join(' | ').trim() });
      } else {
        list.push({ tag: '其他', text: line });
      }
    });
    return { list: list, bad: bad };
  }

  function doImport() {
    var parsed = parsePaste(U.$('#importText').value);
    if (!parsed.list.length) { U.toast('没读到内容'); return; }
    var existing = {};
    S.s.cards.forEach(function (c) { existing[c.owner + '|' + c.text] = 1; });
    var fresh = parsed.list.filter(function (c) {
      return c.text && !existing[(c.owner || importOwner) + '|' + c.text];
    });
    var added = S.addCards(fresh, importOwner);
    U.closeModal('modalImport');
    owner = importOwner;
    U.$$('#view-cards .seg-btn').forEach(function (b) { b.classList.toggle('is-active', b.dataset.owner === owner); });
    render();
    U.toast('导入了 ' + added + ' 张' + (parsed.list.length - fresh.length ? '，跳过 ' + (parsed.list.length - fresh.length) + ' 张重复' : ''));
  }

  function bindImport() {
    U.$$('#importOwnerSeg .seg-btn').forEach(function (b) {
      b.addEventListener('click', function () {
        importOwner = b.dataset.owner;
        U.$$('#importOwnerSeg .seg-btn').forEach(function (x) { x.classList.toggle('is-active', x === b); });
      });
    });
    U.$('#importSave').addEventListener('click', doImport);
    var ip = U.$('#importPreset');
    if (ip) {
      ip.addEventListener('click', function () {
        var n = S.loadPresetPack(importOwner);
        U.toast(n ? '载入了 ' + n + ' 张预设卡' : '预设卡包已经在了');
        if (n) render();
      });
    }
  }

  S.subscribe && S.subscribe(function () { /* 外部改动由调用方 render */ });

  Z.library = { init: init, render: render, bindImport: bindImport, openEditor: openEditor };
})(window);
