/* ============================================================
   us.js — 我们（亲密度 / 每日一句 / 时间线 / 备份）
   ============================================================ */
(function (global) {
  'use strict';

  var Z = global.Z, S = Z.store, U = Z.ui;
  var DAY = 86400000;

  function init() {
    U.$('#btnRerollDaily').addEventListener('click', function () {
      var q = S.dailyQuote(true);
      paintDaily(q);
    });
    U.$('#btnBackup').addEventListener('click', backup);
    U.$('#btnRestore').addEventListener('click', function () {
      window.__zikaFileIntent = 'restore';
      U.$('#filePick').click();
    });
    U.$('#btnReset').addEventListener('click', function () {
      if (!confirm('确定清空全部数据？字卡、聊天、信件、通话都会消失，且不能恢复。')) return;
      S.resetAll();
      U.toast('已经清空，重新开始');
      window.dispatchEvent(new CustomEvent('zika:reset'));
    });
    render();
  }

  function backup() {
    U.downloadJSON('字卡传讯-备份-' + S.dayKey() + '.json', S.exportAll());
    U.toast('备份导出好了');
  }

  function paintDaily(q) {
    Q = q;
    U.$('#dailyQuote').textContent = q;
    U.$('#usDaily').textContent = q;
    U.$('#usDailyDate').textContent = U.dayLabel(Date.now());
    var d = U.$('#usDaily');
    d.style.animation = 'none';
    void d.offsetWidth;
    d.style.animation = '';
  }

  var Q = '';

  function daysSince() {
    var since = new Date((S.s.profile.since || S.dayKey()) + 'T00:00:00');
    var now = new Date();
    var a = new Date(since.getFullYear(), since.getMonth(), since.getDate());
    var b = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return Math.max(1, Math.round((b - a) / DAY) + 1);
  }

  function render() {
    var i = S.intimacy();
    var days = daysSince();
    var ta = S.s.profile.ta.name || 'TA';

    U.$('#usSince').textContent = '相遇于 ' + (S.s.profile.since || '').replace(/-/g, '.') + ' · 第 ' + days + ' 天';
    U.$('#usTitle').textContent = '和 ' + ta + ' 的第 ' + days + ' 天';
    U.$('#usLevel').textContent = i.level;
    U.$('#usBar').style.width = i.pct + '%';
    U.$('#usNote').textContent = i.next
      ? '再攒 ' + i.need + ' 点就到「' + i.next + '」'
      : '已经到最顶了，剩下的慢慢过。';

    U.$('#usStats').innerHTML =
      stat(i.messages, '消息') + stat(i.letters, '信件') + stat(i.calls, '通话') + stat(days, '天数');

    paintHead(i);
    U.$('#meSub').textContent = '第 ' + days + ' 天';
    U.$('#taSub').textContent = S.s.profile.ta.sub || '在线 · 想你了';
    U.$('#topbarSub').textContent = S.s.profile.ta.sub || '今天也在等你说话';

    paintDaily(S.dailyQuote(false));
    paintTimeline();
    paintRecent();
    paintBadges();
  }

  function paintHead(i) {
    i = i || S.intimacy();
    var f = U.$('#intimacyFill'), n = U.$('#intimacyNum');
    if (f) f.style.width = i.pct + '%';
    if (n) n.textContent = i.score;
  }

  function paintRecent() {
    var box = U.$('#usRecent');
    if (!box) return;
    var cards = S.s.messages.filter(function (m) { return m.kind === 'card'; }).slice(-3).reverse();
    if (!cards.length) {
      box.innerHTML = '<p class="panel-note">还没有抽过卡。</p>';
      return;
    }
    box.innerHTML = cards.map(function (m) {
      return '<div class="recent-card"><span class="tag">' + U.esc(m.tag || '字卡') + '</span><p>' + U.esc(m.text) + '</p></div>';
    }).join('');
  }

  function stat(n, label) {
    return '<div class="us-stat"><strong>' + n + '</strong><span>' + label + '</span></div>';
  }

  function paintTimeline() {
    var map = {};
    function add(ts, text) {
      var k = S.dayKey(ts);
      (map[k] = map[k] || []).push(text);
    }
    var msgs = {};
    S.s.messages.forEach(function (m) {
      var k = S.dayKey(m.ts);
      msgs[k] = (msgs[k] || 0) + 1;
    });
    Object.keys(msgs).forEach(function (k) { add(k + 'T12:00:00', '和 ' + (S.s.profile.ta.name || 'TA') + ' 说了 ' + msgs[k] + ' 句'); });
    S.s.letters.forEach(function (l) { add(l.ts, '寄出「' + (l.title || '无题') + '」'); });
    S.s.calls.forEach(function (c) { add(c.ts, '通了 ' + U.dur(c.duration) + ' 的电话'); });

    var keys = Object.keys(map).sort().reverse().slice(0, 8);
    var el = U.$('#usTimeline');
    if (!keys.length) {
      el.innerHTML = '<li class="timeline-empty">还没有记录。说句话、寄封信、打个电话，这里就会长出东西。</li>';
      return;
    }
    el.innerHTML = keys.map(function (k) {
      var d = new Date(k + 'T12:00:00');
      var label = (d.getMonth() + 1) + '.' + d.getDate();
      return '<li><time>' + label + '</time><span>' + U.esc(map[k].slice(0, 2).join(' · ')) +
        (map[k].length > 2 ? ' 等 ' + map[k].length + ' 件' : '') + '</span></li>';
    }).join('');
  }

  function paintBadges() {
    var unread = S.s.letters.filter(function (l) { return !l.read; }).length;
    var b1 = U.$('#badgeLetters');
    if (b1) b1.textContent = unread ? String(unread) : '';
    var b2 = U.$('#badgeCards');
    if (b2) { var tc = S.s.cards.filter(function (c) { return c.owner === 'ta'; }).length; b2.textContent = tc ? String(tc) : ''; }
    var base = (S.s.profile.ta.name || 'TA') + ' · 字卡传讯';
    document.title = unread ? '(' + unread + ') ' + base : base;
  }

  Z.us = { init: init, render: render, paintBadges: paintBadges, paintHead: paintHead };
})(window);
