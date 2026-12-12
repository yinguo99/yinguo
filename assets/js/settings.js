/* ============================================================
   settings.js — 设置页（整页，不再用弹层）
   ============================================================ */
(function (global) {
  'use strict';

  var Z = global.Z, S, U, D;
  var ready = false;

  var palette = [
    '#c47a6e', '#b96a6a', '#a8674a', '#b08355',
    '#9c7b53', '#7d9270', '#6f8f8b', '#6f8496',
    '#8a7fa0', '#a3769c', '#c98b8b', '#5f5a55'
  ];

  function init() {
    S = Z.store;
    U = Z.ui;
    D = Z.DATA;
    var pager = U.$('#settingsPager');
    var relPage = U.$('.settings-page[data-sec="rel"]');
    if (pager && relPage) pager.appendChild(relPage);

    buildThemeGrid();
    buildAccentGrid();
    bindIdentity();
    bindStatus();
    bindSettingsTabs();
    var relTab = U.$('.set-tab[data-sec="rel"]');
    if (relTab) relTab.remove();
    var relOld = U.$('.settings-page[data-sec="rel"]');
    if (relOld) relOld.remove();
    bindBubbleGallery();
    bindReply();
    bindActive();
    bindMessage();
    bindLook();
    bindData();
    ready = true;
    render();
  }

  /* ---------------- 填充 ---------------- */
  function render() {
    if (!ready && !S) return;
    var c = S.s.config;

    var taNameEl = U.$('#setTaName');
    if (taNameEl) taNameEl.value = S.s.profile.ta.name || '';
    var taWorldEl = U.$('#setTaWorld');
    if (taWorldEl) taWorldEl.value = S.s.profile.ta.world || '';
    var meNameEl = U.$('#setMeName');
    if (meNameEl) meNameEl.value = S.s.profile.me.name || '';
    var sinceEl = U.$('#setSince');
    if (sinceEl) sinceEl.value = S.s.profile.since || S.dayKey();
    var dayNEl = U.$('#setDayN');
    if (dayNEl) dayNEl.value = S.daysTogether();

    U.$('#setDelayMin').value = c.delayMin;
    U.$('#setDelayMax').value = c.delayMax;
    U.$('#setBubbleMin').value = c.bubblesMin;
    U.$('#setBubbleMax').value = c.bubblesMax;
    U.$('#setCombineMin').value = c.combineMin;
    U.$('#setCombineMax').value = c.combineMax;
    U.$('#setCombineChance').value = c.combineChance;
    U.$('#setCombineOn').checked = c.combineEnabled !== false;
    U.$('#combineOpts').hidden = c.combineEnabled === false;
    U.$('#setDailyLines').value = (c.dailyLines || []).join('\n');
    U.$('#setLetterDelayMin').value = c.letterDelayMin;
    U.$('#setLetterDelayMax').value = c.letterDelayMax;
    U.$('#setLetterCardsMin').value = c.letterCardsMin;
    U.$('#setLetterCardsMax').value = c.letterCardsMax;
    U.$('#setMomentCardsMin').value = c.momentCardsMin;
    U.$('#setMomentCardsMax').value = c.momentCardsMax;
    U.$('#setPatReply').value = c.patReplyChance;
    U.$('#setPatChance').value = c.patChance;
    U.$('#setPatTemplates').value = (c.patTemplates || []).join('\n');
    U.$$('#patDecorSeg .seg-btn').forEach(function (b) {
      b.classList.toggle('is-active', b.dataset.deco === (c.patDecor || 'none'));
    });

    U.$('#setActiveMsg').value = c.activeMsgEvery || 0;
    U.$('#setActiveLetter').value = c.activeLetterEvery || 0;
    U.$('#setCallChance').value = c.callChance || 0;
    var statusEveryEl = U.$('#setStatusEvery');
    if (statusEveryEl) statusEveryEl.value = String(c.statusEvery == null ? 0 : c.statusEvery);

    U.$('#setStamp').checked = c.stamp !== false;
    U.$('#setReceipt').checked = c.readReceipt !== false;
    U.$('#setQuote').checked = c.quote !== false;
    U.$('#setQuoteChance').value = c.quoteChance == null ? 8 : c.quoteChance;
    U.$('#quoteChanceOut').textContent = (c.quoteChance == null ? 8 : c.quoteChance) + '%';
    U.$('#quoteOpts').hidden = c.quote === false;
    U.$('#setCallChat').checked = c.callChat === true;
    U.$('#setKeepAlive').checked = c.keepAlive !== false;
    U.$('#setNotify').checked = c.notify === true;
    U.$('#setMoodMerge').checked = c.moodMerge !== false;
    U.$('#moodOpts').hidden = c.moodMerge === false;
    U.$('#setMoodChance').value = c.moodChance == null ? 20 : c.moodChance;
    U.$('#moodChanceOut').textContent = (c.moodChance == null ? 20 : c.moodChance) + '%';
    U.$$('#receiptStyle .seg-btn').forEach(function (b) {
      b.classList.toggle('is-active', b.dataset.style === (c.readStyle || 'check'));
    });

    U.$('#setSerif').checked = S.s.serif !== false;
    U.$('#setCalm').checked = !!S.s.calm;
    U.$('#setWallDim').value = c.wallDim == null ? 35 : c.wallDim;
    var cardBgEl = U.$('#setCardBg');
    if (cardBgEl) cardBgEl.value = c.cardBg || '#fffaf1';
    U.$('#setCustomColor').checked = c.customOn === true;
    U.$('#customColorOpts').hidden = c.customOn !== true;
    U.$('#setPaperColor').value = c.customPaper || '#fffaf1';
    U.$('#setInkColor').value = c.customInk || '#3c342c';
    U.$('#setAccentColor').value = c.customAccent || '#c47a6e';
    U.$('#setTsColor').value = c.tsColor || '#8a7a68';
    U.$('#setFontChat').value = Math.round((c.fontChat || 0.8) * 100);
    U.$('#fontChatOut').textContent = Math.round((c.fontChat || 0.8) * 100) + '%';
    U.$('#setFontUi').value = Math.round((c.fontUi || 1) * 100);
    U.$('#fontUiOut').textContent = Math.round((c.fontUi || 1) * 100) + '%';
    U.$$('#wallFitSeg .seg-btn').forEach(function (b) {
      b.classList.toggle('is-active', b.dataset.fit === (c.wallFit || 'contain'));
    });
    U.$$('#materialSeg .seg-btn').forEach(function (b) {
      b.classList.toggle('is-active', b.dataset.mat === (c.material || 'paper'));
    });
    U.$('#bubbleCss').value = c.bubbleCss || '';
    U.$('#setAccentCustom').value = c.accent || '#c47a6e';

    updateLabels();
    paintWalls();
    paintAccentActive();
    applyBody();
  }

  function updateLabels() {
    var c = S.s.config;
    U.$('#delayOut').textContent = fmtSec(c.delayMin) + '–' + fmtSec(c.delayMax);
    U.$('#bubbleOut').textContent = c.bubblesMin + '–' + c.bubblesMax + ' 条';
    U.$('#combineOut').textContent = c.combineMin + '–' + c.combineMax + ' 张';
    U.$('#combineChanceOut').textContent = c.combineChance + '%';
    U.$('#patReplyOut').textContent = c.patReplyChance + '%';
    U.$('#patChanceOut').textContent = c.patChance + '%';
    U.$('#letterDelayOut').textContent = fmtMinutes(c.letterDelayMin) + '–' + fmtMinutes(c.letterDelayMax);
    U.$('#letterCardsOut').textContent = c.letterCardsMin + '–' + c.letterCardsMax + ' 张';
    U.$('#momentCardsOut').textContent = c.momentCardsMin + '–' + c.momentCardsMax + ' 张';
    U.$('#activeMsgOut').textContent = fmtHours(c.activeMsgEvery);
    U.$('#activeLetterOut').textContent = fmtHours(c.activeLetterEvery);
    U.$('#callChanceOut').textContent = (c.callChance || 0) + '%';
    U.$('#wallDimOut').textContent = (c.wallDim == null ? 35 : c.wallDim) + '%';
    U.$('#accentHex').textContent = c.accent || '#c47a6e';
  }

  function fmtSec(v) {
    v = Number(v) || 0;
    if (v <= 0) return '立即';
    if (v < 60) return v + ' 秒';
    var m = Math.floor(v / 60), s = Math.round(v % 60);
    return m + ' 分' + (s ? ' ' + s + ' 秒' : '钟');
  }

  function fmtMinutes(m) {
    m = Number(m) || 0;
    if (m === 0) return '立刻';
    if (m >= 60) {
      var h = m / 60;
      return (h % 1 ? h.toFixed(1) : h) + ' 小时';
    }
    return m + ' 分钟';
  }

  function fmtHours(h) {
    h = Number(h) || 0;
    if (!h) return '关闭';
    if (h < 1) return Math.round(h * 60) + ' 分钟';
    return (h % 1 ? h.toFixed(1) : h) + ' 小时';
  }

  function persist() { S.save(); }

  /* ---------------- 关系 ---------------- */
  function bindIdentity() {
    var saveText = function (el, fn) {
      el.addEventListener('input', function () {
        fn(el.value);
        persist();
      });
    };
    saveText(U.$('#setTaName'), function (v) { S.s.profile.ta.name = v.trim() || '他'; U.paintNames(); if (Z.home) Z.home.render(); });
    saveText(U.$('#setMeName'), function (v) { S.s.profile.me.name = v.trim() || '我'; U.paintNames(); if (Z.home) Z.home.render(); });
    saveText(U.$('#setTaWorld'), function (v) { S.s.profile.ta.world = v; });

    U.$('#setSince').addEventListener('change', function (e) {
      if (!e.target.value) return;
      S.s.profile.since = e.target.value;
      S.save();
      var dayNEl = U.$('#setDayN');
    if (dayNEl) dayNEl.value = S.daysTogether();
      if (Z.home) Z.home.render();
    });

    U.$('#setDayN').addEventListener('change', function (e) {
      S.setDayN(e.target.value);
      U.$('#setSince').value = S.s.profile.since;
      var dayNEl = U.$('#setDayN');
    if (dayNEl) dayNEl.value = S.daysTogether();
      if (Z.home) Z.home.render();
    });

    U.$$('[data-upload]').forEach(function (input) {
      input.addEventListener('change', async function () {
        var f = input.files && input.files[0];
        if (!f) return;
        var key = input.getAttribute('data-upload');
        try {
          var data = await U.readImageRef(f, 320);
          S.s.profile[key].avatar = data;
          S.save();
          U.paintAvatars();
          if (Z.home) Z.home.render();
          U.toast('头像换好了');
        } catch (err) {
          U.toast('这张图读不了，换一张试试');
        }
        input.value = '';
      });
    });

    U.$$('[data-clear-avatar]').forEach(function (b) {
      b.addEventListener('click', function () {
        S.s.profile[b.getAttribute('data-clear-avatar')].avatar = '';
        S.save();
        U.paintAvatars();
        if (Z.home) Z.home.render();
        U.toast('换回默认头像了');
      });
    });
  }

  /* ---------------- 状态 / 页签 ---------------- */
  function bindStatus() {
    U.$('#setStatusEvery').addEventListener('change', function (e) {
      S.s.config.statusEvery = Number(e.target.value);
      S.save();
      if (S.s.config.statusEvery >= 0 && Z.home) Z.home.refreshStatus();
    });
    var manage = U.$('#btnStatusManage');
    if (manage) {
      manage.addEventListener('click', function () {
        Z.app.route('cards');
        Z.library.openStatus();
      });
    }
  }

  function bindSettingsTabs() {
    var pager = U.$('#settingsPager');
    var tabs = U.$$('.set-tab');
    var suppressUntil = 0;
    if (!pager || !tabs.length) return;

    tabs.forEach(function (b) {
      b.addEventListener('click', function () {
        var pages = U.$$('.settings-page');
        var idx = pages.findIndex(function (p) { return p.dataset.sec === b.dataset.sec; });
        if (idx < 0) return;
        suppressUntil = Date.now() + 800;
        setActiveTab(b);
        pager.scrollTo({ left: idx * pager.clientWidth, behavior: 'smooth' });
      });
    });

    function setActiveTab(active) {
      tabs.forEach(function (x) { x.classList.toggle('is-active', x === active); });
      if (active && active.scrollIntoView) {
        active.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
      }
    }

    var sync = function () {
      if (Date.now() < suppressUntil) return;
      var pages = U.$$('.settings-page');
      var idx = Math.round(pager.scrollLeft / Math.max(1, pager.clientWidth));
      if (!pages[idx]) return;
      var active = tabs.filter(function (t) { return t.dataset.sec === pages[idx].dataset.sec; })[0];
      if (active) setActiveTab(active);
    };
    pager.addEventListener('scroll', function () {
      clearTimeout(pager.__t);
      pager.__t = setTimeout(sync, 80);
    }, { passive: true });
  }

  /* ---------------- 回复 ---------------- */
  function bindRangePair(minEl, maxEl, keyMin, keyMax, label, minGap) {
    function clamp(changed) {
      var c = S.s.config;
      var a = Number(minEl.value), b = Number(maxEl.value);
      if (a > b) { if (changed === 'min') b = a; else a = b; }
      if (minGap && b - a < minGap) { if (changed === 'min') b = a + minGap; else a = b - minGap; }
      minEl.value = a; maxEl.value = b;
      c[keyMin] = a; c[keyMax] = b;
      updateLabels();
      persist();
    }
    minEl.addEventListener('input', function () { clamp('min'); });
    maxEl.addEventListener('input', function () { clamp('max'); });
  }

  function bindReply() {
    bindRangePair(U.$('#setDelayMin'), U.$('#setDelayMax'), 'delayMin', 'delayMax', 'delay', 0);
    bindRangePair(U.$('#setBubbleMin'), U.$('#setBubbleMax'), 'bubblesMin', 'bubblesMax', 'bubble', 1);
    bindRangePair(U.$('#setCombineMin'), U.$('#setCombineMax'), 'combineMin', 'combineMax', 'combine', 1);
    bindRangePair(U.$('#setLetterDelayMin'), U.$('#setLetterDelayMax'), 'letterDelayMin', 'letterDelayMax', 'letterDelay', 0);
    bindRangePair(U.$('#setLetterCardsMin'), U.$('#setLetterCardsMax'), 'letterCardsMin', 'letterCardsMax', 'letterCards', 0);
    bindRangePair(U.$('#setMomentCardsMin'), U.$('#setMomentCardsMax'), 'momentCardsMin', 'momentCardsMax', 'momentCards', 0);

    U.$('#setCombineOn').addEventListener('change', function (e) {
      S.s.config.combineEnabled = e.target.checked;
      U.$('#combineOpts').hidden = !e.target.checked;
      S.save();
    });
    U.$('#setCombineChance').addEventListener('input', function (e) {
      S.s.config.combineChance = Number(e.target.value) || 0;
      updateLabels(); persist();
    });
    U.$('#setPatReply').addEventListener('input', function (e) {
      S.s.config.patReplyChance = Number(e.target.value) || 0;
      updateLabels(); persist();
    });
    U.$('#setPatChance').addEventListener('input', function (e) {
      S.s.config.patChance = Number(e.target.value) || 0;
      updateLabels(); persist();
    });
    U.$('#setDailyLines').addEventListener('change', function (e) {
      S.s.config.dailyLines = e.target.value.split(/\r?\n/).map(function (x) { return x.trim(); }).filter(Boolean);
      S.save();
    });
    U.$('#setPatTemplates').addEventListener('change', function (e) {
      S.s.config.patTemplates = e.target.value.split(/\r?\n/).map(function (x) { return x.trim(); }).filter(Boolean);
      persist();
    });
    U.$$('#patDecorSeg .seg-btn').forEach(function (b) {
      b.addEventListener('click', function () {
        S.s.config.patDecor = b.dataset.deco;
        U.$$('#patDecorSeg .seg-btn').forEach(function (x) { x.classList.toggle('is-active', x === b); });
        persist();
      });
    });
  }

  /* ---------------- 主动 ---------------- */
  function bindActive() {
    U.$('#setActiveMsg').addEventListener('input', function (e) {
      S.s.config.activeMsgEvery = Number(e.target.value) || 0;
      updateLabels(); persist();
    });
    U.$('#setActiveLetter').addEventListener('input', function (e) {
      S.s.config.activeLetterEvery = Number(e.target.value) || 0;
      updateLabels(); persist();
    });
    U.$('#setCallChance').addEventListener('input', function (e) {
      S.s.config.callChance = Number(e.target.value) || 0;
      updateLabels(); persist();
    });
  }

  /* ---------------- 消息 ---------------- */
  function bindMessage() {
    U.$('#setStamp').addEventListener('change', function (e) {
      S.s.config.stamp = e.target.checked;
      applyBody(); persist();
    });
    U.$('#setReceipt').addEventListener('change', function (e) {
      S.s.config.readReceipt = e.target.checked;
      persist(); Z.chat.render();
    });
    U.$('#setMoodMerge').addEventListener('change', function (e) {
      S.s.config.moodMerge = e.target.checked;
      U.$('#moodOpts').hidden = !e.target.checked;
      S.save();
    });
    U.$('#setMoodChance').addEventListener('input', function (e) {
      var v = Math.max(0, Math.min(100, Number(e.target.value) || 0));
      S.s.config.moodChance = v;
      U.$('#moodChanceOut').textContent = v + '%';
      S.save();
    });
    U.$('#setNotify').addEventListener('change', function (e) {
      if (!e.target.checked) {
        S.s.config.notify = false;
        S.save();
        return;
      }
      ensureNotify().then(function (ok) {
        if (!ok) {
          e.target.checked = false;
          S.s.config.notify = false;
          S.save();
          U.toast('没拿到通知权限，去系统设置里放行一下');
          return;
        }
        S.s.config.notify = true;
        S.save();
        U.toast('通知开了');
      });
    });
    U.$('#notifyTest').addEventListener('click', function () {
      ensureNotify().then(function (ok) {
        if (!ok) { U.toast('浏览器没给通知权限'); return; }
        if (Z.app && Z.app.notify) Z.app.notify('Echoes', '这是一条测试通知，看到就说明通了。', 'zika-test');
        U.toast('已发送（如果没看到，检查系统通知权限）');
      });
    });

    U.$('#setKeepAlive').addEventListener('change', function (e) {
      S.s.config.keepAlive = e.target.checked;
      S.save();
      if (Z.app && Z.app.keepAlive) Z.app.keepAlive(e.target.checked);
    });
    U.$('#setCallChat').addEventListener('change', function (e) {
      S.s.config.callChat = e.target.checked;
      S.save();
    });
    U.$('#setQuote').addEventListener('change', function (e) {
      S.s.config.quote = e.target.checked;
      U.$('#quoteOpts').hidden = !e.target.checked;
      persist();
    });
    U.$('#setQuoteChance').addEventListener('input', function (e) {
      var v = Math.max(0, Math.min(100, Number(e.target.value) || 0));
      S.s.config.quoteChance = v;
      U.$('#quoteChanceOut').textContent = v + '%';
      persist();
    });
    U.$$('#receiptStyle .seg-btn').forEach(function (b) {
      b.addEventListener('click', function () {
        S.s.config.readStyle = b.dataset.style;
        U.$$('#receiptStyle .seg-btn').forEach(function (x) { x.classList.toggle('is-active', x === b); });
        persist(); Z.chat.render();
      });
    });
  }

  /* ---------------- 美化 ---------------- */
  function buildThemeGrid() {
    var grid = U.$('#themeGrid');
    grid.innerHTML = '';
    D.themes.forEach(function (t) {
      var b = U.el('button', 'theme-swatch' + (S.s.theme === t.id ? ' is-active' : ''));
      b.dataset.theme = t.id;
      b.style.background = t.bg || t.dots[1];
      b.style.color = t.id === 'night' ? '#ece0cd' : '#3c342c';
      b.innerHTML = '<span class="theme-dots">' + t.dots.map(function (c) {
        return '<i style="background:' + c + '"></i>';
      }).join('') + '</span>' + U.esc(t.name);
      b.addEventListener('click', function () {
        S.s.theme = t.id;
        S.save();
        U.$$('.theme-swatch').forEach(function (x) { x.classList.toggle('is-active', x === b); });
        applyBody();
        if (Z.home) Z.home.applyLook();
      });
      grid.appendChild(b);
    });
  }

  function buildAccentGrid() {
    var grid = U.$('#accentGrid');
    grid.innerHTML = '';
    palette.forEach(function (hex) {
      var b = U.el('button', 'accent-dot');
      b.style.background = hex;
      b.dataset.accent = hex;
      b.title = hex;
      b.addEventListener('click', function () { setAccent(hex); });
      grid.appendChild(b);
    });
  }

  function paintAccentActive() {
    var cur = S.s.config.accent || '#c47a6e';
    U.$$('.accent-dot').forEach(function (b) {
      b.classList.toggle('is-active', b.dataset.accent.toLowerCase() === cur.toLowerCase());
    });
  }

  function setAccent(hex) {
    S.s.config.accent = hex;
    S.save();
    U.$('#setAccentCustom').value = hex;
    paintAccentActive();
    updateLabels();
    if (Z.home) Z.home.applyAccent();
  }

  var bubbleData = null, bubbleActive = -1, bubbleQuery = '';

  function bindBubbleGallery() {
    var btn = U.$('#btnBubbleGallery');
    if (!btn) return;
    btn.addEventListener('click', openBubbleGallery);
    U.$$('#modalBubbles [data-close]').forEach(function (b) {
      b.addEventListener('click', function () { U.closeModal('modalBubbles'); });
    });
    U.$('#bubbleSearch').addEventListener('input', U.debounce(function (e) {
      bubbleQuery = e.target.value.trim().toLowerCase();
      renderBubbleList();
    }, 120));
    U.$('#bubbleCopy').addEventListener('click', function () {
      var item = bubbleData && bubbleData[bubbleActive];
      if (!item) return;
      if (navigator.clipboard) {
        navigator.clipboard.writeText(item.css)
          .then(function () { U.toast('CSS 复制了'); })
          .catch(function () { U.toast('浏览器不让复制，点「用这个」直接套用吧'); });
      } else {
        U.toast('这个浏览器不支持复制，点「用这个」直接套用');
      }
    });
    U.$('#bubbleApply').addEventListener('click', function () {
      var item = bubbleData && bubbleData[bubbleActive];
      if (!item) return;
      var ta = U.$('#bubbleCss');
      ta.value = item.css;
      ta.dispatchEvent(new Event('input'));
      U.closeModal('modalBubbles');
      U.toast('已套用「' + item.name + '」');
    });
  }

  function openBubbleGallery() {
    U.openModal('modalBubbles');
    if (bubbleData) { renderBubbleList(); return; }
    U.$('#bubbleItems').innerHTML = '<p class="panel-note" style="padding:10px">正在加载气泡库…</p>';
    fetch('assets/bubbles.json').then(function (r) { return r.json(); }).then(function (list) {
      bubbleData = list;
      U.$('#bubblesTitle').textContent = '气泡库 · ' + list.length + ' 款';
      renderBubbleList();
      if (list.length) selectBubble(0);
    }).catch(function () {
      U.$('#bubbleItems').innerHTML = '<p class="panel-note" style="padding:10px">气泡库加载失败，检查一下网络。</p>';
    });
  }

  function renderBubbleList() {
    var box = U.$('#bubbleItems');
    if (!box || !bubbleData) return;
    box.innerHTML = '';
    var list = bubbleData.filter(function (b) {
      if (!bubbleQuery) return true;
      return (b.name || '').toLowerCase().indexOf(bubbleQuery) > -1 ||
        (b.author || '').toLowerCase().indexOf(bubbleQuery) > -1;
    });
    if (!list.length) {
      box.innerHTML = '<p class="panel-note" style="padding:10px">没找到这个风格。</p>';
      return;
    }
    list.forEach(function (b) {
      var idx = bubbleData.indexOf(b);
      var item = U.el('button', 'bubble-item' + (idx === bubbleActive ? ' is-active' : ''));
      item.type = 'button';
      item.innerHTML = '<b>' + U.esc(b.name) + '</b><span>' + U.esc(b.author || '佚名') + '</span>';
      item.addEventListener('click', function () { selectBubble(idx); });
      box.appendChild(item);
    });
  }

  function selectBubble(idx) {
    if (!bubbleData || !bubbleData[idx]) return;
    bubbleActive = idx;
    var item = bubbleData[idx];
    U.$('#bubbleCredit').textContent = item.name + ' · ' + (item.author || '佚名');
    renderBubbleList();
    var act = U.$('#bubbleItems .bubble-item.is-active');
    if (act && act.scrollIntoView) act.scrollIntoView({ block: 'nearest' });
    var doc = '<!doctype html><html><head><meta charset="utf-8"><style>' +
      ':root{--accent-color:#c47a6e;--bg-color:#f5f5f7;--text-color:#333333;--font-family:-apple-system,"PingFang SC",sans-serif}' +
      'html,body{margin:0;padding:0;background:#f3f3f7;font-family:-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;font-size:13px;color:#333}' +
      'body{min-height:100vh;display:flex;align-items:center;justify-content:center;padding:16px;box-sizing:border-box}' +
      '.chat-container{width:100%;max-width:360px;display:flex;flex-direction:column;gap:12px}' +
      '.message{max-width:82%;padding:10px 14px;border-radius:12px;line-height:1.6;word-break:break-word;background:#fff;font-size:14px}' +
      '.message.message-sent{align-self:flex-end;background:#e9dcd7}' +
      '.message.message-received{align-self:flex-start;background:#fff}' +
      (item.css || '') +
      '</style></head><body><div class="chat-container">' +
      '<div class="message message-sent"><div class="message-content">在吗。</div></div>' +
      '<div class="message message-received"><div class="message-content">嗯，我在。今天也辛苦你了。</div></div>' +
      '</div></body></html>';
    var frame = U.$('#bubblePreview');
    frame.srcdoc = doc;
  }

  function ensureNotify() {
    return new Promise(function (resolve) {
      if (!('Notification' in window)) { resolve(false); return; }
      if (Notification.permission === 'granted') { resolve(true); return; }
      if (Notification.permission === 'denied') { resolve(false); return; }
      try {
        Notification.requestPermission().then(function (p) { resolve(p === 'granted'); })
          .catch(function () { resolve(false); });
      } catch (e) { resolve(false); }
    });
  }

  function applyFonts() {
    var c = S.s.config;
    document.documentElement.style.fontSize = (16 * (c.fontUi || 1)) + 'px';
    document.documentElement.style.setProperty('--chat-fs', (16 * (c.fontChat || 0.8)) + 'px');
  }

  function bindLook() {
    U.$('#setAccentCustom').addEventListener('input', function (e) { setAccent(e.target.value); });

    U.$$('[data-wall]').forEach(function (input) {
      input.addEventListener('change', async function () {
        var f = input.files && input.files[0];
        if (!f) return;
        var which = input.getAttribute('data-wall');
        try {
          var data = await U.readImageRef(f, 1280);
          S.s.config[which === 'home' ? 'homeWall' : 'chatWall'] = data;
          S.save();
          paintWalls();
          if (Z.home) Z.home.applyWalls();
          U.toast('壁纸换好了');
        } catch (e) {
          U.toast('这张图读不了');
        }
        input.value = '';
      });
    });

    U.$$('[data-wall-clear]').forEach(function (b) {
      b.addEventListener('click', function () {
        var which = b.getAttribute('data-wall-clear');
        S.s.config[which === 'home' ? 'homeWall' : 'chatWall'] = '';
        S.save();
        paintWalls();
        if (Z.home) Z.home.applyWalls();
        U.toast('换回默认纸纹了');
      });
    });

    U.$$('#wallFitSeg .seg-btn').forEach(function (b) {
      b.addEventListener('click', function () {
        S.s.config.wallFit = b.dataset.fit;
        U.$$('#wallFitSeg .seg-btn').forEach(function (x) { x.classList.toggle('is-active', x === b); });
        S.save();
        if (Z.home) Z.home.applyWalls();
      });
    });

    U.$$('#materialSeg .seg-btn').forEach(function (b) {
      b.addEventListener('click', function () {
        S.s.config.material = b.dataset.mat;
        U.$$('#materialSeg .seg-btn').forEach(function (x) { x.classList.toggle('is-active', x === b); });
        S.save();
        if (Z.home) Z.home.applyMaterial();
      });
    });

    U.$('#setFontChat').addEventListener('input', function (e) {
      var v = Math.max(60, Math.min(130, Number(e.target.value) || 80));
      S.s.config.fontChat = v / 100;
      U.$('#fontChatOut').textContent = v + '%';
      applyFonts();
      S.save();
    });
    U.$('#setFontUi').addEventListener('input', function (e) {
      var v = Math.max(70, Math.min(130, Number(e.target.value) || 100));
      S.s.config.fontUi = v / 100;
      U.$('#fontUiOut').textContent = v + '%';
      applyFonts();
      S.save();
    });

    var cardBgInput = U.$('#setCardBg');
    if (cardBgInput) cardBgInput.addEventListener('input', function (e) {
      S.s.config.cardBg = e.target.value;
      S.save();
      if (Z.home) Z.home.applyWalls();
    });
    function applyColorsNow() {
      S.save();
      applyBody();
      if (Z.home) Z.home.applyLook();
    }
    U.$('#setCustomColor').addEventListener('change', function (e) {
      S.s.config.customOn = e.target.checked;
      U.$('#customColorOpts').hidden = !e.target.checked;
      applyColorsNow();
    });
    [['setPaperColor', 'customPaper'], ['setInkColor', 'customInk'], ['setAccentColor', 'customAccent']].forEach(function (pair) {
      U.$('#' + pair[0]).addEventListener('input', function (e) {
        S.s.config[pair[1]] = e.target.value;
        applyColorsNow();
      });
    });
    U.$('#customColorReset').addEventListener('click', function () {
      S.s.config.customPaper = '#fffaf1';
      S.s.config.customInk = '#3c342c';
      S.s.config.customAccent = '#c47a6e';
      U.$('#setPaperColor').value = '#fffaf1';
      U.$('#setInkColor').value = '#3c342c';
      U.$('#setAccentColor').value = '#c47a6e';
      applyColorsNow();
    });
    U.$('#setTsColor').addEventListener('input', function (e) {
      S.s.config.tsColor = e.target.value;
      applyColorsNow();
    });
    U.$('#tsColorReset').addEventListener('click', function () {
      S.s.config.tsColor = '';
      U.$('#setTsColor').value = '#8a7a68';
      applyColorsNow();
    });

    var cardImagePick = U.$('#cardImagePick');
    if (cardImagePick) {
      cardImagePick.addEventListener('click', function () {
        var inp = document.getElementById('cardImageFile');
        if (!inp) {
          inp = document.createElement('input');
          inp.type = 'file';
          inp.accept = 'image/*';
          inp.id = 'cardImageFile';
          inp.hidden = true;
          document.body.appendChild(inp);
          inp.addEventListener('change', async function () {
            var f = inp.files && inp.files[0];
            inp.value = '';
            if (!f) return;
            try {
              S.s.config.cardImage = await U.readImageRef(f, 1200);
              S.save();
              if (Z.home) Z.home.applyWalls();
              U.toast('卡片背景图换好了');
            } catch (e) {
              U.toast('这张图读不了');
            }
          });
        }
        inp.click();
      });
    }
    var cardImageClear = U.$('#cardImageClear');
    if (cardImageClear) {
      cardImageClear.addEventListener('click', function () {
        S.s.config.cardImage = '';
        S.save();
        if (Z.home) Z.home.applyWalls();
        U.toast('清掉了');
      });
    }

    var cardBgReset = U.$('#cardBgReset');
    if (cardBgReset) cardBgReset.addEventListener('click', function () {
      S.s.config.cardBg = '';
      S.save();
      if (U.$('#setCardBg')) U.$('#setCardBg').value = '#fffaf1';
      if (Z.home) Z.home.applyWalls();
    });

    U.$('#setWallDim').addEventListener('input', function (e) {
      S.s.config.wallDim = Number(e.target.value) || 0;
      updateLabels(); persist();
      if (Z.home) Z.home.applyWalls();
    });

    var bubbleTimer = null;
    U.$('#bubbleCss').addEventListener('input', function (e) {
      S.s.config.bubbleCss = e.target.value;
      clearTimeout(bubbleTimer);
      bubbleTimer = setTimeout(function () {
        persist();
        if (Z.home) Z.home.applyBubbleCss();
      }, 300);
    });
    U.$('#bubbleCssMilk').addEventListener('click', function () {
      U.$('#bubbleCss').value = MILK_CSS;
      U.$('#bubbleCss').dispatchEvent(new Event('input'));
    });
    U.$('#bubbleCssExample').addEventListener('click', function () {
      var demo = '.msg.ta .bubble {\n  border-radius: 4px 18px 18px 18px;\n  background: rgba(255, 249, 238, .95);\n}\n.msg.me .bubble {\n  border-radius: 18px 4px 18px 18px;\n}\n.bubble-card {\n  box-shadow: 0 6px 20px -14px rgba(80, 50, 30, .9);\n}';
      U.$('#bubbleCss').value = demo;
      U.$('#bubbleCss').dispatchEvent(new Event('input'));
    });
    U.$('#bubbleCssWechat').addEventListener('click', function () {
      S.s.config.bubbleCss = '';
      S.save();
      U.$('#bubbleCss').value = '';
      if (Z.home) Z.home.applyLook();
      U.toast('回到微信绿白气泡了');
    });
    U.$('#bubbleCssReset').addEventListener('click', function () {
      U.$('#bubbleCss').value = '';
      U.$('#bubbleCss').dispatchEvent(new Event('input'));
    });

    U.$('#setSerif').addEventListener('change', function (e) {
      S.s.serif = e.target.checked;
      applyBody(); persist();
    });
    U.$('#setCalm').addEventListener('change', function (e) {
      S.s.calm = e.target.checked;
      applyBody(); persist();
    });
    U.$('#setReplaySplash').addEventListener('click', function () {
      if (Z.app && Z.app.splash) Z.app.splash();
    });
  }

  function paintWalls() {
    var pairs = [
      ['home', U.$('#wallHomeThumb')],
      ['chat', U.$('#wallChatThumb')]
    ];
    pairs.forEach(function (p) {
      var key = p[0] === 'home' ? 'homeWall' : 'chatWall';
      var src = S.s.config[key];
      var el = p[1];
      if (!el) return;
      if (src) {
        var u = (Z.img && Z.img.url) ? Z.img.url(src) : src;
        el.style.backgroundImage = u ? 'url("' + u + '")' : '';
        el.classList.add('has-img');
      } else {
        el.style.backgroundImage = '';
        el.classList.remove('has-img');
      }
    });
  }

  /* ---------------- 外观应用 ---------------- */
  function applyBody() {
    document.documentElement.setAttribute('data-theme', S.s.theme || 'cream');
    document.body.classList.toggle('no-serif', S.s.serif === false);
    document.body.classList.toggle('calm', !!S.s.calm);
    document.body.classList.toggle('no-stamp', S.s.config.stamp === false);
    applyFonts();
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      var map = { cream: '#f7f0e2', rose: '#f9efe9', night: '#221d19' };
      meta.setAttribute('content', map[S.s.theme] || map.cream);
    }
  }

  /* ---------------- 数据 ---------------- */
  function bindData() {
    U.$('#setBackup').addEventListener('click', function () {
      U.toast('正在打包图片…');
      var out = S.exportAll();
      var task = (Z.img && Z.img.exportImages) ? Z.img.exportImages(out.state) : Promise.resolve(out.state);
      task.then(function () {
        U.downloadJSON('echoes-备份-' + S.dayKey() + '.json', out);
        U.toast('备份导出好了');
      }).catch(function () {
        U.downloadJSON('echoes-备份-' + S.dayKey() + '.json', out);
        U.toast('图片没打包全，先导了文字');
      });
    });
    U.$('#setRestore').addEventListener('click', function () { window.__zikaFileIntent = 'restore'; U.$('#filePick').click(); });
    U.$('#setWipeChat').addEventListener('click', function () {
      if (!confirm('只清空聊天记录？字卡和信件会留着。')) return;
      S.clearChat();
      Z.chat.render();
      if (Z.home) Z.home.render();
      U.toast('聊天清空了');
    });
    U.$('#setUpdate').addEventListener('click', function () {
      if (!confirm('清掉离线缓存并重新加载最新版？聊天和字卡数据不会丢。')) return;
      try {
        if ('serviceWorker' in navigator && navigator.serviceWorker) {
          navigator.serviceWorker.getRegistrations().then(function (rs) {
            rs.forEach(function (r) { r.unregister(); });
          }).catch(function () {});
        }
      } catch (e) {}
      try {
        if (window.caches) caches.keys().then(function (keys) {
          keys.forEach(function (k) { caches.delete(k); });
        }).catch(function () {});
      } catch (e) {}
      setTimeout(function () { location.reload(); }, 350);
    });

    U.$('#setReset').addEventListener('click', function () {
      if (!confirm('清空全部数据？这一步不能撤销。')) return;
      S.resetAll();
      window.dispatchEvent(new CustomEvent('zika:reset'));
    });
  }

  var MILK_CSS = [
    '/* 我的消息气泡 */',
    '.message-sent {',
    '  background: rgba(255,255,255,.75) !important;',
    '  border-radius: 18px 18px 4px 18px !important;',
    '  color: #666 !important;',
    '  position: relative !important;',
    '  padding: 7px 14px !important;',
    '  border: .5px solid #fff !important;',
    '  box-shadow: 0 2px 6px #ccc, inset 0 0 0 .5px #fff, 0 0 10px rgba(255,255,255,.9), 0 0 20px rgba(255,255,255,.6), 0 0 35px rgba(255,255,255,.4), 0 0 55px rgba(255,255,255,.2) !important;',
    '  backdrop-filter: blur(17px) !important;',
    '  -webkit-backdrop-filter: blur(17px) !important;',
    '  overflow: visible !important;',
    '}',
    '.message-sent::before {',
    '  content: "" !important; position: absolute !important;',
    '  top: -15px !important; left: -5px !important;',
    '  width: 32px !important; height: 32px !important;',
    '  background: url("https://s1.imagehub.cc/images/2026/09/12/7d7e2e14d150fcfbd4be9ef06ab206e7.png") center/contain no-repeat !important;',
    '  z-index: 9999 !important; pointer-events: none !important;',
    '}',
    '.message-sent::after {',
    '  content: "" !important; position: absolute !important;',
    '  bottom: -5px !important; right: -5px !important;',
    '  width: 19px !important; height: 19px !important;',
    '  background: url("https://s1.imagehub.cc/images/2026/09/12/88d4c34d51a5e68e3dca41df5af479ac.png") center/contain no-repeat !important;',
    '  z-index: 9999 !important; pointer-events: none !important;',
    '}',
    '',
    '/* TA 的消息气泡 */',
    '.message-received {',
    '  background: rgba(255,255,255,.75) !important;',
    '  border-radius: 18px 18px 18px 4px !important;',
    '  color: #666 !important;',
    '  position: relative !important;',
    '  padding: 7px 14px !important;',
    '  border: .5px solid #fff !important;',
    '  box-shadow: 0 2px 6px #ccc, inset 0 0 0 .5px #fff, 0 0 10px rgba(255,255,255,.9), 0 0 20px rgba(255,255,255,.6), 0 0 35px rgba(255,255,255,.4), 0 0 55px rgba(255,255,255,.2) !important;',
    '  backdrop-filter: blur(17px) !important;',
    '  -webkit-backdrop-filter: blur(17px) !important;',
    '  overflow: visible !important;',
    '}',
    '.message-received::before {',
    '  content: "" !important; position: absolute !important;',
    '  top: -15px !important; right: -5px !important;',
    '  width: 32px !important; height: 32px !important;',
    '  background: url("https://s1.imagehub.cc/images/2026/09/12/33888748f761f6242ceb971cdbd3fdc0.png") center/contain no-repeat !important;',
    '  transform: scaleX(-1) !important;',
    '  z-index: 9999 !important; pointer-events: none !important;',
    '}',
    '.message-received::after {',
    '  content: "" !important; position: absolute !important;',
    '  bottom: -5px !important; left: -5px !important;',
    '  width: 19px !important; height: 19px !important;',
    '  background: url("https://s1.imagehub.cc/images/2026/09/12/88d4c34d51a5e68e3dca41df5af479ac.png") center/contain no-repeat !important;',
    '  transform: scaleX(-1) !important;',
    '  z-index: 9999 !important; pointer-events: none !important;',
    '}'
  ].join('\n');

  function openLook() {
    if (Z.app) Z.app.route('settings');
    setTimeout(function () {
      var b = U.$('.set-tab[data-sec="look"]');
      if (b) b.click();
    }, 80);
  }

  Z.settings = { init: init, render: render, openLook: openLook, paintWalls: paintWalls };
})(window);
