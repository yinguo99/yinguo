/* ============================================================
   tools.js — 小工具：做决定 / 问卷
   ============================================================ */
(function (global) {
  'use strict';

  var Z = global.Z, S = Z.store, U = Z.ui;
  var modal, decideMode = 'choice', editingId = null, currentSurvey = null;

  function init() {
    modal = U.$('#modalTools');
    U.$$('#modalTools [data-close]').forEach(function (b) {
      b.addEventListener('click', function () { U.closeModal('modalTools'); });
    });

    U.$$('.ttab-btn').forEach(function (b) {
      b.addEventListener('click', function () { switchTab(b.dataset.ttab); });
    });

    U.$$('#decideMode .seg-btn').forEach(function (b) {
      b.addEventListener('click', function () {
        decideMode = b.dataset.mode;
        U.$$('#decideMode .seg-btn').forEach(function (x) { x.classList.toggle('is-active', x === b); });
        U.$('#decideOptionsWrap').hidden = decideMode === 'yesno';
        U.$('#decideResult').hidden = true;
      });
    });

    U.$('#decideRun').addEventListener('click', runDecide);

    U.$('#surveyNew').addEventListener('click', function () { openEditor(null); });
    U.$('#surveyAddQ').addEventListener('click', function () { addQuestion('', ''); });
    U.$('#surveySave').addEventListener('click', saveSurvey);
    U.$('#surveyCancel').addEventListener('click', showHome);
    U.$('#surveyBack').addEventListener('click', showHome);
    U.$('#surveyAgain').addEventListener('click', function () {
      if (currentSurvey) fillSurvey(currentSurvey);
    });

    U.$$('[data-tool]').forEach(function (b) {
      b.addEventListener('click', function () { open(b.dataset.tool); });
    });

    renderDecideHistory();
    renderSurveyList();
  }

  function open(tab) {
    switchTab(tab || 'decide');
    showHome();
    renderSurveyList();
    renderDecideHistory();
    U.openModal('modalTools');
  }

  function switchTab(name) {
    U.$$('.ttab-btn').forEach(function (b) { b.classList.toggle('is-active', b.dataset.ttab === name); });
    U.$$('#modalTools .ttab').forEach(function (x) {
      x.classList.toggle('is-active', x.getAttribute('data-ttab') === name);
    });
  }

  /* ================= 做决定 ================= */
  function runDecide() {
    var options;
    if (decideMode === 'yesno') {
      options = ['是', '不是'];
    } else {
      options = (U.$('#decideOptions').value || '').split(/\r?\n/)
        .map(function (x) { return x.trim(); })
        .filter(Boolean);
      var seen = {};
      options = options.filter(function (x) { if (seen[x]) return false; seen[x] = 1; return true; });
      if (options.length < 2) { U.toast('至少写两个选项'); return; }
      if (options.length > 8) { options = options.slice(0, 8); }
    }

    var box = U.$('#decideResult');
    box.hidden = false;
    box.innerHTML = '<p class="dr-label">TA 正在想…</p><p class="dr-value" id="drValue">·</p>';
    var val = U.$('#drValue');
    var spin = setInterval(function () {
      val.textContent = options[Math.floor(Math.random() * options.length)];
    }, 70);

    setTimeout(function () {
      clearInterval(spin);
      var pick = options[Math.floor(Math.random() * options.length)];
      val.textContent = pick;
      if (decideMode === 'yesno') {
        val.className = 'dr-value ' + (pick === '是' ? 'yes' : 'no');
      } else {
        val.className = 'dr-value';
      }
      box.innerHTML = '<p class="dr-label">TA 的决定</p><p class="dr-value ' +
        (decideMode === 'yesno' ? (pick === '是' ? 'yes' : 'no') : '') + '">' + U.esc(pick) + '</p>' +
        '<p class="dr-sub">' + (decideMode === 'yesno' ? '就这样定了。' : '就这个，别纠结了。') + '</p>';

      S.s.decisions.unshift({
        id: S.uid('d'), ts: Date.now(), mode: decideMode,
        options: options, result: pick
      });
      if (S.s.decisions.length > 20) S.s.decisions = S.s.decisions.slice(0, 20);
      S.save();
      renderDecideHistory();
    }, 760);
  }

  function renderDecideHistory() {
    var box = U.$('#decideHistory');
    var list = S.s.decisions || [];
    if (!list.length) {
      box.innerHTML = '<li class="timeline-empty">还没有做过决定。</li>';
      return;
    }
    box.innerHTML = list.slice(0, 6).map(function (d) {
      var d2 = new Date(d.ts);
      var label = (d2.getMonth() + 1) + '.' + d2.getDate();
      var opts = d.mode === 'yesno' ? '是 / 否' : d.options.join(' / ');
      return '<li><time>' + label + '</time><span>' + U.esc(opts) +
        ' → <b>' + U.esc(d.result) + '</b></span></li>';
    }).join('');
  }

  /* ================= 问卷 ================= */
  function showHome() {
    U.$('#surveyHome').hidden = false;
    U.$('#surveyEdit').hidden = true;
    U.$('#surveyResult').hidden = true;
    U.$('#toolsTitle').textContent = '小工具';
  }

  function renderSurveyList() {
    var box = U.$('#surveyList');
    var list = S.s.surveys || [];
    if (!list.length) {
      box.innerHTML = '<p class="survey-empty">还没有问卷。点「＋ 新建问卷」，题目和选项都由你写。</p>';
      return;
    }
    box.innerHTML = '';
    list.slice().sort(function (a, b) { return b.ts - a.ts; }).forEach(function (sv) {
      var node = U.el('div', 'survey-item');
      var n = (sv.questions || []).length;
      var m = (sv.responses || []).length;
      node.innerHTML =
        '<div class="si-main"><h5>' + U.esc(sv.title || '无题问卷') + '</h5>' +
        '<p>' + n + ' 题 · 填过 ' + m + ' 次' + (m ? ' · 最近 ' + U.relTime(sv.responses[0].ts) : '') + '</p></div>' +
        '<div class="s-actions">' +
        '<button class="mini-btn" data-fill>填写</button>' +
        '<button class="mini-btn" data-edit>编辑</button>' +
        '<button class="mini-btn" data-del>删掉</button>' +
        '</div>';
      node.querySelector('[data-fill]').addEventListener('click', function () { fillSurvey(sv); });
      node.querySelector('[data-edit]').addEventListener('click', function () { openEditor(sv.id); });
      node.querySelector('[data-del]').addEventListener('click', function () {
        if (!confirm('删掉「' + (sv.title || '无题问卷') + '」？填过的记录也会一起消失。')) return;
        S.s.surveys = S.s.surveys.filter(function (x) { return x.id !== sv.id; });
        S.save();
        renderSurveyList();
        U.toast('删掉了');
      });
      box.appendChild(node);
    });
  }

  function openEditor(id) {
    editingId = id || null;
    var sv = id ? S.s.surveys.find(function (x) { return x.id === id; }) : null;
    U.$('#surveyHome').hidden = true;
    U.$('#surveyResult').hidden = true;
    U.$('#surveyEdit').hidden = false;
    U.$('#toolsTitle').textContent = sv ? '编辑问卷' : '新建问卷';
    U.$('#surveyTitle').value = sv ? sv.title : '';
    U.$('#surveyQuestions').innerHTML = '';
    var qs = sv && sv.questions.length ? sv.questions : [{ q: '', a: '' }];
    qs.forEach(function (q) { addQuestion(q.q, (q.a || []).join('\n')); });
  }

  function addQuestion(q, a) {
    var box = U.$('#surveyQuestions');
    var n = box.children.length + 1;
    var node = U.el('div', 'survey-q');
    node.innerHTML =
      '<div class="sq-head"><b>第 ' + n + ' 题</b><button class="mini-btn" data-del type="button">删掉</button></div>' +
      '<label class="field"><span>题目</span><input class="sq-q" maxlength="80" placeholder="想问他什么？" /></label>' +
      '<label class="field"><span>答案选项（一行一个）</span><textarea class="sq-a" rows="3" placeholder="是的&#10;不是&#10;看你"></textarea></label>';
    node.querySelector('.sq-q').value = q || '';
    node.querySelector('.sq-a').value = a || '';
    node.querySelector('[data-del]').addEventListener('click', function () {
      node.remove();
      renumber();
    });
    box.appendChild(node);
  }

  function renumber() {
    U.$$('#surveyQuestions .survey-q').forEach(function (n, i) {
      var b = n.querySelector('.sq-head b');
      if (b) b.textContent = '第 ' + (i + 1) + ' 题';
    });
  }

  function readQuestions() {
    var out = [];
    U.$$('#surveyQuestions .survey-q').forEach(function (n) {
      var q = n.querySelector('.sq-q').value.trim();
      var opts = n.querySelector('.sq-a').value.split(/\r?\n/)
        .map(function (x) { return x.trim(); }).filter(Boolean);
      if (!q && !opts.length) return;
      out.push({ q: q, a: opts });
    });
    return out;
  }

  function saveSurvey() {
    var title = U.$('#surveyTitle').value.trim() || '无题问卷';
    var qs = readQuestions();
    if (!qs.length) { U.toast('至少加一题'); return; }
    for (var i = 0; i < qs.length; i++) {
      if (!qs[i].q) { U.toast('第 ' + (i + 1) + ' 题还没写题目'); return; }
      if (qs[i].a.length < 2) { U.toast('第 ' + (i + 1) + ' 题至少写两个答案选项'); return; }
    }
    if (editingId) {
      var sv = S.s.surveys.find(function (x) { return x.id === editingId; });
      if (sv) { sv.title = title; sv.questions = qs; }
    } else {
      S.s.surveys.push({ id: S.uid('sv'), ts: Date.now(), title: title, questions: qs, responses: [] });
    }
    S.save();
    showHome();
    renderSurveyList();
    U.toast('存好了');
  }

  function fillSurvey(sv) {
    currentSurvey = sv;
    var answers = sv.questions.map(function (q) {
      var pool = q.a && q.a.length ? q.a : ['…'];
      return { q: q.q, a: pool[Math.floor(Math.random() * pool.length)] };
    });
    var ts = Date.now();
    if (!sv.responses) sv.responses = [];
    sv.responses.unshift({ id: S.uid('r'), ts: ts, answers: answers });
    if (sv.responses.length > 30) sv.responses = sv.responses.slice(0, 30);
    S.save();

    U.$('#surveyHome').hidden = true;
    U.$('#surveyEdit').hidden = true;
    U.$('#surveyResult').hidden = false;
    U.$('#toolsTitle').textContent = 'TA 填完了';

    U.$('#surveySheet').innerHTML =
      '<h4>' + U.esc(sv.title || '无题问卷') + '</h4>' +
      '<p class="ss-meta">' + U.fullDate(ts) + ' · 由 ' + U.esc(S.s.profile.ta.name || 'TA') + ' 填</p>' +
      answers.map(function (a, i) {
        return '<div class="ss-q"><p>' + (i + 1) + '. ' + U.esc(a.q) + '</p>' +
          '<div class="ss-a" style="animation-delay:' + (i * 90) + 'ms">' + U.esc(a.a) + '</div></div>';
      }).join('');

    renderSurveyList();
  }

  Z.tools = { init: init, open: open };
})(window);
