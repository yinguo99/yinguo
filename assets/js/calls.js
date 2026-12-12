/* ============================================================
   calls.js — 通话（装饰 / 可聊天）
   ============================================================ */
(function (global) {
  'use strict';

  var Z = global.Z, S = Z.store, U = Z.ui;
  var idle, live, hero, stateEl, waveEl, chatEl, composer, input,
    listEl, emptyEl, mini, cmTimer;
  var active = null;
  var minimized = false;

  function init() {
    idle = U.$('#callIdle');
    live = U.$('#callLive');
    hero = U.$('#callHero');
    stateEl = U.$('#callState');
    waveEl = U.$('#callWave');
    chatEl = U.$('#callChat');
    composer = U.$('#callComposer');
    input = U.$('#callInput');
    listEl = U.$('#callList');
    emptyEl = U.$('#callsEmpty');
    mini = U.$('#callMini');
    cmTimer = U.$('#cmTimer');

    U.$('#btnCall').addEventListener('click', start);
    U.$('#btnHangup').addEventListener('click', hangup);
    U.$('#btnHangupBig').addEventListener('click', hangup);
    U.$('#btnMinimize').addEventListener('click', minimize);
    U.$('#callMute').addEventListener('click', function () { this.classList.toggle('is-on'); });
    U.$('#callSpeaker').addEventListener('click', function () { this.classList.toggle('is-on'); });
    U.$('#cmRestore').addEventListener('click', restore);
    U.$('#cmHangup').addEventListener('click', hangup);
    U.$('#callSend').addEventListener('click', sendCallMessage);
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); sendCallMessage(); }
    });

    makeDraggable();
    for (var i = 0; i < 15; i++) waveEl.appendChild(U.el('i'));
    render();
  }

  function callChatEnabled() {
    return S.s.config.callChat === true;
  }

  function start() {
    if (active) return;
    if (!S.poolFor('ta').length) { U.toast('TA 还没有字卡，先去字卡库写几张'); return; }
    minimized = false;
    if (mini) mini.hidden = true;

    document.body.classList.add('in-call');
    idle.hidden = true;
    live.hidden = false;
    chatEl.innerHTML = '';
    input.value = '';
    var chat = callChatEnabled();
    live.classList.toggle('is-chat', chat);
    composer.hidden = !chat;
    hero.classList.toggle('is-chat', chat);

    waveEl.classList.add('is-idle');
    stateEl.textContent = '正在接通…';
    stateEl.classList.remove('live');

    active = { startedAt: 0, timer: null, cards: [], chat: chat };

    setTimeout(function () {
      if (!active) return;
      active.startedAt = Date.now();
      stateEl.textContent = '通话中';
      stateEl.classList.add('live');
      waveEl.classList.remove('is-idle');
      active.timer = setInterval(tick, 1000);
      tick();
      if (chat) { input.focus(); }
    }, 1200);
  }

  function tick() {
    if (!active || !active.startedAt) return;
    var label = U.dur(Math.floor((Date.now() - active.startedAt) / 1000));
    stateEl.textContent = '通话中 · ' + label;
    if (cmTimer) cmTimer.textContent = label;
  }

  function sendCallMessage() {
    if (!active || !active.chat) return;
    var text = input.value.trim();
    if (!text) return;
    input.value = '';
    appendBubble('me', text);
    setTimeout(function () {
      if (!active) return;
      var card = S.pick('ta');
      if (!card) return;
      active.cards.push({ text: card.text, tag: card.tag });
      appendBubble('ta', card.text, card.tag);
    }, 700 + Math.random() * 700);
  }

  function appendBubble(role, text, tag) {
    var row = U.el('div', 'call-row-msg ' + (role === 'me' ? 'me' : 'ta'));
    var av = U.el('span', 'avatar');
    av.setAttribute('data-avatar', role === 'me' ? 'me' : 'ta');
    av.style.backgroundImage = 'url("' + U.avatarFor(role === 'me' ? 'me' : 'ta') + '")';
    var b = U.el('div', 'bubble');
    b.innerHTML = '<span class="bubble-text">' + U.esc(text) + '</span>';
    if (tag) b.style.borderColor = 'var(--line)';
    row.appendChild(av);
    row.appendChild(b);
    chatEl.appendChild(row);
    chatEl.scrollTop = chatEl.scrollHeight;
  }

  function hangup() {
    if (!active) return;
    var secs = active.startedAt ? Math.max(1, Math.floor((Date.now() - active.startedAt) / 1000)) : 0;
    clearInterval(active.timer);
    var cards = active.cards.slice();
    active = null;
    minimized = false;
    document.body.classList.remove('in-call');
    live.hidden = true;
    idle.hidden = false;
    if (mini) mini.hidden = true;
    waveEl.classList.add('is-idle');

    if (secs > 0) {
      S.s.calls.unshift({ id: S.uid('call'), ts: Date.now(), duration: secs, cards: cards });
      if (S.s.calls.length > 200) S.s.calls = S.s.calls.slice(0, 200);
      S.save();
      S.addMessage({ role: 'sys', kind: 'call', text: '通话 ' + U.dur(secs) });
      render();
      if (Z.home) Z.home.render();
      if (U.$('#view-chat').classList.contains('is-active') && Z.chat) Z.chat.render();
      U.toast('通话结束 · ' + U.dur(secs) + (cards.length ? ' · 留下 ' + cards.length + ' 张卡' : ''));
    } else {
      U.toast('还没接通就挂了');
    }
  }

  function minimize() {
    if (!active) return;
    minimized = true;
    document.body.classList.remove('in-call');
    live.hidden = true;
    if (mini) mini.hidden = false;
    if (Z.app) Z.app.route('chat');
  }

  function restore() {
    if (!active) return;
    if (Z.app) Z.app.route('calls');
    minimized = false;
    document.body.classList.add('in-call');
    if (mini) mini.hidden = true;
    live.hidden = false;
    idle.hidden = true;
  }

  function makeDraggable() {
    if (!mini) return;
    var drag = null;
    mini.addEventListener('pointerdown', function (e) {
      if (e.target.closest('button')) return;
      var r = mini.getBoundingClientRect();
      drag = { dx: e.clientX - r.left, dy: e.clientY - r.top };
      mini.style.left = r.left + 'px';
      mini.style.top = r.top + 'px';
      mini.style.right = 'auto';
      mini.style.bottom = 'auto';
      mini.setPointerCapture(e.pointerId);
    });
    mini.addEventListener('pointermove', function (e) {
      if (!drag) return;
      var w = mini.offsetWidth, h = mini.offsetHeight;
      var x = Math.max(6, Math.min(window.innerWidth - w - 6, e.clientX - drag.dx));
      var y = Math.max(6, Math.min(window.innerHeight - h - 6, e.clientY - drag.dy));
      mini.style.left = x + 'px';
      mini.style.top = y + 'px';
    });
    mini.addEventListener('pointerup', function () { drag = null; });
    mini.addEventListener('pointercancel', function () { drag = null; });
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
