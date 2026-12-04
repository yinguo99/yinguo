/* ============================================================
   ui.js — DOM 小工具 / 弹层 / 头像 / 时间
   ============================================================ */
(function (global) {
  'use strict';

  var Z = global.Z = global.Z || {};
  var S = Z.store;
  var WEEK = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function el(tag, cls, html) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    return n;
  }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  /* ---------- 头像 ---------- */
  var PALETTES = [
    ['#e8c9b6', '#c98b7a'], ['#dfd3b8', '#a98c5f'], ['#cfd9c8', '#7d9270'],
    ['#d9c9d6', '#a3769c'], ['#e3d2bf', '#b08355'], ['#cdd6de', '#6f8496']
  ];

  function hashOf(str) {
    var h = 0;
    str = String(str || '');
    for (var i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) % 99991;
    return h;
  }

  function defaultAvatar(name) {
    var ch = (String(name || '?').trim().slice(0, 1)) || '?';
    var p = PALETTES[hashOf(name) % PALETTES.length];
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128">' +
      '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">' +
      '<stop offset="0" stop-color="' + p[0] + '"/><stop offset="1" stop-color="' + p[1] + '"/>' +
      '</linearGradient></defs>' +
      '<rect width="128" height="128" fill="url(#g)"/>' +
      '<circle cx="100" cy="24" r="34" fill="#fff" opacity=".12"/>' +
      '<circle cx="26" cy="108" r="26" fill="#000" opacity=".06"/>' +
      '<text x="64" y="64" dominant-baseline="central" text-anchor="middle" ' +
      'font-family="Songti SC, STSong, serif" font-size="54" fill="#fffaf1" opacity=".95">' +
      ch + '</text></svg>';
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  function avatarFor(key) {
    var raw = rawAvatarFor(key);
    return (Z.img && Z.img.url) ? Z.img.url(raw) : raw;
  }

  function rawAvatarFor(key) {
    var p = S.s.profile[key] || {};
    return p.avatar || defaultAvatar(p.name);
  }

  function paintAvatars() {
    $$('[data-avatar]').forEach(function (node) {
      var key = node.getAttribute('data-avatar');
      node.style.backgroundImage = 'url("' + avatarFor(key) + '")';
      node.classList.add('has-img');
    });
  }

  function paintNames() {
    $$('[data-name]').forEach(function (node) {
      node.textContent = (S.s.profile[node.getAttribute('data-name')] || {}).name || 'TA';
    });
  }

  /* ---------- 时间 ---------- */
  function pad(n) { return ('0' + n).slice(-2); }

  function hhmm(ts) {
    var d = new Date(ts);
    return pad(d.getHours()) + ':' + pad(d.getMinutes());
  }

  function dayLabel(ts) {
    var d = new Date(ts), now = new Date();
    var key = S.dayKey(ts);
    if (key === S.dayKey(now.getTime())) return '今天 · ' + WEEK[d.getDay()];
    if (key === S.dayKey(now.getTime() - 86400000)) return '昨天 · ' + WEEK[d.getDay()];
    var y = now.getFullYear() !== d.getFullYear() ? d.getFullYear() + '年' : '';
    return y + (d.getMonth() + 1) + '月' + d.getDate() + '日 · ' + WEEK[d.getDay()];
  }

  function dateShort(ts) {
    var d = new Date(ts);
    return d.getFullYear() + '年' + (d.getMonth() + 1) + '月' + d.getDate() + '日';
  }

  function fullDate(ts) {
    var d = new Date(ts);
    return d.getFullYear() + '年' + (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + hhmm(ts);
  }

  function relTime(ts) {
    var diff = Date.now() - ts;
    if (diff < 60000) return '刚刚';
    if (diff < 3600000) return Math.floor(diff / 60000) + ' 分钟前';
    if (diff < 86400000) return Math.floor(diff / 3600000) + ' 小时前';
    if (diff < 604800000) return Math.floor(diff / 86400000) + ' 天前';
    return fullDate(ts).slice(0, 11);
  }

  function dur(sec) {
    var m = Math.floor(sec / 60), s = sec % 60;
    return pad(m) + ':' + pad(s);
  }

  /* ---------- toast ---------- */
  var toastTimer = null;
  function toast(msg, ms) {
    var wrap = $('#toastWrap');
    if (!wrap) return;
    var n = el('div', 'toast', esc(msg));
    wrap.appendChild(n);
    setTimeout(function () {
      n.style.transition = 'opacity .25s, transform .25s';
      n.style.opacity = '0';
      n.style.transform = 'translateY(6px)';
      setTimeout(function () { n.remove(); }, 260);
    }, ms || 2200);
  }

  /* ---------- 弹层 ---------- */
  var openStack = [];

  function openModal(id) {
    var m = document.getElementById(id);
    if (!m) return;
    m.hidden = false;
    document.body.style.overflow = 'hidden';
    openStack.push(id);
    var first = m.querySelector('input, textarea, button');
    if (first && window.innerWidth > 700 && /INPUT|TEXTAREA/.test(first.tagName)) {
      setTimeout(function () { first.focus(); }, 240);
    }
  }

  function closeModal(id) {
    var m = id ? document.getElementById(id) : null;
    if (!m) {
      var last = openStack.pop();
      if (last) closeModal(last);
      return;
    }
    m.hidden = true;
    openStack = openStack.filter(function (x) { return x !== id; });
    if (!openStack.length) document.body.style.overflow = '';
  }

  function closeTop() {
    var id = openStack[openStack.length - 1];
    if (id) closeModal(id);
  }

  /* ---------- 文件 ---------- */
  function downloadJSON(filename, obj) {
    var blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  function readText(file) {
    return new Promise(function (resolve, reject) {
      var r = new FileReader();
      r.onload = function () { resolve(String(r.result)); };
      r.onerror = reject;
      r.readAsText(file);
    });
  }

  function readImage(file, size) {
    size = size || 320;
    return new Promise(function (resolve, reject) {
      var r = new FileReader();
      r.onload = function () {
        var img = new Image();
        img.onload = function () {
          var side = Math.min(img.width, img.height);
          var canvas = document.createElement('canvas');
          canvas.width = canvas.height = size;
          var ctx = canvas.getContext('2d');
          ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size);
          resolve(canvas.toDataURL('image/jpeg', 0.86));
        };
        img.onerror = reject;
        img.src = r.result;
      };
      r.onerror = reject;
      r.readAsDataURL(file);
    });
  }

  function readImageFit(file, maxSide) {
    maxSide = maxSide || 1280;
    return new Promise(function (resolve, reject) {
      var r = new FileReader();
      r.onload = function () {
        var img = new Image();
        img.onload = function () {
          var scale = Math.min(1, maxSide / Math.max(img.width, img.height));
          var w = Math.round(img.width * scale), h = Math.round(img.height * scale);
          var canvas = document.createElement('canvas');
          canvas.width = w; canvas.height = h;
          canvas.getContext('2d').drawImage(img, 0, 0, w, h);
          var data = canvas.toDataURL('image/jpeg', 0.82);
          resolve(data);
          if (Z.img && Z.store) {
            setTimeout(function () {
              Z.img.migrate(Z.store.s).then(function (n) {
                if (n) Z.store.save();
              }).catch(function () {});
            }, 500);
          }
        };
        img.onerror = reject;
        img.src = r.result;
      };
      r.onerror = reject;
      r.readAsDataURL(file);
    });
  }

  function readImageRef(file, maxSide) {
    return readImageFit(file, maxSide).then(function (data) {
      if (Z.img && Z.img.saveDataUrl) return Z.img.saveDataUrl(data);
      return data;
    });
  }

  function joinCards(list) {
    var seps = ['，', '，', '，', '。', ' ', ' '];
    var out = '';
    list.forEach(function (t) {
      t = String(t).trim();
      if (!t) return;
      if (!out) { out = t; return; }
      t = t.replace(/[。！？，；、…~～]+$/, '');
      out = out.replace(/[。！？，；、…~～]+$/, '');
      out += seps[Math.floor(Math.random() * seps.length)] + t;
    });
    if (out && !/[。！？…，；、,.!?~～"」』]$/.test(out)) out += '。';
    return out;
  }

  function debounce(fn, ms) {
    var t = null;
    return function () {
      var args = arguments, self = this;
      clearTimeout(t);
      t = setTimeout(function () { fn.apply(self, args); }, ms);
    };
  }

  Z.ui = {
    $: $, $$: $$, el: el, esc: esc,
    joinCards: joinCards,
    toast: toast, openModal: openModal, closeModal: closeModal,
    paintAvatars: paintAvatars, paintNames: paintNames, avatarFor: avatarFor, defaultAvatar: defaultAvatar,
    hhmm: hhmm, dayLabel: dayLabel, fullDate: fullDate, dateShort: dateShort, relTime: relTime, dur: dur,
    downloadJSON: downloadJSON, readText: readText, readImage: readImage, readImageFit: readImageFit, readImageRef: readImageRef,
    debounce: debounce, closeTop: closeTop,
    get openStack() { return openStack; }
  };
})(window);
