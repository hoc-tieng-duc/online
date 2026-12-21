/* =====================================================================
 * JsAdmin — Khu vực quản trị (chỉ hiện với tài khoản role = ADMIN;
 * mọi hàm backend tương ứng đều kiểm tra lại quyền ADMIN).
 * ===================================================================== */

function viewAdmin(p) {
  p = p || {};
  var tab = p.tab || 'dash';
  var t = function (k, label) { return '<button class="' + (tab === k ? 'on' : '') + '" onclick="go(\'admin\',{tab:\'' + k + '\'})">' + label + '</button>'; };
  app.innerHTML = '<h1>⚙️ Quản trị</h1><div class="tabs">' + t('dash', '📊 Tổng quan & Doanh thu') + t('users', '👥 Người dùng') + t('tx', '💳 Giao dịch') +
    t('cms', '✏️ Sửa nội dung') + t('fb', '📬 Góp ý') + t('settings', '🔧 Cài đặt') + '</div><div id="adBody"></div>';
  ({ dash: adDash, users: adUsers, tx: adTx, cms: adCms, fb: adFeedback, settings: adSettings }[tab] || adDash)();
}
function adBody(h) { setHtml('adBody', h); }
function adErr(e) { adBody('<div class="card">' + esc(e.message) + '</div>'); }

/* ---------------------------- Tổng quan ---------------------------- */
function adDash() {
  loading($('adBody'));
  call('adminDashboard').then(function (d) {
    if (!$('adBody')) return;
    var t = d.totals;
    var k = function (l, v) { return '<div class="card kpi"><span class="l">' + l + '</span><span class="v">' + v + '</span></div>'; };
    adBody('<div class="grid g4">' + k('Doanh thu hôm nay', fmtVnd(t.revenue_today)) + k('Doanh thu tháng này', fmtVnd(t.revenue_month)) + k('Tổng doanh thu', fmtVnd(t.revenue_total)) +
      k('Số đơn đã thanh toán', t.orders) + k('Tài khoản đăng ký', t.users) + k('Đang là VIP', t.vip) + k('Tỷ lệ chuyển đổi', t.conversion + '%') + k('Hoạt động hôm nay (DAU)', t.dau) + '</div>' +
      '<div class="grid g2" style="margin-top:16px"><div class="card"><h3>Doanh thu & đăng ký 30 ngày</h3><canvas id="chDaily" height="240"></canvas></div>' +
      '<div class="card"><h3>Doanh thu 12 tháng</h3><canvas id="chMonthly" height="240"></canvas></div>' +
      '<div class="card"><h3>Doanh thu theo gói VIP</h3><canvas id="chPlan" height="240"></canvas></div></div>');
    makeChart('chDaily', {
      data: {
        labels: d.daily.labels.map(function (s) { return s.substr(8, 2) + '/' + s.substr(5, 2); }),
        datasets: [{ type: 'bar', label: 'Doanh thu (đ)', data: d.daily.revenue, backgroundColor: '#1e3a5f', yAxisID: 'y' },
        { type: 'line', label: 'Đăng ký mới', data: d.daily.users, borderColor: '#f59e0b', backgroundColor: '#f59e0b', yAxisID: 'y1', tension: .3 }]
      },
      options: { scales: { y: { beginAtZero: true, position: 'left' }, y1: { beginAtZero: true, position: 'right', grid: { drawOnChartArea: false }, ticks: { precision: 0 } } } }
    });
    makeChart('chMonthly', { type: 'bar', data: { labels: d.monthly.labels, datasets: [{ label: 'Doanh thu (đ)', data: d.monthly.revenue, backgroundColor: '#2c5282', borderRadius: 6 }] }, options: { plugins: { legend: { display: false } } } });
    makeChart('chPlan', { type: 'doughnut', data: { labels: d.by_plan.map(function (x) { return x.label; }), datasets: [{ data: d.by_plan.map(function (x) { return x.amount; }), backgroundColor: ['#1e3a5f', '#f59e0b', '#16a34a', '#dc2626', '#64748b'] }] } });
  }).catch(adErr);
}

/* ---------------------------- Người dùng (CRM) ---------------------------- */
var AD = { filter: 'ALL', q: '' };
function adUsers() {
  adBody('<div class="row"><div class="pills" id="adFilter">' + [['ALL', 'Tất cả'], ['FREE', 'Free'], ['VIP', 'VIP'], ['EXPIRING', 'Sắp hết hạn (7 ngày)'], ['LOCKED', 'Đã khóa']].map(function (f) {
    return '<button class="' + (AD.filter === f[0] ? 'on' : '') + '" onclick="AD.filter=\'' + f[0] + '\';adUsers()">' + f[1] + '</button>';
  }).join('') + '</div><span class="spacer"></span><input type="text" id="adQ" style="max-width:280px" placeholder="Tìm email / tên…" value="' + esc(AD.q) + '" onkeydown="if(event.key===\'Enter\'){AD.q=this.value;adLoadUsers()}">' +
    '<button class="btn sm" onclick="AD.q=$(\'adQ\').value;adLoadUsers()">Tìm</button></div><div id="adUserList" style="margin-top:14px"></div>');
  adLoadUsers();
}
function adLoadUsers() {
  loading($('adUserList'));
  call('adminUsers', { filter: AD.filter, q: AD.q }).then(function (d) {
    if (!$('adUserList')) return;
    $('adUserList').innerHTML = '<p class="small muted">' + d.total + ' người dùng</p><div class="table-scroll"><table class="list"><tr><th>Họ tên / Email</th><th>Gói</th><th>Hạn VIP</th><th>Cấp</th><th>Từ đã học</th><th>Streak</th><th>Hoạt động cuối</th><th></th></tr>' +
      d.users.map(function (u) {
        return '<tr><td><b>' + esc(u.full_name) + '</b>' + (u.role === 'ADMIN' ? ' <span class="chip">ADMIN</span>' : '') + (u.status === 'LOCKED' ? ' <span class="chip bad">Khóa</span>' : '') + '<div class="small muted">' + esc(u.email) + '</div></td>' +
          '<td>' + (u.plan === 'VIP' ? '<span class="chip vip">VIP</span>' : '<span class="chip">Free</span>') + '</td><td class="small">' + fmtDate(u.vip_expires_at) + '</td><td>' + esc(u.level || '') + '</td>' +
          '<td>' + u.vocab_learned + '</td><td>' + u.streak + '</td><td class="small">' + fmtDate(u.last_active, true) + '</td>' +
          '<td><button class="btn sm" onclick="adUserDetail(' + jsq(u.user_id) + ')">Xem chi tiết</button></td></tr>';
      }).join('') + '</table></div>';
  }).catch(function (e) { setHtml('adUserList', esc(e.message)); });
}
function adUserDetail(id) {
  modal('<div class="center-load"><div class="spinner"></div></div>', true);
  call('adminUserDetail', { user_id: id }).then(function (d) {
    var u = d.user, st = d.stats || {}, sk = st.skills || {};
    var skill = function (k, l) { var s = sk[k] || {}; return '<tr><td>' + l + '</td><td>' + (s.n || 0) + ' bài</td><td>' + (s.avg || 0) + '%</td></tr>'; };
    modal('<h2>' + esc(u.full_name) + '</h2><p class="muted">' + esc(u.email) + ' · Đăng ký ' + fmtDate(u.created_at) + ' · Đăng nhập cuối ' + fmtDate(d.last_login_at, true) + '</p>' +
      '<div class="row"><span class="chip ' + (u.plan === 'VIP' ? 'vip' : '') + '">' + u.plan + '</span>' + (u.vip_expires_at ? '<span class="chip">Hạn: ' + fmtDate(u.vip_expires_at, true) + '</span>' : '') +
      '<span class="chip ' + (d.status === 'LOCKED' ? 'bad' : 'ok') + '">' + esc(d.status) + '</span><span class="chip">Cấp ' + esc(u.level || st.level || '?') + '</span><span class="chip">🔥 ' + (st.streak || 0) + ' ngày</span><span class="chip">' + (st.xp_total || 0) + ' XP</span></div>' +
      '<div class="grid g2" style="margin-top:14px"><div><h3>Tiến độ</h3><table class="list"><tr><td>Từ vựng</td><td colspan="2">' + d.vocab.total + ' thẻ · ' + d.vocab.due + ' đến hạn · ' + d.vocab.mastered + ' đã thuộc</td></tr>' +
      '<tr><td>Ngữ pháp</td><td colspan="2">' + Object.keys(st.grammar_done || {}).length + ' chủ điểm</td></tr>' + skill('lesen', 'Đọc') + skill('hoeren', 'Nghe') + skill('schreiben', 'Viết (AI)') + skill('sprechen', 'Nói (AI)') +
      '<tr><td>Đề thi</td><td colspan="2">' + (st.exams || []).length + ' lần · gần nhất ' + ((st.exams || []).slice(-1)[0] ? st.exams.slice(-1)[0].pct + '%' : '—') + '</td></tr></table></div>' +
      '<div><h3>Thao tác</h3><div class="row"><button class="btn sm yellow" onclick="adVip(' + jsq(u.user_id) + ',30)">+30 ngày VIP</button><button class="btn sm yellow" onclick="adVip(' + jsq(u.user_id) + ',180)">+180 ngày</button><button class="btn sm yellow" onclick="adVip(' + jsq(u.user_id) + ',365)">+365 ngày</button></div>' +
      '<div class="row" style="margin-top:8px"><input type="number" id="adDays" placeholder="Số ngày" style="max-width:110px"><input type="number" id="adAmt" placeholder="Số tiền đã thu (đ)" style="max-width:170px"><button class="btn sm" onclick="adVip(' + jsq(u.user_id) + ',Number($(\'adDays\').value))">Cộng</button></div>' +
      '<div class="row" style="margin-top:8px"><button class="btn sm ghost" onclick="if(confirm(\'Hủy VIP của người này?\'))adVip(' + jsq(u.user_id) + ',0)">Hủy VIP</button>' +
      (d.status === 'LOCKED' ? '<button class="btn sm green" onclick="adStatus(' + jsq(u.user_id) + ',\'ACTIVE\')">Mở khóa</button>' : '<button class="btn sm red" onclick="if(confirm(\'Khóa tài khoản này?\'))adStatus(' + jsq(u.user_id) + ',\'LOCKED\')">Khóa tài khoản</button>') + '</div>' +
      '<h3 style="margin-top:16px">Giao dịch</h3>' + (d.transactions.length ? '<table class="list">' + d.transactions.map(function (t) { return '<tr><td class="small">' + esc(t.order_code) + '</td><td>' + fmtVnd(t.amount_vnd) + '</td><td><span class="chip ' + (t.status === 'PAID' ? 'ok' : '') + '">' + esc(t.status) + '</span></td><td class="small">' + fmtDate(t.paid_at || t.created_at) + '</td></tr>'; }).join('') + '</table>' : '<p class="muted small">Chưa có.</p>') + '</div></div>' +
      '<h3 style="margin-top:16px">Bài nộp AI gần nhất</h3>' + (d.ai_logs.length ? d.ai_logs.map(function (l) {
        return '<details class="card" style="padding:10px 14px;margin:6px 0"><summary>' + esc(l.skill) + ' · ' + esc(l.prompt_id || 'Tự do') + ' · <b>' + esc(l.ai_score) + ' điểm</b> · ' + fmtDate(l.created_at, true) + '</summary><p style="white-space:pre-wrap" class="small">' + esc(l.submission) + '</p></details>';
      }).join('') : '<p class="muted small">Chưa có.</p>'), true);
  }).catch(function (e) { closeModal(); errToast(e); });
}
function adVip(id, days) {
  if (days !== 0 && !(days > 0)) return toast('Nhập số ngày hợp lệ', 'err');
  call('adminSetVip', { user_id: id, days: days, amount: $('adAmt') ? Number($('adAmt').value || 0) : 0 }).then(function () { toast('Đã cập nhật VIP', 'ok'); adUserDetail(id); adLoadUsers(); }).catch(errToast);
}
function adStatus(id, status) { call('adminSetStatus', { user_id: id, status: status }).then(function () { toast('Đã cập nhật', 'ok'); adUserDetail(id); adLoadUsers(); }).catch(errToast); }

/* ---------------------------- Giao dịch ---------------------------- */
function adTx(status) {
  loading($('adBody'));
  call('adminTransactions', { status: status || '' }).then(function (rows) {
    adBody('<div class="row"><div class="pills">' + [['', 'Tất cả'], ['PAID', 'Đã thanh toán'], ['PENDING', 'Chờ thanh toán'], ['UNMATCHED', 'Không khớp mã'], ['EXPIRED', 'Hết hạn']].map(function (f) {
      return '<button class="' + ((status || '') === f[0] ? 'on' : '') + '" onclick="adTx(\'' + f[0] + '\')">' + f[1] + '</button>';
    }).join('') + '</div></div><p class="small muted">Đơn “Không khớp mã” là tiền vào tài khoản nhưng nội dung không chứa mã đơn hợp lệ — đối chiếu và cộng VIP tay ở tab Người dùng.</p>' +
      '<div class="table-scroll"><table class="list"><tr><th>Mã đơn</th><th>Email</th><th>Gói</th><th>Số tiền</th><th>Trạng thái</th><th>Tạo lúc</th><th>Thanh toán</th><th>Ghi chú</th><th></th></tr>' +
      rows.map(function (t) {
        return '<tr><td><b>' + esc(t.order_code) + '</b><div class="small muted">' + esc(t.sepay_tx_id) + '</div></td><td class="small">' + esc(t.email) + '</td><td>' + esc(t.plan) + '</td><td>' + fmtVnd(t.amount_vnd) + '</td>' +
          '<td><span class="chip ' + (t.status === 'PAID' ? 'ok' : t.status === 'UNMATCHED' ? 'bad' : 'warn') + '">' + esc(t.status) + '</span></td><td class="small">' + fmtDate(t.created_at, true) + '</td><td class="small">' + fmtDate(t.paid_at, true) + '</td>' +
          '<td class="small">' + esc(t.note) + '</td><td>' + (t.status === 'PENDING' || t.status === 'EXPIRED' ? '<button class="btn sm" onclick="adMarkPaid(' + jsq(t.order_code) + ')">Xác nhận đã nhận tiền</button>' : '') + '</td></tr>';
      }).join('') + '</table></div>');
  }).catch(adErr);
}
function adMarkPaid(code) {
  if (!confirm('Chỉ xác nhận khi bạn đã kiểm tra tài khoản ngân hàng và thấy tiền của đơn ' + code + '. Tiếp tục?')) return;
  call('adminMarkPaid', { order_code: code }).then(function () { toast('Đã kích hoạt VIP cho đơn ' + code, 'ok'); adTx('PENDING'); }).catch(errToast);
}

/* ---------------------------- Live CMS ---------------------------- */
var CMS = { tab: 'Vocab', level: 'A1', q: '', data: null };
var CMS_TABS = { Vocab: 'Từ vựng', Verbs: 'Động từ', Grammar: 'Ngữ pháp', Reading_Listening: 'Đọc & Nghe', Writing_Speaking: 'Viết & Nói', Exams: 'Đề thi', Placement: 'Test đầu vào' };
function adCms() {
  adBody('<div class="row"><select id="cmsTab" style="max-width:200px" onchange="CMS.tab=this.value;cmsLoad()">' + Object.keys(CMS_TABS).map(function (k) { return '<option value="' + k + '"' + (CMS.tab === k ? ' selected' : '') + '>' + CMS_TABS[k] + '</option>'; }).join('') + '</select>' +
    '<select id="cmsLevel" style="max-width:120px" onchange="CMS.level=this.value;cmsLoad()"><option value="">Mọi cấp</option>' + LEVELS.map(function (l) { return '<option' + (CMS.level === l ? ' selected' : '') + '>' + l + '</option>'; }).join('') + '</select>' +
    '<input type="text" id="cmsQ" style="max-width:240px" placeholder="Tìm…" value="' + esc(CMS.q) + '" onkeydown="if(event.key===\'Enter\'){CMS.q=this.value;cmsLoad()}"><span class="spacer"></span>' +
    '<button class="btn light" onclick="cmsImportOpen()">📥 Nhập file nội dung</button><button class="btn yellow" onclick="cmsEdit(null)">+ Thêm mới</button></div><p class="small muted">Bấm Lưu sẽ ghi đè vào Google Sheets và làm mới cache ngay lập tức. Cột JSON được kiểm tra hợp lệ trước khi lưu.</p><div id="cmsList"></div>');
  cmsLoad();
}
function cmsTitle(r) { return r.word || r.infinitive || r.title || r.question || r.id; }
function cmsLoad() {
  loading($('cmsList'));
  call('cmsList', { tab: CMS.tab, level: CMS.level, q: CMS.q }).then(function (d) {
    CMS.data = d;
    if (!$('cmsList')) return;
    $('cmsList').innerHTML = '<p class="small muted">' + d.total + ' dòng' + (d.total > d.rows.length ? ' (hiển thị ' + d.rows.length + ', hãy lọc để thu hẹp)' : '') + '</p><div class="table-scroll"><table class="list"><tr><th>ID</th><th>Cấp</th><th>Nội dung</th><th></th></tr>' +
      d.rows.map(function (r, i) {
        return '<tr><td class="small">' + esc(r.id) + '</td><td>' + esc(r.level) + '</td><td><b>' + (r.article ? '<span class="' + artClass(r.article) + '">' + esc(r.article) + '</span> ' : '') + esc(cmsTitle(r)) + '</b>' +
          '<div class="small muted">' + esc(r.meaning_vi || r.summary_vi || r.topic || r.skill || r.exam_style || '') + '</div></td><td><button class="btn sm" onclick="cmsEdit(' + i + ')">Sửa</button></td></tr>';
      }).join('') + '</table></div>';
  }).catch(function (e) { setHtml('cmsList', esc(e.message)); });
}
function cmsEdit(i) {
  var d = CMS.data; var r = i === null ? { level: CMS.level || 'A1' } : d.rows[i];
  var long = ['theory_html', 'exercises_json', 'questions_json', 'rubric_json', 'role_play_json', 'sections_json', 'options_json', 'content_or_audio_url', 'transcript', 'translation_vi', 'prompt_de', 'prompt_vi', 'sample_answer', 'praesens', 'praeteritum'];
  var hints = {
    id: 'Để trống khi thêm mới để tự sinh mã', article: 'der / die / das (để trống nếu không phải danh từ)', praesens: '6 dạng cách nhau dấu |  (ich|du|er|wir|ihr|sie)',
    praeteritum: '6 dạng cách nhau dấu |', imperativ: 'du|ihr|Sie', konjunktiv2: 'Để trống → dùng würde + Infinitiv', skill: 'LESEN / HOEREN hoặc SCHREIBEN / SPRECHEN',
    content_or_audio_url: 'LESEN: dán bài đọc. HOEREN: link file mp3 (để trống → giọng đọc máy đọc transcript)', is_free: 'TRUE / FALSE', image_url: 'Link ảnh (Drive/R2…)', audio_url: 'Link mp3 (để trống → giọng đọc máy)'
  };
  modal('<h2>' + (i === null ? 'Thêm mới' : 'Sửa') + ' · ' + esc(CMS_TABS[CMS.tab]) + '</h2><form id="cmsForm" onsubmit="cmsSave(event)">' +
    d.headers.map(function (h) {
      var v = r[h] === undefined || r[h] === null ? '' : r[h];
      if (typeof v === 'object') v = JSON.stringify(v, null, 2);
      var isJson = d.json_columns.indexOf(h) >= 0;
      if (isJson && v) { try { v = JSON.stringify(JSON.parse(v), null, 2); } catch (e) { } }
      var field = long.indexOf(h) >= 0 || isJson
        ? '<textarea name="' + h + '" style="min-height:' + (isJson || h === 'theory_html' ? 200 : 90) + 'px;font-family:' + (isJson || h === 'theory_html' ? 'monospace' : 'inherit') + ';font-size:13px">' + esc(v) + '</textarea>' +
        (isJson ? '<button type="button" class="btn sm light" onclick="cmsFormatJson(\'' + h + '\')">Định dạng / kiểm tra JSON</button>' : '')
        : (h === 'level' ? '<select name="level">' + LEVELS.map(function (l) { return '<option' + (String(v).toUpperCase() === l ? ' selected' : '') + '>' + l + '</option>'; }).join('') + '</select>' : '<input type="text" name="' + h + '" value="' + esc(v) + '"' + (h === 'id' && i !== null ? ' readonly style="background:#f1f5f9"' : '') + '>');
      return '<label>' + h + (hints[h] ? ' <span class="muted" style="font-weight:400">— ' + esc(hints[h]) + '</span>' : '') + '</label>' + field;
    }).join('') +
    (CMS.tab === 'Grammar' ? '<details style="margin-top:10px"><summary class="small">Xem trước lý thuyết</summary><div class="theory" id="cmsPreview"></div></details>' : '') +
    '<div class="row" style="margin-top:16px"><button class="btn" id="cmsSaveBtn">💾 Lưu</button>' + (i !== null ? '<button type="button" class="btn red" onclick="cmsDelete(' + jsq(r.id) + ')">Xóa</button>' : '') + '<button type="button" class="btn ghost" onclick="closeModal()">Hủy</button></div></form>', true);
  if (CMS.tab === 'Grammar') {
    var ta = document.querySelector('#cmsForm [name=theory_html]');
    var upd = function () { $('cmsPreview').innerHTML = ta.value; };
    ta.addEventListener('input', upd); upd();
  }
}
function cmsFormatJson(h) {
  var ta = document.querySelector('#cmsForm [name=' + h + ']');
  try { ta.value = JSON.stringify(JSON.parse(ta.value), null, 2); toast('JSON hợp lệ ✓', 'ok'); } catch (e) { toast('JSON lỗi: ' + e.message, 'err'); }
}
function cmsSave(ev) {
  ev.preventDefault();
  var row = {};
  CMS.data.headers.forEach(function (h) { var el = document.querySelector('#cmsForm [name=' + h + ']'); if (el) row[h] = el.value; });
  CMS.data.json_columns.forEach(function (c) { if (row[c]) { try { row[c] = JSON.stringify(JSON.parse(row[c])); } catch (e) { } } });
  var b = $('cmsSaveBtn'); busy(b, true);
  call('cmsSave', { tab: CMS.tab, row: row }).then(function () { closeModal(); toast('Đã lưu & làm mới cache', 'ok'); S.cache = {}; VERBS = null; cmsLoad(); })
    .catch(function (e) { busy(b, false); errToast(e); });
}
function cmsDelete(id) {
  if (!confirm('Xóa vĩnh viễn dòng ' + id + '?')) return;
  call('cmsDelete', { tab: CMS.tab, id: id }).then(function () { closeModal(); toast('Đã xóa', 'ok'); S.cache = {}; VERBS = null; cmsLoad(); }).catch(errToast);
}

/* ---------------------------- Góp ý ---------------------------- */
var FB_ST = { NEW: 'Mới', IN_PROGRESS: 'Đang xử lý', FIXED: 'Đã sửa' };
function adFeedback(status) {
  loading($('adBody'));
  call('feedbackList', { status: status || '' }).then(function (rows) {
    S.fbRows = rows;
    adBody('<div class="pills">' + [['', 'Tất cả'], ['NEW', 'Mới'], ['IN_PROGRESS', 'Đang xử lý'], ['FIXED', 'Đã sửa']].map(function (f) {
      return '<button class="' + ((status || '') === f[0] ? 'on' : '') + '" onclick="adFeedback(\'' + f[0] + '\')">' + f[1] + '</button>';
    }).join('') + '</div><div style="margin-top:14px">' + (rows.length ? rows.map(function (f, i) {
      return '<div class="card" style="margin-bottom:10px"><div class="row"><span class="chip ' + (f.type === 'BUG' ? 'bad' : '') + '">' + (f.type === 'BUG' ? '🐞 Lỗi' : '💡 Góp ý') + '</span><b>' + esc(f.user_email) + '</b>' +
        '<span class="small muted">' + fmtDate(f.created_at, true) + ' · trang: ' + esc(f.page_context) + (f.content_id ? ' · mã bài: ' + esc(f.content_id) : '') + '</span><span class="spacer"></span>' +
        '<select style="width:auto" onchange="adFbUpdate(' + i + ',this.value)">' + Object.keys(FB_ST).map(function (k) { return '<option value="' + k + '"' + (f.status === k ? ' selected' : '') + '>' + FB_ST[k] + '</option>'; }).join('') + '</select></div>' +
        '<p style="white-space:pre-wrap">' + esc(f.message) + '</p><div class="row"><input type="text" id="fbNote' + i + '" placeholder="Ghi chú nội bộ" value="' + esc(f.admin_note) + '" style="flex:1"><button class="btn sm light" onclick="adFbUpdate(' + i + ')">Lưu ghi chú</button>' +
        (f.user_email && f.user_email.indexOf('@') > 0 ? '<a class="btn sm ghost" target="_blank" href="mailto:' + esc(f.user_email) + '?subject=' + encodeURIComponent('Phản hồi góp ý của bạn') + '">✉️ Trả lời</a>' : '') + '</div></div>';
    }).join('') : '<div class="card empty">Không có góp ý nào.</div>') + '</div>');
  }).catch(adErr);
}
function adFbUpdate(i, status) {
  var f = S.fbRows[i];
  call('feedbackUpdate', { fb_id: f.fb_id, status: status || f.status, admin_note: $('fbNote' + i).value })
    .then(function () { if (status) f.status = status; toast('Đã cập nhật', 'ok'); }).catch(errToast);
}

/* ---------------------------- Cài đặt ---------------------------- */
function adSettings() {
  loading($('adBody'));
  Promise.all([call('configGet'), call('adminWebhookInfo')]).then(function (res) {
    var rows = res[0], wh = res[1];
    S.cfgOrig = {}; rows.forEach(function (r) { S.cfgOrig[r.key] = r.value; });
    adBody('<div class="grid g2"><div class="card"><h3>🔗 Webhook SePay</h3><p class="small muted">Dán URL này vào SePay → Tích hợp Webhooks → URL nhận webhook. Kiểu chứng thực chọn “Không cần chứng thực” vì token bí mật đã nằm trong URL (Apps Script không đọc được header).</p>' +
      (wh.url ? '<p><code class="k" id="whUrl">' + esc(wh.url) + '</code></p><button class="btn sm" onclick="copyText($(\'whUrl\').textContent)">📋 Sao chép</button> ' : '<p class="muted">Chưa có token.</p>') +
      '<button class="btn sm ghost" onclick="if(confirm(\'Tạo token mới sẽ làm URL cũ hết hiệu lực. Bạn phải cập nhật lại trên SePay. Tiếp tục?\'))adNewToken()">🔄 Tạo token mới</button>' +
      '<p class="small muted" style="margin-top:10px">URL Web App: ' + esc(wh.app_url || '(chưa triển khai)') + '</p></div>' +
      '<div class="card"><h3>🧪 Kiểm tra</h3><div class="row"><button class="btn sm" onclick="adTestEmail(this)">Gửi email thử</button><button class="btn sm" onclick="adTestAi(this)">Gọi thử AI</button></div><div id="testOut" class="small" style="margin-top:10px"></div>' +
      '<h3 style="margin-top:18px">🔑 Đổi mật khẩu Admin</h3><label>Mật khẩu hiện tại</label><input type="password" id="admOld"><label>Mật khẩu mới</label><input type="password" id="admNew">' +
      '<button class="btn sm" style="margin-top:10px" onclick="adChangePw(this)">Đổi mật khẩu</button><p class="small muted">Mật khẩu được băm SHA-256 với salt mới mỗi lần đổi.</p></div></div>' +
      '<div class="card" style="margin-top:16px"><h3>⚙️ Cấu hình hệ thống</h3><p class="small muted">Ô có 🔒 là thông tin bí mật: được lưu trong Script Properties, không hiện ra. Để trống = giữ nguyên giá trị cũ.</p><form onsubmit="adSaveConfig(event)">' +
      rows.map(function (r) {
        var isLong = r.key === 'vip_prices_json';
        return '<label>' + (r.is_secret ? '🔒 ' : '') + esc(r.key) + ' <span class="muted" style="font-weight:400">— ' + esc(r.note || '') + '</span></label>' +
          (isLong ? '<textarea name="' + esc(r.key) + '" style="font-family:monospace;font-size:13px;min-height:110px">' + esc(prettyJson(r.value)) + '</textarea>'
            : '<input type="' + (r.is_secret ? 'password' : 'text') + '" name="' + esc(r.key) + '" value="' + esc(r.value) + '" placeholder="' + (r.is_secret ? (r.has_value ? '(đã lưu — để trống để giữ nguyên)' : '(chưa có)') : '') + '" autocomplete="off">');
      }).join('') + '<button class="btn" style="margin-top:16px" id="cfgSave">💾 Lưu cấu hình</button></form></div>');
  }).catch(adErr);
}
function prettyJson(s) { try { return JSON.stringify(JSON.parse(s), null, 2); } catch (e) { return s; } }
function adSaveConfig(ev) {
  ev.preventDefault();
  var items = Array.prototype.map.call(ev.target.querySelectorAll('[name]'), function (el) {
    var v = el.value;
    if (el.name === 'vip_prices_json') { try { v = JSON.stringify(JSON.parse(v)); } catch (e) { } }
    return { key: el.name, value: v };
  }).filter(function (it) {
    var o = S.cfgOrig[it.key];
    if (it.key === 'vip_prices_json') { try { return JSON.stringify(JSON.parse(o)) !== it.value; } catch (e) { return true; } }
    return String(o == null ? '' : o) !== it.value; // chỉ gửi ô đã thay đổi
  });
  if (!items.length) return toast('Không có thay đổi nào');
  var b = $('cfgSave'); busy(b, true);
  call('configSet', { items: items }).then(function () {
    busy(b, false); toast('Đã lưu cấu hình', 'ok');
    return call('publicInfo').then(function (i) { S.info = i; renderNav(); });
  }).catch(function (e) { busy(b, false); errToast(e); });
}
function adNewToken() { call('adminNewWebhookToken').then(function () { toast('Đã tạo token mới — nhớ cập nhật URL trên SePay', 'ok'); adSettings(); }).catch(errToast); }
function adTestEmail(b) { busy(b, true); call('adminTestEmail').then(function (r) { busy(b, false); $('testOut').innerHTML = '✅ Đã gửi tới ' + esc(r.to) + '. Quota email còn lại hôm nay: ' + r.quota_left; }).catch(function (e) { busy(b, false); $('testOut').innerHTML = '❌ ' + esc(e.message); }); }
function adTestAi(b) { busy(b, true, 'Đang gọi…'); call('adminTestAi').then(function (r) { busy(b, false); $('testOut').innerHTML = '✅ ' + esc(r.provider) + ' / ' + esc(r.model) + ' trả lời sau ' + Math.round(r.ms / 100) / 10 + ' giây: „' + esc(r.reply) + '“'; }).catch(function (e) { busy(b, false); $('testOut').innerHTML = '❌ ' + esc(e.message); }); }
function adChangePw(b) {
  busy(b, true);
  call('changePassword', { old_password: $('admOld').value, new_password: $('admNew').value })
    .then(function () { busy(b, false); $('admOld').value = ''; $('admNew').value = ''; toast('Đã đổi mật khẩu Admin', 'ok'); })
    .catch(function (e) { busy(b, false); errToast(e); });
}
/* ---------- Nhập hàng loạt file JSON (content/<cấp>/*.json) ---------- */
function cmsImportOpen() {
  modal('<h2>📥 Nhập file nội dung</h2><p class="small muted">Chọn một hoặc nhiều file <b>.json</b> trong thư mục <b>content</b> (VD: content/A1/vocab.json, grammar.json…). ' +
    'Dòng có ID đã tồn tại sẽ được ghi đè, ID mới được thêm vào. Không dòng nào bị xóa. File lớn được gửi theo từng phần.</p>' +
    '<input type="file" id="impFiles" accept=".json,application/json" multiple>' +
    '<div class="row" style="margin-top:12px"><button class="btn" id="impBtn" onclick="cmsImportRun()">Bắt đầu nhập</button><button class="btn ghost" onclick="closeModal()">Đóng</button></div>' +
    '<div class="progress" style="margin-top:12px"><div id="impBar" style="width:0%"></div></div><pre id="impLog" class="small" style="white-space:pre-wrap;max-height:260px;overflow:auto"></pre>', true);
}
function readFileText(f) {
  return new Promise(function (ok, bad) { var r = new FileReader(); r.onload = function () { ok(r.result); }; r.onerror = function () { bad(new Error('Không đọc được ' + f.name)); }; r.readAsText(f, 'utf-8'); });
}
function cmsImportRun() {
  var files = Array.prototype.slice.call(($('impFiles') || {}).files || []);
  if (!files.length) { toast('Hãy chọn file .json', 'err'); return; }
  var b = $('impBtn'); busy(b, true, 'Đang nhập…');
  var log = function (t) { var el = $('impLog'); if (el) el.textContent += t + '\n'; };
  var jobs = [], CH = 600;
  Promise.all(files.map(readFileText)).then(function (texts) {
    texts.forEach(function (t, i) {
      var d; try { d = JSON.parse(t); } catch (e) { log('✗ ' + files[i].name + ': không phải JSON hợp lệ'); return; }
      if (!d || !d.tab || !Array.isArray(d.rows)) { log('✗ ' + files[i].name + ': thiếu "tab" hoặc "rows"'); return; }
      for (var k = 0; k < d.rows.length; k += CH) jobs.push({ name: files[i].name, tab: d.tab, rows: d.rows.slice(k, k + CH) });
    });
    var done = 0, sum = { added: 0, updated: 0, skipped: 0 };
    var next = function () {
      if (!jobs.length) {
        busy(b, false); S.cache = {}; VERBS = null;
        log('✅ Xong: thêm ' + sum.added + ', cập nhật ' + sum.updated + (sum.skipped ? ', bỏ qua ' + sum.skipped : '') + ' dòng.');
        toast('Đã nhập xong nội dung', 'ok'); cmsLoad(); return;
      }
      var j = jobs.shift();
      call('cmsImport', { tab: j.tab, rows: j.rows, last: jobs.length === 0 }).then(function (r) {
        done++; sum.added += r.added; sum.updated += r.updated; sum.skipped += r.skipped;
        var bar = $('impBar'); if (bar) bar.style.width = Math.round(done * 100 / (done + jobs.length)) + '%';
        log('✓ ' + j.name + ' → ' + j.tab + ': +' + r.added + ' / ~' + r.updated + (r.skipped ? ' / bỏ qua ' + r.skipped + ' (' + r.errors.slice(0, 3).join('; ') + ')' : ''));
        next();
      }).catch(function (e) {
        j.tries = (j.tries || 0) + 1;
        if (j.tries < 3) { log('✗ ' + j.name + ': ' + e.message + ' → thử lại sau 3 giây'); jobs.unshift(j); setTimeout(next, 3000); }
        else { done++; log('✗ ' + j.name + ': bỏ qua phần này (' + e.message + ')'); next(); }
      });
    };
    next();
  }).catch(function (e) { busy(b, false); errToast(e); });
}
