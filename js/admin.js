/* =====================================================================
 * JsAdmin — Khu vực quản trị (chỉ hiện với tài khoản role = ADMIN;
 * mọi hàm backend tương ứng đều kiểm tra lại quyền ADMIN).
 * ===================================================================== */

function viewAdmin(p) {
  p = p || {};
  var tab = p.tab || 'dash';
  var t = function (k, label) { return '<button class="' + (tab === k ? 'on' : '') + '" onclick="go(\'admin\',{tab:\'' + k + '\'})">' + label + '</button>'; };
  app.innerHTML = '<div class="row"><h1 style="margin:0;flex:1">⚙️ Quản trị</h1><button class="btn sm ' + (isAdminEdit() ? 'yellow' : 'ghost') + '" onclick="toggleAdminEdit()" title="Nút ✏️ cạnh từ vựng, câu hỏi, bài học trên các trang học">✏️ Nút sửa trên trang học: ' + (isAdminEdit() ? 'BẬT' : 'TẮT') + '</button></div>' +
    '<div class="tabs" style="margin-top:12px">' + t('dash', '📊 Tổng quan & Doanh thu') + t('ledger', '📒 Sổ doanh thu') + t('pricing', '💰 Bảng giá & Thử') + t('users', '👥 Người dùng') + t('tx', '💳 Giao dịch') +
    t('cms', '✏️ Sửa nội dung') + t('db', '🗄️ Dữ liệu') + t('fb', '📬 Góp ý') + t('settings', '🔧 Cài đặt') + '</div><div id="adBody"></div>';
  ({ dash: adDash, ledger: adLedger, pricing: adPricing, users: adUsers, tx: adTx, cms: adCms, db: adDb, fb: adFeedback, settings: adSettings }[tab] || adDash)();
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
      k('Số giao dịch thật', t.orders) + k('Tài khoản đăng ký', t.users) + k('Đang là VIP', t.vip) + k('Tỷ lệ chuyển đổi', t.conversion + '%') + k('Hoạt động hôm nay (DAU)', t.dau) + '</div>' +
      '<p class="small muted">Doanh thu lấy từ Sổ doanh thu: chỉ giao dịch thật, đã trừ hoàn tiền, không tính giao dịch thử. <a href="#" onclick="go(\'admin\',{tab:\'ledger\'});return false">Xem sổ & xuất báo cáo →</a></p>' +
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
  adBody('<div class="row"><div class="pills" id="adFilter">' + [['ALL', 'Tất cả'], ['FREE', 'Free'], ['VIP', 'VIP'], ['EXPIRING', 'Sắp hết hạn (7 ngày)'], ['TRIAL', '🎁 Đang học thử'], ['LOCKED', 'Đã khóa']].map(function (f) {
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
          '<td>' + (u.plan === 'VIP' ? '<span class="chip vip">VIP</span>' : u.trial ? '<span class="chip trial" title="Học thử đến ' + esc(fmtDate(u.trial_expires_at, true)) + '">🎁 Thử</span>' : '<span class="chip">Free</span>') + '</td><td class="small">' + (u.plan === 'VIP' ? fmtDate(u.vip_expires_at) : u.trial ? 'thử đến ' + fmtDate(u.trial_expires_at) : fmtDate(u.vip_expires_at)) + '</td><td>' + esc(u.level || '') + '</td>' +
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
      '<div class="row small" style="margin-top:6px"><input type="text" id="adPayNote" placeholder="Ghi chú thu tiền (VD: CK sai nội dung, mã GD…)" style="flex:1"><label style="margin:0"><input type="checkbox" id="adPayTest"> Là giao dịch thử</label></div>' +
      '<p class="small muted">Có nhập số tiền đã thu → ghi vào Sổ doanh thu. Để trống = tặng VIP, không ghi doanh thu.</p>' +
      '<div class="row" style="margin-top:8px"><button class="btn sm ghost" onclick="uiConfirm(\'Hủy VIP của người này?\',{danger:true,ok:\'Hủy VIP\'}).then(function(k){if(k)adVip(' + jsq(u.user_id) + ',0)})">Hủy VIP</button>' +
      (d.status === 'LOCKED' ? '<button class="btn sm green" onclick="adStatus(' + jsq(u.user_id) + ',\'ACTIVE\')">Mở khóa</button>' : '<button class="btn sm red" onclick="uiConfirm(\'Khóa tài khoản này? Người dùng sẽ không đăng nhập được.\',{danger:true,ok:\'Khóa tài khoản\'}).then(function(k){if(k)adStatus(' + jsq(u.user_id) + ',\'LOCKED\')})">Khóa tài khoản</button>') + '</div>' +
      '<h3 style="margin-top:16px">Giao dịch</h3>' + (d.transactions.length ? '<table class="list">' + d.transactions.map(function (t) { return '<tr><td class="small">' + esc(t.order_code) + '</td><td>' + fmtVnd(t.amount_vnd) + '</td><td><span class="chip ' + (t.status === 'PAID' ? 'ok' : '') + '">' + esc(t.status) + '</span></td><td class="small">' + fmtDate(t.paid_at || t.created_at) + '</td></tr>'; }).join('') + '</table>' : '<p class="muted small">Chưa có.</p>') + '</div></div>' +
      '<h3 style="margin-top:16px">Bài nộp AI gần nhất</h3>' + (d.ai_logs.length ? d.ai_logs.map(function (l) {
        return '<details class="card" style="padding:10px 14px;margin:6px 0"><summary>' + esc(l.skill) + ' · ' + esc(l.prompt_id || 'Tự do') + ' · <b>' + esc(l.ai_score) + ' điểm</b> · ' + fmtDate(l.created_at, true) + '</summary><p style="white-space:pre-wrap" class="small">' + esc(l.submission) + '</p></details>';
      }).join('') : '<p class="muted small">Chưa có.</p>'), true);
  }).catch(function (e) { closeModal(); errToast(e); });
}
function adVip(id, days) {
  if (days !== 0 && !(days > 0)) return toast('Nhập số ngày hợp lệ', 'err');
  call('adminSetVip', { user_id: id, days: days, amount: $('adAmt') ? Number($('adAmt').value || 0) : 0, note: $('adPayNote') ? $('adPayNote').value : '', is_test: $('adPayTest') ? $('adPayTest').checked : false }).then(function () { toast('Đã cập nhật VIP', 'ok'); adUserDetail(id); adLoadUsers(); }).catch(errToast);
}
function adStatus(id, status) { call('adminSetStatus', { user_id: id, status: status }).then(function () { toast('Đã cập nhật', 'ok'); adUserDetail(id); adLoadUsers(); }).catch(errToast); }

/* ---------------------------- Giao dịch ---------------------------- */
function adTx(status) {
  S.txStatus = status || '';
  loading($('adBody'));
  call('adminTransactions', { status: status || '' }).then(function (rows) {
    adBody('<div class="row"><div class="pills">' + [['', 'Tất cả'], ['PAID', 'Đã thanh toán'], ['PENDING', 'Chờ thanh toán'], ['UNMATCHED', 'Không khớp mã'], ['REFUNDED', 'Đã hoàn tiền'], ['EXPIRED', 'Hết hạn'], ['IGNORED', '🙈 Đã ẩn']].map(function (f) {
      return '<button class="' + ((status || '') === f[0] ? 'on' : '') + '" onclick="adTx(\'' + f[0] + '\')">' + f[1] + '</button>';
    }).join('') + '</div></div><p class="small muted">Đơn “Không khớp mã” là tiền vào tài khoản nhưng nội dung không chứa mã đơn hợp lệ — đối chiếu và cộng VIP tay ở tab Người dùng. Giao dịch của app khác dùng chung tài khoản (không có mã ' + esc((S.info && S.info.order_prefix) || 'DE') + 'VIP…) được tự bỏ qua; dòng lạ cũ có thể bấm <b>🙈 Ẩn</b>.</p>' +
      '<div class="table-scroll"><table class="list"><tr><th>Mã đơn</th><th>Email</th><th>Gói</th><th>Số tiền</th><th>Trạng thái</th><th>Tạo lúc</th><th>Thanh toán</th><th>Ghi chú</th><th></th></tr>' +
      rows.map(function (t) {
        var test = String(t.is_test).toUpperCase() === 'TRUE', open = t.status === 'PENDING' || t.status === 'EXPIRED';
        var acts = '';
        if (open && test) acts += '<button class="btn sm yellow" onclick="adSimulate(' + jsq(t.order_code) + ',this)">⚡ Giả lập đã nhận tiền</button>';
        if (open) acts += '<button class="btn sm" onclick="adMarkPaid(' + jsq(t.order_code) + ')">Xác nhận đã nhận tiền</button>';
        if (t.status === 'UNMATCHED') acts += '<button class="btn sm ghost" title="Ẩn khỏi danh sách (VD: giao dịch của app khác)" onclick="adHideTx(' + jsq(t.tx_id) + ',true)">🙈 Ẩn</button>';
        if (t.status === 'IGNORED') acts += '<button class="btn sm ghost" onclick="adHideTx(' + jsq(t.tx_id) + ',false)">Hiện lại</button>';
        if (t.status === 'PAID' && t.user_id) acts += '<button class="btn sm ghost" onclick="adRefund(' + jsq(t.order_code) + ',' + Number(t.amount_vnd || 0) + ')">↩️ Hoàn tiền</button>';
        if (t.status === 'PAID' || t.status === 'REFUNDED') acts += '<button class="btn sm ghost" onclick="adSetTest(' + jsq(t.order_code) + ',' + (!test) + ')">' + (test ? 'Đổi thành THẬT' : '🧪 Đổi thành THỬ') + '</button>';
        return '<tr><td><b>' + esc(t.order_code) + '</b>' + (test ? ' <span class="chip test">🧪 Thử</span>' : '') + '<div class="small muted">' + esc(t.sepay_tx_id) + (t.ledger_no ? ' · sổ ' + esc(t.ledger_no) : '') + '</div></td><td class="small">' + esc(t.email) + '</td><td>' + esc(t.plan_label || t.plan) + '</td><td>' + fmtVnd(t.amount_vnd) + '</td>' +
          '<td><span class="chip ' + (t.status === 'PAID' ? 'ok' : t.status === 'UNMATCHED' || t.status === 'REFUNDED' ? 'bad' : 'warn') + '">' + esc(t.status) + '</span></td><td class="small">' + fmtDate(t.created_at, true) + '</td><td class="small">' + fmtDate(t.paid_at, true) + '</td>' +
          '<td class="small">' + esc(t.note) + '</td><td><div class="row" style="gap:4px">' + acts + '</div></td></tr>';
      }).join('') + '</table></div>');
  }).catch(adErr);
}
function adHideTx(id, hide) {
  (hide ? uiConfirm('Ẩn giao dịch này khỏi danh sách?\n(Không xóa, xem lại ở bộ lọc "Đã ẩn".)', { ok: '🙈 Ẩn' }) : Promise.resolve(true)).then(function (k) { if (k) adHideTxRun(id, hide); });
}
function adHideTxRun(id, hide) {
  call('adminHideTx', { tx_id: id, hide: hide }).then(function () { toast(hide ? 'Đã ẩn giao dịch' : 'Đã hiện lại giao dịch', 'ok'); adTx(S.txStatus); }).catch(errToast);
}
function adMarkPaid(code) {
  uiConfirm('Chỉ xác nhận khi bạn đã kiểm tra tài khoản ngân hàng và thấy tiền của đơn ' + code + '. Tiếp tục?', { ok: 'Xác nhận đã nhận tiền' }).then(function (k) {
    if (!k) return;
    call('adminMarkPaid', { order_code: code }).then(function (r) {
      paySuccessDialog({ order_code: code, vip_until: fmtDate(r.vip_expires_at, true) }).then(function () { adTx(S.txStatus); });
    }).catch(errToast);
  });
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
  rowEditor({ tab: CMS.tab, headers: d.headers, json_columns: d.json_columns, row: r, isNew: i === null, onSaved: function () { cmsLoad(); } });
}

/* ---------- Trình sửa 1 dòng nội dung (dùng cho tab Sửa nội dung và nút ✏️ trên trang học) ---------- */
var RE = null;
var CMS_LONG = ['theory_html', 'exercises_json', 'questions_json', 'rubric_json', 'role_play_json', 'sections_json', 'options_json', 'content_or_audio_url', 'transcript', 'translation_vi', 'prompt_de', 'prompt_vi', 'sample_answer', 'sample_answer_vi', 'praesens', 'praeteritum', 'summary_vi', 'example_de', 'example_vi', 'explanation_vi', 'question'];
var CMS_HINTS = {
  id: 'Để trống khi thêm mới để tự sinh mã', article: 'der / die / das (để trống nếu không phải danh từ)', praesens: '6 dạng cách nhau dấu |  (ich|du|er|wir|ihr|sie)',
  praeteritum: '6 dạng cách nhau dấu |', imperativ: 'du|ihr|Sie', konjunktiv2: 'Để trống → dùng würde + Infinitiv', skill: 'LESEN / HOEREN hoặc SCHREIBEN / SPRECHEN',
  content_or_audio_url: 'LESEN: dán bài đọc. HOEREN: link file mp3 (để trống → giọng đọc máy đọc transcript)', is_free: 'TRUE / FALSE', image_url: 'Link ảnh (Drive/R2…)', audio_url: 'Link mp3 (để trống → giọng đọc máy)',
  answer_index: 'Số thứ tự đáp án đúng, bắt đầu từ 0', options_json: 'Mảng JSON các đáp án, VD ["A","B","C"]'
};
var CMS_ENUM = { article: ['', 'der', 'die', 'das'], is_free: ['TRUE', 'FALSE'], auxiliary: ['haben', 'sein', 'haben/sein'], exam_style: ['Goethe', 'telc', 'ÖSD'] };
function cmsEnum(h, v, tab) {
  var a = CMS_ENUM[h].slice();
  if (h === 'skill') a = tab === 'Reading_Listening' ? ['LESEN', 'HOEREN'] : ['SCHREIBEN', 'SPRECHEN'];
  if (v && a.indexOf(String(v)) < 0 && a.indexOf(String(v).toUpperCase()) < 0) a.push(String(v));
  return a;
}
CMS_ENUM.skill = [];
function rowEditor(o) {
  RE = o;
  var r = o.row;
  modal('<h2>' + (o.isNew ? 'Thêm mới' : 'Sửa') + ' · ' + esc(CMS_TABS[o.tab] || o.tab) + (r.id ? ' <span class="chip">' + esc(r.id) + '</span>' : '') + '</h2><form id="cmsForm" onsubmit="cmsSave(event)">' +
    o.headers.map(function (h) {
      var v = r[h] === undefined || r[h] === null ? '' : r[h];
      if (typeof v === 'object') v = JSON.stringify(v, null, 2);
      var isJson = o.json_columns.indexOf(h) >= 0;
      if (isJson && v) { try { v = JSON.stringify(JSON.parse(v), null, 2); } catch (e) { } }
      var code = isJson || h === 'theory_html';
      var field = CMS_LONG.indexOf(h) >= 0 || isJson
        ? '<textarea name="' + h + '" style="min-height:' + (code ? 200 : 80) + 'px;font-family:' + (code ? 'monospace' : 'inherit') + ';font-size:13px">' + esc(v) + '</textarea>' +
        (isJson ? '<button type="button" class="btn sm light" onclick="cmsFormatJson(\'' + h + '\')">Định dạng / kiểm tra JSON</button>' : '')
        : (h === 'level' ? '<select name="level">' + LEVELS.map(function (l) { return '<option' + (String(v).toUpperCase() === l ? ' selected' : '') + '>' + l + '</option>'; }).join('') + '</select>'
          : CMS_ENUM[h] ? '<select name="' + h + '">' + cmsEnum(h, v, o.tab).map(function (x) { return '<option value="' + esc(x) + '"' + (String(v) === x || String(v).toUpperCase() === x ? ' selected' : '') + '>' + esc(x || '(trống)') + '</option>'; }).join('') + '</select>'
          : '<input type="text" name="' + h + '" value="' + esc(v) + '"' + (h === 'id' && !o.isNew ? ' readonly' : '') + '>');
      return '<label>' + h + (CMS_HINTS[h] ? ' <span class="muted" style="font-weight:400">— ' + esc(CMS_HINTS[h]) + '</span>' : '') + '</label>' + field;
    }).join('') +
    (o.tab === 'Grammar' ? '<details style="margin-top:10px"><summary class="small">Xem trước lý thuyết</summary><div class="theory" id="cmsPreview"></div></details>' : '') +
    '<div class="row" style="margin-top:16px"><button class="btn" id="cmsSaveBtn">💾 Lưu</button>' + (!o.isNew ? '<button type="button" class="btn red" onclick="cmsDelete(' + jsq(r.id) + ')">Xóa</button>' : '') + '<button type="button" class="btn ghost" onclick="closeModal()">Hủy</button></div></form>', true);
  if (o.tab === 'Grammar') {
    var ta = document.querySelector('#cmsForm [name=theory_html]');
    var upd = function () { $('cmsPreview').innerHTML = ta.value; };
    ta.addEventListener('input', upd); upd();
  }
}
function cmsFormatJson(h) {
  var ta = document.querySelector('#cmsForm [name=' + h + ']');
  try { ta.value = JSON.stringify(JSON.parse(ta.value), null, 2); toast('JSON hợp lệ ✓', 'ok'); } catch (e) { toast('JSON lỗi: ' + e.message, 'err'); }
}
function contentChanged() { S.cache = {}; VERBS = null; S.courseMap = null; }
function cmsSave(ev) {
  ev.preventDefault();
  var row = {};
  RE.headers.forEach(function (h) { var el = document.querySelector('#cmsForm [name=' + h + ']'); if (el) row[h] = el.value; });
  RE.json_columns.forEach(function (c) { if (row[c]) { try { row[c] = JSON.stringify(JSON.parse(row[c])); } catch (e) { } } });
  var b = $('cmsSaveBtn'); busy(b, true);
  var o = RE;
  call('cmsSave', { tab: o.tab, row: row }).then(function (saved) { closeModal(); toast('Đã lưu vào Google Sheets', 'ok'); contentChanged(); if (o.onSaved) o.onSaved(saved); })
    .catch(function (e) { busy(b, false); errToast(e); });
}
function cmsDelete(id) {
  var o = RE;
  uiConfirm('Xóa vĩnh viễn dòng ' + id + '?', { danger: true, ok: '🗑 Xóa' }).then(function (k) { if (k) cmsDeleteRun(o, id); });
}
function cmsDeleteRun(o, id) {
  call('cmsDelete', { tab: o.tab, id: id }).then(function () { closeModal(); toast('Đã xóa', 'ok'); contentChanged(); if (o.onSaved) o.onSaved(null); }).catch(errToast);
}

/* =====================================================================
 * ✏️ SỬA TRỰC TIẾP TRÊN TRANG HỌC (chỉ tài khoản ADMIN)
 * aeBtn(tab, id, path): nút bút chì cạnh từ vựng / câu hỏi / bài học.
 * path: null = cả dòng; {col, idx} = 1 câu trong mảng JSON (bài tập, câu hỏi);
 *       {col:'sections_json', sec, qid} = 1 câu trong đề thi; {col:'sections_json', sec} = 1 phần đề thi.
 * ===================================================================== */
function isAdminEdit() { return !!(S.user && S.user.role === 'ADMIN' && store('dm_ae_off') !== '1'); }
function aeBtn(tab, id, path, label) {
  if (!isAdminEdit() || !id) return '';
  return '<button type="button" class="ae-btn" title="Sửa (Admin)" onclick="event.stopPropagation();event.preventDefault();aeOpen(' + jsq(tab) + ',' + jsq(id) + ',' + jsq(path ? JSON.stringify(path) : '') + ')">✏️' + (label ? ' ' + esc(label) : '') + '</button>';
}
function toggleAdminEdit() { store('dm_ae_off', store('dm_ae_off') === '1' ? null : '1'); toast(isAdminEdit() ? 'Đã bật nút ✏️ sửa trên trang học' : 'Đã ẩn nút ✏️ (xem như học viên)', 'ok'); go(S.route, S.params); }
/* Sau khi lưu: trang đang học tự cập nhật (S.aeHook do trang đặt, nếu không thì vẽ lại trang) */
function aeRefresh(saved) {
  if (S.aeHook) { try { if (S.aeHook(saved) !== false) return; } catch (e) { console.error(e); } }
  // vẽ lại trang và giữ vị trí cuộn của các khung
  var keep = Array.prototype.map.call(document.querySelectorAll('.pane'), function (el) { return el.scrollTop; }), wy = window.scrollY;
  go(S.route, S.params);
  [400, 900, 1600].forEach(function (ms) {
    setTimeout(function () { var ps = document.querySelectorAll('.pane'); keep.forEach(function (t, i) { if (ps[i] && !ps[i].scrollTop) ps[i].scrollTop = t; }); if (!window.scrollY && wy) window.scrollTo(0, wy); }, ms);
  });
}
/* Thay 1 phần tử (theo id) trong danh sách đang hiển thị bằng bản vừa lưu; saved = null → xóa */
function aePatchList(list, saved) {
  if (!list || !saved) return;
  for (var i = 0; i < list.length; i++) if (list[i] && list[i].id === saved.id) { var o = {}; for (var k in saved) o[k] = saved[k]; list[i] = o; }
}
function aeOpen(tab, id, pathStr) {
  var path = pathStr ? JSON.parse(pathStr) : null;
  modal('<div class="center-load"><div class="spinner"></div></div>', true);
  call('cmsGet', { tab: tab, id: id }).then(function (d) {
    if (!path) return rowEditor({ tab: tab, headers: d.headers, json_columns: d.json_columns, row: d.row, isNew: false, onSaved: aeRefresh });
    aeItemEditor(tab, d, path);
  }).catch(function (e) { closeModal(); errToast(e); });
}
/* Lấy mảng chứa câu cần sửa trong dòng d.row theo path */
function aeLocate(d, path) {
  var root = parseJsonField(d.row[path.col], null);
  if (root === null) throw new Error('Cột ' + path.col + ' trống hoặc không phải JSON hợp lệ.');
  if (path.col === 'sections_json') {
    var secs = Array.isArray(root) ? root : (root.sections || []);
    var sec = secs.filter(function (s) { return String(s.id) === String(path.sec); })[0];
    if (!sec) throw new Error('Không tìm thấy phần ' + path.sec + ' trong đề.');
    if (path.qid === undefined) return { root: root, holder: secs, index: secs.indexOf(sec), item: sec, section: true };
    var qs = sec.questions || (sec.questions = []);
    var qi = -1; qs.forEach(function (q, i) { if (String(q.id) === String(path.qid)) qi = i; });
    if (path.add) qi = Math.min(Number(path.after === undefined ? qs.length - 1 : path.after), qs.length - 1);
    if (qi < 0) throw new Error('Không tìm thấy câu ' + path.qid + '.');
    return { root: root, holder: qs, index: qi, item: qs[qi] || {} };
  }
  if (!Array.isArray(root)) throw new Error('Cột ' + path.col + ' không phải danh sách.');
  var idx = Number(path.idx);
  if (!root[idx] && !path.add) throw new Error('Không tìm thấy câu số ' + (idx + 1) + ' (nội dung có thể vừa thay đổi, hãy tải lại trang).');
  return { root: root, holder: root, index: idx, item: root[idx] || {} };
}
var AE_ORDER = ['id', 'type', 'q', 'q_vi', 'options', 'options_vi', 'answer', 'words', 'answer_vi', 'explain'];
var AE_LABEL = {
  q: 'Câu hỏi (tiếng Đức)', q_vi: 'Bản dịch câu hỏi', options: 'Các đáp án — mỗi dòng 1 đáp án', options_vi: 'Bản dịch các đáp án — mỗi dòng 1 dòng',
  answer: 'Đáp án đúng', words: 'Các từ để sắp xếp — mỗi dòng 1 từ', answer_vi: 'Bản dịch câu đúng', explain: 'Giải thích (hiện sau khi trả lời)',
  title: 'Tiêu đề', subtitle: 'Tiêu đề phụ', instructions_vi: 'Hướng dẫn (tiếng Việt)', text: 'Bài đọc', text_vi: 'Bản dịch bài đọc', transcript: 'Transcript bài nghe',
  transcript_vi: 'Bản dịch transcript', prompt_de: 'Đề bài (tiếng Đức)', prompt_vi: 'Đề bài (tiếng Việt)', sample_answer: 'Bài mẫu', sample_answer_vi: 'Bản dịch bài mẫu',
  min_words: 'Số từ tối thiểu', audio_url: 'Link file nghe (mp3)', focus: 'Trọng tâm chấm', skill: 'Kỹ năng (lesen/hoeren/schreiben/sprechen)'
};
var AE = null;
function aeItemEditor(tab, d, path) {
  var loc = aeLocate(d, path);
  var item = path.add ? aeBlankLike(loc.item) : loc.item;
  AE = { tab: tab, d: d, path: path, keys: [], kinds: {}, isNew: !!path.add };
  var keys = AE_ORDER.filter(function (k) { return k in item; }).concat(Object.keys(item).filter(function (k) { return AE_ORDER.indexOf(k) < 0 && !(loc.section && k === 'questions'); }));
  AE.keys = keys;
  var hasOpts = Array.isArray(item.options) && typeof item.answer === 'number';
  var fields = keys.map(function (k) {
    var v = item[k], lab = '<label>' + esc(AE_LABEL[k] || k) + ' <span class="muted" style="font-weight:400">(' + esc(k) + ')</span></label>';
    if (k === 'answer' && hasOpts) {
      AE.kinds[k] = 'index';
      return lab + '<select name="ae_answer" id="aeAnswer">' + item.options.map(function (o, j) { return '<option value="' + j + '"' + (j === Number(v) ? ' selected' : '') + '>' + String.fromCharCode(65 + j) + '. ' + esc(o) + '</option>'; }).join('') + '</select>' +
        '<div class="small muted">Danh sách đáp án đúng cập nhật theo ô “Các đáp án” ở trên.</div>';
    }
    if (k === 'type') { AE.kinds[k] = 'str'; return lab + '<input type="text" name="ae_type" value="' + esc(v) + '" readonly style="background:#f1f5f9">'; }
    if (k === 'id' && !AE.isNew) { AE.kinds[k] = 'str'; return lab + '<input type="text" name="ae_id" value="' + esc(v) + '" readonly style="background:#f1f5f9">'; }
    if (Array.isArray(v) && v.every(function (x) { return typeof x !== 'object' || x === null; })) {
      AE.kinds[k] = 'lines';
      return lab + '<textarea name="ae_' + k + '" style="min-height:' + Math.min(200, 40 + v.length * 22) + 'px"' + (k === 'options' && hasOpts ? ' oninput="aeSyncAnswer()"' : '') + '>' + esc(v.join('\n')) + '</textarea>';
    }
    if (v !== null && typeof v === 'object') { AE.kinds[k] = 'json'; return lab + '<textarea name="ae_' + k + '" style="min-height:120px;font-family:monospace;font-size:13px">' + esc(JSON.stringify(v, null, 2)) + '</textarea>'; }
    if (typeof v === 'number') { AE.kinds[k] = 'num'; return lab + '<input type="number" name="ae_' + k + '" value="' + esc(v) + '">'; }
    if (typeof v === 'boolean') { AE.kinds[k] = 'bool'; return lab + '<select name="ae_' + k + '"><option value="true"' + (v ? ' selected' : '') + '>true</option><option value="false"' + (!v ? ' selected' : '') + '>false</option></select>'; }
    AE.kinds[k] = 'str';
    var s = String(v == null ? '' : v);
    return lab + (s.length > 70 || /\n/.test(s) || ['text', 'transcript', 'text_vi', 'transcript_vi', 'prompt_de', 'prompt_vi', 'sample_answer', 'sample_answer_vi', 'explain'].indexOf(k) >= 0
      ? '<textarea name="ae_' + k + '" style="min-height:' + (s.length > 400 ? 220 : 80) + 'px">' + esc(s) + '</textarea>' : '<input type="text" name="ae_' + k + '" value="' + esc(s) + '">');
  }).join('');
  var where = loc.section ? 'Phần ' + esc(path.sec) + ' của đề' : (AE.isNew ? 'Câu mới (sau câu ' + (loc.index + 1) + ')' : 'Câu ' + (loc.index + 1) + ' / ' + loc.holder.length);
  modal('<h2>✏️ ' + where + ' <span class="chip">' + esc(d.row.id) + '</span></h2><p class="small muted">' + esc(CMS_TABS[tab] || tab) + ' · ' + esc(d.row.title || d.row.word || '') + ' · lưu thẳng vào Google Sheets.</p>' +
    '<form id="aeForm" onsubmit="aeSave(event)">' + fields +
    '<div class="row" style="margin-top:16px"><button class="btn" id="aeSaveBtn">💾 Lưu</button>' +
    (!AE.isNew && !loc.section ? '<button type="button" class="btn light" onclick="aeAddAfter()">➕ Thêm câu mới sau câu này</button><button type="button" class="btn red" onclick="aeDeleteItem()">🗑 Xóa câu này</button>' : '') +
    '<button type="button" class="btn ghost" onclick="rowEditor({tab:AE.tab,headers:AE.d.headers,json_columns:AE.d.json_columns,row:AE.d.row,isNew:false,onSaved:aeRefresh})">Sửa cả dòng (nâng cao)</button>' +
    '<button type="button" class="btn ghost" onclick="closeModal()">Hủy</button></div></form>', true);
}
function aeBlankLike(it) {
  var o = {};
  Object.keys(it).forEach(function (k) {
    var v = it[k];
    if (k === 'type') o[k] = v;
    else if (k === 'id') o[k] = '';
    else if (Array.isArray(v)) o[k] = k === 'options' || k === 'options_vi' ? v.map(function () { return ''; }) : [];
    else if (typeof v === 'number') o[k] = 0;
    else if (typeof v === 'boolean') o[k] = v;
    else if (v && typeof v === 'object') o[k] = {};
    else o[k] = '';
  });
  return o;
}
function aeSyncAnswer() {
  var sel = $('aeAnswer'), ta = document.querySelector('#aeForm [name=ae_options]'); if (!sel || !ta) return;
  var cur = Number(sel.value), opts = ta.value.split('\n');
  sel.innerHTML = opts.map(function (o, j) { return '<option value="' + j + '"' + (j === cur ? ' selected' : '') + '>' + String.fromCharCode(65 + j) + '. ' + esc(o) + '</option>'; }).join('');
}
function aeReadForm() {
  var o = {};
  AE.keys.forEach(function (k) {
    var el = document.querySelector('#aeForm [name=ae_' + k + ']'); if (!el) return;
    var v = el.value, kind = AE.kinds[k];
    if (kind === 'index') o[k] = Number(v);
    else if (kind === 'lines') o[k] = v.split('\n').map(function (x) { return x.trim(); }).filter(function (x, i, a) { return x !== '' || (k === 'options_vi'); });
    else if (kind === 'json') { try { o[k] = JSON.parse(v); } catch (e) { throw new Error('Ô ' + k + ': JSON không hợp lệ (' + e.message + ')'); } }
    else if (kind === 'num') o[k] = v === '' ? 0 : Number(v);
    else if (kind === 'bool') o[k] = v === 'true';
    else o[k] = v;
  });
  if (Array.isArray(o.options)) {
    if (o.options.length < 2) throw new Error('Cần ít nhất 2 đáp án.');
    if (typeof o.answer === 'number' && (o.answer < 0 || o.answer >= o.options.length)) throw new Error('Đáp án đúng nằm ngoài danh sách đáp án.');
    if (Array.isArray(o.options_vi)) { while (o.options_vi.length && o.options_vi[o.options_vi.length - 1] === '') o.options_vi.pop(); }
  }
  if (o.type === 'fill' && Array.isArray(o.answer) && !o.answer.length) throw new Error('Cần ít nhất 1 đáp án đúng.');
  return o;
}
function aeWrite(mutate, msg) {
  var d = AE.d, path = AE.path;
  var loc = aeLocate(d, path);
  mutate(loc);
  var row = {}; for (var k in d.row) row[k] = d.row[k];
  row[path.col] = JSON.stringify(loc.root);
  var b = $('aeSaveBtn'); if (b) busy(b, true);
  return call('cmsSave', { tab: AE.tab, row: row }).then(function (saved) { closeModal(); toast(msg || 'Đã lưu vào Google Sheets', 'ok'); contentChanged(); aeRefresh(saved); })
    .catch(function (e) { if (b) busy(b, false); errToast(e); });
}
function aeSave(ev) {
  ev.preventDefault();
  var it;
  try { it = aeReadForm(); } catch (e) { return toast(e.message, 'err'); }
  aeWrite(function (loc) {
    if (AE.isNew) {
      if (AE.path.col === 'sections_json') {
        var max = 0; loc.holder.forEach(function (q) { var n = Number(String(q.id).replace(/\D/g, '')); if (n > max) max = n; });
        if (!it.id) it.id = 'q' + (max + 1);
      }
      loc.holder.splice(loc.index + 1, 0, it);
    } else {
      var orig = loc.holder[loc.index];
      if (loc.section) it.questions = orig.questions;
      Object.keys(orig).forEach(function (k) { if (!(k in it) && !(loc.section && k === 'questions')) it[k] = orig[k]; });
      loc.holder[loc.index] = it;
    }
  }, AE.isNew ? 'Đã thêm câu mới' : 'Đã lưu câu');
}
function aeAddAfter() {
  var p = {}; for (var k in AE.path) p[k] = AE.path[k];
  var loc = aeLocate(AE.d, AE.path);
  p.add = true; p.after = loc.index; if (p.idx !== undefined) p.idx = loc.index;
  aeItemEditor(AE.tab, AE.d, p);
}
function aeDeleteItem() {
  uiConfirm('Xóa câu này khỏi bài? Không hoàn tác được (trừ khi sửa lại tay).', { danger: true, ok: '🗑 Xóa câu' }).then(function (k) {
    if (k) aeWrite(function (loc) { loc.holder.splice(loc.index, 1); }, 'Đã xóa câu');
  });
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
        '<p style="white-space:pre-wrap">' + esc(f.message) + '</p>' + (f.image_id ? '<div id="fbImg' + i + '" style="margin-bottom:10px"><button class="btn sm light" onclick="adFbImage(' + i + ',this)">🖼️ Xem ảnh đính kèm</button></div>' : '') + '<div class="row"><input type="text" id="fbNote' + i + '" placeholder="Ghi chú nội bộ" value="' + esc(f.admin_note) + '" style="flex:1"><button class="btn sm light" onclick="adFbUpdate(' + i + ')">Lưu ghi chú</button>' +
        (f.user_email && f.user_email.indexOf('@') > 0 ? '<a class="btn sm ghost" target="_blank" href="mailto:' + esc(f.user_email) + '?subject=' + encodeURIComponent('Phản hồi góp ý của bạn') + '">✉️ Trả lời</a>' : '') + '</div></div>';
    }).join('') : '<div class="card empty">Không có góp ý nào.</div>') + '</div>');
  }).catch(adErr);
}
function adFbImage(i, btn) {
  busy(btn, true);
  call('feedbackImage', { fb_id: S.fbRows[i].fb_id }).then(function (r) {
    setHtml('fbImg' + i, '<a href="' + esc(r.drive_url) + '" target="_blank" title="Mở trong Google Drive"><img class="fb-img-admin" src="' + r.data_url + '" alt="Ảnh góp ý"></a><div class="small muted">Bấm vào ảnh để mở bản gốc trong Google Drive (thư mục DeutschMeister_GopY_Anh).</div>');
  }).catch(function (e) { busy(btn, false); errToast(e); });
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
      '<button class="btn sm ghost" onclick="uiConfirm(\'Tạo token mới sẽ làm URL cũ hết hiệu lực. Bạn phải cập nhật lại trên SePay. Tiếp tục?\',{danger:true,ok:\'Tạo token mới\'}).then(function(k){if(k)adNewToken()})">🔄 Tạo token mới</button>' +
      '<p class="small muted" style="margin-top:10px">URL Web App: ' + esc(wh.app_url || '(chưa triển khai)') + '</p></div>' +
      '<div class="card"><h3>🧪 Kiểm tra</h3><div class="row"><button class="btn sm" onclick="adTestEmail(this)">Gửi email thử</button><button class="btn sm" onclick="adTestAi(this)">Gọi thử AI</button></div><div id="testOut" class="small" style="margin-top:10px"></div>' +
      '<h3 style="margin-top:18px">🔑 Đổi mật khẩu Admin</h3><label>Mật khẩu hiện tại</label><input type="password" id="admOld"><label>Mật khẩu mới</label><input type="password" id="admNew">' +
      '<button class="btn sm" style="margin-top:10px" onclick="adChangePw(this)">Đổi mật khẩu</button><p class="small muted">Mật khẩu được băm SHA-256 với salt mới mỗi lần đổi.</p></div></div>' +
      '<div class="card" style="margin-top:16px"><h3>⚙️ Cấu hình hệ thống</h3><p class="small muted">Ô có 🔒 là thông tin bí mật: được lưu trong Script Properties, không hiện ra. Để trống = giữ nguyên giá trị cũ.</p><form onsubmit="adSaveConfig(event)">' +
      rows.map(function (r) {
        var isLong = r.key === 'vip_prices_json';
        if (r.key === 'vip_prices_json') r.note = '(Dự phòng) Giá bây giờ sửa ở tab 💰 Bảng giá / tab Bang_Gia trên Google Sheet. Ô này chỉ dùng khi tab Bang_Gia trống.';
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
/* =====================================================================
 * 💰 BẢNG GIÁ & THANH TOÁN THỬ
 * ===================================================================== */
function adPricing() {
  loading($('adBody'));
  call('adminPricing').then(function (d) {
    S.adPlans = d.plans;
    adBody('<div class="card"><div class="row"><h3 style="margin:0;flex:1">💰 Bảng giá VIP</h3>' +
      (d.sheet_url ? '<a class="btn sm light" target="_blank" href="' + esc(d.sheet_url) + '">📄 Mở tab Bang_Gia trên Google Sheet</a>' : '') +
      '<button class="btn sm" onclick="go(\'admin\',{tab:\'db\',table:\'Bang_Gia\'})">✏️ Sửa / thêm gói ngay tại đây</button></div>' +
      (d.source === 'config' ? '<div class="banner small">Tab Bang_Gia đang trống nên web dùng giá cũ trong cấu hình vip_prices_json. Hãy thêm gói vào tab Bang_Gia.</div>' : '') +
      '<p class="small muted">Sửa giá trực tiếp trong tab <b>Bang_Gia</b> (file DB_System_Users): <b>gia_vnd</b> = giá (đồng), <b>so_ngay</b> = số ngày VIP, <b>dang_ban</b> = TRUE/FALSE (ẩn/hiện gói), <b>goi_thu</b> = TRUE nếu là gói thử (chỉ Admin và email thử thấy, không tính doanh thu), <b>noi_bat</b> = TRUE để làm nổi bật, <b>thu_tu</b> = thứ tự hiển thị. Lưu trên Sheet là web dùng giá mới ngay (đơn đã tạo giữ giá cũ).</p>' +
      '<div class="table-scroll"><table class="list"><tr><th>Mã gói</th><th>Tên gói</th><th>Số ngày</th><th>Giá</th><th>Trạng thái</th><th></th></tr>' +
      d.plans.map(function (p, i) {
        return '<tr><td><b>' + esc(p.key) + '</b></td><td>' + esc(p.label) + (p.featured ? ' ⭐' : '') + '<div class="small muted">' + esc(p.note || '') + '</div></td><td>' + p.days + '</td><td><b>' + fmtVnd(p.price) + '</b></td>' +
          '<td>' + (p.active ? '<span class="chip ok">Đang bán</span>' : '<span class="chip">Ngừng bán</span>') + (p.is_test ? ' <span class="chip test">🧪 Gói thử</span>' : '') + '</td>' +
          '<td><button class="btn sm yellow" onclick="adTestOrderOpen(' + i + ')">🧪 Thanh toán thử</button></td></tr>';
      }).join('') + '</table></div></div>' +
      '<div class="card" style="margin-top:16px"><h3>🧪 Thanh toán thử hoạt động thế nào?</h3><ul class="small">' +
      '<li>Mọi đơn do <b>tài khoản Admin</b> hoặc email trong cài đặt <b>test_emails</b> tạo ra đều là <b>đơn THỬ</b>: vẫn mở VIP như thật nhưng ghi loại <b>THU</b> trong sổ và <b>không cộng vào doanh thu</b>.</li>' +
      '<li><b>Giả lập đã nhận tiền</b>: không cần chuyển khoản, bấm nút là đơn thử chuyển sang Đã thanh toán, để kiểm tra luồng mở VIP.</li>' +
      '<li><b>Chuyển khoản thật số tiền nhỏ</b> (VD 2.000đ) bằng gói thử: kiểm tra trọn vẹn SePay → webhook → mở VIP. Tiền đó vẫn ghi loại THU.</li>' +
      '<li>Email thử hiện tại: ' + (d.test_emails.length ? d.test_emails.map(esc).join(', ') : '<i>chưa có</i>') + ' — đổi ở tab <a href="#" onclick="go(\'admin\',{tab:\'settings\'});return false">Cài đặt</a> → test_emails.</li></ul></div>');
  }).catch(adErr);
}
function adTestOrderOpen(i) {
  var p = S.adPlans[i];
  modal('<h2>🧪 Thanh toán thử · ' + esc(p.label) + '</h2><p class="small muted">Đơn này ghi cho tài khoản của bạn, là đơn THỬ (không tính doanh thu). Giá gói: ' + fmtVnd(p.price) + '.</p>' +
    '<label>Số tiền trên mã QR (đồng)</label><input type="number" id="toAmt" value="' + p.price + '" min="1000"><div class="small muted">Muốn chuyển khoản thật để thử SePay thì nhập số nhỏ, VD 2000.</div>' +
    '<div class="row" style="margin-top:12px"><button class="btn" id="toBtn" onclick="adTestOrderCreate(' + jsq(p.key) + ',this)">Tạo đơn thử</button><button class="btn ghost" onclick="closeModal()">Đóng</button></div><div id="toBox"></div>', true);
}
function adTestOrderCreate(plan, b) {
  busy(b, true);
  call('adminTestOrder', { plan: plan, amount: Number($('toAmt').value) }).then(function (o) {
    busy(b, false);
    setHtml('toBox', '<div class="card" style="margin-top:12px"><div class="qr-box"><img src="' + esc(o.qr_url) + '" alt="QR"><div><p>Mã đơn: <b>' + esc(o.order_code) + '</b> <span class="chip test">🧪 THỬ</span></p>' +
      '<p>Số tiền: <b>' + fmtVnd(o.amount) + '</b></p><p>Nội dung CK: <b class="copy" onclick="copyText(' + jsq(o.transfer_content) + ')">' + esc(o.transfer_content) + '</b> 📋</p>' +
      '<p id="toStatus" class="small">⏳ Đang chờ thanh toán… (tự kiểm tra mỗi 5 giây)</p><button class="btn yellow" id="toSim" onclick="adSimulate(' + jsq(o.order_code) + ',this)">⚡ Giả lập đã nhận tiền</button></div></div></div>');
    S.testOrder = { code: o.order_code, amount: o.amount, done: false };
    var end = Date.now() + 30 * 60000;
    var t = addTimer(setInterval(function () {
      if (!$('toStatus') || Date.now() > end || !S.testOrder || S.testOrder.code !== o.order_code || S.testOrder.done) return clearInterval(t);
      call('checkOrder', { order_code: o.order_code }).then(function (r) {
        if (r.status === 'PAID') { clearInterval(t); testOrderPaid(o.order_code, o.amount, r.user ? r.user.vip_expires_at : '', ''); }
      }).catch(function () { });
    }, 5000));
  }).catch(function (e) { busy(b, false); errToast(e); });
}
/* Đơn thử đã thanh toán (qua SePay thật hoặc giả lập): báo rõ, bỏ nút giả lập, cho đóng hộp */
function testOrderPaid(code, amount, vipUntil, ledgerNo) {
  if (S.testOrder && S.testOrder.code === code) { if (S.testOrder.done) return; S.testOrder.done = true; }
  setHtml('toStatus', '<span class="pay-ok">✅ Đã thanh toán' + (ledgerNo ? ' · số chứng từ ' + esc(ledgerNo) : '') + '</span>');
  var sim = $('toSim'); if (sim) sim.outerHTML = '<button class="btn green" onclick="closeModal();adAfterTestPaid()">✓ Xong, đóng lại</button>';
  refreshMe().catch(function () { });
  paySuccessDialog({ order_code: code, amount: amount, vip_until: vipUntil ? fmtDate(vipUntil, true) : '', is_test: true, ok: 'Đóng' }).then(function () {
    if ($('toStatus')) { closeModal(); adAfterTestPaid(); }
  });
}
function adAfterTestPaid() { if (S.route === 'admin' && S.params.tab === 'tx') adTx(S.txStatus); }
function adSimulate(code, b) {
  uiConfirm('Giả lập đơn THỬ ' + code + ' đã nhận tiền? (Không cộng doanh thu)', { ok: '⚡ Giả lập' }).then(function (k) {
    if (!k) return;
    busy(b, true);
    call('adminSimulatePay', { order_code: code }).then(function (r) {
      busy(b, false);
      if ($('toStatus')) testOrderPaid(code, S.testOrder && S.testOrder.code === code ? S.testOrder.amount : 0, r.vip_expires_at, r.ledger_no);
      else { paySuccessDialog({ order_code: code, vip_until: fmtDate(r.vip_expires_at, true), is_test: true }); if (S.route === 'admin' && S.params.tab === 'tx') adTx(S.txStatus); }
    }).catch(function (e) { busy(b, false); errToast(e); });
  });
}

/* =====================================================================
 * 📒 SỔ DOANH THU
 * ===================================================================== */
function ymd(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
function ledgerRange(k) {
  var n = new Date(), y = n.getFullYear(), m = n.getMonth(), q = Math.floor(m / 3);
  var r = {
    month: [new Date(y, m, 1), new Date(y, m + 1, 0)], lastmonth: [new Date(y, m - 1, 1), new Date(y, m, 0)],
    quarter: [new Date(y, q * 3, 1), new Date(y, q * 3 + 3, 0)], lastquarter: [new Date(y, q * 3 - 3, 1), new Date(y, q * 3, 0)],
    year: [new Date(y, 0, 1), new Date(y, 11, 31)], lastyear: [new Date(y - 1, 0, 1), new Date(y - 1, 11, 31)]
  }[k];
  return r ? [ymd(r[0]), ymd(r[1])] : null;
}
var LG = { per: 'month', from: '', to: '', test: false, data: null };
function adLedger() {
  if (!LG.from) { var r0 = ledgerRange(LG.per); LG.from = r0[0]; LG.to = r0[1]; }
  var opts = [['month', 'Tháng này'], ['lastmonth', 'Tháng trước'], ['quarter', 'Quý này'], ['lastquarter', 'Quý trước'], ['year', 'Năm nay'], ['lastyear', 'Năm trước'], ['custom', 'Tùy chọn']];
  adBody('<div class="card"><div class="row"><select id="lgPer" style="width:auto" onchange="lgPer(this.value)">' + opts.map(function (o) { return '<option value="' + o[0] + '"' + (LG.per === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>' +
    '<label style="margin:0">Từ</label><input type="date" id="lgFrom" value="' + LG.from + '" style="width:auto" onchange="LG.per=\'custom\';$(\'lgPer\').value=\'custom\'">' +
    '<label style="margin:0">đến</label><input type="date" id="lgTo" value="' + LG.to + '" style="width:auto" onchange="LG.per=\'custom\';$(\'lgPer\').value=\'custom\'">' +
    '<label style="margin:0"><input type="checkbox" id="lgTest"' + (LG.test ? ' checked' : '') + '> Hiện cả giao dịch thử</label><button class="btn sm" onclick="lgLoad()">Xem</button><span class="spacer"></span>' +
    '<button class="btn sm yellow" onclick="lgCsv()">⬇️ Xuất CSV (Excel)</button><span id="lgSheet"></span></div>' +
    '<p class="small muted">Số liệu lấy từ tab <b>So_Doanh_Thu</b>: mỗi lần nhận tiền hoặc hoàn tiền là 1 dòng có số chứng từ, ngày giờ (giờ Việt Nam), mã đơn, mã giao dịch SePay, mã tham chiếu ngân hàng. Doanh thu chỉ cộng dòng loại <b>THAT</b>; dòng <b>THU</b> (thử) không tính. ' +
    'Đây là số liệu tổng hợp để bạn đối chiếu; cách kê khai và nộp thuế bạn nên hỏi kế toán hoặc cơ quan thuế.</p></div><div id="lgBody" style="margin-top:14px"></div>');
  lgLoad();
}
function lgPer(v) { LG.per = v; var r = ledgerRange(v); if (r) { $('lgFrom').value = r[0]; $('lgTo').value = r[1]; lgLoad(); } }
function lgLoad() {
  LG.from = $('lgFrom').value; LG.to = $('lgTo').value; LG.test = $('lgTest').checked;
  loading($('lgBody'));
  call('revenueReport', { from: LG.from, to: LG.to, include_test: LG.test }).then(function (d) {
    LG.data = d;
    if (!$('lgBody')) return;
    if (d.sheet_url) setHtml('lgSheet', '<a class="btn sm light" target="_blank" href="' + esc(d.sheet_url) + '">📄 Mở sổ trên Google Sheet</a>');
    var t = d.totals;
    var k = function (l, v, c) { return '<div class="card kpi"><span class="l">' + l + '</span><span class="v"' + (c ? ' style="color:' + c + '"' : '') + '>' + v + '</span></div>'; };
    var grp = function (title, arr) {
      return '<div class="card"><h3>' + title + '</h3>' + (arr.length ? '<table class="list"><tr><th>Kỳ</th><th>Số GD</th><th>Thu</th><th>Hoàn</th><th>Thuần</th></tr>' + arr.map(function (g) {
        return '<tr><td>' + esc(g.ky) + '</td><td>' + g.so_gd + '</td><td>' + fmtVnd(g.thu) + '</td><td>' + (g.hoan ? fmtVnd(g.hoan) : '—') + '</td><td><b>' + fmtVnd(g.thuan) + '</b></td></tr>';
      }).join('') + '</table>' : '<p class="muted small">Không có.</p>') + '</div>';
    };
    $('lgBody').innerHTML = '<div class="grid g4">' + k('Doanh thu thuần (thật)', fmtVnd(t.thuan)) + k('Tiền thu (thật)', fmtVnd(t.thu)) + k('Đã hoàn tiền', fmtVnd(t.hoan), t.hoan ? 'var(--die)' : '') + k('Số giao dịch thật', t.so_gd) + '</div>' +
      '<p class="small muted">Giao dịch thử trong kỳ (không tính): ' + t.so_gd_test + ' giao dịch, ' + fmtVnd(t.thu_test) + '.</p>' +
      '<div class="grid g2" style="margin-top:12px">' + grp('Theo tháng', d.by_month) + grp('Theo quý', d.by_quarter) + '</div>' +
      '<div class="card" style="margin-top:16px"><h3>Chi tiết (' + d.rows.length + ' dòng)</h3><div class="table-scroll"><table class="list"><tr><th>Số CT</th><th>Ngày giờ</th><th>Mã đơn</th><th>Khách</th><th>Gói</th><th>Số tiền</th><th>Hình thức</th><th>Loại</th><th>Mã GD SePay / NH</th><th>Ghi chú</th></tr>' +
      d.rows.slice().reverse().map(function (r) {
        return '<tr><td class="small"><b>' + esc(r.so_ct) + '</b></td><td class="small">' + fmtDate(r.thoi_diem_thu, true) + '</td><td class="small">' + esc(r.ma_don) + '</td><td class="small">' + esc(r.ten_khach) + '<div class="muted">' + esc(r.email_khach) + '</div></td>' +
          '<td class="small">' + esc(r.ten_goi) + '</td><td style="' + (r.so_tien_vnd < 0 ? 'color:var(--die)' : '') + '"><b>' + fmtVnd(r.so_tien_vnd) + '</b></td><td class="small">' + esc(r.hinh_thuc) + (r.nghiep_vu === 'HOAN_TIEN' ? '<div class="chip bad">Hoàn tiền</div>' : '') + '</td>' +
          '<td>' + (r.loai === 'THU' ? '<span class="chip test">🧪 Thử</span>' : '<span class="chip ok">Thật</span>') + '</td><td class="small">' + esc(r.ma_gd_sepay) + '<div class="muted">' + esc(r.ma_tham_chieu_nh) + '</div></td><td class="small">' + esc(r.ghi_chu) + '</td></tr>';
      }).join('') + '</table></div></div>';
  }).catch(function (e) { setHtml('lgBody', '<div class="card">' + esc(e.message) + '</div>'); });
}
function csvCell(v) { v = v == null ? '' : String(v); return /[",;\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
function downloadText(name, text, mime) {
  var blob = new Blob([text], { type: mime || 'text/csv;charset=utf-8' });
  var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
  setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}
function lgCsv() {
  var d = LG.data; if (!d) return toast('Hãy bấm Xem trước', 'err');
  var cols = [['so_ct', 'Số chứng từ'], ['ngay', 'Ngày (giờ VN)'], ['gio', 'Giờ'], ['ma_don', 'Mã đơn'], ['ma_gd_sepay', 'Mã giao dịch SePay'], ['ma_tham_chieu_nh', 'Mã tham chiếu ngân hàng'],
    ['ten_khach', 'Khách hàng'], ['email_khach', 'Email'], ['ten_goi', 'Gói'], ['so_ngay_vip', 'Số ngày VIP'], ['so_tien_vnd', 'Số tiền (VND)'], ['hinh_thuc', 'Hình thức'],
    ['loai_vi', 'Loại'], ['nghiep_vu_vi', 'Nghiệp vụ'], ['ghi_chu', 'Ghi chú']];
  var lines = [cols.map(function (c) { return csvCell(c[1]); }).join(',')];
  d.rows.forEach(function (r) {
    var dt = new Date(r.thoi_diem_thu), vn = new Date(dt.getTime() + 7 * 3600000);
    var o = {}; for (var k in r) o[k] = r[k];
    o.ngay = isNaN(dt) ? '' : ('0' + vn.getUTCDate()).slice(-2) + '/' + ('0' + (vn.getUTCMonth() + 1)).slice(-2) + '/' + vn.getUTCFullYear();
    o.gio = isNaN(dt) ? '' : ('0' + vn.getUTCHours()).slice(-2) + ':' + ('0' + vn.getUTCMinutes()).slice(-2);
    o.loai_vi = r.loai === 'THU' ? 'Thử (không tính)' : 'Thật'; o.nghiep_vu_vi = r.nghiep_vu === 'HOAN_TIEN' ? 'Hoàn tiền' : 'Bán hàng';
    lines.push(cols.map(function (c) { return csvCell(o[c[0]]); }).join(','));
  });
  var t = d.totals;
  lines.push(''); lines.push(csvCell('Tổng tiền thu (thật)') + ',' + t.thu); lines.push(csvCell('Đã hoàn tiền') + ',' + t.hoan); lines.push(csvCell('Doanh thu thuần (thật)') + ',' + t.thuan);
  lines.push(csvCell('Kỳ') + ',' + csvCell((d.from || '') + ' đến ' + (d.to || '')));
  downloadText('So_doanh_thu_' + (d.from || 'all') + '_' + (d.to || '') + '.csv', '\ufeff' + lines.join('\r\n'));
}

/* Hoàn tiền / đổi thật–thử từ tab Giao dịch */
function adRefund(code, amount) {
  modal('<h2>↩️ Hoàn tiền đơn ' + esc(code) + '</h2><p class="small muted">Ghi 1 dòng âm vào Sổ doanh thu (nghiệp vụ Hoàn tiền). Web không tự chuyển tiền: bạn tự chuyển khoản trả khách rồi ghi lại ở đây.</p>' +
    '<label>Số tiền hoàn (đồng)</label><input type="number" id="rfAmt" value="' + Number(amount || 0) + '"><label>Mã giao dịch chuyển trả (nếu có)</label><input type="text" id="rfRef">' +
    '<label>Lý do / ghi chú</label><input type="text" id="rfNote"><label style="margin-top:10px"><input type="checkbox" id="rfRevoke"> Thu hồi số ngày VIP của đơn (khi hoàn toàn bộ)</label>' +
    '<div class="row" style="margin-top:14px"><button class="btn red" onclick="adRefundRun(' + jsq(code) + ',this)">Ghi hoàn tiền</button><button class="btn ghost" onclick="closeModal()">Hủy</button></div>');
}
function adRefundRun(code, b) {
  busy(b, true);
  call('adminRefund', { order_code: code, amount: Number($('rfAmt').value), bank_ref: $('rfRef').value, note: $('rfNote').value, revoke_vip: $('rfRevoke').checked })
    .then(function (r) { closeModal(); toast('Đã ghi hoàn tiền ' + fmtVnd(r.amount) + ' · ' + r.no, 'ok'); adTx(S.txStatus); }).catch(function (e) { busy(b, false); errToast(e); });
}
function adSetTest(code, isTest) {
  uiConfirm(isTest ? 'Chuyển đơn ' + code + ' sang giao dịch THỬ? Số tiền sẽ không tính vào doanh thu.' : 'Chuyển đơn ' + code + ' sang giao dịch THẬT? Số tiền sẽ tính vào doanh thu.').then(function (k) { if (k) adSetTestRun(code, isTest); });
}
function adSetTestRun(code, isTest) {
  call('adminSetTxTest', { order_code: code, is_test: isTest }).then(function (r) { toast('Đã đổi (' + r.updated + ' dòng sổ)', 'ok'); adTx(S.txStatus); }).catch(errToast);
}

/* =====================================================================
 * 🗄️ DỮ LIỆU HỆ THỐNG — xem / sửa / thêm / xóa trực tiếp các bảng
 * ===================================================================== */
var DBV = { table: 'Users', q: '', page: 0, data: null, tables: null };
var DB_HINT = {
  role: 'USER hoặc ADMIN', status: 'ACTIVE hoặc LOCKED', plan: 'FREE hoặc VIP', vip_expires_at: 'Hạn VIP (giờ VN). Bấm × để xóa', trial_expires_at: 'Hạn học thử (giờ VN). Để trống = không học thử', level: 'A1–C2',
  gia_vnd: 'Giá (đồng), VD 99000', so_ngay: 'Số ngày VIP', dang_ban: 'TRUE = đang bán, FALSE = ẩn', goi_thu: 'TRUE = gói thử (không tính doanh thu, chỉ Admin/email thử thấy)',
  noi_bat: 'TRUE = làm nổi bật', thu_tu: 'Số thứ tự hiển thị', ma_goi: 'Mã gói, không dấu, VD 1m, 6m, 1y'
};
function adDb() {
  if (S.params.table) { DBV.table = S.params.table; S.params.table = ''; DBV.page = 0; DBV.q = ''; }
  var ready = DBV.tables ? Promise.resolve(DBV.tables) : call('dbTables').then(function (t) { DBV.tables = t; return t; });
  loading($('adBody'));
  ready.then(function (tables) {
    var cur = tables.filter(function (t) { return t.table === DBV.table; })[0] || tables[0]; DBV.table = cur.table; DBV.meta = cur;
    adBody('<div class="row"><select style="max-width:240px" onchange="DBV.table=this.value;DBV.page=0;DBV.q=\'\';adDb()">' + tables.map(function (t) { return '<option value="' + t.table + '"' + (t.table === cur.table ? ' selected' : '') + '>' + esc(t.label) + '</option>'; }).join('') + '</select>' +
      '<input type="text" id="dbQ" style="max-width:260px" placeholder="Tìm…" value="' + esc(DBV.q) + '" onkeydown="if(event.key===\'Enter\'){DBV.q=this.value;DBV.page=0;dbLoad()}"><button class="btn sm" onclick="DBV.q=$(\'dbQ\').value;DBV.page=0;dbLoad()">Tìm</button><span class="spacer"></span>' +
      (cur.sheet_url ? '<a class="btn sm light" target="_blank" href="' + esc(cur.sheet_url) + '">📄 Mở trên Google Sheet</a>' : '') + '</div>' +
      '<p class="small muted">Cột được sửa: ' + (cur.editable.length ? cur.editable.map(esc).join(', ') : '<i>chỉ xem</i>') + '. Mọi thay đổi ghi vào Nhật ký Admin. Nội dung bài học (từ vựng, ngữ pháp, đề thi…) sửa ở tab ✏️ Sửa nội dung hoặc bằng nút ✏️ ngay trên trang học.</p><div id="dbList"></div>');
    dbLoad();
  }).catch(adErr);
}
var DB_HIDE = ['user_id', 'tx_id', 'fb_id', 'log_id', 'token', 'password_hash', 'password_salt', 'image_id'];
var DB_DATE = ['vip_expires_at', 'trial_expires_at'];
var DB_ENUM = { role: ['USER', 'ADMIN'], status: ['ACTIVE', 'LOCKED'], plan: ['FREE', 'VIP'], level: ['', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'], dang_ban: ['TRUE', 'FALSE'], goi_thu: ['TRUE', 'FALSE'], noi_bat: ['TRUE', 'FALSE'] };
function dbCols(d) { return d.headers.filter(function (h) { return DB_HIDE.indexOf(h) < 0; }); }
function dbSel(i) {
  DBV.sel = i;
  Array.prototype.forEach.call(document.querySelectorAll('#dbTable tr[data-i]'), function (tr) { tr.classList.toggle('sel', Number(tr.getAttribute('data-i')) === i); });
  var r = DBV.data && DBV.data.rows[i];
  Array.prototype.forEach.call(document.querySelectorAll('.db-tools .need-sel'), function (b) { b.disabled = !r; });
  setHtml('dbSelInfo', r ? 'Đã chọn: <b>' + esc(dbShort(r.email || r.ten_goi || r.order_code || r.so_ct || r.message || r[DBV.data.key])) + '</b>' : 'Bấm vào một dòng để chọn');
}
function dbShort(v) { v = v == null ? '' : String(v); if (/^\d{4}-\d{2}-\d{2}T/.test(v)) return fmtDate(v, true); return v.length > 80 ? v.substr(0, 77) + '…' : v; }
function dbLoad() {
  loading($('dbList'));
  call('dbList', { table: DBV.table, q: DBV.q, page: DBV.page, per: 50 }).then(function (d) {
    DBV.data = d;
    if (!$('dbList')) return;
    var pages = Math.max(1, Math.ceil(d.total / d.per));
    var cols = dbCols(d);
    DBV.sel = -1;
    $('dbList').innerHTML = '<div class="db-tools row"><button class="btn sm need-sel" disabled onclick="dbEdit(DBV.sel)">' + (d.editable.length ? '✏️ Sửa' : '👁 Xem') + '</button>' +
      (d.del ? '<button class="btn sm red need-sel" disabled onclick="dbDelete(DBV.sel)">🗑 Xóa</button>' : '') + (d.add ? '<button class="btn sm yellow" onclick="dbEdit(-1)">➕ Thêm dòng</button>' : '') +
      '<span class="small muted" id="dbSelInfo">Bấm vào một dòng để chọn</span><span class="spacer"></span><span class="small muted">' + d.total + ' dòng</span></div>' +
      '<div class="table-scroll"><table class="list db" id="dbTable"><tr>' + cols.map(function (h) { return '<th>' + esc(h) + '</th>'; }).join('') + '</tr>' +
      d.rows.map(function (r, i) {
        return '<tr data-i="' + i + '" onclick="dbSel(' + i + ')" ondblclick="dbSel(' + i + ');dbEdit(' + i + ')">' + cols.map(function (h) { return '<td class="small">' + esc(dbShort(r[h])) + '</td>'; }).join('') + '</tr>';
      }).join('') + '</table></div>' +
      (pages > 1 ? '<div class="row" style="justify-content:center;margin-top:12px"><button class="btn sm ghost" ' + (DBV.page ? '' : 'disabled') + ' onclick="DBV.page--;dbLoad()">◀</button><span class="small">Trang ' + (DBV.page + 1) + ' / ' + pages + '</span><button class="btn sm ghost" ' + (DBV.page < pages - 1 ? '' : 'disabled') + ' onclick="DBV.page++;dbLoad()">▶</button></div>' : '');
  }).catch(function (e) { setHtml('dbList', esc(e.message)); });
}
function dbEdit(i) {
  if (i === undefined || i === null || (i >= 0 && !(DBV.data && DBV.data.rows[i]))) return toast('Hãy chọn một dòng trước.', 'err');
  var d = DBV.data, isNew = i < 0, r = isNew ? {} : d.rows[i];
  var canEdit = function (h) { return isNew ? (d.editable.indexOf(h) >= 0 || h === d.key) : d.editable.indexOf(h) >= 0; };
  modal('<h2>' + (isNew ? 'Thêm dòng' : (d.editable.length ? 'Sửa' : 'Xem')) + ' · ' + esc(DBV.meta.label) + '</h2><form id="dbForm" onsubmit="dbSave(event,' + i + ')">' +
    d.headers.filter(function (h) { return DB_HIDE.indexOf(h) < 0 || canEdit(h); }).map(function (h) {
      var v = r[h] == null ? '' : r[h];
      var ed = canEdit(h), s = String(v), ro = ed ? '' : ' readonly';
      var input;
      if (DB_DATE.indexOf(h) >= 0 && ed) input = '<input type="datetime-local" name="' + esc(h) + '" data-kind="date" value="' + esc(toDtLocal(v)) + '">';
      else if (/^\d{4}-\d{2}-\d{2}T/.test(s)) input = '<input type="text" name="' + esc(h) + '" value="' + esc(fmtDate(s, true)) + '"' + ro + '>';
      else if (DB_ENUM[h] && ed) { var opts = DB_ENUM[h].slice(); if (s && opts.indexOf(s.toUpperCase()) < 0) opts.push(s); input = '<select name="' + esc(h) + '">' + opts.map(function (o) { return '<option value="' + esc(o) + '"' + (String(s).toUpperCase() === o ? ' selected' : '') + '>' + esc(o || '(trống)') + '</option>'; }).join('') + '</select>'; }
      else input = s.length > 80 || /\n/.test(s) ? '<textarea name="' + esc(h) + '"' + ro + ' style="min-height:80px">' + esc(s) + '</textarea>'
        : '<input type="text" name="' + esc(h) + '" value="' + esc(s) + '"' + ro + '>';
      return '<label>' + (ed ? '' : '🔒 ') + esc(h) + (DB_HINT[h] ? ' <span class="muted" style="font-weight:400">— ' + esc(DB_HINT[h]) + '</span>' : '') + '</label>' + input;
    }).join('') +
    '<div class="row" style="margin-top:16px">' + (d.editable.length || isNew ? '<button class="btn" id="dbSaveBtn">💾 Lưu</button>' : '') +
    (!isNew && d.del ? '<button type="button" class="btn red" onclick="dbDelete(' + i + ')">Xóa dòng</button>' : '') + '<button type="button" class="btn ghost" onclick="closeModal()">Đóng</button></div></form>', true);
}
function dbSave(ev, i) {
  ev.preventDefault();
  var d = DBV.data, isNew = i < 0, r = isNew ? {} : d.rows[i], vals = {};
  Array.prototype.forEach.call(document.querySelectorAll('#dbForm [name]'), function (el) { if (!el.readOnly) vals[el.name] = el.getAttribute('data-kind') === 'date' ? fromDtLocal(el.value) : el.value; });
  var b = $('dbSaveBtn'); busy(b, true);
  var pr = isNew ? call('dbAdd', { table: DBV.table, values: vals }) : call('dbSave', { table: DBV.table, row: r._row, key: r[d.key], patch: vals });
  pr.then(function (res) {
    closeModal(); toast(isNew ? 'Đã thêm' : (res.changed ? 'Đã lưu ' + res.changed + ' ô' : 'Không có thay đổi'), 'ok');
    if (DBV.table === 'Bang_Gia') call('publicInfo').then(function (inf) { S.info = inf; }).catch(function () { });
    dbLoad();
  }).catch(function (e) { busy(b, false); errToast(e); });
}
function dbDelete(i) {
  var d = DBV.data, r = d.rows[i];
  uiConfirm('Xóa vĩnh viễn dòng ' + r[d.key] + ' khỏi bảng ' + DBV.table + '?', { danger: true, ok: '🗑 Xóa' }).then(function (k) { if (k) dbDeleteRun(d, r); });
}
function dbDeleteRun(d, r) {
  call('dbDelete', { table: DBV.table, row: r._row, key: r[d.key] }).then(function () { closeModal(); toast('Đã xóa', 'ok'); dbLoad(); }).catch(errToast);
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
