/* ============================================================
   chat.js — 聊天：抽卡 / 引用 / 已读 / 时间戳 / 拍一拍 / 表情包
   ============================================================ */
(function (global) {
  'use strict';

  var Z = global.Z, S = Z.store, U = Z.ui, D = Z.DATA;
  var scroller, list, input, panel, picker, quoteBar;
  var nodes = {};
  var typingNode = null;
  var busy = false;
  var pendingDue = 0;
  var lastDay = '';
  var quote = null;
  var pressTimer = null;
  var menuMsg = null;
  var panelOpenedAt = 0;

  function init() {
    scroller = U.$('#chatScroll');
    list = U.$('#chatList');
    input = U.$('#composerInput');
    panel = U.$('#attachPanel');
    picker = U.$('#cardPicker');
    quoteBar = U.$('#composerQuote');

    render();
    buildEmojiGrid();
    buildStickerGrid();

    U.$('#btnSend').addEventListener('click', sendFromInput);
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
        e.preventDefault();
        sendFromInput();
      }
    });
    input.addEventListener('input', autoGrow);

    renderQueue();
    U.$('#btnQuickSettings').addEventListener('click', openChatInfo);
    bindChatInfo();
    var lastAvatarTap = 0;
    list.addEventListener('click', function (e) {
      var av = e.target.closest('.msg.ta .avatar');
      if (!av) return;
      var now = Date.now();
      if (now - lastAvatarTap < 320) {
        lastAvatarTap = 0;
        if (!busy) pat('ta');
      } else {
        lastAvatarTap = now;
      }
    });
    U.$('#btnQueue').addEventListener('pointerdown', function (e) { e.preventDefault(); });
    U.$('#btnQueue').addEventListener('click', toggleQueueMode);
    U.$('#queueSend').addEventListener('click', flushQueue);
    U.$('#queueItems').addEventListener('click', function (e) {
      var b = e.target.closest('[data-qdel]');
      if (!b) return;
      S.s.chatQueue = (S.s.chatQueue || []).filter(function (x) { return x.id !== b.dataset.qdel; });
      S.save();
      renderQueue();
    });

    U.$('#btnPlus').addEventListener('click', function () {
      var on = panel.hidden;
      hidePanels();
      if (on) {
        panelOpenedAt = Date.now();
        panel.hidden = false;
        U.$('#btnPlus').classList.add('is-on');
        setPanelMode('main');
        buildStickerGrid();
      }
    });

    U.$('#btnStickerAdd').addEventListener('click', pickStickerFiles);
    panel.addEventListener('click', onPanelClick);
    picker.addEventListener('click', onPickerClick);
    scroller.addEventListener('click', onListClick);
    scroller.addEventListener('dblclick', onListDblClick);
    scroller.addEventListener('pointerdown', onPressStart);
    scroller.addEventListener('pointerup', clearPress);
    scroller.addEventListener('pointermove', clearPress);
    scroller.addEventListener('pointercancel', clearPress);
    scroller.addEventListener('scroll', function () {
      if (Date.now() - panelOpenedAt < 600) return;
      hidePanels();
    }, { passive: true });

    list.addEventListener('click', onStarterClick);
    U.$('#cqClose').addEventListener('click', function () { setQuote(null); });

    U.$$('#msgMenuPanel [data-mact]').forEach(function (b) {
      b.addEventListener('click', function () {
        if (b.dataset.mact === 'cancel') { closeMsgMenu(); return; }
        doMenuAct(b.dataset.mact);
      });
    });
    U.$('#msgMenuBackdrop').addEventListener('click', closeMsgMenu);

    U.$$('#modalTransfer [data-close]').forEach(function (b) {
      b.addEventListener('click', function () { U.closeModal('modalTransfer'); });
    });
    U.$('#transferSend').addEventListener('click', sendTransfer);
    buildTransferAmounts();

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { hidePanels(); setQuote(null); closeMsgMenu(); }
    });
  }

  /* ---------------- 面板 ---------------- */
  function buildEmojiGrid() {
    var grid = U.$('#emojiGrid');
    grid.innerHTML = '';
    var custom = S.s.cards.filter(function (c) {
      return c.owner === 'ta' && (c.kind === 'emoji' || c.kind === 'kaomoji');
    }).map(function (c) { return c.text; });
    var all = custom.slice();
    D.stickers.forEach(function (s) { if (all.indexOf(s) === -1) all.push(s); });
    all.forEach(function (s) {
      var b = U.el('button', 'emoji-btn', U.esc(s));
      b.type = 'button';
      b.title = s;
      b.addEventListener('click', function () {
        var kind = /[()（）]/.test(s) ? 'kaomoji' : 'emoji';
        if (S.s.config.queueMode) {
          enqueue({ kind: kind, text: s });
          hidePanels();
          return;
        }
        var msg = S.addMessage({ role: 'me', kind: kind, text: s, read: false });
        append(msg);
        scrollDown();
        scheduleRead(msg);
        hidePanels();
      });
      grid.appendChild(b);
    });
  }

  function buildStickerGrid() {
    var grid = U.$('#stickerGrid');
    var stickers = S.s.stickers || [];
    grid.innerHTML = '';
    grid.hidden = !stickers.length;
    if (!stickers.length) return;
    stickers.forEach(function (st) {
      var box = U.el('div', 'sticker-thumb');
      box.dataset.id = st.id;
      var img = U.el('img');
      img.src = (Z.img && Z.img.url) ? Z.img.url(st.src) : st.src;
      img.alt = '表情';
      box.appendChild(img);
      var del = U.el('button', 'del', '✕');
      del.type = 'button';
      del.title = '删掉这张';
      del.addEventListener('click', function (e) {
        e.stopPropagation();
        S.removeSticker(st.id);
        buildStickerGrid();
        U.toast('删掉了');
      });
      box.appendChild(del);
      box.addEventListener('click', function () {
        sendImage(st.src);
        hidePanels();
      });
      grid.appendChild(box);
    });
  }

  function pickStickerFiles() {
    var inp = document.getElementById('stickerPickInput');
    if (!inp) {
      inp = document.createElement('input');
      inp.type = 'file';
      inp.accept = 'image/*';
      inp.multiple = true;
      inp.id = 'stickerPickInput';
      inp.hidden = true;
      document.body.appendChild(inp);
      inp.addEventListener('change', async function () {
        var files = Array.prototype.slice.call(inp.files || []);
        inp.value = '';
        var n = 0;
        for (var i = 0; i < files.length; i++) {
          try {
            var src = await U.readImageRef(files[i], 600);
            S.addSticker(src);
            n++;
          } catch (e) { /* 跳过坏图 */ }
        }
        buildStickerGrid();
        U.toast(n ? '收好了 ' + n + ' 张表情包' : '这张图读不了');
      });
    }
    inp.click();
  }

  function setPanelMode(mode) {
    if (mode === 'sticker') buildStickerGrid();
    U.$$('#attachPanel .attach-mode').forEach(function (m) {
      m.hidden = m.getAttribute('data-mode') !== mode;
    });
    var p = document.querySelector('#attachPanel');
    if (p) p.scrollTop = 0;
  }

  function onPanelClick(e) {
    var tile = e.target.closest('[data-act]');
    if (!tile) return;
    var act = tile.dataset.act;
    if (act === 'emoji') { setPanelMode('emoji'); return; }
    if (act === 'sticker') { setPanelMode('sticker'); return; }
    if (act === 'back') { setPanelMode('main'); return; }
    if (act === 'pat') { hidePanels(); pat('me'); }
    if (act === 'call') { hidePanels(); Z.app.route('calls'); Z.calls.start(); }
    if (act === 'decide') { hidePanels(); Z.tools.open('decide'); }
    if (act === 'survey') { hidePanels(); Z.tools.open('survey'); }
    if (act === 'mycards') { hidePanels(); openPickerForMe(); }
    if (act === 'transfer') { hidePanels(); openTransfer(); }
    if (act === 'redraw') { hidePanels(); if (!busy) drawReply(true); }
    if (act === 'image') { hidePanels(); pickPhoto(); }
  }

  function onPickerClick(e) {
    var b = e.target.closest('.picker-item');
    if (!b) return;
    var id = b.dataset.id;
    var card = S.cardById(id);
    if (!card) return;
    hidePanels();
    var msg = S.addMessage({
      role: 'me', kind: 'card', text: card.text, tag: card.tag,
      cardId: card.id, read: false, quote: quote
    });
    setQuote(null);
    append(msg);
    scrollDown();
    scheduleRead(msg);
    if (!busy) setTimeout(function () { drawReply(); }, 320);
  }

  function hidePanels() {
    if (panel) panel.hidden = true;
    setPanelMode('main');
    if (picker) picker.hidden = true;
    var bp = U.$('#btnPlus');
    if (bp) bp.classList.remove('is-on');
  }

  function autoGrow() {
    input.style.height = 'auto';
    input.style.height = Math.min(132, input.scrollHeight) + 'px';
  }

  /* ---------------- 渲染 ---------------- */
  function applyTimeStamps() {
    var msgs = S.s.messages;
    var lastShown = 0;
    msgs.forEach(function (m, i) {
      var node = nodes[m.id];
      if (!node) return;
      var el = node.querySelector('.bubble-time');
      if (!el) return;
      var next = msgs[i + 1];
      var prev = msgs[i - 1];
      var lastOfRun = !next || next.role !== m.role || next.kind === 'sys' || next.kind === 'pat';
      var gap = prev && prev.role === m.role ? m.ts - prev.ts : 0;
      var showTime = lastOfRun;
      el.classList.toggle('is-hidden', !showTime);
      node.classList.toggle('has-time', showTime);
      var rec = node.querySelector('.receipt');
      if (rec) rec.style.display = lastOfRun ? '' : 'none';
    });

    // 最底下那条一定显示时间，不然会像“最后一条没时间”
    for (var j = msgs.length - 1; j >= 0; j--) {
      var ln = nodes[msgs[j].id];
      if (!ln) continue;
      var lt = ln.querySelector('.bubble-time');
      if (!lt) continue;
      lt.classList.remove('is-hidden');
      ln.classList.add('has-time');
      break;
    }
  }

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
    msgs.forEach(function (m) { append(m, false); });
    applyRuns();
    if (busy) showTyping();
    applyTimeStamps();
    scrollDown(true);
  }

  function emptyState() {
    var wrap = U.el('div', 'chat-empty');
    var hasCards = S.poolFor('ta').length > 0;
    var ta = S.s.profile.ta.name;
    wrap.innerHTML =
      '<span class="seal">字</span>' +
      '<h2>' + U.esc(ta) + ' 在这里</h2>' +
      '<p>' + (hasCards
        ? '说一句话，' + U.esc(ta) + '会从你的字卡池里抽一张回你。<br />没有 AI，没有联网——所有的话都留在这台设备里。'
        : '先给' + U.esc(ta) + '准备几句话吧。<br />字卡库现在是空的，TA 还没有能说的句子。') + '</p>' +
      '<div class="starter">' + D.starters.map(function (s) {
        return '<button class="chip-btn" data-starter="' + U.esc(s) + '">' + U.esc(s) + '</button>';
      }).join('') + (hasCards ? '' : '<button class="chip-btn" data-go-cards>＋ 去写字卡</button>') + '</div>';

    var go = wrap.querySelector('[data-go-cards]');
    if (go) go.addEventListener('click', function () { Z.app.route('cards'); Z.library.openEditor(null, 'ta'); });
    return wrap;
  }

  function daySep(ts) {
    return U.el('div', 'day-sep', U.esc(U.dayLabel(ts)));
  }

  function avatarNode(role) {
    var a = U.el('span', 'avatar avatar-sm');
    a.setAttribute('data-avatar', role === 'me' ? 'me' : 'ta');
    a.style.backgroundImage = 'url("' + U.avatarFor(role === 'me' ? 'me' : 'ta') + '")';
    return a;
  }

  function starIcon(filled) {
    return '<svg viewBox="0 0 24 24" aria-hidden="true" style="width:13px;height:13px;' +
      (filled ? 'fill:currentColor' : '') + '"><path d="M12 3.6 14.7 9l6 .9-4.3 4.2 1 5.9L12 17.2 6.6 20l1-5.9L3.3 9.9l6-.9z"/></svg>';
  }

  function quoteBlock(q) {
    if (!q || !q.text) return '';
    var who = q.role === 'me' ? (S.s.profile.me.name || '我') : (S.s.profile.ta.name || 'TA');
    return '<div class="quote"><span class="quote-who">' + U.esc(who) + '</span>' +
      '<span class="quote-text">' + U.esc(q.text) + '</span></div>';
  }

  function receiptHTML(read) {
    if (!S.s.config.readReceipt) return '';
    if (S.s.config.readStyle === 'text') return read ? '已读' : '';
    return '<svg viewBox="0 0 24 16" aria-hidden="true">' +
      (read ? '<path d="M1.5 8.6 6 13l8.6-10.4"/><path d="M10 8.6 14.5 13 23 2.6"/>'
            : '<path d="M2.5 8.6 7 13l8.6-10.4"/>') + '</svg>';
  }

  function hms(ts) {
    var d = new Date(ts);
    function p(n) { return n < 10 ? '0' + n : '' + n; }
    return p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds());
  }

  function metaNode(m) {
    var meta = U.el('div', 'bubble-meta');
    var time = U.el('span', 'bubble-time', hms(m.ts));
    meta.appendChild(time);

    if (m.role === 'me' && (m.read === true || m.read === false) && S.s.config.readReceipt) {
      var r = U.el('span', 'receipt' + (m.read ? ' is-read' : ''));
      r.innerHTML = receiptHTML(!!m.read);
      meta.appendChild(r);
    }

    return meta;
  }

  function append(m, animate) {
    var empty = list.querySelector('.chat-empty');
    if (empty) { empty.remove(); list.classList.remove('is-empty'); }

    var k = S.dayKey(m.ts);
    if (lastDay !== k) {
      list.appendChild(daySep(m.ts));
      lastDay = k;
    }

    var isSysRow = m.kind === 'pat' || m.kind === 'sys' || m.kind === 'call' || m.kind === 'letter';
    var wrap = U.el('div', isSysRow ? 'pat-row' : 'msg ' + (m.role === 'me' ? 'me' : 'ta'));
    if (animate === false) wrap.style.animation = 'none';
    wrap.dataset.id = m.id;
    wrap.dataset.role = m.role;
    wrap.dataset.kind = m.kind || 'text';
    wrap.dataset.day = S.dayKey(m.ts);

    if (m.kind === 'pat' || m.kind === 'sys' || m.kind === 'call' || m.kind === 'letter') {
      var ico = m.kind === 'pat' ? '' : (m.kind === 'call' ? '☎' : (m.kind === 'letter' ? '✉' : '✓'));
      wrap.innerHTML = '<span class="pat-line">' + (ico ? '<span class="pat-hand">' + ico + '</span>' : '') + U.esc(m.text) + '</span>';
      if (m.kind === 'letter') {
        wrap.classList.add('is-link');
        wrap.addEventListener('click', function () { Z.app.route('letters'); });
      }
      list.appendChild(wrap);
      nodes[m.id] = wrap;
      applyRuns();
      applyTimeStamps();
      return wrap;
    }

    wrap.appendChild(avatarNode(m.role));
    var stack = U.el('div', 'msg-stack');
    var bubble;

    if (m.kind === 'card' || m.kind === 'combine') {
      bubble = U.el('div', 'bubble');
      bubble.innerHTML = quoteBlock(m.quote) +
        '<span class="bubble-text">' + U.esc(m.text) + '</span>';
    } else if (m.kind === 'survey' || m.kind === 'survey-answer') {
      bubble = U.el('div', 'bubble bubble-card survey-card');
      var qs = m.questions || [];
      var isAns = m.kind === 'survey-answer';
      bubble.innerHTML =
        '<div class="card-top"><span>' + (isAns ? 'TA 填好的问卷' : '问卷') + '</span>' +
        '<span class="card-tag">' + (isAns ? '已填写' : '等 TA 填') + '</span></div>' +
        '<div class="card-body survey-body">' +
        '<p class="survey-title">' + U.esc(m.title || '问卷') + '</p>' +
        qs.map(function (q, i) {
          if (isAns) {
            return '<div class="survey-qa"><p class="sq-q">' + (i + 1) + '. ' + U.esc(q.q) + '</p>' +
              '<p class="sq-a">' + U.esc((m.answers || [])[i] || '—') + '</p></div>';
          }
          return '<p class="sq-q">' + (i + 1) + '. ' + U.esc(q.q) + '</p>';
        }).join('') +
        '</div>';
    } else if (m.kind === 'transfer') {
      bubble = U.el('div', 'transfer-card' + (m.state === 'done' ? ' is-done' : ''));
      var dir = m.direction === 'ta' ? 'ta' : 'me';
      bubble.innerHTML =
        '<div class="transfer-inner">' +
        '<div class="transfer-top"><span class="transfer-ico">¥</span>' +
        '<span class="transfer-label">' + (dir === 'ta' ? '转给我' : '转账给 TA') + '</span></div>' +
        '<p class="transfer-amount"><small>¥</small>' + Number(m.amount).toFixed(2) + '</p>' +
        (m.note ? '<p class="transfer-note">' + U.esc(m.note) + '</p>' : '') +
        '<p class="transfer-state' + (m.state === 'done' ? ' done' : '') + '">' +
        (m.state === 'done' ? '已收款' : (dir === 'ta' ? '待你确认收款' : '等 TA 收款')) + '</p>' +
        (dir === 'ta' && m.state !== 'done' ? '<button class="transfer-accept" data-accept type="button">确认收款</button>' : '') +
        '</div>';
      bubble.querySelector('[data-accept]') && bubble.querySelector('[data-accept]').addEventListener('click', function () {
        acceptTransfer(m, bubble);
      });
    } else if (m.kind === 'combine') {
      bubble = U.el('div', 'bubble bubble-card combine-card');
      bubble.innerHTML =
        '<div class="card-top"><span>字卡 · 拼接<span class="combine-count">×' + (m.texts || []).length + '</span></span>' +
        '<span class="card-tag">' + U.esc(m.tag || '其他') + '</span></div>' +
        '<div class="card-body">' + quoteBlock(m.quote) +
        (m.texts || []).map(function (t) {
          return '<p class="bubble-text">' + U.esc(t) + '</p>';
        }).join('') +
        '</div>' +
        '';
    } else if (m.kind === 'decide') {
      bubble = U.el('div', 'bubble decide-bubble');
      var opts = (m.options || []).map(function (o) { return '<span>' + U.esc(o) + '</span>'; }).join('');
      bubble.innerHTML =
        '<div class="decide-card">' +
        '<p class="dc-label">帮我做个决定</p>' +
        (m.mode === 'yesno' ? '<p class="dc-q">是，还是不是？</p>' : '<div class="dc-opts">' + opts + '</div>') +
        '<p class="dc-hint">让 TA 选</p>' +
        '</div>';
    } else if (m.kind === 'decision') {
      bubble = U.el('div', 'bubble bubble-card decision-card');
      bubble.innerHTML =
        '<div class="card-top"><span>TA 的决定</span><span class="card-tag">选择</span></div>' +
        '<div class="card-body"><p class="dc-picked">' + U.esc(m.text) + '</p></div>' +
        '';
    } else if (m.kind === 'image') {
      bubble = U.el('div', 'bubble image-bubble' + (m.photo ? ' photo-bubble' : ''));
      var imSrc = (Z.img && Z.img.url) ? Z.img.url(m.text) : m.text;
      bubble.innerHTML = '<img src="' + U.esc(imSrc) + '" alt="' + (m.photo ? '图片' : '表情包') + '" loading="lazy" />';
    } else if (m.kind === 'emoji' || m.kind === 'kaomoji') {
      bubble = U.el('div', 'bubble ' + (m.kind === 'emoji' ? 'emoji-bubble' : 'kaomoji-bubble'));
      bubble.innerHTML = '<span class="bubble-text">' + U.esc(m.text) + '</span>';
    } else if (m.kind === 'sticker') {
      bubble = U.el('div', 'bubble');
      bubble.style.background = 'transparent';
      bubble.style.border = '0';
      bubble.style.boxShadow = 'none';
      bubble.style.padding = '1px 4px';
      bubble.innerHTML = '<span class="bubble-text sticker-text">' + U.esc(m.text) + '</span>';
    } else {
      bubble = U.el('div', 'bubble');
      bubble.innerHTML = quoteBlock(m.quote) + '<span class="bubble-text">' + U.esc(m.text) + '</span>';
    }

    bubble.classList.add('message');
    bubble.classList.add(m.role === 'me' ? 'message-sent' : 'message-received');
    bubble.querySelectorAll('.bubble-text').forEach(function (el) { el.classList.add('message-content'); });
    stack.appendChild(bubble);
    stack.appendChild(metaNode(m));
    wrap.appendChild(stack);
    list.appendChild(wrap);
    nodes[m.id] = wrap;

    applyRuns();
    applyTimeStamps();
    return wrap;
  }

  function applyRuns() {
    var msgs = S.s.messages;
    msgs.forEach(function (m, i) {
      var node = nodes[m.id];
      if (!node || !node.classList.contains('msg')) return;
      var prev = msgs[i - 1];
      var hide = prev && prev.role === m.role && prev.kind !== 'pat' && prev.kind !== 'sys';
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
    if (S.s.config.queueMode) {
      enqueue({ kind: 'text', text: text, quote: quote });
      setQuote(null);
      return;
    }
    var msg = S.addMessage({ role: 'me', kind: 'text', text: text, read: false, quote: quote });
    setQuote(null);
    append(msg);
    scrollDown();
    scheduleRead(msg);
    if (!busy) setTimeout(function () { drawReply(); }, 380);
  }

  function sendImage(src, photo) {
    if (S.s.config.queueMode) {
      enqueue({ kind: 'image', text: src, quote: quote, photo: !!photo });
      setQuote(null);
      return;
    }
    var msg = S.addMessage({ role: 'me', kind: 'image', text: src, read: false, quote: quote, photo: !!photo });
    setQuote(null);
    append(msg);
    scrollDown();
    scheduleRead(msg);
    if (!busy) setTimeout(function () { drawReply(); }, 420);
  }

  function pickPhoto() {
    var inp = document.getElementById('chatPhotoPick');
    if (!inp) {
      inp = document.createElement('input');
      inp.type = 'file';
      inp.accept = 'image/*';
      inp.id = 'chatPhotoPick';
      inp.hidden = true;
      document.body.appendChild(inp);
      inp.addEventListener('change', async function () {
        var f = inp.files && inp.files[0];
        inp.value = '';
        if (!f) return;
        try {
          var src = await U.readImageRef(f, 1400);
          sendImage(src, true);
        } catch (e) {
          U.toast('这张图读不了');
        }
      });
    }
    inp.click();
  }

  function scheduleRead(msg) {
    if (!S.s.config.readReceipt) { msg.read = true; S.save(); return; }
    setTimeout(function () {
      if (msg.read === false) {
        msg.read = true;
        S.save();
        refreshReceipts();
      }
    }, 1800 + Math.random() * 1800);
  }

  function refreshReceipts() {
    if (!S.s.config.readReceipt) return;
    S.s.messages.forEach(function (m) {
      if (m.role !== 'me') return;
      var node = nodes[m.id];
      if (!node) return;
      var r = node.querySelector('.receipt');
      if (!r) return;
      r.classList.toggle('is-read', !!m.read);
      r.innerHTML = receiptHTML(!!m.read);
    });
  }

  /* ---------------- 聊天信息 ---------------- */
  function openChatInfo() {
    var sheet = U.$('#chatInfoSheet');
    if (!sheet) return;
    U.$('#ciName').value = S.s.profile.ta.name || '';
    U.$('#ciPin').checked = !!S.s.chatPinned;
    sheet.hidden = false;
    U.paintAvatars();
  }

  function bindChatInfo() {
    var sheet = U.$('#chatInfoSheet');
    if (!sheet) return;
    U.$('#ciName').addEventListener('change', function (e) {
      var v = e.target.value.trim().slice(0, 12) || '他';
      S.s.profile.ta.name = v;
      S.save();
      U.paintNames();
      if (Z.home) Z.home.render();
      if (Z.shell) Z.shell.renderHome();
      U.toast('名字改好了');
    });
    U.$('#ciAvatarPick').addEventListener('change', async function (e) {
      var f = e.target.files && e.target.files[0];
      e.target.value = '';
      if (!f) return;
      try {
        S.s.profile.ta.avatar = await U.readImageRef(f, 600);
        S.save();
        U.paintAvatars();
        if (Z.shell) Z.shell.renderHome();
        U.toast('头像换好了');
      } catch (err) { U.toast('这张图读不了'); }
    });
    sheet.querySelectorAll('[data-close]').forEach(function (b) {
      b.addEventListener('click', function () { sheet.hidden = true; });
    });
    U.$('#ciPin').addEventListener('change', function (e) {
      S.s.chatPinned = !!e.target.checked;
      S.save();
      if (Z.shell) Z.shell.renderHome();
      U.toast(S.s.chatPinned ? '已置顶' : '取消置顶');
    });
    U.$('#ciWallPick').addEventListener('click', function () {
      var inp = document.getElementById('chatWallPickInput');
      if (!inp) {
        inp = document.createElement('input');
        inp.type = 'file';
        inp.accept = 'image/*';
        inp.id = 'chatWallPickInput';
        inp.hidden = true;
        document.body.appendChild(inp);
        inp.addEventListener('change', async function () {
          var f = inp.files && inp.files[0];
          inp.value = '';
          if (!f) return;
          try {
            S.s.config.chatWall = await U.readImageRef(f, 1200);
            S.save();
            if (Z.home) Z.home.applyLook();
            U.toast('聊天背景换好了');
          } catch (err) { U.toast('这张图读不了'); }
        });
      }
      inp.click();
    });
    U.$('#ciWallClear').addEventListener('click', function () {
      S.s.config.chatWall = '';
      S.save();
      if (Z.home) Z.home.applyLook();
      U.toast('换回默认背景了');
    });
  }

  /* ---------------- 多气泡草稿 ---------------- */
  var flushing = false;

  function toggleQueueMode() {
    var keepFocus = document.activeElement === input;
    S.s.config.queueMode = !S.s.config.queueMode;
    S.save();
    renderQueue();
    U.toast(S.s.config.queueMode ? '多气泡草稿：按发送先排队' : '已退出多气泡草稿');
    if (keepFocus) { try { input.focus({ preventScroll: true }); } catch (e) { input.focus(); } }
  }

  function enqueue(payload) {
    if (!Array.isArray(S.s.chatQueue)) S.s.chatQueue = [];
    S.s.chatQueue.push({
      id: S.uid('q'),
      kind: payload.kind || 'text',
      text: payload.text || '',
      quote: payload.quote || null,
      photo: !!payload.photo
    });
    S.save();
    renderQueue();
  }

  function queuePreview(item) {
    if (item.kind === 'image') return '[图片]';
    var t = String(item.text || '').replace(/\s+/g, ' ').trim();
    if (t.length > 16) t = t.slice(0, 16) + '…';
    return (item.quote ? '↩ ' : '') + t;
  }

  function renderQueue() {
    var bar = U.$('#queueBar');
    var box = U.$('#queueItems');
    if (!bar || !box) return;
    var q = S.s.chatQueue || [];
    bar.hidden = q.length === 0;
    box.innerHTML = '';
    q.forEach(function (item) {
      var chip = U.el('span', 'queue-chip');
      chip.innerHTML = '<b>' + U.esc(queuePreview(item)) + '</b><button type="button" data-qdel="' + item.id + '" aria-label="移除">✕</button>';
      box.appendChild(chip);
    });
    U.$('#queueSend').textContent = '一起发 (' + q.length + ')';
    U.$('#btnQueue').classList.toggle('is-on', !!S.s.config.queueMode);
  }

  function flushQueue() {
    if (flushing) return;
    var q = (S.s.chatQueue || []).slice();
    if (!q.length) return;
    flushing = true;
    S.s.chatQueue = [];
    S.save();
    renderQueue();
    U.$('#queueSend').disabled = true;

    var i = 0;
    function next() {
      if (i >= q.length) {
        flushing = false;
        U.$('#queueSend').disabled = false;
        if (!busy) setTimeout(function () { drawReply(); }, 420);
        return;
      }
      var item = q[i++];
      var msg = S.addMessage({
        role: 'me', kind: item.kind || 'text', text: item.text,
        read: false, quote: item.quote || null, photo: !!item.photo
      });
      append(msg);
      scrollDown();
      scheduleRead(msg);
      setTimeout(next, 600 + Math.random() * 400);
    }
    next();
  }

  /* ---------------- 抽卡回复 ---------------- */
  function drawReply(immediate) {
    if (busy) return;
    var pool = S.poolFor('ta');
    if (!pool.length) { showPoolNote(); return; }
    busy = true;
    showTyping();

    var c = S.s.config;
    var minD = Math.max(0, Number(c.delayMin) || 0);
    var maxD = Math.max(minD, Number(c.delayMax) || 0);
    var wait = immediate ? 260 : Math.max(80, (minD + Math.random() * (maxD - minD)) * 1000);
    pendingDue = Date.now() + wait;

    setTimeout(function () {
      hideTyping();
      S.markMyRead();
      S.s.config.lastActiveMsg = Date.now();
      S.save();

      // 这一条只回一个拍一拍
      var patOnly = Number(c.patReplyChance) || 0;
      if (patOnly > 0 && Math.random() * 100 < patOnly) {
        busy = false;
        pendingDue = 0;
        pat('ta');
        afterReply();
        return;
      }

      var lo = Math.max(1, Number(c.bubblesMin) || 1);
      var hi = Math.max(lo, Number(c.bubblesMax) || 1);
      var n = lo + Math.floor(Math.random() * (hi - lo + 1));
      var sticker = (S.s.stickers || []).length > 0 && Math.random() < 0.10;
      sendBubbles(n, 0, sticker);
    }, wait);
  }

  function finishRound(sticker) {
    function done() {
      busy = false;
      pendingDue = 0;
      afterReply();
    }
    if (!sticker) { done(); return; }
    setTimeout(function () {
      var pool = S.s.stickers || [];
      if (pool.length) {
        var st = pool[Math.floor(Math.random() * pool.length)];
        var im = S.addMessage({ role: 'ta', kind: 'image', text: st.src, quote: maybeQuote() });
        append(im);
        scrollDown();
        refreshReceipts();
        afterTaMessage();
      }
      done();
    }, 800 + Math.random() * 500);
  }

  function randInt(a, b) {
    return a + Math.floor(Math.random() * (b - a + 1));
  }

  function sendBubbles(total, index, sticker) {
    if (index >= total) {
      finishRound(sticker);
      return;
    }
    var msg = makeTaBubble();
    if (msg) {
      append(msg);
      scrollDown();
      refreshReceipts();
      afterTaMessage();
    }
    if (index + 1 < total) {
      setTimeout(function () { sendBubbles(total, index + 1, sticker); }, 1000 + Math.random() * 800);
    } else {
      finishRound(sticker);
    }
  }

  function moodAffix(text) {
    var c = S.s.config;
    if (c.moodMerge === false) return text;
    var p = c.moodChance == null ? 20 : Number(c.moodChance);
    if (!p || Math.random() * 100 >= p) return text;
    var pool = S.s.cards.filter(function (x) {
      return x.owner === 'ta' && (x.kind === 'emoji' || x.kind === 'kaomoji');
    });
    if (!pool.length) return text;
    var emo = pool[Math.floor(Math.random() * pool.length)].text;
    return Math.random() < 0.5 ? emo + text : text + emo;
  }

  function makeTaBubble() {
    var c = S.s.config;
    var stickers = S.s.stickers || [];

    // TA 偶尔反过来转你一笔（写死的概率，不进设置）
    if (Math.random() < 0.02) {
      var amounts = [520, 1314, 5200, 10000, 52000, 131400, 520000];
      return S.addMessage({
        role: 'ta', kind: 'transfer',
        amount: amounts[Math.floor(Math.random() * amounts.length)],
        note: pickNote(),
        direction: 'ta',
        state: 'pending'
      });
    }

    // 字卡拼接
    var chance = Number(c.combineChance) || 0;
    if (c.combineEnabled !== false && chance > 0 && Math.random() * 100 < chance) {
      var clo = Math.max(2, Number(c.combineMin) || 2);
      var chi = Math.max(clo, Number(c.combineMax) || clo);
      var k = randInt(clo, chi);
      var cards = S.pickN('ta', k);
      if (cards.length >= 2) {
        return S.addMessage({
          role: 'ta', kind: 'combine',
          text: moodAffix(U.joinCards(cards.map(function (x) { return x.text; }))),
          texts: cards.map(function (x) { return x.text; }),
          tag: cards[0].tag,
          quote: maybeQuote()
        });
      }
    }

    var card = S.pick('ta');
    if (!card) return null;
    return S.addMessage({
      role: 'ta', kind: 'card', text: moodAffix(card.text), tag: card.tag, cardId: card.id,
      quote: maybeQuote()
    });
  }

  function pickNote() {
    var notes = ['拿去花', '买点好吃的', '别省着', '看见就给你了', '收着'];
    return notes[Math.floor(Math.random() * notes.length)];
  }

  function afterReply() {
    var chance = Number(S.s.config.patChance) || 0;
    if (chance > 0 && Math.random() * 100 < chance) {
      setTimeout(function () { pat('ta'); }, 900);
    }
  }

  function afterTaMessage() {
    if (document.hidden && Z.app && Z.app.notify) {
      var last = null;
      for (var i = S.s.messages.length - 1; i >= 0; i--) {
        var mm = S.s.messages[i];
        if (mm.role === 'ta' && mm.kind !== 'sys' && mm.kind !== 'call') { last = mm; break; }
      }
      if (last) {
        var body = last.kind === 'image' ? '[表情包]' : String(last.text || '');
        if (body) Z.app.notify(S.s.profile.ta.name || 'TA', body, 'zika-chat');
      }
    }
    if (Z.app && Z.app.currentView && Z.app.currentView() !== 'chat') {
      S.bumpChatUnread(1);
    }
    if (Z.home) Z.home.renderBadges();
  }

  function replyWaitMs() {
    var c = S.s.config;
    var lo = Math.max(0, Number(c.delayMin) || 0);
    var hi = Math.max(lo, Number(c.delayMax) || lo);
    return Math.max(600, (lo + Math.random() * (hi - lo)) * 1000);
  }

  function maybeQuote() {
    if (!S.s.config.quote) return null;
    var qc = S.s.config.quoteChance == null ? 8 : Number(S.s.config.quoteChance);
    if (!qc || Math.random() * 100 > qc) return null;
    var last = S.s.messages.slice().reverse().filter(function (m) {
      return m.role === 'me' && (m.kind === 'text' || m.kind === 'card');
    })[0];
    if (!last) return null;
    return { role: 'me', text: last.text };
  }

  function showTyping() {
    if (typingNode) return;
    var wrap = U.el('div', 'msg ta');
    wrap.appendChild(avatarNode('ta'));
    var stack = U.el('div', 'msg-stack');
    var b = U.el('div', 'bubble typing-bubble');
    b.innerHTML = '<i></i><i></i><i></i>';
    stack.appendChild(b);
    stack.appendChild(U.el('span', 'typing-hint', '对方正在输入…'));
    wrap.appendChild(stack);
    list.appendChild(wrap);
    typingNode = wrap;
    scrollDown();
  }

  function hideTyping() {
    if (typingNode) { typingNode.remove(); typingNode = null; }
  }

  /* ---------------- 长按菜单 ---------------- */
  function openMsgMenu(msg) {
    menuMsg = msg;
    var isTa = msg.role === 'ta';
    var canQuote = S.s.config.quote !== false;
    var canCopy = msg.kind !== 'image' && msg.kind !== 'pat';
    var canRedraw = isTa && (msg.kind === 'card' || msg.kind === 'combine');
    U.$('[data-mact="quote"]').hidden = !canQuote;
    U.$('[data-mact="copy"]').hidden = !canCopy;
    U.$('[data-mact="redraw"]').hidden = !canRedraw;
    var menu = U.$('#msgMenu');
    menu.hidden = false;
  }

  function closeMsgMenu() {
    var menu = U.$('#msgMenu');
    if (menu) menu.hidden = true;
    menuMsg = null;
  }

  function doMenuAct(act) {
    var msg = menuMsg;
    if (!msg) { closeMsgMenu(); return; }
    if (act === 'quote') { setQuote(msg); closeMsgMenu(); return; }
    if (act === 'copy') {
      var text = msg.text || '';
      if (navigator.clipboard && text) {
        navigator.clipboard.writeText(text).then(function () { U.toast('复制了'); });
      }
      closeMsgMenu();
      return;
    }
    if (act === 'redraw') { redrawMessage(msg); closeMsgMenu(); return; }
    if (act === 'del') {
      S.removeMessage(msg.id);
      delete nodes[msg.id];
      render();
      if (Z.home) Z.home.render();
      closeMsgMenu();
      U.toast('删掉了');
    }
  }

  function redrawMessage(msg) {
    var c = S.s.config;
    if (msg.kind === 'combine') {
      var lo = Math.max(2, Number(c.combineMin) || 2);
      var hi = Math.max(lo, Number(c.combineMax) || lo);
      var cards = S.pickN('ta', randInt(lo, hi));
      if (cards.length < 2) return;
      msg.text = U.joinCards(cards.map(function (x) { return x.text; }));
      msg.texts = cards.map(function (x) { return x.text; });
      msg.tag = cards[0].tag;
    } else {
      var card = S.pick('ta');
      if (!card) return;
      msg.text = card.text;
      msg.tag = card.tag;
      msg.cardId = card.id;
    }
    S.save();
    var node = nodes[msg.id];
    if (node) {
      var t = node.querySelector('.bubble-text');
      if (t) t.textContent = msg.text;
      var tag = node.querySelector('.card-tag');
      if (tag) tag.textContent = msg.tag || '';
    }
    U.toast('换了一条');
  }

  /* ---------------- 做决定（以卡片形式发出去） ---------------- */
  function sendDecision(options, mode) {
    options = (options || []).slice();
    if (options.length < 2) return;
    var m = S.addMessage({
      role: 'me', kind: 'decide',
      text: mode === 'yesno' ? '是，还是不是？' : '帮我选一个。',
      options: options, mode: mode, read: false
    });
    append(m);
    scrollDown();
    scheduleRead(m);

    var showed = false;
    var wait = replyWaitMs();
    pendingDue = Date.now() + wait;
    if (!busy) { busy = true; showed = true; showTyping(); }
    setTimeout(function () {
      if (showed) hideTyping();
      S.markMyRead();
      var pick = options[Math.floor(Math.random() * options.length)];
      var r = S.addMessage({
        role: 'ta', kind: 'decision', text: pick,
        tag: mode === 'yesno' ? '是 / 否' : '选择'
      });
      append(r);
      scrollDown();
      refreshReceipts();
      S.s.decisions.unshift({
        id: S.uid('d'), ts: Date.now(), mode: mode,
        options: options, result: pick
      });
      if (S.s.decisions.length > 20) S.s.decisions = S.s.decisions.slice(0, 20);
      S.save();
      if (showed) { busy = false; pendingDue = 0; }
      if (Z.tools && Z.tools.refreshHistory) Z.tools.refreshHistory();
    }, wait);
  }

  function sysMessage(text) {
    var m = S.addMessage({ role: 'sys', kind: 'sys', text: text });
    append(m);
    scrollDown();
    return m;
  }

  function markTransferNode(node, m) {
    if (!node) return;
    node.classList.toggle('is-done', m.state === 'done');
    var st = node.querySelector('.transfer-state');
    if (st) {
      st.textContent = m.state === 'done' ? '已收款' : (m.direction === 'ta' ? '待你确认收款' : '等 TA 收款');
      st.classList.toggle('done', m.state === 'done');
    }
    var btn = node.querySelector('[data-accept]');
    if (btn && m.state === 'done') btn.remove();
  }

  function acceptTransfer(m, node) {
    if (m.state === 'done') return;
    m.state = 'done';
    S.save();
    markTransferNode(node, m);
    sysMessage((S.s.profile.me.name || '我') + ' 已收款');

  }

  /* ---------------- 问卷 ---------------- */
  function sendSurvey(sv) {
    if (!sv || !sv.questions || !sv.questions.length) return;
    var qs = sv.questions.map(function (q) { return { q: q.q }; });
    var m = S.addMessage({
      role: 'me', kind: 'survey', title: sv.title,
      questions: qs, surveyId: sv.id, read: false
    });
    append(m);
    scrollDown();
    scheduleRead(m);

    busy = true;
    var wait = replyWaitMs();
    pendingDue = Date.now() + wait;
    showTyping();
    setTimeout(function () {
      hideTyping();
      S.markMyRead();
      var answers = sv.questions.map(function (q) {
        var pool = (q.a && q.a.length) ? q.a : ['…'];
        return pool[Math.floor(Math.random() * pool.length)];
      });
      var r = S.addMessage({
        role: 'ta', kind: 'survey-answer', title: sv.title,
        questions: qs, answers: answers, surveyId: sv.id
      });
      append(r);
      scrollDown();
      refreshReceipts();
      busy = false;
      pendingDue = 0;

      var target = S.s.surveys.find(function (x) { return x.id === sv.id; });
      if (target) {
        target.responses = target.responses || [];
        target.responses.unshift({
          id: S.uid('r'), ts: Date.now(),
          answers: answers.map(function (a, i) { return { q: qs[i].q, a: a }; })
        });
      }
      S.save();
      afterTaMessage();
      if (Z.tools && Z.tools.refreshList) Z.tools.refreshList();
    }, wait);
  }

  /* ---------------- 转账 ---------------- */
  var transferAmt = 520;

  function buildTransferAmounts() {
    var box = U.$('#transferAmounts');
    if (!box) return;
    box.innerHTML = '';
    [520, 1314, 5200, 10000, 52000, 131400, 520000].forEach(function (a) {
      var active = a === transferAmt;
      var b = U.el('button', 'chip' + (active ? ' is-active' : ''), '¥' + (a % 1 ? a.toFixed(2) : a));
      b.type = 'button';
      b.addEventListener('click', function () {
        transferAmt = a;
        U.$('#transferCustom').value = '';
        U.$$('#transferAmounts .chip').forEach(function (x) { x.classList.toggle('is-active', x === b); });
      });
      box.appendChild(b);
    });
  }

  function openTransfer() {
    transferAmt = 520;
    U.$('#transferCustom').value = '';
    U.$('#transferNote').value = '';
    buildTransferAmounts();
    U.openModal('modalTransfer');
  }

  function sendTransfer() {
    var custom = Number(U.$('#transferCustom').value);
    var amt = custom > 0 ? custom : transferAmt;
    if (!(amt > 0)) { U.toast('填个金额'); return; }
    var note = U.$('#transferNote').value.trim();
    var m = S.addMessage({
      role: 'me', kind: 'transfer',
      amount: Math.round(amt * 100) / 100,
      note: note, direction: 'me', state: 'pending', read: false
    });
    append(m);
    scrollDown();
    scheduleRead(m);
    U.closeModal('modalTransfer');
    if (Z.app) Z.app.route('chat');

    setTimeout(function () {
      m.state = 'done';
      S.save();
      markTransferNode(nodes[m.id], m);
      sysMessage((S.s.profile.ta.name || 'TA') + ' 已收款');
    }, 2400);
    setTimeout(function () { drawReply(); }, 2800);
  }

  /* ---------------- 拍一拍 ---------------- */
  function pat(actor) {
    var cfg = S.s.config;
    var me = S.s.profile.me.name || '我';
    var ta = S.s.profile.ta.name || 'TA';
    var list = (cfg.patTemplates || []).filter(function (x) { return String(x).trim(); });
    var tpl = list.length ? String(list[Math.floor(Math.random() * list.length)]) : '{a} 拍了拍 {b}';
    var text = tpl
      .replace(/\{ta\}/g, ta)
      .replace(/\{me\}/g, me)
      .replace(/\{a\}/g, actor === 'me' ? me : ta)
      .replace(/\{b\}/g, actor === 'me' ? ta : me)
      .trim();
    var sym = { heart: '♡', star: '☆', diamond: '◇', flower: '❀' }[cfg.patDecor || 'none'] || '';
    if (sym) text = sym + ' ' + text + ' ' + sym;
    var m = S.addMessage({ role: actor, kind: 'pat', text: text, read: true });
    append(m);
    scrollDown();
    if (actor === 'ta') afterTaMessage();
    if (Z.us) Z.us.paintHead();
    return m;
  }

  /* ---------------- 引用 ---------------- */
  function setQuote(m) {
    if (!S.s.config.quote) { U.toast('引用回复已在设置里关掉了'); return; }
    if (!m) {
      quote = null;
      if (quoteBar) quoteBar.hidden = true;
      return;
    }
    quote = { role: m.role, text: m.kind === 'image' ? '[表情包]' : m.text };
    U.$('#cqWho').textContent = m.role === 'me' ? (S.s.profile.me.name || '我') : (S.s.profile.ta.name || 'TA');
    U.$('#cqText').textContent = quote.text;
    quoteBar.hidden = false;
    input.focus();
  }

  function onPressStart(e) {
    var bubble = e.target.closest('.bubble');
    if (!bubble || e.target.closest('button')) return;
    var wrap = bubble.closest('[data-id]');
    if (!wrap) return;
    var msg = S.s.messages.find(function (m) { return m.id === wrap.dataset.id; });
    if (!msg) return;
    clearPress();
    pressTimer = setTimeout(function () { openMsgMenu(msg); }, 480);
  }

  function clearPress() {
    if (pressTimer) { clearTimeout(pressTimer); pressTimer = null; }
  }

  function onListDblClick(e) {
    var bubble = e.target.closest('.bubble');
    if (!bubble || e.target.closest('button')) return;
    var wrap = bubble.closest('[data-id]');
    if (!wrap) return;
    var msg = S.s.messages.find(function (m) { return m.id === wrap.dataset.id; });
    if (msg) openMsgMenu(msg);
  }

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
    if (!wrap) return;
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
    if (act === 'quote') setQuote(msg);
    if (act === 'del') {
      S.removeMessage(id);
      delete nodes[id];
      render();
      if (Z.us) Z.us.paintHead();
    }
  }

  /* ---------------- 字卡池为空 ---------------- */
  function showPoolNote() {
    var old = document.getElementById('poolNote');
    if (old) old.remove();
    var wrap = U.el('div', 'msg ta');
    wrap.id = 'poolNote';
    wrap.appendChild(avatarNode('ta'));
    var stack = U.el('div', 'msg-stack');
    var b = U.el('div', 'bubble pool-note message message-received');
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

  /* ---------------- 我的字卡选择 ---------------- */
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
      b.dataset.id = c.id;
      picker.appendChild(b);
    });
    scrollDown(true);
  }

  /* ---------------- TA 主动发消息 ---------------- */
  function receiveProactive() {
    if (busy) return false;
    var card = S.pick('ta');
    if (!card) return false;
    var msg = S.addMessage({ role: 'ta', kind: 'card', text: card.text, tag: card.tag, cardId: card.id });
    append(msg);
    if (scroller.offsetParent) scrollDown();
    afterTaMessage();
    S.s.config.lastActiveMsg = Date.now();
    S.save();
    return true;
  }

  Z.chat = {
    init: init,
    render: render,
    scrollDown: scrollDown,
    openPickerForMe: openPickerForMe,
    pat: pat,
    sendDecision: sendDecision,
    openTransfer: openTransfer,
    sendSurvey: sendSurvey,
    refreshStickers: function () { if (U.$('#stickerGrid')) buildStickerGrid(); },
    receiveProactive: receiveProactive,
    buildStickerGrid: buildStickerGrid,
    setQuote: setQuote,
    refreshAvatars: function () {
      U.$$('#chatList [data-avatar]').forEach(function (n) {
        n.style.backgroundImage = 'url("' + U.avatarFor(n.getAttribute('data-avatar')) + '")';
      });
    }
  };
})(window);
