/* ============================================================
   calendar.js — 日历（纪念日 + 经期）
   ============================================================ */
(function (global) {
  'use strict';

  var Z = global.Z, S = Z.store, U = Z.ui;
  var grid, monthEl, eventList, periodList, predictEl;
  var viewDate = new Date();
  var tab = 'events';

  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function ymd(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function parse(s) {
    var p = String(s || '').split('-');
    return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
  }
  function today0() { var d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
  function addDays(d, n) { var x = new Date(d.getTime()); x.setDate(x.getDate() + n); return x; }

  function cal() {
    if (!S.s.calendar) S.s.calendar = { events: [], periods: [], cycle: 28, periodLen: 5 };
    return S.s.calendar;
  }

  function init() {
    grid = U.$('#calGrid');
    monthEl = U.$('#calMonth');
    eventList = U.$('#calEventList');
    periodList = U.$('#calPeriodList');
    predictEl = U.$('#calPredict');

    U.$('#calPrev').addEventListener('click', function () {
      viewDate = new Date(viewDate.getFullYear(), viewDate.getMonth() - 1, 1);
      render();
    });
    U.$('#calNext').addEventListener('click', function () {
      viewDate = new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 1);
      render();
    });
    U.$$('#calSeg .seg-btn').forEach(function (b) {
      b.addEventListener('click', function () {
        tab = b.dataset.cal;
        U.$$('#calSeg .seg-btn').forEach(function (x) { x.classList.toggle('is-active', x === b); });
        U.$('#calEvents').hidden = tab !== 'events';
        U.$('#calPeriod').hidden = tab !== 'period';
      });
    });

    U.$('#calEventDate').value = ymd(today0());
    U.$('#calEventAdd').addEventListener('click', addEvent);
    U.$('#calEventTitle').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') addEvent();
    });
    eventList.addEventListener('click', function (e) {
      var b = e.target.closest('[data-del]');
      if (!b) return;
      S.s.calendar.events = cal().events.filter(function (x) { return x.id !== b.dataset.del; });
      S.save(); render();
    });

    U.$('#calPeriodDate').value = ymd(today0());
    U.$('#calPeriodAdd').addEventListener('click', addPeriod);
    periodList.addEventListener('click', function (e) {
      var b = e.target.closest('[data-del]');
      if (!b) return;
      S.s.calendar.periods = cal().periods.filter(function (x) { return x.id !== b.dataset.del; });
      S.save(); render();
    });

    U.$('#calCycle').addEventListener('change', function (e) {
      cal().cycle = Math.min(60, Math.max(18, Number(e.target.value) || 28));
      S.save(); render();
    });
    U.$('#calPeriodLen').addEventListener('change', function (e) {
      cal().periodLen = Math.min(10, Math.max(2, Number(e.target.value) || 5));
      S.save(); render();
    });
  }

  function addEvent() {
    var title = U.$('#calEventTitle').value.trim();
    var date = U.$('#calEventDate').value;
    if (!title) { U.toast('先写个名字'); return; }
    if (!date) { U.toast('挑个日期'); return; }
    cal().events.push({ id: S.uid('ev'), title: title.slice(0, 16), date: date, yearly: U.$('#calEventYearly').checked });
    S.save();
    U.$('#calEventTitle').value = '';
    render();
    U.toast('记下了');
  }

  function addPeriod() {
    var date = U.$('#calPeriodDate').value;
    if (!date) { U.toast('挑个日期'); return; }
    if (cal().periods.some(function (p) { return p.start === date; })) { U.toast('这天已经记过了'); return; }
    cal().periods.push({ id: S.uid('pd'), start: date });
    S.save();
    render();
    U.toast('记下了');
  }

  function eventOn(ev, dateStr) {
    if (!ev.yearly) return ev.date === dateStr;
    return ev.date.slice(5) === dateStr.slice(5);
  }

  function isPeriodDay(dateStr) {
    var c = cal();
    var t = parse(dateStr).getTime();
    return c.periods.some(function (p) {
      var s = parse(p.start).getTime();
      return t >= s && t < s + c.periodLen * 86400000;
    });
  }

  function predictRange() {
    var c = cal();
    if (!c.periods.length) return null;
    var last = c.periods.map(function (p) { return p.start; }).sort().pop();
    var next = addDays(parse(last), Number(c.cycle) || 28);
    var t = today0().getTime();
    var guard = 0;
    while (next.getTime() + c.periodLen * 86400000 < t && guard++ < 400) {
      next = addDays(next, Number(c.cycle) || 28);
    }
    return { start: next, last: parse(last) };
  }

  function render() {
    if (!grid) return;
    var y = viewDate.getFullYear(), m = viewDate.getMonth();
    monthEl.textContent = y + ' 年 ' + (m + 1) + ' 月';

    var first = new Date(y, m, 1);
    var startPad = first.getDay();
    var days = new Date(y, m + 1, 0).getDate();
    var todayStr = ymd(today0());
    var c = cal();
    var pr = predictRange();

    grid.innerHTML = '';
    for (var i = 0; i < startPad; i++) grid.appendChild(U.el('span', 'cal-cell is-blank'));

    for (var d = 1; d <= days; d++) {
      var ds = y + '-' + pad(m + 1) + '-' + pad(d);
      var cell = U.el('span', 'cal-cell' + (ds === todayStr ? ' is-today' : ''));
      var dots = '';
      if (c.events.some(function (ev) { return eventOn(ev, ds); })) dots += '<i class="dot-event"></i>';
      if (isPeriodDay(ds)) dots += '<i class="dot-period"></i>';
      else if (pr && parse(ds) >= pr.start && parse(ds) < addDays(pr.start, Number(c.periodLen) || 5)) {
        dots += '<i class="dot-predict"></i>';
      }
      cell.innerHTML = '<b>' + d + '</b><span class="cal-dots">' + dots + '</span>';
      grid.appendChild(cell);
    }

    renderEvents();
    renderPeriods(pr);
  }

  function renderEvents() {
    var c = cal();
    eventList.innerHTML = '';
    if (!c.events.length) {
      eventList.innerHTML = '<p class="panel-note">还没有纪念日。上面加一个，比如「在一起」。</p>';
      return;
    }
    var today = today0();
    var list = c.events.map(function (ev) {
      var d = parse(ev.date);
      var occ;
      if (ev.yearly) {
        occ = new Date(today.getFullYear(), d.getMonth(), d.getDate());
        if (occ < today) occ = new Date(today.getFullYear() + 1, d.getMonth(), d.getDate());
      } else {
        occ = d;
      }
      return { ev: ev, occ: occ, days: Math.round((occ - today) / 86400000) };
    }).sort(function (a, b) { return a.days - b.days; });

    list.forEach(function (it) {
      var row = U.el('div', 'cal-row');
      var when = it.days === 0 ? '今天' : it.days > 0 ? '还有 ' + it.days + ' 天' : '已过 ' + (-it.days) + ' 天';
      row.innerHTML =
        '<div class="cal-row-main"><strong>' + U.esc(it.ev.title) + '</strong>' +
        '<span>' + U.esc(it.ev.date.slice(5).replace('-', ' / ')) + (it.ev.yearly ? ' · 每年' : '') + '</span></div>' +
        '<em class="cal-days">' + when + '</em>' +
        '<button class="mini-btn" data-del="' + it.ev.id + '" type="button">✕</button>';
      eventList.appendChild(row);
    });
  }

  function renderPeriods(pr) {
    var c = cal();
    U.$('#calCycle').value = c.cycle || 28;
    U.$('#calPeriodLen').value = c.periodLen || 5;

    if (!c.periods.length) {
      predictEl.textContent = '还没有记录。点上面「记一次开始」，就会帮你算下次。';
    } else if (pr) {
      var next = pr.start;
      var days = Math.round((next - today0()) / 86400000);
      predictEl.textContent = '上次 ' + (pr.last.getMonth() + 1) + ' 月 ' + pr.last.getDate() + ' 日 · 预计下次 ' +
        (next.getMonth() + 1) + ' 月 ' + next.getDate() + ' 日（' + (days <= 0 ? '就在这几天' : '还有 ' + days + ' 天') + '）';
    }

    periodList.innerHTML = '';
    c.periods.slice().sort(function (a, b) { return a.start < b.start ? 1 : -1; }).forEach(function (p) {
      var row = U.el('div', 'cal-row');
      row.innerHTML =
        '<div class="cal-row-main"><strong>' + U.esc(p.start.replace(/-/g, ' / ')) + '</strong><span>开始</span></div>' +
        '<button class="mini-btn" data-del="' + p.id + '" type="button">✕</button>';
      periodList.appendChild(row);
    });
  }

  Z.calendar = { init: init, render: render };
})(window);
