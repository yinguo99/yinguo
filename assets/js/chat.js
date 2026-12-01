/* ============================================================
   chat.js — 聊天主界面
   ============================================================ */
(function (global) {
  'use strict';

  var Z = global.Z, S = Z.store, U = Z.ui, D = Z.DATA;
  var scroller, list, input, btnSend, tray, picker;
  var nodes = {};
  var typingNode = null;
  var busy = false;
  var lastDay = '';

  function init() {
    scroller = U.$('#chatScroll');
    list = U.$('#chatList');
    input = U.$('#composerInput');
    btnSend = U.$('#btnSend');
    tray = U.$('#stickerTray');
    picker = U.$('#cardPicker');

    render();
    buildTray();

    btnSend.addEventListener('click', sendFromInput);
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
        e.preventDefault();
        sendFromInput();
      }
    });
    input.addEventListener('input', autoGrow);

    U.$('#btnDraw').addEventListener('click', function () {
      hidePanels();
      if (busy) return;
      drawReply(true);
    });

    U.$('#btnPick').addEventListener('click', function () {
      var on = picker.hidden;
      hidePanels();
      if (on) {
        openPickerForMe();
        U.$('#btnPick').classList.add('is-on');
      }
    });

    U.$('#btnTray').addEventListener('click', function () {
      var on = tray.hidden;
      hidePanels();
      tray.hidden = !on;
      U.$('#btnTray').classList.toggle('is-on', on);
      if (on) scrollDown(true);
    });

    scroller.addEventListener('click', onListClick);
    U.$('#chatList').addEventListener('click', onStarterClick);

    // 让 TA 说一句（抽卡机）
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') hidePanels();
    });
    scroller.addEventListener('scroll', function () { hidePanels(); }, { passive: true });
  }

  function buildTray() {
    tray.innerHTML = '';
    D.stickers.forEach(function (s) {
      var b = U.el('button', 'sticker-item', U.esc(s));
      b.addEventListener('click', function () {
        hidePanels();
        var msg = S.addMessage({ role: 'ta', kind: 'sticker', text: s, tag: '' });
        append(msg);
        scrollDown();
      });
      tray.appendChild(b);
    });
  }

  function hidePanels() {
    tray.hidden = true;
    picker.hidden = true;
    U.$('#btnTray').classList.remove('is-on');
    var bp = U.$('#btnPick');
    if (bp) bp.classList.remove('is-on');
  }

  function autoGrow() {
    input.style.height = 'auto';
    input.style.height = Math.min(132, input.scrollHeight) + 'px';
  }

  /* ---------------- 渲染 ---------------- */
  function render() {
    list.innerHTML = '';
    nodes = {};
    typingNode = null;
    lastDay = '';
    var msgs = S.s.messages;
    list.classList.toggle('is-empty', !msgs.length);
    if (!msgs.length) {
      list.appendChild(emptyState());
      return;
    }
    msgs.forEach(function (m) {
      append(m, false);
    });
    applyRuns();
    scrollDown(true);
  }

  function emptyState() {
    var wrap = U.el('div', 'chat-empty');
    var hasCards = S.poolFor('ta').length > 0;
    wrap.innerHTML =
      '<span class="seal">字</span>' +
      '<h2>' + U.esc(S.s.profile.ta.name) + ' 在这里</h2>' +
      '<p>' + (hasCards
        ? '说一句话，' + U.esc(S.s.profile.ta.name) + '会从你的字卡池里抽一张回你。<br />没有 AI，没有联网——所有的话都留在这台设备里。'
        : '先给' + U.esc(S.s.profile.ta.name) + '准备几句话吧。<br />字卡库现在是空的，TA 还没有能说的句子。') + '</p>' +
      '<div class="starter">' + D.starters.map(function (s) {
        return '<button class="chip-btn" data-starter="' + U.esc(s) + '">' + U.esc(s) + '</button>';
      }).join('') + (hasCards ? '' : '<button class="chip-btn" data-go-cards>＋ 去写字卡</button>') + '</div>';

    var go = wrap.querySelector('[data-go-cards]');
    if (go) go.addEventListener('click', function () { Z.app.route('cards'); Z.library.openEditor(null, 'ta'); });
    return wrap;
  }

  /* TA 字卡池为空时的提示气泡 */
  function showPoolNote() {
    var old = document.getElementById('poolNote');
    if (old) old.remove();
    var wrap = U.el('div', 'msg ta');
    wrap.id = 'poolNote';
    wrap.appendChild(avatarNode('ta'));
    var stack = U.el('div', 'msg-stack');
    var b = U.el('div', 'bubble pool-note');
    b.innerHTML =
      '<p class="pool-title">我还没有字卡。</p>' +
      '<p class="pool-sub">去字卡库写几张，或者先载入预设卡包——我才说得出话。</p>' +
      '<div class="pool-actions">' +
      '<button class="mini-btn" data-goto-cards>去字卡库</button>' +
      '<button class="mini-btn" data-load-preset>载入预设卡包</button>' +
      '</div>';
    stack.appendChild(b);
    wrap.appendChild(stack);
    list.appendChild(wrap);
    scrollDown();

    b.querySelector('[data-goto-cards]').addEventListener('click', function () {
      Z.app.route('cards');
      Z.library.openEditor(null, 'ta');
    });
    b.querySelector('[data-load-preset]').addEventListener('click', function () {
      var n = S.loadPresetPack('ta');
      if (!n) { U.toast('预设卡包已经在里面了'); return; }
      wrap.remove();
      Z.library.render();
      U.toast('载入了 ' + n + ' 张预设卡');
      drawReply(true);
    });
  }

  function daySep(ts) {
    var d = U.el('div', 'day-sep', U.esc(U.dayLabel(ts)));
    return d;
  }

  function avatarNode(role) {
    var a = U.el('span', 'avatar avatar-sm');
    a.setAttribute('data-avatar', role === 'me' ? 'me' : 'ta');
    a.style.backgroundImage = 'url("' + U.avatarFor(role === 'me' ? 'me' : 'ta') + '")';
    return a;
  }

  function append(m, animate) {
    var empty = list.querySelector('.chat-empty');
    if (empty) { empty.remove(); list.classList.remove('is-empty'); }

    var k = S.dayKey(m.ts);
    if (lastDay !== k) {
      list.appendChild(daySep(m.ts));
      lastDay = k;
    }

    var wrap = U.el('div', 'msg ' + (m.role === 'me' ? 'me' : 'ta'));
    if (animate === false) wrap.style.animation = 'none';
    wrap.dataset.id = m.id;
    wrap.dataset.role = m.role;
    wrap.dataset.kind = m.kind || 'text';
    wrap.dataset.day = S.dayKey(m.ts);
    wrap.appendChild(avatarNode(m.role));

    var stack = U.el('div', 'msg-stack');
    var bubble;

    if (m.kind === 'card') {
      bubble = U.el('div', 'bubble bubble-card');
      if (!animate) bubble.style.animation = 'none';
      bubble.innerHTML =
        '<div class="card-top"><span>' + (m.role === 'me' ? '我抽的' : '字卡') + '</span>' +
        '<span class="card-tag">' + U.esc(m.tag || '其他') + '</span></div>' +
        '<div class="card-body"><p class="bubble-text">' + U.esc(m.text) + '</p></div>' +
        '<div class="card-foot">' +
        '<button class="mini-btn" data-act="fav" title="收藏">' + starIcon() + ' 收藏</button>' +
        (m.role === 'ta' ? '<button class="mini-btn" data-act="redraw" title="换一张">↻ 重抽</button>' : '') +
        '<button class="mini-btn" data-act="del" title="删掉">删掉</button>' +
        '</div>';
    } else if (m.kind === 'sticker') {
      bubble = U.el('div', 'bubble');
      bubble.style.background = 'transparent';
      bubble.style.border = '0';
      bubble.style.boxShadow = 'none';
      bubble.style.fontSize = '24px';
      bubble.style.padding = '2px 4px';
      bubble.innerHTML = '<span class="bubble-text" style="font-size:26px">' + U.esc(m.text) + '</span>';
    } else {
      bubble = U.el('div', 'bubble');
      bubble.innerHTML = '<span class="bubble-text">' + U.esc(m.text) + '</span>';
    }

    stack.appendChild(bubble);
    var time = U.el('span', 'bubble-time', U.hhmm(m.ts));
    stack.appendChild(time);
    wrap.appendChild(stack);
    list.appendChild(wrap);
    nodes[m.id] = wrap;

    if (m.kind === 'card' && S.isFav('card:' + m.text)) markFav(wrap, true);
    applyRuns();
    return wrap;
  }

  function starIcon(filled) {
    return '<svg viewBox="0 0 24 24" aria-hidden="true" style="width:13px;height:13px;' +
      (filled ? 'fill:currentColor' : '') + '"><path d="M12 3.6 14.7 9l6 .9-4.3 4.2 1 5.9L12 17.2 6.6 20l1-5.9L3.3 9.9l6-.9z"/></svg>';
  }

  function applyRuns() {
    var msgs = S.s.messages;
    msgs.forEach(function (m, i) {
      var node = nodes[m.id];
      if (!node) return;
      var next = msgs[i + 1];
      var hide = next && next.role === m.role;
      node.classList.toggle('no-avatar', !!hide);
    });
  }

  function markFav(node, on) {
    var b = node.querySelector('[data-act="fav"]');
    if (!b) return;
    b.classList.toggle('is-on', !!on);
    b.innerHTML = starIcon(!!on) + (on ? ' 已收藏' : ' 收藏');
  }

  function scrollDown(instant) {
    requestAnimationFrame(function () {
      scroller.scrollTo({ top: scroller.scrollHeight, behavior: instant ? 'auto' : 'smooth' });
    });
  }

  /* ---------------- 发送 ---------------- */
  function sendFromInput() {
    var text = input.value.trim();
    if (!text) { input.focus(); return; }
    input.value = '';
    autoGrow();
    var msg = S.addMessage({ role: 'me', kind: 'text', text: text });
    append(msg);
    scrollDown();
    if (Z.us) Z.us.paintHead();
    if (!busy) setTimeout(function () { drawReply(); }, 380);
  }

  function drawReply(immediate) {
    if (busy) return;
    var pool = S.poolFor('ta');
    if (!pool.length) {
      showPoolNote();
      return;
    }
    busy = true;
    showTyping();
    var wait = immediate ? 260 : 620 + Math.random() * 700;
    setTimeout(function () {
      hideTyping();
      var card = S.pick('ta');
      if (!card) { busy = false; return; }
      var msg = S.addMessage({ role: 'ta', kind: 'card', text: card.text, tag: card.tag, cardId: card.id });
      append(msg);
      scrollDown();
      if (Z.us) Z.us.paintHead();
      busy = false;
    }, wait);
  }

  function showTyping() {
    if (typingNode) return;
    var wrap = U.el('div', 'msg ta');
    wrap.appendChild(avatarNode('ta'));
    var stack = U.el('div', 'msg-stack');
    var b = U.el('div', 'bubble typing-bubble');
    b.innerHTML = '<i></i><i></i><i></i>';
    stack.appendChild(b);
    var hint = U.el('span', 'typing-hint', U.esc(S.s.profile.ta.name) + ' 正在挑一张字卡…');
    stack.appendChild(hint);
    wrap.appendChild(stack);
    list.appendChild(wrap);
    typingNode = wrap;
    scrollDown();
  }

  function hideTyping() {
    if (typingNode) { typingNode.remove(); typingNode = null; }
  }

  /* ---------------- 交互 ---------------- */
  function onStarterClick(e) {
    var b = e.target.closest('[data-starter]');
    if (b) {
      input.value = b.getAttribute('data-starter');
      input.focus();
      autoGrow();
    }
  }

  function onListClick(e) {
    var btn = e.target.closest('[data-act]');
    if (!btn) return;
    var wrap = btn.closest('.msg');
    var id = wrap.dataset.id;
    var msg = S.s.messages.find(function (m) { return m.id === id; });
    if (!msg) return;
    var act = btn.dataset.act;

    if (act === 'fav') {
      var on = S.toggleFav({ key: 'card:' + msg.text, text: msg.text, tag: msg.tag, kind: 'card' });
      markFav(wrap, on);
      U.toast(on ? '收进收藏夹了' : '取消收藏');
    }
    if (act === 'redraw') {
      var card = S.pick('ta');
      if (!card) return;
      msg.text = card.text;
      msg.tag = card.tag;
      msg.cardId = card.id;
      S.save();
      var bubble = wrap.querySelector('.bubble-card');
      bubble.querySelector('.card-tag').textContent = card.tag;
      bubble.querySelector('.bubble-text').textContent = card.text;
      bubble.style.animation = 'none';
      void bubble.offsetWidth;
      bubble.style.animation = '';
      markFav(wrap, S.isFav('card:' + card.text));
      U.toast('换了一张');
    }
    if (act === 'del') {
      S.removeMessage(id);
      delete nodes[id];
      render();
      S.save();
      if (Z.us) Z.us.paintHead();
      if (!S.s.messages.length) render();
    }
  }

  function openPickerForMe() {
    var mine = S.poolFor('me');
    picker.innerHTML = '';
    picker.hidden = false;
    var head = U.el('div', 'picker-head', '<span>挑一张我的字卡发过去</span><span>' + mine.length + ' 张</span>');
    picker.appendChild(head);
    if (!mine.length) {
      picker.appendChild(U.el('div', 'picker-empty', '我还没有字卡。去字卡库，或切到「我的字卡」加几张。'));
      return;
    }
    mine.forEach(function (c) {
      var b = U.el('button', 'picker-item', U.esc(c.text));
      b.addEventListener('click', function () {
        hidePanels();
        var msg = S.addMessage({ role: 'me', kind: 'card', text: c.text, tag: c.tag, cardId: c.id });
        append(msg);
        scrollDown();
        if (Z.us) Z.us.paintHead();
        if (!busy) setTimeout(function () { drawReply(); }, 320);
      });
      picker.appendChild(b);
    });
    scrollDown(true);
  }

  Z.chat = {
    init: init,
    render: render,
    scrollDown: scrollDown,
    openPickerForMe: openPickerForMe,
    refreshAvatars: function () {
      U.$$('#chatList [data-avatar]').forEach(function (n) {
        n.style.backgroundImage = 'url("' + U.avatarFor(n.getAttribute('data-avatar')) + '")';
      });
    }
  };
})(window);
