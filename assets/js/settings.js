/* ============================================================
   settings.js — 设置面板
   ============================================================ */
(function (global) {
  'use strict';

  var Z = global.Z, S = Z.store, U = Z.ui, D = Z.DATA;
  var modal;

  function init() {
    modal = U.$('#modalSettings');
    bindSocial();
    U.$$('#modalSettings [data-close]').forEach(function (b) {
      b.addEventListener('click', function () { U.closeModal('modalSettings'); });
    });

    U.$$('.mtab').forEach(function (b) {
      b.addEventListener('click', function () {
        U.$$('.mtab').forEach(function (x) { x.classList.toggle('is-active', x === b); });
        U.$$('#modalSettings .stab').forEach(function (x) {
          x.classList.toggle('is-active', x.dataset.stab === b.dataset.stab);
        });
      });
    });

    U.$('#settingsSave').addEventListener('click', save);

    U.$$('[data-upload]').forEach(function (input) {
      input.addEventListener('change', async function () {
        var f = input.files && input.files[0];
        if (!f) return;
        var key = input.getAttribute('data-upload');
        try {
          var data = await U.readImage(f, 320);
          S.s.profile[key].avatar = data;
          S.save();
          U.paintAvatars();
          U.toast('头像换好了');
        } catch (e) {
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
        U.toast('换回默认头像了');
      });
    });

    U.$('#setSerif').addEventListener('change', function (e) {
      S.s.serif = e.target.checked;
      applyLook();
      S.save();
    });
    U.$('#setCalm').addEventListener('change', function (e) {
      S.s.calm = e.target.checked;
      applyLook();
      S.save();
    });

    var replay = U.$('#setReplaySplash');
    if (replay) {
      replay.addEventListener('click', function () {
        if (Z.app && Z.app.splash) Z.app.splash();
      });
    }

    // 数据页按钮
    U.$('#setBackup').addEventListener('click', function () {
      U.downloadJSON('字卡传讯-备份-' + S.dayKey() + '.json', S.exportAll());
      U.toast('备份导出好了');
    });
    U.$('#setRestore').addEventListener('click', function () {
      window.__zikaFileIntent = 'restore';
      U.$('#filePick').click();
    });
    U.$('#setWipeChat').addEventListener('click', function () {
      if (!confirm('只清空聊天记录？字卡和信件会留着。')) return;
      S.clearChat();
      Z.chat.render();
      Z.us.render();
      U.toast('聊天清空了');
    });
    U.$('#setReset').addEventListener('click', function () {
      if (!confirm('清空全部数据？这一步不能撤销。')) return;
      S.resetAll();
      U.closeModal('modalSettings');
      window.dispatchEvent(new CustomEvent('zika:reset'));
    });

    buildThemes();
    applyLook();
  }

  function buildThemes() {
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
        applyLook();
        U.$$('.theme-swatch').forEach(function (x) { x.classList.toggle('is-active', x === b); });
      });
      grid.appendChild(b);
    });
  }

  function applyLook() {
    document.documentElement.setAttribute('data-theme', S.s.theme || 'cream');
    document.body.classList.toggle('no-serif', S.s.serif === false);
    document.body.classList.toggle('calm', !!S.s.calm);
    document.body.classList.toggle('no-stamp', S.s.config.stamp === false);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      var map = { cream: '#f7f0e2', rose: '#f9efe9', night: '#221d19' };
      meta.setAttribute('content', map[S.s.theme] || map.cream);
    }
  }

  function open(tab) {
    var t = tab || 'general';
    if (t === 'general') t = 'ta';
    U.$('#setTaName').value = S.s.profile.ta.name || '';
    U.$('#setTaSub').value = S.s.profile.ta.sub || '';
    U.$('#setTaWorld').value = S.s.profile.ta.world || '';
    U.$('#setMeName').value = S.s.profile.me.name || '';
    U.$('#setSince').value = S.s.profile.since || S.dayKey();
    U.$('#setSerif').checked = S.s.serif !== false;
    U.$('#setCalm').checked = !!S.s.calm;

    var c = S.s.config;
    U.$('#setStamp').checked = c.stamp !== false;
    U.$('#setReceipt').checked = c.readReceipt !== false;
    U.$('#setQuote').checked = c.quote !== false;
    U.$('#setActiveMsg').value = String(c.activeMsgEvery || 0);
    U.$('#activeMsgOut').textContent = fmtHours(c.activeMsgEvery);
    U.$('#setActiveLetter').value = String(c.activeLetterEvery || 0);
    U.$('#activeLetterOut').textContent = fmtHours(c.activeLetterEvery);
    U.$('#setCallChance').value = String(c.callChance || 0);
    U.$('#callChanceOut').textContent = (c.callChance || 0) + '%';
    U.$('#setPatReply').value = String(c.patReplyChance == null ? 10 : c.patReplyChance);
    U.$('#patReplyOut').textContent = (c.patReplyChance == null ? 10 : c.patReplyChance) + '%';
    U.$('#setPatChance').value = String(c.patChance || 0);
    U.$('#patChanceOut').textContent = (c.patChance || 0) + '%';
    U.$('#setPatPresets').value = (c.patPresets || []).join('\n');
    U.$$('#receiptStyle .seg-btn').forEach(function (b) {
      b.classList.toggle('is-active', b.dataset.style === (c.readStyle || 'check'));
    });

    U.$$('.mtab').forEach(function (b) { b.classList.toggle('is-active', b.dataset.stab === t); });
    U.$$('#modalSettings .stab').forEach(function (x) { x.classList.toggle('is-active', x.dataset.stab === t); });
    buildThemes();
    U.paintAvatars();
    U.openModal('modalSettings');
  }

  function fmtHours(h) {
    h = Number(h) || 0;
    if (!h) return '关闭';
    if (h < 1) return Math.round(h * 60) + ' 分钟';
    return (h % 1 ? h.toFixed(1) : h) + ' 小时';
  }

  function bindSocial() {
    var c = function () { return S.s.config; };
    function persist() { S.save(); }

    U.$('#setStamp').addEventListener('change', function (e) {
      c().stamp = e.target.checked; applyLook(); persist();
    });
    U.$('#setReceipt').addEventListener('change', function (e) {
      c().readReceipt = e.target.checked; persist(); Z.chat.render();
    });
    U.$('#setQuote').addEventListener('change', function (e) {
      c().quote = e.target.checked; persist();
    });
    U.$('#setActiveMsg').addEventListener('input', function (e) {
      c().activeMsgEvery = Number(e.target.value) || 0;
      U.$('#activeMsgOut').textContent = fmtHours(c().activeMsgEvery);
      persist();
    });
    U.$('#setActiveLetter').addEventListener('input', function (e) {
      c().activeLetterEvery = Number(e.target.value) || 0;
      U.$('#activeLetterOut').textContent = fmtHours(c().activeLetterEvery);
      persist();
    });
    U.$('#setPatReply').addEventListener('input', function (e) {
      c().patReplyChance = Number(e.target.value) || 0;
      U.$('#patReplyOut').textContent = c().patReplyChance + '%';
      persist();
    });
    U.$('#setCallChance').addEventListener('input', function (e) {
      c().callChance = Number(e.target.value) || 0;
      U.$('#callChanceOut').textContent = c().callChance + '%';
      persist();
    });
    U.$('#setPatChance').addEventListener('input', function (e) {
      c().patChance = Number(e.target.value) || 0;
      U.$('#patChanceOut').textContent = c().patChance + '%';
      persist();
    });
    U.$('#setPatPresets').addEventListener('change', function (e) {
      c().patPresets = e.target.value.split(/\r?\n/).map(function (x) { return x.trim(); });
      persist();
    });
    U.$$('#receiptStyle .seg-btn').forEach(function (b) {
      b.addEventListener('click', function () {
        c().readStyle = b.dataset.style;
        U.$$('#receiptStyle .seg-btn').forEach(function (x) { x.classList.toggle('is-active', x === b); });
        persist();
        Z.chat.render();
      });
    });
  }

  function save() {
    var taName = U.$('#setTaName').value.trim();
    S.s.profile.ta.name = taName || '他';
    S.s.profile.ta.sub = U.$('#setTaSub').value.trim();
    S.s.profile.ta.world = U.$('#setTaWorld').value;
    S.s.profile.me.name = U.$('#setMeName').value.trim() || '我';
    S.s.profile.since = U.$('#setSince').value || S.s.profile.since;
    S.s.config.patPresets = U.$('#setPatPresets').value.split(/\r?\n/).map(function (x) { return x.trim(); });
    S.save(true);
    U.closeModal('modalSettings');
    U.paintNames();
    U.paintAvatars();
    Z.chat.refreshAvatars();
    Z.chat.render();
    Z.us.render();
    Z.letters.render();
    U.toast('存好了');
    document.dispatchEvent(new CustomEvent('zika:profile'));
  }

  Z.settings = { init: init, open: open, applyLook: applyLook };
})(window);
