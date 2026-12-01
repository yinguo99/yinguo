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
  var lastDay = '';
  var quote = null;
  var pressTimer = null;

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

    U.$('#btnDraw').addEventListener('click', function () {
      hidePanels();
      if (busy) return;
      drawReply(true);
    });

    U.$('#btnPlus').addEventListener('click', function () {
      var on = panel.hidden;
      hidePanels();
      if (on) {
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
    scroller.addEventListener('scroll', function () { hidePanels(); }, { passive: true });

    list.addEventListener('click', onStarterClick);
    U.$('#cqClose').addEventListener('click', function () { setQuote(null); });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { hidePanels(); setQuote(null); }
    });
  }

  /* ---------------- 面板 ---------------- */
  function buildEmojiGrid() {
    var grid = U.$('#emojiGrid');
    grid.innerHTML = '';
    D.stickers.forEach(function (s) {
      var b = U.el('button', 'emoji-btn', U.esc(s));
      b.type = 'button';
      b.title = s;
      b.addEventListener('click', function () {
        var msg = S.addMessage({ role: 'me', kind: 'sticker', text: s, read: false });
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
    if (!stickers.length) {
      grid.appendChild(U.el('p', 'sticker-empty', '还没有表情包。点「＋ 添加」传几张图，就能像微信那样发出去。'));
      return;
    }
    stickers.forEach(function (st) {
      var box = U.el('div', 'sticker-thumb');
      box.dataset.id = st.id;
      var img = U.el('img');
      img.src = st.src;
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
            var src = await U.readImage(files[i], 200);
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
    if (act === 'back') { setPanelMode('main'); return; }
    if (act === 'pat') { hidePanels(); pat('me'); }
    if (act === 'call') { hidePanels(); Z.app.route('calls'); Z.calls.start(); }
    if (act === 'decide') { hidePanels(); Z.tools.open('decide'); }
    if (act === 'survey') { hidePanels(); Z.tools.open('survey'); }
    if (act === 'mycards') { hidePanels(); openPickerForMe(); }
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

  function metaNode(m) {
    var meta = U.el('div', 'bubble-meta');
    var time = U.el('span', 'bubble-time', U.hhmm(m.ts));
    meta.appendChild(time);

    if (m.role === 'me' && (m.read === true || m.read === false) && S.s.config.readReceipt) {
      var r = U.el('span', 'receipt' + (m.read ? ' is-read' : ''));
      r.innerHTML = receiptHTML(!!m.read);
      meta.appendChild(r);
    }

    if (m.kind === 'text') {
      var acts = U.el('span', 'meta-actions');
      if (S.s.config.quote) {
        var qb = U.el('button', 'mini-btn', '↩');
        qb.type = 'button';
        qb.title = '引用这条';
        qb.addEventListener('click', function () { setQuote(m); });
        acts.appendChild(qb);
      }
      var db = U.el('button', 'mini-btn', '✕');
      db.type = 'button';
      db.title = '删掉';
      db.addEventListener('click', function () {
        S.removeMessage(m.id);
        delete nodes[m.id];
        render();
        if (Z.us) Z.us.paintHead();
      });
      acts.appendChild(db);
      meta.appendChild(acts);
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

    var wrap = U.el('div', m.kind === 'pat' ? 'pat-row' : 'msg ' + (m.role === 'me' ? 'me' : 'ta'));
    if (animate === false) wrap.style.animation = 'none';
    wrap.dataset.id = m.id;
    wrap.dataset.role = m.role;
    wrap.dataset.kind = m.kind || 'text';
    wrap.dataset.day = S.dayKey(m.ts);

    if (m.kind === 'pat') {
      wrap.innerHTML = '<span class="pat-line"><span class="pat-hand">👋</span>' + U.esc(m.text) + '</span>';
      list.appendChild(wrap);
      nodes[m.id] = wrap;
      applyRuns();
      return wrap;
    }

    wrap.appendChild(avatarNode(m.role));
    var stack = U.el('div', 'msg-stack');
    var bubble;

    if (m.kind === 'card') {
      bubble = U.el('div', 'bubble bubble-card');
      if (!animate) bubble.style.animation = 'none';
      bubble.innerHTML =
        '<div class="card-top"><span>' + (m.role === 'me' ? '我抽的' : '字卡') + '</span>' +
        '<span class="card-tag">' + U.esc(m.tag || '其他') + '</span></div>' +
        '<div class="card-body">' + quoteBlock(m.quote) +
        '<p class="bubble-text">' + U.esc(m.text) + '</p></div>' +
        '<div class="card-foot">' +
        '<button class="mini-btn" data-act="fav" title="收藏">' + starIcon() + ' 收藏</button>' +
        (m.role === 'ta' ? '<button class="mini-btn" data-act="redraw" title="换一张">↻ 重抽</button>' : '') +
        '<button class="mini-btn" data-act="quote" title="引用">↩ 引用</button>' +
        '<button class="mini-btn" data-act="del" title="删掉">删掉</button>' +
        '</div>';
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
        '<div class="card-foot"><button class="mini-btn" data-act="del" title="删掉">删掉</button></div>';
    } else if (m.kind === 'image') {
      bubble = U.el('div', 'bubble image-bubble');
      bubble.innerHTML = '<img src="' + U.esc(m.text) + '" alt="表情包" loading="lazy" />';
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
      bubble.innerHTML = quoteBlock(m.quote) + '<span class="bubble-text">' + U.esc(m.text) + '</span>';
    }

    stack.appendChild(bubble);
    stack.appendChild(metaNode(m));
    wrap.appendChild(stack);
    list.appendChild(wrap);
    nodes[m.id] = wrap;

    if (m.kind === 'card' && S.isFav('card:' + m.text)) markFav(wrap, true);
    applyRuns();
    return wrap;
  }

  function applyRuns() {
    var msgs = S.s.messages;
    msgs.forEach(function (m, i) {
      var node = nodes[m.id];
      if (!node || !node.classList.contains('msg')) return;
      var next = msgs[i + 1];
      var hide = next && next.role === m.role && next.kind !== 'pat';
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
    var msg = S.addMessage({ role: 'me', kind: 'text', text: text, read: false, quote: quote });
    setQuote(null);
    append(msg);
    scrollDown();
    scheduleRead(msg);
    if (!busy) setTimeout(function () { drawReply(); }, 380);
  }

  function sendImage(src) {
    var msg = S.addMessage({ role: 'me', kind: 'image', text: src, read: false, quote: quote });
    setQuote(null);
    append(msg);
    scrollDown();
    scheduleRead(msg);
    if (!busy) setTimeout(function () { drawReply(); }, 420);
  }

  function scheduleRead(msg) {
    if (!S.s.config.readReceipt) { msg.read = true; S.save(); return; }
    setTimeout(function () {
      if (msg.read === false) {
        msg.read = true;
        S.save();
        refreshReceipts();
      }
    }, 900 + Math.random() * 1500);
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

  /* ---------------- 抽卡回复 ---------------- */
  function drawReply(immediate) {
    if (busy) return;
    var pool = S.poolFor('ta');
    if (!pool.length) { showPoolNote(); return; }
    busy = true;
    showTyping();
    var wait = immediate ? 260 : 620 + Math.random() * 700;
    setTimeout(function () {
      hideTyping();
      S.markMyRead();
      S.s.config.lastActiveMsg = Date.now();
      if (Z.us) Z.us.paintHead();

      // 这一条只拍一拍，不说话
      var patOnly = Number(S.s.config.patReplyChance) || 0;
      if (patOnly > 0 && Math.random() * 100 < patOnly) {
        busy = false;
        pat('ta');
        return;
      }

      // 偶尔让 TA 甩一张表情包
      if ((S.s.stickers || []).length && Math.random() < 0.1) {
        var st = S.s.stickers[Math.floor(Math.random() * S.s.stickers.length)];
        var img = S.addMessage({ role: 'ta', kind: 'image', text: st.src, quote: maybeQuote() });
        append(img);
      } else {
        var card = S.pick('ta');
        if (!card) { busy = false; return; }
        var msg = S.addMessage({
          role: 'ta', kind: 'card', text: card.text, tag: card.tag, cardId: card.id,
          quote: maybeQuote()
        });
        append(msg);
      }
      scrollDown();
      refreshReceipts();
      busy = false;

      // 随机拍一拍
      var chance = Number(S.s.config.patChance) || 0;
      if (chance > 0 && Math.random() * 100 < chance) {
        setTimeout(function () { pat('ta'); }, 900);
      }
    }, wait);
  }

  function maybeQuote() {
    if (!S.s.config.quote) return null;
    if (Math.random() > 0.22) return null;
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
    stack.appendChild(U.el('span', 'typing-hint', U.esc(S.s.profile.ta.name) + ' 正在挑一张字卡…'));
    wrap.appendChild(stack);
    list.appendChild(wrap);
    typingNode = wrap;
    scrollDown();
  }

  function hideTyping() {
    if (typingNode) { typingNode.remove(); typingNode = null; }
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
      if (showed) busy = false;
      if (Z.tools && Z.tools.refreshHistory) Z.tools.refreshHistory();
    }, 1300);
  }

  /* ---------------- 拍一拍 ---------------- */
  function pat(actor) {
    var cfg = S.s.config;
    var presets = (cfg.patPresets || []).filter(function (x) { return String(x).trim(); });
    var suffix = '';
    if (presets.length) suffix = ' 的' + String(presets[Math.floor(Math.random() * presets.length)]).trim();
    var me = S.s.profile.me.name || '我';
    var ta = S.s.profile.ta.name || 'TA';
    var text = actor === 'me' ? (me + ' 拍了拍 ' + ta + suffix) : (ta + ' 拍了拍 ' + me + suffix);
    var m = S.addMessage({ role: actor, kind: 'pat', text: text, read: true });
    append(m);
    scrollDown();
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
    pressTimer = setTimeout(function () { setQuote(msg); }, 520);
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
    if (msg && S.s.config.quote) setQuote(msg);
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
