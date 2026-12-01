/* ============================================================
   home.js — 主页（时钟 / 关系卡 / App 图标）与外观应用
   ============================================================ */
(function (global) {
  'use strict';

  var Z = global.Z, S, U, D;
  var clockTimer = null;

  var APPS = [
    { id: 'chat', name: '聊天', icon: '💬', type: 'view', target: 'chat', badge: 'chat' },
    { id: 'letters', name: '信箱', icon: '✉️', type: 'view', target: 'letters', badge: 'letters' },
    { id: 'moments', name: '朋友圈', icon: '🌙', type: 'view', target: 'moments', badge: 'moments' },
    { id: 'calls', name: '通话', icon: '📞', type: 'view', target: 'calls' },
    { id: 'album', name: '相册', icon: '🖼️', type: 'view', target: 'album' },
    { id: 'capsule', name: '时间胶囊', icon: '⏳', type: 'view', target: 'capsule' },
    { id: 'transfer', name: '转账', icon: '🧧', type: 'action', action: 'transfer' },
    { id: 'decide', name: '做决定', icon: '🎲', type: 'action', action: 'decide' },
    { id: 'survey', name: '问卷', icon: '📋', type: 'action', action: 'survey' }
  ];

  var PAPER = {
    cream: [247, 240, 226],
    rose: [249, 239, 233],
    night: [34, 29, 25]
  };

  function init() {
    S = Z.store;
    U = Z.ui;
    D = Z.DATA;

    bind();
    render();
    tick();
    clearInterval(clockTimer);
    clockTimer = setInterval(tick, 5000);
    applyLook();
  }

  function bind() {
    U.$('#btnRerollDaily').addEventListener('click', function () {
      var q = S.dailyQuote(true);
      U.$('#homeDaily').textContent = q;
      U.$('#dailyQuote').textContent = q;
    });
    U.$('#appGrid').addEventListener('click', function (e) {
      var tile = e.target.closest('[data-app]');
      if (!tile) return;
      var app = APPS.filter(function (a) { return a.id === tile.dataset.app; })[0];
      if (!app) return;
      if (app.type === 'view') Z.app.route(app.target);
      else if (app.action === 'transfer' && Z.chat.openTransfer) Z.chat.openTransfer();
      else if (app.action === 'decide' && Z.tools) Z.tools.open('decide');
      else if (app.action === 'survey' && Z.tools) Z.tools.open('survey');
    });
  }

  function tick() {
    var now = new Date();
    var hh = ('0' + now.getHours()).slice(-2);
    var mm = ('0' + now.getMinutes()).slice(-2);
    var el = U.$('#homeTime');
    if (el) el.textContent = hh + ':' + mm;
    var d = U.$('#homeDate');
    if (d) d.textContent = (now.getMonth() + 1) + '月' + now.getDate() + '日 · ' + U.dayLabel(now.getTime()).split(' · ')[1];
  }

  function render() {
    if (!S) return;
    var ta = S.s.profile.ta.name || 'TA';
    var days = S.daysTogether();

    U.$('#homeSince').textContent = '相遇于 ' + String(S.s.profile.since || '').replace(/-/g, '.');
    U.$('#homeTitle').textContent = '和 ' + ta + ' 的第 ' + days + ' 天';
    U.$('#homeStats').innerHTML =
      stat(S.s.messages.length, '消息') +
      stat(S.s.letters.length, '信件') +
      stat(S.s.calls.length, '通话') +
      stat(days, '天数');

    var q = S.dailyQuote(false);
    U.$('#homeDaily').textContent = q;
    U.$('#dailyQuote').textContent = q;
    U.$('#meSub').textContent = '第 ' + days + ' 天';
    U.$('#taSub').textContent = S.s.profile.ta.sub || '在线 · 想你了';
    U.$('#topbarSub').textContent = S.s.profile.ta.sub || '今天也在等你说话';

    renderApps();
    renderBadges();
  }

  function stat(n, label) {
    return '<div class="home-stat"><strong>' + n + '</strong><span>' + label + '</span></div>';
  }

  function renderApps() {
    var grid = U.$('#appGrid');
    grid.innerHTML = '';
    APPS.forEach(function (a) {
      var b = U.el('button', 'app-tile');
      b.dataset.app = a.id;
      b.innerHTML =
        '<span class="app-ico">' + a.icon + '<i class="app-badge" data-badge="' + (a.badge || '') + '"></i></span>' +
        '<span class="app-name">' + a.name + '</span>';
      grid.appendChild(b);
    });
  }

  function renderBadges() {
    var chatN = S.s.chatUnread || 0;
    var letterN = S.s.letters.filter(function (l) { return !l.read; }).length;
    var seen = S.s.momentSeen || 0;
    var momentN = S.s.moments.filter(function (m) { return m.role === 'ta' && m.ts > seen; }).length;

    setBadge('chat', chatN);
    setBadge('letters', letterN);
    setBadge('moments', momentN);

    var bc = U.$('#badgeChat');
    if (bc) bc.textContent = chatN ? String(chatN) : '';
    var bl = U.$('#badgeLetters');
    if (bl) bl.textContent = letterN ? String(letterN) : '';
    var bm = U.$('#badgeMoments');
    if (bm) bm.textContent = momentN ? String(momentN) : '';
    var cards = S.s.cards.filter(function (c) { return c.owner === 'ta'; }).length;
    var bcard = U.$('#badgeCards');
    if (bcard) bcard.textContent = cards ? String(cards) : '';
  }

  function setBadge(app, n) {
    var el = U.$('.app-tile[data-app="' + app + '"] .app-badge');
    if (el) el.textContent = n ? String(n) : '';
  }

  /* ---------------- 外观：壁纸 / 主题色 / 气泡 CSS ---------------- */
  function hexToRgb(h) {
    h = String(h || '#c47a6e').replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var n = parseInt(h, 16);
    if (isNaN(n)) return [196, 122, 110];
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function rgbCss(c, a) {
    return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + (a == null ? 1 : a) + ')';
  }

  function shade(c, f) {
    return [Math.round(c[0] * f), Math.round(c[1] * f), Math.round(c[2] * f)];
  }

  function mix(a, b, t) {
    return [
      Math.round(a[0] * (1 - t) + b[0] * t),
      Math.round(a[1] * (1 - t) + b[1] * t),
      Math.round(a[2] * (1 - t) + b[2] * t)
    ];
  }

  function applyLook() {
    applyAccent();
    applyWalls();
    applyBubbleCss();
  }

  function applyAccent() {
    var accent = hexToRgb(S.s.config.accent || '#c47a6e');
    var paper = PAPER[S.s.theme] || PAPER.cream;
    var root = document.documentElement.style;
    root.setProperty('--accent', rgbCss(accent));
    root.setProperty('--accent-2', rgbCss(shade(accent, 0.84)));
    root.setProperty('--accent-soft', rgbCss(mix(accent, paper, 0.86)));
  }

  function applyWalls() {
    var c = S.s.config;
    var paper = PAPER[S.s.theme] || PAPER.cream;
    var a = Math.max(0, Math.min(80, Number(c.wallDim) || 0)) / 100;
    var veil = rgbCss(paper, a);

    var home = U.$('#view-home');
    if (home) {
      home.style.backgroundImage = c.homeWall
        ? 'linear-gradient(' + veil + ',' + veil + '), url("' + c.homeWall + '")'
        : '';
    }
    var chat = U.$('#chatScroll');
    if (chat) {
      chat.style.backgroundImage = c.chatWall
        ? 'linear-gradient(' + veil + ',' + veil + '), url("' + c.chatWall + '")'
        : '';
    }
  }

  function applyBubbleCss() {
    var style = document.getElementById('customBubbleCss');
    if (!style) {
      style = document.createElement('style');
      style.id = 'customBubbleCss';
      document.head.appendChild(style);
    }
    var css = String(S.s.config.bubbleCss || '');
    style.textContent = css.replace(/<\/style/gi, '<\\/style');
  }

  Z.home = {
    init: init,
    render: render,
    renderBadges: renderBadges,
    applyLook: applyLook,
    applyAccent: applyAccent,
    applyWalls: applyWalls,
    applyBubbleCss: applyBubbleCss,
    PAPER: PAPER
  };
})(window);
