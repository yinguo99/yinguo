/* ============================================================
   shell.js — 微信式外壳：会话 / 通讯录 / 发现 / 我
   ============================================================ */
(function (global) {
  'use strict';
  var Z = global.Z, S = Z.store, U = Z.ui;

  function esc(s) { return U.esc(String(s == null ? '' : s)); }

  function fmtListTime(ts) {
    if (!ts) return '';
    var d = new Date(ts), now = new Date();
    function p(n) { return n < 10 ? '0' + n : '' + n; }
    if (S.dayKey(ts) === S.dayKey(Date.now())) return p(d.getHours()) + ':' + p(d.getMinutes());
    var y = new Date(now.getTime() - 86400000);
    if (S.dayKey(ts) === S.dayKey(y.getTime())) return '昨天';
    return (d.getMonth() + 1) + '/' + d.getDate();
  }

  function preview(m) {
    if (!m) return '还没有消息，去说第一句话吧';
    if (m.kind === 'image') return '[图片]';
    if (m.kind === 'transfer') return '[转账]';
    if (m.kind === 'call') return '[通话]';
    if (m.kind === 'letter') return '[来信]';
    if (m.kind === 'pat') return String(m.text || '').slice(0, 24);
    return String(m.text || '').slice(0, 30);
  }

  function renderHome() {
    var box = U.$('#wxChatList');
    if (!box) return;
    var ta = S.s.profile.ta.name || '他';
    var last = S.s.messages[S.s.messages.length - 1];
    var unread = S.s.chatUnread || 0;
    box.innerHTML =
      '<div class="wx-chat-list">' +
        '<button class="wx-chat-item' + (S.s.chatPinned ? ' is-pinned' : '') + '" data-open-chat type="button">' +
          '<span class="avatar wx-avatar" data-avatar="ta"></span>' +
          '<span class="wx-chat-body"><b>' + esc(ta) + '</b><small>' + esc(preview(last)) + '</small></span>' +
          '<span class="wx-chat-side"><time>' + esc(last ? fmtListTime(last.ts) : '') + '</time>' +
          (unread ? '<i class="wx-dot">' + (unread > 99 ? '99+' : unread) + '</i>' : '') + '</span>' +
        '</button>' +
      '</div>' +
      '<p class="wx-hint">所有对话都留在这台设备里 · 没有 AI · 不联网</p>';
    var row = box.querySelector('[data-open-chat]');
    if (row) row.addEventListener('click', function () { Z.app.route('chat'); });
    U.paintAvatars();
    refreshBadges();
  }

  function renderContacts() {
    var box = U.$('#wxContacts');
    if (!box) return;
    var ta = S.s.profile.ta.name || '他';
    box.innerHTML =
      '<div class="wx-list">' +
        '<button class="wx-cell" data-contact type="button"><span class="avatar wx-avatar" data-avatar="ta"></span><span class="wx-cell-main"><b>' + esc(ta) + '</b><small>' + esc(S.s.profile.ta.sub || '在线') + '</small></span><i class="wx-arrow">›</i></button>' +
      '</div>' +
      '<p class="wx-hint">点右上角 ＋ 添加梦角或群聊</p>';
    var row = box.querySelector('[data-contact]');
    if (row) row.addEventListener('click', function () { Z.app.route('contact'); });
    U.paintAvatars();
  }

  function renderDiscover() {
    var box = U.$('#wxDiscover');
    if (!box) return;
    var rows = [
      { ico: '🌿', name: '朋友圈', view: 'moments' },
      { ico: '🃏', name: '字卡库', view: 'cards' },
      { ico: '✉️', name: '信件', view: 'letters' },
      { ico: '🖼️', name: '相册', view: 'album' },
      { ico: '📅', name: '日历', view: 'calendar' },
      { ico: '📞', name: '通话记录', view: 'calls' },
      { ico: '🧰', name: '小工具', view: 'tools' }
    ];
    box.innerHTML = '<div class="wx-list">' + rows.map(function (r) {
      return '<button class="wx-cell" data-route="' + r.view + '" type="button"><span class="wx-ico">' + r.ico + '</span><span class="wx-cell-main"><b>' + esc(r.name) + '</b></span><i class="wx-arrow">›</i></button>';
    }).join('') + '</div>';
    box.querySelectorAll('[data-route]').forEach(function (b) {
      b.addEventListener('click', function () { Z.app.route(b.dataset.route); });
    });
  }

  function renderMe() {
    var box = U.$('#wxMe');
    if (!box) return;
    var me = S.s.profile.me.name || '我';
    box.innerHTML =
      '<button class="wx-me-card" data-profile type="button">' +
        '<span class="avatar wx-avatar-lg" data-avatar="me"></span>' +
        '<span class="wx-me-body"><b>' + esc(me) + '</b><small>Echoes · 和 ' + esc(S.s.profile.ta.name || '他') + ' 在一起</small></span>' +
        '<i class="wx-arrow">›</i>' +
      '</button>' +
      '<div class="wx-list">' +
        '<button class="wx-cell" data-settings type="button"><span class="wx-ico">⚙️</span><span class="wx-cell-main"><b>设置</b></span><i class="wx-arrow">›</i></button>' +
        '<button class="wx-cell" data-look type="button"><span class="wx-ico">🎨</span><span class="wx-cell-main"><b>外观与美化</b></span><i class="wx-arrow">›</i></button>' +
        '<button class="wx-cell" data-data type="button"><span class="wx-ico">💾</span><span class="wx-cell-main"><b>数据与备份</b></span><i class="wx-arrow">›</i></button>' +
      '</div>' +
      '<p class="wx-hint">Echoes · 字卡传讯<br />纯静态 · 无后端 · 所有内容只存本地</p>';
    box.querySelector('[data-profile]').addEventListener('click', function () { Z.app.route('profile'); });
    box.querySelector('[data-settings]').addEventListener('click', function () { Z.app.route('settings'); });
    box.querySelector('[data-look]').addEventListener('click', function () {
      Z.app.route('settings');
      if (Z.settings && Z.settings.openLook) Z.settings.openLook();
    });
    box.querySelector('[data-data]').addEventListener('click', function () {
      Z.app.route('settings');
      var tab = U.$('.set-tab[data-sec="data"]');
      if (tab) tab.click();
    });
    U.paintAvatars();
  }

  function renderProfile() {
    var box = U.$('#wxProfile');
    if (!box) return;
    var me = S.s.profile.me;
    box.innerHTML =
      '<div class="wx-list">' +
        '<div class="wx-cell" data-avatar-row><span class="avatar wx-avatar" data-avatar="me"></span><span class="wx-cell-main"><b>头像</b></span><label class="mini-btn">更换<input type="file" id="wxProfileAvatar" accept="image/*" hidden /></label><i class="wx-arrow">›</i></div>' +
        '<div class="wx-cell"><span class="wx-cell-main"><b>名字</b></span><input id="wxProfileName" class="wx-inline-input" maxlength="12" value="' + esc(me.name || '我') + '" /></div>' +
      '</div>' +
      '<p class="wx-hint">头像和名字只保存在本机</p>';
    U.paintAvatars();
    U.$('#wxProfileAvatar').addEventListener('change', async function (e) {
      var f = e.target.files && e.target.files[0];
      e.target.value = '';
      if (!f) return;
      try {
        S.s.profile.me.avatar = await U.readImageRef(f, 600);
        S.save();
        U.paintAvatars();
        U.toast('头像换好了');
      } catch (err) { U.toast('这张图读不了'); }
    });
    U.$('#wxProfileName').addEventListener('change', function (e) {
      var v = e.target.value.trim().slice(0, 12) || '我';
      S.s.profile.me.name = v;
      S.save();
      U.paintNames();
      U.toast('名字改好了');
    });
  }

  function renderContact() {
    var box = U.$('#wxContact');
    if (!box) return;
    var ta = S.s.profile.ta.name || '他';
    var moments = (S.s.moments || []).slice().sort(function (a, b) { return b.ts - a.ts; });
    var mhtml = moments.slice(0, 3).map(function (m) {
      var img = m.image ? (Z.img && Z.img.url ? Z.img.url(m.image) : m.image) : '';
      return '<span class="wx-moment-thumb">' + (img ? '<img src="' + esc(img) + '" alt="" />' : esc(String(m.text || '').slice(0, 8))) + '</span>';
    }).join('') || '<span class="wx-moment-empty">还没有朋友圈</span>';
    box.innerHTML =
      '<div class="wx-contact-card">' +
        '<div class="wx-contact-cover"></div>' +
        '<div class="wx-contact-main">' +
          '<span class="avatar wx-avatar-lg" data-avatar="ta" data-edit-avatar></span>' +
          '<div class="wx-contact-name" data-edit-name><b>' + esc(ta) + '</b><small>' + esc(S.s.profile.ta.sub || '在线') + '</small></div>' +
        '</div>' +
        '<div class="wx-contact-moments"><span class="wx-moment-label">朋友圈</span><div class="wx-moment-row">' + mhtml + '</div></div>' +
        '<div class="wx-contact-actions">' +
          '<button class="wx-contact-btn" data-say type="button">发消息</button>' +
          '<button class="wx-contact-btn" data-call type="button">通话</button>' +
        '</div>' +
      '</div>' +
      '<div class="wx-list">' +
        '<button class="wx-cell" data-status type="button"><span class="wx-cell-main"><b>状态</b></span><span class="wx-cell-side">' + esc(S.s.profile.ta.sub || '在线') + '</span><i class="wx-arrow">›</i></button>' +
        '<button class="wx-cell" data-status-lib type="button"><span class="wx-cell-main"><b>状态文案库</b></span><span class="wx-cell-side">' + ((S.s.config.statuses || []).length) + ' 条</span><i class="wx-arrow">›</i></button>' +
      '</div>';
    U.paintAvatars();
    box.querySelector('[data-say]').addEventListener('click', function () { Z.app.route('chat'); });
    box.querySelector('[data-call]').addEventListener('click', function () { Z.app.route('calls'); Z.calls.start(); });
    box.querySelector('[data-edit-name]').addEventListener('click', function () {
      var v = prompt('他的名字', S.s.profile.ta.name || '他');
      if (v == null) return;
      S.s.profile.ta.name = v.trim().slice(0, 12) || '他';
      S.save();
      U.paintNames();
      U.toast('名字改好了');
      renderContact();
    });
    var av = box.querySelector('[data-edit-avatar]');
    if (av) av.addEventListener('click', function () {
      var inp = document.getElementById('contactAvatarPick');
      if (!inp) {
        inp = document.createElement('input');
        inp.type = 'file';
        inp.accept = 'image/*';
        inp.id = 'contactAvatarPick';
        inp.hidden = true;
        document.body.appendChild(inp);
        inp.addEventListener('change', async function () {
          var f = inp.files && inp.files[0];
          inp.value = '';
          if (!f) return;
          try {
            S.s.profile.ta.avatar = await U.readImageRef(f, 600);
            S.save();
            U.paintAvatars();
            U.toast('头像换好了');
            renderContact();
          } catch (e) { U.toast('这张图读不了'); }
        });
      }
      inp.click();
    });
    box.querySelector('[data-status-lib]').addEventListener('click', function () {
      Z.app.route('cards');
      if (Z.library && Z.library.openStatus) Z.library.openStatus();
    });
    box.querySelector('[data-status]').addEventListener('click', function () {
      var v = prompt('他的状态', S.s.profile.ta.sub || '在线');
      if (v == null) return;
      S.s.profile.ta.sub = v.trim() || '在线';
      S.save();
      if (U.paintNames) U.paintNames();
      U.toast('状态改好了');
      renderContact();
    });
  }

  function renderTools() {
    var box = U.$('#wxTools');
    if (!box) return;
    box.innerHTML =
      '<div class="wx-list">' +
        '<button class="wx-cell" data-tool="decide" type="button"><span class="wx-ico">🎲</span><span class="wx-cell-main"><b>做决定</b><small>让卡牌帮你选一个</small></span><i class="wx-arrow">›</i></button>' +
        '<button class="wx-cell" data-tool="survey" type="button"><span class="wx-ico">📋</span><span class="wx-cell-main"><b>问卷</b><small>出几道题，等 TA 填</small></span><i class="wx-arrow">›</i></button>' +
      '</div>';
    box.querySelectorAll('[data-tool]').forEach(function (b) {
      b.addEventListener('click', function () { Z.tools.open(b.dataset.tool); });
    });
  }

  function refreshBadges() {
    var chat = U.$('#wxBadgeChat');
    if (chat) {
      var n = S.s.chatUnread || 0;
      chat.hidden = n === 0;
      chat.textContent = n > 99 ? '99+' : String(n);
    }
  }

  function init() {
    U.$$('#wxTabs .wx-tab').forEach(function (b) {
      b.addEventListener('click', function () { Z.app.route(b.dataset.wx); });
    });
    renderHome();
    renderContacts();
    renderDiscover();
    renderMe();
    renderTools();
    refreshBadges();
  }

  Z.shell = {
    init: init,
    renderHome: renderHome,
    renderContacts: renderContacts,
    renderDiscover: renderDiscover,
    renderMe: renderMe,
    renderTools: renderTools,
    renderProfile: renderProfile,
    renderContact: renderContact,
    refreshBadges: refreshBadges
  };
})(window);
