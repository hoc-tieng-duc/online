/* =====================================================================
 * JsLearn — Từ vựng (SRS), Ngữ pháp, Chia động từ, Đọc, Nghe, Luyện thi
 * ===================================================================== */

/* ---------------------------- SRS ---------------------------- */
// Thẻ: [intervalNgày, ease×100, ngàyĐếnHạn, sốLầnÔn, sốLầnQuên]
var PENDING = { srs: {}, xp: 0, n: 0 };
function srsNext(card, q) {
  var t = vnDay();
  var c = card ? card.slice() : [0, 250, t, 0, 0];
  var iv = Number(c[0]) || 0, ef = Number(c[1]) || 250, reps = Number(c[3]) || 0, lapses = Number(c[4]) || 0;
  if (q === 0) return [0, Math.max(130, ef - 20), t, 0, lapses + 1];
  if (reps === 0) iv = [0, 1, 1, 3][q];
  else if (reps === 1) iv = [0, 2, 3, 6][q];
  else iv = Math.max(iv + 1, Math.round(iv * [0, 1.2, ef / 100, ef / 100 * 1.3][q]));
  ef = Math.max(130, ef + [0, -15, 0, 15][q]);
  return [iv, ef, t + iv, reps + 1, lapses];
}
function ivLabel(card, q) { if (q === 0) return 'ôn lại ngay'; var n = srsNext(card, q)[0]; return n >= 30 ? Math.round(n / 30) + ' tháng' : n + ' ngày'; }
function srsRate(id, q) {
  var nc = srsNext(S.srs[id], q);
  S.srs[id] = nc; PENDING.srs[id] = nc; PENDING.xp += q === 0 ? 1 : 2; PENDING.n++;
  if (PENDING.n >= 10) flushSrs();
}
function flushSrs() {
  if (!PENDING.n) return Promise.resolve();
  var payload = { updates: PENDING.srs, xp: PENDING.xp };
  PENDING = { srs: {}, xp: 0, n: 0 };
  return call('saveSrs', payload).then(function (d) { S.stats = d.stats; }).catch(function (e) {
    errToast(e);
    for (var k in payload.updates) PENDING.srs[k] = payload.updates[k];
    PENDING.xp += payload.xp; PENDING.n = Object.keys(PENDING.srs).length;
  });
}
window.addEventListener('beforeunload', function () { if (PENDING.n) flushSrs(); });
function addToFlashcards(id) {
  if (S.srs[id]) { toast('Từ này đã có trong flashcard'); return; }
  var c = [0, 250, vnDay(), 0, 0];
  S.srs[id] = c; PENDING.srs[id] = c; PENDING.n++;
  flushSrs().then(function () { toast('Đã lưu vào flashcard ✓', 'ok'); });
}

/* ---------------------------- BỐ CỤC CHUNG ---------------------------- */
/* Chế độ "vừa 1 màn hình": thân trang không cuộn, các khung bên trong tự cuộn */
function setFit(on) {
  document.body.classList.toggle('fit', !!on);
  var tb = $('topbar'); if (tb) document.documentElement.style.setProperty('--topbar', tb.offsetHeight + 'px');
}
/* Hai cột: trái / phải (trên điện thoại xếp chồng) */
function split2(left, right, cls) {
  return '<div class="split ' + (cls || '') + '"><div class="pane pane-l">' + left + '</div><div class="pane pane-r">' + right + '</div></div>';
}
function askAi(q) { go('ai', { tab: 'tutor', q: q }); }
function askAiBtn(q, label) { return '<button type="button" class="btn ghost sm" onclick="event.stopPropagation();askAi(' + jsq(q) + ')">🤖 ' + (label || 'Hỏi AI') + '</button>'; }

/* Câu hỏi trắc nghiệm: bản dịch câu hỏi hiện ngay dưới câu hỏi, bản dịch đáp án dưới từng đáp án */
function qHtml(q, i, domId, pickFn, ref) {
  var ovi = q.options_vi || [];
  var hasTr = !!(q.q_vi || ovi.length);
  var hid = trAuto() ? '' : ' hidden';
  return '<div class="ex" id="' + domId + '"><div class="q">' + (i + 1) + '. ' + esc(q.q) +
    (hasTr ? ' <button type="button" class="tr-btn qtr-btn" onclick="toggleQTr(this)">' + (trAuto() ? QTR_HIDE : QTR_SHOW) + '</button>' : '') + (ref ? aeBtn(ref.tab, ref.id, ref.path) : '') + '</div>' +
    (q.q_vi ? '<div class="qtr q-vi' + hid + '">' + esc(q.q_vi) + '</div>' : '') +
    '<div class="opts">' + (q.options || []).map(function (o, j) {
      return '<button type="button" class="opt" onclick="' + pickFn(j) + '"><span class="o-l">' + String.fromCharCode(65 + j) + '</span><span class="o-t">' + esc(o) +
        (ovi[j] ? '<span class="qtr o-vi' + hid + '">' + esc(ovi[j]) + '</span>' : '') + '</span></button>';
    }).join('') + '</div><div class="fbk"></div></div>';
}
function toggleQTr(btn) {
  var box = btn.closest('.ex'); if (!box) return;
  var els = box.querySelectorAll('.qtr'); var show = els.length && els[0].classList.contains('hidden');
  els.forEach(function (e) { e.classList.toggle('hidden', !show); });
  btn.textContent = show ? QTR_HIDE : QTR_SHOW;
}


/* Hội thoại: tô màu từng nhân vật ("Tên: lời nói"), dùng cho bài đọc, transcript, bản dịch, đề thi */
var SPK_RE = /^((?:Dr\.|Prof\.|Fr\.|Hr\.)?\s?[A-ZÄÖÜÀ-Ỹ][^:\n]{0,30}?):\s+(\S.*)$/;
function spkName(line) {
  var m = SPK_RE.exec(String(line || '').trim());
  if (!m || m[1].split(/\s+/).length > 4) return null;
  return { name: m[1], text: m[2] };
}
function isDialog(text) {
  var lines = String(text || '').split('\n').filter(function (l) { return l.trim(); });
  var hit = lines.filter(function (l) { return spkName(l); }).length;
  return hit >= 2 && hit >= lines.length / 2;
}
function dialogHtml(text, fmt, map) {
  fmt = fmt || esc;
  if (!isDialog(text)) return fmt(text);
  map = map || {};
  return String(text).split('\n').filter(function (l) { return l.trim(); }).map(function (l) {
    var m = spkName(l);
    if (!m) return '<div class="dl">' + fmt(l) + '</div>';
    if (map[m.name] === undefined) map[m.name] = Object.keys(map).length;
    return '<div class="dl spk' + (map[m.name] % 6) + '"><span class="spk-n">' + esc(m.name) + ':</span> ' + fmt(m.text) + '</div>';
  }).join('');
}
/* Bản dịch đối chiếu trong cửa sổ bật lên: dòng ↔ dòng, đoạn ↔ đoạn (câ ↔ câu nếu khớp số câu) */
function splitSentences(p) { return (String(p).match(/[^.!?…]+(?:[.!?…]+["“”»«']*|$)\s*/g) || [p]).map(function (x) { return x.trim(); }).filter(String); }
function alignRows(de, vi) {
  var a = String(de || '').split(/\n+/).map(function (x) { return x.trim(); }).filter(String);
  var b = String(vi || '').split(/\n+/).map(function (x) { return x.trim(); }).filter(String);
  if (a.length !== b.length) return [[a.join('\n'), b.join('\n')]];
  var rows = [];
  a.forEach(function (p, i) {
    var sa = splitSentences(p), sb = splitSentences(b[i]);
    if (sa.length > 1 && sa.length === sb.length) sa.forEach(function (s, j) { rows.push([s, sb[j], j === 0]); });
    else rows.push([p, b[i], true]);
  });
  return rows;
}
var PAR = {};
function parallelBtn(de, vi, title) {
  if (!vi) return '';
  var k = 'p' + Object.keys(PAR).length; PAR[k] = { de: de, vi: vi, title: title };
  return '<button type="button" class="btn light sm" onclick="showParallel(\'' + k + '\')">🇻🇳 Bản dịch đối chiếu</button>';
}
function showParallel(k) {
  var x = PAR[k]; if (!x) return;
  var rows = alignRows(x.de, x.vi), map = {};
  var cell = function (t, n) { var m = spkName(t); return m ? '<span class="spk-n">' + esc(m.name) + ':</span> ' + esc(m.text) : esc(t); };
  modal('<h2>' + esc(x.title || 'Bản dịch đối chiếu') + '</h2><p class="small muted">Mỗi hàng: câu/đoạn tiếng Đức bên trái, bản dịch tiếng Việt bên phải.</p>' +
    '<div class="par-table">' + rows.map(function (r) {
      var m = spkName(r[0]), sp = '';
      if (m) { if (map[m.name] === undefined) map[m.name] = Object.keys(map).length; sp = ' spk' + (map[m.name] % 6); }
      return '<div class="par-row' + (r[2] ? ' new-p' : '') + sp + '"><div class="par-de">' + cell(r[0]) + '</div><div class="par-vi">' + cell(r[1]) + '</div></div>';
    }).join('') + '</div>', true);
}

/* ---------------------------- TỪ VỰNG ---------------------------- */
var VMODES = { flash: '🃏 Flashcard', mcq: '✅ Trắc nghiệm', type: '⌨️ Gõ từ' };
function vMode() { var m = store('dm_vmode'); return VMODES[m] ? m : 'flash'; }
function setVMode(m) { store('dm_vmode', m); }

function viewVocab(p) {
  p = p || {};
  if (p.mode === 'review') return startReview();
  loading();
  getContent('vocab', S.level).then(function (d) {
    var head = '<div class="row"><h1 style="margin:0">🗂️ Từ vựng (Wortschatz)</h1><span class="spacer"></span>' + levelPills(S.level, 'vocabLevel') + '</div>' +
      '<div class="tabs" style="margin-top:14px"><button class="' + (p.tab !== 'table' ? 'on' : '') + '" onclick="go(\'vocab\')">📚 Học từ</button>' +
      '<button class="' + (p.tab === 'table' ? 'on' : '') + '" onclick="go(\'vocab\',{tab:\'table\'})">📋 Bảng từ vựng</button></div>';
    if (d.locked) { app.innerHTML = head + lockedBox(S.level); return; }
    if (p.tab === 'table') { app.innerHTML = head + '<div id="vtBox"></div>'; vocabTable(d.items, p.topic || ''); if (p.q) { $('vtQ').value = p.q; vtRender(); } return; }
    var items = d.items;
    var topics = {};
    items.forEach(function (v) { var t = v.topic || 'Khác'; (topics[t] = topics[t] || []).push(v); });
    var due = dueIds().length;
    var newCount = items.filter(function (v) { return !S.srs[v.id]; }).length;
    var m = vMode();
    S.vItems = items;
    app.innerHTML = head + '<div style="margin-top:14px">' + pageSearch('vTopics', 'Tìm từ vựng ' + S.level + ' (từ tiếng Đức, nghĩa tiếng Việt, ví dụ, chủ điểm…)', 'vocabSearch()') + '</div><div id="vsRes"></div>' +
      '<div class="card" style="margin-bottom:16px"><div class="row"><b>Cách học:</b><div class="pills" id="vmPills">' + Object.keys(VMODES).map(function (k) {
        return '<button class="' + (k === m ? 'on' : '') + '" onclick="setVMode(\'' + k + '\');document.querySelectorAll(\'#vmPills button\').forEach(function(b){b.classList.remove(\'on\')});this.classList.add(\'on\')">' + VMODES[k] + '</button>';
      }).join('') + '</div><span class="small muted">Có thể đổi cách học ngay trong lúc học.</span></div></div>' +
      '<div class="grid g3">' +
      '<div class="card"><h3>📅 Ôn tập hôm nay</h3><p class="kpi"><span class="v">' + due + '</span><span class="l">thẻ đến hạn (mọi cấp độ)</span></p><button class="btn yellow block" ' + (due ? '' : 'disabled') + ' onclick="go(\'vocab\',{mode:\'review\'})">Ôn tập</button></div>' +
      '<div class="card"><h3>✨ Học từ mới</h3><p class="kpi"><span class="v">' + newCount + '</span><span class="l">từ ' + S.level + ' chưa học / ' + items.length + ' từ</span></p><div class="row"><button class="btn" ' + (newCount ? '' : 'disabled') + ' onclick="startLearn(\'\',10)">10 từ mới</button><button class="btn light" ' + (newCount ? '' : 'disabled') + ' onclick="startLearn(\'\',20)">20 từ</button></div></div>' +
      '<div class="card"><h3>🎨 Mã màu giống</h3><p><span class="der">der</span> giống đực · <span class="die">die</span> giống cái · <span class="das">das</span> giống trung</p><p class="small muted">Phím tắt: ← → chuyển từ, Space lật thẻ, 1–4 chọn đáp án / mức độ nhớ, Enter kiểm tra.</p></div></div>' +
      '<div class="section-title"><h2>Chủ điểm</h2><span class="muted small">' + Object.keys(topics).length + ' chủ điểm</span></div><div class="grid g3" id="vTopics">' +
      Object.keys(topics).map(function (t) {
        var arr = topics[t]; var learned = arr.filter(function (v) { return S.srs[v.id]; }).length;
        return '<div class="card"' + psData(t, arr.map(function (v) { return v.word + ' ' + v.meaning_vi; }).join(' ')) + '><h3>' + esc(t) + '</h3><div class="progress"><div style="width:' + (learned * 100 / arr.length) + '%"></div></div>' +
          '<p class="small muted">' + learned + ' / ' + arr.length + ' từ đã học</p><div class="row"><button class="btn sm" onclick="startTopic(' + jsq(t) + ')">Học</button>' +
          '<button class="btn sm ghost" onclick="go(\'vocab\',{tab:\'table\',topic:' + jsq(t) + '})">Danh sách</button></div></div>';
      }).join('') + '</div>';
    vocabSearch();
  }).catch(function (e) { app.innerHTML = '<div class="card">' + esc(e.message) + '</div>'; });
}
/* Tìm từ ngay trên trang Từ vựng: hiện danh sách từ khớp + lọc thẻ chủ điểm */
function vocabSearch() {
  psFilter('vTopics');
  var q = psQuery(), box = $('vsRes'); if (!box) return;
  if (!q) { box.innerHTML = ''; return; }
  var hits = (S.vItems || []).filter(function (v) { return psMatch(foldText([v.article, v.word, v.plural, v.meaning_vi, v.example_de, v.example_vi, v.synonyms, v.topic].join(' ')), q); });
  var c = $('psCount'); if (c) c.textContent = hits.length + ' từ khớp';
  var em = $('vTopicsEmpty'); if (em) em.style.display = 'none';
  box.innerHTML = '<div class="card vs-res" style="margin-bottom:16px"><div class="row"><h3 style="margin:0">🔎 ' + hits.length + ' từ khớp „' + esc($('psQ').value) + '“</h3><span class="spacer"></span>' +
    (hits.length ? '<button class="btn sm" onclick="runStudy(vsHits(),\'list\',\'Kết quả tìm kiếm\')">▶ Học các từ này</button>' : '') +
    (hits.length > 20 ? '<button class="btn sm ghost" onclick="go(\'vocab\',{tab:\'table\',q:$(\'psQ\').value})">Xem tất cả trong bảng</button>' : '') + '</div>' +
    (hits.length ? '<div class="table-scroll" style="margin-top:10px"><table class="list vt">' + hits.slice(0, 20).map(function (v) {
      var art = artClass(v.article);
      return '<tr><td><span class="' + art + '">' + esc(v.article) + '</span> <b class="' + art + '">' + esc(v.word) + '</b>' + (v.plural && v.plural !== '—' ? '<div class="small muted">' + esc(v.plural) + '</div>' : '') + '</td><td>' + esc(v.meaning_vi) + '</td><td class="small">' + esc(v.example_de) + trBox(v.example_vi, true) + '</td><td class="small muted">' + esc(v.topic || '') + '</td>' +
        '<td class="nowrap">' + speakBtn((v.article ? v.article + ' ' : '') + v.word) + ' ' + (S.srs[v.id] ? '<span title="Đã học">✓</span>' : '<button class="btn sm light" title="Lưu vào flashcard" onclick="addToFlashcards(' + jsq(v.id) + ');this.outerHTML=\'✓\'">+</button>') + aeBtn('Vocab', v.id) + '</td></tr>';
    }).join('') + '</table></div>' : '<p class="muted small" style="margin:8px 0 0">Không có từ nào khớp ở cấp ' + esc(S.level) + '. Thử cấp độ khác hoặc từ khóa ngắn hơn.</p>') + '</div>';
}
function vsHits() { var q = psQuery(); return (S.vItems || []).filter(function (v) { return psMatch(foldText([v.article, v.word, v.plural, v.meaning_vi, v.example_de, v.example_vi, v.synonyms, v.topic].join(' ')), q); }); }
function vocabLevel(lv) { setLevel(lv); viewVocab({ tab: S.params.tab }); }

/* ----- Bảng từ vựng: tìm, lọc, phân trang ----- */
var VT = null;
function vocabTable(items, topic) {
  var topics = {}; items.forEach(function (v) { topics[v.topic || 'Khác'] = 1; });
  VT = { items: items, page: 0, per: 50 };
  S.aeHook = function (saved) { aePatchList(VT.items, saved); if ($('vtTable')) vtRender(); };
  $('vtBox').innerHTML = '<div class="card vt-filters"><div class="row">' +
    '<input type="text" id="vtQ" placeholder="Tìm từ, nghĩa, ví dụ…" oninput="VT.page=0;vtRender()" style="flex:2;min-width:180px">' +
    '<select id="vtTopic" onchange="VT.page=0;vtRender()" style="flex:1;min-width:150px"><option value="">Tất cả chủ điểm</option>' + Object.keys(topics).map(function (t) { return '<option' + (t === topic ? ' selected' : '') + '>' + esc(t) + '</option>'; }).join('') + '</select>' +
    '<select id="vtType" onchange="VT.page=0;vtRender()" style="width:auto"><option value="">Mọi loại từ</option><option value="n">Danh từ</option><option value="v">Động từ</option><option value="o">Từ khác</option></select>' +
    '<select id="vtSt" onchange="VT.page=0;vtRender()" style="width:auto"><option value="">Mọi trạng thái</option><option value="new">Chưa học</option><option value="done">Đã học</option></select>' +
    '</div><div class="row" style="margin-top:10px"><span class="small muted" id="vtCount"></span><span class="spacer"></span>' +
    '<button class="btn sm" onclick="vtStudy()">▶ Học các từ đang lọc</button>' + trAllBtn('🇻🇳 Hiện dịch ví dụ', 'ghost') + '</div></div><div id="vtTable"></div>';
  vtRender();
}
function vtFiltered() {
  var q = foldText($('vtQ').value), t = $('vtTopic').value, ty = $('vtType').value, st = $('vtSt').value;
  var verbSet = VERBS ? VERBS.reduce(function (m, v) { m[v.infinitive] = 1; return m; }, {}) : null;
  return VT.items.filter(function (v) {
    if (t && (v.topic || 'Khác') !== t) return false;
    var kind = v.article ? 'n' : (/^(sich )?[a-zäöüß]+(n|ern|eln)$/.test(v.word) && (!verbSet || verbSet[v.word.replace(/^sich /, '')] || /en$/.test(v.word)) ? 'v' : 'o');
    if (ty && kind !== ty) return false;
    if (st === 'new' && S.srs[v.id]) return false;
    if (st === 'done' && !S.srs[v.id]) return false;
    return psMatch(foldText([v.article, v.word, v.plural, v.meaning_vi, v.example_de, v.example_vi, v.synonyms].join(' ')), q);
  });
}
function vtRender() {
  var arr = vtFiltered();
  var pages = Math.max(1, Math.ceil(arr.length / VT.per));
  VT.page = Math.min(VT.page, pages - 1);
  var rows = arr.slice(VT.page * VT.per, (VT.page + 1) * VT.per);
  $('vtCount').textContent = arr.length + ' từ';
  $('vtTable').innerHTML = '<div class="table-scroll" style="margin-top:12px"><table class="list vt"><tr><th>Từ</th><th>Số nhiều</th><th>Nghĩa</th><th>Ví dụ</th><th>Chủ điểm</th><th>Cấp</th><th></th></tr>' +
    rows.map(function (v) {
      var art = artClass(v.article);
      return '<tr><td><span class="' + art + '">' + esc(v.article) + '</span> <b class="' + art + '">' + esc(v.word) + '</b>' + (v.ipa ? '<div class="small muted">/' + esc(v.ipa) + '/</div>' : '') + '</td>' +
        '<td>' + esc(v.plural && v.plural !== '—' ? v.plural : '') + '</td><td>' + esc(v.meaning_vi) + (v.synonyms ? '<div class="small muted">≈ ' + esc(v.synonyms) + '</div>' : '') + '</td>' +
        '<td class="small">' + esc(v.example_de) + trBox(v.example_vi, true) + '</td><td class="small">' + esc(v.topic || '') + '</td><td><span class="chip">' + esc(v.level) + '</span></td>' +
        '<td class="nowrap">' + speakBtn((v.article ? v.article + ' ' : '') + v.word) + ' ' + (S.srs[v.id] ? '<span title="Đã học">✓</span>' : '<button class="btn sm light" title="Lưu vào flashcard" onclick="addToFlashcards(' + jsq(v.id) + ');this.outerHTML=\'✓\'">+</button>') +
        ' <button class="btn sm ghost" title="Hỏi AI về từ này" onclick="askAi(' + jsq('Giải thích từ „' + (v.article ? v.article + ' ' : '') + v.word + '“ (' + v.meaning_vi + '): cách dùng, ví dụ, từ hay đi kèm.') + ')">🤖</button>' + aeBtn('Vocab', v.id) + '</td></tr>';
    }).join('') + '</table></div>' +
    (pages > 1 ? '<div class="row" style="justify-content:center;margin-top:12px"><button class="btn sm ghost" ' + (VT.page ? '' : 'disabled') + ' onclick="VT.page--;vtRender()">◀</button><span class="small">Trang ' + (VT.page + 1) + ' / ' + pages + '</span><button class="btn sm ghost" ' + (VT.page < pages - 1 ? '' : 'disabled') + ' onclick="VT.page++;vtRender()">▶</button></div>' : '');
}
function vtStudy() { var arr = vtFiltered(); if (!arr.length) return toast('Không có từ nào.'); runStudy(arr, 'list', 'Danh sách đã lọc'); }

/* ----- Bắt đầu phiên học ----- */
function startLearn(topic, n) {
  var d = S.cache['vocab_' + S.level];
  var pool = d.items.filter(function (v) { return !S.srs[v.id] && (!topic || (v.topic || 'Khác') === topic); });
  if (!pool.length) { toast('Bạn đã học hết từ của phần này 🎉'); return; }
  runStudy(pool.slice(0, n || 10), 'learn', 'Từ mới ' + S.level);
}
function startTopic(t) {
  var d = S.cache['vocab_' + S.level];
  var arr = d.items.filter(function (v) { return (v.topic || 'Khác') === t; });
  arr = arr.filter(function (v) { return !S.srs[v.id]; }).concat(arr.filter(function (v) { return S.srs[v.id]; }));
  runStudy(arr, 'topic', t);
}
function startReview() {
  loading();
  var ids = dueIds();
  if (!ids.length) { app.innerHTML = '<div class="card empty"><div style="font-size:40px">🎉</div><h2>Không còn thẻ nào cần ôn hôm nay</h2><button class="btn" onclick="go(\'vocab\')">Về trang từ vựng</button></div>'; return; }
  var levels = {};
  ids.forEach(function (id) { var m = /^V-(A1|A2|B1|B2|C1|C2)-/.exec(id); if (m) levels[m[1]] = 1; });
  var lvList = Object.keys(levels);
  if (!lvList.length) lvList = [S.level];
  Promise.all(lvList.map(function (lv) { return getContent('vocab', lv); })).then(function (res) {
    var map = {};
    res.forEach(function (d) { if (!d.locked) d.items.forEach(function (v) { map[v.id] = v; }); });
    var cards = shuffle(ids.filter(function (id) { return map[id]; }).map(function (id) { return map[id]; })).slice(0, 50);
    if (!cards.length) { app.innerHTML = '<div class="card empty">Không tải được thẻ cần ôn (có thể cấp độ đã bị khóa).</div>'; return; }
    runStudy(cards, 'review', 'Ôn tập');
  }).catch(function (e) { app.innerHTML = '<div class="card">' + esc(e.message) + '</div>'; });
}

/* ----- Phiên học: 1 màn hình, nút từ trước / từ sau ----- */
var VS = null;
function runStudy(list, src, title) {
  var lvPool = (S.cache['vocab_' + S.level] || {}).items || [];
  VS = { list: list.slice(), i: 0, src: src, title: title, flipped: false, res: {}, pool: lvPool.length >= 8 ? lvPool : list, rev: false, opts: {} };
  setFit(true);
  S.aeHook = function (saved) { aePatchList(VS.list, saved); aePatchList(VS.pool, saved); renderStudy(); };
  renderStudy();
}
function studyMode(m) { setVMode(m); VS.flipped = false; renderStudy(); }
function studyGo(d) {
  if (!VS) return;
  var n = VS.i + d; if (n < 0 || n >= VS.list.length) { if (n >= VS.list.length) return studyEnd(); return; }
  VS.i = n; VS.flipped = false; renderStudy();
}
function studyEnd() {
  flushSrs();
  var n = VS.list.length, done = Object.keys(VS.res).length, ok = Object.keys(VS.res).filter(function (k) { return VS.res[k]; }).length;
  setFit(false);
  app.innerHTML = '<div class="card empty"><div style="font-size:46px">🎉</div><h2>Xong ' + done + ' / ' + n + ' từ</h2>' + (done ? '<p>Đúng / nhớ: <b>' + ok + '</b> · Chưa nhớ: <b>' + (done - ok) + '</b></p>' : '') + '<p class="muted">Tiến độ đã được lưu.</p>' +
    '<div class="row" style="justify-content:center"><button class="btn" onclick="runStudy(VS.list,VS.src,VS.title)">Học lại danh sách này</button><button class="btn light" onclick="go(\'vocab\')">Về trang từ vựng</button></div></div>';
}
function studyRecord(v, ok, q) {
  if (VS.res[v.id] !== undefined) return;
  VS.res[v.id] = ok;
  srsRate(v.id, q === undefined ? (ok ? 2 : 0) : q);
}
function renderStudy() {
  if (!VS) return;
  var v = VS.list[VS.i], m = vMode(), n = VS.list.length;
  var top = '<div class="study-top"><button class="btn ghost sm" onclick="flushSrs();setFit(false);go(\'vocab\')">← Thoát</button>' +
    '<span class="study-title">' + esc(VS.title) + '</span>' + aeBtn('Vocab', v.id, null, 'Sửa từ') + '<span class="spacer"></span>' +
    '<div class="pills sm">' + Object.keys(VMODES).map(function (k) { return '<button class="' + (k === m ? 'on' : '') + '" onclick="studyMode(\'' + k + '\')">' + VMODES[k] + '</button>'; }).join('') + '</div></div>' +
    '<div class="row small" style="gap:8px"><div class="progress" style="flex:1"><div style="width:' + ((VS.i + 1) * 100 / n) + '%"></div></div><b>' + (VS.i + 1) + ' / ' + n + '</b></div>';
  var body = m === 'mcq' ? studyMcq(v) : m === 'type' ? studyType(v) : studyFlash(v);
  var mid = '';
  if (m === 'flash') mid = VS.flipped ? '<div class="rate">' + ['Lại', 'Khó', 'Nhớ', 'Dễ'].map(function (l, q) {
    return '<button class="btn ' + ['red', 'light', '', 'green'][q] + '" onclick="studyRate(' + q + ')">' + l + '<small>' + ivLabel(S.srs[v.id], q) + '</small></button>';
  }).join('') + '</div>' : '<button class="btn yellow" onclick="studyFlip()">Lật thẻ (Space)</button>';
  if (m === 'type') mid = VS.res[v.id] === undefined ? '<button class="btn yellow" onclick="studyCheckType()">Kiểm tra (Enter)</button>' : '';
  app.innerHTML = '<div class="study">' + top + '<div class="study-card">' + body + '</div>' +
    '<div class="study-nav"><button class="btn light" ' + (VS.i ? '' : 'disabled') + ' onclick="studyGo(-1)">◀ Từ trước</button><div class="study-mid">' + mid + '</div>' +
    '<button class="btn" onclick="studyGo(1)">' + (VS.i < n - 1 ? 'Từ sau ▶' : 'Kết thúc ✓') + '</button></div></div>';
  if (m === 'type') setTimeout(function () { var el = $('stIn'); if (el && VS.res[v.id] === undefined) el.focus(); }, 30);
  if (m === 'flash' && !VS.flipped && VS.src === 'learn') playWord(v);
}
function wordHead(v, big) {
  var art = artClass(v.article);
  return '<div class="' + (big ? 'word' : 'word sm') + '">' + (art ? '<span class="' + art + '">' + esc(v.article) + '</span> ' : '') + '<span class="' + art + '">' + esc(v.word) + '</span> ' + speakBtn((v.article ? v.article + ' ' : '') + v.word) + '</div>';
}
function wordBack(v) {
  return '<div class="ipa">' + (v.ipa ? '/' + esc(v.ipa) + '/' : '') + (v.plural && v.plural !== '—' ? ' · Số nhiều: <b>' + esc(v.plural) + '</b>' : '') + '</div>' +
    '<div class="meaning">' + esc(v.meaning_vi) + '</div>' +
    (v.example_de ? '<div class="ex-line">„' + esc(v.example_de) + '“ ' + speakBtn(v.example_de) + trBox(v.example_vi, true) + '</div>' : '') +
    (v.synonyms || v.antonyms ? '<div class="small">' + (v.synonyms ? '≈ ' + esc(v.synonyms) + ' ' : '') + (v.antonyms ? '≠ ' + esc(v.antonyms) : '') + '</div>' : '');
}
function studyFlash(v) {
  var art = artClass(v.article);
  return '<div class="flash ' + (art ? 'bg-' + art : '') + '" onclick="studyFlip()"><div class="small muted">' + esc(v.topic || '') + ' · ' + esc(v.level) + (S.srs[v.id] ? ' · đã học' : ' · từ mới') + '</div>' +
    (v.image_url ? '<img src="' + esc(v.image_url) + '" alt="">' : '') + wordHead(v, true) +
    (VS.flipped ? '<hr>' + wordBack(v) + '<div>' + askAiBtn('Giải thích từ „' + (v.article ? v.article + ' ' : '') + v.word + '“ (' + v.meaning_vi + '): cách dùng, ví dụ, từ hay đi kèm.') + '</div>' : '<div class="muted small">Bấm vào thẻ để lật</div>') + '</div>';
}
function studyFlip() { if (!VS || VS.flipped) return; VS.flipped = true; renderStudy(); }
function studyRate(q) { var v = VS.list[VS.i]; studyRecord(v, q >= 2, q); studyGo(1); }

function mcqOptions(v) {
  if (VS.opts[v.id]) return VS.opts[v.id];
  var key = VS.rev ? function (x) { return (x.article ? x.article + ' ' : '') + x.word; } : function (x) { return x.meaning_vi; };
  var seen = {}; seen[key(v)] = 1;
  var others = shuffle(VS.pool.filter(function (x) { return x.id !== v.id && (!!x.article === !!v.article); }));
  if (others.length < 3) others = others.concat(shuffle(VS.pool.filter(function (x) { return x.id !== v.id; })));
  var picks = [];
  for (var i = 0; i < others.length && picks.length < 3; i++) { var k = key(others[i]); if (!seen[k]) { seen[k] = 1; picks.push(k); } }
  var opts = shuffle(picks.concat([key(v)]));
  VS.opts[v.id] = { opts: opts, ans: opts.indexOf(key(v)) };
  return VS.opts[v.id];
}
function studyMcq(v) {
  var o = mcqOptions(v), done = VS.res[v.id] !== undefined, pick = VS.opts[v.id].pick;
  var q = VS.rev ? '<div class="meaning" style="font-size:24px">' + esc(v.meaning_vi) + '</div><div class="small muted">Chọn từ tiếng Đức đúng</div>' : wordHead(v, true) + '<div class="small muted">Chọn nghĩa đúng</div>';
  return '<div class="flash mcq-card"><div class="row small" style="justify-content:center"><label style="margin:0;font-weight:400"><input type="checkbox" ' + (VS.rev ? 'checked' : '') + ' onchange="VS.rev=this.checked;VS.opts={};renderStudy()"> Đảo chiều (Việt → Đức)</label></div>' + q +
    '<div class="mcq-opts">' + o.opts.map(function (t, j) {
      var cls = done ? (j === o.ans ? ' right' : (j === pick ? ' wrong' : '')) : '';
      return '<button class="opt' + cls + '" onclick="studyPick(' + j + ')"><span class="o-l">' + (j + 1) + '</span><span class="o-t">' + esc(t) + '</span></button>';
    }).join('') + '</div>' + (done ? '<div class="study-after">' + (VS.rev ? wordHead(v) : '') + (v.example_de ? '<div class="ex-line">„' + esc(v.example_de) + '“ ' + trBox(v.example_vi, true) + '</div>' : '') + '</div>' : '') + '</div>';
}
function studyPick(j) {
  var v = VS.list[VS.i]; if (VS.res[v.id] !== undefined) return;
  var o = VS.opts[v.id]; o.pick = j;
  var ok = j === o.ans;
  studyRecord(v, ok);
  if (ok && !VS.rev) speak((v.article ? v.article + ' ' : '') + v.word);
  renderStudy();
}
function typeAnswerOk(v, val) {
  var a = umlautNorm(val), w = umlautNorm(v.word), full = umlautNorm((v.article ? v.article + ' ' : '') + v.word);
  return a === full || (a === w);
}
function studyType(v) {
  var done = VS.res[v.id] !== undefined;
  var hint = v.article ? 'Danh từ — gõ kèm mạo từ (der/die/das) càng tốt' : '';
  return '<div class="flash type-card"><div class="meaning" style="font-size:24px">' + esc(v.meaning_vi) + '</div>' +
    '<div class="small muted">' + esc(hint || 'Gõ từ tiếng Đức') + (v.example_vi ? ' · Ví dụ: ' + esc(v.example_vi) : '') + '</div>' +
    '<input type="text" id="stIn" autocomplete="off" autocapitalize="off" spellcheck="false" class="type-in" ' + (done ? 'disabled value="' + esc(VS.typed || '') + '"' : '') + ' onkeydown="if(event.key===\'Enter\'){event.preventDefault();' + (done ? 'studyGo(1)' : 'studyCheckType()') + '}" placeholder="Gõ từ tiếng Đức…">' +
    (done ? '<div class="feedback ' + (VS.res[v.id] ? 'ok' : 'bad') + '">' + (VS.res[v.id] ? '✓ Chính xác!' : '✗ Đáp án:') + '</div>' + wordHead(v) + wordBack(v) :
      '<div class="row" style="justify-content:center"><button class="btn sm ghost" onclick="studyHint()">💡 Gợi ý</button><span class="small muted" id="stHint"></span></div><div class="small muted">Gõ nhanh: ae→ä, oe→ö, ue→ü, ss→ß</div>') + '</div>';
}
function studyHint() {
  var v = VS.list[VS.i]; VS.hints = (VS.hints || 0) + 1;
  var w = v.word, n = Math.min(w.length, (VS.hintN = (VS.hintN || 0) + 1));
  $('stHint').textContent = (v.article ? v.article + ' ' : '') + w.substr(0, n) + '…';
}
function studyCheckType() {
  var v = VS.list[VS.i], el = $('stIn'); if (!el || !el.value.trim()) return;
  VS.typed = el.value; VS.hintN = 0;
  var ok = typeAnswerOk(v, el.value);
  studyRecord(v, ok);
  speak((v.article ? v.article + ' ' : '') + v.word);
  renderStudy();
}
document.addEventListener('keydown', function (e) {
  if (!VS || S.route !== 'vocab' || !document.body.classList.contains('fit')) return;
  var typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
  var m = vMode();
  if (e.key === 'ArrowRight' && !typing) { e.preventDefault(); studyGo(1); return; }
  if (e.key === 'ArrowLeft' && !typing) { e.preventDefault(); studyGo(-1); return; }
  if (typing) return;
  if (m === 'flash') {
    if (e.code === 'Space') { e.preventDefault(); studyFlip(); }
    if (VS.flipped && ['1', '2', '3', '4'].indexOf(e.key) >= 0) studyRate(Number(e.key) - 1);
  } else if (m === 'mcq') {
    if (['1', '2', '3', '4'].indexOf(e.key) >= 0) studyPick(Number(e.key) - 1);
    if (e.key === 'Enter') studyGo(1);
  }
});

/* ---------------------------- NGỮ PHÁP ---------------------------- */
function viewGrammar(p) {
  p = p || {};
  var head = '<div class="row"><h1 style="margin:0">📐 Ngữ pháp (Grammatik)</h1><span class="spacer"></span>' + (p.tab === 'table' ? '' : levelPills(S.level, 'grammarLevel')) + '</div>' +
    '<div class="tabs" style="margin-top:14px"><button class="' + (p.tab !== 'table' ? 'on' : '') + '" onclick="go(\'grammar\')">📚 Chủ điểm cấp ' + esc(S.level) + '</button>' +
    '<button class="' + (p.tab === 'table' ? 'on' : '') + '" onclick="go(\'grammar\',{tab:\'table\'})">📋 Bảng ngữ pháp A1–C2</button></div>';
  if (p.tab === 'table') return grammarTable(head);
  loading();
  getContent('grammar', S.level).then(function (d) {
    if (p.id) return renderGrammarTopic(d, p.id);
    if (d.locked) { app.innerHTML = head + lockedBox(S.level); return; }
    var done = (S.stats && S.stats.grammar_done) || {};
    app.innerHTML = head + (d.items.length ? pageSearch('gList', 'Tìm trong ngữ pháp ' + S.level + ' (tên chủ điểm, tóm tắt, lý thuyết, ví dụ…)') + '<div class="grid g2" id="gList">' + d.items.map(function (g, i) {
      var sc = done[g.id];
      return '<div class="card click"' + psData(g.title, g.summary_vi, stripTags(g.theory_html)) + ' onclick="go(\'grammar\',{id:' + jsq(g.id) + '})"><div class="row"><span class="chip">' + (i + 1) + '</span><h3 style="margin:0;flex:1">' + esc(g.title) + '</h3>' + aeBtn('Grammar', g.id) +
        (sc !== undefined ? '<span class="chip ' + (sc >= 80 ? 'ok' : 'warn') + '">' + sc + '%</span>' : '') + '</div><p class="muted small">' + esc(g.summary_vi) + '</p></div>';
    }).join('') + '</div>' : '<div class="card empty">Chưa có chủ điểm ngữ pháp cho cấp ' + esc(S.level) + '.</div>');
    if ($('gList')) psFilter('gList');
  }).catch(function (e) { app.innerHTML = '<div class="card">' + esc(e.message) + '</div>'; });
}
function grammarLevel(lv) { setLevel(lv); viewGrammar({}); }

/* Bảng các điểm ngữ pháp mọi cấp (lấy từ bản đồ khóa học, không tải lý thuyết) */
var GT = null;
function grammarTable(head) {
  loading();
  var ready = S.courseMap ? Promise.resolve(S.courseMap) : call('courseMap').then(function (m) { S.courseMap = m; return m; });
  ready.then(function (map) {
    var rows = [];
    map.forEach(function (lv) { (lv.grammar || []).forEach(function (g, i) { rows.push({ id: g.id, title: g.title, summary: g.summary_vi || '', n: g.n_ex || 0, level: lv.level, no: i + 1 }); }); });
    GT = rows;
    app.innerHTML = head + '<div class="card"><div class="row"><input type="text" id="gtQ" placeholder="Tìm chủ điểm (VD: Perfekt, Dativ, weil, Passiv…)" oninput="gtRender()" style="flex:2;min-width:200px">' +
      '<select id="gtLv" onchange="gtRender()" style="width:auto"><option value="">Mọi cấp độ</option>' + LEVELS.map(function (l) { return '<option>' + l + '</option>'; }).join('') + '</select>' +
      '<select id="gtSt" onchange="gtRender()" style="width:auto"><option value="">Mọi trạng thái</option><option value="done">Đã làm</option><option value="new">Chưa làm</option></select><span class="small muted" id="gtCount"></span></div></div><div id="gtTable"></div>';
    gtRender();
  }).catch(function (e) { app.innerHTML = head + '<div class="card">' + esc(e.message) + '</div>'; });
}
function gtRender() {
  var q = foldText($('gtQ').value), lv = $('gtLv').value, st = $('gtSt').value;
  var done = (S.stats && S.stats.grammar_done) || {};
  var free = (S.info && S.info.free_levels) || ['A1'], vip = S.user && S.user.plan === 'VIP';
  var arr = GT.filter(function (g) {
    if (lv && g.level !== lv) return false;
    if (st === 'done' && done[g.id] === undefined) return false;
    if (st === 'new' && done[g.id] !== undefined) return false;
    return psMatch(foldText(g.title + ' ' + g.summary), q);
  });
  $('gtCount').textContent = arr.length + ' chủ điểm';
  $('gtTable').innerHTML = '<div class="table-scroll" style="margin-top:12px"><table class="list"><tr><th>#</th><th>Điểm ngữ pháp</th><th>Tóm tắt</th><th>Cấp</th><th>Bài tập</th><th>Điểm của bạn</th><th></th></tr>' +
    arr.map(function (g) {
      var sc = done[g.id], locked = free.indexOf(g.level) < 0 && !vip;
      return '<tr><td>' + g.no + '</td><td><b>' + esc(g.title) + '</b></td><td class="small">' + esc(g.summary) + '</td><td><span class="chip">' + g.level + '</span></td><td>' + g.n + ' câu</td>' +
        '<td>' + (sc !== undefined ? '<span class="chip ' + (sc >= 80 ? 'ok' : 'warn') + '">' + sc + '%</span>' : '<span class="muted small">—</span>') + '</td>' +
        '<td class="nowrap">' + (locked ? '🔒' : '<button class="btn sm" onclick="setLevel(\'' + g.level + '\');go(\'grammar\',{id:' + jsq(g.id) + '})">Học</button>') +
        ' <button class="btn sm ghost" title="Hỏi AI" onclick="askAi(' + jsq('Giải thích điểm ngữ pháp „' + g.title + '“ (cấp ' + g.level + ') kèm ví dụ và lỗi hay gặp.') + ')">🤖</button>' + aeBtn('Grammar', g.id) + '</td></tr>';
    }).join('') + '</table></div>';
}

var EX = null;
function parseJsonField(v, def) { if (v && typeof v === 'object') return v; try { return JSON.parse(v); } catch (e) { return def; } }
function renderGrammarTopic(d, id) {
  var g = d.items.filter(function (x) { return x.id === id; })[0];
  if (!g) { app.innerHTML = '<div class="card">Không tìm thấy chủ điểm.</div>'; return; }
  if (d.locked) { app.innerHTML = lockedBox(S.level); return; }
  var exs = parseJsonField(g.exercises_json, []);
  var idx = d.items.indexOf(g);
  var prev = d.items[idx - 1], next = d.items[idx + 1];
  EX = { items: exs, res: {}, ref: g.id, kind: 'grammar' };
  var left = '<div class="pane-head"><button class="btn ghost sm" onclick="go(\'grammar\')">← Chủ điểm</button><span class="chip">' + esc(g.level) + ' · ' + (idx + 1) + '/' + d.items.length + '</span>' + aeBtn('Grammar', g.id, null, 'Sửa bài') + '</div>' +
    '<h2 style="margin:10px 0 6px">' + esc(g.title) + '</h2>' + (g.summary_vi ? '<p class="muted">' + esc(g.summary_vi) + '</p>' : '') +
    '<div class="theory">' + (g.theory_html || '') + '</div>' +
    '<div class="row" style="margin-top:12px">' + askAiBtn('Giải thích thêm chủ điểm ngữ pháp „' + g.title + '“ (cấp ' + g.level + ') kèm nhiều ví dụ và lỗi hay gặp.', 'Hỏi AI về chủ điểm này') +
    (prev ? '<button class="btn ghost sm" onclick="go(\'grammar\',{id:' + jsq(prev.id) + '})">◀ Chủ điểm trước</button>' : '') +
    (next ? '<button class="btn ghost sm" onclick="go(\'grammar\',{id:' + jsq(next.id) + '})">Chủ điểm sau ▶</button>' : '') + '</div>';
  var right = '<div class="pane-head sticky"><h3 style="margin:0">✏️ Bài tập</h3><span class="muted small" id="exProg">0 / ' + exs.length + ' câu</span><span class="spacer"></span>' +
    trAllBtn('🇻🇳 Hiện dịch') + '</div>' +
    exs.map(function (e, i) { return renderExercise(e, i); }).join('') +
    '<div class="row" style="margin:16px 0"><button class="btn lg" onclick="finishExercises()">Hoàn thành & lưu điểm</button><span id="exScore" class="muted"></span></div>';
  app.innerHTML = split2(left, right, 'fit-desk');
  setFit(window.innerWidth > 860);
  initOrderDrag();
}

/* Kết xuất 1 câu bài tập: mcq | fill | order */
function renderExercise(e, i) {
  var head = '<div class="ex" id="ex' + i + '"><div class="q">' + (i + 1) + '. ' + esc(e.q || (e.type === 'order' ? 'Sắp xếp thành câu đúng:' : '')) +
    (EX && EX.kind === 'grammar' ? aeBtn('Grammar', EX.ref, { col: 'exercises_json', idx: i }) : '') +
    trBox(e.q_vi || (e.type === 'order' ? e.answer_vi : ''), true) + '</div>';
  if (e.type === 'mcq') {
    return head + (e.options || []).map(function (o, j) { return '<button class="opt" onclick="checkMcq(' + i + ',' + j + ',this)">' + esc(o) + '</button>'; }).join('') + '<div class="fbk"></div></div>';
  }
  if (e.type === 'fill') {
    return head + '<div class="row"><input type="text" style="max-width:260px" id="fill' + i + '" onkeydown="if(event.key===\'Enter\')checkFill(' + i + ')"><button class="btn sm" onclick="checkFill(' + i + ')">Kiểm tra</button></div><div class="fbk"></div></div>';
  }
  if (e.type === 'order') {
    var words = shuffle(e.words || []);
    return head + '<div class="small muted">Bấm hoặc kéo thả các từ vào ô bên dưới theo đúng thứ tự.</div>' +
      '<div class="dropzone bank" id="bank' + i + '">' + words.map(function (w) { return '<span class="token" draggable="true" onclick="moveToken(this,' + i + ')">' + esc(w) + '</span>'; }).join('') + '</div>' +
      '<div class="dropzone answer" id="ans' + i + '" style="background:#f8fafc"></div><button class="btn sm" onclick="checkOrder(' + i + ')">Kiểm tra</button><div class="fbk"></div></div>';
  }
  return head + '<div class="muted">Loại bài tập không hỗ trợ: ' + esc(e.type) + '</div></div>';
}
function exFeedback(i, ok, explain, answerText) {
  var box = document.querySelector('#ex' + i + ' .fbk');
  if (!box) return;
  box.innerHTML = '<div class="feedback ' + (ok ? 'ok' : 'bad') + '">' + (ok ? '✓ Chính xác! ' : '✗ Chưa đúng. ' + (answerText ? 'Đáp án: <b>' + esc(answerText) + '</b>. ' : '')) + esc(explain || '') + '</div>';
  if (EX && EX.res[i] === undefined) EX.res[i] = ok;
  var pg = $('exProg'); if (pg && EX) pg.textContent = Object.keys(EX.res).length + ' / ' + EX.items.length + ' câu · đúng ' + Object.keys(EX.res).filter(function (k) { return EX.res[k]; }).length;
}
function checkMcq(i, j, btn) {
  var e = EX.items[i];
  if (EX.res[i] !== undefined) return;
  var ok = j === Number(e.answer);
  btn.classList.add(ok ? 'right' : 'wrong');
  if (!ok) { var all = document.querySelectorAll('#ex' + i + ' .opt'); if (all[e.answer]) all[e.answer].classList.add('right'); }
  exFeedback(i, ok, e.explain, ok ? '' : e.options[e.answer]);
}
function checkFill(i) {
  var e = EX.items[i]; var v = ($('fill' + i).value || '').trim();
  if (!v) return;
  var answers = [].concat(e.answer || []);
  var ok = answers.some(function (a) { return normText(a) === normText(v); });
  $('fill' + i).style.borderColor = ok ? 'var(--ok)' : 'var(--bad)';
  exFeedback(i, ok, e.explain, ok ? '' : answers[0]);
}
function moveToken(tok, i) {
  var bank = $('bank' + i), ans = $('ans' + i);
  (tok.parentNode === bank ? ans : bank).appendChild(tok);
}
function checkOrder(i) {
  var e = EX.items[i];
  var words = Array.prototype.map.call($('ans' + i).children, function (t) { return t.textContent; });
  if (!words.length) return;
  var ok = normText(words.join(' ')) === normText(e.answer);
  exFeedback(i, ok, e.explain, ok ? '' : e.answer);
}
function initOrderDrag() {
  var dragged = null;
  document.querySelectorAll('.token').forEach(function (t) {
    t.addEventListener('dragstart', function () { dragged = t; t.classList.add('dragging'); });
    t.addEventListener('dragend', function () { t.classList.remove('dragging'); dragged = null; });
  });
  document.querySelectorAll('.dropzone').forEach(function (z) {
    z.addEventListener('dragover', function (ev) { ev.preventDefault(); });
    z.addEventListener('drop', function (ev) {
      ev.preventDefault(); if (!dragged) return;
      var target = ev.target.closest ? ev.target.closest('.token') : null;
      if (target && target !== dragged && target.parentNode === z) z.insertBefore(dragged, target); else z.appendChild(dragged);
    });
  });
}
function finishExercises() {
  if (!EX) return;
  var n = EX.items.length, answered = Object.keys(EX.res).length;
  if (answered < n && !EX.okPartial) {
    return uiConfirm('Bạn mới làm ' + answered + '/' + n + ' câu. Vẫn lưu điểm?', { ok: 'Vẫn lưu điểm', cancel: 'Làm tiếp' }).then(function (k) { if (k) { EX.okPartial = true; finishExercises(); EX.okPartial = false; } });
  }
  var correct = Object.keys(EX.res).filter(function (k) { return EX.res[k]; }).length;
  var pct = n ? Math.round(correct * 100 / n) : 0;
  $('exScore').innerHTML = 'Điểm: <b>' + correct + '/' + n + ' (' + pct + '%)</b> · đang lưu…';
  logActivity({ kind: EX.kind, ref: EX.ref, score: pct, xp: 5 + correct * 2 }).then(function () {
    setHtml('exScore', 'Điểm: <b>' + correct + '/' + n + ' (' + pct + '%)</b> ✓ đã lưu (+' + (5 + correct * 2) + ' XP)');
  });
}
/* ---------------------------- CHIA ĐỘNG TỪ ---------------------------- */
var PRON = ['ich', 'du', 'er/sie/es', 'wir', 'ihr', 'sie/Sie'];
var AUX = {
  haben: { pr: 'habe|hast|hat|haben|habt|haben'.split('|'), pt: 'hatte|hattest|hatte|hatten|hattet|hatten'.split('|') },
  sein: { pr: 'bin|bist|ist|sind|seid|sind'.split('|'), pt: 'war|warst|war|waren|wart|waren'.split('|') }
};
var WERDEN = 'werde|wirst|wird|werden|werdet|werden'.split('|');
var WUERDE = 'würde|würdest|würde|würden|würdet|würden'.split('|');
function splitForms(s, n) { var a = String(s || '').split('|').map(function (x) { return x.trim(); }); while (a.length < (n || 6)) a.push('—'); return a; }

function conjugate(v) {
  var aux = AUX[v.auxiliary === 'sein' ? 'sein' : 'haben'];
  var p2 = v.partizip2 || '';
  var k2 = v.konjunktiv2 ? splitForms(v.konjunktiv2) : WUERDE.map(function (w) { return w + ' ' + v.infinitive; });
  return {
    'Präsens': splitForms(v.praesens), 'Präteritum': splitForms(v.praeteritum),
    'Perfekt': aux.pr.map(function (a) { return a + ' ' + p2; }),
    'Plusquamperfekt': aux.pt.map(function (a) { return a + ' ' + p2; }),
    'Futur I': WERDEN.map(function (w) { return w + ' ' + v.infinitive; }),
    'Futur II': WERDEN.map(function (w) { return w + ' ' + p2 + ' ' + (v.auxiliary === 'sein' ? 'sein' : 'haben'); }),
    'Konjunktiv II': k2
  };
}
/* Dạng "có quy tắc" để so sánh và tô đỏ chỗ bất quy tắc */
function regularForms(v) {
  var pref = v.separable_prefix || '';
  var inf = v.infinitive;
  if (pref && inf.indexOf(pref) === 0) inf = inf.substr(pref.length);
  var stem = inf.replace(/e?n$/, '');
  var e = /[td]$/.test(stem) ? 'e' : '';
  var sz = /[sßzx]$/.test(stem);
  var add = function (f) { return pref ? f + ' ' + pref : f; };
  return {
    'Präsens': [stem + 'e', stem + e + (sz ? 't' : 'st'), stem + e + 't', stem + 'en', stem + e + 't', stem + 'en'].map(add),
    'Präteritum': ['te', 'test', 'te', 'ten', 'tet', 'ten'].map(function (s) { return add(stem + e + s); }),
    p2: pref + 'ge' + stem + e + 't'
  };
}
function markForm(form, reg, pref) {
  var h = esc(form);
  if (pref) h = h.replace(new RegExp('(^|\\s)(' + pref + ')(\\s|$)'), '$1<span class="pref">$2</span>$3');
  return reg && form !== reg && form !== '—' ? '<span class="irr">' + h + '</span>' : h;
}

var VERBS = null;

var TENSES = ['Präsens', 'Präteritum', 'Perfekt', 'Plusquamperfekt', 'Futur I', 'Futur II', 'Konjunktiv II'];
function viewVerbs(p) {
  p = p || {};
  loading();
  var ready = VERBS ? Promise.resolve(VERBS) : call('getVerbIndex').then(function (v) { VERBS = v; return v; });
  ready.then(function (verbs) {
    app.innerHTML = '<div class="page-fit"><div class="row"><h1 style="margin:0">🔁 Chia động từ (Konjugation)</h1><span class="spacer"></span>' +
      '<div class="pills"><button class="' + (p.tab !== 'drill' ? 'on' : '') + '" onclick="go(\'verbs\')">📖 Tra cứu</button><button class="' + (p.tab === 'drill' ? 'on' : '') + '" onclick="go(\'verbs\',{tab:\'drill\'})">✍️ Luyện chia (6 ngôi)</button></div></div><div id="verbBody" class="page-fit-body"></div></div>';
    if (p.tab === 'drill') return renderDrill(p);
    $('verbBody').innerHTML = split2('<div class="pane-head sticky"><input type="text" id="vbSearch" placeholder="Tìm động từ hoặc nghĩa…" oninput="filterVerbs()"></div><div id="vbList" class="vb-list"></div>',
      '<div id="vbTable"><div class="card muted">Chọn một động từ để xem bảng chia.</div></div>', 'fit-desk vb-split');
    setFit(window.innerWidth > 860);
    S.aeHook = function () { go('verbs', { id: S.curVerb }); };
    filterVerbs();
    if (verbs.length) showVerb(p.id || verbs[0].id);
  }).catch(function (e) { app.innerHTML = '<div class="card">' + esc(e.message) + '</div>'; });
}
function verbRows(list, fn, curId) {
  return list.slice(0, 300).map(function (v) {
    return '<div class="card click vb-item' + (v.id === curId ? ' on' : '') + '" onclick="' + fn + '(' + jsq(v.id) + ')"><b>' + esc(v.infinitive) + '</b> ' + (v.locked ? '🔒' : '') + '<div class="small muted">' + esc(v.meaning_vi) + ' · ' + esc(v.level) + '</div></div>';
  }).join('') || '<p class="muted">Không tìm thấy.</p>';
}
function filterVerbs() {
  var q = foldText($('vbSearch') ? $('vbSearch').value : '');
  $('vbList').innerHTML = verbRows(VERBS.filter(function (v) { return psMatch(foldText(v.infinitive + ' ' + v.meaning_vi + ' ' + (v.partizip2 || '') + ' ' + (v.praeteritum || '')), q); }), 'showVerb', S.curVerb);
}
function showVerb(id) {
  var v = VERBS.filter(function (x) { return x.id === id; })[0];
  if (!v) return;
  S.curVerb = id;
  document.querySelectorAll('#vbList .vb-item').forEach(function (el) { el.classList.toggle('on', el.getAttribute('onclick').indexOf(JSON.stringify(id)) >= 0); });
  if (v.locked) { $('vbTable').innerHTML = lockedBox(v.level); return; }
  var c = conjugate(v), reg = regularForms(v);
  var pref = v.separable_prefix || '';
  var irrP2 = v.partizip2 !== reg.p2;
  $('vbTable').innerHTML = '<div class="card"><div class="row"><h2 style="margin:0">' + esc(v.infinitive) + '</h2>' + speakBtn(v.infinitive) +
    '<span class="chip">' + esc(v.verb_type) + '</span><span class="chip">Trợ động từ: ' + esc(v.auxiliary) + '</span>' + (pref ? '<span class="chip warn">Tách: ' + esc(pref) + '-</span>' : '') + '<span class="chip">' + esc(v.level) + '</span>' + aeBtn('Verbs', v.id, null, 'Sửa động từ') + '</div>' +
    '<p>' + esc(v.meaning_vi) + ' · Partizip II: <b>' + (irrP2 ? '<span class="irr">' + esc(v.partizip2) + '</span>' : esc(v.partizip2)) + '</b> · Imperativ: ' + esc(String(v.imperativ || '').split('|').join(' / ')) + '</p>' +
    (v.example_de ? '<p class="muted">„' + esc(v.example_de) + '“ ' + speakBtn(v.example_de) + trBox(v.example_vi, true) + '</p>' : '') +
    '<p class="small"><span class="irr">Đỏ</span> = dạng bất quy tắc · <span class="pref">vàng</span> = tiền tố tách</p></div>' +
    '<div class="conj-grid" style="margin-top:12px">' + Object.keys(c).map(function (tense) {
      return '<div class="conj"><div class="row"><h4 style="flex:1">' + tense + '</h4><button class="btn sm light" title="Luyện chia thì này" onclick="go(\'verbs\',{tab:\'drill\',id:' + jsq(v.id) + ',tense:' + jsq(tense) + '})">✍️ Luyện</button></div><table>' + c[tense].map(function (f, i) {
        var r = reg[tense] ? reg[tense][i] : null;
        return '<tr><td>' + PRON[i] + '</td><td>' + markForm(f, r, pref) + '</td></tr>';
      }).join('') + '</table></div>';
    }).join('') + '</div>';
  var pane = $('vbTable').closest('.pane'); if (pane) pane.scrollTop = 0;
}

/* ----- Luyện chia: bên trái tìm động từ, chọn cấp, chọn thì; bên phải 6 ngôi từ trên xuống ----- */
var DRILL = null;
function drillPool() {
  var lv = DRILL.lv;
  return VERBS.filter(function (v) { return !v.locked && (!lv || v.level === lv); });
}
function renderDrill(p) {
  p = p || {};
  if (!VERBS.filter(function (v) { return !v.locked; }).length) { $('verbBody').innerHTML = '<div class="card">Chưa có động từ.</div>'; return; }
  DRILL = DRILL || { streak: 0, best: (S.stats && S.stats.drill_best) || 0, correct: 0, verbId: '', tense: '', lv: '' };
  if (p.id) DRILL.verbId = p.id;
  if (p.tense) DRILL.tense = p.tense;
  var left = '<div class="card drill-side"><label style="margin-top:0">Cấp độ</label><select id="drLv" onchange="DRILL.lv=this.value;drillFilter()"><option value="">Mọi cấp</option>' + LEVELS.map(function (l) { return '<option' + (l === DRILL.lv ? ' selected' : '') + '>' + l + '</option>'; }).join('') + '</select>' +
    '<label>Thì</label><div class="tense-list">' + [''].concat(TENSES).map(function (t) {
      return '<label class="radio sm"><input type="radio" name="drTense" value="' + esc(t) + '"' + (t === DRILL.tense ? ' checked' : '') + ' onchange="DRILL.tense=this.value;drillNew(true)"> ' + (t || '🎲 Ngẫu nhiên') + '</label>';
    }).join('') + '</div>' +
    '<div class="row small" style="margin-top:10px"><span class="chip">🔥 Chuỗi đúng hết: <b id="drStreak">' + DRILL.streak + '</b></span><span class="chip vip">Kỷ lục: <b id="drBest">' + DRILL.best + '</b></span></div></div>' +
    '<label>Động từ</label><input type="text" id="drQ" placeholder="Tìm động từ hoặc nghĩa…" oninput="drillFilter()">' +
    '<button class="btn light sm block" style="margin:8px 0" onclick="DRILL.verbId=\'\';drillFilter();drillNew(true)">🎲 Động từ ngẫu nhiên</button><div id="drList" class="vb-list"></div>';
  var right = '<div id="drCard"></div><p class="small muted">Gõ nhanh: ae→ä, oe→ö, ue→ü, ss→ß. Không cần gõ đại từ. Enter để sang ô dưới, Enter ở ô cuối để kiểm tra.</p>';
  $('verbBody').innerHTML = split2(left, right, 'fit-desk vb-split');
  setFit(window.innerWidth > 860);
  drillFilter();
  drillNew(false);
}
function drillFilter() {
  var q = foldText($('drQ') ? $('drQ').value : '');
  setHtml('drList', verbRows(drillPool().filter(function (v) { return psMatch(foldText(v.infinitive + ' ' + v.meaning_vi), q); }), 'drillPickVerb', DRILL.verbId));
}
function drillPickVerb(id) {
  var v = VERBS.filter(function (x) { return x.id === id && !x.locked; })[0];
  DRILL.verbId = v ? v.id : '';
  document.querySelectorAll('#drList .vb-item').forEach(function (el) { el.classList.toggle('on', !!v && el.getAttribute('onclick').indexOf(JSON.stringify(id)) >= 0); });
  drillNew(true);
}
function drillNew(keep) {
  var v = DRILL.verbId ? VERBS.filter(function (x) { return x.id === DRILL.verbId; })[0] : null;
  if (!v) { var pool = drillPool(); if (!pool.length) { setHtml('drCard', '<div class="card">Không có động từ ở cấp này.</div>'); return; } v = pool[Math.floor(Math.random() * pool.length)]; }
  var tense = DRILL.tense || TENSES[Math.floor(Math.random() * 5)];
  var forms = conjugate(v)[tense];
  if (forms.some(function (f) { return !f || f === '—'; }) && !DRILL.verbId) return drillNew(keep);
  DRILL.cur = { v: v, tense: tense, forms: forms, checked: false };
  $('drCard').innerHTML = '<div class="card drill6"><div class="row"><div><div class="prompt">' + esc(v.infinitive) + ' ' + speakBtn(v.infinitive) + '</div><div class="small muted">' + esc(v.meaning_vi) + ' · ' + esc(v.level) + (v.separable_prefix ? ' · tách: ' + esc(v.separable_prefix) + '-' : '') + ' · trợ động từ: ' + esc(v.auxiliary) + '</div></div><span class="spacer"></span><span class="chip vip" style="font-size:15px">' + esc(tense) + '</span></div>' +
    '<div class="drill-grid">' + PRON.map(function (pr, i) {
      return '<div class="dr-row"><span class="dr-p">' + pr + '</span><input type="text" id="dr' + i + '" autocomplete="off" autocapitalize="off" spellcheck="false" onkeydown="drillKey(event,' + i + ')"><span class="dr-a" id="dra' + i + '"></span></div>';
    }).join('') + '</div>' +
    '<div class="row" style="margin-top:12px"><button class="btn" id="drCheck" onclick="checkDrill()">Kiểm tra cả 6 ngôi</button><button class="btn ghost" onclick="showDrill()">Xem đáp án</button>' +
    '<span class="spacer"></span><button class="btn light" onclick="drillNew(true)">Bảng khác ▶</button></div><div id="drFb"></div></div>';
  setTimeout(function () { var el = $('dr0'); if (el) el.focus(); }, 40);
}
function drillKey(e, i) {
  if (e.key !== 'Enter') return;
  e.preventDefault();
  if (DRILL.cur.checked) return drillNew(true);
  if (i < 5 && !$('dr' + (i + 1)).value) { $('dr' + (i + 1)).focus(); return; }
  checkDrill();
}
function umlautNorm(s) { return normText(s).replace(/ae/g, 'ä').replace(/oe/g, 'ö').replace(/ue/g, 'ü').replace(/ss/g, 'ß'); }
function drillOk(val, ans, i) {
  var a = umlautNorm(val), b = umlautNorm(ans);
  if (a === b) return true;
  var pr = PRON[i].split('/').map(umlautNorm);
  return pr.some(function (p) { return a.indexOf(p + ' ') === 0 && a.substr(p.length + 1) === b; });
}
function checkDrill() {
  var c = DRILL.cur; if (c.checked) return drillNew(true);
  var ok = 0;
  c.forms.forEach(function (f, i) {
    var el = $('dr' + i), good = drillOk(el.value, f, i);
    if (good) ok++;
    el.classList.toggle('ok', good); el.classList.toggle('bad', !good);
    $('dra' + i).innerHTML = good ? '✓' : '<b>' + esc(f) + '</b>';
  });
  c.checked = true;
  var all = ok === 6;
  if (all) { DRILL.streak++; DRILL.correct++; if (DRILL.streak > DRILL.best) DRILL.best = DRILL.streak; }
  else { if (DRILL.streak >= 3) logActivity({ kind: 'drill', streak: DRILL.best, xp: 2 }); DRILL.streak = 0; }
  if (all && DRILL.correct % 5 === 0) logActivity({ kind: 'drill', streak: DRILL.best, xp: 10 });
  setHtml('drStreak', DRILL.streak); setHtml('drBest', DRILL.best);
  $('drFb').innerHTML = '<div class="feedback ' + (all ? 'ok' : 'bad') + '">' + (all ? '✓ Đúng cả 6 ngôi! ' : ok + '/6 ngôi đúng. ') + 'Bấm Enter hoặc “Bảng khác” để tiếp tục.</div>';
  $('drCheck').textContent = 'Bảng tiếp theo ▶'; $('drCheck').onclick = function () { drillNew(true); };
  speak(c.forms.map(function (f, i) { return PRON[i].split('/')[0] + ' ' + f; }).join(', '), 0.95);
}
function showDrill() {
  var c = DRILL.cur; c.forms.forEach(function (f, i) { $('dra' + i).innerHTML = '<b>' + esc(f) + '</b>'; });
  if (!c.checked) { c.checked = true; DRILL.streak = 0; setHtml('drStreak', 0); }
}

/* ---------------------------- TRA TỪ ---------------------------- */
function wrapWords(text) {
  return esc(text).replace(/([A-Za-zÄÖÜäöüß]{2,})/g, '<span class="w" onclick="lookup(this)">$1</span>');
}
var DICT = {};
function lookup(el) {
  var w = el.textContent;
  var pop = $('popover');
  var r = el.getBoundingClientRect();
  pop.style.top = (r.bottom + window.scrollY + 6) + 'px';
  pop.style.left = Math.max(8, Math.min(window.innerWidth - 290, r.left + window.scrollX)) + 'px';
  pop.classList.remove('hidden');
  pop.innerHTML = '<b>' + esc(w) + '</b> ' + speakBtn(w) + '<div class="muted small">Đang tra…</div>';
  var key = w.toLowerCase();
  var p = DICT[key] !== undefined ? Promise.resolve(DICT[key]) : call('lookupWord', { word: w }).then(function (x) { DICT[key] = x; return x; });
  p.then(function (x) {
    if (!x) {
      pop.innerHTML = '<b>' + esc(w) + '</b> ' + speakBtn(w) + '<p class="small muted">Chưa có trong từ điển của trang.</p>' +
        '<a class="small" target="_blank" href="https://translate.google.com/?sl=de&tl=vi&text=' + encodeURIComponent(w) + '">Tra Google Dịch ↗</a>';
      return;
    }
    var art = artClass(x.a);
    pop.innerHTML = '<div><span class="' + art + '">' + esc(x.a || '') + '</span> <b class="' + art + '">' + esc(x.w) + '</b> ' + speakBtn((x.a ? x.a + ' ' : '') + x.w) + ' <span class="chip">' + esc(x.l) + '</span></div>' +
      (x.i ? '<div class="small muted">/' + esc(x.i) + '/</div>' : '') + '<div style="margin:6px 0;font-weight:600">' + esc(x.m) + '</div>' +
      (x.p && x.p !== '—' ? '<div class="small">Số nhiều: ' + esc(x.p) + '</div>' : '') + (x.verb ? '<div class="small muted">Động từ — xem bảng chia ở mục Động từ</div>' : '') +
      (x.id ? (S.srs[x.id] ? '<div class="small" style="margin-top:8px">✓ Đã có trong flashcard</div>' : '<button class="btn sm yellow" style="margin-top:8px" onclick="addToFlashcards(' + jsq(x.id) + ');hidePopover()">+ Lưu vào Flashcard</button>') : '');
  }).catch(function (e) { pop.innerHTML = esc(e.message); });
}


/* ---------------------------- ĐỌC HIỂU / NGHE HIỂU ---------------------------- */
function viewLesen(p) { viewSkillList('lesen', p || {}); }
function viewHoeren(p) { viewSkillList('hoeren', p || {}); }
function viewSkillList(type, p) {
  loading();
  getContent(type, S.level).then(function (d) {
    if (p.id) return type === 'lesen' ? renderReading(d, p.id) : renderListening(d, p.id);
    var title = type === 'lesen' ? '📖 Đọc hiểu (Lesen)' : '🎧 Nghe hiểu (Hören)';
    var head = '<div class="row"><h1 style="margin:0">' + title + '</h1><span class="spacer"></span>' + levelPills(S.level, type === 'lesen' ? 'lesenLevel' : 'hoerenLevel') + '</div>';
    if (d.locked) { app.innerHTML = head + '<div style="margin-top:16px">' + lockedBox(S.level) + '</div>'; return; }
    var done = (S.stats && S.stats.lr_done) || {};
    app.innerHTML = head + (d.items.length ? '<div style="margin-top:14px">' + pageSearch('rlList', type === 'lesen' ? 'Tìm bài đọc ' + S.level + ' (tiêu đề, chủ đề, từ trong bài, bản dịch…)' : 'Tìm bài nghe ' + S.level + ' (tiêu đề, chủ đề, lời thoại, bản dịch…)') + '</div><div class="grid g3" id="rlList">' + d.items.map(function (it) {
      var sc = done[it.id];
      var qs = parseJsonField(it.questions_json, []).map(function (q) { return [q.q, q.q_vi].join(' '); }).join(' ');
      return '<div class="card click"' + psData(it.title, it.topic, it.transcript, it.translation_vi, qs, type === 'lesen' ? it.content_or_audio_url : '') + ' onclick="go(\'' + type + '\',{id:' + jsq(it.id) + '})"><div class="row"><h3 style="margin:0;flex:1">' + esc(it.title) + '</h3>' + aeBtn('Reading_Listening', it.id) +
        (sc !== undefined ? '<span class="chip ' + (sc >= 80 ? 'ok' : 'warn') + '">' + sc + '%</span>' : '') + '</div><p class="small muted">' + esc(it.topic || '') + ' · ' + parseJsonField(it.questions_json, []).length + ' câu hỏi</p></div>';
    }).join('') + '</div>' : '<div class="card empty">Chưa có bài cho cấp ' + esc(S.level) + '.</div>');
    if ($('rlList')) psFilter('rlList');
  }).catch(function (e) { app.innerHTML = '<div class="card">' + esc(e.message) + '</div>'; });
}
function lesenLevel(lv) { setLevel(lv); viewLesen({}); }
function hoerenLevel(lv) { setLevel(lv); viewHoeren({}); }

function renderQuestions(qs, prefix, rowId) {
  return qs.map(function (q, i) {
    return qHtml(q, i, prefix + i, function (j) { return 'pickQ(\'' + prefix + '\',' + i + ',' + j + ',this)'; }, rowId ? { tab: 'Reading_Listening', id: rowId, path: { col: 'questions_json', idx: i } } : null);
  }).join('');
}
var QA = {};
function pickQ(prefix, i, j, btn) {
  if (QA[prefix] && QA[prefix].submitted) return;
  QA[prefix] = QA[prefix] || { a: {} };
  QA[prefix].a[i] = j;
  document.querySelectorAll('#' + prefix + i + ' .opt').forEach(function (b) { b.classList.remove('sel'); });
  btn.classList.add('sel');
  var n = Object.keys(QA[prefix].a).length; setHtml(prefix + 'Prog', n + ' / ' + S.curQs.length + ' câu đã chọn');
}
function gradeQuestions(prefix, qs) {
  var st = QA[prefix] || { a: {} }; st.submitted = true; QA[prefix] = st;
  var correct = 0;
  qs.forEach(function (q, i) {
    var ok = st.a[i] === Number(q.answer);
    if (ok) correct++;
    var opts = document.querySelectorAll('#' + prefix + i + ' .opt');
    if (opts[q.answer]) opts[q.answer].classList.add('right');
    if (!ok && st.a[i] !== undefined && opts[st.a[i]]) opts[st.a[i]].classList.add('wrong');
    var fb = document.querySelector('#' + prefix + i + ' .fbk');
    if (fb) fb.innerHTML = '<div class="feedback ' + (ok ? 'ok' : 'bad') + '">' + (ok ? '✓ ' : '✗ ') + esc(q.explain || '') + '</div>';
  });
  return { correct: correct, total: qs.length, pct: qs.length ? Math.round(correct * 100 / qs.length) : 0 };
}
function qPaneHead(prefix, n) {
  return '<div class="pane-head sticky"><h3 style="margin:0">❓ Câu hỏi</h3><span class="small muted" id="' + prefix + 'Prog">0 / ' + n + ' câu đã chọn</span><span class="spacer"></span>' +
    trAllBtn('🇻🇳 Dịch câu hỏi') + '</div>';
}

function renderReading(d, id) {
  var it = d.items.filter(function (x) { return x.id === id; })[0];
  if (!it) { app.innerHTML = '<div class="card">Không tìm thấy bài.</div>'; return; }
  if (d.locked) { app.innerHTML = lockedBox(S.level); return; }
  var qs = parseJsonField(it.questions_json, []);
  var text = it.content_or_audio_url || it.transcript || '';
  QA.rq = null; PAR = {}; S.curQs = qs;
  var left = '<div class="pane-head"><button class="btn ghost sm" onclick="go(\'lesen\')">← Bài đọc</button><span class="chip">' + esc(it.level) + '</span><span class="small muted">' + esc(it.topic || '') + '</span>' + aeBtn('Reading_Listening', it.id, null, 'Sửa bài') + '</div>' +
    '<h2 style="margin:10px 0 6px">' + esc(it.title) + '</h2>' +
    '<div class="row small" style="margin-bottom:8px">' + parallelBtn(text, it.translation_vi, it.title) + '<button class="btn ghost sm" onclick="speak(' + jsq(text) + ',0.95)">🔊 Đọc to</button><button class="btn ghost sm" onclick="stopSpeak()">■</button><span class="muted">💡 Bấm vào từ để tra nghĩa.</span></div>' +
    '<div class="reader">' + dialogHtml(text, wrapWords) + '</div>';
  var right = qPaneHead('rq', qs.length) + renderQuestions(qs, 'rq', it.id) +
    '<div class="row" style="margin:14px 0"><button class="btn lg" id="rqBtn" onclick="submitReading(' + jsq(it.id) + ')">Nộp bài</button><span id="rqScore"></span></div>';
  app.innerHTML = split2(left, right, 'fit-desk');
  setFit(window.innerWidth > 860);
}
function submitReading(id) {
  var r = gradeQuestions('rq', S.curQs);
  $('rqBtn').disabled = true;
  $('rqScore').innerHTML = 'Điểm: <b>' + r.correct + '/' + r.total + ' (' + r.pct + '%)</b>';
  logActivity({ kind: 'lesen', ref: id, score: r.pct, xp: 5 + r.correct * 2 });
}

var LISTEN = null;
function renderListening(d, id) {
  var it = d.items.filter(function (x) { return x.id === id; })[0];
  if (!it) { app.innerHTML = '<div class="card">Không tìm thấy bài.</div>'; return; }
  if (d.locked) { app.innerHTML = lockedBox(S.level); return; }
  var qs = parseJsonField(it.questions_json, []);
  LISTEN = { item: it, lines: parseLines(it.transcript), rate: 1, playing: false, idx: -1 };
  QA.hq = null; S.curQs = qs; PAR = {};
  var url = it.content_or_audio_url;
  var left = '<div class="pane-head"><button class="btn ghost sm" onclick="ttsStop();go(\'hoeren\')">← Bài nghe</button><span class="chip">' + esc(it.level) + '</span><span class="small muted">' + esc(it.topic || '') + '</span>' + aeBtn('Reading_Listening', it.id, null, 'Sửa bài') + '</div>' +
    '<h2 style="margin:10px 0 8px">' + esc(it.title) + '</h2>' +
    '<div class="player">' + (url ? '<audio id="au" src="' + esc(url) + '" controls style="flex:1;min-width:220px"></audio>' :
      '<button class="btn" id="playBtn" onclick="ttsPlay()">▶ Nghe</button><button class="btn ghost" onclick="ttsStop()">■ Dừng</button>') +
    '<span class="spacer"></span><label style="margin:0">Tốc độ</label><select id="rate" style="width:auto" onchange="setRate(this.value)">' +
    ['0.75', '0.85', '1', '1.1', '1.25'].map(function (r) { return '<option value="' + r + '"' + (r === '1' ? ' selected' : '') + '>' + r + 'x</option>'; }).join('') + '</select></div>' +
    (url ? '' : '<div class="small muted" style="margin-top:4px">Giọng đọc máy (de-DE) của trình duyệt. Bấm vào một dòng transcript để nghe từ dòng đó.</div>') +
    '<div class="row small" style="margin:12px 0 6px"><label style="margin:0"><input type="checkbox" id="showTr" onchange="toggleTranscript()"> Hiện transcript</label>' + parallelBtn(it.transcript, it.translation_vi, it.title) + '</div>' +
    '<div id="trBox" class="reader transcript hidden">' + LISTEN.lines.map(function (l, i) {
      return '<div id="ln' + i + '" class="tline' + (l.speaker ? ' spk' + (l.voice % 6) : '') + '"><button class="speak sm" title="Nghe từ dòng này" onclick="ttsPlay(' + i + ')">▶</button> ' + (l.speaker ? '<span class="spk-n">' + esc(l.speaker) + ':</span> ' + wrapWords(l.text) : wrapWords(l.raw)) + '</div>';
    }).join('') + '</div>';
  var right = '<div class="tabs"><button class="on" id="tabQ" onclick="listenTab(\'q\')">❓ Câu hỏi</button><button id="tabD" onclick="listenTab(\'d\')">✍️ Nghe chép chính tả</button></div>' +
    '<div id="lqBox">' + qPaneHead('hq', qs.length) + renderQuestions(qs, 'hq', it.id) + '<div class="row" style="margin:14px 0"><button class="btn lg" id="hqBtn" onclick="submitListening(' + jsq(it.id) + ')">Nộp bài</button><span id="hqScore"></span></div></div>' +
    '<div id="dictBox" class="hidden"></div>';
  app.innerHTML = split2(left, right, 'fit-desk');
  setFit(window.innerWidth > 860);
}
function setRate(r) { LISTEN.rate = Number(r); var au = $('au'); if (au) au.playbackRate = LISTEN.rate; }
function toggleTranscript() { $('trBox').classList.toggle('hidden', !$('showTr').checked); }
function ttsPlay(from) {
  stopSpeak(); LISTEN.playing = true;
  var i = from || 0;
  var next = function () {
    if (!LISTEN || !LISTEN.playing || i >= LISTEN.lines.length) { if (LISTEN) LISTEN.playing = false; hlLine(-1); return; }
    hlLine(i);
    var l = LISTEN.lines[i];
    speak(l.text, 0.95 * LISTEN.rate, l.voice, function () { i++; setTimeout(next, 350); });
  };
  next();
}
function ttsStop() { if (LISTEN) LISTEN.playing = false; stopSpeak(); hlLine(-1); }
function hlLine(i) {
  document.querySelectorAll('[id^=ln]').forEach(function (el) { el.classList.remove('line-hl'); });
  var el = $('ln' + i); if (el) { el.classList.add('line-hl'); if (!$('trBox').classList.contains('hidden')) el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
}
function submitListening(id) {
  var r = gradeQuestions('hq', S.curQs);
  $('hqBtn').disabled = true;
  $('hqScore').innerHTML = 'Điểm: <b>' + r.correct + '/' + r.total + ' (' + r.pct + '%)</b>';
  logActivity({ kind: 'hoeren', ref: id, score: r.pct, xp: 5 + r.correct * 2 });
}
function listenTab(t) {
  $('tabQ').classList.toggle('on', t === 'q'); $('tabD').classList.toggle('on', t === 'd');
  $('lqBox').classList.toggle('hidden', t !== 'q'); $('dictBox').classList.toggle('hidden', t !== 'd');
  if (t === 'd' && !$('dictBox').innerHTML) renderDictation();
}
function renderDictation() {
  $('dictBox').innerHTML = '<p class="muted small">Nghe từng câu rồi gõ lại. Bấm 🔊 để nghe lại bao nhiêu lần cũng được.</p>' +
    LISTEN.lines.map(function (l, i) {
      return '<div class="ex"><div class="row"><button class="speak" onclick="speak(' + jsq(l.text) + ',0.9*LISTEN.rate,' + l.voice + ')">🔊</button>' +
        '<span class="small muted">' + esc(l.speaker) + '</span><input type="text" id="dc' + i + '" style="flex:1;min-width:160px" onkeydown="if(event.key===\'Enter\')checkDict(' + i + ')">' +
        '<button class="btn sm" onclick="checkDict(' + i + ')">Kiểm tra</button></div><div id="dcr' + i + '" class="small" style="margin-top:6px"></div></div>';
    }).join('');
}
function checkDict(i) {
  var l = LISTEN.lines[i];
  var r = wordDiff(l.text, $('dc' + i).value);
  $('dcr' + i).innerHTML = r.html + ' <b>(' + r.pct + '%)</b>' + (r.pct === 100 ? ' 🎉' : '<div class="muted">Câu đúng: ' + esc(l.text) + '</div>');
  if (r.pct === 100) logActivity({ kind: 'dictation', xp: 2 });
}

function parseLines(transcript) {
  var speakers = {};
  return String(transcript || '').split(/\n+/).map(function (l) { return l.trim(); }).filter(String).map(function (l) {
    var m = /^([^:]{1,24}):\s*(.*)$/.exec(l);
    var sp = m ? m[1] : '', text = m ? m[2] : l;
    if (sp && speakers[sp] === undefined) speakers[sp] = Object.keys(speakers).length;
    return { speaker: sp, text: text, voice: sp ? speakers[sp] : 0, raw: l };
  });
}
/* So sánh từng từ (LCS) để tô đúng/sai/thiếu */
function wordDiff(target, input) {
  var a = normText(target).split(' '), b = normText(input).split(' ').filter(String);
  var n = a.length, m = b.length, dp = [];
  for (var i = 0; i <= n; i++) { dp.push([]); for (var j = 0; j <= m; j++) dp[i].push(0); }
  for (i = n - 1; i >= 0; i--) for (j = m - 1; j >= 0; j--) dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  var out = [], ok = 0; i = 0; j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) { out.push('<span class="diff-ok">' + esc(a[i]) + '</span>'); ok++; i++; j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) { out.push('<span class="diff-miss">[' + esc(a[i]) + ']</span>'); i++; }
    else { out.push('<span class="diff-bad">' + esc(b[j]) + '</span>'); j++; }
  }
  while (i < n) out.push('<span class="diff-miss">[' + esc(a[i++]) + ']</span>');
  while (j < m) out.push('<span class="diff-bad">' + esc(b[j++]) + '</span>');
  return { html: out.join(' '), pct: n ? Math.round(ok * 100 / n) : 0 };
}

/* ---------------------------- LUYỆN THI ---------------------------- */
var SKILL_LABEL = { lesen: '📖 Đọc', hoeren: '🎧 Nghe', schreiben: '✍️ Viết', sprechen: '🎙️ Nói' };
function cleanTitle(t) { return String(t || '').replace(/,\s*tự soạn/g, '').replace(/\s*\(tự soạn\)/g, ''); }
var EXAM = null;
function viewExams(p) {
  p = p || {};
  if (p.id) return startExam(p.id);
  loading();
  call('listExams', {}).then(function (list) {
    var lv = p.level || '';
    var levels = LEVELS.filter(function (l) { return list.some(function (e) { return e.level === l; }); });
    app.innerHTML = '<div class="row"><h1 style="margin:0">📝 Phòng luyện thi</h1><span class="spacer"></span><div class="pills"><button class="' + (!lv ? 'on' : '') + '" onclick="go(\'exams\')">Tất cả</button>' +
      levels.map(function (l) { return '<button class="' + (l === lv ? 'on' : '') + '" onclick="go(\'exams\',{level:\'' + l + '\'})">' + l + '</button>'; }).join('') + '</div></div>' +
      '<p class="muted">Đề thi thử có bấm giờ theo cấu trúc Goethe, telc, ÖSD: đủ 4 kỹ năng Đọc, Nghe, Viết, Nói. Phần Viết và Nói do giám khảo AI chấm.</p>' +
      (list.length ? pageSearch('exList', 'Tìm đề thi (tên đề, cấp độ, kiểu đề Goethe/telc/ÖSD, kỹ năng…)') + '<div class="grid g2" id="exList">' + list.filter(function (e) { return !lv || e.level === lv; }).map(function (e) {
        return '<div class="card' + (e.locked ? ' locked' : '') + '"' + psData(cleanTitle(e.title), e.level, e.exam_style, (e.skills || []).map(function (s) { return s + ' ' + (SKILL_LABEL[s] || ''); }).join(' '), e.is_free ? 'miễn phí free' : 'vip') + '><div class="row"><span class="chip">' + esc(e.level) + '</span><span class="chip">' + esc(e.exam_style) + '</span>' + (e.is_free ? '<span class="chip ok">Miễn phí</span>' : '<span class="chip vip">VIP</span>') + '</div>' +
          '<h3 style="margin-top:10px">' + esc(cleanTitle(e.title)) + aeBtn('Exams', e.id) + '</h3><div class="row small" style="gap:6px">' + (e.skills || []).map(function (s) { return '<span class="chip">' + (SKILL_LABEL[s] || s) + '</span>'; }).join('') + '</div>' +
          '<p class="small muted">⏱ ' + e.duration_min + ' phút' + (e.best !== null ? ' · Điểm cao nhất: <b>' + e.best + '%</b>' : '') + '</p>' +
          (e.locked ? '<button class="btn yellow" onclick="go(\'vip\')">🔒 Mở khóa VIP</button>' : '<button class="btn" onclick="go(\'exams\',{id:' + jsq(e.id) + '})">Bắt đầu làm bài</button>') + '</div>';
      }).join('') + '</div>' : '<div class="card empty">Chưa có đề thi.</div>');
    if ($('exList')) psFilter('exList');
  }).catch(function (e) { app.innerHTML = '<div class="card">' + esc(e.message) + '</div>'; });
}
function startExam(id) {
  loading();
  call('getExam', { id: id }).then(function (ex) {
    EXAM = { ex: ex, a: {}, plays: {}, end: Date.now() + ex.duration_min * 60000, done: false, cur: 0, ai: {}, q: {} };
    S.aeHook = function () { toast('Đã lưu đề trên Google Sheet. Mở lại đề để thấy thay đổi (bài đang làm được giữ nguyên).', 'ok'); };
    PAR = {};
    var secs = ex.sections;
    app.innerHTML = '<div class="exam-wrap"><div class="exam-top"><h2 style="margin:0;flex:1;min-width:200px">' + esc(cleanTitle(ex.title)) + '</h2><span class="timer" id="exTimer"></span>' +
      '<button class="btn yellow" id="exSubmit" onclick="submitExam()">Nộp bài</button></div>' +
      '<div class="exam-nav" id="exNav">' + secs.map(function (s, i) {
        return '<button id="exn' + i + '" onclick="examGoto(' + i + ')">' + (SKILL_LABEL[s.skill] || '').split(' ')[0] + ' ' + esc(s.title) + ' <span class="cnt" id="exc' + i + '"></span></button>';
      }).join('') + '</div>' +
      '<div class="exam-body">' + secs.map(function (s, i) { return '<div class="exsec hidden" id="exs' + i + '">' + renderExamSection(s, i) + '</div>'; }).join('') + '</div>' +
      '<div class="exam-foot"><button class="btn light" onclick="examGoto(EXAM.cur-1)">◀ Phần trước</button><span class="small muted" id="exFootInfo"></span><button class="btn" onclick="examGoto(EXAM.cur+1)">Phần sau ▶</button></div></div>' +
      '<div id="exResult"></div>';
    secs.forEach(function (s, i) { examCount(i); });
    examGoto(0);
    setFit(window.innerWidth > 860);
    var t = addTimer(setInterval(function () {
      var left = Math.max(0, EXAM.end - Date.now());
      var el = $('exTimer'); if (!el) return clearInterval(t);
      el.textContent = '⏱ ' + Math.floor(left / 60000) + ':' + ('0' + Math.floor(left % 60000 / 1000)).slice(-2);
      if (left < 120000) el.classList.add('low');
      if (!left) { clearInterval(t); toast('Hết giờ! Bài làm được nộp tự động.', 'err'); submitExam(); }
    }, 1000));
  }).catch(function (e) { app.innerHTML = '<div class="card">' + esc(e.message) + '</div>'; });
}
function examGoto(i) {
  var n = EXAM.ex.sections.length; if (i < 0 || i >= n) return;
  EXAM.cur = i;
  for (var k = 0; k < n; k++) { $('exs' + k).classList.toggle('hidden', k !== i); $('exn' + k).classList.toggle('on', k === i); }
  setHtml('exFootInfo', 'Phần ' + (i + 1) + ' / ' + n);
  var b = $('exn' + i); if (b && b.scrollIntoView) b.scrollIntoView({ block: 'nearest', inline: 'center' });
}
function examCount(i) {
  var s = EXAM.ex.sections[i], el = $('exc' + i); if (!el) return;
  if (s.questions && s.questions.length) {
    var n = s.questions.filter(function (q) { return EXAM.a[s.id + '_' + q.id] !== undefined; }).length;
    el.textContent = n + '/' + s.questions.length; el.className = 'cnt' + (n === s.questions.length ? ' full' : '');
  } else if (EXAM.ai[s.id] !== undefined) { el.textContent = EXAM.ai[s.id] + 'đ'; el.className = 'cnt full'; }
}
function renderExamSection(s, si) {
  var sid = s.id, left = '', right = '';
  var head = '<div class="pane-head"><span class="chip">' + (SKILL_LABEL[s.skill] || s.skill) + '</span><b>' + esc(s.title) + '</b>' + aeBtn('Exams', EXAM.ex.id, { col: 'sections_json', sec: sid }, 'Sửa phần này') + '</div>' + (s.subtitle ? '<h3 style="margin:8px 0 4px">' + esc(s.subtitle) + '</h3>' : '') +
    '<p class="muted small">' + esc(s.instructions_vi || '') + '</p>';
  if (s.skill === 'lesen') {
    left = head + '<div class="reader exam-text">' + dialogHtml(s.text || '') + '</div><div id="extr_' + esc(sid) + '">' + (s.text_vi ? parallelBtn(s.text, s.text_vi, s.title) : '') + '</div>';
  } else if (s.skill === 'hoeren') {
    left = head + '<button class="btn" id="play_' + esc(sid) + '" onclick="examPlay(' + jsq(sid) + ')">▶ Nghe (còn 2 lượt)</button>' +
      '<p class="small muted" style="margin-top:8px">Transcript và bản dịch hiện sau khi nộp bài.</p><div id="exts_' + esc(sid) + '"></div><div id="extr_' + esc(sid) + '">' + (s.transcript_vi ? parallelBtn(s.transcript, s.transcript_vi, s.title) : '') + '</div>';
  } else if (s.skill === 'schreiben') {
    left = head + '<div class="theory" style="white-space:pre-wrap">' + esc(s.prompt_de || '') + trBox(s.prompt_vi, true) + '</div>' +
      (s.min_words ? '<p class="small"><b>Độ dài:</b> ít nhất ' + s.min_words + ' từ</p>' : '') + criteriaHtml('schreiben', EXAM.ex.level, s.focus) + '<div id="exsm_' + esc(sid) + '"></div>';
    right = '<div class="pane-head"><h3 style="margin:0">✍️ Bài viết của bạn</h3></div><textarea id="wr_' + esc(sid) + '" class="exam-ta" oninput="wcount(this,' + jsq('wc_' + sid) + ')" placeholder="Schreiben Sie hier…"></textarea>' +
      '<div class="row"><span class="small muted" id="wc_' + esc(sid) + '">0 từ</span><span class="spacer"></span><button class="btn yellow sm" onclick="examGradeWriting(' + jsq(sid) + ',this)">🤖 Chấm bằng AI</button></div><div id="wrRes_' + esc(sid) + '"></div>';
  } else if (s.skill === 'sprechen') {
    var rp = s.role_play || {};
    left = head + '<div class="theory" style="white-space:pre-wrap">' + esc(s.prompt_de || '') + trBox(s.prompt_vi, true) + (rp.goal_vi ? '<div class="small muted" style="margin-top:6px">🎯 ' + esc(rp.goal_vi) + '</div>' : '') + '</div>' +
      criteriaHtml('sprechen', EXAM.ex.level, s.focus) + '<div id="exsm_' + esc(sid) + '"></div>';
    right = '<div id="talk_' + esc(sid) + '"></div>';
  }
  if (s.questions && s.questions.length) {
    right = '<div class="pane-head sticky"><h3 style="margin:0">❓ Câu hỏi</h3><span class="spacer"></span>' + trAllBtn('🇻🇳 Dịch câu hỏi') + '</div>' +
      s.questions.map(function (q, i) {
        var key = sid + '_' + q.id; EXAM.q[key] = { q: q, i: i, si: si };
        return qHtml(q, i, 'eq_' + key, function (j) { return 'examPick(' + jsq(key) + ',' + j + ',this)'; }, { tab: 'Exams', id: EXAM.ex.id, path: { col: 'sections_json', sec: sid, qid: q.id } });
      }).join('');
  }
  var html = split2(left, right, 'exam-split');
  if (s.skill === 'sprechen') setTimeout(function () {
    talkStart('talk_' + sid, { prompt_id: s.prompt_id, title: s.subtitle || s.title, prompt_de: s.prompt_de, role_play: rp || {}, medium: 'speak', level: EXAM.ex.level, compact: true },
      function (score) { EXAM.ai[sid] = score; examCount(si); });
  }, 0);
  return html;
}
function wcount(el, id) { $(id).textContent = (el.value.trim() ? el.value.trim().split(/\s+/).length : 0) + ' từ'; }
function examPick(key, j, btn) {
  if (EXAM.done) return;
  EXAM.a[key] = j;
  document.querySelectorAll('#eq_' + key + ' .opt').forEach(function (b) { b.classList.remove('sel'); });
  btn.classList.add('sel');
  examCount(EXAM.q[key].si);
}
function examPlay(sid) {
  var s = EXAM.ex.sections.filter(function (x) { return x.id === sid; })[0];
  var used = EXAM.plays[sid] || 0;
  if (used >= 2 && !EXAM.done) return;
  if (!EXAM.done) EXAM.plays[sid] = used + 1;
  var btn = $('play_' + sid); btn.disabled = true; btn.textContent = '🔊 Đang phát…';
  var done = function () {
    if (EXAM.done) { btn.disabled = false; btn.textContent = '▶ Nghe lại'; return; }
    btn.disabled = EXAM.plays[sid] >= 2; btn.textContent = EXAM.plays[sid] >= 2 ? 'Đã hết lượt nghe' : '▶ Nghe lại (còn ' + (2 - EXAM.plays[sid]) + ' lượt)';
  };
  if (s.audio_url) { var a = new Audio(s.audio_url); a.onended = done; a.play(); return; }
  var lines = parseLines(s.transcript || ''), i = 0;
  stopSpeak();
  var next = function () { if (i >= lines.length) return done(); var l = lines[i++]; speak(l.text, 0.95, l.voice, function () { setTimeout(next, 300); }); };
  next();
}
function examGradeWriting(sid, btn) {
  var s = EXAM.ex.sections.filter(function (x) { return x.id === sid; })[0];
  var text = $('wr_' + sid).value;
  busy(btn, true, 'AI đang chấm…');
  var payload = s.prompt_id ? { prompt_id: s.prompt_id, text: text } : { text: text, task: s.prompt_de, level: EXAM.ex.level };
  call('aiGradeWriting', payload).then(function (r) {
    busy(btn, false);
    if (!$('wrRes_' + sid)) return;
    EXAM.ai[sid] = r.result.score_total; examCount(EXAM.ex.sections.indexOf(s));
    $('wrRes_' + sid).innerHTML = renderAiResult(r.result, text) + '<p class="small muted">Còn ' + r.quota.left + '/' + r.quota.limit + ' lượt chấm hôm nay.</p>';
  }).catch(function (e) { busy(btn, false); errToast(e); });
}
function submitExam(force) {
  if (!EXAM || EXAM.done) return;
  var pending = EXAM.ex.sections.filter(function (s) { return (s.skill === 'schreiben' || s.skill === 'sprechen') && EXAM.ai[s.id] === undefined; });
  var left = EXAM.end - Date.now();
  if (force !== true && left > 0 && pending.length) {
    return uiConfirm('Còn ' + pending.length + ' phần Viết/Nói chưa được AI chấm. Vẫn nộp bài?\n(Sau khi nộp bạn vẫn có thể chấm các phần này.)', { ok: 'Nộp bài', cancel: 'Làm tiếp' }).then(function (k) { if (k) submitExam(true); });
  }
  EXAM.done = true; clearTimers(); stopSpeak();
  var b = $('exSubmit'); busy(b, true, 'Đang chấm…');
  call('submitExam', { id: EXAM.ex.id, answers: EXAM.a }).then(function (r) {
    S.stats = r.stats;
    if (!$('exResult')) return;
    b.classList.add('hidden');
    r.detail.forEach(function (d) {
      var info = EXAM.q[d.key];
      if (info && d.tr) {
        var el = $('eq_' + d.key);
        var q2 = {}; for (var k in info.q) q2[k] = info.q[k]; q2.q_vi = d.tr.q_vi; q2.options_vi = d.tr.options_vi;
        if (el) el.outerHTML = qHtml(q2, info.i, 'eq_' + d.key, function (j) { return 'examPick(' + jsq(d.key) + ',' + j + ',this)'; });
      }
      var opts = document.querySelectorAll('#eq_' + d.key + ' .opt');
      if (opts[d.answer]) opts[d.answer].classList.add('right');
      var mine = EXAM.a[d.key];
      if (mine !== undefined && opts[mine]) opts[mine].classList.add(d.ok ? 'sel' : 'wrong');
      var fb = document.querySelector('#eq_' + d.key + ' .fbk');
      if (fb) fb.innerHTML = '<div class="feedback ' + (d.ok ? 'ok' : 'bad') + '">' + (d.ok ? '✓ ' : '✗ ') + esc(d.explain) + '</div>';
    });
    EXAM.ex.sections.forEach(function (s) {
      var tr = (r.section_tr || {})[s.id] || s.text_vi || s.transcript_vi;
      if (tr && $('extr_' + s.id) && !$('extr_' + s.id).innerHTML) $('extr_' + s.id).innerHTML = parallelBtn(s.text || s.transcript, tr, s.title);
      if (s.skill === 'hoeren' && $('exts_' + s.id)) {
        $('exts_' + s.id).innerHTML = '<h4>Transcript</h4><div class="reader transcript">' + dialogHtml(s.transcript || '') + '</div>';
        var pb = $('play_' + s.id); if (pb) { pb.disabled = false; pb.textContent = '▶ Nghe lại'; }
      }
      var sm = (r.samples || {})[s.id];
      if (sm && $('exsm_' + s.id)) $('exsm_' + s.id).innerHTML = '<details open class="sample"><summary><b>📄 Bài mẫu</b></summary><p style="white-space:pre-wrap">' + esc(sm.sample_answer) + '</p>' + speakBtn(sm.sample_answer) + trBox(sm.sample_answer_vi, true) + '</details>';
    });
    var bs = r.by_skill || {};
    var cell = function (k) {
      if (k === 'lesen' || k === 'hoeren') { var x = bs[k]; return x ? '<b>' + Math.round(x.c * 100 / x.n) + '%</b><div class="small muted">' + x.c + '/' + x.n + ' câu</div>' : '—'; }
      var ss = EXAM.ex.sections.filter(function (s) { return s.skill === k; });
      if (!ss.length) return '—';
      var sc = ss.map(function (s) { return EXAM.ai[s.id]; }).filter(function (v) { return v !== undefined; });
      return sc.length ? '<b>' + Math.round(sc.reduce(function (a, v) { return a + v; }, 0) / sc.length) + '%</b><div class="small muted">AI chấm ' + sc.length + '/' + ss.length + ' phần</div>' : '<span class="muted">Chưa chấm</span><div class="small muted">' + ss.length + ' phần</div>';
    };
    $('exResult').innerHTML = '<div class="card" style="margin-top:16px"><div class="row"><div class="score-ring" style="--p:' + r.pct + '"><span>' + r.pct + '</span></div><div style="flex:1;min-width:220px">' +
      '<h2 style="margin:0">' + r.correct + ' / ' + r.total + ' câu trắc nghiệm đúng</h2><p class="muted">' + (r.pct >= 60 ? 'Phần Đọc + Nghe đạt mức qua (≥ 60%).' : 'Phần Đọc + Nghe chưa đạt 60%. Xem lại giải thích ở từng câu.') + '</p></div></div>' +
      '<div class="grid g4" style="margin-top:12px">' + ['lesen', 'hoeren', 'schreiben', 'sprechen'].map(function (k) { return '<div class="card kpi"><span class="l">' + SKILL_LABEL[k] + '</span>' + cell(k) + '</div>'; }).join('') + '</div>' +
      '<p class="small muted">Đáp án, giải thích, bản dịch và bài mẫu đã hiện trong từng phần. Bạn vẫn có thể bấm “Chấm bằng AI” ở phần Viết và nói với giám khảo ở phần Nói.</p>' +
      '<div class="row"><button class="btn" onclick="setFit(false);go(\'exams\')">Về phòng luyện thi</button><button class="btn light" onclick="examGoto(0)">Xem lại từ phần 1</button></div></div>';
    setFit(false);
    $('exResult').scrollIntoView({ behavior: 'smooth' });
  }).catch(function (e) { EXAM.done = false; busy(b, false); errToast(e); });
}
