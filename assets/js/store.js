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
      cards: cards,
      messages: [],
      letters: [],
      calls: [],
      favorites: [],
      recent: [],
      days: [],
      daily: {}
    };
  }

  function normalize(s) {
    var base = seed();
    if (!s || typeof s !== 'object') return base;
    // 用 seed 的结构兜底，避免老版本缺字段
    var out = Object.assign(base, s);
    out.profile = Object.assign({ ta: base.profile.ta, me: base.profile.me, since: base.profile.since }, s.profile || {});
    out.profile.ta = Object.assign({ name: '他', sub: '在线 · 想你了', avatar: '', world: '' }, out.profile.ta);
    out.profile.me = Object.assign({ name: '我', avatar: '' }, out.profile.me);
    ['cards', 'messages', 'letters', 'calls', 'favorites', 'recent', 'days'].forEach(function (k) {
      if (!Array.isArray(out[k])) out[k] = base[k];
    });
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
  function flush() {
    saveTimer = null;
    try {
      global.localStorage.setItem(KEY, JSON.stringify(state));
    } catch (e) {
      if (Z.ui && Z.ui.toast) Z.ui.toast('存不下了：浏览器空间不足，去「我们 → 导出备份」清理一下', 4200);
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
    var pool = poolFor(owner);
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

  /* ---------- 每日一句 ---------- */
  function dailyQuote(force) {
    var list = Z.DATA.daily;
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
    isFav: isFav,
    intimacy: intimacy,
    dailyQuote: dailyQuote,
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
