/* ============================================================
   home.js — 主页（时钟 / 关系卡 / App 图标）与外观应用
   ============================================================ */
(function (global) {
  'use strict';

  var Z = global.Z, S, U, D;
  var clockTimer = null;

  var ICON = {
    chat: '<svg viewBox="0 0 24 24"><path d="M4 6.2h16v9.3H9.6L4.8 19.5v-4H4z"/></svg>',
    letters: '<svg viewBox="0 0 24 24"><rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="m4.5 7.5 7.5 5.6 7.5-5.6"/></svg>',
    moments: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="7.2"/><circle cx="18.2" cy="6" r="1.6" fill="currentColor" stroke="none"/></svg>',
    calls: '<svg viewBox="0 0 24 24"><path d="M6.6 3.8 9 6.2c.5.5.6 1.3.1 1.9L7.7 9.9a12 12 0 0 0 6.4 6.4l1.8-1.4c.6-.5 1.4-.4 1.9.1l2.4 2.4c.6.6.6 1.5 0 2.1l-1.3 1.3c-.9.9-2.2 1.2-3.4.8C10.3 19.9 4.1 13.7 2.6 6.5c-.3-1.2 0-2.4.9-3.3l1.3-1.3c.6-.6 1.5-.6 2.1 0z"/></svg>',
    album: '<svg viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="14" rx="2.5"/><circle cx="8.6" cy="10" r="1.4"/><path d="m4.8 18 5-5 3.8 3.8 2.8-2.8 3.8 3.8"/></svg>',
    capsule: '<svg viewBox="0 0 24 24"><path d="M7.2 3.6h9.6M7.2 20.4h9.6"/><path d="M8.4 3.6v2.8L12 10l3.6-3.6V3.6"/><path d="M8.4 20.4v-2.8L12 14l3.6 3.6v2.8"/></svg>',
    transfer: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.4"/><path d="M9 8.4 12 12.6l3-4.2M9 13.2h6M9 16.2h6"/></svg>',
    decide: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.4"/><path d="M9.6 9.6c0-1.4 1.1-2.2 2.4-2.2 1.4 0 2.4.8 2.4 2 0 1.6-2.4 1.7-2.4 3.6"/><circle cx="12" cy="16.8" r=".9" fill="currentColor" stroke="none"/></svg>',
    survey: '<svg viewBox="0 0 24 24"><rect x="5" y="4.6" width="14" height="15.6" rx="2"/><path d="M9 4.6V3.2h6v1.4M8.6 9h6.8M8.6 12.4h6.8M8.6 15.8h4"/></svg>',
    calendar: '<svg viewBox="0 0 24 24"><rect x="3.6" y="5.4" width="16.8" height="15" rx="2.2"/><path d="M3.6 9.8h16.8M8 3.6v3.4M16 3.6v3.4"/><circle cx="8.6" cy="13.6" r=".9" fill="currentColor" stroke="none"/><circle cx="12" cy="13.6" r=".9" fill="currentColor" stroke="none"/><circle cx="15.4" cy="17" r=".9" fill="currentColor" stroke="none"/></svg>'
  };

  var APPS = [
    { id: 'chat', name: '聊天', icon: ICON.chat, type: 'view', target: 'chat', badge: 'chat' },
    { id: 'letters', name: '信箱', icon: ICON.letters, type: 'view', target: 'letters', badge: 'letters' },
    { id: 'moments', name: '朋友圈', icon: ICON.moments, type: 'view', target: 'moments', badge: 'moments' },
    { id: 'calls', name: '通话', icon: ICON.calls, type: 'view', target: 'calls' },
    { id: 'album', name: '相册', icon: ICON.album, type: 'view', target: 'album' },
    { id: 'calendar', name: '日历', icon: ICON.calendar, type: 'view', target: 'calendar' },
    { id: 'decide', name: '做决定', icon: ICON.decide, type: 'action', action: 'decide' },
    { id: 'survey', name: '问卷', icon: ICON.survey, type: 'action', action: 'survey' }
  ];

  var PER_PAGE = 8;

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
    U.$('#homeDailyBtn').addEventListener('click', function () {
      if (!(S.s.config.dailyLines || []).filter(function (x) { return String(x).trim(); }).length) {
        if (Z.settings && Z.settings.openLook) Z.settings.openLook();
        else U.toast('去设置 → 美化里加一句');
        return;
      }
      var q = S.dailyQuote(true);
      U.$('#homeDaily').textContent = q;
      U.$('#dailyQuote').textContent = q;
    });
    var pages = U.$('#appPages');
    if (pages) pages.addEventListener('scroll', function () {
      clearTimeout(pages.__t);
      pages.__t = setTimeout(syncDots, 80);
    }, { passive: true });

    U.$('#appPages').addEventListener('click', function (e) {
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
    U.$('#homeStatus').textContent = S.s.profile.ta.sub || '在线';
    U.$('#homeStats').innerHTML =
      stat(S.s.messages.length, '消息') +
      stat(S.s.letters.length, '信件') +
      stat(S.s.calls.length, '通话') +
      stat(days, '天数');

    var q = S.dailyQuote(false);
    var empty = !q;
    q = q || '点这里，写一句今天想看到的话';
    U.$('#homeDaily').textContent = q;
    U.$('#dailyQuote').textContent = q;
    U.$('#homeDailyBtn').classList.toggle('is-empty', empty);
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
    var box = U.$('#appPages');
    if (!box) return;
    box.innerHTML = '';
    var pages = [];
    for (var i = 0; i < APPS.length; i += PER_PAGE) pages.push(APPS.slice(i, i + PER_PAGE));

    pages.forEach(function (list) {
      var page = U.el('div', 'app-page');
      list.forEach(function (a) {
        var b = U.el('button', 'app-tile');
        b.dataset.app = a.id;
        b.innerHTML =
          '<span class="app-ico">' + a.icon + '<i class="app-badge" data-badge="' + (a.badge || '') + '"></i></span>' +
          '<span class="app-name">' + a.name + '</span>';
        page.appendChild(b);
      });
      box.appendChild(page);
    });

    renderDots(pages.length);
    requestAnimationFrame(syncDots);
  }

  function renderDots(n) {
    var dots = U.$('#appDots');
    if (!dots) return;
    dots.innerHTML = '';
    if (n < 2) { dots.hidden = true; return; }
    dots.hidden = false;
    for (var i = 0; i < n; i++) {
      var d = U.el('button', 'app-dot');
      d.dataset.page = i;
      d.addEventListener('click', function () {
        var idx = Number(this.dataset.page) || 0;
        var box = U.$('#appPages');
        box.scrollTo({ left: idx * box.clientWidth, behavior: 'smooth' });
      });
      dots.appendChild(d);
    }
  }

  function syncDots() {
    var box = U.$('#appPages');
    var dots = U.$('#appDots');
    if (!box || !dots) return;
    var idx = Math.round(box.scrollLeft / Math.max(1, box.clientWidth));
    U.$$('.app-dot', dots).forEach(function (d, i) {
      d.classList.toggle('is-active', i === idx);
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

  function mixHex(hex, to, amt) {
    var a = hexToRgb(hex), b = hexToRgb(to);
    return '#' + [0, 1, 2].map(function (i) {
      var v = Math.round(a[i] + (b[i] - a[i]) * amt);
      return (v < 16 ? '0' : '') + v.toString(16);
    }).join('');
  }

  function rgbaHex(hex, a) {
    var c = hexToRgb(hex);
    return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')';
  }

  function applyCustomColors() {
    var root = document.documentElement, c = S.s.config;
    ['--paper', '--paper-2', '--paper-3', '--paper-4', '--kraft',
      '--ink', '--ink-soft', '--ink-faint', '--line', '--line-soft',
      '--bar-hi', '--bar-lo', '--composer-hi', '--composer-lo',
      '--rail-hi', '--rail-lo', '--bubble-ink', '--ts-color'].forEach(function (k) {
      root.style.removeProperty(k);
    });

    var baseInk = getComputedStyle(document.documentElement).getPropertyValue('--ink').trim();
    root.style.setProperty('--bubble-ink', baseInk);
    if (c.tsColor) root.style.setProperty('--ts-color', c.tsColor);
    if (!c.customOn) return;

    var p = c.customPaper || '#fffaf1';
    var ink = c.customInk || '#3c342c';
    root.style.setProperty('--paper', p);
    root.style.setProperty('--paper-2', mixHex(p, '#ffffff', .55));
    root.style.setProperty('--paper-3', mixHex(p, '#000000', .05));
    root.style.setProperty('--paper-4', mixHex(p, '#000000', .10));
    root.style.setProperty('--kraft', mixHex(p, '#000000', .06));
    root.style.setProperty('--ink', ink);
    root.style.setProperty('--ink-soft', rgbaHex(ink, .68));
    root.style.setProperty('--ink-faint', rgbaHex(ink, .48));
    root.style.setProperty('--line', rgbaHex(ink, .16));
    root.style.setProperty('--line-soft', rgbaHex(ink, .08));
    root.style.setProperty('--bar-hi', rgbaHex(p, .92));
    root.style.setProperty('--bar-lo', rgbaHex(p, .66));
    root.style.setProperty('--composer-hi', rgbaHex(p, .55));
    root.style.setProperty('--composer-lo', rgbaHex(p, .97));
    root.style.setProperty('--rail-hi', rgbaHex(p, .55));
    root.style.setProperty('--rail-lo', rgbaHex(p, .25));
  }

  function applyLook() {
    applyCustomColors();
    applyAccent();
    applyWalls();
    applyMaterial();
    applyBubbleCss();
  }

  function applyAccent() {
    var accentHex = (S.s.config.customOn && S.s.config.customAccent)
      ? S.s.config.customAccent
      : (S.s.config.accent || '#c47a6e');
    var accent = hexToRgb(accentHex);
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
    var fit = c.wallFit === 'cover' ? 'cover' : 'contain';
    var size = fit + ' center no-repeat';

    var hw = (Z.img && Z.img.url) ? Z.img.url(c.homeWall) : c.homeWall;
    var cw = (Z.img && Z.img.url) ? Z.img.url(c.chatWall) : c.chatWall;
    [['#view-home', hw], ['#view-cards', hw], ['#view-settings', hw], ['#chatScroll', cw],
      ['#view-wechat', hw], ['#view-contacts', hw], ['#view-discover', hw], ['#view-me', hw]].forEach(function (pair) {
      var el = U.$(pair[0]);
      if (!el) return;
      if (pair[1]) {
        el.style.backgroundImage = 'linear-gradient(' + veil + ',' + veil + '), url("' + pair[1] + '")';
        el.style.backgroundSize = '100% 100%, ' + fit;
        el.style.backgroundRepeat = 'no-repeat';
        el.style.backgroundPosition = 'center';
        el.style.backgroundColor = rgbCss(paper);
      } else {
        el.style.backgroundImage = '';
        el.style.backgroundSize = '';
        el.style.backgroundColor = '';
      }
    });

    var card = U.$('.home-card');
    if (card) {
      card.classList.toggle('has-image', !!c.cardImage);
      card.classList.toggle('has-bg', !!c.cardBg);
      card.style.background = '';
      card.style.backgroundImage = '';
      card.style.backgroundColor = '';
      if (c.cardImage) {
        var ci = (Z.img && Z.img.url) ? Z.img.url(c.cardImage) : c.cardImage;
        card.style.backgroundImage = ci ? 'linear-gradient(rgba(255,250,241,.35),rgba(255,250,241,.35)), url("' + ci + '")' : '';
        card.style.backgroundSize = 'cover';
        card.style.backgroundPosition = 'center';
      } else if (c.cardBg) {
        card.style.backgroundColor = c.cardBg;
      }
    }
  }

  function applyMaterial() {
    var m = S.s.config.material === 'ins' ? 'glass' : (S.s.config.material || 'paper');
    S.s.config.material = m;
    document.body.classList.toggle('material-frost', m === 'frost');
    document.body.classList.toggle('material-glass', m === 'glass');
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.content = (m === 'frost' || m === 'glass')
        ? (S.s.theme === 'night' ? '#1b1d23' : '#eef1f5')
        : (S.s.theme === 'night' ? '#1c1e23' : '#f7f2e9');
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
    document.body.classList.toggle('has-custom-bubbles', !!css.trim());
  }

  Z.home = {
    init: init,
    render: render,
    renderBadges: renderBadges,
    applyLook: applyLook,
    applyAccent: applyAccent,
    applyWalls: applyWalls,
    applyMaterial: applyMaterial,
    applyBubbleCss: applyBubbleCss,
    PAPER: PAPER,
    refreshStatus: function () {
      if (Number(S.s.config.statusEvery) < 0) return;
      S.randomStatus();
      render();
    }
  };
})(window);
