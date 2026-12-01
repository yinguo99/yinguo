/* ============================================================
   app.js — 路由 / 全局事件 / 启动
   ============================================================ */
(function (global) {
  'use strict';

  var Z = global.Z, S, U;
  var current = 'chat';
  var rendered = {};
  var splashHTML = '';
  var ticker = null;
  var splashTimer = null;

  function route(name, push) {
    if (!name) name = 'chat';
    if (!document.getElementById('view-' + name)) name = 'chat';
    var leavingCalls = current === 'calls' && name !== 'calls' && Z.calls && Z.calls.isBusy();
    current = name;

    U.$$('.view').forEach(function (v) { v.classList.toggle('is-active', v.dataset.view === name); });

    if (leavingCalls && !Z.calls.isMinimized()) Z.calls.minimize();
    if (name === 'calls' && Z.calls && Z.calls.isMinimized()) Z.calls.restore();
    U.$$('.nav-btn').forEach(function (b) { b.classList.toggle('is-active', b.dataset.view === name); });
    U.$$('.tab').forEach(function (b) { b.classList.toggle('is-active', b.dataset.view === name); });

    if (name === 'chat') {
      Z.chat.render();
      Z.chat.scrollDown(true);
    }
    if (name === 'cards' && (!rendered.cards || true)) Z.library.render();
    if (name === 'letters') Z.letters.render();
    if (name === 'moments') Z.moments.enter();
    if (name === 'calls') Z.calls.render();
    if (name === 'us') Z.us.render();

    rendered[name] = true;
    if (push !== false && global.location.hash !== '#' + name) {
      history.replaceState(null, '', '#' + name);
    }
    document.querySelector('.main').scrollTop = 0;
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
    splashTimer = setTimeout(function () { leaveSplash(sp); }, 1550);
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

  /* ---------- 收藏夹 ---------- */
  function renderFav() {
    var body = U.$('#favBody');
    var favs = S.s.favorites;
    if (!favs.length) {
      body.innerHTML = '<div class="empty" style="margin:16px 0"><span class="empty-seal">★</span><p>还没有收藏。<br />在聊天或字卡库里点一下星星，就会收进来。</p></div>';
      return;
    }
    body.innerHTML = favs.map(function (f) {
      return '<div class="fav-item" data-key="' + U.esc(f.key) + '">' +
        '<p>' + U.esc(f.text) + '<br /><span style="font-size:10.5px;color:var(--ink-faint);font-family:var(--sans)">' +
        (f.tag ? U.esc(f.tag) + ' · ' : '') + U.relTime(f.ts) + '</span></p>' +
        '<button class="mini-btn" data-unfav>移除</button></div>';
    }).join('');
    U.$$('#favBody [data-unfav]').forEach(function (b) {
      b.addEventListener('click', function () {
        var key = b.closest('.fav-item').getAttribute('data-key');
        S.s.favorites = S.s.favorites.filter(function (f) { return f.key !== key; });
        S.save();
        renderFav();
        Z.library.render();
        U.toast('移出收藏了');
      });
    });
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
      if (open) {
        Z.settings.open(open.getAttribute('data-open-settings'));
      }
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if (U.openStack.length) { U.closeTop(); return; }
        U.$('#attachPanel').hidden = true;
        U.$('#cardPicker').hidden = true;
      }
    });

    U.$('#btnFavorites').addEventListener('click', function () { renderFav(); U.openModal('modalFav'); });
    U.$('#btnQuickSettings').addEventListener('click', function () { Z.settings.open('ta'); });
    U.$('#incAccept').addEventListener('click', acceptCall);
    U.$('#incDecline').addEventListener('click', function () {
      clearTimeout(incomingTimer);
      U.$('#incoming').hidden = true;
      S.s.config.lastCall = Date.now();
      S.save();
      U.toast('这次没接');
    });
    U.$('#filePick').addEventListener('change', onFile);

    window.addEventListener('hashchange', function () {
      route((location.hash || '#chat').slice(1), false);
    });

    window.addEventListener('zika:reset', function () { location.reload(); });
    document.addEventListener('zika:profile', function () { Z.us.render(); });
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

  var incomingTimer = null;

  function maybeIncomingCall() {
    var c = S.s.config;
    if (!c.callChance) return;
    if (U.openStack.length) return;
    if (U.$('#incoming').hidden === false) return;
    if (Z.calls.isBusy && Z.calls.isBusy()) return;
    if (Date.now() - (c.lastCall || 0) < 1 * 3600000) return;
    // 每小时 c.callChance%：每 10 分钟掷一次，概率除以 6
    if (Math.random() * 100 >= c.callChance / 6) return;
    U.$('#incoming').hidden = false;
    S.s.config.lastCall = Date.now();
    S.save();
    U.paintAvatars();

    clearTimeout(incomingTimer);
    incomingTimer = setTimeout(function () {
      if (U.$('#incoming').hidden) return;
      U.$('#incoming').hidden = true;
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
    navigator.serviceWorker.register('sw.js').catch(function () { /* 忽略 */ });
  }

  function boot() {
    S = Z.store;
    U = Z.ui;

    Z.settings.init();
    Z.chat.init();
    Z.library.init();
    Z.library.bindImport();
    Z.letters.init();
    Z.calls.init();
    Z.us.init();
    Z.tools.init();
    Z.moments.init();

    U.paintAvatars();
    U.paintNames();
    S.touchDay();
    Z.us.render();
    bindGlobal();
    initSplash();

    if (window.innerWidth < 900) {
      U.$('#composerInput').setAttribute('placeholder', '和 TA 说点什么…');
    }

    route((location.hash || '#chat').replace('#', ''), false);
    registerSW();

    clearInterval(ticker);
    ticker = setInterval(tick, 30000);
    setTimeout(tick, 12000);
    setTimeout(maybeIncomingCall, 90000 + Math.random() * 120000);
    setInterval(maybeIncomingCall, 600000);

    // 手机端长按头像换名字的小提示
    if (window.innerWidth < 900) {
      setTimeout(function () {
        if (!S.s.messages.length && S.s.cards.length && !U.openStack.length) {
          U.toast('点右上角的齿轮，可以改名字和头像');
        }
      }, 1400);
    }
  }

  Z.app = { route: route, splash: replaySplash, replay: replaySplash, tick: tick, checkCall: maybeIncomingCall };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(window);
