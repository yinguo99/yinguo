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

  var BACKABLE = ['chat', 'letters', 'moments', 'calls', 'album', 'capsule', 'calendar', 'tools', 'cards', 'settings', 'profile', 'contact'];
  var WX_MAIN = { wechat: '微信', contacts: '通讯录', discover: '发现', me: '我' };
  var SUB_TITLES = { profile: '个人信息', settings: '设置', cards: '字卡库', letters: '信件', moments: '朋友圈', album: '相册', calendar: '日历', calls: '通话记录', tools: '小工具', contact: '详细资料' };
  var lastWxTab = 'wechat';

  function route(name, push) {
    if (!name) name = 'home';
    if (name === 'us') name = 'settings';
    if (!document.getElementById('view-' + name)) name = 'home';
    current = name;

    var appEl = U.$('#app');
    if (appEl) appEl.setAttribute('data-view', name);

    var isWxMain = !!WX_MAIN[name];
    if (isWxMain) lastWxTab = name;
    document.body.classList.toggle('wx-main', isWxMain);
    document.body.classList.toggle('wx-chat', name === 'chat');
    var subTitle = SUB_TITLES[name] || (isWxMain ? WX_MAIN[name] : '');
    document.body.classList.toggle('wx-sub', !!subTitle && !isWxMain);
    var tabs = U.$('#wxTabs');
    if (tabs) tabs.hidden = !isWxMain;
    var wxTitle = U.$('#wxTopTitle');
    if (wxTitle) {
      wxTitle.hidden = !subTitle;
      if (subTitle) wxTitle.textContent = subTitle;
    }
    U.$$('#wxTabs .wx-tab').forEach(function (b) { b.classList.toggle('is-active', b.dataset.wx === name); });
    var topAction = U.$('#wxTopAction');
    if (topAction) topAction.hidden = name !== 'contacts';

    U.$$('.view').forEach(function (v) { v.classList.toggle('is-active', v.dataset.view === name); });
    U.$$('.nav-btn').forEach(function (b) { b.classList.toggle('is-active', b.dataset.view === name); });
    U.$$('.tab').forEach(function (b) { b.classList.toggle('is-active', b.dataset.view === name); });

    var back = U.$('#btnBack');
    if (back) back.hidden = BACKABLE.indexOf(name) === -1;

    if (name === 'home') Z.home.render();
    if (name === 'wechat') Z.shell.renderHome();
    if (name === 'contacts') Z.shell.renderContacts();
    if (name === 'discover') Z.shell.renderDiscover();
    if (name === 'me') Z.shell.renderMe();
    if (name === 'tools') Z.shell.renderTools();
    if (name === 'profile') Z.shell.renderProfile();
    if (name === 'contact') Z.shell.renderContact();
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

    // 兼容之前导出成裸 state 的备份
    if (obj && !obj.app && Array.isArray(obj.cards) && (obj.config || obj.profile || obj.messages)) {
      obj = { app: 'zika', v: 1, state: obj };
    }

    if (obj && obj.app === 'zika' && obj.state) {
      if (!confirm('用这个备份覆盖现在的所有数据？')) return;
      S.importAll(obj);
      var finish = function () {
        S.save(true);
        U.toast('恢复好了');
        setTimeout(function () { location.reload(); }, 500);
      };
      if (Z.img && Z.img.migrate) {
        U.toast('正在恢复图片…');
        Z.img.migrate(S.s).then(finish).catch(finish);
      } else {
        finish();
      }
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

    U.$('#btnBack').addEventListener('click', function () { route(lastWxTab); });
    U.$('#wxTopAction').addEventListener('click', function () { U.toast('添加梦角和群聊下个版本就来'); });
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

    if (!document.hidden) maybeIncomingCall();
  }

  function maybeIncomingCall() {
    var c = S.s.config;
    if (!c.callChance) return;
    if (U.openStack.length) return;
    if (U.$('#incoming').hidden === false) return;
    if (Z.calls.isBusy && Z.calls.isBusy()) return;

    var now = Date.now();
    if (now - (c.callRollAt || 0) < 30 * 60000) return;
    c.callRollAt = now;
    S.save();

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

  var keepAudio = null;

  function buildSilentWav() {
    var rate = 8000, secs = 2, n = rate * secs;
    var buf = new ArrayBuffer(44 + n * 2), dv = new DataView(buf);
    function w(o, str) { for (var i = 0; i < str.length; i++) dv.setUint8(o + i, str.charCodeAt(i)); }
    w(0, 'RIFF'); dv.setUint32(4, 36 + n * 2, true); w(8, 'WAVE'); w(12, 'fmt ');
    dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true);
    dv.setUint32(24, rate, true); dv.setUint32(28, rate * 2, true);
    dv.setUint16(32, 2, true); dv.setUint16(34, 16, true);
    w(36, 'data'); dv.setUint32(40, n * 2, true);
    for (var i = 0; i < n; i++) {
      dv.setInt16(44 + i * 2, Math.round(Math.sin(i / rate * 2 * Math.PI * 30) * 2), true);
    }
    return URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
  }

  function ensureKeepAudio() {
    if (keepAudio) return keepAudio;
    keepAudio = document.createElement('audio');
    keepAudio.loop = true;
    keepAudio.preload = 'auto';
    keepAudio.setAttribute('playsinline', '');
    keepAudio.setAttribute('aria-hidden', 'true');
    keepAudio.volume = 0.6;
    keepAudio.style.cssText = 'position:fixed;left:-2px;bottom:-2px;width:1px;height:1px;opacity:0;pointer-events:none;';
    keepAudio.src = buildSilentWav();
    document.body.appendChild(keepAudio);
    return keepAudio;
  }

  function startKeepAlive() {
    if (S && S.s && S.s.config.keepAlive === false) return;
    var a = ensureKeepAudio();
    if (a.paused) {
      var pr = a.play();
      if (pr && pr.catch) pr.catch(function () {});
    }
  }

  function keepAlive(on) {
    if (S.s.config) S.s.config.keepAlive = on !== false;
    if (on === false) {
      if (keepAudio) { keepAudio.pause(); }
      return;
    }
    startKeepAlive();
  }

  function keepAliveBoot() {
    if (S.s.config.keepAlive === false) return;
    ['pointerdown', 'touchstart', 'keydown'].forEach(function (ev) {
      document.addEventListener(ev, startKeepAlive, { once: true, passive: true });
    });
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) startKeepAlive();
    });
    window.addEventListener('pageshow', startKeepAlive);
  }

  function notify(title, body, tag) {
    if (!S.s.config.notify) return false;
    if (!('Notification' in window) || Notification.permission !== 'granted') return false;
    var opts = {
      body: String(body || '').slice(0, 90),
      icon: 'assets/icon.svg',
      badge: 'assets/icon.svg',
      tag: tag || 'zika'
    };
    try {
      if (navigator.serviceWorker && navigator.serviceWorker.controller) {
        navigator.serviceWorker.ready.then(function (reg) {
          reg.showNotification(title, opts);
        }).catch(function () {});
      } else {
        var n = new Notification(title, opts);
        n.onclick = function () {
          try { window.focus(); } catch (e) {}
          location.hash = '#chat';
          n.close();
        };
      }
      return true;
    } catch (e) {
      return false;
    }
  }

  function registerSW() {
    if (!('serviceWorker' in navigator) || !navigator.serviceWorker) return;
    if (location.protocol === 'file:') return;
    var hadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', function () {
      if (!hadController) return;
      try {
        if (sessionStorage.getItem('zika.swReload') === '1') return;
        sessionStorage.setItem('zika.swReload', '1');
      } catch (e) {}
      location.reload();
    });
    navigator.serviceWorker.register('sw.js').then(function (reg) {
      if (reg.update) reg.update().catch(function () {});
    }).catch(function () {});
  }

  function boot() {
    S = Z.store;
    U = Z.ui;

    Z.settings.init();
    Z.shell.init();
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

    document.querySelectorAll('.paper-grain').forEach(function (el) { el.remove(); });
    U.paintAvatars();
    U.paintNames();
    S.touchDay();
    bindGlobal();

    if (window.innerWidth < 900) {
      U.$('#composerInput').setAttribute('placeholder', '和 TA 说点什么…');
    }

    route((location.hash && location.hash !== '#home' ? location.hash : '#wechat').replace('#', ''), false);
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

    keepAliveBoot();
    initSplash();
    migrateImages();

    if (Z.img && Z.img.setReadyHandler) {
      var imgRepaintTimer = null;
      Z.img.setReadyHandler(function () {
        clearTimeout(imgRepaintTimer);
        imgRepaintTimer = setTimeout(function () {
          try {
            if (Z.home) Z.home.applyLook();
            if (U.paintAvatars) U.paintAvatars();
            if (current === 'album' && Z.album) Z.album.render();
            if (current === 'moments' && Z.moments) Z.moments.render();
            if (current === 'cards' && Z.library) Z.library.render();
            if (current === 'settings' && Z.settings && Z.settings.paintWalls) Z.settings.paintWalls();
            if (current === 'chat') {
              Z.chat.render();
              Z.chat.scrollDown(true);
              if (Z.chat.refreshStickers) Z.chat.refreshStickers();
            }
          } catch (e) {}
        }, 120);
      });
    }
  }

  function migrateImages() {
    if (!window.caches || !Z.img) return;
    var ready = (navigator.serviceWorker && navigator.serviceWorker.ready)
      ? navigator.serviceWorker.ready.catch(function () {})
      : Promise.resolve();
    ready.then(function () {
      return Z.img.migrate(S.s, function (done, total) {
        if (total > 2 && (done === 1 || done === total)) {
          try { U.toast('正在把图片搬到新家… ' + done + '/' + total); } catch (e) {}
        }
      });
    }).then(function (n) {
      if (!n) return;
      S.save();
      setTimeout(function () {
        if (!navigator.serviceWorker.controller) {
          try {
            if (sessionStorage.getItem('zika.imgReload') !== '1') {
              sessionStorage.setItem('zika.imgReload', '1');
              location.reload();
            }
          } catch (e) {}
          return;
        }
        if (Z.home) Z.home.applyLook();
        if (document.querySelector('#view-moments.is-active') && Z.moments) Z.moments.render();
        if (document.querySelector('#view-album.is-active') && Z.album) Z.album.render();
        U.toast('图片搬家完成');
      }, 600);
    }).catch(function () {});
  }

  Z.app = {
    route: route,
    splash: replaySplash,
    replay: replaySplash,
    tick: tick,
    checkCall: maybeIncomingCall,
    keepAlive: keepAlive,
    notify: notify,
    currentView: function () { return current; }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(window);
