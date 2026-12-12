/* ============================================================
   letters.js — 信箱
   ============================================================ */
(function (global) {
  'use strict';

  var Z = global.Z, S = Z.store, U = Z.ui, D = Z.DATA;
  var listEl, sheet, activeId = null, mood = '', modal;

  function init() {
    listEl = U.$('#letterList');
    sheet = U.$('#letterSheet');
    modal = U.$('#modalLetter');

    U.$('#btnCompose').addEventListener('click', openCompose);
    U.$('#btnDeleteLetter').addEventListener('click', function () {
      if (!activeId) return;
      S.s.letters = S.s.letters.filter(function (l) { return l.id !== activeId; });
      activeId = null;
      S.save();
      render();
      if (Z.home) Z.home.render();
      U.toast('撕掉了');
    });
    U.$$('#modalLetter [data-close]').forEach(function (b) {
      b.addEventListener('click', function () { U.closeModal('modalLetter'); });
    });
    U.$('#letterSend').addEventListener('click', sendLetter);

    // 心情 chips
    var box = U.$('#letterMood');
    D.moods.forEach(function (m, i) {
      var b = U.el('button', 'chip' + (i === 0 ? ' is-active' : ''), U.esc(m));
      b.addEventListener('click', function () {
        mood = b.textContent;
        U.$$('#letterMood .chip').forEach(function (x) { x.classList.toggle('is-active', x === b); });
      });
      box.appendChild(b);
    });
    mood = D.moods[0];

    render();
    catchUpReplies();
    setInterval(catchUpReplies, 20000);
  }

  function render() {
    var letters = S.s.letters.slice().sort(function (a, b) { return b.ts - a.ts; });
    listEl.innerHTML = '';
    if (!letters.length) {
      listEl.innerHTML = '<div class="empty" style="margin:12px 0"><span class="empty-seal">信</span><p>信箱还是空的。<br />写一封，TA 会挑几张卡回你。</p></div>';
    }
    letters.forEach(function (l) {
      var node = U.el('button', 'letter-item' + (l.id === activeId ? ' is-active' : ''));
      var fromTa = l.from === 'ta';
      node.innerHTML =
        '<h4>' + (fromTa ? '<span class="from-ta">TA</span> ' : '') + U.esc(l.title || '无题') + '</h4>' +
        '<p>' + U.esc((l.body || '').slice(0, 60)) + '</p>' +
        '<div class="meta">' +
        (l.read ? '' : '<span class="unread-dot"></span>') +
        '<span>' + U.esc(U.relTime(l.ts)) + '</span>' +
        (l.mood ? '<span>· ' + U.esc(l.mood) + '</span>' : '') +
        '<span>· ' + (fromTa ? ((l.cards || []).length + ' 张卡') : (l.pending ? '等回信' : ((l.reply ? l.reply.length : 0) + ' 张卡'))) + '</span>' +
        '</div>';
      node.addEventListener('click', function () { select(l.id); });
      listEl.appendChild(node);
    });

    var viewOpen = U.$('#view-letters').classList.contains('is-active');
    if (!viewOpen) { renderSheet(null); return; }

    var current = S.s.letters.find(function (l) { return l.id === activeId; });
    if (!current && letters.length) current = letters[0];
    if (current) select(current.id, true);
    else renderSheet(null);
  }

  function select(id, silent) {
    activeId = id;
    var l = S.s.letters.find(function (x) { return x.id === id; });
    if (l && !l.read) { l.read = true; S.save(); }
    U.$$('#letterList .letter-item').forEach(function (n, i) {
      var letters = S.s.letters.slice().sort(function (a, b) { return b.ts - a.ts; });
      n.classList.toggle('is-active', letters[i] && letters[i].id === id);
      var dot = n.querySelector('.unread-dot');
      if (dot) dot.remove();
    });
    renderSheet(l);
    if (Z.home) Z.home.renderBadges();
    if (!silent) U.$('#letterSheet').scrollTop = 0;
  }

  function renderSheet(l) {
    var title = U.$('#sheetTitle'), date = U.$('#sheetDate'),
      body = U.$('#sheetBody'), from = U.$('#sheetFrom'), sign = U.$('#sheetSign');
    var del = U.$('#btnDeleteLetter');

    if (!l) {
      from.textContent = '写给我的 ' + (S.s.profile.ta.name || 'TA');
      title.textContent = '还没有信';
      date.textContent = '—';
      body.innerHTML = '<p class="sheet-placeholder">左边选一封信，或者写一封新的。<br />信只存在你自己的浏览器里，谁也看不到。</p>';
      sign.textContent = '落款';
      del.hidden = true;
      return;
    }

    del.hidden = false;
    date.textContent = U.fullDate(l.ts) + (l.mood ? ' · ' + l.mood : '');

    if (l.from === 'ta') {
      from.textContent = '写自 ' + (S.s.profile.ta.name || 'TA');
      title.textContent = l.title || '给你的一封信';
      sign.innerHTML = '—— ' + U.esc(S.s.profile.ta.name || 'TA') + ' <span class="sign-date">' + U.esc(U.dateShort(l.ts)) + '</span>';
      body.innerHTML = (l.cards || []).map(function (c, i) {
        return '<p class="ta-letter-line" style="animation-delay:' + (i * 120 + 60) + 'ms">' + U.esc(c.text) + '</p>';
      }).join('');
      return;
    }

    from.textContent = '写给 ' + (S.s.profile.ta.name || 'TA');
    title.textContent = l.title || '无题';
    sign.innerHTML = '—— ' + U.esc(S.s.profile.me.name || '我') + ' <span class="sign-date">' + U.esc(U.dateShort(l.ts)) + '</span>';

    body.innerHTML = '<p>' + U.esc(l.body) + '</p>';

    if (l.pending) {
      var leftMs = Math.max(0, (l.replyDue || Date.now()) - Date.now());
      var waitText = leftMs > 60000 ? '大概还要 ' + Math.ceil(leftMs / 60000) + ' 分钟。' : '快了。';
      var wait = U.el('div', 'sheet-reply');
      wait.innerHTML = '<p class="sheet-reply-label">' + U.esc(S.s.profile.ta.name || 'TA') + ' 正在回信…</p>' +
        '<p class="panel-note">' + waitText + '</p>';
      body.appendChild(wait);
      return;
    }

    if (l.reply && l.reply.length) {
      var wrap = U.el('div', 'sheet-reply');
      wrap.innerHTML = '<p class="sheet-reply-label">' + U.esc(S.s.profile.ta.name || 'TA') + ' 挑了几张卡</p>';
      var cards = U.el('div', 'reply-cards');
      l.reply.forEach(function (c, i) {
        var d = U.el('div', 'reply-card', U.esc(c.text));
        d.style.animationDelay = (i * 120 + 80) + 'ms';
        cards.appendChild(d);
      });
      wrap.appendChild(cards);
      body.appendChild(wrap);
    }
  }

  function openCompose() {
    U.$('#letterSubject').value = '';
    U.$('#letterBody').value = '';
    mood = D.moods[0];
    U.$$('#letterMood .chip').forEach(function (x, i) { x.classList.toggle('is-active', i === 0); });
    U.openModal('modalLetter');
  }

  function sendLetter() {
    var title = U.$('#letterSubject').value.trim();
    var body = U.$('#letterBody').value.trim();
    if (!body) { U.toast('正文是空的'); return; }
    if (!S.poolFor('ta').length) { U.toast('TA 还没有字卡，先去字卡库写几张'); return; }

    var cfg = S.s.config;
    var dlo = Math.max(0, Number(cfg.letterDelayMin) || 0);
    var dhi = Math.max(dlo, Number(cfg.letterDelayMax) || 0);
    var ms = Math.max(1500, (dlo + Math.random() * (dhi - dlo)) * 60000);

    var letter = {
      id: S.uid('l'), ts: Date.now(),
      title: title || '今天想跟你说',
      body: body, mood: mood,
      reply: [], pending: true, replyDue: Date.now() + ms, read: false
    };
    S.s.letters.push(letter);
    S.save();
    if (Z.home) Z.home.render();
    U.closeModal('modalLetter');
    activeId = letter.id;
    render();
    U.toast('寄出去了，等 TA 回信');
    setTimeout(function () { fillLetterReply(letter.id); }, ms);
  }

  function cardCount() {
    var c = S.s.config;
    var lo = Math.max(1, Number(c.letterCardsMin) || 2);
    var hi = Math.max(lo, Number(c.letterCardsMax) || 3);
    return lo + Math.floor(Math.random() * (hi - lo + 1));
  }

  function fillLetterReply(id) {
    var l = S.s.letters.find(function (x) { return x.id === id; });
    if (!l || l.from === 'ta' || !l.pending) return false;
    var cards = S.pickN('ta', cardCount());
    l.reply = cards.map(function (c) { return { text: c.text, tag: c.tag }; });
    l.pending = false;
    delete l.replyDue;
    S.save();
    if (U.$('#view-letters').classList.contains('is-active')) render();
    if (Z.home) Z.home.render();
    U.toast((S.s.profile.ta.name || 'TA') + ' 回信了');
    return true;
  }

  function catchUpReplies() {
    var now = Date.now();
    S.s.letters.forEach(function (l) {
      if (l.pending && l.replyDue && l.replyDue <= now) fillLetterReply(l.id);
    });
  }

  /* TA 主动写来的信 */
  function receiveFromTa() {
    if (!S.poolFor('ta').length) return false;
    var cards = S.pickN('ta', cardCount());
    if (!cards.length) return false;
    var l = {
      id: S.uid('l'), ts: Date.now(), from: 'ta',
      title: '给你的一封信', body: '',
      cards: cards.map(function (c) { return { text: c.text, tag: c.tag }; }),
      read: false
    };
    S.s.letters.push(l);
    S.save();
    render();
    var ta = S.s.profile.ta.name || 'TA';
    S.addMessage({ role: 'sys', kind: 'letter', text: ta + ' 写了一封信' });
    if (Z.home) Z.home.render();
    if (Z.home) Z.home.renderBadges();
    U.toast(ta + ' 写了一封信给你');
    var chance = Number(S.s.config.letterJumpChance);
    if (isNaN(chance)) chance = 50;
    if (!document.hidden && Math.random() * 100 < chance) {
      if (Z.app) Z.app.route('letters');
    }
    return true;
  }

  Z.letters = { init: init, render: render, receiveFromTa: receiveFromTa };
})(window);
