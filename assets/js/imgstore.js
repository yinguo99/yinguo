/* ============================================================
   imgstore.js — 图片搬到 Cache Storage，localStorage 只留短链接
   ============================================================ */
(function (global) {
  'use strict';
  var Z = global.Z;
  var CACHE = 'echoes-img-v1';
  var ready = null;

  function open() {
    if (!caches) return Promise.reject(new Error('no caches'));
    if (!ready) ready = caches.open(CACHE);
    return ready;
  }

  var map = {}, loading = {}, onReady = null;

  function url(ref) {
    if (!isRef(ref)) return ref;
    if (map[ref]) return map[ref];
    if (!loading[ref] && typeof caches !== 'undefined') {
      loading[ref] = true;
      caches.match(ref).then(function (res) {
        return res ? res.blob() : null;
      }).then(function (blob) {
        if (!blob) return;
        map[ref] = URL.createObjectURL(blob);
        if (onReady) {
          try { onReady(); } catch (e) {}
        }
      }).catch(function () {}).then(function () {
        delete loading[ref];
      });
    }
    return 'data:image/gif;base64,R0lGODlhAQABAAAAACw=';
  }

  function setReadyHandler(fn) { onReady = fn; }

  function isData(s) { return typeof s === 'string' && s.indexOf('data:image') === 0; }
  function isRef(s) { return typeof s === 'string' && /^img\//.test(s); }

  function fieldsOf(state) {
    var list = [];
    function add(obj, key) {
      if (obj && isData(obj[key])) list.push({ obj: obj, key: key });
    }
    add(state.profile && state.profile.ta, 'avatar');
    add(state.profile && state.profile.me, 'avatar');
    add(state.config, 'homeWall');
    add(state.config, 'chatWall');
    add(state.config, 'cardImage');
    add(state.config, 'momentCover');
    (state.stickers || []).forEach(function (x) { add(x, 'src'); });
    (state.photos || []).forEach(function (x) { add(x, 'src'); });
    (state.moments || []).forEach(function (x) { add(x, 'image'); });
    (state.capsules || []).forEach(function (x) { add(x, 'image'); });
    return list;
  }

  function blobToData(b) {
    return new Promise(function (resolve) {
      var fr = new FileReader();
      fr.onload = function () { resolve(fr.result); };
      fr.onerror = function () { resolve(''); };
      fr.readAsDataURL(b);
    });
  }

  function saveDataUrl(dataUrl) {
    return fetch(dataUrl).then(function (r) { return r.blob(); }).then(function (blob) {
      var id = 'i' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
      return open().then(function (c) {
        return c.put('img/' + id, new Response(blob, {
          headers: { 'Content-Type': blob.type || 'image/jpeg' }
        }));
      }).then(function () { return 'img/' + id; });
    });
  }

  function migrate(state, onProgress) {
    var list = fieldsOf(state);
    if (!list.length) return Promise.resolve(0);
    var i = 0, done = 0;
    function step() {
      if (i >= list.length) return done;
      var f = list[i++];
      var val = f.obj[f.key];
      return saveDataUrl(val).then(function (ref) {
        f.obj[f.key] = ref;
        done++;
        if (onProgress) onProgress(done, list.length);
        return step();
      }).catch(function () {
        if (onProgress) onProgress(i, list.length);
        return step();
      });
    }
    return Promise.resolve().then(step);
  }

  function exportImages(state) {
    var list = [];
    function add(obj, key) { if (obj && isRef(obj[key])) list.push({ obj: obj, key: key }); }
    add(state.profile && state.profile.ta, 'avatar');
    add(state.profile && state.profile.me, 'avatar');
    add(state.config, 'homeWall');
    add(state.config, 'chatWall');
    add(state.config, 'cardImage');
    add(state.config, 'momentCover');
    (state.stickers || []).forEach(function (x) { add(x, 'src'); });
    (state.photos || []).forEach(function (x) { add(x, 'src'); });
    (state.moments || []).forEach(function (x) { add(x, 'image'); });
    (state.capsules || []).forEach(function (x) { add(x, 'image'); });
    if (!list.length) return Promise.resolve(state);

    var i = 0;
    function step() {
      if (i >= list.length) return state;
      var f = list[i++];
      var ref = f.obj[f.key];
      return open()
        .then(function (c) { return c.match(ref); })
        .then(function (res) { return res ? res.blob() : null; })
        .then(function (b) { return b ? blobToData(b) : ''; })
        .then(function (data) { if (data) f.obj[f.key] = data; return step(); });
    }
    return Promise.resolve().then(step);
  }

  Z.img = {
    url: url,
    setReadyHandler: setReadyHandler,
    isData: isData,
    isRef: isRef,
    saveDataUrl: saveDataUrl,
    migrate: migrate,
    exportImages: exportImages
  };
})(window);
