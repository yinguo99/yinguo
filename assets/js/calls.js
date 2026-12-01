/* ============================================================
   calls.js — 通话
   ============================================================ */
(function (global) {
  'use strict';

  var Z = global.Z, S = Z.store, U = Z.ui;
  var stage, stateEl, waveEl, saidEl, listEl, emptyEl, mini, cmTimer;
  var active = null; // {startedAt, timer, talkTimer, cards}
  var minimized = false;

  function init() {
    stage = U.$('#callStage');
    stateEl = U.$('#callState');
    waveEl = U.$('#callWave');
    saidEl = U.$('#callSaid');
    listEl = U.$('#callList');
    emptyEl = U.$('#callsEmpty');

    mini = U.$('#callMini');
    cmTimer = U.$('#cmTimer');

    U.$('#btnCall').addEventListener('click', start);
    U.$('#btnHangup').addEventListener('click', hangup);
    U.$('#btnMinimize').addEventListener('click', minimize);
    U.$('#cmRestore').addEventListener('click', function () {
      restore();
      if (Z.app) Z.app.route('calls');
    });
    U.$('#cmHangup').addEventListener('click', hangup);
    makeDraggable();

    // 波形
    for (var i = 0; i < 15; i++) waveEl.appendChild(U.el('i'));
    render();
  }

  function start() {
    if (active) return;
    if (!S.poolFor('ta').length) { U.toast('TA 还没有字卡，先去字卡库写几张'); return; }
    minimized = false;
    if (mini) mini.hidden = true;
    stage.hidden = false;
    saidEl.innerHTML = '';
    waveEl.classList.add('is-idle');
    stateEl.textContent = '正在接通…';
    stateEl.classList.remove('live');

    active = { startedAt: 0, timer: null, talkTimer: null, cards: [] };

    setTimeout(function () {
      if (!active) return;
      active.startedAt = Date.now();
      stateEl.textContent = '通话中';
      stateEl.classList.add('live');
      waveEl.classList.remove('is-idle');
      active.timer = setInterval(tick, 1000);
      tick();
      saySoon(1400);
      active.talkTimer = setInterval(function () { saySoon(0); }, 11000);
    }, 1400);
  }

  function tick() {
    if (!active || !active.startedAt) return;
    var label = U.dur(Math.floor((Date.now() - active.startedAt) / 1000));
    stateEl.textContent = '通话中 · ' + label;
    if (cmTimer) cmTimer.textContent = label;
  }

  function makeDraggable() {
    if (!mini) return;
    var drag = null;
    mini.addEventListener('pointerdown', function (e) {
      if (e.target.closest('button')) return;
      var r = mini.getBoundingClientRect();
      drag = { dx: e.clientX - r.left, dy: e.clientY - r.top, moved: false };
      mini.style.left = r.left + 'px';
      mini.style.top = r.top + 'px';
      mini.style.right = 'auto';
      mini.style.bottom = 'auto';
      mini.setPointerCapture(e.pointerId);
    });
    mini.addEventListener('pointermove', function (e) {
      if (!drag) return;
      drag.moved = true;
      var w = mini.offsetWidth, h = mini.offsetHeight;
      var x = Math.max(6, Math.min(window.innerWidth - w - 6, e.clientX - drag.dx));
      var y = Math.max(6, Math.min(window.innerHeight - h - 6, e.clientY - drag.dy));
      mini.style.left = x + 'px';
      mini.style.top = y + 'px';
    });
    mini.addEventListener('pointerup', function () { drag = null; });
    mini.addEventListener('pointercancel', function () { drag = null; });
  }

  function minimize() {
    if (!active) return;
    minimized = true;
    stage.hidden = true;
    if (mini) mini.hidden = false;
  }

  function restore() {
    if (!active) return;
    minimized = false;
    if (mini) mini.hidden = true;
    stage.hidden = false;
  }

  function saySoon(delay) {
    if (!active) return;
    setTimeout(function () {
      if (!active) return;
      var c = S.pick('ta');
      if (!c) return;
      active.cards.push({ text: c.text, tag: c.tag });
      var p = U.el('p', '', U.esc(c.text));
      saidEl.appendChild(p);
      saidEl.scrollTop = saidEl.scrollHeight;
    }, delay || 0);
  }

  function hangup() {
    if (!active) return;
    var secs = active.startedAt ? Math.max(1, Math.floor((Date.now() - active.startedAt) / 1000)) : 0;
    clearInterval(active.timer);
    clearInterval(active.talkTimer);
    var cards = active.cards.slice();
    active = null;
    minimized = false;
    stage.hidden = true;
    if (mini) mini.hidden = true;
    waveEl.classList.add('is-idle');

    if (secs > 0) {
      S.s.calls.unshift({ id: S.uid('call'), ts: Date.now(), duration: secs, cards: cards });
      if (S.s.calls.length > 200) S.s.calls = S.s.calls.slice(0, 200);
      S.save();
      render();
      if (Z.home) Z.home.render();
      U.toast('通话结束 · ' + U.dur(secs) + (cards.length ? ' · 留下 ' + cards.length + ' 张卡' : ''));
    } else {
      U.toast('还没接通就挂了');
    }
  }

  function render() {
    if (!listEl) return;
    listEl.innerHTML = '';
    emptyEl.hidden = S.s.calls.length > 0;
    S.s.calls.forEach(function (c) {
      var row = U.el('div', 'call-row');
      row.innerHTML =
        '<span class="call-icon"><svg viewBox="0 0 24 24"><path d="M6.6 3.8 9 6.2c.5.5.6 1.3.1 1.9L7.7 9.9a12 12 0 0 0 6.4 6.4l1.8-1.4c.6-.5 1.4-.4 1.9.1l2.4 2.4c.6.6.6 1.5 0 2.1l-1.3 1.3c-.9.9-2.2 1.2-3.4.8C10.3 19.9 4.1 13.7 2.6 6.5c-.3-1.2 0-2.4.9-3.3l1.3-1.3c.6-.6 1.5-.6 2.1 0z"/></svg></span>' +
        '<div class="call-info"><strong>' + U.dur(c.duration) + ' · ' + U.esc(c.cards.length ? c.cards.length + ' 张卡' : '没有说话') + '</strong>' +
        '<span>' + U.esc(U.fullDate(c.ts)) + '</span></div>' +
        '<div class="call-cards">' + c.cards.slice(-2).map(function (x) {
          return '<em>' + U.esc(x.text) + '</em>';
        }).join('') + '</div>';
      listEl.appendChild(row);
    });
  }

  Z.calls = {
    init: init,
    render: render,
    start: start,
    minimize: minimize,
    restore: restore,
    isMinimized: function () { return !!active && minimized; },
    isBusy: function () { return !!active; }
  };
})(window);
