/* =====================================================================
 * JsCore — trạng thái, gọi API, định tuyến, tiện ích giao diện,
 * trang chủ, bản đồ khóa học, đăng nhập/đăng ký, dashboard, tài khoản,
 * nâng cấp VIP, góp ý, bài test đầu vào.
 * ===================================================================== */

var LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
var S = {
  token: store('dm_token') || '', user: null, stats: null, srs: {}, today: 0, info: null,
  route: '', params: {}, cache: {}, level: store('dm_level') || 'A1'
};
var app = document.getElementById('app');

function store(k, v) {
  try {
    if (v === undefined) return localStorage.getItem(k);
    if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v);
  } catch (e) { return null; }
}

/* ---------------- Gọi API backend ---------------- */
/* Chạy trong Apps Script → google.script.run; chạy trên GitHub Pages → fetch tới window.API_URL (config.js) */
function call(action, payload) {
  return new Promise(function (resolve, reject) {
    var done = function (r) {
      if (r && r.ok) return resolve(r.data);
      if (r && r.code === 'AUTH' && S.token) { clearSession(); go('login'); }
      reject(new Error(r && r.error ? r.error : 'Có lỗi xảy ra'));
    };
    var fail = function (e) { reject(new Error(e && e.message ? e.message : 'Không kết nối được máy chủ')); };
    if (window.google && google.script && google.script.run) {
      google.script.run.withSuccessHandler(done).withFailureHandler(fail).api(action, payload || {}, S.token);
      return;
    }
    if (!window.API_URL) return fail(new Error('Chưa cấu hình API_URL trong file config.js'));
    fetch(window.API_URL, {
      method: 'POST', redirect: 'follow', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ fn: 'api', action: action, payload: payload || {}, token: S.token })
    }).then(function (res) { return res.json(); }).then(done).catch(function () { fail(new Error('Không kết nối được máy chủ. Kiểm tra mạng hoặc API_URL trong config.js.')); });
  });
}

/* ---------------- Tiện ích ---------------- */
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function jsq(s) { return esc(JSON.stringify(String(s == null ? '' : s))); } // chuỗi an toàn trong onclick="..."
function $(id) { return document.getElementById(id); }
/* Ghi HTML vào phần tử nếu còn tồn tại (người dùng có thể đã chuyển trang khi dữ liệu về) */
function setHtml(id, h) { var el = $(id); if (el) el.innerHTML = h; return el; }
function fmtVnd(n) { return Number(n || 0).toLocaleString('vi-VN') + 'đ'; }
function fmtDate(s, withTime) {
  if (!s) return '';
  var d = new Date(s); if (isNaN(d)) return String(s);
  var p = function (n) { return ('0' + n).slice(-2); };
  return p(d.getDate()) + '/' + p(d.getMonth() + 1) + '/' + d.getFullYear() + (withTime ? ' ' + p(d.getHours()) + ':' + p(d.getMinutes()) : '');
}
function vnDay() { return Math.floor((Date.now() + 7 * 3600000) / 86400000); }
function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
function normText(s) { return String(s || '').toLowerCase().replace(/[.,!?;:„“"'()\-–]/g, ' ').replace(/\s+/g, ' ').trim(); }
/* ---------------- Thanh tìm kiếm riêng từng trang ----------------
 * pageSearch(boxId, placeholder): ô tìm; các phần tử có data-s (tạo bằng psData) trong #boxId được lọc.
 * Không phân biệt hoa/thường, gõ có dấu hay không dấu đều tìm được. Từ khóa được nhớ theo từng trang. */
function foldText(s) { return normText(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/ß/g, 'ss'); }
function stripTags(h) { return String(h || '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&[a-z]+;/g, ' '); }
function psData() { return ' data-s="' + esc(foldText(Array.prototype.slice.call(arguments).filter(Boolean).join(' '))) + '"'; }
function pageSearch(boxId, ph, onInput) {
  var memo = (S.psMemo && S.psMemo[S.route]) || '';
  var fn = onInput || 'psFilter(' + jsq(boxId) + ')';
  return '<div class="page-search"><span class="ps-ic">🔍</span><input type="search" id="psQ" placeholder="' + esc(ph) + '" value="' + esc(memo) + '" oninput="' + fn + '" autocomplete="off" spellcheck="false">' +
    '<button type="button" class="ps-x" title="Xóa tìm kiếm" onclick="$(\'psQ\').value=\'\';' + fn + ';$(\'psQ\').focus()">✕</button><span class="small muted ps-count" id="psCount"></span></div>';
}
function psQuery() { var el = $('psQ'); var v = el ? el.value : ''; S.psMemo = S.psMemo || {}; S.psMemo[S.route] = v; return foldText(v); }
function psMatch(s, q) { if (!q) return true; s = String(s || ''); return q.split(' ').every(function (w) { return s.indexOf(w) >= 0; }); }
function psFilter(boxId) {
  var q = psQuery(), box = $(boxId); if (!box) return;
  var n = 0, tot = 0;
  Array.prototype.forEach.call(box.querySelectorAll('[data-s]'), function (el) {
    tot++; var ok = psMatch(el.getAttribute('data-s'), q);
    el.style.display = ok ? '' : 'none'; if (ok) n++;
  });
  var c = $('psCount'); if (c) c.textContent = q ? n + ' / ' + tot + ' kết quả' : '';
  var em = $(boxId + 'Empty');
  if (!em && q && !n) { em = document.createElement('div'); em.id = boxId + 'Empty'; em.className = 'card empty ps-empty'; box.parentNode.insertBefore(em, box.nextSibling); }
  if (em) { em.style.display = q && !n ? '' : 'none'; em.textContent = 'Không tìm thấy kết quả cho „' + ($('psQ') ? $('psQ').value : '') + '“ trên trang này.'; }
}
/* ---------- Danh sách dạng hàng (theo mẫu): số tròn màu · tiêu đề · dòng phụ tiếng Việt · thanh tiến độ + thông tin bên phải ---------- */
function lrow(o) {
  var pct = o.pct === null || o.pct === undefined || isNaN(o.pct) ? null : Math.max(0, Math.min(100, Math.round(o.pct)));
  return '<div class="lrow' + (o.onclick ? ' click' : '') + (o.locked ? ' locked' : '') + '"' + (o.data || '') + (o.onclick ? ' onclick="' + o.onclick + '"' : '') + '>' +
    '<div class="lnum">' + (o.locked ? '🔒' : esc(o.num)) + '</div>' +
    '<div class="lmain"><div class="ltitle">' + o.title + '</div>' + (o.sub ? '<div class="lsub">' + o.sub + '</div>' : '') + (o.sub2 ? '<div class="lsub lsub-vi">' + o.sub2 + '</div>' : '') +
    (o.below ? '<div class="lbelow">' + o.below + '</div>' : '') + '</div>' +
    '<div class="lside">' + (o.bar !== false ? '<div class="lbar" title="' + (pct === null ? 'Chưa làm' : pct + '%') + '"><div style="width:' + (pct || 0) + '%"></div></div>' : '') +
    (o.meta ? '<span class="lmeta">' + o.meta + '</span>' : '') + (o.actions ? '<span class="lact" onclick="event.stopPropagation()">' + o.actions + '</span>' : '') + '</div></div>';
}
function artClass(a) { a = String(a || '').toLowerCase(); return a === 'der' || a === 'die' || a === 'das' ? a : ''; }

/* ---------------- Bản dịch tiếng Việt (ẩn/hiện ngay trên trình duyệt, không gọi máy chủ) ---------------- */
var TR_LABEL = '🇻🇳 Hiện bản dịch', TR_HIDE = 'Ẩn bản dịch';
/* trBox(vi, block): nút + đoạn dịch đang ẩn. block=true → đoạn dịch xuống dòng riêng, giữ xuống dòng */
function trBox(vi, block) {
  if (vi === undefined || vi === null || String(vi).trim() === '') return '';
  return '<span class="tr-wrap' + (block ? ' block' : '') + '"><button type="button" class="tr-btn" onclick="event.stopPropagation();toggleTr(this)">' + TR_LABEL + '</button>' +
    '<span class="tr-text' + (trAuto() ? '' : ' hidden') + '">' + esc(vi) + '</span></span>';
}
function toggleTr(btn, show) {
  var t = btn.nextElementSibling; if (!t) return;
  if (show === undefined) show = t.classList.contains('hidden');
  t.classList.toggle('hidden', !show);
  btn.textContent = show ? TR_HIDE : TR_LABEL;
}
/* Ghép câu hỏi + đáp án dịch thành 1 dòng: "Câu hỏi — A: … · B: …" */
function trQ(q) {
  if (!q) return '';
  var opts = q.options_vi && q.options_vi.length ? q.options_vi.map(function (o, j) { return String.fromCharCode(65 + j) + ': ' + o; }).join(' · ') : '';
  var t = [q.q_vi || '', opts].filter(String).join(' — ');
  return trBox(t);
}
/* Nút hiện/ẩn tất cả bản dịch trong trang + ghi nhớ lựa chọn "luôn hiện" */
function trAuto() { return store('dm_tr_auto') === '1'; }
function trAllBar() {
  return '<div class="tr-bar">' + trAllBtn('🇻🇳 Hiện tất cả bản dịch') +
    '<label class="small" style="margin:0"><input type="checkbox" ' + (trAuto() ? 'checked ' : '') + 'onchange="store(\'dm_tr_auto\', this.checked ? \'1\' : null);toggleAllTr(this.checked)"> Luôn hiện bản dịch</label></div>';
}
function toggleAllTr(show) {
  document.querySelectorAll('#app .tr-btn:not(.qtr-btn), #modal .tr-btn:not(.qtr-btn)').forEach(function (b) { toggleTr(b, show); });
  document.querySelectorAll('#app .qtr, #modal .qtr').forEach(function (e) { e.classList.toggle('hidden', !show); });
  document.querySelectorAll('#app .qtr-btn, #modal .qtr-btn').forEach(function (b) { b.textContent = show ? QTR_HIDE : QTR_SHOW; });
  document.querySelectorAll('#app .tr-all, #modal .tr-all').forEach(function (b) { trAllLabel(b, show); });
}
/* Nút bật/tắt tất cả bản dịch: đang ẩn → "Hiện …", bấm xong thành "Ẩn bản dịch" và ngược lại */
var QTR_SHOW = '🇻🇳 Dịch', QTR_HIDE = '🙈 Ẩn dịch';
function trAllBtn(label, cls) {
  var on = trAuto();
  return '<button type="button" class="btn sm tr-all ' + (cls || 'light') + (on ? ' on' : '') + '" data-l="' + esc(label) + '" onclick="toggleAllTr(!this.classList.contains(\'on\'))">' + (on ? '🙈 Ẩn bản dịch' : esc(label)) + '</button>';
}
function trAllLabel(b, show) { b.classList.toggle('on', show); b.textContent = show ? '🙈 Ẩn bản dịch' : (b.getAttribute('data-l') || TR_LABEL); }
/* Giữ bố cục vừa màn hình khi đổi kích thước / xoay điện thoại */
window.addEventListener('resize', function () {
  if (!window.setFit) return;
  var splitPage = document.querySelector('#app .fit-desk') || (document.querySelector('#app .exam-wrap') && window.EXAM && !EXAM.done);
  if (splitPage) setFit(window.innerWidth > 860);
  else if (document.body.classList.contains('fit')) setFit(true);
});

function toast(msg, type) {
  var t = document.createElement('div');
  t.className = 'toast ' + (type || '');
  t.textContent = msg;
  $('toast').appendChild(t);
  setTimeout(function () { t.remove(); }, type === 'err' ? 5000 : 3000);
}
function errToast(e) { toast(e && e.message ? e.message : String(e), 'err'); }

function modal(html, wide) {
  var m = $('modal');
  m.className = 'modal' + (wide ? ' wide' : '');
  m.removeAttribute('style');
  m.innerHTML = '<div class="mdrag" title="Giữ và kéo để di chuyển"><span></span></div><button class="x" onclick="closeModal()">×</button><div class="mbody">' + html + '</div>' +
    ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'].map(function (d) { return '<div class="mrs mrs-' + d + '" data-d="' + d + '"></div>'; }).join('');
  $('modalWrap').classList.remove('hidden');
  modalMoveInit(m);
  Array.prototype.forEach.call($('modal').querySelectorAll('form'), compactForm);
}
/* ---------- Popup kéo được (giữ thanh trên cùng hoặc tiêu đề) và đổi cỡ được ở mọi cạnh, mọi góc ---------- */
function modalFloat(m) {
  if (m.classList.contains('floating')) return;
  var r = m.getBoundingClientRect();
  m.classList.add('floating');
  m.style.left = r.left + 'px'; m.style.top = r.top + 'px'; m.style.width = r.width + 'px'; m.style.height = Math.min(r.height, window.innerHeight - 20) + 'px';
}
function modalMoveInit(m) {
  var start = function (e, mode, dir) {
    if (e.button !== undefined && e.button !== 0) return;
    e.preventDefault();
    modalFloat(m);
    var r = m.getBoundingClientRect(), sx = e.clientX, sy = e.clientY, minW = Math.min(300, window.innerWidth - 20), minH = 160;
    var move = function (ev) {
      var dx = ev.clientX - sx, dy = ev.clientY - sy, L = r.left, T = r.top, W = r.width, H = r.height;
      if (mode === 'drag') { L += dx; T += dy; }
      else {
        if (dir.indexOf('e') >= 0) W = r.width + dx;
        if (dir.indexOf('s') >= 0) H = r.height + dy;
        if (dir.indexOf('w') >= 0) { W = r.width - dx; L = r.left + dx; }
        if (dir.indexOf('n') >= 0) { H = r.height - dy; T = r.top + dy; }
        if (W < minW) { if (dir.indexOf('w') >= 0) L -= minW - W; W = minW; }
        if (H < minH) { if (dir.indexOf('n') >= 0) T -= minH - H; H = minH; }
      }
      // giữ ít nhất một phần popup trong màn hình để còn kéo lại được
      L = Math.max(60 - W, Math.min(window.innerWidth - 60, L)); T = Math.max(0, Math.min(window.innerHeight - 40, T));
      m.style.left = L + 'px'; m.style.top = T + 'px'; m.style.width = W + 'px'; m.style.height = H + 'px';
      placeClearBtn();
    };
    var up = function () {
      document.removeEventListener('pointermove', move); document.removeEventListener('pointerup', up); document.removeEventListener('pointercancel', up); document.body.classList.remove('m-moving');
      window.mJustMoved = true; setTimeout(function () { window.mJustMoved = false; }, 80); // thả chuột ngoài popup không làm đóng popup
    };
    document.addEventListener('pointermove', move); document.addEventListener('pointerup', up); document.addEventListener('pointercancel', up);
    document.body.classList.add('m-moving');
  };
  var bar = m.querySelector('.mdrag');
  if (bar) bar.addEventListener('pointerdown', function (e) { start(e, 'drag'); });
  var h = m.querySelector('h2');
  if (h) { h.classList.add('mdrag-h'); h.addEventListener('pointerdown', function (e) { start(e, 'drag'); }); }
  Array.prototype.forEach.call(m.querySelectorAll('.mrs'), function (el) { el.addEventListener('pointerdown', function (e) { start(e, 'resize', el.getAttribute('data-d')); }); });
}
function closeModal() { $('modalWrap').classList.add('hidden'); $('modal').innerHTML = ''; hideClearBtn(); }

/* ---------- Nút × xóa nhanh nội dung ô nhập (một nút dùng chung, hiện ở ô đang chọn) ---------- */
var CLR = { btn: null, el: null };
function clearable(el) {
  if (!el || el.readOnly || el.disabled || el.hasAttribute('data-noclear')) return false;
  if (el.tagName === 'TEXTAREA') return true;
  if (el.tagName !== 'INPUT') return false;
  if (el.closest && el.closest('.page-search')) return false; // ô tìm kiếm đã có nút ✕ riêng
  return ['text', 'email', 'number', 'url', 'tel', 'date', 'datetime-local', 'time', 'month'].indexOf((el.getAttribute('type') || 'text').toLowerCase()) >= 0;
}
function placeClearBtn() {
  var el = CLR.el, b = CLR.btn;
  if (!b) return;
  if (!el || !document.body.contains(el) || !String(el.value || '')) { b.style.display = 'none'; return; }
  var r = el.getBoundingClientRect();
  if (!r.width) { b.style.display = 'none'; return; }
  var isDate = /date|time|month/.test(el.type || '');
  b.style.display = 'flex';
  b.style.top = (el.tagName === 'TEXTAREA' ? r.top + 6 : r.top + (r.height - 22) / 2) + 'px';
  b.style.left = (r.right - (isDate ? 58 : 28) - (el.tagName === 'TEXTAREA' ? 6 : 0)) + 'px';
}
function hideClearBtn() { CLR.el = null; if (CLR.btn) CLR.btn.style.display = 'none'; }
(function () {
  var b = document.createElement('button');
  b.type = 'button'; b.id = 'clrBtn'; b.className = 'clr-btn'; b.title = 'Xóa nội dung'; b.setAttribute('aria-label', 'Xóa nội dung'); b.textContent = '×';
  b.addEventListener('mousedown', function (e) { e.preventDefault(); }); // giữ con trỏ trong ô
  b.addEventListener('click', function () {
    var el = CLR.el; if (!el) return;
    el.value = '';
    el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true }));
    el.focus(); placeClearBtn();
  });
  document.body.appendChild(b); CLR.btn = b;
  document.addEventListener('focusin', function (e) { if (clearable(e.target)) { CLR.el = e.target; placeClearBtn(); } else if (e.target !== b) hideClearBtn(); });
  document.addEventListener('focusout', function (e) { if (e.target === CLR.el) setTimeout(function () { if (document.activeElement !== CLR.el) hideClearBtn(); }, 120); });
  document.addEventListener('input', function (e) { if (e.target === CLR.el) placeClearBtn(); }, true);
  window.addEventListener('scroll', placeClearBtn, true);
  window.addEventListener('resize', placeClearBtn);
})();

/* ---------- Gọn form trong popup: mỗi ô rộng vừa nội dung (lưới 6 cột) ---------- */
var FF_SMALL = ['role', 'status', 'plan', 'level', 'article', 'answer', 'answer_index', 'is_free', 'dang_ban', 'goi_thu', 'noi_bat', 'thu_tu', 'so_ngay', 'gia_vnd', 'ma_goi', 'order', 'duration_min', 'skill', 'type', 'auxiliary', 'verb_type', 'separable_prefix', 'exam_style', 'is_test', 'days'];
function compactForm(form) {
  if (!form || form.classList.contains('fgrid')) return;
  var kids = Array.prototype.slice.call(form.children), cell = null;
  form.classList.add('fgrid');
  kids.forEach(function (k) {
    var isActions = k.classList && (k.classList.contains('row') && k.querySelector('button')) || k.tagName === 'DETAILS';
    if (k.tagName === 'LABEL' && !k.querySelector('input[type=checkbox]')) {
      cell = document.createElement('div'); cell.className = 'ff';
      form.insertBefore(cell, k); cell.appendChild(k);
      var hint = k.querySelector('span.muted');
      if (hint && /^\s*\(/.test(hint.textContent)) hint = null;
      if (hint) { var h = document.createElement('div'); h.className = 'fhint'; h.textContent = hint.textContent.replace(/^\s*—\s*/, ''); hint.parentNode.removeChild(hint); cell.fhint = h; }
      return;
    }
    if (isActions || !cell) { cell = null; k.classList.add('ff-full'); return; }
    cell.appendChild(k);
  });
  Array.prototype.forEach.call(form.querySelectorAll('.ff'), function (c) {
    if (c.fhint) c.appendChild(c.fhint);
    var f = c.querySelector('textarea, select, input');
    var size = 'm';
    if (!f || f.tagName === 'TEXTAREA') size = 'l';
    else {
      var name = String(f.name || '').replace(/^ae_/, '');
      var len = Math.max(String(f.value || '').length, String(f.placeholder || '').length);
      if (f.tagName === 'SELECT') { var mx = 0; Array.prototype.forEach.call(f.options, function (o) { mx = Math.max(mx, o.text.length); }); size = mx > 26 ? 'l' : mx > 12 ? 'm' : 's'; }
      else if (/date|time|number/.test(f.type) || FF_SMALL.indexOf(name) >= 0) size = len > 24 ? 'm' : 's';
      else size = len <= 14 ? 's' : len <= 40 ? 'm' : 'l';
    }
    c.classList.add('ff-' + size);
  });
}
/* Giờ VN ↔ ô chọn ngày giờ (datetime-local) */
function toDtLocal(v) {
  if (!v) return '';
  var d = new Date(v); if (isNaN(d)) return '';
  var x = new Date(d.getTime() + 7 * 3600000), p = function (n) { return ('0' + n).slice(-2); };
  return x.getUTCFullYear() + '-' + p(x.getUTCMonth() + 1) + '-' + p(x.getUTCDate()) + 'T' + p(x.getUTCHours()) + ':' + p(x.getUTCMinutes());
}
function fromDtLocal(s) { var m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/); return m ? m[3] + '/' + m[2] + '/' + m[1] + (m[4] ? ' ' + m[4] + ':' + m[5] : '') : ''; }

/* ---------- Hộp thoại nhỏ trong app (thay cho alert / confirm / prompt của trình duyệt) ----------
 * uiAlert(msg, opt)   → Promise (bấm Đóng)
 * uiConfirm(msg, opt) → Promise<true|false>
 * opt: { title, ok, cancel, danger, icon, html (msg là HTML đã an toàn) }
 * Nằm trên cả hộp modal đang mở, Esc = hủy, Enter = đồng ý. */
var DLG = null;
function uiDialog(msg, opt) {
  opt = opt || {};
  if (DLG) dlgClose(false);
  var wrap = document.createElement('div');
  wrap.id = 'dlgWrap'; wrap.className = 'dlg-wrap';
  var body = opt.html ? msg : esc(msg).replace(/\n/g, '<br>');
  wrap.innerHTML = '<div class="dlg' + (opt.success ? ' success' : '') + '" role="dialog" aria-modal="true">' + (opt.icon ? '<div class="dlg-ic">' + opt.icon + '</div>' : '') +
    (opt.title ? '<h3>' + esc(opt.title) + '</h3>' : '') + '<div class="dlg-msg">' + body + '</div><div class="dlg-btns">' +
    (opt.confirm ? '<button type="button" class="btn ghost dlg-cancel">' + esc(opt.cancel || 'Hủy') + '</button>' : '') +
    '<button type="button" class="btn ' + (opt.danger ? 'red' : opt.success ? 'green' : '') + ' dlg-ok">' + esc(opt.ok || (opt.confirm ? 'Đồng ý' : 'Đóng')) + '</button></div></div>';
  document.body.appendChild(wrap);
  return new Promise(function (resolve) {
    DLG = { wrap: wrap, resolve: resolve, prev: document.activeElement };
    wrap.querySelector('.dlg-ok').onclick = function () { dlgClose(true); };
    var c = wrap.querySelector('.dlg-cancel'); if (c) c.onclick = function () { dlgClose(false); };
    wrap.onclick = function (e) { if (e.target === wrap) dlgClose(!opt.confirm && true); };
    setTimeout(function () { var b = wrap.querySelector(opt.confirm && opt.danger ? '.dlg-cancel' : '.dlg-ok'); if (b) b.focus(); }, 0);
  });
}
function dlgClose(v) {
  if (!DLG) return;
  var d = DLG; DLG = null;
  if (d.wrap.parentNode) d.wrap.parentNode.removeChild(d.wrap);
  try { if (d.prev && d.prev.focus) d.prev.focus(); } catch (e) { }
  d.resolve(v);
}
document.addEventListener('keydown', function (e) {
  if (!DLG) return;
  if (e.key === 'Escape') { e.preventDefault(); dlgClose(false); }
  else if (e.key === 'Enter' && !/TEXTAREA/.test((e.target || {}).tagName || '')) { e.preventDefault(); dlgClose(true); }
}, true);
function uiAlert(msg, opt) { return uiDialog(msg, Object.assign({ icon: 'ℹ️' }, opt || {})); }
function uiConfirm(msg, opt) { return uiDialog(msg, Object.assign({ confirm: true, icon: '❓' }, opt || {})); }
/* Thông báo thanh toán thành công (đơn thật và đơn thử) */
function paySuccessDialog(o) {
  o = o || {};
  var h = '<p>Đơn <b>' + esc(o.order_code || '') + '</b> đã được thanh toán' + (o.amount ? ' (' + fmtVnd(o.amount) + ')' : '') + '.</p>' +
    (o.vip_until ? '<p>Tài khoản ' + (o.who ? '<b>' + esc(o.who) + '</b> ' : '') + 'là VIP đến <b>' + esc(o.vip_until) + '</b>.</p>' : '') +
    (o.is_test ? '<p class="small muted">🧪 Đơn THỬ: sổ doanh thu ghi loại THU, không tính doanh thu.</p>' : '');
  return uiDialog(h, { html: true, success: true, icon: '🎉', title: 'Thanh toán thành công!', ok: o.ok || 'Đóng' });
}
function loading(target) { (target || app).innerHTML = '<div class="center-load"><div class="spinner"></div></div>'; }
function busy(btn, on, text) {
  if (!btn) return;
  if (on) { btn.dataset.t = btn.innerHTML; btn.disabled = true; btn.innerHTML = text || 'Đang xử lý…'; }
  else { btn.disabled = false; if (btn.dataset.t) btn.innerHTML = btn.dataset.t; }
}
function copyText(t) {
  var done = function () { toast('Đã sao chép: ' + t, 'ok'); };
  var manual = function () { uiAlert('<p>Trình duyệt không cho sao chép tự động. Hãy bôi đen rồi nhấn Ctrl+C (hoặc giữ để sao chép trên điện thoại):</p><input type="text" class="dlg-copy" readonly value="' + esc(t) + '" onfocus="this.select()">', { html: true, icon: '📋', title: 'Sao chép' }); };
  if (navigator.clipboard) navigator.clipboard.writeText(t).then(done, manual);
  else manual();
}

/* ---------------- Phát âm (giọng de-DE của trình duyệt) ---------------- */
var VOICES = [];
function loadVoices() { if (window.speechSynthesis) VOICES = speechSynthesis.getVoices().filter(function (v) { return /^de/i.test(v.lang); }); }
if (window.speechSynthesis) { loadVoices(); speechSynthesis.onvoiceschanged = loadVoices; }
function speak(text, rate, voiceIdx, onend) {
  if (!window.speechSynthesis) { toast('Trình duyệt không hỗ trợ phát âm.', 'err'); return; }
  var u = new SpeechSynthesisUtterance(String(text));
  u.lang = 'de-DE'; u.rate = rate || 0.95;
  if (VOICES.length) u.voice = VOICES[(voiceIdx || 0) % VOICES.length];
  if (onend) { u.onend = onend; u.onerror = onend; }
  speechSynthesis.speak(u);
}
function stopSpeak() { if (window.speechSynthesis) speechSynthesis.cancel(); }
function speakBtn(text) { return '<button class="speak" title="Nghe" onclick="event.stopPropagation();speak(' + jsq(text) + ')">🔊</button>'; }
function playWord(v) {
  if (v.audio_url) { new Audio(v.audio_url).play().catch(function () { speak((v.article ? v.article + ' ' : '') + v.word); }); }
  else speak((v.article ? v.article + ' ' : '') + v.word);
}

/* ---------------- Định tuyến ---------------- */
// Tên hàm (gọi qua window[...] vì các hàm nằm ở nhiều thẻ <script> khác nhau)
var ROUTES = {
  landing: 'viewLanding', map: 'viewMap', login: 'viewLogin', register: 'viewRegister', forgot: 'viewForgot',
  dashboard: 'viewDashboard', vocab: 'viewVocab', grammar: 'viewGrammar', verbs: 'viewVerbs',
  lesen: 'viewLesen', hoeren: 'viewHoeren', schreiben: 'viewSchreiben', sprechen: 'viewSprechen', exams: 'viewExams', ai: 'viewAi', vip: 'viewVip',
  account: 'viewAccount', placement: 'viewPlacement', admin: 'viewAdmin'
};
var PUBLIC = ['landing', 'map', 'login', 'register', 'forgot'];

function go(route, params) {
  stopSpeak(); hidePopover(); clearTimers();
  if (window.stopAllTalk) stopAllTalk();
  if (window.setFit) setFit(false);
  if (PUBLIC.indexOf(route) < 0 && !S.user) { S.after = { route: route, params: params }; route = 'login'; }
  if (route === 'admin' && (!S.user || S.user.role !== 'ADMIN')) route = 'dashboard';
  S.route = route; S.params = params || {};
  S.aeHook = null; // trang nào cần tự cập nhật sau khi Admin sửa thì tự đặt lại
  renderNav();
  window.scrollTo(0, 0);
  $('nav').classList.remove('open');
  try { (window[ROUTES[route]] || viewLanding)(S.params); } catch (e) { console.error(e); app.innerHTML = '<div class="card">Lỗi hiển thị: ' + esc(e.message) + '</div>'; }
  try { if (window.google && google.script && google.script.history) google.script.history.replace(null, { r: route }, route); } catch (e) { }
}
function toggleNav() { $('nav').classList.toggle('open'); }
/* Hàng nút chức năng dưới header: cuộn ngang, nút ‹ › hiện khi không đủ chỗ */
function navScroll(dir) { var n = $('nav'); if (n) n.scrollBy({ left: dir * Math.max(160, n.clientWidth * 0.7), behavior: 'smooth' }); }
function navArrows() {
  var n = $('nav'); if (!n) return;
  var over = n.scrollWidth > n.clientWidth + 2;
  var l = $('navL'), r = $('navR');
  if (l) l.classList.toggle('show', over && n.scrollLeft > 2);
  if (r) r.classList.toggle('show', over && n.scrollLeft + n.clientWidth < n.scrollWidth - 2);
}
function navFocusActive() {
  var n = $('nav'), a = n && n.querySelector('a.active');
  if (a && n.scrollWidth > n.clientWidth) {
    var left = a.offsetLeft - n.offsetLeft, right = left + a.offsetWidth;
    if (left < n.scrollLeft || right > n.scrollLeft + n.clientWidth) n.scrollLeft = Math.max(0, left - 40);
  }
  navArrows();
}
window.addEventListener('resize', function () { navArrows(); });

var TIMERS = [];
function addTimer(id) { TIMERS.push(id); return id; }
function clearTimers() { TIMERS.forEach(function (t) { clearInterval(t); clearTimeout(t); }); TIMERS = []; }

function renderNav() {
  $('siteName').textContent = (S.info && S.info.site_name) || window.SITE_NAME || 'DeutschMeister';
  var a = function (r, label, cls) { return '<a href="#" class="' + (S.route === r ? 'active ' : '') + (cls || '') + '" onclick="go(\'' + r + '\');return false;">' + label + '</a>'; };
  var h = '', ub = '';
  if (!S.user) {
    h = a('landing', '🏠 Trang chủ') + a('map', '🗺️ Bản đồ khóa học') + '<a href="#" onclick="scrollToPricing();return false;">💰 Bảng giá</a>' + a('register', 'Đăng ký miễn phí', 'vip');
    ub = '<a href="#" class="ub-login' + (S.route === 'login' ? ' active' : '') + '" onclick="go(\'login\');return false;">👤 Đăng nhập</a>';
  } else {
    h = a('dashboard', '🏠 Tổng quan') + a('vocab', 'Từ vựng') + a('grammar', 'Ngữ pháp') + a('verbs', 'Động từ') +
      a('lesen', 'Đọc') + a('hoeren', 'Nghe') + a('sprechen', 'Nói') + a('schreiben', 'Viết') + a('exams', 'Luyện thi') + a('ai', '🤖 Trợ lý AI') + a('map', 'Bản đồ') +
      (S.user.plan === 'VIP' ? '' : a('vip', '⭐ Nâng cấp VIP', 'vip')) +
      (S.user.role === 'ADMIN' ? a('admin', '⚙️ Admin', 'admin') : '');
    var nm = String(S.user.full_name || S.user.email || '').trim();
    ub = '<a href="#" class="ub-acc' + (S.route === 'account' ? ' active' : '') + '" title="Tài khoản" onclick="go(\'account\');return false;"><span class="ub-av">' + esc((nm.split(' ').pop() || '?').charAt(0).toUpperCase()) + '</span>' +
      '<span class="ub-name">' + esc(nm.split(' ').pop()) + '</span>' + (S.user.plan === 'VIP' ? '<span class="ub-vip">VIP</span>' : S.user.trial ? '<span class="ub-vip ub-trial" title="Đang học thử đầy đủ mọi cấp độ">Thử ' + trialLeft() + ' ngày</span>' : '') + '</a>';
  }
  if (S.user && S.user.role === 'ADMIN') ub = '<a href="#" class="ub-admin' + (S.route === 'admin' ? ' active' : '') + '" onclick="go(\'admin\');return false;">Quản trị</a>' + ub;
  $('nav').innerHTML = h;
  var ubx = $('userBox'); if (ubx) ubx.innerHTML = ub;
  setTimeout(navFocusActive, 0);
}
function scrollToPricing() { if (S.route !== 'landing') go('landing'); setTimeout(function () { var p = $('pricing'); if (p) p.scrollIntoView({ behavior: 'smooth' }); }, 300); }

function levelPills(current, fn) {
  var free = (S.info && S.info.free_levels) || ['A1'];
  var vip = hasFull();
  return '<div class="pills">' + LEVELS.map(function (lv) {
    var locked = free.indexOf(lv) < 0 && !vip;
    return '<button class="' + (lv === current ? 'on' : '') + '" onclick="' + fn + '(\'' + lv + '\')">' + lv + (locked ? ' <span class="lk">🔒</span>' : '') + '</button>';
  }).join('') + '</div>';
}
function setLevel(lv) { S.level = lv; store('dm_level', lv); }

/* Danh sách gói VIP đang bán (đọc từ tab Bang_Gia trên Google Sheet qua publicInfo) */
function planList() {
  var info = S.info || {};
  if (info.price_list) return info.price_list;
  var pr = info.prices || {};
  return Object.keys(pr).map(function (k) { var p = pr[k]; return { key: k, label: p.label, days: p.days, price: p.price, featured: k === '1y' }; });
}
/* Quyền học đầy đủ (VIP còn hạn hoặc đang học thử) và số ngày học thử còn lại */
function hasFull() { return !!(S.user && (S.user.full_access || S.user.plan === 'VIP')); }
function trialLeft() {
  var u = S.user; if (!u || !u.trial || !u.trial_expires_at) return 0;
  return Math.max(1, Math.ceil((new Date(u.trial_expires_at).getTime() - Date.now()) / 86400000));
}
function trialEnded() { var u = S.user; return !!(u && u.plan !== 'VIP' && !u.trial && u.trial_expires_at && new Date(u.trial_expires_at).getTime() <= Date.now()); }
function refreshInfo() { return call('publicInfo').then(function (i) { S.info = i; renderNav(); return i; }).catch(function () { }); }
function lockedBox(level) {
  return '<div class="card" style="text-align:center"><div style="font-size:40px">🔒</div><h3>Cấp độ ' + esc(level) + ' dành cho học viên VIP</h3>' +
    (trialEnded() ? '<p class="muted">Thời gian học thử ' + (S.info && S.info.trial_days ? S.info.trial_days + ' ngày ' : '') + 'của bạn đã kết thúc (' + fmtDate(S.user.trial_expires_at, true) + '). Bạn vẫn học miễn phí được cấp ' + esc(((S.info && S.info.free_levels) || ['A1']).join(', ')) + '.</p>' : '') +
    '<p class="muted">Nâng cấp để mở khóa toàn bộ từ vựng, ngữ pháp, bài đọc/nghe, đề thi và nhiều lượt chấm AI hơn.</p>' +
    '<button class="btn yellow lg" onclick="go(\'vip\')">⭐ Xem gói VIP</button></div>';
}

/* Nội dung theo loại + cấp độ (có cache phía trình duyệt) */
function getContent(type, level) {
  var key = type + '_' + level;
  if (S.cache[key]) return Promise.resolve(S.cache[key]);
  return call('getContent', { type: type, level: level }).then(function (d) { S.cache[key] = d; return d; });
}

/* ---------------- Khởi động ---------------- */
function boot() {
  renderNav();
  var pInfo = call('publicInfo').then(function (i) { S.info = i; }).catch(function () { S.info = { free_levels: ['A1'], prices: {} }; });
  var pMe = S.token ? call('me').then(applyMe).catch(function () { clearSession(); }) : Promise.resolve();
  Promise.all([pInfo, pMe]).then(function () {
    renderNav();
    go(S.user ? 'dashboard' : 'landing');
  });
}
function applyMe(d) {
  S.user = d.user; S.stats = d.stats; S.srs = d.srs || {}; S.today = d.today || vnDay();
  if (d.stats && d.stats.level) { S.level = d.stats.level; store('dm_level', S.level); }
}
function refreshMe() { return call('me').then(function (d) { applyMe(d); renderNav(); return d; }); }
function clearSession() { S.token = ''; S.user = null; S.stats = null; S.srs = {}; S.cache = {}; store('dm_token', null); renderNav(); refreshInfo(); }

/* =====================================================================
 * TRANG CHỦ (Landing)
 * ===================================================================== */
function viewLanding() {
  var info = S.info || {};
  var demo = '<div class="demo"><div class="small" style="color:#fde68a;font-weight:700">🤖 DEMO GIÁM KHẢO AI</div>' +
    '<p style="margin:8px 0;color:#fff">Ich <span class="err-major" style="color:#fff;background:rgba(220,38,38,.25)" title="wohnen → wohne">wohnen</span> in Hanoi. Am Wochenende ich <span class="err-major" style="color:#fff;background:rgba(220,38,38,.25)" title="Verb an Position 2: spiele ich">spiele</span> Fußball mit <span class="err-minor" style="color:#fff;background:rgba(245,158,11,.25)" title="meinen Freunden">meine Freunde</span>.</p>' +
    '<div class="small" style="color:#dbe4f0">✔ Ich <b>wohne</b> in Hanoi. Am Wochenende <b>spiele ich</b> Fußball mit <b>meinen Freunden</b>.</div>' +
    '<div class="row" style="margin-top:12px"><span class="chip vip">Điểm 72/100</span><span class="chip">Strukturen 14/25</span><span class="chip">Wortschatz 20/25</span></div></div>';
  var lvDesc = {
    A1: 'Chào hỏi, giới thiệu, mua sắm, giờ giấc', A2: 'Sinh hoạt hằng ngày, kể chuyện quá khứ', B1: 'Công việc, du lịch, nêu ý kiến',
    B2: 'Thảo luận, báo chí, văn bản chuyên môn', C1: 'Học thuật, thuyết trình, lập luận', C2: 'Thành thạo như người bản xứ'
  };
  var planCards = planList().filter(function (p) { return !p.is_test; }).map(function (p) {
    return '<div class="card price-card' + (p.featured ? ' best' : '') + '"><h3>' + esc(p.label) + '</h3><div class="price">' + fmtVnd(p.price) + '</div>' +
      '<div class="muted small">' + p.days + ' ngày · ≈ ' + fmtVnd(Math.round(p.price / p.days * 30)) + '/tháng</div>' +
      '<ul class="check"><li>Mở khóa tất cả cấp độ</li><li>' + ((info.ai_limits || {}).vip || 10) + ' lượt chấm AI mỗi ngày</li><li>Toàn bộ đề thi thử</li><li>Luyện nói với AI không giới hạn chủ đề</li></ul>' +
      '<button class="btn block ' + (p.featured ? 'yellow' : '') + '" onclick="go(S.user ? \'vip\' : \'register\')">Chọn gói</button></div>';
  }).join('');
  app.innerHTML =
    '<section class="hero"><div><span class="chip vip">🇩🇪 A1 → C2 · Goethe · telc · ÖSD · TestDaF</span>' +
    '<h1>' + esc(info.site_name || window.SITE_NAME) + '</h1><p>' + esc(info.slogan || 'Học tiếng Đức bài bản với lộ trình CEFR, flashcard thông minh và Giám khảo AI.') + '</p>' +
    '<div class="row" style="margin-top:18px"><button class="btn yellow lg" onclick="go(\'register\')">Bắt đầu miễn phí</button>' +
    '<button class="btn ghost lg" style="color:#fff;border-color:rgba(255,255,255,.4)" onclick="go(\'map\')">Xem bản đồ khóa học</button></div>' +
    (info.trial_days ? '<p class="trial-hero">🎁 Đăng ký là được <b>học thử đầy đủ A1–C2 trong ' + info.trial_days + ' ngày</b>, không cần thanh toán.</p>' : '') +
    '<p class="small" style="margin-top:14px">✓ Bài test đầu vào 10 phút · ✓ Lộ trình cá nhân hóa · ✓ Học miễn phí cấp ' + esc((info.free_levels || ['A1']).join(', ')) + '</p></div>' + demo + '</section>' +

    '<div class="section-title"><h2>Bạn sẽ học gì?</h2></div><div class="grid g3">' +
    feature('🗂️', 'Từ vựng thông minh', 'Flashcard lặp lại ngắt quãng (SRS), mã màu der/die/das, IPA, phát âm chuẩn, ví dụ song ngữ.') +
    feature('📐', 'Ngữ pháp dễ hiểu', 'Lý thuyết tiếng Việt cô đọng, bảng biến cách, bài tập kéo thả, chọn mạo từ, giải thích từng lỗi.') +
    feature('🔁', 'Chia động từ', 'Tra bảng chia đầy đủ các thì, tô đỏ dạng bất quy tắc, luyện phản xạ có tính giờ.') +
    feature('📖', 'Đọc & Nghe', 'Bấm vào từ để tra nghĩa và lưu vào flashcard. Chỉnh tốc độ nghe, bật/tắt transcript, nghe chép chính tả.') +
    feature('📝', 'Phòng luyện thi', 'Đề thi thử có bấm giờ đủ 4 kỹ năng Đọc, Nghe, Viết, Nói theo cấu trúc Goethe, telc, ÖSD.') +
    feature('🤖', 'Giám khảo & Trợ lý AI', 'Chấm Viết, luyện Nói theo lượt và chấm từng câu; giải thích từ vựng, ngữ pháp và gợi ý nên học gì.') + '</div>' +

    '<div class="section-title"><h2>Lộ trình CEFR</h2></div><div class="grid g3">' +
    LEVELS.map(function (lv) {
      var free = (info.free_levels || ['A1']).indexOf(lv) >= 0;
      return '<div class="card lv-card click" onclick="go(\'map\')"><div class="row"><span class="lv">' + lv + '</span><span class="spacer"></span>' +
        (free ? '<span class="chip ok">Miễn phí</span>' : '<span class="chip vip">VIP</span>') + '</div><p class="muted">' + lvDesc[lv] + '</p></div>';
    }).join('') + '</div>' +

    '<div class="section-title" id="pricing"><h2>Bảng giá</h2></div><div class="grid g4">' +
    '<div class="card price-card"><h3>Miễn phí</h3><div class="price">0đ</div><div class="muted small">Mãi mãi</div><ul class="check"><li>Cấp ' + esc((info.free_levels || ['A1']).join(', ')) + ' đầy đủ</li><li>Flashcard SRS</li><li>' + ((info.ai_limits || {}).free || 2) + ' lượt chấm AI/ngày</li><li>1 đề thi thử</li></ul>' +
    '<button class="btn block ghost" onclick="go(\'register\')">Đăng ký</button></div>' + planCards + '</div>' +
    '<p class="muted small" style="margin-top:30px;text-align:center">' + (info.contact_email ? 'Liên hệ: ' + esc(info.contact_email) : '') + (info.contact_zalo ? ' · Zalo: ' + esc(info.contact_zalo) : '') + '</p>';
}
function feature(ic, t, d) { return '<div class="card"><div class="tile"><div class="ic">' + ic + '</div><h3 style="margin:0">' + t + '</h3></div><p class="muted">' + d + '</p></div>'; }

/* =====================================================================
 * BẢN ĐỒ KHÓA HỌC (Sitemap)
 * ===================================================================== */
function viewMap() {
  loading();
  call('courseMap').then(function (map) {
    var free = (S.info && S.info.free_levels) || ['A1'];
    app.innerHTML = '<h1>Bản đồ khóa học A1 – C2</h1><p class="muted">Cây kiến thức theo khung tham chiếu châu Âu (CEFR). Bấm vào từng cấp để xem chi tiết.</p><div class="tree">' +
      map.map(function (lv, i) {
        var lock = free.indexOf(lv.level) < 0 ? ' <span class="chip vip">VIP</span>' : ' <span class="chip ok">Miễn phí</span>';
        var empty = !lv.vocab_count && !lv.grammar.length;
        return '<details ' + (i === 0 ? 'open' : '') + '><summary>' + lv.level + lock + ' <span class="muted small">· ' + lv.vocab_count + ' từ · ' + lv.grammar.length + ' chủ điểm ngữ pháp · ' +
          (lv.lesen + lv.hoeren) + ' bài đọc/nghe · ' + lv.exams + ' đề thi</span></summary>' +
          (empty ? '<p class="muted">Nội dung đang được biên soạn.</p>' :
            '<div class="grid g2" style="margin-top:10px"><div><h3>🗂️ Từ vựng theo chủ điểm</h3><ul>' + lv.topics.map(function (t) { return '<li>' + esc(t.topic) + ' <span class="muted">(' + t.count + ')</span></li>'; }).join('') + '</ul></div>' +
            '<div><h3>📐 Ngữ pháp</h3><ol>' + lv.grammar.map(function (g) { return '<li>' + esc(g.title) + '</li>'; }).join('') + '</ol></div>' +
            '<div><h3>🎯 Kỹ năng</h3><ul><li>Đọc: ' + lv.lesen + ' bài</li><li>Nghe: ' + lv.hoeren + ' bài</li><li>Viết: ' + lv.schreiben + ' đề</li><li>Nói: ' + lv.sprechen + ' đề</li><li>Động từ: ' + lv.verbs + '</li><li>Đề thi thử: ' + lv.exams + '</li></ul></div></div>') +
          '</details>';
      }).join('') + '</div>' + (S.user ? '' : '<p style="text-align:center;margin-top:24px"><button class="btn yellow lg" onclick="go(\'register\')">Đăng ký để bắt đầu học</button></p>');
  }).catch(function (e) { app.innerHTML = '<div class="card">' + esc(e.message) + '</div>'; });
}

/* =====================================================================
 * ĐĂNG NHẬP / ĐĂNG KÝ / QUÊN MẬT KHẨU
 * ===================================================================== */
function authShell(title, body) {
  return '<div style="max-width:430px;margin:20px auto" class="card"><h2 style="text-align:center">' + title + '</h2>' + body + '</div>';
}
function viewLogin() {
  app.innerHTML = authShell('Đăng nhập',
    '<form onsubmit="doLogin(event)"><label>Email</label><input type="email" id="lgEmail" required autocomplete="email">' +
    '<label>Mật khẩu</label><input type="password" id="lgPw" required autocomplete="current-password">' +
    '<button class="btn block lg" style="margin-top:18px" id="lgBtn">Đăng nhập</button></form>' +
    '<p class="small" style="text-align:center"><a href="#" onclick="go(\'forgot\');return false;">Quên mật khẩu?</a> · Chưa có tài khoản? <a href="#" onclick="go(\'register\');return false;">Đăng ký</a></p>');
}
function doLogin(ev) {
  ev.preventDefault();
  var btn = $('lgBtn'); busy(btn, true);
  call('login', { email: $('lgEmail').value, password: $('lgPw').value }).then(afterAuth).catch(function (e) { busy(btn, false); errToast(e); });
}
function viewRegister() {
  app.innerHTML = authShell('Tạo tài khoản miễn phí',
    '<form onsubmit="doRegister(event)"><label>Họ và tên</label><input type="text" id="rgName" required>' +
    '<label>Email</label><input type="email" id="rgEmail" required autocomplete="email">' +
    '<label>Mật khẩu (ít nhất 6 ký tự)</label><input type="password" id="rgPw" required minlength="6" autocomplete="new-password">' +
    '<button class="btn block lg yellow" style="margin-top:18px" id="rgBtn">Đăng ký</button></form>' +
    '<p class="small" style="text-align:center">Đã có tài khoản? <a href="#" onclick="go(\'login\');return false;">Đăng nhập</a></p>');
}
function doRegister(ev) {
  ev.preventDefault();
  var btn = $('rgBtn'); busy(btn, true);
  call('register', { full_name: $('rgName').value, email: $('rgEmail').value, password: $('rgPw').value })
    .then(function (d) { S.justRegistered = true; return afterAuth(d); })
    .catch(function (e) { busy(btn, false); errToast(e); });
}
function afterAuth(d) {
  S.token = d.token; store('dm_token', d.token);
  S.cache = {};
  refreshInfo(); // bảng giá/gói thử theo đúng tài khoản vừa đăng nhập (không dùng lại của tài khoản trước)
  return refreshMe().then(function () {
    if (S.user && S.user.trial && S.justRegistered) toast('🎁 Bạn được học thử đầy đủ mọi cấp độ trong ' + trialLeft() + ' ngày!', 'ok');
    toast('Xin chào ' + S.user.full_name + '!', 'ok');
    if (S.justRegistered) { S.justRegistered = false; return go('placement'); }
    var a = S.after; S.after = null;
    go(a ? a.route : 'dashboard', a ? a.params : null);
  });
}
function viewForgot() {
  app.innerHTML = authShell('Quên mật khẩu',
    '<div id="fgStep1"><label>Email đã đăng ký</label><input type="email" id="fgEmail"><button class="btn block" style="margin-top:14px" id="fgBtn" onclick="sendOtp()">Gửi mã qua email</button></div>' +
    '<div id="fgStep2" class="hidden"><p class="muted small">Mã 6 số đã được gửi tới email của bạn (kiểm tra cả thư rác).</p><label>Mã xác nhận</label><input type="text" id="fgCode" maxlength="6">' +
    '<label>Mật khẩu mới</label><input type="password" id="fgPw"><button class="btn block" style="margin-top:14px" id="fgBtn2" onclick="resetPw()">Đặt lại mật khẩu</button></div>');
}
function sendOtp() {
  var b = $('fgBtn'); busy(b, true);
  call('forgotPassword', { email: $('fgEmail').value }).then(function () { $('fgStep1').classList.add('hidden'); $('fgStep2').classList.remove('hidden'); })
    .catch(function (e) { busy(b, false); errToast(e); });
}
function resetPw() {
  var b = $('fgBtn2'); busy(b, true);
  call('resetPassword', { email: $('fgEmail').value, code: $('fgCode').value, new_password: $('fgPw').value })
    .then(function () { toast('Đã đặt lại mật khẩu. Hãy đăng nhập.', 'ok'); go('login'); })
    .catch(function (e) { busy(b, false); errToast(e); });
}
function logout() {
  call('logout').catch(function () { }).then(function () { clearSession(); S.cache = {}; go('landing'); });
}

/* =====================================================================
 * DASHBOARD HỌC VIÊN
 * ===================================================================== */
var CHARTS = {};
function makeChart(id, cfg) {
  if (CHARTS[id]) { CHARTS[id].destroy(); delete CHARTS[id]; }
  var c = $(id); if (!c || !window.Chart) return null;
  CHARTS[id] = new Chart(c, cfg); return CHARTS[id];
}
function dueIds() { var t = vnDay(); return Object.keys(S.srs).filter(function (k) { return Number(S.srs[k][2]) <= t; }); }

function viewDashboard() {
  var st = S.stats || {}; var u = S.user;
  var today = vnDay();
  var xpToday = (st.days || {})[today] || 0;
  var goal = st.goal || 30;
  var due = dueIds().length;
  var learned = Object.keys(S.srs).length;
  var vipLine = u.plan === 'VIP'
    ? '<span class="chip vip">⭐ VIP' + (u.vip_expires_at && u.role !== 'ADMIN' ? ' đến ' + fmtDate(u.vip_expires_at) : '') + '</span>'
    : u.trial ? '<span class="chip trial">🎁 Học thử đầy đủ A1–C2 · còn ' + trialLeft() + ' ngày</span> <a href="#" onclick="go(\'vip\');return false;" class="small">Nâng cấp VIP</a>'
    : '<span class="chip">Gói Miễn phí</span> <a href="#" onclick="go(\'vip\');return false;" class="small">Nâng cấp</a>';
  var trialBanner = u.trial ? '<div class="banner trial-banner">🎁 Bạn đang <b>học thử miễn phí toàn bộ A1–C2</b> (từ vựng, ngữ pháp, đọc, nghe, nói, viết, đề thi VIP) đến <b>' + fmtDate(u.trial_expires_at, true) + '</b> — còn <b>' + trialLeft() + ' ngày</b>. ' +
      'Sau đó tài khoản về gói Miễn phí (cấp ' + esc(((S.info && S.info.free_levels) || ['A1']).join(', ')) + '); tiến độ học vẫn được giữ. <a href="#" onclick="go(\'vip\');return false;">Xem gói VIP</a></div>'
    : trialEnded() ? '<div class="banner trial-banner end">⏰ Thời gian học thử đã kết thúc ngày ' + fmtDate(u.trial_expires_at) + '. Bạn đang dùng gói Miễn phí (cấp ' + esc(((S.info && S.info.free_levels) || ['A1']).join(', ')) + '). Tiến độ học vẫn được giữ — <a href="#" onclick="go(\'vip\');return false;">nâng cấp VIP</a> để học tiếp mọi cấp độ.</div>' : '';
  var sk = st.skills || {};
  var noPlacement = !st.placement;
  app.innerHTML =
    '<div class="row"><div><h1 style="margin:0">Hallo, ' + esc(u.full_name) + '! 👋</h1><div class="row small" style="margin-top:6px">' + vipLine +
    '<span class="chip">Cấp độ: ' + esc(S.level) + '</span></div></div><span class="spacer"></span>' + levelPills(S.level, 'dashSetLevel') + '</div>' + trialBanner +
    (noPlacement ? '<div class="banner" style="margin-top:16px"><span style="font-size:26px">🎯</span><div><b>Làm bài test đầu vào 10 phút</b><div class="small muted">Để hệ thống gợi ý cấp độ phù hợp với bạn.</div></div><span class="spacer"></span><button class="btn" onclick="go(\'placement\')">Làm ngay</button></div>' : '') +
    '<div class="grid g4" style="margin-top:18px">' +
    '<div class="card kpi"><span class="l">🔥 Chuỗi ngày học</span><span class="v">' + (st.streak || 0) + ' ngày</span><span class="small muted">Kỷ lục: ' + (st.best_streak || 0) + '</span></div>' +
    '<div class="card kpi"><span class="l">🎯 Mục tiêu hôm nay</span><span class="v">' + xpToday + ' / ' + goal + ' XP</span><div class="progress"><div style="width:' + Math.min(100, xpToday * 100 / goal) + '%"></div></div></div>' +
    '<div class="card kpi"><span class="l">🗂️ Từ đã học</span><span class="v">' + learned + '</span><span class="small muted">Tổng XP: ' + (st.xp_total || 0) + '</span></div>' +
    '<div class="card kpi"><span class="l">📅 Ôn tập hôm nay</span><span class="v">' + due + ' thẻ</span>' + (due ? '<button class="btn sm yellow" onclick="go(\'vocab\',{mode:\'review\'})">Ôn ngay</button>' : '<span class="small muted">Tuyệt, đã xong!</span>') + '</div></div>' +
    '<div class="grid g2" style="margin-top:16px"><div class="card"><h3>Biểu đồ 4 kỹ năng</h3><canvas id="skillChart" height="230"></canvas></div>' +
    '<div class="card"><h3>XP 14 ngày qua</h3><canvas id="xpChart" height="230"></canvas></div></div>' +
    '<div class="section-title"><h2>Học tiếp</h2></div><div class="grid g3">' +
    dashTile('🗂️', 'Từ vựng', 'Học từ mới & ôn tập SRS', 'vocab') + dashTile('📐', 'Ngữ pháp', Object.keys(st.grammar_done || {}).length + ' chủ điểm đã làm', 'grammar') +
    dashTile('🔁', 'Chia động từ', 'Tra cứu & luyện phản xạ', 'verbs') + dashTile('📖', 'Đọc hiểu', 'Bấm từ để tra nghĩa', 'lesen') +
    dashTile('🎧', 'Nghe hiểu', 'Chỉnh tốc độ, chép chính tả', 'hoeren') + dashTile('📝', 'Luyện thi', 'Đề thi thử có bấm giờ', 'exams') +
    dashTile('🎙️', 'Luyện nói', 'Đề mẫu, bài mẫu, nói với giám khảo AI', 'sprechen') + dashTile('✍️', 'Luyện viết', 'Đề mẫu, bài mẫu, AI chấm bài', 'schreiben') +
    dashTile('🤖', 'Trợ lý AI', 'Hỏi nên học gì, giải thích từ & ngữ pháp', 'ai') + '</div>';

  var labels = [], data = [];
  for (var i = 13; i >= 0; i--) { var d = today - i; var dt = new Date(d * 86400000); labels.push(dt.getUTCDate() + '/' + (dt.getUTCMonth() + 1)); data.push((st.days || {})[d] || 0); }
  makeChart('xpChart', { type: 'bar', data: { labels: labels, datasets: [{ label: 'XP', data: data, backgroundColor: '#1e3a5f', borderRadius: 6 }] }, options: { plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true } } } });
  makeChart('skillChart', {
    type: 'radar',
    data: { labels: ['Đọc (Lesen)', 'Nghe (Hören)', 'Viết (Schreiben)', 'Nói (Sprechen)'], datasets: [{ label: 'Điểm TB %', data: [sk.lesen, sk.hoeren, sk.schreiben, sk.sprechen].map(function (s) { return s ? s.avg : 0; }), backgroundColor: 'rgba(253,230,138,.45)', borderColor: '#f59e0b', pointBackgroundColor: '#1e3a5f' }] },
    options: { scales: { r: { min: 0, max: 100, ticks: { stepSize: 25 } } }, plugins: { legend: { display: false } } }
  });
}
function dashTile(ic, t, d, r) { return '<div class="card click" onclick="go(\'' + r + '\')"><div class="tile"><div class="ic">' + ic + '</div><div><h3 style="margin:0">' + t + '</h3><div class="small muted">' + d + '</div></div></div></div>'; }
function dashSetLevel(lv) { setLevel(lv); call('saveSettings', { level: lv }).then(function (d) { S.stats = d.stats; }).catch(function () { }); viewDashboard(); }

/* Gửi XP / hoạt động lên máy chủ */
function logActivity(payload) {
  return call('logActivity', payload).then(function (d) { S.stats = d.stats; return d; }).catch(function (e) { console.warn(e); });
}

/* =====================================================================
 * TÀI KHOẢN
 * ===================================================================== */
function viewAccount() {
  var u = S.user, st = S.stats || {};
  app.innerHTML = '<h1>Tài khoản của tôi</h1><div class="grid g2">' +
    '<div class="card"><h3>Thông tin</h3><p>Email: <b>' + esc(u.email) + '</b></p><p>Gói: ' + (u.plan === 'VIP' ? '<span class="chip vip">VIP</span> ' + (u.vip_expires_at ? 'hết hạn ' + fmtDate(u.vip_expires_at, true) : '')
      : u.trial ? '<span class="chip trial">🎁 Học thử đầy đủ</span> đến ' + fmtDate(u.trial_expires_at, true) + ' (còn ' + trialLeft() + ' ngày) <button class="btn sm yellow" onclick="go(\'vip\')">Nâng cấp</button>'
      : '<span class="chip">Miễn phí</span>' + (trialEnded() ? ' <span class="small muted">(đã hết học thử ' + fmtDate(u.trial_expires_at) + ')</span>' : '') + ' <button class="btn sm yellow" onclick="go(\'vip\')">Nâng cấp</button>') + '</p>' +
    '<label>Họ tên</label><input type="text" id="acName" value="' + esc(u.full_name) + '"><button class="btn sm" style="margin-top:10px" onclick="saveProfile(this)">Lưu họ tên</button>' +
    '<hr style="margin:20px 0;border:0;border-top:1px solid #eee"><button class="btn ghost" onclick="logout()">Đăng xuất</button></div>' +
    '<div class="card"><h3>Cài đặt học tập</h3><label>Mục tiêu XP mỗi ngày</label><input type="number" id="acGoal" min="10" max="300" value="' + (st.goal || 30) + '">' +
    '<label><input type="checkbox" id="acRemind" ' + (st.remind !== false ? 'checked' : '') + '> Gửi email nhắc ôn tập khi có thẻ đến hạn</label>' +
    '<button class="btn sm" style="margin-top:10px" onclick="saveLearnSettings(this)">Lưu cài đặt</button>' +
    '<p class="small muted" style="margin-top:16px">Kết quả test đầu vào: ' + (st.placement ? '<b>' + esc(st.placement.level) + '</b> (' + fmtDate(st.placement.at) + ')' : 'chưa làm') + ' · <a href="#" onclick="go(\'placement\');return false;">Làm lại</a></p></div>' +
    '<div class="card"><h3>Đổi mật khẩu</h3><label>Mật khẩu hiện tại</label><input type="password" id="acOld"><label>Mật khẩu mới</label><input type="password" id="acNew">' +
    '<button class="btn sm" style="margin-top:10px" onclick="changePw(this)">Đổi mật khẩu</button></div></div>';
}
function saveProfile(b) { busy(b, true); call('updateProfile', { full_name: $('acName').value }).then(refreshMe).then(function () { busy(b, false); toast('Đã lưu', 'ok'); }).catch(function (e) { busy(b, false); errToast(e); }); }
function saveLearnSettings(b) { busy(b, true); call('saveSettings', { goal: Number($('acGoal').value), remind: $('acRemind').checked }).then(function (d) { S.stats = d.stats; busy(b, false); toast('Đã lưu', 'ok'); }).catch(function (e) { busy(b, false); errToast(e); }); }
function changePw(b) {
  busy(b, true);
  call('changePassword', { old_password: $('acOld').value, new_password: $('acNew').value })
    .then(function () { busy(b, false); $('acOld').value = ''; $('acNew').value = ''; toast('Đã đổi mật khẩu', 'ok'); })
    .catch(function (e) { busy(b, false); errToast(e); });
}

/* =====================================================================
 * NÂNG CẤP VIP (SePay VietQR)
 * ===================================================================== */
function viewVip() {
  var u = S.user;
  app.innerHTML = '<h1>⭐ Nâng cấp VIP</h1>' + (u.trial ? '<div class="banner trial-banner">🎁 Bạn đang học thử đầy đủ đến <b>' + fmtDate(u.trial_expires_at, true) + '</b> (còn ' + trialLeft() + ' ngày). Mua VIP bây giờ: thời hạn VIP tính từ lúc thanh toán.</div>' : '') + (u.plan === 'VIP' ? '<div class="banner">Bạn đang là VIP' + (u.vip_expires_at && u.role !== 'ADMIN' ? ' đến <b>' + fmtDate(u.vip_expires_at, true) + '</b>. Mua thêm sẽ được cộng dồn thời hạn.' : '.') + '</div>' : '') +
    '<p class="muted">Thanh toán chuyển khoản qua mã QR (VietQR). Hệ thống tự động kích hoạt VIP sau khi nhận được tiền, thường trong vòng 1 phút.</p>' +
    (u.role === 'ADMIN' ? '<div class="banner small">🧪 Bạn đang dùng tài khoản Admin: mọi đơn tạo ở đây là <b>đơn THỬ</b>, không tính doanh thu. Có thể giả lập đã nhận tiền ở Admin → 💳 Giao dịch.</div>' : '') +
    '<div class="grid g3" id="vipPlans">' + planList().map(function (p) {
      return '<div class="card price-card' + (p.featured ? ' best' : '') + '">' + (p.is_test ? '<span class="chip test">🧪 Gói thử — không tính doanh thu</span>' : '') + '<h3>' + esc(p.label) + '</h3><div class="price">' + fmtVnd(p.price) + '</div><div class="muted small">' + p.days + ' ngày</div>' +
        '<button class="btn block ' + (p.featured ? 'yellow' : '') + '" style="margin-top:14px" onclick="createOrder(' + jsq(p.key) + ', this)">Thanh toán</button></div>';
    }).join('') + '</div><div id="orderBox" style="margin-top:20px"></div>';
}
function createOrder(plan, btn) {
  busy(btn, true, 'Đang tạo đơn…');
  call('createOrder', { plan: plan }).then(function (o) {
    busy(btn, false);
    if (!$('orderBox')) return;
    $('orderBox').innerHTML = '<div class="card"><h2>Quét mã để thanh toán' + (o.is_test ? ' <span class="chip test">🧪 Đơn thử — không tính doanh thu</span>' : '') + '</h2><div class="qr-box"><img src="' + esc(o.qr_url) + '" alt="QR thanh toán">' +
      '<div><p>Gói: <b>' + esc(o.plan_label) + '</b></p><p>Ngân hàng: <b>' + esc(o.bank_code) + '</b></p>' +
      '<p>Số tài khoản: <b class="copy" onclick="copyText(' + jsq(o.bank_account_no) + ')">' + esc(o.bank_account_no) + '</b> 📋</p><p>Chủ tài khoản: <b>' + esc(o.bank_account_name) + '</b></p>' +
      '<p>Số tiền: <b class="copy" onclick="copyText(' + jsq(String(o.amount)) + ')">' + fmtVnd(o.amount) + '</b> 📋</p>' +
      '<p>Nội dung chuyển khoản: <b class="copy" style="font-size:20px;color:var(--die)" onclick="copyText(' + jsq(o.transfer_content || o.order_code) + ')">' + esc(o.transfer_content || o.order_code) + '</b> 📋</p>' +
      '<div class="banner small">⚠️ Giữ nguyên <b>nội dung chuyển khoản</b> và <b>số tiền</b> để hệ thống tự nhận diện.</div>' +
      '<p id="payStatus" class="row" style="margin-top:14px"><span class="spinner" style="width:20px;height:20px;border-width:3px"></span> Đang chờ thanh toán… <span id="payTimer" class="muted small"></span></p></div></div></div>';
    $('orderBox').scrollIntoView({ behavior: 'smooth' });
    pollOrder(o.order_code, Number(o.expire_minutes || 30));
  }).catch(function (e) { busy(btn, false); errToast(e); });
}
function pollOrder(code, minutes) {
  var end = Date.now() + minutes * 60000;
  var tick = addTimer(setInterval(function () {
    var left = Math.max(0, end - Date.now());
    var el = $('payTimer'); if (el) el.textContent = '(còn ' + Math.floor(left / 60000) + ':' + ('0' + Math.floor(left % 60000 / 1000)).slice(-2) + ')';
    if (!left) { clearInterval(tick); var ps = $('payStatus'); if (ps) ps.innerHTML = '⏰ Đơn đã hết hạn chờ. Nếu bạn đã chuyển khoản, vui lòng gửi Góp ý kèm mã đơn ' + esc(code) + '.'; }
  }, 1000));
  var poll = addTimer(setInterval(function () {
    if (Date.now() > end) { clearInterval(poll); return; }
    call('checkOrder', { order_code: code }).then(function (r) {
      if (r.status === 'PAID') {
        clearInterval(poll); clearInterval(tick);
        S.cache = {};
        refreshMe().then(function () {
          paySuccessDialog({ order_code: code, vip_until: fmtDate(S.user.vip_expires_at, true), ok: 'Bắt đầu học' }).then(function () { if (S.route === 'vip') go('dashboard'); });
          setHtml('orderBox', '<div class="card" style="text-align:center"><div style="font-size:50px">🎉</div><h2>Thanh toán thành công!</h2><p>Tài khoản của bạn đã là <b>VIP</b> đến ' + fmtDate(S.user.vip_expires_at, true) + '.</p><button class="btn yellow lg" onclick="go(\'dashboard\')">Bắt đầu học</button></div>');
        });
      }
    }).catch(function () { });
  }, 5000));
}

/* =====================================================================
 * GÓP Ý & BÁO LỖI (nút cố định góc dưới phải)
 * ===================================================================== */
var FB_IMG = null; // ảnh đính kèm góp ý (data URL JPEG đã nén)
var FB_MAX = 1300000; // giới hạn ~1 MB base64 (máy chủ nhận tối đa 1,4 triệu ký tự)
function openFeedback() {
  var ctxId = S.params && (S.params.id || S.params.mode) ? (S.params.id || S.params.mode) : '';
  FB_IMG = null;
  var shot = S.user ? '<label>Ảnh minh họa (không bắt buộc)</label><div class="fb-shot"><button type="button" class="btn sm" id="fbCap" onclick="fbCapture()">📸 Chụp màn hình trang này</button>' +
      '<label class="btn sm light" style="margin:0;cursor:pointer">🖼️ Chọn ảnh / chụp bằng camera<input type="file" accept="image/*" id="fbFile" style="display:none" onchange="fbPickFile(this)"></label>' +
      '<span class="small muted">hoặc dán ảnh (Ctrl+V) vào ô nội dung</span></div><div id="fbPrev"></div>'
    : '<p class="small muted">Đăng nhập để gửi kèm ảnh chụp màn hình.</p>';
  modal('<h2>💬 Góp ý & Báo lỗi</h2><p class="muted small">Trang hiện tại: <b>' + esc(S.route || 'landing') + '</b>' + (ctxId ? ' · Mã bài: <b>' + esc(ctxId) + '</b>' : '') + ' (tự động đính kèm)</p>' +
    '<div class="pills" id="fbType"><button class="on" data-t="SUGGESTION" onclick="fbSel(this)">💡 Góp ý</button><button data-t="BUG" onclick="fbSel(this)">🐞 Báo lỗi</button></div>' +
    (S.user ? '' : '<label>Email của bạn (để chúng tôi phản hồi)</label><input type="email" id="fbEmail">') +
    '<label>Nội dung</label><textarea id="fbMsg" placeholder="Bạn muốn góp ý điều gì? Nếu báo lỗi, hãy mô tả lỗi xảy ra ở đâu."' + (S.user ? ' onpaste="fbPaste(event)"' : '') + '></textarea>' + shot +
    '<button class="btn block" style="margin-top:14px" id="fbSend" onclick="sendFeedback(' + jsq(ctxId) + ')">Gửi</button>');
}
/* Nén ảnh: cạnh dài tối đa 1600px, JPEG; giảm dần chất lượng/kích thước cho tới khi dưới FB_MAX */
function fbCompress(src) {
  return new Promise(function (resolve, reject) {
    var draw = function (img, w0, h0) {
      var maxSide = 1600, q = 0.8, out = '';
      for (var k = 0; k < 8; k++) {
        var sc = Math.min(1, maxSide / Math.max(w0, h0));
        var c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w0 * sc)); c.height = Math.max(1, Math.round(h0 * sc));
        var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
        out = c.toDataURL('image/jpeg', q);
        if (out.length - out.indexOf(',') - 1 <= FB_MAX) return resolve(out);
        if (q > 0.5) q -= 0.1; else maxSide = Math.round(maxSide * 0.8);
      }
      reject(new Error('Ảnh quá lớn, hãy chọn ảnh nhỏ hơn.'));
    };
    if (src && src.getContext) return draw(src, src.width, src.height); // canvas từ html2canvas
    var img = new Image();
    img.onload = function () { draw(img, img.naturalWidth, img.naturalHeight); };
    img.onerror = function () { reject(new Error('Không đọc được ảnh.')); };
    img.src = src;
  });
}
function fbSetImage(dataUrl) {
  FB_IMG = dataUrl;
  setHtml('fbPrev', dataUrl ? '<div class="fb-prev"><img src="' + dataUrl + '" alt="Ảnh góp ý"><button type="button" class="x" onclick="fbSetImage(null)">✕ Bỏ ảnh</button>' +
    '<div class="small muted" style="text-align:center;margin-top:4px">' + Math.round((dataUrl.length - dataUrl.indexOf(',') - 1) * 0.75 / 1024) + ' KB</div></div>' : '');
}
function fbReadFile(file) {
  if (!file || !/^image\//.test(file.type)) return toast('Hãy chọn một tệp ảnh.', 'err');
  if (file.size > 15 * 1024 * 1024) return toast('Ảnh lớn hơn 15 MB, hãy chọn ảnh khác.', 'err');
  var r = new FileReader();
  r.onload = function () { fbCompress(r.result).then(fbSetImage).catch(errToast); };
  r.readAsDataURL(file);
}
function fbPickFile(inp) { fbReadFile(inp.files && inp.files[0]); inp.value = ''; }
function fbPaste(ev) {
  var items = (ev.clipboardData && ev.clipboardData.items) || [];
  for (var i = 0; i < items.length; i++) if (/^image\//.test(items[i].type)) { ev.preventDefault(); fbReadFile(items[i].getAsFile()); toast('Đã dán ảnh', 'ok'); return; }
}
/* Chụp phần trang đang xem (thư viện html2canvas, tải khi bấm lần đầu). Ẩn hộp góp ý trong lúc chụp. */
function loadHtml2Canvas() {
  if (window.html2canvas) return Promise.resolve(window.html2canvas);
  return new Promise(function (resolve, reject) {
    var s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js';
    s.onload = function () { window.html2canvas ? resolve(window.html2canvas) : reject(new Error('Không tải được công cụ chụp')); };
    s.onerror = function () { reject(new Error('Không tải được công cụ chụp màn hình. Hãy dùng "Chọn ảnh".')); };
    document.head.appendChild(s);
  });
}
function fbCapture() {
  var b = $('fbCap'); busy(b, true, 'Đang chụp…');
  loadHtml2Canvas().then(function (h2c) {
    document.body.classList.add('fb-capturing');
    var sx = window.scrollX || window.pageXOffset || 0, sy = window.scrollY || window.pageYOffset || 0;
    return h2c(document.body, {
      x: sx, y: sy, width: window.innerWidth, height: window.innerHeight, windowWidth: document.documentElement.clientWidth,
      scale: Math.min(window.devicePixelRatio || 1, 1.5), useCORS: true, logging: false, backgroundColor: '#f6f8fb',
      ignoreElements: function (el) { return el.id === 'fbBtn' || el.id === 'modalWrap' || el.id === 'toast'; }
    });
  }).then(function (canvas) {
    document.body.classList.remove('fb-capturing');
    return fbCompress(canvas);
  }).then(function (url) { fbSetImage(url); busy(b, false); toast('Đã chụp màn hình', 'ok'); })
    .catch(function (e) { document.body.classList.remove('fb-capturing'); busy(b, false); errToast(e); });
}
function fbSel(b) { Array.prototype.forEach.call($('fbType').children, function (x) { x.classList.remove('on'); }); b.classList.add('on'); }
function sendFeedback(ctxId) {
  var b = $('fbSend'); busy(b, true);
  var type = $('fbType').querySelector('.on').dataset.t;
  call('submitFeedback', { type: type, message: $('fbMsg').value, email: $('fbEmail') ? $('fbEmail').value : '', page_context: S.route, content_id: ctxId, image: FB_IMG || '' })
    .then(function () { FB_IMG = null; closeModal(); toast('Cảm ơn bạn đã góp ý! 💛', 'ok'); })
    .catch(function (e) { busy(b, false); errToast(e); });
}

/* =====================================================================
 * BÀI TEST ĐẦU VÀO (10 phút)
 * ===================================================================== */
function viewPlacement() {
  app.innerHTML = '<div class="card" style="max-width:640px;margin:auto;text-align:center"><div style="font-size:46px">🎯</div><h1>Bài test đầu vào</h1>' +
    '<p class="muted">Khoảng 27 câu trắc nghiệm từ A1 đến C2, làm trong <b>10 phút</b>. Không biết câu nào thì cứ bỏ qua — kết quả giúp gợi ý cấp độ bắt đầu.</p>' +
    '<div class="row" style="justify-content:center"><button class="btn yellow lg" id="plStart" onclick="startPlacement(this)">Bắt đầu</button><button class="btn ghost lg" onclick="go(\'dashboard\')">Để sau</button></div></div>';
}
function startPlacement(b) {
  busy(b, true);
  call('getPlacement').then(function (d) {
    S.pl = { q: d.questions, a: {}, end: Date.now() + d.minutes * 60000 };
    app.innerHTML = '<div class="row"><h1 style="margin:0">Bài test đầu vào</h1><span class="spacer"></span><span class="timer" id="plTimer">10:00</span></div>' +
      d.questions.map(function (q, i) {
        return '<div class="ex"><div class="q">' + (i + 1) + '. ' + esc(q.question) + ' <span class="chip">' + q.level + '</span>' + aeBtn('Placement', q.id) + '</div>' +
          q.options.map(function (o, j) { return '<button class="opt" data-q="' + esc(q.id) + '" onclick="plPick(this,' + jsq(q.id) + ',' + j + ')">' + esc(o) + '</button>'; }).join('') + '</div>';
      }).join('') + '<button class="btn lg block" id="plSubmit" onclick="submitPlacement()">Nộp bài</button>';
    var t = addTimer(setInterval(function () {
      var left = Math.max(0, S.pl.end - Date.now());
      var el = $('plTimer'); if (!el) return clearInterval(t);
      el.textContent = Math.floor(left / 60000) + ':' + ('0' + Math.floor(left % 60000 / 1000)).slice(-2);
      if (left < 60000) el.classList.add('low');
      if (!left) { clearInterval(t); submitPlacement(); }
    }, 1000));
  }).catch(function (e) { busy(b, false); errToast(e); });
}
function plPick(btn, qid, j) {
  document.querySelectorAll('.opt[data-q="' + qid + '"]').forEach(function (x) { x.classList.remove('sel'); });
  btn.classList.add('sel'); S.pl.a[qid] = j;
}
function submitPlacement() {
  if (!S.pl || S.pl.done) return; S.pl.done = true;
  var b = $('plSubmit'); busy(b, true);
  clearTimers();
  call('submitPlacement', { answers: S.pl.a }).then(function (r) {
    S.stats = r.stats; setLevel(r.level);
    app.innerHTML = '<div class="card" style="max-width:640px;margin:auto;text-align:center"><div style="font-size:50px">🏅</div><h1>Cấp độ gợi ý: ' + esc(r.level) + '</h1>' +
      '<table class="list" style="margin:16px 0"><tr><th>Cấp</th><th>Đúng</th></tr>' + LEVELS.filter(function (lv) { return r.per[lv]; }).map(function (lv) { return '<tr><td>' + lv + '</td><td>' + r.per[lv].c + ' / ' + r.per[lv].n + '</td></tr>'; }).join('') + '</table>' +
      '<p class="muted">Bạn có thể đổi cấp độ bất cứ lúc nào ở trang Tổng quan.</p><button class="btn yellow lg" onclick="refreshMe().then(function(){go(\'dashboard\')})">Vào học</button></div>';
  }).catch(function (e) { S.pl.done = false; busy(b, false); errToast(e); });
}

/* Ẩn popover khi bấm ra ngoài */
document.addEventListener('click', function (e) { var p = $('popover'); if (p && !p.contains(e.target) && !(e.target.classList && e.target.classList.contains('w'))) hidePopover(); });
function hidePopover() { var p = $('popover'); if (p) p.classList.add('hidden'); }

window.addEventListener('load', boot);
