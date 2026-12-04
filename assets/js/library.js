/* ============================================================
   library.js — 字卡库（字卡 / 表情 / 颜文字 / 表情包 / 状态）
   ============================================================ */
(function (global) {
  'use strict';

  var Z = global.Z, S = Z.store, U = Z.ui;
  var tab = 'cards', query = '', tag = '', editingId = null;
  var selectMode = false, selected = {};
  var grid, empty, searchEl, tagsEl, modal, modalGroups;

  var SYS = { '表情': 1, '颜文字': 1, '表情包': 1 };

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
        setSelectMode(false);
        applyTab();
      });
    });

    searchEl.addEventListener('input', U.debounce(function () {
      query = searchEl.value.trim();
      render();
    }, 140));

    U.$('#btnAddCard').addEventListener('click', function () { openEditor(null); });
    U.$('#btnImport').addEventListener('click', pickImportFile);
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
    U.$('#emptyImport').addEventListener('click', pickImportFile);

    U.$('#btnGroups').addEventListener('click', function () { renderGroupList(); U.openModal('modalGroups'); });
    U.$('#btnSelect').addEventListener('click', function () { setSelectMode(!selectMode); });
    U.$('#selectCancel').addEventListener('click', function () { setSelectMode(false); });
    U.$('#selectAll').addEventListener('click', selectAll);
    U.$('#selectDelete').addEventListener('click', deleteSelected);
    U.$$('#modalGroups [data-close]').forEach(function (b) {
      b.addEventListener('click', function () { U.closeModal('modalGroups'); });
    });
    U.$('#groupAdd').addEventListener('click', addGroupFromInput);
    U.$('#groupNew').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); addGroupFromInput(); }
    });

    U.$('#statusSave').addEventListener('click', function () {
      var list = U.$('#statusText').value.split(/\r?\n/).map(function (x) { return x.trim(); }).filter(Boolean);
      S.s.config.statuses = list.length ? list : ['在线'];
      S.save();
      U.toast('状态文案存好了');
    });
    U.$('#statusFillDefault').addEventListener('click', function () {
      U.$('#statusText').value = ['在线', '在写东西', '想你了', '刚睡醒', '在忙', '有点困'].join('\n');
    });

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
      if (!seen[t] && !SYS[t]) { S.s.groups.push(t); seen[t] = 1; }
    });
    S.save();
  }

  function isSpecial() {
    return tab === 'emoji' || tab === 'kaomoji' || tab === 'sticker';
  }

  function modeTag() {
    return tab === 'emoji' ? '表情' : tab === 'kaomoji' ? '颜文字' : tab === 'sticker' ? '表情包' : '';
  }

  function applyTab() {
    var isCards = tab === 'cards';
    var isStatus = tab === 'status';
    U.$('#statusPanel').hidden = !isStatus;
    U.$('#libToolbar').classList.toggle('is-status', isStatus);
    U.$('#libSearch').hidden = isStatus;
    U.$('#cardTags').hidden = !isCards;
    U.$('#btnGroups').hidden = !isCards;
    U.$('#btnAddCard').hidden = isStatus;
    var canImport = isCards || tab === 'emoji' || tab === 'kaomoji';
    U.$('#btnImport').hidden = !canImport;
    U.$('#emptyImport').hidden = !canImport;
    U.$('#btnExport').hidden = !isCards;
    grid.hidden = isStatus;
    empty.hidden = true;
    if (isStatus) loadStatus();
    else render();
  }

  function loadStatus() {
    U.$('#statusText').value = (S.s.config.statuses || []).join('\n');
  }

  function kindOf(c) {
    return c.kind || 'text';
  }

  function allItems() {
    var items = [];
    S.s.cards.forEach(function (c) { if (c.owner === 'ta') items.push(c); });
    (S.s.stickers || []).forEach(function (st) {
      items.push({
        id: 'st:' + st.id, kind: 'sticker', text: st.src,
        tag: '表情包', stickerId: st.id, weight: 1
      });
    });
    return items;
  }

  function tagsOf() {
    var list = [];
    S.s.groups.forEach(function (g) { if (list.indexOf(g) === -1 && !SYS[g]) list.push(g); });
    S.s.cards.forEach(function (c) {
      var t = c.tag || '其他';
      if (list.indexOf(t) === -1 && !SYS[t]) list.push(t);
    });
    return list;
  }

  function filtered() {
    var q = query.toLowerCase();
    return allItems().filter(function (c) {
      var k = kindOf(c);
      if (tab === 'emoji' && k !== 'emoji') return false;
      if (tab === 'kaomoji' && k !== 'kaomoji') return false;
      if (tab === 'sticker' && k !== 'sticker') return false;
      if (tab === 'cards' && k !== 'text') return false;
      if (tag && (c.tag || '其他') !== tag) return false;
      if (q) {
        if (k === 'sticker') return false;
        if (String(c.text).toLowerCase().indexOf(q) === -1) return false;
      }
      return true;
    });
  }

  function render() {
    if (tab === 'status') return;
    var list = filtered();
    var all = allItems();

    tagsEl.innerHTML = '';
    if (tab === 'cards') {
      var allChip = U.el('button', 'chip' + (tag ? '' : ' is-active'), '全部 ' + all.length);
      allChip.addEventListener('click', function () { tag = ''; render(); });
      tagsEl.appendChild(allChip);
      tagsOf().forEach(function (t) {
        var count = all.filter(function (c) { return (c.tag || '其他') === t; }).length;
        var b = U.el('button', 'chip' + (tag === t ? ' is-active' : ''), U.esc(t) + (count ? ' ' + count : ''));
        b.addEventListener('click', function () { tag = tag === t ? '' : t; render(); });
        tagsEl.appendChild(b);
      });
    }

    grid.innerHTML = '';
    list.forEach(function (c, i) { grid.appendChild(cardNode(c, i)); });
    empty.hidden = list.length > 0;
    U.$('#view-cards').classList.toggle('is-empty', list.length === 0);
    grid.classList.toggle('is-selecting', selectMode);
    U.$('#selectBar').hidden = !selectMode;
    updateSelectBar();

    var pb = U.$('#emptyPreset');
    if (pb) pb.hidden = tab !== 'cards' || countPresetLeft() === 0;
    var addBtn = U.$('#emptyAdd');
    if (addBtn) addBtn.textContent = tab === 'sticker' ? '＋ 添加表情包' : tab === 'emoji' ? '＋ 表情' : tab === 'kaomoji' ? '＋ 颜文字' : '＋ 写一条';
    var emptyText = empty.querySelector('p');
    if (emptyText) {
      emptyText.textContent = tab === 'sticker' ? '还没有表情包，传几张图吧。'
        : tab === 'emoji' ? '还没有表情，加几个 emoji 吧。'
        : tab === 'kaomoji' ? '还没有颜文字，加两条吧。'
        : '这里还没有字卡。TA 说的话，全部来自这里。';
    }

    var addBtn2 = U.$('#btnAddCard');
    if (addBtn2) {
      addBtn2.textContent = tab === 'sticker' ? '＋ 表情包' : tab === 'emoji' ? '＋ 表情' : tab === 'kaomoji' ? '＋ 颜文字' : '＋ 新字卡';
    }

    var textCount = S.s.cards.filter(function (c) { return c.owner === 'ta' && kindOf(c) === 'text'; }).length;
    U.$('#cardCountHint').textContent = '· ' + textCount + ' 张文字卡 / ' + (S.s.stickers || []).length + ' 张表情包';
  }

  function countPresetLeft() {
    var src = Z.DATA.ta;
    var have = {};
    S.s.cards.forEach(function (c) { have[c.text] = 1; });
    var n = 0;
    Object.keys(src).forEach(function (t) { src[t].forEach(function (x) { if (!have[x]) n++; }); });
    return n;
  }

  function setSelectMode(on) {
    selectMode = !!on;
    selected = {};
    U.$('#btnSelect').classList.toggle('is-on', selectMode);
    U.$('#btnSelect').textContent = selectMode ? '退出多选' : '多选';
    U.$('#selectBar').hidden = !selectMode;
    grid.classList.toggle('is-selecting', selectMode);
    updateSelectBar();
    render();
  }

  function updateSelectBar() {
    var n = Object.keys(selected).length;
    if (U.$('#selectCount')) U.$('#selectCount').textContent = '已选 ' + n + ' 张';
    if (U.$('#selectDelete')) U.$('#selectDelete').disabled = n === 0;
  }

  function toggleSelected(id) {
    if (selected[id]) delete selected[id];
    else selected[id] = true;
    updateSelectBar();
    render();
  }

  function selectAll() {
    selected = {};
    filtered().forEach(function (c) { selected[c.id] = true; });
    updateSelectBar();
    render();
  }

  function deleteSelected() {
    var ids = Object.keys(selected);
    if (!ids.length) return;
    if (!confirm('删除选中的 ' + ids.length + ' 张？删了就找不回来了。')) return;
    ids.forEach(function (id) {
      if (id.indexOf('st:') === 0) {
        S.removeSticker(id.slice(3));
      } else {
        S.s.cards = S.s.cards.filter(function (c) { return c.id !== id; });
      }
    });
    S.save();
    setSelectMode(false);
    if (Z.chat && Z.chat.refreshStickers) Z.chat.refreshStickers();
    U.toast('删掉了 ' + ids.length + ' 张');
  }

  function cardNode(c, i) {
    var node = U.el('article', 'lib-card kind-' + kindOf(c));
    node.dataset.id = c.id;
    if (selected[c.id]) node.classList.add('is-selected');
    node.addEventListener('click', function (e) {
      if (!selectMode) return;
      if (e.target.closest('[data-del]')) return;
      toggleSelected(c.id);
    });
    node.style.setProperty('--i', i % 12);

    if (kindOf(c) === 'sticker') {
      node.innerHTML = '<div class="lib-actions"><button class="mini-btn" data-del title="删掉">✕</button></div>' +
        '<img class="lib-thumb" src="' + U.esc((Z.img && Z.img.url) ? Z.img.url(c.text) : c.text) + '" alt="表情包" loading="lazy" />' +
        '<div class="lib-meta"><span class="tag">表情包</span></div>';
      node.querySelector('[data-del]').addEventListener('click', function () {
        if (!confirm('删掉这张表情包？')) return;
        S.removeSticker(c.stickerId);
        render();
        if (Z.chat) Z.chat.refreshStickers && Z.chat.refreshStickers();
        U.toast('删掉了');
      });
      return node;
    }

    var emoji = kindOf(c) === 'emoji';
    node.innerHTML =
      '<div class="lib-actions"><button class="mini-btn" data-edit title="编辑">✎</button></div>' +
      '<p class="lib-text' + (emoji ? ' lib-emoji' : '') + '">' + U.esc(c.text) + '</p>' +
      '<div class="lib-meta"><span class="tag">' + U.esc(c.tag || '其他') + '</span>' +
      (Number(c.weight) > 1 && !emoji ? '<span class="dot">·</span><span>权重 ' + Number(c.weight) + '</span>' : '') +
      '</div>';
    node.querySelector('[data-edit]').addEventListener('click', function () { openEditor(c.id); });
    return node;
  }

  /* ---------- 编辑器 ---------- */
  function openEditor(id) {
    editingId = id || null;
    var c = id ? S.cardById(id) : null;
    var targetTag = c ? (c.tag || '') : (isSpecial() ? modeTag() : (tag || ''));

    if (!c && targetTag === '表情包') { pickSticker(); return; }

    U.$('#cardTitle').textContent = id ? '改一张字卡' : (targetTag === '表情' ? '加一个表情' : targetTag === '颜文字' ? '加一个颜文字' : '写一张字卡');
    U.$('#cardText').value = c ? c.text : '';
    U.$('#cardTag').value = c ? (c.tag || '') : targetTag;
    U.$('#cardWeight').value = c ? (c.weight || 1) : 1;
    U.$('#cardDelete').hidden = !id;
    U.$('#cardText').placeholder = targetTag === '表情' ? '贴一个表情，比如 🌙' : targetTag === '颜文字' ? '贴一个颜文字，比如 (´・ω・`)' : 'TA 会说的话…';
    renderGroupChips(c ? (c.tag || '其他') : targetTag);
    U.openModal('modalCard');
    setTimeout(function () { U.$('#cardText').focus(); }, 220);
  }

  function renderGroupChips(current) {
    var box = U.$('#cardGroupChips');
    box.innerHTML = '';
    var groups = tagsOf();
    if (current && groups.indexOf(current) === -1) groups.unshift(current);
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
    var raw = U.$('#cardText').value;
    var tagv = (U.$('#cardTag').value.trim() || '其他').slice(0, 12);
    var weight = Math.min(9, Math.max(1, Number(U.$('#cardWeight').value) || 1));
    var kind = tagv === '表情' ? 'emoji' : tagv === '颜文字' ? 'kaomoji' : 'text';
    if (!SYS[tagv] && S.s.groups.indexOf(tagv) === -1) S.s.groups.push(tagv);

    if (editingId) {
      var text = raw.trim();
      if (!text) { U.toast('还没写字呢'); return; }
      var c = S.cardById(editingId);
      if (c) { c.text = text; c.tag = tagv; c.weight = weight; c.kind = kind; c.owner = 'ta'; }
      S.save();
      U.closeModal('modalCard');
      renderGroupChips(tagv);
      render();
      U.toast('改好了');
      editingId = null;
      return;
    }

    var lines = raw.split(/\r?\n/).map(function (x) { return x.trim(); }).filter(Boolean);
    if (!lines.length) { U.toast('还没写字呢'); return; }
    var existing = {};
    S.s.cards.forEach(function (x) { existing[x.text] = 1; });
    var added = 0;
    lines.forEach(function (line) {
      if (existing[line]) return;
      existing[line] = 1;
      S.s.cards.push({ id: S.uid('c'), owner: 'ta', tag: tagv, text: line, weight: weight, kind: kind });
      added++;
    });
    S.save();
    U.closeModal('modalCard');
    renderGroupChips(tagv);
    render();
    U.toast(added ? '收进卡盒了 ' + added + ' 张' : '这些都已经在卡盒里了');
    editingId = null;
  }

  function pickSticker() {
    var inp = document.getElementById('libStickerPick');
    if (!inp) {
      inp = document.createElement('input');
      inp.type = 'file';
      inp.accept = 'image/*';
      inp.multiple = true;
      inp.id = 'libStickerPick';
      inp.hidden = true;
      document.body.appendChild(inp);
      inp.addEventListener('change', async function () {
        var files = Array.prototype.slice.call(inp.files || []);
        inp.value = '';
        if (!files.length) return;
        var n = 0;
        for (var i = 0; i < files.length; i++) {
          try {
            var src = await U.readImageRef(files[i], 600);
            S.addSticker(src);
            n++;
          } catch (e) { /* 跳过坏图 */ }
        }
        render();
        if (Z.chat && Z.chat.refreshStickers) Z.chat.refreshStickers();
        U.toast(n ? '收好了 ' + n + ' 张表情包' : '这些图读不了');
      });
    }
    inp.click();
  }

  /* ---------- 分组 ---------- */
  function renderGroupList() {
    var box = U.$('#groupList');
    box.innerHTML = '';
    var groups = tagsOf().filter(function (g) { return !SYS[g]; });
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
      input.addEventListener('change', function () { renameGroup(g, input.value.trim()); });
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
    if (SYS[name]) { U.toast('这三个是内置分组'); return; }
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

  /* ---------- 导入 / 导出 ---------- */
  function growImport() {
    var el = U.$('#importText');
    el.style.height = 'auto';
    el.style.height = Math.min(240, el.scrollHeight) + 'px';
  }

  function pickImportFile() {
    var inp = document.getElementById('directImportPick');
    if (!inp) {
      inp = document.createElement('input');
      inp.type = 'file';
      inp.accept = '.json,application/json,text/plain';
      inp.id = 'directImportPick';
      inp.hidden = true;
      document.body.appendChild(inp);
      inp.addEventListener('change', async function () {
        var f = inp.files && inp.files[0];
        inp.value = '';
        if (!f) return;
        try {
          var txt = await U.readText(f);
          importFromText(txt);
        } catch (e) {
          U.toast('读不了这个文件');
        }
      });
    }
    inp.click();
  }

  function openImport() {
    U.$('#importText').value = '';
    U.$('#importText').placeholder = tab === 'emoji'
      ? '一行一个表情，比如 🌙'
      : tab === 'kaomoji'
        ? '一行一个颜文字，比如 (´・ω・`)'
        : '一行一张，可以用「分类 | 内容」指定分组；也可以贴 JSON';
    var presetBtn = U.$('#importPreset');
    if (presetBtn) presetBtn.hidden = tab !== 'cards';
    growImport();
    U.openModal('modalImport');
  }

  function parsePaste(raw) {
    var txt = raw.trim();
    if (!txt) return { list: [] };
    if (txt[0] === '{' || txt[0] === '[') {
      try { return { list: parseJSON(JSON.parse(txt)), json: true }; } catch (e) { /* 当文本行 */ }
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
    var push = function (text, tag, kind) {
      if (!text) return;
      var t = String(text).trim();
      if (!t || seen[t]) return;
      seen[t] = 1;
      out.push({ text: t, tag: tag || '其他', kind: kind });
    };

    if (obj && Array.isArray(obj.customReplyGroups)) {
      obj.customReplyGroups.forEach(function (g) {
        if (!g || g.disabled) return;
        var name = String(g.name || '其他').slice(0, 12);
        (g.items || []).forEach(function (t) { push(t, name); });
      });
      (obj.customReplies || []).forEach(function (t) { push(t, '其他'); });
      return out;
    }

    var arr = Array.isArray(obj) ? obj : (obj.cards || obj.list || []);
    if (obj && obj.groups && Array.isArray(obj.groups)) {
      obj.groups.forEach(function (g) {
        var name = g.name || g.title || g.group || '其他';
        (g.cards || g.list || []).forEach(function (c) {
          push(typeof c === 'string' ? c : (c.text || c.content), name, c && c.kind);
        });
      });
    }
    arr.forEach(function (c) {
      if (typeof c === 'string') push(c);
      else push(c.text || c.content || c.card, c.group || c.tag || c.category, c.kind);
    });
    return out;
  }

  function doImport() { importFromText(U.$('#importText').value); }

  function importFromText(text) {
    if (tab === 'sticker') { U.toast('表情包请用「＋ 表情包」上传图片'); return; }
    var parsed = parsePaste(text);
    if (!parsed.list.length) { U.toast('没读到内容'); return; }
    var existing = {};
    S.s.cards.forEach(function (c) { existing[c.text] = 1; });
    var fresh = parsed.list.filter(function (c) { return c.text && !existing[c.text]; });
    var mode = parsed.json ? '' : (tab === 'emoji' || tab === 'kaomoji' ? tab : '');
    var added = S.addCards(fresh.map(function (c) {
      var tag = c.tag;
      var kind = c.kind;
      if (mode === 'emoji') { tag = '表情'; kind = 'emoji'; }
      else if (mode === 'kaomoji') { tag = '颜文字'; kind = 'kaomoji'; }
      if (!kind) kind = tag === '表情' ? 'emoji' : tag === '颜文字' ? 'kaomoji' : 'text';
      return { text: c.text, tag: tag, owner: 'ta', kind: kind };
    }), 'ta');
    syncGroupsFromCards();
    U.closeModal('modalImport');
    render();
    U.toast('导入了 ' + added + ' 张' + (parsed.list.length - fresh.length ? '，跳过 ' + (parsed.list.length - fresh.length) + ' 张重复' : '')
      + (parsed.json && tab !== 'cards' ? '（JSON 按它自己的分组进了字卡）' : ''));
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
