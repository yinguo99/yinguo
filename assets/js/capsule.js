/* ============================================================
   capsule.js — 时间胶囊
   ============================================================ */
(function (global) {
  'use strict';

  var Z = global.Z, S = Z.store, U = Z.ui;
  var list, empty, viewId = null;

  var DAY = 86400000;

  function init() {
    list = U.$('#capsuleList');
    empty = U.$('#capsuleEmpty');

    U.$('#btnCapsule').addEventListener('click', function () {
      U.$('#capsuleSubject').value = '';
      U.$('#capsuleBody').value = '';
      var d = new Date(Date.now() + 90 * DAY);
      U.$('#capsuleUnlock').value = S.dayKey(d.getTime());
      U.openModal('modalCapsule');
    });

    U.$$('#modalCapsule [data-close], #modalCapsuleView [data-close]').forEach(function (b) {
      b.addEventListener('click', function () {
        var m = b.closest('.modal');
        if (m) U.closeModal(m.id);
      });
    });

    U.$('#capsuleSave').addEventListener('click', save);
    list.addEventListener('click', function (e) {
      var del = e.target.closest('[data-del]');
      if (del) {
        e.stopPropagation();
        var id = del.closest('[data-capsule]').dataset.capsule;
        if (!confirm('把这个时间胶囊丢掉？')) return;
        S.s.capsules = S.s.capsules.filter(function (c) { return c.id !== id; });
        S.save();
        render();
        U.toast('丢掉了');
        return;
      }
      var card = e.target.closest('[data-capsule]');
      if (card) openView(card.dataset.capsule);
    });

    render();
  }

  function render() {
    if (!list) return;
    var items = S.s.capsules || [];
    empty.hidden = items.length > 0;
    list.innerHTML = '';
    items.slice().sort(function (a, b) { return a.unlockAt - b.unlockAt; }).forEach(function (c) {
      var unlocked = Date.now() >= c.unlockAt;
      var card = U.el('button', 'capsule-card' + (unlocked ? ' is-unlocked' : ''));
      card.dataset.capsule = c.id;
      card.innerHTML =
        '<span class="capsule-seal">' + (unlocked ? '启' : '封') + '</span>' +
        '<span class="capsule-main">' +
        '<b>' + U.esc(c.title || '给未来') + '</b>' +
        '<em>' + (unlocked
          ? (c.opened ? '已打开 · ' : '可以打开了 · ') + U.dateShort(c.unlockAt)
          : '还有 ' + Math.ceil((c.unlockAt - Date.now()) / DAY) + ' 天 · ' + U.dateShort(c.unlockAt)) + '</em>' +
        '</span>' +
        '<span class="capsule-del" data-del title="丢掉">✕</span>';
      list.appendChild(card);
    });
  }

  function save() {
    var title = U.$('#capsuleSubject').value.trim();
    var body = U.$('#capsuleBody').value.trim();
    var date = U.$('#capsuleUnlock').value;
    if (!body) { U.toast('还没写内容'); return; }
    if (!date) { U.toast('选个能打开的日子'); return; }
    var unlockAt = new Date(date + 'T00:00:00').getTime();
    S.s.capsules.push({
      id: S.uid('cp'), title: title || '给未来', body: body,
      created: Date.now(), unlockAt: unlockAt, opened: false
    });
    S.save();
    U.closeModal('modalCapsule');
    render();
    U.toast('封好了');
  }

  function openView(id) {
    var c = (S.s.capsules || []).find(function (x) { return x.id === id; });
    if (!c) return;
    viewId = id;
    var unlocked = Date.now() >= c.unlockAt;
    var body = U.$('#capViewBody');

    if (!unlocked) {
      body.innerHTML =
        '<div class="capsule-locked">' +
        '<span class="capsule-seal big">封</span>' +
        '<h4>' + U.esc(c.title || '给未来') + '</h4>' +
        '<p>这封信要等到 <b>' + U.dateShort(c.unlockAt) + '</b> 才能打开。</p>' +
        '<p class="dim">还有 ' + Math.ceil((c.unlockAt - Date.now()) / DAY) + ' 天</p>' +
        '</div>';
    } else {
      if (!c.opened) { c.opened = true; S.save(); }
      body.innerHTML =
        '<div class="capsule-open">' +
        '<p class="mini-label">' + U.dateShort(c.created) + ' 写的</p>' +
        '<h4>' + U.esc(c.title || '给未来') + '</h4>' +
        '<p class="capsule-text">' + U.esc(c.body) + '</p>' +
        '<p class="mini-label" style="margin-top:16px">' + U.dateShort(c.unlockAt) + ' 打开</p>' +
        '</div>';
      render();
    }
    U.openModal('modalCapsuleView');
  }

  Z.capsule = { init: init, render: render };
})(window);
