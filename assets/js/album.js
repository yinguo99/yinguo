/* ============================================================
   album.js — 相册
   ============================================================ */
(function (global) {
  'use strict';

  var Z = global.Z, S = Z.store, U = Z.ui;
  var grid, empty, currentId = null, picker = null;

  function init() {
    grid = U.$('#photoGrid');
    empty = U.$('#albumEmpty');

    U.$('#btnPhoto').addEventListener('click', pickFiles);
    U.$$('#modalPhoto [data-close]').forEach(function (b) {
      b.addEventListener('click', function () { U.closeModal('modalPhoto'); });
    });
    U.$('#photoDelete').addEventListener('click', function () {
      if (!currentId) return;
      if (!confirm('删掉这张照片？')) return;
      S.s.photos = S.s.photos.filter(function (p) { return p.id !== currentId; });
      S.save();
      U.closeModal('modalPhoto');
      render();
      if (Z.home) Z.home.render();
      U.toast('删掉了');
    });
    grid.addEventListener('click', function (e) {
      var cell = e.target.closest('[data-photo]');
      if (cell) openPhoto(cell.dataset.photo);
    });

    render();
  }

  function render() {
    if (!grid) return;
    var photos = S.s.photos || [];
    empty.hidden = photos.length > 0;
    grid.innerHTML = '';
    photos.slice().sort(function (a, b) { return b.ts - a.ts; }).forEach(function (p) {
      var cell = U.el('button', 'photo-cell');
      cell.dataset.photo = p.id;
      var src = (Z.img && Z.img.url) ? Z.img.url(p.src) : p.src;
      cell.innerHTML = '<img src="' + U.esc(src) + '" alt="照片" loading="lazy" />';
      grid.appendChild(cell);
    });
  }

  function openPhoto(id) {
    var p = (S.s.photos || []).find(function (x) { return x.id === id; });
    if (!p) return;
    currentId = id;
    U.$('#photoBig').src = (Z.img && Z.img.url) ? Z.img.url(p.src) : p.src;
    U.$('#photoDate').textContent = U.fullDate(p.ts);
    U.openModal('modalPhoto');
  }

  function pickFiles() {
    if (!picker) {
      picker = document.createElement('input');
      picker.type = 'file';
      picker.accept = 'image/*';
      picker.multiple = true;
      picker.id = 'albumPick';
      picker.hidden = true;
      document.body.appendChild(picker);
      picker.addEventListener('change', async function () {
        var files = Array.prototype.slice.call(picker.files || []);
        picker.value = '';
        var n = 0;
        for (var i = 0; i < files.length; i++) {
          try {
            var src = await U.readImageRef(files[i], 1000);
            S.s.photos.unshift({ id: S.uid('ph'), src: src, ts: Date.now() });
            n++;
          } catch (e) { /* 跳过坏图 */ }
        }
        if (!n) { U.toast('这些图读不了'); return; }
        if (S.s.photos.length > 80) S.s.photos = S.s.photos.slice(0, 80);
        S.save();
        render();
        if (Z.home) Z.home.render();
        U.toast('收进相册了 ' + n + ' 张');
      });
    }
    picker.click();
  }

  Z.album = { init: init, render: render };
})(window);
