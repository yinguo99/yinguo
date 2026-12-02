/* ============================================================
   app.js — 路由 / 全局事件 / 启动
   ============================================================ */
(function (global) {
  'use strict';

  var Z = global.Z, S, U;
  var current = 'home';
  var splashHTML = '';
  var splashTimer = null;
  var ticker = null;
  var incomingTimer = null;

  var BACKABLE = ['chat', 'letters', 'moments', 'calls', 'album', 'capsule', 'calendar'];

  function route(name, push) {
    if (!name) name = 'home';
    if (name === 'us') name = 'settings';
    if (!document.getElementById('view-' + name)) name = 'home';
    current = name;

    var appEl = U.$('#app');
    if (appEl) appEl.setAttribute('data-view', name);

    U.$$('.view').forEach(function (v) { v.classList.toggle('is-active', v.dataset.view === name); });
    U.$$('.nav-btn').forEach(function (b) { b.classList.toggle('is-active', b.dataset.view === name); });
    U.$$('.tab').forEach(function (b) { b.classList.toggle('is-active', b.dataset.view === name); });

    var back = U.$('#btnBack');
    if (back) back.hidden = BACKABLE.indexOf(name) === -1;

    if (name === 'home') Z.home.render();
    if (name === 'chat') {
      S.clearChatUnread();
      if (Z.home) Z.home.renderBadges();
      Z.chat.render();
      Z.chat.scrollDown(true);
    }
    if (name === 'cards') Z.library.render();
    if (name === 'letters') Z.letters.render();
    if (name === 'moments') Z.moments.enter();
    if (name === 'album') Z.album.render();
    if (name === 'capsule') Z.capsule.render();
    if (name === 'calls') Z.calls.render();
    if (name === 'calendar') Z.calendar.render();
    if (name === 'settings') Z.settings.render();

    if (push !== false && global.location.hash !== '#' + name) {
      history.replaceState(null, '', '#' + name);
    }
  }

  /* ---------- 开屏动画 ---------- */
  function leaveSplash(sp) {
    if (!sp || sp.classList.contains('is-leaving')) return;
    sp.classList.add('is-leaving');
    setTimeout(function () {
      sp.remove();
      document.documentElement.classList.remove('splashing');
      document.body.classList.add('splash-done');
      try { sessionStorage.setItem('zika.splash', '1'); } catch (e) {}
    }, 720);
  }

  function initSplash() {
    var sp = document.getElementById('splash');
    if (!sp) return;
    splashHTML = sp.outerHTML;
    if (document.documentElement.classList.contains('no-splash')) { sp.remove(); return; }
    clearTimeout(splashTimer);
    splashTimer = setTimeout(function () { leaveSplash(sp); }, 2400);
    sp.addEventListener('click', function () {
      clearTimeout(splashTimer);
      leaveSplash(sp);
    });
  }

  function replaySplash() {
    var old = document.getElementById('splash');
    if (old) old.remove();
    if (!splashHTML) return;
    var box = document.createElement('div');
    box.innerHTML = splashHTML;
    var node = box.firstElementChild;
    document.documentElement.classList.add('splashing');
    document.documentElement.classList.remove('no-splash');
    document.body.appendChild(node);
    initSplash();
  }

  /* ---------- 文件导入 ---------- */
  async function onFile(e) {
    var f = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!f) return;
    var text;
    try { text = await U.readText(f); } catch (err) { U.toast('读不了这个文件'); return; }
    var obj;
    try { obj = JSON.parse(text); } catch (err) { U.toast('这不是有效的 JSON'); return; }

    if (obj && obj.app === 'zika' && obj.state) {
      if (!confirm('用这个备份覆盖现在的所有数据？')) return;
      S.importAll(obj);
      U.toast('恢复好了');
      setTimeout(function () { location.reload(); }, 600);
      return;
    }
    var arr = Array.isArray(obj) ? obj : (obj && Array.isArray(obj.cards) ? obj.cards : null);
    if (arr) {
      var n = S.addCards(arr, 'ta');
      Z.library.render();
      U.toast('导入了 ' + n + ' 张字卡');
      return;
    }
    U.toast('认不出这个文件的格式');
  }

  /* ---------- 全局事件 ---------- */
  function bindGlobal() {
    U.$$('.nav-btn, .tab').forEach(function (b) {
      b.addEventListener('click', function () { route(b.dataset.view); });
    });

    document.addEventListener('click', function (e) {
      var close = e.target.closest('[data-close]');
      if (close) {
        var m = close.closest('.modal');
        if (m) U.closeModal(m.id);
        return;
      }
      var open = e.target.closest('[data-open-settings]');
      if (open) route('settings');
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if (U.openStack.length) { U.closeTop(); return; }
        U.$('#attachPanel').hidden = true;
        U.$('#cardPicker').hidden = true;
      }
    });

    U.$('#btnQuickSettings').addEventListener('click', function () { route('settings'); });
    U.$('#btnBack').addEventListener('click', function () { route('home'); });
    U.$('#filePick').addEventListener('change', onFile);
    U.$('#incAccept').addEventListener('click', acceptCall);
    U.$('#incDecline').addEventListener('click', function () {
      clearTimeout(incomingTimer);
      U.$('#incoming').hidden = true;
      S.s.config.lastCall = Date.now();
      S.save();
      S.addMessage({ role: 'sys', kind: 'call', text: '你拒接了 ' + (S.s.profile.ta.name || 'TA') + ' 的来电' });
      U.toast('这次没接');
    });

    window.addEventListener('hashchange', function () {
      route((location.hash || '#home').slice(1), false);
    });

    window.addEventListener('zika:reset', function () { location.reload(); });
    document.addEventListener('zika:profile', function () { if (Z.home) Z.home.render(); });
  }

  /* ---------- TA 的主动行为 ---------- */
  function lastMsgTs() {
    var n = 0;
    S.s.messages.forEach(function (m) { if (m.ts > n) n = m.ts; });
    return n || S.s.createdAt || Date.now();
  }

  function lastTaLetterTs() {
    var n = 0;
    (S.s.letters || []).forEach(function (l) { if (l.from === 'ta' && l.ts > n) n = l.ts; });
    return n || S.s.createdAt || Date.now();
  }

  function tick() {
    if (document.hidden) return;
    if (U.openStack.length) return;
    var c = S.s.config;
    var now = Date.now();

    if (c.activeMsgEvery > 0 && now - lastMsgTs() >= c.activeMsgEvery * 3600000) {
      if (Z.chat.receiveProactive()) {
        c.lastActiveMsg = now;
        S.save();
      }
    }
    if (Z.moments && Z.moments.maybePost) Z.moments.maybePost();

    if (c.activeLetterEvery > 0 && now - lastTaLetterTs() >= c.activeLetterEvery * 3600000) {
      if (Z.letters.receiveFromTa()) {
        c.lastActiveLetter = now;
        S.save();
      }
    }
  }

  function maybeIncomingCall() {
    var c = S.s.config;
    if (!c.callChance) return;
    if (U.openStack.length) return;
    if (U.$('#incoming').hidden === false) return;
    if (Z.calls.isBusy && Z.calls.isBusy()) return;
    if (Date.now() - (c.lastCall || 0) < 1 * 3600000) return;
    if (Math.random() * 100 >= c.callChance / 2) return;

    U.$('#incoming').hidden = false;
    S.s.config.lastCall = Date.now();
    S.save();
    U.paintAvatars();

    clearTimeout(incomingTimer);
    incomingTimer = setTimeout(function () {
      if (U.$('#incoming').hidden) return;
      U.$('#incoming').hidden = true;
      S.addMessage({ role: 'sys', kind: 'call', text: '错过了 ' + (S.s.profile.ta.name || 'TA') + ' 的来电' });
      if (Z.chat) Z.chat.render();
      U.toast('响了几声，挂了');
    }, 26000);
  }

  function acceptCall() {
    clearTimeout(incomingTimer);
    U.$('#incoming').hidden = true;
    S.s.config.lastCall = Date.now();
    S.save();
    route('calls');
    Z.calls.start();
  }

  function registerSW() {
    if (!('serviceWorker' in navigator)) return;
    if (location.protocol === 'file:') return;
    navigator.serviceWorker.register('sw.js').catch(function () {});
  }

  function boot() {
    S = Z.store;
    U = Z.ui;

    Z.settings.init();
    Z.home.init();
    Z.chat.init();
    Z.library.init();
    Z.library.bindImport();
    Z.letters.init();
    Z.calls.init();
    Z.tools.init();
    Z.moments.init();
    Z.calendar.init();
    Z.album.init();
    Z.capsule.init();

    U.paintAvatars();
    U.paintNames();
    S.touchDay();
    bindGlobal();

    if (window.innerWidth < 900) {
      U.$('#composerInput').setAttribute('placeholder', '和 TA 说点什么…');
    }

    route((location.hash || '#home').replace('#', ''), false);
    registerSW();

    if (Number(S.s.config.statusEvery) >= 0) {
      S.randomStatus();
      Z.home.render();
      if (Number(S.s.config.statusEvery) > 0) {
        setInterval(function () { Z.home.refreshStatus(); }, Number(S.s.config.statusEvery) * 60000);
      }
    }

    clearInterval(ticker);
    ticker = setInterval(tick, 30000);
    setTimeout(tick, 12000);
    setTimeout(maybeIncomingCall, 90000 + Math.random() * 120000);
    setInterval(maybeIncomingCall, 1800000);

    initSplash();
  }

  Z.app = {
    route: route,
    splash: replaySplash,
    replay: replaySplash,
    tick: tick,
    checkCall: maybeIncomingCall,
    currentView: function () { return current; }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(window);
