/* ============================================================
   moments.js — 朋友圈（微信式）
   ============================================================ */
(function (global) {
  'use strict';

  var Z = global.Z, S = Z.store, U = Z.ui, D = Z.DATA;
  var feed, empty, pendingImage = null;

  function init() {
    feed = U.$('#momentFeed');
    empty = U.$('#momentsEmpty');

    U.$('#btnPost').addEventListener('click', openPost);
    U.$('#momentsCover').addEventListener('click', pickCover);
    U.$$('#modalPost [data-close]').forEach(function (b) {
      b.addEventListener('click', function () { U.closeModal('modalPost'); });
    });
    U.$('#postSend').addEventListener('click', sendPost);
    U.$('#postImageBtn').addEventListener('click', pickImage);
    U.$('#postImageClear').addEventListener('click', clearImage);

    feed.addEventListener('click', onFeedClick);
    feed.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && e.target.matches('.moment-comment-box input')) {
        var box = e.target.closest('.moment-comment-box');
        addComment(box.closest('.moment').dataset.id, e.target.value);
        e.preventDefault();
      }
    });

    render();
  }

  function enter() {
    maybePost();
    S.s.momentSeen = Date.now();
    S.save();
    render();
  }

  function maybePost() {
    var taMoments = S.s.moments.filter(function (m) { return m.role === 'ta'; });
    var last = 0;
    taMoments.forEach(function (m) { if (m.ts > last) last = m.ts; });
    var gap = 5 * 3600000;
    if (last && Date.now() - last < gap) return;
    var first = !taMoments.length;

    var c = S.s.config;
    var lo = Math.max(1, Number(c.momentCardsMin) || 2);
    var hi = Math.max(lo, Number(c.momentCardsMax) || 4);
    var n = lo + Math.floor(Math.random() * (hi - lo + 1));
    var cards = S.pickN('ta', n);
    if (!cards.length) return;
    var text = U.joinCards(cards.map(function (x) { return x.text; }));

    S.s.moments.push({
      id: S.uid('mo'), role: 'ta', text: text,
      ts: Date.now() - (first ? (20 + Math.random() * 160) * 60000 : Math.random() * 120000),
      likes: [], comments: []
    });
    S.save();
    paintBadge();
  }

  function nameOf(role) {
    return role === 'me' ? (S.s.profile.me.name || '我') : (S.s.profile.ta.name || 'TA');
  }

  function pickCover() {
    var inp = document.getElementById('coverPick');
    if (!inp) {
      inp = document.createElement('input');
      inp.type = 'file';
      inp.accept = 'image/*';
      inp.id = 'coverPick';
      inp.hidden = true;
      document.body.appendChild(inp);
      inp.addEventListener('change', async function () {
        var f = inp.files && inp.files[0];
        inp.value = '';
        if (!f) return;
        try {
          S.s.config.momentCover = await U.readImageRef(f, 1200);
          S.save();
          render();
          U.toast('封面换好了');
        } catch (e) {
          U.toast('这张图读不了');
        }
      });
    }
    inp.click();
  }

  function render() {
    if (!feed) return;
    var list = (S.s.moments || []).slice().sort(function (a, b) { return b.ts - a.ts; });
    empty.hidden = list.length > 0;
    feed.innerHTML = '';
    list.forEach(function (m) { feed.appendChild(node(m)); });

    var cover = U.$('#momentsCover');
    if (cover) {
      var img = S.s.config.momentCover;
      var cu = (Z.img && Z.img.url) ? Z.img.url(img) : img;
      cover.style.backgroundImage = cu ? 'url("' + cu + '")' : '';
      cover.style.backgroundSize = 'cover';
      cover.style.backgroundPosition = 'center';
    }
    paintBadge();
  }

  function node(m) {
    var isMe = m.role === 'me';
    var likes = m.likes || [];
    var liked = likes.indexOf('me') > -1;
    var wrap = U.el('article', 'moment');
    wrap.dataset.id = m.id;

    var likeNames = likes.map(function (r) { return nameOf(r); });
    var social = '';
    if (likeNames.length || (m.comments || []).length) {
      social = '<div class="moment-social">' +
        (likeNames.length ? '<div class="social-like">♥ ' + U.esc(likeNames.join('，')) + '</div>' : '') +
        ((m.comments || []).length
          ? '<div class="social-comments">' + m.comments.map(function (c) {
              return '<p><b>' + U.esc(nameOf(c.role)) + '</b>：' + U.esc(c.text) + '</p>';
            }).join('') + '</div>'
          : '') +
        '</div>';
    }

    wrap.innerHTML =
      '<span class="avatar avatar-md" data-avatar="' + (isMe ? 'me' : 'ta') + '"></span>' +
      '<div class="moment-body">' +
        '<b class="moment-name">' + U.esc(nameOf(m.role)) + '</b>' +
        (m.text ? '<p class="moment-text">' + U.esc(m.text) + '</p>' : '') +
        (m.image ? '<div class="moment-imgs"><img src="' + U.esc((Z.img && Z.img.url) ? Z.img.url(m.image) : m.image) + '" alt="配图" loading="lazy" /></div>' : '') +
        '<div class="moment-bar">' +
          '<time>' + U.esc(U.relTime(m.ts)) + '</time>' +
          (isMe ? '<button class="moment-del" data-del>删掉</button>' : '') +
          '<button class="moment-toggle" data-toggle>•••</button>' +
        '</div>' +
        '<div class="moment-actions" hidden>' +
          '<button data-like>' + (liked ? '取消赞' : '♥ 赞') + '</button>' +
          '<button data-comment>评论</button>' +
        '</div>' +
        social +
        '<div class="moment-comment-box" hidden>' +
          '<input maxlength="120" placeholder="评论…" /><button class="mini-btn" data-send>发送</button>' +
        '</div>' +
      '</div>';

    var av = wrap.querySelector('[data-avatar]');
    av.style.backgroundImage = 'url("' + U.avatarFor(isMe ? 'me' : 'ta') + '")';
    return wrap;
  }

  function paintBadge() {
    var el = U.$('#badgeMoments');
    if (!el) return;
    var seen = S.s.momentSeen || 0;
    var n = (S.s.moments || []).filter(function (m) {
      return m.role === 'ta' && m.ts > seen;
    }).length;
    el.textContent = n ? String(n) : '';
  }

  function find(id) {
    return (S.s.moments || []).find(function (m) { return m.id === id; });
  }

  function onFeedClick(e) {
    var wrap = e.target.closest('.moment');
    if (!wrap) return;
    var m = find(wrap.dataset.id);
    if (!m) return;
    var actions = wrap.querySelector('.moment-actions');
    var box = wrap.querySelector('.moment-comment-box');

    if (e.target.closest('[data-toggle]')) {
      actions.hidden = !actions.hidden;
      if (!actions.hidden) box.hidden = true;
      return;
    }
    if (e.target.closest('[data-like]')) {
      m.likes = m.likes || [];
      var i = m.likes.indexOf('me');
      if (i > -1) m.likes.splice(i, 1); else m.likes.push('me');
      S.save();
      render();
      return;
    }
    if (e.target.closest('[data-comment]')) {
      actions.hidden = true;
      box.hidden = false;
      box.querySelector('input').focus();
      return;
    }
    if (e.target.closest('[data-send]')) {
      addComment(m.id, box.querySelector('input').value);
      return;
    }
    if (e.target.closest('[data-del]')) {
      if (!confirm('删掉这条朋友圈？')) return;
      S.s.moments = S.s.moments.filter(function (x) { return x.id !== m.id; });
      S.save();
      render();
      if (Z.home) Z.home.render();
      U.toast('删掉了');
    }
  }

  function addComment(id, text) {
    text = String(text || '').trim();
    if (!text) return;
    var m = find(id);
    if (!m) return;
    m.comments = m.comments || [];
    m.comments.push({ id: S.uid('cm'), role: 'me', text: text.slice(0, 120), ts: Date.now() });
    S.save();
    render();
    U.toast('评论好了');
    maybeReplyToMyComment(m);
  }

  function openPost() {
    pendingImage = null;
    U.$('#postText').value = '';
    U.$('#postImagePreview').hidden = true;
    U.$('#postImagePreview').src = '';
    U.$('#postImageClear').hidden = true;
    U.openModal('modalPost');
  }

  function pickImage() {
    var inp = document.getElementById('postImagePick');
    if (!inp) {
      inp = document.createElement('input');
      inp.type = 'file';
      inp.accept = 'image/*';
      inp.id = 'postImagePick';
      inp.hidden = true;
      document.body.appendChild(inp);
      inp.addEventListener('change', async function () {
        var f = inp.files && inp.files[0];
        inp.value = '';
        if (!f) return;
        try {
          var data = await U.readImageFit(f, 900);
          var img = U.$('#postImagePreview');
          img.src = data;
          pendingImage = (Z.img && Z.img.saveDataUrl) ? await Z.img.saveDataUrl(data) : data;
          img.hidden = false;
          U.$('#postImageClear').hidden = false;
        } catch (e) {
          U.toast('这张图读不了');
        }
      });
    }
    inp.click();
  }

  function clearImage() {
    pendingImage = null;
    U.$('#postImagePreview').hidden = true;
    U.$('#postImagePreview').src = '';
    U.$('#postImageClear').hidden = true;
  }

  function sendPost() {
    var text = U.$('#postText').value.trim();
    if (!text && !pendingImage) { U.toast('写点什么，或者配张图'); return; }
    var m = {
      id: S.uid('mo'), role: 'me', text: text, image: pendingImage || '',
      ts: Date.now(), likes: [], comments: []
    };
    S.s.moments.push(m);
    S.save();
    U.closeModal('modalPost');
    if (Z.app) Z.app.route('moments');
    render();
    U.toast('发出去了');
    taReacts(m.id);
  }

  var LIKE_CHANCE = 1.0;      // 我发朋友圈，TA 点赞
  var COMMENT_CHANCE = 0.30;  // 我发朋友圈，TA 评论
  var REPLY_CHANCE = 0.50;    // TA 发朋友圈，我评论后 TA 回评

  function replyDelayMs() {
    var c = S.s.config;
    var lo = Math.max(0, Number(c.delayMin) || 0);
    var hi = Math.max(lo, Number(c.delayMax) || lo);
    return Math.max(600, (lo + Math.random() * (hi - lo)) * 1000);
  }

  function commentFromCards() {
    var c = S.pick('ta');
    if (c && c.text) return c.text;
    return D.momentComments[Math.floor(Math.random() * D.momentComments.length)];
  }

  function taReacts(id) {
    var ta = S.s.profile.ta.name || 'TA';
    if (Math.random() < LIKE_CHANCE) {
      setTimeout(function () {
        var m = find(id);
        if (!m) return;
        m.likes = m.likes || [];
        if (m.likes.indexOf('ta') === -1) m.likes.push('ta');
        S.save();
        render();
      }, replyDelayMs());
    }

    if (Math.random() < COMMENT_CHANCE) {
      setTimeout(function () {
        var m = find(id);
        if (!m) return;
        m.comments = m.comments || [];
        m.comments.push({
          id: S.uid('cm'), role: 'ta',
          text: commentFromCards(),
          ts: Date.now()
        });
        S.save();
        render();
        U.toast(ta + ' 评论了你的朋友圈');
      }, replyDelayMs());
    }
  }

  function maybeReplyToMyComment(moment) {
    if (!moment || moment.role !== 'ta') return;
    if (Math.random() >= REPLY_CHANCE) return;
    var ta = S.s.profile.ta.name || 'TA';
    setTimeout(function () {
      var m = find(moment.id);
      if (!m) return;
      m.comments = m.comments || [];
      m.comments.push({
        id: S.uid('cm'), role: 'ta',
        text: commentFromCards(),
        ts: Date.now()
      });
      S.save();
      if (U.$('#view-moments').classList.contains('is-active')) render();
      U.toast(ta + ' 回了你的评论');
    }, replyDelayMs());
  }

  Z.moments = { init: init, render: render, enter: enter, paintBadge: paintBadge, maybePost: maybePost };
})(window);
