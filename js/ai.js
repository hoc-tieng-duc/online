/* =====================================================================
 * JsAi — Luyện Viết (Schreiben), Luyện Nói (Sprechen) với giám khảo AI,
 * Trợ lý AI (hướng dẫn học + giải thích từ vựng/ngữ pháp), Lịch sử chấm.
 * Nói dùng Web Speech API của trình duyệt (Chrome/Edge): nhận giọng de-DE,
 * đọc câu của giám khảo bằng speechSynthesis. Không bật được mic thì gõ phím.
 * ===================================================================== */

/* ---------------------------- TIÊU CHÍ CHẤM ---------------------------- */
var LV_EXPECT = {
  schreiben: {
    A1: 'Câu đơn ngắn, chào và kết thư đúng, trả lời đủ các ý của đề.',
    A2: 'Nối câu bằng und/aber/denn/weil, dùng Perfekt, viết đủ ý theo đề với độ dài yêu cầu.',
    B1: 'Câu phụ (dass, weil, wenn, obwohl), nêu ý kiến và lý do, đề nghị; văn phong phù hợp người nhận.',
    B2: 'Lập luận có ví dụ, từ nối đa dạng (allerdings, dennoch, folglich), Passiv và Konjunktiv II; bố cục rõ.',
    C1: 'Văn phong học thuật/trang trọng, Nominalstil, cấu trúc phức, lập luận chặt chẽ và cân bằng.',
    C2: 'Diễn đạt chính xác sắc thái, phong cách nhất quán, gần như không có lỗi.'
  },
  sprechen: {
    A1: 'Trả lời ngắn được câu hỏi về bản thân, hỏi lại đơn giản, phát âm hiểu được.',
    A2: 'Nói về thói quen, kế hoạch, quá khứ (Perfekt); đặt và trả lời câu hỏi trong tình huống quen thuộc.',
    B1: 'Đưa ra và phản hồi đề nghị, đồng ý/phản đối có lý do, giữ hội thoại tự nhiên.',
    B2: 'Thảo luận, bảo vệ quan điểm, phản biện lịch sự, nói trôi chảy với ít ngắt quãng.',
    C1: 'Trình bày phức tạp, lập luận mạch lạc, chọn từ chính xác, ứng biến tốt.',
    C2: 'Diễn đạt tự nhiên như người bản xứ, linh hoạt về phong cách và sắc thái.'
  }
};
function criteriaHtml(skill, level, focus) {
  var rows = skill === 'sprechen'
    ? [['Aufgabenerfüllung', 'Hoàn thành nhiệm vụ', 'Trả lời/đề cập đủ các ý của đề, đúng vai, đúng tình huống.', 20],
      ['Flüssigkeit', 'Độ trôi chảy', 'Nói liền mạch, ít ngập ngừng, biết duy trì và nối tiếp hội thoại.', 20],
      ['Wortschatz', 'Từ vựng', 'Đủ, đa dạng và chính xác cho cấp độ.', 20],
      ['Grammatik', 'Ngữ pháp', 'Câu đúng, vị trí động từ, chia động từ, đuôi tính từ, giới từ.', 20],
      ['Aussprache', 'Phát âm (ước lượng)', 'Ước lượng từ độ chính xác nhận giọng nói của trình duyệt.', 20]]
    : [['Aufgabenerfüllung', 'Hoàn thành nhiệm vụ', 'Đủ các ý của đề, đúng thể loại (thư, bài luận…), đủ độ dài.', 25],
      ['Kohärenz', 'Mạch lạc', 'Bố cục rõ, có mở/kết, câu liên kết bằng từ nối.', 25],
      ['Wortschatz', 'Từ vựng', 'Đa dạng, chính xác, đúng văn phong.', 25],
      ['Strukturen', 'Ngữ pháp & chính tả', 'Câu đúng, cấu trúc đa dạng theo cấp độ, chính tả.', 25]];
  return '<details class="crit-box"><summary><b>📏 Tiêu chí chấm điểm (' + (skill === 'sprechen' ? '5 × 20' : '4 × 25') + ' = 100 điểm)</b></summary>' +
    '<table class="list small"><tr><th>Tiêu chí</th><th>Yêu cầu</th><th>Điểm</th></tr>' + rows.map(function (r) {
      return '<tr><td><b>' + r[1] + '</b><div class="muted">' + r[0] + '</div></td><td>' + r[2] + '</td><td>' + r[3] + '</td></tr>';
    }).join('') + '</table>' +
    '<p class="small"><b>Yêu cầu cấp ' + esc(level) + ':</b> ' + esc((LV_EXPECT[skill] || {})[level] || '') + '</p>' +
    (focus ? '<p class="small"><b>Trọng tâm đề này:</b> ' + esc(focus) + '</p>' : '') +
    '<p class="small muted">Thang điểm: ≥ 60 đạt · ≥ 75 khá · ≥ 90 rất tốt.</p></details>';
}

/* ---------------------------- DANH SÁCH ĐỀ VIẾT / NÓI ---------------------------- */
function viewSchreiben(p) { viewWsList('schreiben', p || {}); }
function viewSprechen(p) { viewWsList('sprechen', p || {}); }
function viewWsList(type, p) {
  loading();
  getContent(type, S.level).then(function (d) {
    if (p.id) return type === 'sprechen' ? renderSpeakItem(d, p.id) : renderWriteItem(d, p.id);
    var title = type === 'sprechen' ? '🎙️ Luyện nói (Sprechen)' : '✍️ Luyện viết (Schreiben)';
    var head = '<div class="row"><h1 style="margin:0">' + title + '</h1><span class="spacer"></span>' + levelPills(S.level, type === 'sprechen' ? 'sprechenLevel' : 'schreibenLevel') + '</div>';
    if (d.locked) { app.innerHTML = head + '<div style="margin-top:16px">' + lockedBox(S.level) + '</div>'; return; }
    var intro = type === 'sprechen'
      ? 'Mỗi đề có tình huống, bài nói mẫu và tiêu chí chấm. Luyện với giám khảo AI theo lượt: giám khảo hỏi – bạn trả lời, hoặc bạn hỏi – giám khảo trả lời. Câu trả lời được ghi lại và chấm từng câu khi kết thúc.'
      : 'Mỗi đề có bài mẫu và tiêu chí chấm. Viết cả bài để AI chấm và gạch chân lỗi, hoặc trao đổi viết theo lượt với giám khảo AI rồi chấm từng câu.';
    app.innerHTML = head + '<p class="muted">' + intro + '</p>' + (d.items.length ? pageSearch('wsList', type === 'sprechen' ? 'Tìm đề nói ' + S.level + ' (tiêu đề, tình huống, chủ đề…)' : 'Tìm đề viết ' + S.level + ' (tiêu đề, đề bài, chủ đề…)') + '<div class="llist" id="wsList">' + d.items.map(function (it, i) {
      var rub = parseJsonField(it.rubric_json, {});
      var cut = function (s, n) { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.substr(0, n - 1) + '…' : s; };
      var foc = String(rub.focus || '').split(/\s*[,;·]\s*/).filter(String);
      return lrow({ num: i + 1, title: esc(it.title), sub: '🇩🇪 ' + esc(cut(it.prompt_de, 170)), sub2: it.prompt_vi ? '🇻🇳 ' + esc(cut(it.prompt_vi, 170)) : '', bar: false,
        below: foc.length ? '<span class="lfoc-l">Ngữ pháp cần dùng:</span>' + foc.map(function (f) { return '<span class="chip lfoc">' + esc(f) + '</span>'; }).join('') : '',
        onclick: 'go(\'' + type + '\',{id:' + jsq(it.id) + '})',
        data: psData(it.title, it.prompt_de, it.prompt_vi, rub.focus, it.sample_answer, it.sample_answer_vi), actions: aeBtn('Writing_Speaking', it.id) });
    }).join('') + '</div>' : '<div class="card empty">Chưa có đề cho cấp ' + esc(S.level) + '.</div>') +
      (type === 'schreiben' ? '<div class="card" style="margin-top:16px"><h3>✨ Đề tự do</h3><p class="small muted">Dán đề bài và bài viết của riêng bạn để AI chấm.</p><button class="btn ghost" onclick="go(\'schreiben\',{id:\'free\'})">Viết bài tự do</button></div>' : '');
    if ($('wsList')) psFilter('wsList');
  }).catch(function (e) { app.innerHTML = '<div class="card">' + esc(e.message) + '</div>'; });
}
function sprechenLevel(lv) { setLevel(lv); viewSprechen({}); }
function schreibenLevel(lv) { setLevel(lv); viewSchreiben({}); }

function wsLeft(it, type, d) {
  var rub = parseJsonField(it.rubric_json, {}), rp = parseJsonField(it.role_play_json, {});
  var idx = d.items.indexOf(it), prev = d.items[idx - 1], next = d.items[idx + 1];
  return '<div class="pane-head"><button class="btn ghost sm" onclick="stopAllTalk();go(\'' + type + '\')">← Danh sách đề</button><span class="chip">' + esc(it.level) + ' · ' + (idx + 1) + '/' + d.items.length + '</span>' +
    (prev ? '<button class="btn ghost sm" onclick="stopAllTalk();go(\'' + type + '\',{id:' + jsq(prev.id) + '})">◀</button>' : '') + (next ? '<button class="btn ghost sm" onclick="stopAllTalk();go(\'' + type + '\',{id:' + jsq(next.id) + '})">▶</button>' : '') + aeBtn('Writing_Speaking', it.id, null, 'Sửa đề') + '</div>' +
    '<h2 style="margin:10px 0 6px">' + esc(it.title) + '</h2>' +
    '<div class="theory" style="white-space:pre-wrap"><b>Đề bài</b>\n' + esc(it.prompt_de) + ' ' + speakBtn(it.prompt_de) + trBox(it.prompt_vi, true) +
    (rp.goal_vi ? '<div class="small muted" style="margin-top:6px">🎯 Mục tiêu: ' + esc(rp.goal_vi) + '</div>' : '') +
    (rub.min_words ? '<div class="small" style="margin-top:6px">📏 Độ dài: ' + rub.min_words + (rub.max_words ? '–' + rub.max_words : '+') + ' từ</div>' : '') + '</div>' +
    criteriaHtml(type, it.level, rub.focus) +
    (it.sample_answer ? '<details class="sample"><summary><b>📄 ' + (type === 'sprechen' ? 'Bài nói mẫu' : 'Bài viết mẫu') + '</b> <span class="small muted">(xem sau khi tự làm)</span></summary><p style="white-space:pre-wrap">' + esc(it.sample_answer) + '</p>' + speakBtn(it.sample_answer) +
      ' ' + parallelBtn(it.sample_answer, it.sample_answer_vi, 'Bài mẫu: ' + it.title) + trBox(it.sample_answer_vi, true) + '</details>' : '');
}

/* ---------------------------- VIẾT ---------------------------- */
function renderWriteItem(d, id) {
  PAR = {};
  if (id === 'free') {
    app.innerHTML = '<button class="btn ghost sm" onclick="go(\'schreiben\')">← Danh sách đề</button><h2 style="margin-top:12px">Bài viết tự do (' + esc(S.level) + ')</h2>' +
      '<label>Đề bài (tiếng Đức hoặc tiếng Việt)</label><textarea id="freeTask" style="min-height:70px"></textarea>' + writeBox(null);
    return;
  }
  var it = d.items.filter(function (x) { return x.id === id; })[0];
  if (!it) { app.innerHTML = '<div class="card">Không tìm thấy đề.</div>'; return; }
  if (d.locked) { app.innerHTML = lockedBox(S.level); return; }
  S.curPrompt = it;
  var right = '<div class="tabs"><button class="on" id="wtA" onclick="writeTab(\'a\')">✍️ Viết cả bài</button><button id="wtB" onclick="writeTab(\'b\')">💬 Viết theo lượt với giám khảo</button></div>' +
    '<div id="wbA">' + writeBox(it) + '</div><div id="wbB" class="hidden"><div id="talk_w"></div></div>';
  app.innerHTML = split2(wsLeft(it, 'schreiben', d), right, 'fit-desk');
  setFit(window.innerWidth > 860);
  talkStart('talk_w', { prompt_id: it.id, title: it.title, prompt_de: it.prompt_de, role_play: parseJsonField(it.role_play_json, {}), medium: 'write', level: it.level });
}
function writeTab(t) {
  $('wtA').classList.toggle('on', t === 'a'); $('wtB').classList.toggle('on', t === 'b');
  $('wbA').classList.toggle('hidden', t !== 'a'); $('wbB').classList.toggle('hidden', t !== 'b');
}
function writeBox(it) {
  var rub = it ? parseJsonField(it.rubric_json, {}) : {};
  return '<label>Bài viết của bạn</label><textarea id="wrText" style="min-height:220px" oninput="wcount(this,\'wrCount\')" placeholder="Schreiben Sie hier…"></textarea>' +
    '<div class="row"><span class="small muted" id="wrCount">0 từ</span>' + (rub.min_words ? '<span class="small muted">· yêu cầu ' + rub.min_words + (rub.max_words ? '–' + rub.max_words : '+') + ' từ</span>' : '') +
    '<span class="spacer"></span><button class="btn yellow" id="wrBtn" onclick="gradeWriting()">🤖 Chấm bài</button></div><div id="wrResult"></div>';
}
function gradeWriting() {
  var text = $('wrText').value, it = S.params.id === 'free' ? null : S.curPrompt;
  var b = $('wrBtn'); busy(b, true, 'AI đang chấm… (10–40 giây)');
  var payload = it ? { prompt_id: it.id, text: text } : { text: text, task: $('freeTask').value, level: S.level };
  call('aiGradeWriting', payload).then(function (r) {
    busy(b, false);
    if (!$('wrResult')) return;
    $('wrResult').innerHTML = renderAiResult(r.result, text) + '<p class="small muted">Còn ' + r.quota.left + '/' + r.quota.limit + ' lượt chấm hôm nay.</p>';
    $('wrResult').scrollIntoView({ behavior: 'smooth' });
  }).catch(function (e) { busy(b, false); errToast(e); });
}

/* ---------------------------- NÓI ---------------------------- */
function renderSpeakItem(d, id) {
  PAR = {};
  var it = d.items.filter(function (x) { return x.id === id; })[0];
  if (!it) { app.innerHTML = '<div class="card">Không tìm thấy đề.</div>'; return; }
  if (d.locked) { app.innerHTML = lockedBox(S.level); return; }
  app.innerHTML = split2(wsLeft(it, 'sprechen', d), '<div id="talk_s"></div>', 'fit-desk');
  setFit(window.innerWidth > 860);
  talkStart('talk_s', { prompt_id: it.id, title: it.title, prompt_de: it.prompt_de, role_play: parseJsonField(it.role_play_json, {}), medium: 'speak', level: it.level });
}

/* ---------------------------- HỘI THOẠI THEO LƯỢT (dùng chung cho Nói, Viết, Luyện thi) ----------------------------
 * cfg: { prompt_id, title, prompt_de, role_play, medium: 'speak'|'write', level, compact }
 * Hai chiều: 'ai_asks' (giám khảo hỏi, bạn trả lời) | 'user_asks' (bạn hỏi, giám khảo trả lời) */
var TALKS = {};
function stopAllTalk() { Object.keys(TALKS).forEach(function (k) { stopRec(k); }); stopSpeak(); }
function talkStart(box, cfg, onGraded) {
  TALKS[box] = { cfg: cfg, onGraded: onGraded, history: [], conf: [], started: false, dir: 'ai_asks' };
  var w = cfg.medium === 'write';
  setHtml(box, '<div class="talk-start card"><h3 style="margin-top:0">' + (w ? '💬 Trao đổi viết với giám khảo AI' : '🎙️ Nói với giám khảo AI') + '</h3>' +
    '<p class="small muted">Chọn cách luyện. Mọi câu trả lời được ghi lại; bấm “Kết thúc & chấm” để giám khảo chấm điểm từng câu và góp ý.</p>' +
    '<label class="radio"><input type="radio" name="dir_' + box + '" value="ai_asks" checked> <b>Giám khảo hỏi – bạn trả lời</b><div class="small muted">Giám khảo lần lượt hỏi theo đề, bạn ' + (w ? 'viết' : 'nói') + ' câu trả lời.</div></label>' +
    '<label class="radio"><input type="radio" name="dir_' + box + '" value="user_asks"> <b>Bạn hỏi – giám khảo trả lời</b><div class="small muted">Bạn đặt câu hỏi về tình huống, giám khảo trả lời. AI chấm cách bạn đặt câu hỏi.</div></label>' +
    '<button class="btn" style="margin-top:10px" onclick="talkBegin(\'' + box + '\')">Bắt đầu</button></div>');
}
function talkBegin(box) {
  var T = TALKS[box], c = T.cfg;
  var r = document.querySelector('input[name="dir_' + box + '"]:checked'); T.dir = r ? r.value : 'ai_asks';
  var rp = c.role_play || {};
  var opening, hint;
  if (T.dir === 'user_asks') { opening = 'Sie sind dran: Stellen Sie mir bitte Fragen zum Thema „' + (c.title || 'Aufgabe') + '“.'; hint = 'Đến lượt bạn: hãy đặt câu hỏi cho tôi về chủ đề này.'; }
  else if (rp.opening_de && c.medium !== 'write') { opening = rp.opening_de; hint = rp.opening_vi || ''; }
  else { opening = c.medium === 'write' ? 'Guten Tag! Wir beginnen. Bitte antworten Sie schriftlich: Worum geht es in Ihrer Aufgabe und was möchten Sie zuerst schreiben?' : 'Hallo! Wollen wir anfangen? Erzählen Sie mir bitte zuerst etwas zum Thema.'; hint = c.medium === 'write' ? 'Chào bạn! Bắt đầu nhé. Hãy trả lời bằng chữ: đề bài nói về gì và bạn muốn viết gì trước?' : 'Xin chào! Bắt đầu nhé? Hãy kể đôi điều về chủ đề trước.'; }
  T.history = [{ role: 'assistant', text: opening, hint: hint }];
  T.started = true;
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  var speakMode = c.medium !== 'write';
  setHtml(box, '<div class="talk"><div class="row small"><span class="chip">' + (T.dir === 'user_asks' ? 'Bạn hỏi – giám khảo trả lời' : 'Giám khảo hỏi – bạn trả lời') + '</span><span class="spacer"></span>' +
    (speakMode ? '<label style="margin:0;font-weight:400"><input type="checkbox" id="auto_' + box + '" checked> Tự đọc câu của giám khảo</label>' : '') +
    '<button class="btn ghost sm" onclick="talkStart(\'' + box + '\',TALKS[\'' + box + '\'].cfg,TALKS[\'' + box + '\'].onGraded)">↺ Làm lại</button></div>' +
    '<div class="chat" id="chat_' + box + '"></div>' +
    '<div class="talk-in">' + (speakMode && SR ? '<button class="mic" id="mic_' + box + '" onclick="toggleRec(\'' + box + '\')" title="Bấm để nói">🎙️</button>' : '') +
    (speakMode ? '<input type="text" id="in_' + box + '" placeholder="Nói vào micro hoặc gõ câu ' + (T.dir === 'user_asks' ? 'hỏi' : 'trả lời') + ' bằng tiếng Đức…" onkeydown="if(event.key===\'Enter\')sendTalk(\'' + box + '\')">'
      : '<textarea id="in_' + box + '" style="min-height:70px" placeholder="Viết câu ' + (T.dir === 'user_asks' ? 'hỏi' : 'trả lời') + ' bằng tiếng Đức… (Ctrl+Enter để gửi)" onkeydown="if(event.key===\'Enter\'&&(event.ctrlKey||event.metaKey))sendTalk(\'' + box + '\')"></textarea>') +
    '<button class="btn" id="send_' + box + '" onclick="sendTalk(\'' + box + '\')">Gửi</button></div>' +
    (speakMode && !SR ? '<div class="small muted">Trình duyệt này không nhận giọng nói (dùng Chrome hoặc Edge), bạn có thể gõ phím.</div>' : '') +
    '<div class="row" style="margin-top:8px"><span class="small muted" id="q_' + box + '"></span><span class="spacer"></span><span class="small muted" id="n_' + box + '">0 câu đã ghi</span>' +
    '<button class="btn yellow" id="grade_' + box + '" onclick="gradeTalk(\'' + box + '\')">Kết thúc & chấm điểm</button></div><div id="res_' + box + '"></div></div>');
  renderChat(box);
  if (speakMode) speak(opening, 0.95, 1);
}
function renderChat(box) {
  var T = TALKS[box], el = $('chat_' + box); if (!el) return;
  el.innerHTML = T.history.map(function (m) {
    return '<div class="msg ' + (m.role === 'assistant' ? 'ai' : 'me') + '">' + esc(m.text).replace(/\n/g, '<br>') + (m.role === 'assistant' ? ' ' + speakBtn(m.text) + (m.hint ? '<div class="hint">' + trBox(m.hint, true) + '</div>' : '') : '') + '</div>';
  }).join('');
  el.scrollTop = 1e6;
  setHtml('n_' + box, T.history.filter(function (m) { return m.role === 'user'; }).length + ' câu đã ghi');
}
function toggleRec(box) { if (TALKS[box].recOn) stopRec(box); else startRec(box); }
function startRec(box) {
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition, T = TALKS[box];
  if (!SR) return;
  stopSpeak();
  var rec = new SR();
  rec.lang = 'de-DE'; rec.interimResults = true; rec.continuous = false; rec.maxAlternatives = 1;
  var finalText = '';
  rec.onresult = function (ev) {
    var interim = '';
    for (var i = ev.resultIndex; i < ev.results.length; i++) {
      var r = ev.results[i];
      if (r.isFinal) { finalText += r[0].transcript + ' '; if (r[0].confidence) T.conf.push(r[0].confidence); }
      else interim += r[0].transcript;
    }
    var inp = $('in_' + box); if (inp) inp.value = (finalText + interim).trim();
  };
  rec.onerror = function (ev) {
    stopRec(box);
    if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') toast('Trình duyệt chặn micro. Hãy cho phép micro, hoặc gõ phím để trả lời.', 'err');
    else if (ev.error !== 'no-speech' && ev.error !== 'aborted') toast('Lỗi nhận giọng nói: ' + ev.error, 'err');
  };
  rec.onend = function () { T.recOn = false; var b = $('mic_' + box); if (b) b.classList.remove('rec'); if (finalText.trim()) sendTalk(box); };
  try { rec.start(); T.rec = rec; T.recOn = true; $('mic_' + box).classList.add('rec'); } catch (e) { toast('Không bật được micro: ' + e.message, 'err'); }
}
function stopRec(box) { var T = TALKS[box]; if (T && T.rec) { try { T.rec.stop(); } catch (e) { } T.recOn = false; var b = $('mic_' + box); if (b) b.classList.remove('rec'); } }
function sendTalk(box) {
  var T = TALKS[box], inp = $('in_' + box); if (!inp) return;
  var t = inp.value.trim();
  if (!t || T.sending) return;
  T.sending = true;
  T.history.push({ role: 'user', text: t });
  inp.value = ''; renderChat(box);
  var b = $('send_' + box); busy(b, true, '…');
  call('aiSpeakingTurn', { prompt_id: T.cfg.prompt_id, direction: T.dir, medium: T.cfg.medium, history: T.history.map(function (m) { return { role: m.role, text: m.text }; }) })
    .then(function (r) {
      T.sending = false; busy(b, false);
      if (!$('chat_' + box)) return;
      T.history.push({ role: 'assistant', text: r.reply_de, hint: r.hint_vi });
      renderChat(box);
      setHtml('q_' + box, 'Còn ' + r.quota.left + '/' + r.quota.limit + ' lượt đối thoại hôm nay');
      var au = $('auto_' + box); if (au && au.checked) speak(r.reply_de, 0.95, 1);
    }).catch(function (e) { T.sending = false; busy(b, false); T.history.pop(); renderChat(box); inp.value = t; errToast(e); });
}
function gradeTalk(box) {
  var T = TALKS[box];
  stopRec(box); stopSpeak();
  var b = $('grade_' + box); busy(b, true, 'AI đang chấm…');
  var avg = T.conf.length ? T.conf.reduce(function (a, c) { return a + c; }, 0) / T.conf.length : 0;
  var userText = T.history.filter(function (m) { return m.role === 'user'; }).map(function (m) { return m.text; }).join('\n');
  call('aiGradeSpeaking', { prompt_id: T.cfg.prompt_id, direction: T.dir, medium: T.cfg.medium, history: T.history.map(function (m) { return { role: m.role, text: m.text }; }), avg_confidence: avg })
    .then(function (r) {
      busy(b, false);
      if (!$('res_' + box)) return;
      if (T.onGraded) T.onGraded(r.result.score_total);
      $('res_' + box).innerHTML = renderTurns(r.result.turns) + renderAiResult(r.result, userText) +
        '<p class="small muted">' + (T.cfg.medium === 'write' ? '' : 'Lưu ý: điểm phát âm chỉ là ước lượng dựa trên nhận giọng nói của trình duyệt' + (avg ? ' (độ tin cậy trung bình ' + Math.round(avg * 100) + '%)' : '') + '. ') + 'Còn ' + r.quota.left + '/' + r.quota.limit + ' lượt chấm hôm nay.</p>';
      $('res_' + box).scrollIntoView({ behavior: 'smooth' });
    }).catch(function (e) { busy(b, false); errToast(e); });
}
/* Bảng chấm từng câu trả lời */
function renderTurns(turns) {
  if (!turns || !turns.length) return '';
  var V = { ok: ['✓ Đúng', 'ok'], partial: ['≈ Tạm được', 'warn'], wrong: ['✗ Chưa đúng', 'bad'] };
  return '<div class="card" style="margin-top:14px"><h3>📝 Chấm từng câu trả lời</h3><div class="table-scroll"><table class="list"><tr><th>#</th><th>Câu hỏi / lời giám khảo</th><th>Bạn trả lời</th><th>Đánh giá</th><th>Sửa & góp ý</th></tr>' +
    turns.map(function (t, i) {
      var v = V[t.verdict] || V.partial;
      return '<tr><td>' + (i + 1) + '</td><td class="small">' + esc(t.question) + '</td><td>' + esc(t.answer) + '</td><td><span class="chip ' + v[1] + '">' + v[0] + '</span></td><td>' + (t.correction ? '<b>' + esc(t.correction) + '</b>' : '') + '<div class="small muted">' + esc(t.comment_vi || '') + '</div></td></tr>';
    }).join('') + '</table></div></div>';
}

/* ---------------------------- TRỢ LÝ AI ---------------------------- */
var AICHAT = { guide: [], tutor: [] };
var AILINKS = [];
function viewAi(p) {
  p = p || {};
  if (p.tab === 'schreiben' || p.tab === 'sprechen') return go(p.tab, p.id ? { id: p.id } : {});
  var tab = p.tab || 'guide';
  app.innerHTML = '<div class="row"><h1 style="margin:0">🤖 Trợ lý AI</h1><span class="spacer"></span>' + levelPills(S.level, 'aiLevel') + '</div>' +
    '<div class="tabs" style="margin-top:14px"><button class="' + (tab === 'guide' ? 'on' : '') + '" onclick="go(\'ai\',{tab:\'guide\'})">🧭 Nên học gì?</button>' +
    '<button class="' + (tab === 'tutor' ? 'on' : '') + '" onclick="go(\'ai\',{tab:\'tutor\'})">💬 Hỏi từ vựng & ngữ pháp</button>' +
    '<button class="' + (tab === 'history' ? 'on' : '') + '" onclick="go(\'ai\',{tab:\'history\'})">🕘 Lịch sử chấm</button></div><div id="aiBody"></div>' +
    '<div class="grid g2" style="margin-top:18px"><div class="card click" onclick="go(\'sprechen\')"><div class="tile"><div class="ic">🎙️</div><div><h3 style="margin:0">Luyện nói với giám khảo AI</h3><div class="small muted">Giám khảo hỏi – bạn trả lời, hoặc ngược lại; chấm từng câu</div></div></div></div>' +
    '<div class="card click" onclick="go(\'schreiben\')"><div class="tile"><div class="ic">✍️</div><div><h3 style="margin:0">Luyện viết với giám khảo AI</h3><div class="small muted">Chấm bài viết, gạch chân lỗi, bài mẫu</div></div></div></div></div>';
  if (tab === 'history') return aiHistory();
  aiChatView(tab, p.q);
}
function aiLevel(lv) { setLevel(lv); viewAi({ tab: S.params.tab }); }
function aiChatView(mode, q) {
  var sugg = mode === 'guide'
    ? ['Tôi mới bắt đầu, nên học gì trước?', 'Tôi cần thi B1 trong 3 tháng, lên lộ trình giúp tôi', 'Kỹ năng nào của tôi đang yếu và nên luyện ở đâu?', 'Tôi muốn luyện nói, bắt đầu từ đâu?']
    : ['Khi nào dùng der, die, das?', 'Phân biệt Dativ và Akkusativ', 'Khác nhau giữa wenn và als?', 'Sửa câu: Ich habe gestern nach Hause gegangen.'];
  $('aiBody').innerHTML = '<p class="muted">' + (mode === 'guide'
    ? 'Cho trợ lý biết bạn cần gì (mục tiêu, thời gian, kỹ năng yếu…), trợ lý gợi ý nên học gì và mở đúng mục trên trang.'
    : 'Hỏi bất kỳ điều gì về từ vựng, ngữ pháp, cách dùng từ, hoặc dán câu tiếng Đức để được sửa và giải thích.') + '</p>' +
    '<div class="chat ai-chat" id="aiChat"></div>' +
    '<div class="row" id="aiSugg" style="margin-top:8px">' + sugg.map(function (s) { return '<button class="btn sm light" onclick="aiAsk(' + jsq(s) + ')">' + esc(s) + '</button>'; }).join('') + '</div>' +
    '<div class="talk-in" style="margin-top:10px"><textarea id="aiIn" style="min-height:56px" placeholder="Nhập câu hỏi… (Enter để gửi, Shift+Enter xuống dòng)" onkeydown="if(event.key===\'Enter\'&&!event.shiftKey){event.preventDefault();aiAsk()}"></textarea><button class="btn" id="aiSend" onclick="aiAsk()">Gửi</button></div>' +
    '<div class="row small"><span class="muted" id="aiQuota"></span><span class="spacer"></span><button class="btn ghost sm" onclick="AICHAT[S.params.tab||\'guide\']=[];aiRenderChat()">Xóa hội thoại</button></div>';
  AICHAT.mode = mode;
  aiRenderChat();
  if (q) { aiAsk(q); }
}
function mdLite(t) {
  return esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/^- (.*)$/gm, '• $1').replace(/\n/g, '<br>');
}
function aiRenderChat() {
  var el = $('aiChat'); if (!el) return;
  var h = AICHAT[AICHAT.mode] || [];
  el.innerHTML = h.length ? h.map(function (m) {
    if (m.role === 'user') return '<div class="msg me">' + esc(m.text).replace(/\n/g, '<br>') + '</div>';
    var links = (m.links || []).filter(function (l) { return l && ROUTES[l.route]; });
    return '<div class="msg ai">' + mdLite(m.text) + (links.length ? '<div class="row" style="margin-top:8px">' + links.map(function (l) {
      AILINKS.push(l); return '<button class="btn sm yellow" onclick="aiGo(' + (AILINKS.length - 1) + ')">➜ ' + esc(l.label) + '</button>';
    }).join('') + '</div>' : '') + '</div>';
  }).join('') : '<div class="muted small" style="text-align:center;padding:20px">Chưa có tin nhắn. Hãy đặt câu hỏi hoặc chọn một gợi ý bên dưới.</div>';
  el.scrollTop = 1e6;
}
function aiGo(i) {
  var l = AILINKS[i]; if (!l) return;
  var p = l.params || {};
  if (p.level && LEVELS.indexOf(String(p.level).toUpperCase()) >= 0) setLevel(String(p.level).toUpperCase());
  var safe = {}; ['tab', 'id', 'mode', 'topic', 'tense', 'level', 'q'].forEach(function (k) { if (p[k] !== undefined) safe[k] = String(p[k]); });
  if (ROUTES[l.route]) go(l.route, safe);
}
function aiAsk(text) {
  var inp = $('aiIn'); var t = String(text || (inp ? inp.value : '')).trim();
  if (!t || AICHAT.sending) return;
  var mode = AICHAT.mode, h = AICHAT[mode];
  h.push({ role: 'user', text: t }); if (inp) inp.value = '';
  h.push({ role: 'assistant', text: '…' }); aiRenderChat();
  AICHAT.sending = true; var b = $('aiSend'); busy(b, true, '…');
  call('aiAssistant', { mode: mode, level: S.level, history: h.slice(0, -1).map(function (m) { return { role: m.role, text: m.text }; }) }).then(function (r) {
    AICHAT.sending = false; busy(b, false);
    h[h.length - 1] = { role: 'assistant', text: r.reply, links: r.links };
    aiRenderChat(); setHtml('aiQuota', 'Còn ' + r.quota.left + '/' + r.quota.limit + ' lượt hỏi AI hôm nay');
  }).catch(function (e) { AICHAT.sending = false; busy(b, false); h.pop(); h.pop(); aiRenderChat(); if (inp) inp.value = t; errToast(e); });
}

/* Tô lỗi trong bài làm: tìm từng đoạn lỗi (errors[].text) trong văn bản gốc */
function highlightErrors(text, errors) {
  var ranges = [];
  (errors || []).forEach(function (er, n) {
    var t = String(er.text || '').trim(); if (!t) return;
    var from = 0, idx;
    while ((idx = text.indexOf(t, from)) >= 0) {
      var overlap = ranges.some(function (r) { return idx < r.e && idx + t.length > r.s; });
      if (!overlap) { ranges.push({ s: idx, e: idx + t.length, er: er, n: n + 1 }); break; }
      from = idx + 1;
    }
  });
  ranges.sort(function (a, b) { return a.s - b.s; });
  var out = '', pos = 0;
  ranges.forEach(function (r) {
    out += esc(text.substring(pos, r.s));
    var tip = (r.er.correction ? '→ ' + r.er.correction + '. ' : '') + (r.er.explain_vi || '');
    out += '<span class="' + (r.er.severity === 'minor' ? 'err-minor' : 'err-major') + '" title="' + esc(tip) + '">' + esc(text.substring(r.s, r.e)) + '<sup>' + r.n + '</sup></span>';
    pos = r.e;
  });
  return out + esc(text.substring(pos));
}
function renderAiResult(res, text) {
  var crit = res.criteria || [];
  return '<div class="card" style="margin-top:16px"><div class="row" style="align-items:flex-start"><div class="score-ring" style="--p:' + (res.score_total || 0) + '"><span>' + (res.score_total || 0) + '</span></div>' +
    '<div style="flex:1;min-width:240px"><h3>Nhận xét chung</h3><p>' + esc(res.overall_vi || '') + '</p>' +
    crit.map(function (c) {
      var max = crit.length === 5 ? 20 : 25;
      return '<div class="crit"><div class="row small"><b>' + esc(c.name) + '</b><span class="spacer"></span>' + (c.score || 0) + '/' + max + '</div><div class="bar"><div style="width:' + Math.min(100, (c.score || 0) * 100 / max) + '%"></div></div><div class="small muted">' + esc(c.comment_vi || '') + '</div></div>';
    }).join('') + '</div></div>' +
    (text ? '<h3 style="margin-top:16px">Bài làm (rê chuột vào chỗ gạch chân để xem gợi ý)</h3><div class="reader" style="font-size:16px">' + highlightErrors(text, res.errors) + '</div>' : '') +
    (res.errors && res.errors.length ? '<h3 style="margin-top:16px">Danh sách lỗi</h3><table class="list"><tr><th>#</th><th>Lỗi</th><th>Sửa</th><th>Giải thích</th></tr>' +
      res.errors.map(function (e, i) { return '<tr><td>' + (i + 1) + '</td><td><span class="' + (e.severity === 'minor' ? 'err-minor' : 'err-major') + '">' + esc(e.text) + '</span></td><td><b>' + esc(e.correction) + '</b></td><td class="small">' + esc(e.explain_vi) + '</td></tr>'; }).join('') + '</table>' : '') +
    (res.better_phrases && res.better_phrases.length ? '<h3 style="margin-top:16px">Cách nói hay hơn</h3><ul>' + res.better_phrases.map(function (b) { return '<li>' + esc(b.from) + ' → <b>' + esc(b.to) + '</b></li>'; }).join('') + '</ul>' : '') +
    (res.pronunciation_tips_vi ? '<h3 style="margin-top:16px">Mẹo phát âm</h3><p>' + esc(res.pronunciation_tips_vi) + '</p>' : '') +
    (res.corrected_text ? '<details style="margin-top:12px"><summary><b>Bài đã sửa</b></summary><p style="white-space:pre-wrap">' + esc(res.corrected_text) + '</p></details>' : '') +
    (res.sample_answer ? '<details style="margin-top:8px"><summary><b>Bài mẫu band cao (AI)</b></summary><p style="white-space:pre-wrap">' + esc(res.sample_answer) + '</p>' + speakBtn(res.sample_answer) + trBox(res.sample_answer_vi, true) + '</details>' : '') + '</div>';
}

/* ---------------------------- LỊCH SỬ ---------------------------- */
function aiHistory() {
  loading($('aiBody'));
  call('aiHistory').then(function (d) {
    S.aiLogs = d.logs;
    if (!$('aiBody')) return;
    $('aiBody').innerHTML = (d.ready ? '' : '<div class="banner">⚠️ Giám khảo AI chưa được quản trị viên cấu hình API key.</div>') +
      '<div class="grid g2" style="margin:12px 0"><div class="card kpi"><span class="l">Lượt chấm còn lại hôm nay</span><span class="v">' + d.quota.grade.left + ' / ' + d.quota.grade.limit + '</span></div>' +
      '<div class="card kpi"><span class="l">Lượt đối thoại còn lại hôm nay</span><span class="v">' + d.quota.chat.left + ' / ' + d.quota.chat.limit + '</span></div></div>' +
      (d.logs.length ? '<table class="list"><tr><th>Ngày</th><th>Kỹ năng</th><th>Đề</th><th>Điểm</th><th></th></tr>' + d.logs.map(function (l, i) {
        return '<tr><td>' + fmtDate(l.created_at, true) + '</td><td>' + esc(l.skill) + '</td><td>' + esc(l.prompt_id || 'Tự do') + '</td><td><b>' + esc(l.ai_score) + '</b></td><td><button class="btn sm ghost" onclick="showAiLog(' + i + ')">Xem</button></td></tr>';
      }).join('') + '</table>' : '<div class="card empty">Bạn chưa nộp bài nào cho AI chấm.</div>');
  }).catch(function (e) { setHtml('aiBody', '<div class="card">' + esc(e.message) + '</div>'); });
}
function showAiLog(i) {
  var l = S.aiLogs[i];
  var sub = String(l.submission || '');
  var text = /^Kandidat: /m.test(sub) ? sub.split('\n').filter(function (x) { return x.indexOf('Kandidat: ') === 0; }).map(function (x) { return x.substr(10); }).join('\n') : sub;
  modal('<h2>' + esc(l.skill) + ' · ' + fmtDate(l.created_at, true) + '</h2>' + renderTurns((l.feedback || {}).turns) + renderAiResult(l.feedback || {}, text || ''), true);
}
