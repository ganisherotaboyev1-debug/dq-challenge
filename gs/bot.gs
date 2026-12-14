/**
 * Girlhood Challenge — IELTS Daily Challenge (@reportgirlsbot, group "Дарс қиламиз")
 * FULL VERSION: registration + mini app API + daily check, warnings, kicks, reports.
 * Replaces registration_bot.gs in the SAME Apps Script project (same Google Sheet).
 * Also add the file tasks_bank.gs to the project.
 *
 * Rules (agreed with G'anisher, 14 Dec 2026):
 *  - Task days Mon–Sat, Sunday off. Window 06:00–23:59 Tashkent.
 *  - Done = pass the 5-question quiz with >= 3 correct. 2 attempts per day, best counts.
 *  - 2 missed task days in a row -> warning DM. 3 in a row -> removed (ban). Rejoin only via /unban.
 *  - 2 self-serve freeze days per calendar month.
 *  - Days before a member registered (or before /unban) never count as missed.
 */

// ===== CONFIG =====
const BOT_TOKEN  = '__TOKEN__';
const ADMIN_ID   = 8235128962;
const WEBAPP_URL = 'PASTE_YOUR_/exec_URL_HERE';          // Apps Script web app URL
const APP_URL    = 'PASTE_YOUR_MINI_APP_URL_HERE';       // where index.html is hosted (https://...)
const TZ = 'Asia/Tashkent';
const PASS_MARK = 3, ATTEMPTS = 2, FREEZES_PER_MONTH = 2, WARN_AT = 2, KICK_AT = 3;
const OPEN_HOUR = 6;
// ==================

const MEMBERS = 'Members', RESULTS = 'Results', FREEZES = 'Freezes', TASKS = 'Tasks';
const HEAD = ['user_id','first_name','last_name','username','registered_at',
              'current_band','target_band','in_group','status','freezes_used','notes','counts_from'];
const C = { id:0, first:1, last:2, user:3, reg:4, cur:5, tgt:6, ingroup:7, status:8, notes:10, from:11 };
const CUR_OPTS = ['4.0 dan past','4.0–5.0','5.5–6.0','6.5+','Hali topshirmaganman'];
const TGT_OPTS = ['5.5','6.0','6.5','7.0','7.5+'];
const SKILL_NAME = { vocab:'Vocabulary', reading:'Reading', grammar:'Grammar', listening:'Listening', colloc:'Collocations', review:'Mixed review' };

const RULES =
  '📌 <b>Challenge qoidalari</b>\n\n' +
  '• Har kuni (Dush–Shanba) mini appda 5 savollik test\n' +
  '• 06:00 da ochiladi, 23:59 da yopiladi (Toshkent vaqti)\n' +
  '• Yakshanba dam olish kuni\n' +
  '• O\'tish uchun kamida 3/5, kuniga 2 ta urinish\n' +
  '• Ketma-ket 2 kun o\'tkazib yuborsangiz: ogohlantirish\n' +
  '• Ketma-ket 3 kun: guruhdan chiqarilasiz\n' +
  '• Oyiga 2 ta "muzlatish" kuni (kasallik, safar)\n' +
  '• Chiqarilganlar faqat admin ruxsati bilan qaytadi';

// ================= ENTRY POINTS =================
function doPost(e) {
  let body;
  try { body = JSON.parse(e.postData.contents); } catch (err) { return done_(); }

  // Mini app API call
  if (body && body.action) {
    let out;
    try { out = api(body); } catch (err) { console.error(err && err.stack || err); out = { ok:false, error:'server' }; }
    return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
  }

  // Telegram update
  try {
    const cache = CacheService.getScriptCache();
    if (cache.get('u' + body.update_id)) return done_();
    cache.put('u' + body.update_id, '1', 21600);
    route_(body);
  } catch (err) { console.error(err && err.stack || err); }
  return done_();
}
// HtmlService (not ContentService) avoids Telegram's 302 webhook error.
function done_() { return HtmlService.createHtmlOutput('OK'); }

// ================= TELEGRAM UPDATES =================
function route_(u) {
  if (u.my_chat_member) return onBotStatus_(u.my_chat_member);
  if (u.callback_query) return onButton_(u.callback_query);
  const m = u.message;
  if (!m) return;
  const t = m.chat.type;
  if (t === 'group' || t === 'supergroup') return onGroupMessage_(m);
  if (t === 'private') return onPrivate_(m);
}

function onBotStatus_(cm) {
  const chat = cm.chat;
  if (chat.type !== 'group' && chat.type !== 'supergroup') return;
  const st = cm.new_chat_member.status;
  if (st === 'administrator') {
    props_().setProperty('GROUP_ID', String(chat.id));
    props_().setProperty('GROUP_TITLE', chat.title || '');
    send_(ADMIN_ID, '✅ Bot "' + esc_(chat.title) + '" guruhida admin bo\'ldi.\n' +
      (cm.new_chat_member.can_restrict_members ? 'Bloklash huquqi bor ✅'
        : '⚠️ "Ban users" huquqini yoqing, aks holda bot hech kimni chiqara olmaydi.'));
  } else if (st === 'member') {
    send_(ADMIN_ID, 'ℹ️ Bot guruhga qo\'shildi, lekin admin emas. Admin qiling va "Ban users" huquqini bering.');
  }
}

function onGroupMessage_(m) {
  if (!props_().getProperty('GROUP_ID')) {
    props_().setProperty('GROUP_ID', String(m.chat.id));
    props_().setProperty('GROUP_TITLE', m.chat.title || '');
  }
}

function onPrivate_(m) {
  const text = (m.text || '').trim();
  const uid = m.from.id;
  if (uid === ADMIN_ID && text.charAt(0) === '/') { if (adminCmd_(text)) return; }
  if (text.indexOf('/start') === 0 || text === '/reg') return register_(m.from, true);
  if (text === '/app') return send_(uid, 'Mini appni oching 👇', appKb_());
  if (text === '/rules') return send_(uid, RULES);
  send_(uid, 'Buyruqlar: /start, /app, /rules');
}

function adminCmd_(text) {
  const [cmd, arg] = text.split(/\s+/);
  if (cmd === '/stats') { send_(ADMIN_ID, stats_()); return true; }
  if (cmd === '/sheet') { send_(ADMIN_ID, SpreadsheetApp.getActiveSpreadsheet().getUrl()); return true; }
  if (cmd === '/begin') {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(arg || '')) { send_(ADMIN_ID, 'Format: /begin 2026-12-21'); return true; }
    if (weekday_(arg) === 0) { send_(ADMIN_ID, 'Yakshanba bo\'lmasin, Dushanba tavsiya qilinadi.'); return true; }
    props_().setProperty('START_DATE', arg);
    seedTasks();
    send_(ADMIN_ID, '✅ 1-kun: ' + arg + '. Topshiriqlar "Tasks" varag\'ida. Triggerlar o\'rnatilganini tekshiring (installTriggers).');
    return true;
  }
  if (cmd === '/unban') { send_(ADMIN_ID, unban_(arg)); return true; }
  if (cmd === '/report') { weeklyReport(); return true; }
  return false;
}

function register_(from, reply) {
  const sh = sheet_(MEMBERS, HEAD);
  let row = findRow_(sh, from.id);
  const inGroup = checkInGroup_(from.id);
  if (row) {
    sh.getRange(row, C.ingroup + 1).setValue(inGroup);
    if (reply) send_(from.id, '✅ Siz ro\'yxatdasiz, ' + esc_(from.first_name) + '!\n\n' + RULES, appKb_());
    return row;
  }
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    row = findRow_(sh, from.id);
    if (!row) {
      const today = today_();
      sh.appendRow([from.id, from.first_name || '', from.last_name || '', from.username ? '@' + from.username : '',
        Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm'), '', '', inGroup, 'active', 0, '', today]);
      row = sh.getLastRow();
    }
  } finally { lock.releaseLock(); }
  if (reply) {
    let msg = '🎉 Ro\'yxatdan o\'tdingiz, ' + esc_(from.first_name) + '!\n\nHozirgi IELTS darajangiz qanday?';
    if (inGroup === 'no') msg = '⚠️ Siz hali "Дарс қиламиз" guruhida emassiz.\n\n' + msg;
    send_(from.id, msg, kb_(CUR_OPTS, 'c'));
  }
  const n = sh.getLastRow() - 1;
  if (n % 10 === 0) send_(ADMIN_ID, '📈 Ro\'yxatdan o\'tganlar: ' + n);
  return row;
}

function onButton_(q) {
  const uid = q.from.id;
  const parts = String(q.data).split(':');
  const sh = sheet_(MEMBERS, HEAD);
  const row = findRow_(sh, uid);
  api_('answerCallbackQuery', { callback_query_id: q.id });
  if (!row) return send_(uid, 'Avval /start ni bosing.');
  if (parts[0] === 'c') {
    sh.getRange(row, C.cur + 1).setValue(CUR_OPTS[+parts[1]]);
    edit_(q, 'Hozirgi daraja: <b>' + CUR_OPTS[+parts[1]] + '</b>\n\nMaqsad qilgan balingiz?', kb_(TGT_OPTS, 't'));
  } else if (parts[0] === 't') {
    sh.getRange(row, C.tgt + 1).setValue(TGT_OPTS[+parts[1]]);
    edit_(q, 'Maqsad: <b>' + TGT_OPTS[+parts[1]] + '</b> 🎯');
    send_(uid, RULES, appKb_());
  }
}

// ================= MINI APP API =================
function api(body) {
  const user = verifyInit_(body.initData || '');
  if (!user) return { ok:false, error:'auth' };
  const a = body.action;
  if (a === 'state')  return state_(user);
  if (a === 'task')   return task_(user);
  if (a === 'submit') return submit_(user, body.answers || []);
  if (a === 'freeze') return freeze_(user);
  return { ok:false, error:'action' };
}

function verifyInit_(initData) {
  if (!initData) return null;
  const params = {};
  initData.split('&').forEach(p => {
    const i = p.indexOf('=');
    if (i > 0) params[decodeURIComponent(p.slice(0, i))] = decodeURIComponent(p.slice(i + 1));
  });
  const hash = params.hash; delete params.hash;
  if (!hash) return null;
  const dcs = Object.keys(params).sort().map(k => k + '=' + params[k]).join('\n');
  const secret = Utilities.computeHmacSha256Signature(Utilities.newBlob(BOT_TOKEN).getBytes(), Utilities.newBlob('WebAppData').getBytes());
  const sig = Utilities.computeHmacSha256Signature(Utilities.newBlob(dcs).getBytes(), secret);
  const hex = sig.map(b => ('0' + (b & 255).toString(16)).slice(-2)).join('');
  if (hex !== hash) return null;
  if (Date.now() / 1000 - Number(params.auth_date || 0) > 86400 * 2) return null;
  try { return JSON.parse(params.user); } catch (e) { return null; }
}

function state_(user) {
  const row = register_(user, false);
  const db = load_();
  const me = db.members[String(user.id)];
  const start = props_().getProperty('START_DATE') || '';
  const today = today_();
  const hour = +Utilities.formatDate(new Date(), TZ, 'H');
  const dayNo = start ? taskDayNumber(start, today) : 0;
  const task = dayNo ? getTask_(dayNo) : null;
  const myRes = db.results[String(user.id)] || {};
  const myFrz = db.freezes[String(user.id)] || {};
  const todayRes = myRes[today];

  // week view Mon..Sat
  const mon = addDays(today, -((weekday_(today) + 6) % 7));
  const week = [];
  for (let i = 0; i < 6; i++) {
    const d = addDays(mon, i);
    const n = start ? taskDayNumber(start, d) : 0;
    const r = myRes[d];
    let st = 'none';
    if (!n) st = 'none';
    else if (r && r.passed) st = 'passed';
    else if (myFrz[d]) st = 'freeze';
    else if (d > today) st = 'future';
    else if (d === today) st = r ? 'tried' : 'open';
    else st = d < me.from ? 'none' : 'missed';
    const t = n ? getTaskMeta_(n) : null;
    week.push({ date: d, label: ['Du','Se','Ch','Pa','Ju','Sh'][i], status: st, score: r ? r.best : null, skill: t ? t.skill : '' });
  }

  const month = today.slice(0, 7);
  const freezesUsed = Object.keys(myFrz).filter(d => d.slice(0, 7) === month).length;
  const board = leaderboard_(db, start, today);
  const myRank = board.findIndex(b => b.id === String(user.id)) + 1;

  return {
    ok: true,
    me: { id: user.id, name: user.first_name || '', status: me.status },
    start, today, dayNo, rest: !!start && dayNo === 0 && today >= start,
    open: !!dayNo && hour >= OPEN_HOUR,
    opensAt: OPEN_HOUR,
    task: task ? { skill: task.skill, skillName: SKILL_NAME[task.skill] || task.skill, title: task.title } : null,
    todayResult: todayRes ? { best: todayRes.best, attempts: todayRes.attempts, passed: todayRes.passed } : null,
    attemptsLeft: Math.max(0, ATTEMPTS - (todayRes ? todayRes.attempts : 0)),
    frozenToday: !!myFrz[today],
    stats: {
      streak: streakOf_(myRes, myFrz, start, today),
      passed: Object.keys(myRes).filter(d => myRes[d].passed).length,
      freezesLeft: Math.max(0, FREEZES_PER_MONTH - freezesUsed),
      rank: myRank || null,
      missedInRow: start ? missedInRow(me.from, start, addDays(today, -1), d => (myRes[d] && myRes[d].passed) || !!myFrz[d]) : 0
    },
    week,
    board: board.slice(0, 10).map(b => ({ name: b.name, passed: b.passed, streak: b.streak, me: b.id === String(user.id) })),
    passMark: PASS_MARK, total: 5
  };
}

function task_(user) {
  const s = gate_(user);
  if (s.error) return { ok:false, error:s.error };
  const t = getTask_(s.dayNo);
  return { ok:true, skill:t.skill, skillName:SKILL_NAME[t.skill] || t.skill, title:t.title, intro:t.intro || '',
    questions: t.questions.map(q => ({ q: q.q, options: q.options })) };
}

function submit_(user, answers) {
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const s = gate_(user);
    if (s.error) return { ok:false, error:s.error };
    const t = getTask_(s.dayNo);
    let score = 0;
    const review = t.questions.map((q, i) => {
      const ok = Number(answers[i]) === Number(q.a);
      if (ok) score++;
      return { q: q.q, your: answers[i], correct: q.a, options: q.options, why: q.why || '', ok };
    });
    const passed = score >= PASS_MARK;
    sheet_(RESULTS, ['date','day','user_id','score','total','passed','attempt','ts'])
      .appendRow([s.today, s.dayNo, user.id, score, t.questions.length, passed, s.attempts + 1,
        Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm:ss')]);
    const left = ATTEMPTS - s.attempts - 1;
    // Failed with a retry left: show only right/wrong, not the answer key.
    if (!passed && left > 0) review.forEach(x => { delete x.correct; delete x.why; });
    return { ok:true, score, total:t.questions.length, passed, attemptsLeft: left, review };
  } finally { lock.releaseLock(); }
}

function gate_(user) {
  const start = props_().getProperty('START_DATE');
  if (!start) return { error:'not_started' };
  const today = today_();
  const dayNo = taskDayNumber(start, today);
  if (!dayNo) return { error:'rest' };
  if (+Utilities.formatDate(new Date(), TZ, 'H') < OPEN_HOUR) return { error:'closed' };
  const db = load_();
  const me = db.members[String(user.id)];
  if (!me) return { error:'not_registered' };
  if (me.status !== 'active') return { error:'removed' };
  const r = (db.results[String(user.id)] || {})[today];
  if (r && r.passed) return { error:'done' };
  const attempts = r ? r.attempts : 0;
  if (attempts >= ATTEMPTS) return { error:'no_attempts' };
  return { today, dayNo, attempts };
}

function freeze_(user) {
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const start = props_().getProperty('START_DATE');
    const today = today_();
    if (!start || !taskDayNumber(start, today)) return { ok:false, error:'rest' };
    const db = load_();
    const id = String(user.id);
    const me = db.members[id];
    if (!me || me.status !== 'active') return { ok:false, error:'removed' };
    const r = (db.results[id] || {})[today];
    if (r && r.passed) return { ok:false, error:'done' };
    const f = db.freezes[id] || {};
    if (f[today]) return { ok:true, already:true };
    const used = Object.keys(f).filter(d => d.slice(0, 7) === today.slice(0, 7)).length;
    if (used >= FREEZES_PER_MONTH) return { ok:false, error:'no_freezes' };
    sheet_(FREEZES, ['date','user_id','ts']).appendRow([today, user.id, Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm')]);
    return { ok:true, freezesLeft: FREEZES_PER_MONTH - used - 1 };
  } finally { lock.releaseLock(); }
}

// ================= SCHEDULED JOBS =================
/** Run ONCE from the editor after /begin. Creates the 4 daily/weekly triggers. */
function installTriggers() {
  ScriptApp.getProjectTriggers().forEach(t => {
    if (['dailyCheck','morningPost','eveningReminder','weeklyReport'].indexOf(t.getHandlerFunction()) >= 0) ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('dailyCheck').timeBased().atHour(0).nearMinute(20).everyDays(1).inTimezone(TZ).create();
  ScriptApp.newTrigger('morningPost').timeBased().atHour(OPEN_HOUR).nearMinute(5).everyDays(1).inTimezone(TZ).create();
  ScriptApp.newTrigger('eveningReminder').timeBased().atHour(20).nearMinute(0).everyDays(1).inTimezone(TZ).create();
  ScriptApp.newTrigger('weeklyReport').timeBased().onWeekDay(ScriptApp.WeekDay.MONDAY).atHour(9).inTimezone(TZ).create();
  send_(ADMIN_ID, '⏰ Triggerlar o\'rnatildi: 00:20 tekshiruv, 06:05 guruhga post, 20:00 eslatma, Dushanba 09:00 hisobot.');
}

/** After midnight: checks yesterday, warns at 2 missed days, removes at 3. */
function dailyCheck() {
  const start = props_().getProperty('START_DATE');
  if (!start) return;
  const y = addDays(today_(), -1);
  if (!taskDayNumber(start, y)) return;               // yesterday was Sunday or before start
  const db = load_();
  const gid = props_().getProperty('GROUP_ID');
  const sh = sheet_(MEMBERS, HEAD);
  const warned = [], removed = [];
  let passedY = 0, active = 0;
  Object.keys(db.members).forEach(id => {
    const m = db.members[id];
    if (m.status !== 'active') return;
    active++;
    const res = db.results[id] || {}, frz = db.freezes[id] || {};
    if (res[y] && res[y].passed) passedY++;
    const miss = missedInRow(m.from, start, y, d => (res[d] && res[d].passed) || !!frz[d]);
    if (miss >= KICK_AT) {
      let ok = true;
      if (gid && m.ingroup !== 'no') { const r = api_('banChatMember', { chat_id: gid, user_id: Number(id) }); ok = r.ok; }
      if (ok) {
        sh.getRange(m.row, C.status + 1).setValue('removed');
        sh.getRange(m.row, C.notes + 1).setValue('removed ' + today_());
        send_(id, '😔 Siz ketma-ket ' + KICK_AT + ' kun topshiriqni bajarmadingiz va "Дарс қиламиз" guruhidan chiqarildingiz.\nQaytmoqchi bo\'lsangiz, adminga yozing.');
        removed.push(m.name + ' (' + id + ')');
      }
    } else if (miss === WARN_AT) {
      send_(id, '⚠️ ' + esc_(m.name) + ', siz ketma-ket ' + WARN_AT + ' kun topshiriqni o\'tkazib yubordingiz.\nBugun bajarmasangiz, ertaga guruhdan chiqarilasiz. Kasal bo\'lsangiz, mini appda "Muzlatish"ni bosing.', appKb_());
      warned.push(m.name);
    }
  });
  let msg = '📋 <b>' + y + ' natijasi</b>\nBajardi: ' + passedY + '/' + active +
            (active ? ' (' + Math.round(passedY * 100 / active) + '%)' : '') +
            '\n⚠️ Ogohlantirildi: ' + warned.length + (warned.length ? '\n' + warned.map(esc_).join(', ') : '') +
            '\n🚪 Chiqarildi: ' + removed.length + (removed.length ? '\n' + removed.map(esc_).join('\n') + '\nQaytarish: /unban ID' : '');
  send_(ADMIN_ID, msg);
}

function morningPost() {
  const start = props_().getProperty('START_DATE');
  const gid = props_().getProperty('GROUP_ID');
  if (!start || !gid) return;
  const n = taskDayNumber(start, today_());
  if (!n) return;
  const t = getTaskMeta_(n);
  send_(gid, '🌅 <b>' + n + '-kun topshirig\'i ochildi!</b>\n' + (SKILL_NAME[t.skill] || t.skill) + ': ' + esc_(t.title) +
    '\n\n⏳ 23:59 gacha. 5 savol, kamida 3 tasi to\'g\'ri bo\'lsin.',
    { inline_keyboard: [[{ text: '📲 Testni boshlash', url: 'https://t.me/reportgirlsbot?start=app' }]] });
}

function eveningReminder() {
  const start = props_().getProperty('START_DATE');
  if (!start) return;
  const today = today_();
  if (!taskDayNumber(start, today)) return;
  const db = load_();
  Object.keys(db.members).forEach(id => {
    const m = db.members[id];
    if (m.status !== 'active') return;
    const r = (db.results[id] || {})[today];
    if ((r && r.passed) || (db.freezes[id] || {})[today]) return;
    send_(id, '⏰ ' + esc_(m.name) + ', bugungi test hali bajarilmagan. 23:59 gacha vaqt bor!', appKb_());
    Utilities.sleep(60);
  });
}

function weeklyReport() {
  const start = props_().getProperty('START_DATE');
  if (!start) return send_(ADMIN_ID, 'Challenge hali boshlanmagan (/begin).');
  const db = load_();
  const today = today_();
  const days = [];
  for (let i = 1; i <= 7; i++) { const d = addDays(today, -i); if (taskDayNumber(start, d)) days.push(d); }
  const ids = Object.keys(db.members);
  const active = ids.filter(id => db.members[id].status === 'active');
  const removed = ids.filter(id => db.members[id].status === 'removed').length;
  let slots = 0, done = 0;
  active.forEach(id => days.forEach(d => {
    if (d < db.members[id].from) return;
    slots++;
    const r = (db.results[id] || {})[d];
    if (r && r.passed) done++;
  }));
  const rate = slots ? Math.round(done * 100 / slots) : 0;
  const core = active.filter(id => Object.keys(db.results[id] || {}).filter(d => db.results[id][d].passed).length >= 20).length;
  send_(ADMIN_ID, '📊 <b>Haftalik hisobot</b>\n' +
    'Faol a\'zolar: ' + active.length + '\nChiqarilgan: ' + removed +
    '\nO\'tgan hafta bajarilish: ' + rate + '% (maqsad 60%)' +
    '\n20+ topshiriq bajarganlar: ' + core + ' (30-kun maqsadi 40+)');
}

function unban_(id) {
  if (!/^\d+$/.test(id || '')) return 'Format: /unban 123456789';
  const gid = props_().getProperty('GROUP_ID');
  const sh = sheet_(MEMBERS, HEAD);
  const row = findRow_(sh, id);
  if (!row) return 'Bunday ID ro\'yxatda yo\'q.';
  if (gid) api_('unbanChatMember', { chat_id: gid, user_id: Number(id), only_if_banned: true });
  sh.getRange(row, C.status + 1).setValue('active');
  sh.getRange(row, C.from + 1).setValue(today_());
  let link = '';
  if (gid) { const r = api_('createChatInviteLink', { chat_id: gid, member_limit: 1 }); if (r.ok) link = r.result.invite_link; }
  send_(id, '✅ Admin sizga qaytishga ruxsat berdi.' + (link ? '\nGuruhga qayting: ' + link : '') + '\nHisob bugundan yangidan boshlanadi.', appKb_());
  return '✅ ' + id + ' qaytarildi' + (link ? ' va unga bir martalik havola yuborildi.' : '.');
}

// ================= DATA =================
function load_() {
  const ms = sheet_(MEMBERS, HEAD);
  const members = {};
  const mRows = ms.getLastRow() > 1 ? ms.getRange(2, 1, ms.getLastRow() - 1, HEAD.length).getValues() : [];
  mRows.forEach((r, i) => {
    const reg = String(r[C.reg]).slice(0, 10);
    members[String(r[C.id])] = {
      row: i + 2, name: r[C.first], status: r[C.status] || 'active', ingroup: r[C.ingroup],
      from: dateStr_(r[C.from]) || reg || today_()
    };
  });
  const results = {};
  const rs = sheet_(RESULTS, ['date','day','user_id','score','total','passed','attempt','ts']);
  if (rs.getLastRow() > 1) rs.getRange(2, 1, rs.getLastRow() - 1, 6).getValues().forEach(r => {
    const id = String(r[2]), d = dateStr_(r[0]);
    results[id] = results[id] || {};
    const cur = results[id][d] || { best: 0, attempts: 0, passed: false };
    cur.best = Math.max(cur.best, Number(r[3]));
    cur.attempts++;
    cur.passed = cur.passed || r[5] === true || r[5] === 'TRUE';
    results[id][d] = cur;
  });
  const freezes = {};
  const fs = sheet_(FREEZES, ['date','user_id','ts']);
  if (fs.getLastRow() > 1) fs.getRange(2, 1, fs.getLastRow() - 1, 2).getValues().forEach(r => {
    const id = String(r[1]);
    freezes[id] = freezes[id] || {};
    freezes[id][dateStr_(r[0])] = true;
  });
  return { members, results, freezes };
}

function leaderboard_(db, start, today) {
  return Object.keys(db.members).filter(id => db.members[id].status === 'active').map(id => {
    const res = db.results[id] || {};
    return { id, name: db.members[id].name, passed: Object.keys(res).filter(d => res[d].passed).length,
             streak: streakOf_(res, db.freezes[id] || {}, start, today) };
  }).filter(b => b.passed > 0).sort((a, b) => b.passed - a.passed || b.streak - a.streak);
}

function streakOf_(res, frz, start, today) {
  if (!start) return 0;
  let d = (res[today] && res[today].passed) ? today : addDays(today, -1);
  let s = 0;
  for (let guard = 0; guard < 400 && d >= start; guard++, d = addDays(d, -1)) {
    if (!taskDayNumber(start, d)) continue;
    if (res[d] && res[d].passed) s++;
    else if (frz[d]) continue;
    else break;
  }
  return s;
}

function getTaskMeta_(n) { const t = getTask_(n); return { skill: t.skill, title: t.title }; }
function getTask_(n) {
  const cache = CacheService.getScriptCache();
  const hit = cache.get('task' + n);
  if (hit) return JSON.parse(hit);
  const sh = sheet_(TASKS, ['day','skill','title','intro','questions_json']);
  if (sh.getLastRow() < 2) seedTasks();
  const rows = sh.getRange(2, 1, sh.getLastRow() - 1, 5).getValues().filter(r => r[0] !== '' && r[4]);
  const idx = ((n - 1) % rows.length);
  const r = rows.find(x => Number(x[0]) === n) || rows[idx];
  const t = { skill: String(r[1]), title: String(r[2]), intro: String(r[3] || ''), questions: JSON.parse(r[4]) };
  cache.put('task' + n, JSON.stringify(t), 600);
  return t;
}

/** Writes TASK_BANK (tasks_bank.gs) into the "Tasks" sheet if it is empty. Edit rows there to override a day. */
function seedTasks() {
  const sh = sheet_(TASKS, ['day','skill','title','intro','questions_json']);
  if (sh.getLastRow() > 1) return;
  const rows = TASK_BANK.map((t, i) => [i + 1, t.skill, t.title, t.intro || '', JSON.stringify(t.questions)]);
  sh.getRange(2, 1, rows.length, 5).setValues(rows);
  sh.setColumnWidth(5, 400);
}

// ================= DATE HELPERS (pure) =================
function addDays(s, n) { const d = new Date(s + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
function weekday_(s) { return new Date(s + 'T00:00:00Z').getUTCDay(); }   // 0 = Sunday
/** 1-based task-day index of date s (Mon–Sat from start). 0 for Sundays and dates before start. */
function taskDayNumber(start, s) {
  if (s < start || weekday_(s) === 0) return 0;
  const days = Math.round((new Date(s + 'T00:00:00Z') - new Date(start + 'T00:00:00Z')) / 86400000);
  const full = Math.floor(days / 7), rem = days % 7;
  let n = full * 6;
  for (let i = 0; i <= rem; i++) if (weekday_(addDays(start, full * 7 + i)) !== 0) n++;
  return n;
}
/** Consecutive missed task days ending at `upto`, not counting days before max(start, from). */
function missedInRow(from, start, upto, isCovered) {
  const floor = from > start ? from : start;
  let miss = 0;
  for (let d = upto, g = 0; d >= floor && g < 60; d = addDays(d, -1), g++) {
    if (!taskDayNumber(start, d)) continue;
    if (isCovered(d)) break;
    miss++;
  }
  return miss;
}
function today_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'); }
function dateStr_(v) {
  if (!v) return '';
  if (Object.prototype.toString.call(v) === '[object Date]') return Utilities.formatDate(v, TZ, 'yyyy-MM-dd');
  return String(v).slice(0, 10);
}

// ================= TELEGRAM HELPERS =================
function checkInGroup_(uid) {
  const gid = props_().getProperty('GROUP_ID');
  if (!gid) return 'unknown';
  const r = api_('getChatMember', { chat_id: gid, user_id: uid });
  if (!r.ok) return 'unknown';
  const s = r.result.status;
  return (s === 'member' || s === 'administrator' || s === 'creator' || (s === 'restricted' && r.result.is_member)) ? 'yes' : 'no';
}
function stats_() {
  const db = load_();
  const ids = Object.keys(db.members);
  const today = today_();
  const reg = sheet_(MEMBERS, HEAD);
  const regToday = reg.getLastRow() > 1 ? reg.getRange(2, C.reg + 1, reg.getLastRow() - 1, 1).getValues().filter(r => String(r[0]).indexOf(today) === 0).length : 0;
  const start = props_().getProperty('START_DATE');
  return '📊 <b>Holat</b>\nRo\'yxatda: ' + ids.length +
    '\nGuruhda: ' + ids.filter(id => db.members[id].ingroup === 'yes').length +
    '\nBugun ro\'yxatdan o\'tdi: ' + regToday +
    '\nFaol: ' + ids.filter(id => db.members[id].status === 'active').length +
    '\nChiqarilgan: ' + ids.filter(id => db.members[id].status === 'removed').length +
    '\n1-kun: ' + (start || 'belgilanmagan (/begin 2026-12-21)') +
    '\nGuruh: ' + (props_().getProperty('GROUP_ID') ? esc_(props_().getProperty('GROUP_TITLE')) + ' ✅' : 'aniqlanmagan ⚠️');
}
function sheet_(name, headers) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(name);
  if (!sh) { sh = ss.insertSheet(name); sh.appendRow(headers); sh.setFrozenRows(1); }
  else if (name === MEMBERS && sh.getLastColumn() < headers.length) sh.getRange(1, 1, 1, headers.length).setValues([headers]);
  return sh;
}
function findRow_(sh, uid) {
  const n = sh.getLastRow();
  if (n < 2) return 0;
  const ids = sh.getRange(2, 1, n - 1, 1).getValues();
  for (let i = 0; i < ids.length; i++) if (String(ids[i][0]) === String(uid)) return i + 2;
  return 0;
}
function appKb_() {
  if (APP_URL.indexOf('https://') !== 0) return undefined;
  return { inline_keyboard: [[{ text: '📚 Mini appni ochish', web_app: { url: APP_URL } }]] };
}
function kb_(opts, prefix) { return { inline_keyboard: opts.map((o, i) => [{ text: o, callback_data: prefix + ':' + i }]) }; }
function send_(chat, text, markup) {
  const p = { chat_id: chat, text: text, parse_mode: 'HTML', disable_web_page_preview: true };
  if (markup) p.reply_markup = markup;
  return api_('sendMessage', p);
}
function edit_(q, text, markup) {
  const p = { chat_id: q.message.chat.id, message_id: q.message.message_id, text: text, parse_mode: 'HTML' };
  if (markup) p.reply_markup = markup;
  return api_('editMessageText', p);
}
function api_(method, payload) {
  const r = UrlFetchApp.fetch('https://api.telegram.org/bot' + BOT_TOKEN + '/' + method, {
    method: 'post', contentType: 'application/json', payload: JSON.stringify(payload), muteHttpExceptions: true });
  try { return JSON.parse(r.getContentText()); } catch (e) { return { ok:false }; }
}
function props_() { return PropertiesService.getScriptProperties(); }
function esc_(s) { return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

// ================= RUN FROM EDITOR =================
/** Run after every new deployment URL. Connects webhook + menu button. */
function setup() {
  if (WEBAPP_URL.indexOf('https://') !== 0) throw new Error('Paste your /exec URL into WEBAPP_URL first.');
  sheet_(MEMBERS, HEAD);
  const r = api_('setWebhook', { url: WEBAPP_URL, drop_pending_updates: true,
    allowed_updates: ['message', 'callback_query', 'my_chat_member', 'chat_member'] });
  if (APP_URL.indexOf('https://') === 0)
    api_('setChatMenuButton', { menu_button: { type: 'web_app', text: 'Girlhood Challenge', web_app: { url: APP_URL } } });
  console.log(JSON.stringify(r));
  send_(ADMIN_ID, r.ok ? '✅ Bot ulandi.' + (APP_URL.indexOf('https://') === 0 ? ' Menyu tugmasi: Challenge.' : '') : '❌ Xato: ' + r.description);
}
function check() { console.log(JSON.stringify(api_('getWebhookInfo', {}))); }
