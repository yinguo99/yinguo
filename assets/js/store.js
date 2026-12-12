/* ============================================================
   store.js — 状态 / 本地存储 / 抽卡 / 备份
   ============================================================ */
(function (global) {
  'use strict';

  var Z = global.Z = global.Z || {};
  var KEY = 'zika.state.v1';
  var DAY = 86400000;

  function uid(p) {
    return (p || 'id') + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function defaultConfig() {
    return {
      stamp: true,
      readReceipt: true,
      readStyle: 'check',      // check | text
      quote: true,
      quoteChance: 8,          // 引用回复概率 %
      customOn: false,         // 自定义配色
      customPaper: '#fffaf1',
      customInk: '#3c342c',
      customAccent: '#c47a6e',
      tsColor: '',             // 时间戳颜色
      patChance: 12,
      patPresets: ['头', '肩膀', '脸', '手背'],
      patTemplates: ['{ta} 拍了拍 {me}', '{ta} 捏了捏 {me} 的脸颊'],
      patDecor: 'none',
      activeMsgEvery: 0,       // 小时（0 = 关）
      activeLetterEvery: 0,    // 小时（0 = 关）
      callChance: 0,           // 每小时来电话的概率 %
      callChat: false,         // 通话里能不能聊天（false=纯装饰）
      queueMode: false,        // 多气泡草稿模式
      keepAlive: true,         // 静音音频后台保活
      notify: false,           // 系统通知
      callRollAt: Date.now(),  // 上次摇来电的时间
      letterCardsMin: 2,       // 回信 / 主动来信用几张卡
      letterCardsMax: 3,
      letterDelayMin: 5,       // 写信后多久回信（分钟）
      letterDelayMax: 30,
      momentCardsMin: 2,       // 朋友圈用几张卡拼
      momentCardsMax: 4,
      patReplyChance: 10,      // 这一条回复只拍一拍的概率 %
      delayMin: 0.6,           // 回复延迟（秒）
      delayMax: 2.2,
      bubblesMin: 1,           // 一次回几条气泡
      bubblesMax: 2,
      combineMin: 2,           // 字卡拼接张数
      combineMax: 3,
      combineChance: 25,       // 拼接概率 %
      combineEnabled: true,    // 是否允许拼接
      moodMerge: true,         // 表情/颜文字能不能粘在字卡后面
      moodChance: 20,          // 粘连概率 %
      statuses: ['在线', '在写东西', '想你了', '刚睡醒', '在忙', '有点困'],
      statusEvery: 0,          // 0=每次进入刷新，>0 分钟，-1 关闭
      dailyLines: [],          // 自定义今日一句
      wallFit: 'contain',      // cover | contain
      material: 'glass',       // paper | frost | glass
      fontChat: 0.8,           // 聊天文字倍数
      fontUi: 1,               // 其他页面文字倍数
      cardBg: '',              // 首页关系卡底色
      cardImage: '',           // 首页关系卡背景图
      momentCover: '',         // 朋友圈封面
      homeWall: '',            // 主页壁纸（dataURL）
      chatWall: '',            // 聊天壁纸
      wallDim: 35,             // 壁纸遮罩 %
      accent: '#c47a6e',       // 主题色
      bubbleCss: '',           // 自定义气泡 CSS
      lastCall: 0,
      lastActiveMsg: 0,
      lastActiveLetter: 0,
      _v: 6
    };
  }

  function dayKey(ts) {
    var d = new Date(ts || Date.now());
    var m = ('0' + (d.getMonth() + 1)).slice(-2);
    var dd = ('0' + d.getDate()).slice(-2);
    return d.getFullYear() + '-' + m + '-' + dd;
  }

  function seed() {
    var cards = [];
    return {
      v: 1,
      createdAt: Date.now(),
      profile: {
        ta: { name: '他', sub: '在线 · 想你了', avatar: '', world: '' },
        me: { name: '我', avatar: '' },
        since: dayKey()
      },
      theme: 'cream',
      serif: true,
      calm: false,
      config: defaultConfig(),
      cards: cards,
      groups: [],
      messages: [],
      letters: [],
      calls: [],
      favorites: [],
      stickers: [],
      chatQueue: [],
      calendar: { events: [], periods: [], cycle: 28, periodLen: 5 },
      surveys: [],
      moments: [],
      photos: [],
      capsules: [],
      decisions: [],
      recent: [],
      days: [],
      daily: {},
      momentSeen: 0,
      chatUnread: 0
    };
  }

  function normalize(s) {
    var base = seed();
    if (!s || typeof s !== 'object') return base;
    // 用 seed 的结构兜底，避免老版本缺字段
    var out = Object.assign(base, s);
    if (out.theme !== 'night') out.theme = 'cream';
    out.profile = Object.assign({ ta: base.profile.ta, me: base.profile.me, since: base.profile.since }, s.profile || {});
    out.profile.ta = Object.assign({ name: '他', sub: '在线 · 想你了', avatar: '', world: '' }, out.profile.ta);
    out.profile.me = Object.assign({ name: '我', avatar: '' }, out.profile.me);
    ['cards', 'messages', 'letters', 'calls', 'favorites', 'recent', 'days', 'stickers', 'chatQueue', 'surveys', 'decisions', 'moments', 'photos', 'capsules', 'groups', 'calendar'].forEach(function (k) {
      if (!Array.isArray(out[k])) out[k] = base[k];
    });
    var oldCfg = s.config || {};
    out.config = Object.assign(defaultConfig(), oldCfg);
    // v1 的主动消息间隔是「分钟」，v2 改成「小时」
    if (oldCfg._v !== 2 && oldCfg._v !== 3) {
      out.config.activeMsgEvery = Math.round(((Number(oldCfg.activeMsgEvery) || 0) / 60) * 2) / 2;
    }
    if (oldCfg._v !== 6) {
      out.config.material = oldCfg.material === 'paper' ? 'paper'
        : oldCfg.material === 'frost' ? 'frost' : 'glass';
      out.config._v = 6;
    }
    if (oldCfg._v !== 4) {
      var oldFs = Number(oldCfg.fontScale) || 0.8;
      out.config.fontChat = Math.min(1.3, Math.max(0.6, oldFs));
      out.config.fontUi = 1;
      out.config._v = 4;
    }
    if (!Array.isArray(out.config.patPresets) || !out.config.patPresets.length) {
      out.config.patPresets = defaultConfig().patPresets;
    }
    if (!Array.isArray(out.config.patTemplates) || !out.config.patTemplates.length) {
      out.config.patTemplates = defaultConfig().patTemplates.slice();
    }
    if (!Array.isArray(out.config.statuses) || !out.config.statuses.length) {
      out.config.statuses = defaultConfig().statuses;
    }
    if (!out.calendar || typeof out.calendar !== 'object') {
      out.calendar = { events: [], periods: [], cycle: 28, periodLen: 5 };
    }
    // 分组兜底：从已有字卡的 tag 里推导
    if (!out.groups.length) {
      var seen = {};
      out.cards.forEach(function (c) { if (c.tag && !seen[c.tag]) { seen[c.tag] = 1; out.groups.push(c.tag); } });
    }
    out.daily = out.daily && typeof out.daily === 'object' ? out.daily : {};
    return out;
  }

  var state;
  try {
    var raw = global.localStorage.getItem(KEY);
    state = normalize(raw ? JSON.parse(raw) : null);
  } catch (e) {
    state = seed();
  }

  var listeners = [];
  var saveTimer = null;

  function save(now) {
    if (now) { flush(); return; }
    if (saveTimer) return;
    saveTimer = setTimeout(flush, 120);
  }
  function trimOldestMessages() {
    if (!Array.isArray(state.messages) || state.messages.length < 20) return 0;
    var cut = Math.max(20, Math.ceil(state.messages.length * 0.15));
    cut = Math.min(cut, state.messages.length - 10);
    if (cut <= 0) return 0;
    state.messages.splice(0, cut);
    return cut;
  }

  function flush() {
    saveTimer = null;
    var trimmed = 0;
    for (var guard = 0; guard < 10; guard++) {
      try {
        global.localStorage.setItem(KEY, JSON.stringify(state));
        if (trimmed) {
          if (Z.ui && Z.ui.toast) {
            Z.ui.toast('空间满了，已自动清掉最早的 ' + trimmed + ' 条聊天记录', 4200);
          }
          if (Z.chat && Z.app && Z.app.currentView && Z.app.currentView() === 'chat') {
            try { Z.chat.render(); } catch (e) {}
          }
          if (Z.home) { try { Z.home.renderBadges(); } catch (e) {} }
          emit();
        }
        return;
      } catch (e) {
        var n = trimOldestMessages();
        if (!n) {
          if (Z.ui && Z.ui.toast) {
            Z.ui.toast('存不下了：浏览器空间不足，先去「设置 → 数据 → 导出备份」清理一下', 4200);
          }
          return;
        }
        trimmed += n;
      }
    }
    if (Z.ui && Z.ui.toast) {
      Z.ui.toast('空间还是不够，建议导出备份后清空一次', 4200);
    }
  }

  function emit() {
    listeners.forEach(function (fn) { try { fn(state); } catch (e) { console.error(e); } });
  }

  /* ---------- 抽卡 ---------- */
  function poolFor(owner) {
    return state.cards.filter(function (c) { return c.owner === owner; });
  }

  function pick(owner, opts) {
    opts = opts || {};
    var pool = poolFor(owner).filter(function (c) {
      var k = c.kind || 'text';
      return k === 'text';
    });
    if (!pool.length) return null;
    var recent = state.recent.slice(-Math.min(10, Math.max(0, pool.length - 1)));
    var fresh = pool.filter(function (c) { return recent.indexOf(c.id) === -1; });
    var use = fresh.length ? fresh : pool;
    var total = 0;
    use.forEach(function (c) { total += Math.max(1, Number(c.weight) || 1); });
    var r = Math.random() * total;
    var chosen = null;
    for (var i = 0; i < use.length; i++) {
      var w = Math.max(1, Number(use[i].weight) || 1);
      if (r < w) { chosen = use[i]; break; }
      r -= w;
    }
    chosen = chosen || use[use.length - 1];
    state.recent.push(chosen.id);
    if (state.recent.length > 24) state.recent = state.recent.slice(-24);
    save();
    return chosen;
  }

  function pickN(owner, n) {
    var out = [], guard = 0;
    while (out.length < n && guard++ < n * 6) {
      var c = pick(owner);
      if (!c) break;
      if (out.some(function (x) { return x.id === c.id; })) continue;
      out.push(c);
    }
    return out;
  }

  /* ---------- 消息 ---------- */
  function addMessage(m) {
    var msg = Object.assign({ id: uid('m'), ts: Date.now() }, m);
    state.messages.push(msg);
    if (state.messages.length > 1200) state.messages = state.messages.slice(-1200);
    touchDay();
    save();
    return msg;
  }

  function removeMessage(id) {
    var before = state.messages.length;
    state.messages = state.messages.filter(function (m) { return m.id !== id; });
    if (state.messages.length !== before) save();
  }

  /* 相处天数（可手动改：直接写第 N 天） */
  function daysTogether() {
    var since = new Date((state.profile.since || dayKey()) + 'T00:00:00');
    var now = new Date();
    var a = new Date(since.getFullYear(), since.getMonth(), since.getDate());
    var b = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return Math.max(1, Math.round((b - a) / DAY) + 1);
  }

  function setDayN(n) {
    n = Math.max(1, Math.floor(Number(n) || 1));
    state.profile.since = dayKey(Date.now() - (n - 1) * DAY);
    save();
    return state.profile.since;
  }

  function bumpChatUnread(n) {
    state.chatUnread = Math.max(0, (state.chatUnread || 0) + (n || 1));
    save();
  }
  function clearChatUnread() {
    if (!state.chatUnread) return;
    state.chatUnread = 0;
    save();
  }

  /* 已读：TA 看一眼，我发出去的消息全部标已读 */
  function markMyRead() {
    var changed = false;
    state.messages.forEach(function (m) {
      if (m.role === 'me' && m.read === false) { m.read = true; changed = true; }
    });
    if (changed) save();
    return changed;
  }

  /* 自定义表情包 */
  function addSticker(src) {
    var item = { id: uid('st'), src: src, ts: Date.now() };
    state.stickers.unshift(item);
    if (state.stickers.length > 50) state.stickers = state.stickers.slice(0, 50);
    save();
    return item;
  }
  function removeSticker(id) {
    state.stickers = state.stickers.filter(function (x) { return x.id !== id; });
    save();
  }

  function touchDay() {
    var k = dayKey();
    if (state.days.indexOf(k) === -1) {
      state.days.push(k);
      save();
    }
  }

  /* ---------- 收藏 ---------- */
  function toggleFav(item) {
    var i = state.favorites.findIndex(function (f) { return f.key === item.key; });
    if (i >= 0) { state.favorites.splice(i, 1); save(); return false; }
    state.favorites.unshift({
      key: item.key, text: item.text, tag: item.tag || '',
      kind: item.kind || 'card', ts: Date.now()
    });
    save();
    return true;
  }
  function isFav(key) {
    return state.favorites.some(function (f) { return f.key === key; });
  }

  /* ---------- 亲密度 ---------- */
  function intimacy() {
    var msgs = state.messages.length;
    var letters = state.letters.length;
    var calls = state.calls.length;
    var days = state.days.length || 1;
    var score = Math.round(msgs * 1 + letters * 9 + calls * 6 + (days - 1) * 4);
    var levels = Z.DATA.levels;
    var lv = levels[0], next = levels[1];
    for (var i = 0; i < levels.length; i++) {
      if (score >= levels[i].at) { lv = levels[i]; next = levels[i + 1] || null; }
    }
    var base = lv.at;
    var top = next ? next.at : Math.max(score + 1, lv.at + 400);
    var pct = Math.max(0, Math.min(100, Math.round(((score - base) / (top - base)) * 100)));
    return {
      score: score, level: lv.name, pct: pct,
      next: next ? next.name : '', need: next ? Math.max(0, next.at - score) : 0,
      messages: msgs, letters: letters, calls: calls, days: days
    };
  }

  /* 状态：从预设里随机挑一个 */
  function randomStatus() {
    var list = (state.config.statuses || []).filter(function (x) { return String(x).trim(); });
    if (!list.length) return state.profile.ta.sub || '在线';
    var v = list[Math.floor(Math.random() * list.length)];
    state.profile.ta.sub = v;
    save();
    return v;
  }

  /* ---------- 每日一句 ---------- */
  function dailyQuote(force) {
    var list = (state.config.dailyLines || []).filter(function (x) { return String(x).trim(); });
    if (!list.length) return null;
    var today = dayKey();
    if (force) {
      state.daily.idx = ((state.daily.idx || 0) + 1) % list.length;
      state.daily.date = today;
    } else if (state.daily.date !== today || typeof state.daily.idx !== 'number') {
      var n = 0;
      for (var i = 0; i < today.length; i++) n = (n * 31 + today.charCodeAt(i)) % 9973;
      state.daily.idx = n % list.length;
      state.daily.date = today;
    }
    save();
    return list[state.daily.idx % list.length];
  }

  /* ---------- 导入导出 ---------- */
  function exportAll() {
    return {
      app: 'zika', v: 1, exportedAt: new Date().toISOString(),
      state: JSON.parse(JSON.stringify(state))
    };
  }

  function exportCards(owner) {
    return {
      app: 'zika.cards', v: 1,
      cards: state.cards.filter(function (c) { return !owner || c.owner === owner; }).map(function (c) {
        return { owner: c.owner, tag: c.tag, text: c.text, weight: c.weight };
      })
    };
  }

  function importAll(obj) {
    var s = obj && obj.state ? obj.state : obj;
    if (!s || !Array.isArray(s.cards)) throw new Error('文件格式不对');
    state = normalize(s);
    flush(); emit();
    return true;
  }

  /* 一键载入内置卡包（默认不预置，想要的时候再装） */
  function loadPresetPack(owner) {
    var src = owner === 'me' ? Z.DATA.me : Z.DATA.ta;
    var have = {};
    state.cards.forEach(function (c) { have[c.owner + '|' + c.text] = 1; });
    var n = 0;
    Object.keys(src).forEach(function (tag) {
      src[tag].forEach(function (text) {
        if (have[owner + '|' + text]) return;
        state.cards.push({ id: uid('c'), owner: owner, tag: tag, text: text, weight: 1, preset: true });
        n++;
      });
    });
    if (n) save();
    return n;
  }

  function addCards(list, owner) {
    var added = 0;
    list.forEach(function (c) {
      var text = String(c.text || '').trim();
      if (!text) return;
      if (text.length > 160) text = text.slice(0, 160);
      state.cards.push({
        id: uid('c'), owner: c.owner || owner || 'ta',
        tag: (c.tag || '其他').slice(0, 12), text: text,
        kind: c.kind || 'text',
        weight: Math.min(9, Math.max(1, Number(c.weight) || 1))
      });
      added++;
    });
    save();
    return added;
  }

  function resetAll() {
    state = seed();
    flush(); emit();
  }

  function clearChat() {
    state.messages = [];
    state.recent = [];
    save(); emit();
  }

  Z.store = {
    state: state,
    get s() { return state; },
    save: save,
    flush: flush,
    emit: emit,
    subscribe: function (fn) { listeners.push(fn); return function () { listeners = listeners.filter(function (f) { return f !== fn; }); }; },
    uid: uid,
    dayKey: dayKey,
    poolFor: poolFor,
    pick: pick,
    pickN: pickN,
    addMessage: addMessage,
    removeMessage: removeMessage,
    toggleFav: toggleFav,
    markMyRead: markMyRead,
    daysTogether: daysTogether,
    setDayN: setDayN,
    bumpChatUnread: bumpChatUnread,
    clearChatUnread: clearChatUnread,
    addSticker: addSticker,
    removeSticker: removeSticker,
    isFav: isFav,
    intimacy: intimacy,
    dailyQuote: dailyQuote,
    randomStatus: randomStatus,
    touchDay: touchDay,
    exportAll: exportAll,
    exportCards: exportCards,
    importAll: importAll,
    addCards: addCards,
    loadPresetPack: loadPresetPack,
    resetAll: resetAll,
    clearChat: clearChat,
    cardById: function (id) { return state.cards.find(function (c) { return c.id === id; }); }
  };
})(window);
