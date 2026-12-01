/* ============================================================
   library.js — 字卡库（字卡 / 状态 / 分组）
   ============================================================ */
(function (global) {
  'use strict';

  var Z = global.Z, S = Z.store, U = Z.ui;
  var tab = 'cards', query = '', tag = '', editingId = null;
  var grid, empty, searchEl, tagsEl, modal, modalGroups;

  function init() {
    grid = U.$('#cardGrid');
    empty = U.$('#cardsEmpty');
    searchEl = U.$('#cardSearch');
    tagsEl = U.$('#cardTags');
    modal = U.$('#modalCard');
    modalGroups = U.$('#modalGroups');

    U.$$('#libSeg .seg-btn').forEach(function (b) {
      b.addEventListener('click', function () {
        tab = b.dataset.lib;
        U.$$('#libSeg .seg-btn').forEach(function (x) { x.classList.toggle('is-active', x === b); });
        applyTab();
      });
    });

    searchEl.addEventListener('input', U.debounce(function () {
      query = searchEl.value.trim();
      render();
    }, 140));

    U.$('#btnAddCard').addEventListener('click', function () { openEditor(null); });
    U.$('#btnImport').addEventListener('click', openImport);
    U.$('#btnExport').addEventListener('click', function () {
      U.downloadJSON('字卡-' + S.dayKey() + '.json', S.exportCards('ta'));
      U.toast('导出好了');
    });
    U.$('#emptyAdd').addEventListener('click', function () { openEditor(null); });
    U.$('#emptyPreset').addEventListener('click', function () {
      var n = S.loadPresetPack('ta');
      syncGroupsFromCards();
      render();
      U.toast(n ? '载入了 ' + n + ' 张预设卡' : '预设卡包已经在了');
    });
    U.$('#emptyImport').addEventListener('click', openImport);

    U.$('#btnGroups').addEventListener('click', function () { renderGroupList(); U.openModal('modalGroups'); });
    U.$$('#modalGroups [data-close]').forEach(function (b) {
      b.addEventListener('click', function () { U.closeModal('modalGroups'); });
    });
    U.$('#groupAdd').addEventListener('click', addGroupFromInput);
    U.$('#groupNew').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); addGroupFromInput(); }
    });

    // 状态面板
    U.$('#statusSave').addEventListener('click', function () {
      var list = U.$('#statusText').value.split(/\r?\n/).map(function (x) { return x.trim(); }).filter(Boolean);
      S.s.config.statuses = list.length ? list : ['在线'];
      S.save();
      U.toast('状态文案存好了');
    });
    U.$('#statusFillDefault').addEventListener('click', function () {
      U.$('#statusText').value = ['在线', '在写东西', '想你了', '刚睡醒', '在忙', '有点困'].join('\n');
    });

    // 编辑器
    U.$$('#modalCard [data-close]').forEach(function (b) { b.addEventListener('click', function () { U.closeModal('modalCard'); }); });
    U.$('#cardSave').addEventListener('click', saveCard);
    U.$('#cardDelete').addEventListener('click', function () {
      if (!editingId) return;
      S.s.cards = S.s.cards.filter(function (c) { return c.id !== editingId; });
      S.save(); U.closeModal('modalCard'); render(); U.toast('删掉了');
    });

    applyTab();
  }

  function syncGroupsFromCards() {
    var seen = {};
    S.s.groups.forEach(function (g) { seen[g] = 1; });
    S.s.cards.forEach(function (c) {
      var t = c.tag || '其他';
      if (!seen[t]) { S.s.groups.push(t); seen[t] = 1; }
    });
    S.save();
  }

  function applyTab() {
    var isCards = tab === 'cards';
    U.$('#statusPanel').hidden = isCards;
    U.$('#libToolbar').classList.toggle('is-status', !isCards);
    U.$('#libSearch').hidden = !isCards;
    U.$('#cardTags').hidden = !isCards;
    U.$('#btnGroups').hidden = !isCards;
    U.$('#btnAddCard').hidden = !isCards;
    U.$('#btnImport').hidden = !isCards;
    U.$('#btnExport').hidden = !isCards;
    grid.hidden = !isCards;
    empty.hidden = true;
    if (isCards) render();
    else loadStatus();
  }

  function loadStatus() {
    U.$('#statusText').value = (S.s.config.statuses || []).join('\n');
  }

  function tagsOf() {
    var list = S.s.groups.slice();
    var seen = {};
    S.s.cards.forEach(function (c) {
      var t = c.tag || '其他';
      if (list.indexOf(t) === -1 && !seen[t]) { seen[t] = 1; list.push(t); }
    });
    return list;
  }

  function filtered() {
    var q = query.toLowerCase();
    return S.s.cards.filter(function (c) {
      if (c.owner !== 'ta') return false;
      if (tag && (c.tag || '其他') !== tag) return false;
      if (q && String(c.text).toLowerCase().indexOf(q) === -1) return false;
      return true;
    });
  }

  function render() {
    if (tab !== 'cards') return;
    var list = filtered();
    var all = S.s.cards.filter(function (c) { return c.owner === 'ta'; });

    tagsEl.innerHTML = '';
    var allChip = U.el('button', 'chip' + (tag ? '' : ' is-active'), '全部 ' + all.length);
    allChip.addEventListener('click', function () { tag = ''; render(); });
    tagsEl.appendChild(allChip);
    tagsOf().forEach(function (t) {
      var count = all.filter(function (c) { return (c.tag || '其他') === t; }).length;
      var b = U.el('button', 'chip' + (tag === t ? ' is-active' : ''), U.esc(t) + (count ? ' ' + count : ''));
      b.addEventListener('click', function () { tag = tag === t ? '' : t; render(); });
      tagsEl.appendChild(b);
    });

    grid.innerHTML = '';
    list.forEach(function (c, i) { grid.appendChild(cardNode(c, i)); });
    empty.hidden = list.length > 0;
    U.$('#view-cards').classList.toggle('is-empty', list.length === 0);

    var presetLeft = countPresetLeft();
    var pb = U.$('#emptyPreset');
    if (pb) pb.hidden = presetLeft === 0;
    U.$('#cardCountHint').textContent = '· ' + all.length + ' 张 / ' + tagsOf().length + ' 组';
  }

  function countPresetLeft() {
    var src = Z.DATA.ta;
    var have = {};
    S.s.cards.forEach(function (c) { have[c.text] = 1; });
    var n = 0;
    Object.keys(src).forEach(function (t) { src[t].forEach(function (x) { if (!have[x]) n++; }); });
    return n;
  }

  function cardNode(c, i) {
    var node = U.el('article', 'lib-card');
    node.style.setProperty('--i', i % 12);
    node.innerHTML =
      '<div class="lib-actions">' +
      '<button class="mini-btn" data-edit title="编辑">✎</button>' +
      '</div>' +
      '<p class="lib-text">' + U.esc(c.text) + '</p>' +
      '<div class="lib-meta"><span class="tag">' + U.esc(c.tag || '其他') + '</span>' +
      (Number(c.weight) > 1 ? '<span class="dot">·</span><span>权重 ' + Number(c.weight) + '</span>' : '') +
      '</div>';
    node.querySelector('[data-edit]').addEventListener('click', function () { openEditor(c.id); });
    return node;
  }

  /* ---------- 编辑器 ---------- */
  function openEditor(id) {
    editingId = id || null;
    var c = id ? S.cardById(id) : null;
    U.$('#cardTitle').textContent = id ? '改这张字卡' : '写一张字卡';
    U.$('#cardText').value = c ? c.text : '';
    U.$('#cardTag').value = c ? (c.tag || '') : (tag || '');
    U.$('#cardWeight').value = c ? (c.weight || 1) : 1;
    U.$('#cardDelete').hidden = !id;
    renderGroupChips(c ? (c.tag || '其他') : (tag || ''));
    U.openModal('modalCard');
    setTimeout(function () { U.$('#cardText').focus(); }, 220);
  }

  function renderGroupChips(current) {
    var box = U.$('#cardGroupChips');
    box.innerHTML = '';
    var groups = tagsOf();
    if (groups.indexOf('其他') === -1) groups.push('其他');
    groups.forEach(function (g) {
      var b = U.el('button', 'chip' + (g === current ? ' is-active' : ''), U.esc(g));
      b.type = 'button';
      b.addEventListener('click', function () {
        U.$('#cardTag').value = g;
        U.$$('#cardGroupChips .chip').forEach(function (x) { x.classList.toggle('is-active', x === b); });
      });
      box.appendChild(b);
    });
  }

  function saveCard() {
    var text = U.$('#cardText').value.trim();
    if (!text) { U.toast('还没写字呢'); return; }
    var tagv = (U.$('#cardTag').value.trim() || '其他').slice(0, 12);
    var weight = Math.min(9, Math.max(1, Number(U.$('#cardWeight').value) || 1));
    if (S.s.groups.indexOf(tagv) === -1) S.s.groups.push(tagv);
    if (editingId) {
      var c = S.cardById(editingId);
      if (c) { c.text = text; c.tag = tagv; c.weight = weight; c.owner = 'ta'; }
    } else {
      S.s.cards.push({ id: S.uid('c'), owner: 'ta', tag: tagv, text: text, weight: weight });
    }
    S.save();
    U.closeModal('modalCard');
    renderGroupChips(tagv);
    render();
    U.toast(editingId ? '改好了' : '收进卡盒了');
    editingId = null;
  }

  /* ---------- 分组 ---------- */
  function renderGroupList() {
    var box = U.$('#groupList');
    box.innerHTML = '';
    var groups = tagsOf();
    if (!groups.length) {
      box.innerHTML = '<p class="panel-note">还没有分组，下面加一个。</p>';
      return;
    }
    groups.forEach(function (g) {
      var count = S.s.cards.filter(function (c) { return (c.tag || '其他') === g; }).length;
      var row = U.el('div', 'group-row');
      row.innerHTML = '<input maxlength="12" value="' + U.esc(g) + '" /><span class="gcount">' + count + ' 张</span>' +
        '<button class="mini-btn" data-del type="button">删掉</button>';
      var input = row.querySelector('input');
      input.addEventListener('change', function () {
        renameGroup(g, input.value.trim());
      });
      row.querySelector('[data-del]').addEventListener('click', function () {
        if (!confirm('删掉分组「' + g + '」？卡会退到「其他」。')) return;
        deleteGroup(g);
      });
      box.appendChild(row);
    });
  }

  function addGroupFromInput() {
    var name = U.$('#groupNew').value.trim().slice(0, 12);
    if (!name) { U.toast('写个名字'); return; }
    if (S.s.groups.indexOf(name) !== -1) { U.toast('这个分组已经有了'); return; }
    S.s.groups.push(name);
    S.save();
    U.$('#groupNew').value = '';
    renderGroupList();
    render();
    U.toast('加好了');
  }

  function renameGroup(from, to) {
    if (!to) { U.toast('名字不能空'); renderGroupList(); return; }
    if (to === from) return;
    var i = S.s.groups.indexOf(from);
    if (i > -1) S.s.groups[i] = to;
    else S.s.groups.push(to);
    S.s.cards.forEach(function (c) { if ((c.tag || '其他') === from) c.tag = to; });
    if (tag === from) tag = to;
    S.save();
    renderGroupList();
    render();
    U.toast('改好了');
  }

  function deleteGroup(name) {
    S.s.groups = S.s.groups.filter(function (g) { return g !== name; });
    S.s.cards.forEach(function (c) { if ((c.tag || '其他') === name) c.tag = '其他'; });
    if (tag === name) tag = '';
    S.save();
    renderGroupList();
    render();
    U.toast('删掉了');
  }

  /* ---------- 导入 ---------- */
  function growImport() {
    var el = U.$('#importText');
    el.style.height = 'auto';
    el.style.height = Math.min(240, el.scrollHeight) + 'px';
  }

  function openImport() {
    U.$('#importText').value = '';
    growImport();
    U.openModal('modalImport');
  }

  function parsePaste(raw) {
    var txt = raw.trim();
    if (!txt) return { list: [] };
    if (txt[0] === '{' || txt[0] === '[') {
      try { return { list: parseJSON(JSON.parse(txt)) }; } catch (e) { /* 当文本行 */ }
    }
    var list = [];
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
    return { list: list };
  }

  function parseJSON(obj) {
    var out = [];
    var seen = {};
    var push = function (text, tag) {
      if (!text) return;
      var t = String(text).trim();
      if (!t || seen[t]) return;
      seen[t] = 1;
      out.push({ text: t, tag: tag || '其他' });
    };

    // Milk 导出格式：customReplyGroups + customReplies
    if (obj && Array.isArray(obj.customReplyGroups)) {
      obj.customReplyGroups.forEach(function (g) {
        if (!g || g.disabled) return;
        var name = String(g.name || '其他').slice(0, 12);
        (g.items || []).forEach(function (t) { push(t, name); });
      });
      (obj.customReplies || []).forEach(function (t) { push(t, '其他'); });
      return out;
    }

    // 通用格式：groups:[{name, cards:[...]}] / cards:[...]

    var arr = Array.isArray(obj) ? obj : (obj.cards || obj.list || []);
    if (obj && obj.groups && Array.isArray(obj.groups)) {
      obj.groups.forEach(function (g) {
        var name = g.name || g.title || g.group || '其他';
        var cs = g.cards || g.list || [];
        cs.forEach(function (c) { push(typeof c === 'string' ? c : (c.text || c.content), name); });
      });
    }
    arr.forEach(function (c) {
      if (typeof c === 'string') push(c);
      else push(c.text || c.content || c.card, c.group || c.tag || c.category);
    });
    return out;
  }

  function doImport() {
    importFromText(U.$('#importText').value);
  }

  function importFromText(text) {
    var parsed = parsePaste(text);
    if (!parsed.list.length) { U.toast('没读到内容'); return; }
    var existing = {};
    S.s.cards.forEach(function (c) { existing[c.owner + '|' + c.text] = 1; });
    var fresh = parsed.list.filter(function (c) { return c.text && !existing['ta|' + c.text]; });
    var added = S.addCards(fresh.map(function (c) { return { text: c.text, tag: c.tag, owner: 'ta' }; }), 'ta');
    syncGroupsFromCards();
    U.closeModal('modalImport');
    render();
    U.toast('导入了 ' + added + ' 张' + (parsed.list.length - fresh.length ? '，跳过 ' + (parsed.list.length - fresh.length) + ' 张重复' : ''));
  }

  function bindImport() {
    U.$('#importSave').addEventListener('click', doImport);
    var fileBtn = U.$('#importFile');
    if (fileBtn) {
      fileBtn.addEventListener('click', function () {
        var inp = document.getElementById('importFilePick');
        if (!inp) {
          inp = document.createElement('input');
          inp.type = 'file';
          inp.accept = '.json,application/json,text/plain';
          inp.id = 'importFilePick';
          inp.hidden = true;
          document.body.appendChild(inp);
          inp.addEventListener('change', async function () {
            var f = inp.files && inp.files[0];
            inp.value = '';
            if (!f) return;
            try {
              var txt = await U.readText(f);
              U.closeModal('modalImport');
              importFromText(txt);
            } catch (e) {
              U.toast('读不了这个文件');
            }
          });
        }
        inp.click();
      });
    }
    U.$('#importText').addEventListener('input', growImport);
    var ip = U.$('#importPreset');
    if (ip) {
      ip.addEventListener('click', function () {
        var n = S.loadPresetPack('ta');
        syncGroupsFromCards();
        U.toast(n ? '载入了 ' + n + ' 张预设卡' : '预设卡包已经在了');
        if (n) render();
      });
    }
  }

  Z.library = {
    init: init,
    render: render,
    bindImport: bindImport,
    openEditor: openEditor,
    openStatus: function () {
      tab = 'status';
      U.$$('#libSeg .seg-btn').forEach(function (x) { x.classList.toggle('is-active', x.dataset.lib === 'status'); });
      applyTab();
    },
    refresh: function () { syncGroupsFromCards(); render(); }
  };
})(window);
