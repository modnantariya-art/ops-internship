'use strict';
/* OPS Internship System — frontend (ช่วงที่ 1) */
const $ = (s, r = document) => r.querySelector(s);
const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ROLE_TH = { admin: 'ทีมมาตรฐาน', exec: 'ผู้บริหาร', head: 'หัวหน้าหน่วยงาน', mentor: 'พี่เลี้ยง', student: 'นักศึกษา', hr: 'HR' };
const ROLES = ['admin', 'exec', 'head', 'mentor', 'student', 'hr'];
const MENU_TH = { tasks: 'งานของฉัน', dashboard: 'ภาพรวมผู้บริหาร', students: 'นักศึกษา / สรุปรายคน', int01: 'INT-01 ข้อมูลนักศึกษา',
  int02: 'INT-02 แผนและประเมิน', int03: 'INT-03 ปฐมนิเทศ', int04: 'INT-04 บันทึกและติดตาม', warnings: 'สัญญาณเตือน',
  calendar: 'ปฏิทิน (ช่วงที่ 2)', users: 'ผู้ใช้งาน', permissions: 'สิทธิ์การใช้งาน', setup: 'รุ่นและแม่แบบหัวข้อ', audit: 'คำขอแก้ไขและประวัติ' };
const LOCKED = ['users', 'permissions', 'setup', 'audit'];
const LV_TH = { none: 'ไม่เห็น', view: 'ดู', edit: 'แก้ไข' };
const LEVEL_TH = { 1: '1 ยังทำไม่ได้', 2: '2 ทำได้เมื่อมีคนช่วย', 3: '3 ทำได้เอง', 4: '4 ทำได้ดี / สอนต่อได้' };
const STUDENT_STATUS = ['รอเข้า', 'กำลังฝึก', 'จบแล้ว', 'ยุติการฝึก'];
const WARN_TYPES = ['ขาด / มาสาย', 'ไม่ส่งบันทึกรายสัปดาห์', 'ผลประเมินต่ำ', 'พฤติกรรม / ความปลอดภัย', 'สุขภาพ / เรื่องส่วนตัว', 'โครงการล่าช้า', 'อื่น ๆ'];
const TRACK = ['ตามแผน', 'ล่าช้าเล็กน้อย', 'มีปัญหา'];

let TOKEN = sessionStorage.getItem('ops_token') || '';
let D = null; // bootstrap data

/* ---------- API ---------- */
async function api(action, data) {
  if (!window.API_URL || /PASTE/.test(window.API_URL)) throw new Error('ยังไม่ได้ตั้งค่า API_URL ในไฟล์ config.js');
  let j;
  try {
    const r = await fetch(window.API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action, token: TOKEN, data: data || {} }) });
    j = await r.json();
  } catch (e) { throw new Error('เชื่อมต่อระบบไม่ได้ ลองใหม่อีกครั้ง'); }
  if (!j.ok) {
    if (/เข้าสู่ระบบ|หมดเวลา|ใช้งานไม่ได้/.test(j.error) && action !== 'login') { logout(true); }
    throw new Error(j.error || 'เกิดข้อผิดพลาด');
  }
  return j;
}
async function reload() { D = await api('bootstrap'); render(); }
function toast(t) { const el = $('#toast'); el.textContent = t; el.style.display = 'block'; clearTimeout(toast.t); toast.t = setTimeout(() => el.style.display = 'none', 3500); }
function logout(expired) { closeModal(); if (TOKEN && !expired) api('logout').catch(() => {}); TOKEN = ''; sessionStorage.removeItem('ops_token'); D = null; location.hash = ''; renderLogin(expired ? 'หมดเวลาใช้งาน กรุณาเข้าสู่ระบบใหม่' : ''); }

/* ---------- helpers ---------- */
const can = (menu, lvl = 'view') => { const l = D.perms[menu] || 'none'; return lvl === 'view' ? l !== 'none' : l === 'edit'; };
const isAdmin = () => D.me.role === 'admin';
const userName = id => { const u = D.users.find(x => x.id === id); return u ? u.display_name : (id || '-'); };
const stu = id => D.students.find(s => s.id === id);
const fmtD = v => { if (!v) return '-'; const d = String(v).slice(0, 10).split('-'); return d.length === 3 ? `${+d[2]}/${+d[1]}/${+d[0] + 543}` : v; };
const fmtDT = v => v ? fmtD(v) + (String(v).length > 10 ? ' ' + String(v).slice(11, 16) : '') : '-';
const pill = (t, k) => `<span class="pill p-${k}">${esc(t)}</span>`;
const isTrue = v => String(v).toUpperCase() === 'TRUE';
function weekNo(s, date) {
  if (!s || !s.start_date) return 0;
  const days = (Date.parse((date || D.today) + 'T12:00:00') - Date.parse(s.start_date + 'T12:00:00')) / 864e5;
  return days < 0 ? 0 : Math.floor(days / 7) + 1;
}
const inTraining = s => s.status === 'กำลังฝึก' || (s.status !== 'จบแล้ว' && s.status !== 'ยุติการฝึก' && weekNo(s) >= 1 && weekNo(s) <= 16);
const dow = () => new Date(D.today + 'T12:00:00').getDay();
const latest = t => t.level_2 || t.level_1;
function topicRes(t) { const lv = latest(t); if (!lv) return 'pending'; return +lv >= 3 && isTrue(t.criteria_met) ? 'pass' : 'fail'; }
function resPill(t) { const r = topicRes(t); if (r === 'pass') return pill('ผ่าน', 'ok'); if (r === 'pending') return pill('รอประเมิน', 'gray'); return t.level_2 ? pill('ไม่ผ่าน', 'bad') : pill('รอประเมินซ้ำ', 'warn'); }
const topicsOf = sid => D.topics.filter(t => t.student_id === sid).sort((a, b) => a.code.localeCompare(b.code));
function knowledge(sid) { const ts = topicsOf(sid).filter(latest); if (!ts.length) return null; return ts.reduce((a, t) => a + +latest(t), 0) / ts.length / 4 * 25; }
const within = (iso) => iso && (Date.now() - Date.parse(String(iso).length <= 10 ? iso + 'T00:00:00+07:00' : iso)) <= D.edit_days * 864e5;
const bar = pct => `<span class="bar" aria-hidden="true"><i style="width:${Math.max(0, Math.min(100, pct))}%"></i></span>`;

/* ---------- modal form ---------- */
function closeModal() { $('#modal-root').innerHTML = ''; }
function modal(html, locked) {
  $('#modal-root').innerHTML = `<div class="modal-bg"><div class="modal" role="dialog" aria-modal="true">${html}</div></div>`;
  if (!locked) $('.modal-bg').addEventListener('click', e => { if (e.target.classList.contains('modal-bg')) closeModal(); });
  const f = $('.modal input, .modal select, .modal textarea'); if (f) f.focus();
}
function fieldHtml(f, v) {
  const id = 'f_' + f.k, full = f.full || f.type === 'textarea' ? ' full' : '';
  if (f.type === 'check') return `<label class="ck${full}"><input type="checkbox" name="${f.k}" ${isTrue(v) ? 'checked' : ''} ${f.ro ? 'disabled' : ''}> ${esc(f.label)}</label>`;
  let input;
  if (f.type === 'select') input = `<select id="${id}" name="${f.k}" ${f.ro ? 'disabled' : ''}>${(f.blank === false ? '' : '<option value="">— เลือก —</option>')}${f.options.map(o => { const [ov, ol] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(ov)}" ${String(v) === String(ov) ? 'selected' : ''}>${esc(ol)}</option>`; }).join('')}</select>`;
  else if (f.type === 'textarea') input = `<textarea id="${id}" name="${f.k}" ${f.ro ? 'readonly' : ''}>${esc(v)}</textarea>`;
  else input = `<input id="${id}" name="${f.k}" type="${f.type || 'text'}" value="${esc(v)}" ${f.ro ? 'readonly' : ''} ${f.req ? 'required' : ''} ${f.list ? `list="${f.k}_list"` : ''}>${f.list ? `<datalist id="${f.k}_list">${f.list.map(x => `<option value="${esc(x)}">`).join('')}</datalist>` : ''}`;
  return `<label class="fl${full}" for="${id}">${esc(f.label)}${f.hint ? ` <span class="sub">${esc(f.hint)}</span>` : ''}${input}</label>`;
}
function form({ title, fields, values = {}, submit, note, okText = 'บันทึก', locked }) {
  modal(`<h2>${esc(title)}</h2>${note ? `<div class="msg info">${note}</div>` : ''}
    <form class="f" id="mform">${fields.map(f => fieldHtml(f, values[f.k] == null ? (f.def == null ? '' : f.def) : values[f.k])).join('')}</form>
    <div id="merr"></div>
    <div class="row"><button class="btn" id="mok">${esc(okText)}</button>${locked ? '' : '<button class="btn ghost" id="mcancel">ยกเลิก</button>'}</div>`, locked);
  if (!locked) $('#mcancel').onclick = closeModal;
  const go = async e => {
    e && e.preventDefault();
    const fm = $('#mform'); const vals = {};
    fields.forEach(f => { if (f.ro) return; const el = fm.elements[f.k]; if (!el) return; vals[f.k] = f.type === 'check' ? (el.checked ? 'TRUE' : 'FALSE') : el.value.trim(); });
    const miss = fields.find(f => f.req && !vals[f.k]);
    if (miss) { $('#merr').innerHTML = `<div class="msg err">กรุณากรอก ${esc(miss.label)}</div>`; return; }
    const b = $('#mok'); b.disabled = true; b.textContent = 'กำลังบันทึก…';
    try { const r = await submit(vals); if (r !== false) { closeModal(); toast('บันทึกแล้ว'); await reload(); } }
    catch (x) { $('#merr').innerHTML = `<div class="msg err">${esc(x.message)}</div>`; b.disabled = false; b.textContent = okText; }
  };
  $('#mok').onclick = go; $('#mform').onsubmit = go;
}
function showSecret(title, text) {
  modal(`<h2>${esc(title)}</h2><div class="msg ok" style="font-size:16px">${text}</div>
    <p class="sub">รหัสนี้แสดงครั้งเดียว กรุณาจดและส่งให้เจ้าของบัญชีโดยตรง ระบบจะบังคับให้เปลี่ยนรหัสเมื่อเข้าใช้ครั้งแรก</p>
    <div class="row"><button class="btn" id="mclose">ปิด</button></div>`);
  $('#mclose').onclick = closeModal;
}
function requestEdit(sheet, rec, fields) {
  form({ title: 'ส่งคำขอแก้ไขข้อมูล', note: `ข้อมูลนี้บันทึกเกิน ${D.edit_days} วันแล้ว คำขอจะส่งให้ทีมมาตรฐานพิจารณา`,
    fields: [{ k: 'field', label: 'ช่องที่ต้องการแก้', type: 'select', options: fields, req: true },
      { k: 'new_value', label: 'ค่าใหม่', req: true }, { k: 'reason', label: 'เหตุผล', type: 'textarea', req: true }],
    okText: 'ส่งคำขอ', submit: v => api('requestEdit', Object.assign({ sheet, record_id: rec.id }, v)) });
}

/* ---------- login & password ---------- */
function renderLogin(msg) {
  const cfg = !window.API_URL || /PASTE/.test(window.API_URL);
  $('#app').innerHTML = `<div class="login"><div class="l"><p class="kanit" style="color:var(--yellow);font-size:16px">Nim Express · OPS</p>
    <h1>ระบบฝึกงาน<br>สหกิจศึกษา</h1><p>บันทึกแผน ประเมิน ติดตาม และสรุปผลนักศึกษารายคน ดูแลโดยทีมมาตรฐาน</p></div>
    <div class="r"><form id="lf"><h2>เข้าสู่ระบบ</h2>
    ${cfg ? '<div class="msg err">ยังไม่ได้ตั้งค่า API_URL ในไฟล์ config.js</div>' : ''}
    ${msg ? `<div class="msg info">${esc(msg)}</div>` : ''}
    <label class="fl" for="lu">ชื่อผู้ใช้<input id="lu" autocomplete="username" required></label>
    <label class="fl" for="lp">รหัสผ่าน<input id="lp" type="password" autocomplete="current-password" required></label>
    <div id="lerr"></div><button class="btn" id="lb">เข้าสู่ระบบ</button>
    <p class="sub">ลืมรหัสผ่าน ติดต่อทีมมาตรฐานเพื่อรีเซ็ต</p></form></div></div>`;
  $('#lf').onsubmit = async e => {
    e.preventDefault(); const b = $('#lb'); b.disabled = true; b.textContent = 'กำลังตรวจสอบ…';
    try {
      const r = await api('login', { username: $('#lu').value, password: $('#lp').value });
      TOKEN = r.token; sessionStorage.setItem('ops_token', TOKEN);
      if (!location.hash) location.hash = '#/tasks';
      await reload();
    } catch (x) { $('#lerr').innerHTML = `<div class="msg err">${esc(x.message)}</div>`; b.disabled = false; b.textContent = 'เข้าสู่ระบบ'; }
  };
}
function changePassword(forced) {
  form({ title: forced ? 'ตั้งรหัสผ่านใหม่ก่อนเริ่มใช้งาน' : 'เปลี่ยนรหัสผ่าน', locked: forced,
    note: forced ? 'บัญชีนี้ใช้รหัสชั่วคราว กรุณาตั้งรหัสผ่านใหม่ (อย่างน้อย 8 ตัว)' : '',
    fields: [{ k: 'old_password', label: 'รหัสผ่านปัจจุบัน', type: 'password', req: true },
      { k: 'new_password', label: 'รหัสผ่านใหม่ (อย่างน้อย 8 ตัว)', type: 'password', req: true },
      { k: 'confirm', label: 'ยืนยันรหัสผ่านใหม่', type: 'password', req: true }],
    submit: async v => { if (v.new_password !== v.confirm) throw new Error('รหัสผ่านใหม่ทั้งสองช่องไม่ตรงกัน'); await api('changePassword', v); } });
}

/* ---------- shell ---------- */
function nav() {
  const items = [];
  const add = (menu, label, href) => { if (can(menu)) items.push(`<a href="${href}" data-r="${href}">${esc(label)}</a>`); };
  add('tasks', 'งานของฉัน', '#/tasks');
  add('dashboard', 'ภาพรวมผู้บริหาร', '#/dashboard');
  if (D.me.role === 'student') { const s = D.students[0]; if (s && can('int01')) items.push(`<a href="#/s/${s.id}/all" data-r="#/s/${s.id}">ข้อมูลของฉัน</a>`); }
  else add('students', 'นักศึกษา / สรุปรายคน', '#/students');
  add('int02', 'INT-02 แผนและประเมิน', '#/go/plan');
  add('int03', 'INT-03 ปฐมนิเทศ', '#/go/orient');
  add('int04', 'INT-04 บันทึกและติดตาม', '#/go/weekly');
  if (D.me.role !== 'student') add('warnings', 'สัญญาณเตือน', '#/warnings');
  const adm = [];
  [['users', '#/users'], ['permissions', '#/permissions'], ['setup', '#/setup'], ['audit', '#/audit']].forEach(([m, h]) => { if (can(m)) adm.push(`<a href="${h}" data-r="${h}">${esc(MENU_TH[m])}</a>`); });
  return `<nav class="side noprint" aria-label="เมนูหลัก"><div class="brand">ระบบฝึกงาน OPS</div>${items.join('')}
    ${adm.length ? `<div class="grp">ผู้ดูแลระบบ</div>${adm.join('')}` : ''}
    <div class="me"><b>${esc(D.me.display_name)}</b><br>${esc(ROLE_TH[D.me.role])}${D.me.unit ? ' · ' + esc(D.me.unit) : ''}
    <div class="row"><button class="btn sm" id="bpw">เปลี่ยนรหัส</button><button class="btn sm" id="bout">ออก</button></div></div></nav>`;
}
function render() {
  if (!D) return;
  const h = location.hash || '#/tasks';
  const parts = h.replace(/^#\//, '').split('/');
  let body;
  try { body = route(parts); } catch (x) { body = `<div class="msg err">${esc(x.message)}</div>`; }
  $('#app').innerHTML = `<div class="layout">${nav()}<main id="main">${body}</main></div>`;
  document.querySelectorAll('.side a').forEach(a => { if (h.startsWith(a.dataset.r)) a.classList.add('on'); });
  $('#bpw').onclick = () => changePassword(false);
  $('#bout').onclick = () => logout(false);
  bind();
  if (D.me.must_change_password) changePassword(true);
}
const ACTIONS = {};
function bind() { document.querySelectorAll('[data-act]').forEach(el => el.addEventListener('click', e => { e.preventDefault(); const fn = ACTIONS[el.dataset.act]; if (fn) fn(el.dataset.id, el); })); }
function head(title, sub, right) { return `<div class="head"><div><h1>${esc(title)}</h1>${sub ? `<p class="sub">${sub}</p>` : ''}</div><div class="row noprint">${right || ''}</div></div>`; }
function deny() { return `<div class="msg err">ไม่มีสิทธิ์ใช้งานส่วนนี้</div>`; }

function route(p) {
  switch (p[0]) {
    case 'tasks': return can('tasks') ? pageTasks() : deny();
    case 'dashboard': return can('dashboard') ? pageDashboard() : deny();
    case 'students': return can('students') ? pageStudents() : deny();
    case 'go': return pageGo(p[1]);
    case 's': return pageStudent(p[1], p[2] || 'all');
    case 'warnings': return can('warnings') ? pageWarnings() : deny();
    case 'users': return can('users') ? pageUsers() : deny();
    case 'permissions': return can('permissions') ? pagePerms() : deny();
    case 'setup': return can('setup') ? pageSetup() : deny();
    case 'audit': return can('audit') ? pageAudit() : deny();
  }
  return can('tasks') ? pageTasks() : '';
}
window.addEventListener('hashchange', () => { closeModal(); render(); window.scrollTo(0, 0); });

/* ---------- my tasks ---------- */
function pageTasks() {
  const T = []; // [title, detail, href, kind]
  const me = D.me, wd = dow();
  const mine = D.editRequests.filter(r => r.requested_by === me.id && r.status === 'pending');
  if (me.role === 'admin') {
    const pend = D.editRequests.filter(r => r.status === 'pending');
    if (pend.length) T.push([`คำขอแก้ไขรอพิจารณา ${pend.length} รายการ`, 'ข้อมูลที่บันทึกเกิน 3 วัน', '#/audit', 'warn']);
  }
  D.students.forEach(s => {
    const w = weekNo(s), name = s.full_name, active = inTraining(s);
    if (me.role === 'student') {
      if (active) for (let k = Math.max(1, w - 1); k <= w; k++) {
        if (!D.weekly.some(l => l.student_id === s.id && +l.week === k)) T.push([`ส่งบันทึกรายสัปดาห์ สัปดาห์ที่ ${k}`, k < w ? 'เลยกำหนดแล้ว' : 'ส่งภายในวันศุกร์', `#/s/${s.id}/weekly`, k < w ? 'bad' : 'blue']);
      }
      return;
    }
    if (me.role === 'admin') {
      if (!topicsOf(s.id).length) T.push([`ใส่แผนเรียนรู้ให้ ${name}`, 'ยังไม่มีหัวข้อใน INT-02', `#/s/${s.id}/plan`, 'warn']);
      if (active && w >= 1 && w <= 16) {
        const fu = D.followups.filter(f => f.student_id === s.id && +f.week === w);
        if (wd >= 2 && !fu.some(f => f.type === 'short')) T.push([`เช็กสั้นออนไลน์ ${name}`, `สัปดาห์ที่ ${w} · ทุกวันอังคาร`, `#/s/${s.id}/weekly`, 'blue']);
        if (wd >= 5 && !fu.some(f => f.type === 'full')) T.push([`ติดตามเต็มรูปแบบ ${name}`, `สัปดาห์ที่ ${w} · ทุกวันศุกร์`, `#/s/${s.id}/weekly`, 'blue']);
      }
      const oi = D.orientation.filter(o => o.student_id === s.id && o.owner !== 'หน่วยงาน / พี่เลี้ยง' && o.status !== 'เสร็จ');
      if (oi.length && w <= 2) T.push([`ปฐมนิเทศ ${name} ยังค้าง ${oi.length} หัวข้อ`, 'ส่วนของทีมมาตรฐาน / HR', `#/s/${s.id}/orient`, 'warn']);
    }
    if (me.role === 'mentor' || me.role === 'admin') {
      const nc = D.weekly.filter(l => l.student_id === s.id && !l.mentor_comment);
      if (nc.length && me.role === 'mentor') T.push([`ให้ความเห็นบันทึกของ ${name}`, `${nc.length} สัปดาห์รอความเห็น`, `#/s/${s.id}/weekly`, 'blue']);
      topicsOf(s.id).forEach(t => {
        if (!t.level_1 && t.plan_end && t.plan_end <= D.today) T.push([`ประเมินหัวข้อ ${t.code} ของ ${name}`, `ครบกำหนดตามแผน ${fmtD(t.plan_end)}`, `#/s/${s.id}/plan`, 'warn']);
        if (t.level_1 && !t.level_2 && topicRes(t) === 'fail') T.push([`ประเมินซ้ำ ${t.code} ของ ${name}`, 'ครั้งแรกยังไม่ผ่าน · สอนซ้ำแล้วประเมินใหม่', `#/s/${s.id}/plan`, 'warn']);
      });
    }
    if (me.role === 'mentor') {
      const oi = D.orientation.filter(o => o.student_id === s.id && o.owner === 'หน่วยงาน / พี่เลี้ยง' && o.status !== 'เสร็จ');
      if (oi.length) T.push([`ปฐมนิเทศหน่วยงาน ${name} ค้าง ${oi.length} หัวข้อ`, 'ทำในวันแรก ๆ ของการฝึก', `#/s/${s.id}/orient`, 'warn']);
    }
  });
  if (me.role !== 'student') D.warnings.filter(w => w.status === 'open').forEach(w => T.push([`สัญญาณเตือน: ${w.type}`, `${esc(stu(w.student_id) ? stu(w.student_id).full_name : '')} · กำหนด ${fmtD(w.due)}`, `#/s/${w.student_id}/warn`, 'bad']));
  mine.forEach(r => T.push([`คำขอแก้ไขของคุณรอพิจารณา`, `${r.sheet} · ${r.field}`, '#/tasks', 'gray']));
  const kindTh = { bad: 'ด่วน', warn: 'ค้าง', blue: 'ถึงรอบ', gray: 'รอ' };
  return head('งานของฉัน', `วันนี้ ${fmtD(D.today)} · ${esc(ROLE_TH[me.role])}`) +
    `<div class="card">${T.length ? T.map(t => `<div class="task">${pill(kindTh[t[3]], t[3])}<div><b>${esc(t[0])}</b><p>${esc(t[1])}</p></div><a class="btn sm ghost" href="${t[2]}">เปิด</a></div>`).join('')
      : '<p class="empty">ไม่มีงานค้าง</p>'}</div>`;
}

/* ---------- dashboard ---------- */
function studentRow(s) {
  const ts = topicsOf(s.id), pass = ts.filter(t => topicRes(t) === 'pass').length, k = knowledge(s.id);
  const ow = D.warnings.filter(w => w.student_id === s.id && w.status === 'open').length;
  const lastLog = D.weekly.filter(l => l.student_id === s.id).sort((a, b) => b.week - a.week)[0];
  return `<tr><td><a href="#/s/${s.id}/all"><b>${esc(s.full_name)}</b></a><br><span class="sub">${esc(s.institution)}</span></td>
    <td>${esc(s.unit)}</td><td>${esc(userName(s.mentor_user_id))}</td><td>${weekNo(s) || '-'}</td>
    <td>${ts.length ? `${bar(pass / ts.length * 100)} ${pass}/${ts.length}` : '<span class="sub">ยังไม่มีแผน</span>'}</td>
    <td>${k == null ? '-' : k.toFixed(1) + ' / 25'}</td>
    <td>${lastLog ? 'สัปดาห์ ' + esc(lastLog.week) + (lastLog.project_pct ? ` · โครงการ ${esc(lastLog.project_pct)}%` : '') : '-'}</td>
    <td>${ow ? pill(ow + ' เรื่อง', 'bad') : pill('ไม่มี', 'ok')}</td><td>${pill(s.status || '-', s.status === 'กำลังฝึก' ? 'blue' : 'gray')}</td></tr>`;
}
function studentTable(list) {
  return `<div class="tbl"><table><thead><tr><th>นักศึกษา</th><th>หน่วยงาน</th><th>พี่เลี้ยง</th><th>สัปดาห์</th><th>หัวข้อผ่าน</th><th>ความรู้ (25)</th><th>บันทึกล่าสุด</th><th>สัญญาณเตือน</th><th>สถานะ</th></tr></thead>
    <tbody>${list.length ? list.map(studentRow).join('') : '<tr><td colspan="9" class="empty">ยังไม่มีนักศึกษา</td></tr>'}</tbody></table></div>`;
}
function pageDashboard() {
  const S = D.students, act = S.filter(inTraining);
  const ts = D.topics, pass = ts.filter(t => topicRes(t) === 'pass').length;
  const ow = D.warnings.filter(w => w.status === 'open').length;
  const thisWeek = act.filter(s => D.weekly.some(l => l.student_id === s.id && +l.week === weekNo(s))).length;
  const cohort = D.cohorts.find(c => c.status !== 'closed') || D.cohorts[0];
  const units = {}; S.forEach(s => { (units[s.unit || '-'] = units[s.unit || '-'] || []).push(s); });
  return head('ภาพรวมผู้บริหาร', cohort ? `รุ่น ${esc(cohort.name)} · ${fmtD(cohort.start_date)} – ${fmtD(cohort.end_date)}` : '', '<button class="btn ghost" onclick="print()">พิมพ์</button>') +
    `<div class="kpis"><div class="card kpi"><p>นักศึกษาทั้งหมด</p><b>${S.length}</b><p>กำลังฝึก ${act.length} คน</p></div>
    <div class="card kpi"><p>หัวข้อที่ผ่านแล้ว</p><b>${ts.length ? Math.round(pass / ts.length * 100) : 0}%</b><p>${pass} จาก ${ts.length} หัวข้อ</p></div>
    <div class="card kpi"><p>ส่งบันทึกสัปดาห์นี้</p><b>${thisWeek}/${act.length}</b><p>นับเฉพาะคนที่กำลังฝึก</p></div>
    <div class="card kpi"><p>สัญญาณเตือนที่เปิดอยู่</p><b style="color:${ow ? 'var(--bad)' : 'var(--navy)'}">${ow}</b><p>รอทีมมาตรฐานปิดเรื่อง</p></div></div>` +
    Object.keys(units).map(u => `<div class="card"><h3>${esc(u)}</h3>${studentTable(units[u])}</div>`).join('') +
    (S.length ? '' : '<div class="card"><p class="empty">ยังไม่มีนักศึกษาในระบบ</p></div>');
}

/* ---------- students ---------- */
function pageStudents() {
  return head('นักศึกษา / สรุปรายคน', 'คลิกชื่อเพื่อดูสรุปรายคน', can('int01', 'edit') ? '<button class="btn" data-act="addStudent">เพิ่มนักศึกษา</button>' : '') +
    `<div class="card">${studentTable(D.students)}</div>`;
}
function pageGo(tab) {
  const perm = { plan: 'int02', orient: 'int03', weekly: 'int04' }[tab];
  if (!perm || !can(perm)) return deny();
  if (D.students.length === 1) { setTimeout(() => location.replace(`#/s/${D.students[0].id}/${tab}`)); return ''; }
  const title = MENU_TH[perm];
  return head(title, 'เลือกนักศึกษา') + `<div class="card">${D.students.length ? D.students.map(s => `<div class="task"><div><b>${esc(s.full_name)}</b><p>${esc(s.unit)} · สัปดาห์ที่ ${weekNo(s) || '-'}</p></div><a class="btn sm ghost" href="#/s/${s.id}/${tab}">เปิด</a></div>`).join('') : '<p class="empty">ไม่มีนักศึกษาในความดูแล</p>'}</div>`;
}
const STUDENT_FORM = () => {
  const mentors = D.users.filter(u => u.role === 'mentor').map(u => [u.id, u.display_name + (u.unit ? ' · ' + u.unit : '')]);
  const units = [...new Set(D.cohorts.flatMap(c => String(c.units).split(',').map(x => x.trim()).filter(Boolean)))];
  return [{ k: 'full_name', label: 'ชื่อ-นามสกุล', req: true }, { k: 'student_no', label: 'รหัสนักศึกษา' },
    { k: 'institution', label: 'สถาบัน' }, { k: 'faculty_major', label: 'คณะ / สาขา' }, { k: 'contact', label: 'เบอร์ / อีเมลนักศึกษา' },
    { k: 'advisor_name', label: 'อาจารย์นิเทศ' }, { k: 'advisor_contact', label: 'ติดต่ออาจารย์' },
    { k: 'cohort_id', label: 'รุ่น', type: 'select', options: D.cohorts.map(c => [c.id, c.name]), req: true },
    { k: 'unit', label: 'หน่วยงานที่ฝึก', list: units, req: true }, { k: 'mentor_user_id', label: 'พี่เลี้ยง', type: 'select', options: mentors },
    { k: 'start_date', label: 'วันเริ่ม', type: 'date', req: true }, { k: 'end_date', label: 'วันสิ้นสุด', type: 'date', req: true },
    { k: 'status', label: 'สถานะ', type: 'select', options: STUDENT_STATUS, blank: false },
    { k: 'project_title', label: 'หัวข้อโครงการ', full: true },
    { k: 'institution_requirements', label: 'ข้อกำหนดของสถาบัน', type: 'textarea' }, { k: 'extra_restrictions', label: 'ข้อจำกัดเพิ่มเติม', type: 'textarea' },
    { k: 'hr_insurance', label: 'HR: ทำประกันอุบัติเหตุแล้ว', type: 'check' }, { k: 'hr_nda_pdpa', label: 'HR: ลงนาม NDA / PDPA แล้ว', type: 'check' },
    { k: 'hr_allowance', label: 'HR: เบี้ยเลี้ยง / สวัสดิการ' }];
};
ACTIONS.addStudent = () => {
  const c = D.cohorts.find(x => x.status !== 'closed') || {};
  form({ title: 'เพิ่มนักศึกษา (INT-01)', values: { cohort_id: c.id, start_date: c.start_date, end_date: c.end_date, status: 'รอเข้า', create_account: 'TRUE' },
    fields: STUDENT_FORM().concat([{ k: 'create_account', label: 'สร้างบัญชีเข้าระบบให้นักศึกษา', type: 'check' },
      { k: 'username', label: 'ชื่อผู้ใช้ของนักศึกษา', hint: 'a-z 0-9 . _ -' }]),
    note: 'ระบบจะสร้างรายการปฐมนิเทศ 12 หัวข้อให้อัตโนมัติ บัญชีนักศึกษาหมดอายุหลังวันสิ้นสุด 30 วัน',
    submit: async v => {
      const r = await api('saveStudent', Object.assign(v, { create_account: v.create_account === 'TRUE' }));
      closeModal(); await reload(); location.hash = `#/s/${r.student.id}/all`;
      setTimeout(() => { if (r.temp_password) showSecret('สร้างนักศึกษาและบัญชีแล้ว', `ชื่อผู้ใช้ <b>${esc(r.username)}</b><br>รหัสชั่วคราว <b>${esc(r.temp_password)}</b>`); else toast('บันทึกแล้ว'); }, 60);
      return false;
    } });
};
ACTIONS.editStudent = id => form({ title: 'แก้ไขข้อมูลนักศึกษา (INT-01)', values: stu(id), fields: STUDENT_FORM(), submit: v => api('saveStudent', Object.assign({ id }, v)) });

/* ---------- per-student page ---------- */
const TABS = [['all', 'สรุปทั้งหมด', 'int01'], ['info', 'INT-01 ข้อมูล', 'int01'], ['plan', 'INT-02 แผนและประเมิน', 'int02'], ['orient', 'INT-03 ปฐมนิเทศ', 'int03'], ['weekly', 'INT-04 บันทึกและติดตาม', 'int04'], ['warn', 'สัญญาณเตือน', 'warnings']];
function pageStudent(id, tab) {
  const s = stu(id); if (!s) return `<div class="msg err">ไม่พบนักศึกษา หรือไม่มีสิทธิ์ดูข้อมูลคนนี้</div>`;
  const tabs = TABS.filter(t => can(t[2]) && !(t[0] === 'warn' && D.me.role === 'student'));
  if (!tabs.some(t => t[0] === tab)) tab = tabs[0] ? tabs[0][0] : '';
  const ts = topicsOf(id), pass = ts.filter(t => topicRes(t) === 'pass').length, k = knowledge(id);
  const oDone = D.orientation.filter(o => o.student_id === id && o.status === 'เสร็จ').length, oAll = D.orientation.filter(o => o.student_id === id).length;
  let body = '';
  const sec = { info: () => secInfo(s), plan: () => secPlan(s), orient: () => secOrient(s), weekly: () => secWeekly(s), warn: () => secWarn(s) };
  if (tab === 'all') body = tabs.filter(t => t[0] !== 'all').map(t => sec[t[0]]()).join('');
  else if (sec[tab]) body = sec[tab]();
  return head(s.full_name, `${esc(s.unit)} · พี่เลี้ยง ${esc(userName(s.mentor_user_id))} · ${fmtD(s.start_date)} – ${fmtD(s.end_date)} · สัปดาห์ที่ ${weekNo(s) || '-'}`,
      '<button class="btn ghost" onclick="print()">พิมพ์สรุปรายคน</button>') +
    `<div class="row noprint" role="tablist">${tabs.map(t => `<a class="btn sm ${t[0] === tab ? '' : 'ghost'}" href="#/s/${id}/${t[0]}">${esc(t[1])}</a>`).join('')}</div>
    <div class="kpis"><div class="card kpi"><p>หัวข้อที่ผ่าน</p><b>${pass}/${ts.length}</b></div><div class="card kpi"><p>คะแนนความรู้ (เต็ม 25)</p><b>${k == null ? '-' : k.toFixed(1)}</b></div>
    <div class="card kpi"><p>ปฐมนิเทศ</p><b>${oDone}/${oAll}</b></div><div class="card kpi"><p>บันทึกรายสัปดาห์</p><b>${D.weekly.filter(l => l.student_id === id).length}/16</b></div></div>` + body;
}
function kv(pairs) { return `<div class="grid g2">${pairs.map(([k, v]) => `<div><p class="sub">${esc(k)}</p><div>${v === '' || v == null ? '-' : v}</div></div>`).join('')}</div>`; }
function secInfo(s) {
  const yes = v => isTrue(v) ? pill('เรียบร้อย', 'ok') : pill('ยังไม่เรียบร้อย', 'warn');
  return `<div class="card"><div class="head"><h2>INT-01 ข้อมูลนักศึกษา</h2>${can('int01', 'edit') ? `<button class="btn sm ghost noprint" data-act="editStudent" data-id="${s.id}">แก้ไข</button>` : ''}</div>
    ${kv([['รหัสนักศึกษา', esc(s.student_no)], ['สถาบัน', esc(s.institution)], ['คณะ / สาขา', esc(s.faculty_major)], ['ติดต่อ', esc(s.contact)],
      ['อาจารย์นิเทศ', esc(s.advisor_name) + (s.advisor_contact ? ' · ' + esc(s.advisor_contact) : '')], ['รุ่น', esc((D.cohorts.find(c => c.id === s.cohort_id) || {}).name)],
      ['หัวข้อโครงการ', esc(s.project_title)], ['สถานะ', esc(s.status)], ['ข้อกำหนดของสถาบัน', esc(s.institution_requirements)], ['ข้อจำกัดเพิ่มเติม', esc(s.extra_restrictions)],
      ['HR: ประกันอุบัติเหตุ', yes(s.hr_insurance)], ['HR: NDA / PDPA', yes(s.hr_nda_pdpa)], ['HR: เบี้ยเลี้ยง', esc(s.hr_allowance)]])}</div>`;
}

/* INT-02 */
function secPlan(s) {
  const ts = topicsOf(s.id), me = D.me, edit = can('int02', 'edit');
  const types = [...new Set((D.templates || []).map(t => t.unit_type))];
  const rows = ts.map(t => {
    let act = '';
    if (edit && me.role === 'admin') act = `<button class="btn sm ghost" data-act="topicAdmin" data-id="${t.id}">แก้ไข</button>`;
    else if (edit) {
      const lockedAll = latest(t) && !((t.level_2 ? t.level_2_by : t.level_1_by) === me.id && within(t.level_2 ? t.level_2_date : t.level_1_date));
      const canRetest = t.level_1 && !t.level_2;
      act = (!lockedAll || canRetest ? `<button class="btn sm ghost" data-act="topicAssess" data-id="${t.id}">ประเมิน</button>` : '') +
        (latest(t) ? ` <button class="btn sm ghost" data-act="topicReq" data-id="${t.id}">ขอแก้ไข</button>` : '');
    }
    return `<tr><td><b>${esc(t.code)}</b></td><td>${esc(t.name)}<br><span class="sub">${esc(t.pass_criteria)}</span></td>
      <td>${t.plan_start || t.plan_end ? fmtD(t.plan_start) + ' – ' + fmtD(t.plan_end) : '-'}<br><span class="sub">${esc(t.teacher)}</span></td><td>${fmtD(t.taught_date)}</td>
      <td>${t.level_1 ? esc(t.level_1) + `<br><span class="sub">${fmtD(t.level_1_date)} · ${esc(userName(t.level_1_by))}</span>` : '-'}</td>
      <td>${t.level_2 ? esc(t.level_2) + `<br><span class="sub">${fmtD(t.level_2_date)}</span>` : '-'}</td>
      <td>${isTrue(t.criteria_met) ? 'ครบ' : '-'}</td><td>${resPill(t)}</td><td class="noprint">${act}</td></tr>`;
  }).join('');
  return `<div class="card"><div class="head"><div><h2>INT-02 แผนการเรียนรู้และผลประเมิน</h2><p class="sub">ผ่าน = ระดับล่าสุด ≥ 3 และทำได้ครบตามเกณฑ์เฉพาะของหัวข้อ · ไม่ผ่านหลังประเมินซ้ำ ระบบเปิดสัญญาณเตือนให้อัตโนมัติ</p></div>
    ${edit && me.role === 'admin' ? `<div class="row noprint"><button class="btn sm ghost" data-act="applyTpl" data-id="${s.id}">ใส่หัวข้อจากแม่แบบ</button><button class="btn sm" data-act="topicNew" data-id="${s.id}">เพิ่มหัวข้อ</button></div>` : ''}</div>
    <div class="tbl"><table><thead><tr><th>รหัส</th><th>หัวข้อ / เกณฑ์ผ่าน</th><th>ช่วงแผน / ผู้สอน</th><th>สอนแล้ว</th><th>ประเมินครั้งที่ 1</th><th>ครั้งที่ 2</th><th>เกณฑ์เฉพาะ</th><th>ผล</th><th class="noprint"></th></tr></thead>
    <tbody>${rows || '<tr><td colspan="9" class="empty">ยังไม่มีหัวข้อ</td></tr>'}</tbody></table></div>
    <p class="sub">ระดับ: ${Object.values(LEVEL_TH).map(esc).join(' · ')}</p></div>`;
}
const LV_OPTS = Object.entries(LEVEL_TH);
const TOPIC_PLAN_F = [{ k: 'code', label: 'รหัสหัวข้อ', req: true }, { k: 'name', label: 'ชื่อหัวข้อ', req: true }, { k: 'objective', label: 'วัตถุประสงค์', type: 'textarea' },
  { k: 'activity', label: 'กิจกรรม / วิธีสอน', type: 'textarea' }, { k: 'pass_criteria', label: 'เกณฑ์ผ่านเฉพาะหัวข้อ', type: 'textarea' },
  { k: 'plan_start', label: 'เริ่มตามแผน', type: 'date' }, { k: 'plan_end', label: 'สิ้นสุดตามแผน', type: 'date' }, { k: 'teacher', label: 'ผู้สอน' },
  { k: 'safety_limits', label: 'ข้อจำกัดด้านความปลอดภัย', type: 'textarea' }];
const ASSESS_F = (t, lock1, lock2) => [{ k: 'taught_date', label: 'วันที่สอน', type: 'date' }, { k: 'level_1', label: 'ประเมินครั้งที่ 1', type: 'select', options: LV_OPTS, ro: lock1 },
  { k: 'retaught_date', label: 'วันที่สอนซ้ำ (ถ้ามี)', type: 'date' }, { k: 'level_2', label: 'ประเมินครั้งที่ 2 (หลังสอนซ้ำ)', type: 'select', options: LV_OPTS, ro: lock2 },
  { k: 'criteria_met', label: 'ทำได้ครบตามเกณฑ์เฉพาะของหัวข้อ', type: 'check' }, { k: 'evidence', label: 'หลักฐาน / สิ่งที่สังเกตเห็น', type: 'textarea' }];
ACTIONS.topicNew = sid => form({ title: 'เพิ่มหัวข้อ', fields: TOPIC_PLAN_F, submit: v => api('saveTopic', Object.assign({ student_id: sid }, v)) });
ACTIONS.topicAdmin = id => { const t = D.topics.find(x => x.id === id); form({ title: `แก้ไขหัวข้อ ${t.code}`, values: t, fields: TOPIC_PLAN_F.concat(ASSESS_F(t, false, false)), submit: v => api('saveTopic', Object.assign({ id }, v)) }); };
ACTIONS.topicAssess = id => {
  const t = D.topics.find(x => x.id === id), me = D.me.id;
  const lock1 = !!t.level_1 && !(t.level_1_by === me && within(t.level_1_date));
  const lock2 = !t.level_1 || (!!t.level_2 && !(t.level_2_by === me && within(t.level_2_date)));
  form({ title: `ประเมิน ${t.code} ${t.name}`, values: t, note: `เกณฑ์ผ่าน: ${esc(t.pass_criteria || '-')}<br>แก้ไขผลที่บันทึกเองได้ภายใน ${D.edit_days} วัน`,
    fields: ASSESS_F(t, lock1, lock2), submit: v => api('saveTopic', Object.assign({ id }, v)) });
};
ACTIONS.topicReq = id => requestEdit('Topics', D.topics.find(x => x.id === id), [['level_1', 'ประเมินครั้งที่ 1'], ['level_2', 'ประเมินครั้งที่ 2'], ['criteria_met', 'เกณฑ์เฉพาะ (TRUE/FALSE)'], ['evidence', 'หลักฐาน'], ['taught_date', 'วันที่สอน']]);
ACTIONS.applyTpl = sid => {
  const types = [...new Set((D.templates || []).filter(t => isTrue(t.active)).map(t => t.unit_type))];
  form({ title: 'ใส่หัวข้อจากแม่แบบ', note: 'หัวข้อที่มีอยู่แล้วจะไม่ถูกเพิ่มซ้ำ ใส่ได้หลายแม่แบบ (เช่น หน่วยงาน + ส่วนกลาง)',
    fields: [{ k: 'unit_type', label: 'แม่แบบ', type: 'select', options: types, req: true }], okText: 'ใส่หัวข้อ',
    submit: async v => { const r = await api('applyTemplate', { student_id: sid, unit_type: v.unit_type }); toast(`เพิ่ม ${r.added} หัวข้อ`); } });
};

/* INT-03 */
function secOrient(s) {
  const items = D.orientation.filter(o => o.student_id === s.id).sort((a, b) => a.item_no - b.item_no);
  const edit = can('int03', 'edit'), me = D.me;
  const groups = [...new Set(items.map(i => i.owner))];
  return `<div class="card"><h2>INT-03 ปฐมนิเทศ</h2><p class="sub">ทำให้ครบภายในสัปดาห์แรก · หัวข้อของหน่วยงาน / พี่เลี้ยงทำในวันแรก</p>` +
    groups.map(g => `<h3 style="margin-top:14px">${esc(g)}</h3>` + items.filter(i => i.owner === g).map(i => {
      let act = '';
      if (edit && (me.role === 'admin' || i.owner === 'หน่วยงาน / พี่เลี้ยง')) {
        const locked = me.role !== 'admin' && i.status && !(i.updated_by === me.id && within(i.updated_at));
        act = locked ? `<button class="btn sm ghost" data-act="orientReq" data-id="${i.id}">ขอแก้ไข</button>` : `<button class="btn sm ghost" data-act="orientEdit" data-id="${i.id}">บันทึก</button>`;
      }
      return `<div class="task">${i.status === 'เสร็จ' ? pill('เสร็จ', 'ok') : i.status ? pill(i.status, 'warn') : pill('ยังไม่ทำ', 'gray')}
        <div><b>${esc(i.item_no)}. ${esc(i.item)}</b><p>${esc(i.note)}${i.follow_up_due ? ' · ติดตาม ' + fmtD(i.follow_up_due) : ''}${i.status ? ' · ' + esc(userName(i.updated_by)) + ' ' + fmtD(i.updated_at) : ''}</p></div><span class="noprint">${act}</span></div>`;
    }).join('')).join('') + `</div>`;
}
ACTIONS.orientEdit = id => { const i = D.orientation.find(x => x.id === id); form({ title: i.item, values: i,
  fields: [{ k: 'status', label: 'สถานะ', type: 'select', options: ['เสร็จ', 'ต้องติดตาม'] }, { k: 'follow_up_due', label: 'วันติดตาม (ถ้ามี)', type: 'date' }, { k: 'note', label: 'หมายเหตุ', type: 'textarea' }],
  submit: v => api('saveOrientation', Object.assign({ id }, v)) }); };
ACTIONS.orientReq = id => requestEdit('Orientation', D.orientation.find(x => x.id === id), [['status', 'สถานะ'], ['note', 'หมายเหตุ'], ['follow_up_due', 'วันติดตาม']]);

/* INT-04 */
function secWeekly(s) {
  const me = D.me, logs = D.weekly.filter(l => l.student_id === s.id).sort((a, b) => b.week - a.week);
  const fus = D.followups.filter(f => f.student_id === s.id).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  const canStu = me.role === 'student' && can('int04', 'edit');
  const canMentor = ['mentor', 'admin'].includes(me.role) && can('int04', 'edit');
  const logHtml = logs.map(l => {
    let act = '';
    if (canStu) act = within(l.created_at) ? `<button class="btn sm ghost" data-act="weeklyEdit" data-id="${l.id}">แก้ไข</button>` : `<button class="btn sm ghost" data-act="weeklyReq" data-id="${l.id}">ขอแก้ไข</button>`;
    if (canMentor && (!l.mentor_comment || me.role === 'admin' || (l.mentor_by === me.id && within(l.mentor_at)))) act += ` <button class="btn sm ghost" data-act="mentorCmt" data-id="${l.id}">${l.mentor_comment ? 'แก้ความเห็น' : 'ให้ความเห็น'}</button>`;
    return `<div class="log"><div class="row" style="justify-content:space-between"><b class="kanit">สัปดาห์ที่ ${esc(l.week)}</b><span class="sub">ส่ง ${fmtDT(l.submitted_at)}${l.project_pct ? ' · โครงการ ' + esc(l.project_pct) + '%' : ''}</span></div>
      <p><b>งานที่ทำ:</b> ${esc(l.work_done)}</p><p><b>สิ่งที่ได้เรียนรู้:</b> ${esc(l.learned)}</p>${l.issues ? `<p><b>ปัญหา / ขอความช่วยเหลือ:</b> ${esc(l.issues)}</p>` : ''}
      <p><b>ความเห็นพี่เลี้ยง:</b> ${l.mentor_comment ? esc(l.mentor_comment) + ` <span class="sub">— ${esc(userName(l.mentor_by))} ${fmtD(l.mentor_at)}</span>` : '<span class="sub">ยังไม่มี</span>'}</p>
      <div class="row noprint">${act}</div></div>`;
  }).join('');
  const typeTh = { short: 'เช็กสั้นออนไลน์', full: 'ติดตามเต็มรูปแบบ', mid: 'ทบทวนกลางภาค', other: 'อื่น ๆ' };
  const fuHtml = me.role === 'student' ? '' : `<div class="card"><div class="head"><div><h2>การติดตามโดยทีมมาตรฐาน</h2><p class="sub">เช็กสั้นออนไลน์ทุกวันอังคาร · ติดตามเต็มรูปแบบทุกวันศุกร์ · ทบทวนกลางภาคสัปดาห์ที่ 8</p></div>
    ${me.role === 'admin' && can('int04', 'edit') ? `<button class="btn sm noprint" data-act="fuNew" data-id="${s.id}">บันทึกการติดตาม</button>` : ''}</div>
    <div class="tbl"><table><thead><tr><th>วันที่</th><th>สัปดาห์</th><th>ประเภท</th><th>การสอน</th><th>การเรียนรู้</th><th>โครงการ</th><th>ประเด็น / การแก้ไข</th><th class="noprint"></th></tr></thead><tbody>
    ${fus.map(f => `<tr><td>${fmtD(f.date)}</td><td>${esc(f.week)}</td><td>${esc(typeTh[f.type] || f.type)}</td><td>${esc(f.teaching_status)}</td><td>${esc(f.learning_status)}</td><td>${esc(f.project_status)}</td>
      <td>${esc(f.issue)}${f.action ? '<br><span class="sub">แก้ไข: ' + esc(f.action) + (f.owner ? ' · ' + esc(f.owner) : '') + (f.due ? ' · ' + fmtD(f.due) : '') + '</span>' : ''}${f.result ? '<br><span class="sub">ผล: ' + esc(f.result) + '</span>' : ''}</td>
      <td class="noprint">${me.role === 'admin' ? `<button class="btn sm ghost" data-act="fuEdit" data-id="${f.id}">แก้ไข</button>` : ''}</td></tr>`).join('') || '<tr><td colspan="8" class="empty">ยังไม่มีการติดตาม</td></tr>'}
    </tbody></table></div></div>`;
  return `<div class="card"><div class="head"><div><h2>INT-04 บันทึกรายสัปดาห์</h2><p class="sub">นักศึกษาส่งทุกวันศุกร์ · พี่เลี้ยงให้ความเห็น · แก้ไขเองได้ภายใน ${D.edit_days} วัน</p></div>
    ${canStu ? `<button class="btn noprint" data-act="weeklyNew" data-id="${s.id}">ส่งบันทึกสัปดาห์นี้</button>` : ''}</div>${logHtml || '<p class="empty">ยังไม่มีบันทึก</p>'}</div>` + fuHtml;
}
const WEEKLY_F = [{ k: 'work_done', label: 'งานที่ทำสัปดาห์นี้', type: 'textarea', req: true }, { k: 'learned', label: 'สิ่งที่ได้เรียนรู้', type: 'textarea', req: true },
  { k: 'project_pct', label: 'ความคืบหน้าโครงการ (%)', type: 'number' }, { k: 'issues', label: 'ปัญหา / สิ่งที่ต้องการความช่วยเหลือ', type: 'textarea' }];
ACTIONS.weeklyNew = sid => { const s = stu(sid); const w = Math.min(16, Math.max(1, weekNo(s)));
  form({ title: 'ส่งบันทึกรายสัปดาห์', values: { week: w }, fields: [{ k: 'week', label: 'สัปดาห์ที่', type: 'select', options: Array.from({ length: 16 }, (_, i) => String(i + 1)), blank: false }].concat(WEEKLY_F),
    note: 'ถ้าสัปดาห์นี้ส่งไปแล้ว ระบบจะแก้ไขบันทึกเดิม (ภายใน 3 วัน)', submit: v => api('saveWeekly', v) }); };
ACTIONS.weeklyEdit = id => { const l = D.weekly.find(x => x.id === id); form({ title: `แก้ไขบันทึกสัปดาห์ที่ ${l.week}`, values: l, fields: WEEKLY_F, submit: v => api('saveWeekly', Object.assign({ week: l.week }, v)) }); };
ACTIONS.weeklyReq = id => requestEdit('WeeklyLogs', D.weekly.find(x => x.id === id), [['work_done', 'งานที่ทำ'], ['learned', 'สิ่งที่ได้เรียนรู้'], ['project_pct', 'ความคืบหน้าโครงการ'], ['issues', 'ปัญหา']]);
ACTIONS.mentorCmt = id => { const l = D.weekly.find(x => x.id === id); form({ title: `ความเห็นพี่เลี้ยง สัปดาห์ที่ ${l.week}`, values: { comment: l.mentor_comment },
  fields: [{ k: 'comment', label: 'ความเห็น / คำแนะนำ', type: 'textarea', req: true }], submit: v => api('mentorComment', { id, comment: v.comment }) }); };
const FU_F = [{ k: 'date', label: 'วันที่', type: 'date', req: true }, { k: 'week', label: 'สัปดาห์ที่', type: 'number', req: true },
  { k: 'type', label: 'ประเภท', type: 'select', options: [['short', 'เช็กสั้นออนไลน์ (อังคาร)'], ['full', 'ติดตามเต็มรูปแบบ (ศุกร์)'], ['mid', 'ทบทวนกลางภาค'], ['other', 'อื่น ๆ']], req: true },
  { k: 'teaching_status', label: 'การสอนของพี่เลี้ยง', type: 'select', options: TRACK }, { k: 'learning_status', label: 'การเรียนรู้ของนักศึกษา', type: 'select', options: TRACK },
  { k: 'project_status', label: 'โครงการ', type: 'select', options: TRACK }, { k: 'issue', label: 'ประเด็นที่พบ', type: 'textarea' }, { k: 'action', label: 'การแก้ไข', type: 'textarea' },
  { k: 'owner', label: 'ผู้รับผิดชอบ' }, { k: 'due', label: 'กำหนดเสร็จ', type: 'date' }, { k: 'result', label: 'ผลการติดตาม', type: 'textarea' }];
ACTIONS.fuNew = sid => { const s = stu(sid); form({ title: 'บันทึกการติดตาม', values: { date: D.today, week: weekNo(s), type: dow() >= 5 ? 'full' : 'short' }, fields: FU_F, submit: v => api('saveFollowUp', Object.assign({ student_id: sid }, v)) }); };
ACTIONS.fuEdit = id => form({ title: 'แก้ไขการติดตาม', values: D.followups.find(f => f.id === id), fields: FU_F, submit: v => api('saveFollowUp', Object.assign({ id }, v)) });

/* warnings */
function warnTable(list, showName) {
  const me = D.me;
  return `<div class="tbl"><table><thead><tr>${showName ? '<th>นักศึกษา</th>' : ''}<th>วันที่พบ</th><th>ประเภท</th><th>รายละเอียด</th><th>แจ้ง / กำหนด</th><th>การแก้ไข</th><th>สถานะ</th><th class="noprint"></th></tr></thead><tbody>
    ${list.map(w => `<tr>${showName ? `<td><a href="#/s/${w.student_id}/warn">${esc((stu(w.student_id) || {}).full_name)}</a></td>` : ''}<td>${fmtD(w.found_date)}</td><td>${esc(w.type)}${String(w.source).startsWith('auto') ? '<br><span class="sub">ระบบเปิดอัตโนมัติ</span>' : ''}</td>
      <td>${esc(w.detail)}<br><span class="sub">โดย ${esc(userName(w.reported_by))}</span></td><td>${esc(w.notify_to)}<br><span class="sub">${fmtD(w.due)}</span></td><td>${esc(w.action)}</td>
      <td>${w.status === 'open' ? pill('เปิดอยู่', 'bad') : pill('ปิดแล้ว', 'ok')}</td>
      <td class="noprint">${me.role === 'admin' && w.status === 'open' && can('warnings', 'edit') ? `<button class="btn sm ghost" data-act="warnClose" data-id="${w.id}">ปิดเรื่อง</button>` : ''}
      ${w.status === 'open' && can('warnings', 'edit') && (me.role === 'admin' || (w.created_by === me.id && within(w.created_at))) ? ` <button class="btn sm ghost" data-act="warnEdit" data-id="${w.id}">แก้ไข</button>` : ''}</td></tr>`).join('') || `<tr><td colspan="8" class="empty">ไม่มีสัญญาณเตือน</td></tr>`}
    </tbody></table></div>`;
}
const WARN_F = [{ k: 'type', label: 'ประเภท', type: 'select', options: WARN_TYPES, req: true }, { k: 'found_date', label: 'วันที่พบ', type: 'date' },
  { k: 'detail', label: 'รายละเอียด', type: 'textarea', req: true }, { k: 'notify_to', label: 'แจ้งถึง', def: 'ทีมมาตรฐาน' }, { k: 'due', label: 'กำหนดแก้ไข', type: 'date' }, { k: 'action', label: 'การแก้ไขที่ทำแล้ว', type: 'textarea' }];
function secWarn(s) {
  const list = D.warnings.filter(w => w.student_id === s.id).sort((a, b) => (a.status === 'open' ? -1 : 1) - (b.status === 'open' ? -1 : 1));
  return `<div class="card"><div class="head"><h2>สัญญาณเตือน</h2>${can('warnings', 'edit') ? `<button class="btn sm noprint" data-act="warnNew" data-id="${s.id}">แจ้งสัญญาณเตือน</button>` : ''}</div>${warnTable(list, false)}</div>`;
}
function pageWarnings() {
  const open = D.warnings.filter(w => w.status === 'open'), closed = D.warnings.filter(w => w.status !== 'open');
  return head('สัญญาณเตือน', `เปิดอยู่ ${open.length} เรื่อง`, can('warnings', 'edit') ? '<button class="btn" data-act="warnNew">แจ้งสัญญาณเตือน</button>' : '') +
    `<div class="card"><h2>เปิดอยู่</h2>${warnTable(open, true)}</div><div class="card"><h2>ปิดแล้ว</h2>${warnTable(closed, true)}</div>`;
}
ACTIONS.warnNew = sid => form({ title: 'แจ้งสัญญาณเตือน', values: { found_date: D.today, student_id: sid },
  fields: (sid ? [] : [{ k: 'student_id', label: 'นักศึกษา', type: 'select', options: D.students.map(s => [s.id, s.full_name]), req: true }]).concat(WARN_F),
  submit: v => api('saveWarning', Object.assign({ student_id: sid }, v)) });
ACTIONS.warnEdit = id => form({ title: 'แก้ไขสัญญาณเตือน', values: D.warnings.find(w => w.id === id), fields: WARN_F, submit: v => api('saveWarning', Object.assign({ id }, v)) });
ACTIONS.warnClose = id => form({ title: 'ปิดสัญญาณเตือน', values: D.warnings.find(w => w.id === id), fields: [{ k: 'action', label: 'สรุปการแก้ไข', type: 'textarea', req: true }], okText: 'ปิดเรื่อง', submit: v => api('closeWarning', { id, action: v.action }) });

/* ---------- admin: users ---------- */
const USER_F = edit => [].concat(edit ? [] : [{ k: 'username', label: 'ชื่อผู้ใช้', hint: 'a-z 0-9 . _ -', req: true }]).concat([
  { k: 'display_name', label: 'ชื่อที่แสดง', req: true }, { k: 'role', label: 'บทบาท', type: 'select', options: ROLES.map(r => [r, ROLE_TH[r]]), req: true },
  { k: 'unit', label: 'หน่วยงาน', hint: 'ต้องตรงกับหน่วยงานของนักศึกษา (สำหรับหัวหน้าหน่วยงาน)' }, { k: 'active_until', label: 'ใช้งานได้ถึง (เว้นว่าง = ไม่หมดอายุ)', type: 'date' }]
  .concat(edit ? [{ k: 'status', label: 'สถานะ', type: 'select', options: [['active', 'ใช้งาน'], ['disabled', 'ปิดบัญชี']], blank: false }] : []));
function pageUsers() {
  return head('ผู้ใช้งาน', 'ทีมมาตรฐานสร้างบัญชีและส่งรหัสชั่วคราวให้เจ้าของบัญชี', '<button class="btn" data-act="userNew">เพิ่มผู้ใช้</button>') +
    `<div class="card tbl"><table><thead><tr><th>ชื่อผู้ใช้</th><th>ชื่อ</th><th>บทบาท</th><th>หน่วยงาน</th><th>สถานะ</th><th>ใช้ได้ถึง</th><th>เข้าล่าสุด</th><th></th></tr></thead><tbody>
    ${D.users.map(u => `<tr><td>${esc(u.username)}</td><td>${esc(u.display_name)}</td><td>${esc(ROLE_TH[u.role])}</td><td>${esc(u.unit)}</td>
      <td>${u.status === 'active' ? pill('ใช้งาน', 'ok') : pill('ปิด', 'gray')}${isTrue(u.must_change_password) ? '<br><span class="sub">รอเปลี่ยนรหัส</span>' : ''}</td><td>${fmtD(u.active_until)}</td><td>${fmtDT(u.last_login)}</td>
      <td><div class="row"><button class="btn sm ghost" data-act="userEdit" data-id="${u.id}">แก้ไข</button><button class="btn sm ghost" data-act="userReset" data-id="${u.id}">รีเซ็ตรหัส</button></div></td></tr>`).join('')}
    </tbody></table></div>`;
}
ACTIONS.userNew = () => form({ title: 'เพิ่มผู้ใช้', fields: USER_F(false), submit: async v => {
  const r = await api('saveUser', v); await reload();
  showSecret('สร้างบัญชีแล้ว', `ชื่อผู้ใช้ <b>${esc(r.user.username)}</b><br>รหัสชั่วคราว <b>${esc(r.temp_password)}</b>`); return false; } });
ACTIONS.userEdit = id => form({ title: 'แก้ไขผู้ใช้', values: D.users.find(u => u.id === id), fields: USER_F(true), submit: v => api('saveUser', Object.assign({ id }, v)) });
ACTIONS.userReset = id => { const u = D.users.find(x => x.id === id);
  form({ title: `รีเซ็ตรหัสผ่าน ${u.display_name}`, fields: [], note: 'ระบบจะสร้างรหัสชั่วคราวใหม่ และบังคับให้เปลี่ยนเมื่อเข้าใช้ครั้งถัดไป', okText: 'รีเซ็ต',
    submit: async () => { const r = await api('resetPassword', { id }); await reload(); showSecret('รีเซ็ตรหัสผ่านแล้ว', `ชื่อผู้ใช้ <b>${esc(u.username)}</b><br>รหัสชั่วคราว <b>${esc(r.temp_password)}</b>`); return false; } }); };

/* ---------- admin: permissions ---------- */
let PERM_DRAFT = null;
function pagePerms() {
  if (!PERM_DRAFT) PERM_DRAFT = JSON.parse(JSON.stringify(D.matrix));
  const menus = Object.keys(MENU_TH);
  return head('สิทธิ์การใช้งาน', 'คลิกที่ช่องเพื่อสลับ ไม่เห็น → ดู → แก้ไข · เมนูผู้ดูแลระบบล็อกไว้ให้ทีมมาตรฐานเท่านั้น',
      '<button class="btn ghost" data-act="permReset">ยกเลิกการเปลี่ยน</button><button class="btn" data-act="permSave">บันทึกสิทธิ์</button>') +
    `<div class="card tbl"><table><thead><tr><th>เมนู</th>${ROLES.map(r => `<th>${esc(ROLE_TH[r])}</th>`).join('')}</tr></thead><tbody>
    ${menus.map(m => `<tr><td><b>${esc(MENU_TH[m])}</b></td>${ROLES.map(r => { const lv = PERM_DRAFT[m][r], ch = lv !== D.matrix[m][r];
      return `<td><button class="perm-btn lv-${lv}" ${LOCKED.includes(m) ? 'disabled' : ''} data-act="permCycle" data-id="${m}|${r}" aria-label="${esc(MENU_TH[m])} ${esc(ROLE_TH[r])}: ${LV_TH[lv]}">${LV_TH[lv]}${ch ? ' •' : ''}</button></td>`; }).join('')}</tr>`).join('')}
    </tbody></table><p class="sub">การมองเห็นข้อมูลยังจำกัดตามขอบเขตเสมอ: พี่เลี้ยงเห็นเฉพาะนักศึกษาที่ดูแล หัวหน้าเห็นเฉพาะหน่วยงานตัวเอง นักศึกษาเห็นเฉพาะของตัวเอง</p></div>`;
}
ACTIONS.permCycle = id => { const [m, r] = id.split('|'); const order = ['none', 'view', 'edit']; PERM_DRAFT[m][r] = order[(order.indexOf(PERM_DRAFT[m][r]) + 1) % 3]; render(); };
ACTIONS.permReset = () => { PERM_DRAFT = null; render(); };
ACTIONS.permSave = async () => {
  const changes = [];
  Object.keys(PERM_DRAFT).forEach(m => ROLES.forEach(r => { if (PERM_DRAFT[m][r] !== D.matrix[m][r]) changes.push({ menu: m, role: r, level: PERM_DRAFT[m][r] }); }));
  if (!changes.length) return toast('ยังไม่มีการเปลี่ยนแปลง');
  try { await api('savePermissions', { changes }); PERM_DRAFT = null; toast(`บันทึกสิทธิ์ ${changes.length} รายการแล้ว`); await reload(); } catch (x) { toast(x.message); }
};

/* ---------- admin: setup ---------- */
const COHORT_F = [{ k: 'name', label: 'ชื่อรุ่น', req: true }, { k: 'start_date', label: 'วันเริ่ม', type: 'date', req: true }, { k: 'end_date', label: 'วันสิ้นสุด', type: 'date', req: true },
  { k: 'units', label: 'หน่วยงานที่รับ (คั่นด้วย ,)', full: true }, { k: 'status', label: 'สถานะ', type: 'select', options: [['planning', 'วางแผน'], ['active', 'กำลังฝึก'], ['closed', 'ปิดรุ่น']], blank: false }];
const TPL_F = [{ k: 'unit_type', label: 'กลุ่มแม่แบบ', hint: 'เช่น CDC, DC, ส่วนกลาง', req: true }, { k: 'code', label: 'รหัสหัวข้อ', req: true }, { k: 'name', label: 'ชื่อหัวข้อ', req: true },
  { k: 'days', label: 'จำนวนวันโดยประมาณ', type: 'number' }, { k: 'objective', label: 'วัตถุประสงค์', type: 'textarea' }, { k: 'activity', label: 'กิจกรรม / วิธีสอน', type: 'textarea' },
  { k: 'pass_criteria', label: 'เกณฑ์ผ่านเฉพาะหัวข้อ', type: 'textarea' }, { k: 'active', label: 'ใช้งานแม่แบบนี้', type: 'check', def: 'TRUE' }];
function pageSetup() {
  const st = { planning: 'วางแผน', active: 'กำลังฝึก', closed: 'ปิดรุ่น' };
  return head('รุ่นและแม่แบบหัวข้อ', '') +
    `<div class="card"><div class="head"><h2>รุ่นการฝึก</h2><button class="btn sm" data-act="cohortNew">เพิ่มรุ่น</button></div><div class="tbl"><table><thead><tr><th>รุ่น</th><th>ช่วงเวลา</th><th>หน่วยงาน</th><th>สถานะ</th><th></th></tr></thead><tbody>
    ${D.cohorts.map(c => `<tr><td><b>${esc(c.name)}</b></td><td>${fmtD(c.start_date)} – ${fmtD(c.end_date)}</td><td>${esc(c.units)}</td><td>${esc(st[c.status] || c.status)}</td><td><button class="btn sm ghost" data-act="cohortEdit" data-id="${c.id}">แก้ไข</button></td></tr>`).join('')}</tbody></table></div></div>
    <div class="card"><div class="head"><div><h2>แม่แบบหัวข้อเรียนรู้</h2><p class="sub">ใช้ใส่หัวข้อให้นักศึกษาใน INT-02 · แก้แม่แบบไม่กระทบหัวข้อที่ใส่ไปแล้ว</p></div><button class="btn sm" data-act="tplNew">เพิ่มหัวข้อแม่แบบ</button></div><div class="tbl"><table><thead><tr><th>กลุ่ม</th><th>รหัส</th><th>หัวข้อ</th><th>วัน</th><th>เกณฑ์ผ่าน</th><th>ใช้งาน</th><th></th></tr></thead><tbody>
    ${(D.templates || []).map(t => `<tr><td>${esc(t.unit_type)}</td><td><b>${esc(t.code)}</b></td><td>${esc(t.name)}</td><td>${esc(t.days)}</td><td>${esc(t.pass_criteria)}</td><td>${isTrue(t.active) ? pill('ใช้', 'ok') : pill('ปิด', 'gray')}</td><td><button class="btn sm ghost" data-act="tplEdit" data-id="${t.id}">แก้ไข</button></td></tr>`).join('')}</tbody></table></div></div>`;
}
ACTIONS.cohortNew = () => form({ title: 'เพิ่มรุ่น', values: { status: 'planning' }, fields: COHORT_F, submit: v => api('saveCohort', v) });
ACTIONS.cohortEdit = id => form({ title: 'แก้ไขรุ่น', values: D.cohorts.find(c => c.id === id), fields: COHORT_F, submit: v => api('saveCohort', Object.assign({ id }, v)) });
ACTIONS.tplNew = () => form({ title: 'เพิ่มหัวข้อแม่แบบ', fields: TPL_F, submit: v => api('saveTemplate', v) });
ACTIONS.tplEdit = id => form({ title: 'แก้ไขหัวข้อแม่แบบ', values: D.templates.find(t => t.id === id), fields: TPL_F, submit: v => api('saveTemplate', Object.assign({ id }, v)) });

/* ---------- admin: edit requests & audit ---------- */
const SHEET_TH = { Topics: 'INT-02 หัวข้อ', WeeklyLogs: 'INT-04 บันทึกรายสัปดาห์', Orientation: 'INT-03 ปฐมนิเทศ', Warnings: 'สัญญาณเตือน', Students: 'INT-01 นักศึกษา', Users: 'ผู้ใช้', Permissions: 'สิทธิ์', Cohorts: 'รุ่น', TopicTemplates: 'แม่แบบ', FollowUps: 'การติดตาม', EditRequests: 'คำขอแก้ไข' };
let AUDIT_Q = '';
function pageAudit() {
  const reqs = D.editRequests.slice().sort((a, b) => (a.status === 'pending' ? -1 : 1) - (b.status === 'pending' ? -1 : 1) || String(b.requested_at).localeCompare(a.requested_at));
  const q = AUDIT_Q.toLowerCase();
  const logs = (D.audit || []).filter(a => !q || [userName(a.user_id), a.action, a.sheet, a.record_id, a.field, a.before, a.after].join(' ').toLowerCase().includes(q));
  return head('คำขอแก้ไขและประวัติการแก้ไข', 'ประวัติทุกการบันทึกเก็บถาวร ลบไม่ได้') +
    `<div class="card"><h2>คำขอแก้ไข (ข้อมูลเกิน 3 วัน)</h2><div class="tbl"><table><thead><tr><th>วันที่ขอ</th><th>ผู้ขอ</th><th>ข้อมูล</th><th>ช่อง</th><th>เดิม → ใหม่</th><th>เหตุผล</th><th>สถานะ</th></tr></thead><tbody>
    ${reqs.map(r => `<tr><td>${fmtDT(r.requested_at)}</td><td>${esc(userName(r.requested_by))}</td><td>${esc(SHEET_TH[r.sheet] || r.sheet)}<br><span class="sub">${esc(r.record_id)}</span></td><td>${esc(r.field)}</td>
      <td>${esc(r.old_value) || '-'} → <b>${esc(r.new_value)}</b></td><td>${esc(r.reason)}</td>
      <td>${r.status === 'pending' ? `<div class="row"><button class="btn sm" data-act="reqOk" data-id="${r.id}">อนุมัติ</button><button class="btn sm ghost" data-act="reqNo" data-id="${r.id}">ไม่อนุมัติ</button></div>`
        : (r.status === 'approved' ? pill('อนุมัติ', 'ok') : pill('ไม่อนุมัติ', 'gray')) + `<br><span class="sub">${esc(userName(r.handled_by))} ${fmtD(r.handled_at)}</span>`}</td></tr>`).join('') || '<tr><td colspan="7" class="empty">ไม่มีคำขอ</td></tr>'}
    </tbody></table></div></div>
    <div class="card"><div class="head"><h2>ประวัติการแก้ไขล่าสุด</h2><label class="fl" for="aq">ค้นหา<input id="aq" value="${esc(AUDIT_Q)}" placeholder="ชื่อ, เมนู, รหัส"></label></div><div class="tbl"><table><thead><tr><th>เวลา</th><th>ผู้ใช้</th><th>การกระทำ</th><th>ข้อมูล</th><th>ช่อง</th><th>เดิม</th><th>ใหม่</th><th>เหตุผล</th></tr></thead><tbody>
    ${logs.slice(0, 200).map(a => `<tr><td>${fmtDT(a.at)}</td><td>${esc(userName(a.user_id))}</td><td>${esc(a.action)}</td><td>${esc(SHEET_TH[a.sheet] || a.sheet)}<br><span class="sub">${esc(a.record_id)}</span></td><td>${esc(a.field)}</td><td>${esc(a.before)}</td><td>${esc(a.after)}</td><td>${esc(a.reason)}</td></tr>`).join('') || '<tr><td colspan="8" class="empty">ไม่มีรายการ</td></tr>'}
    </tbody></table></div></div>`;
}
ACTIONS.reqOk = async id => { try { await api('handleEditRequest', { id, approve: true }); toast('อนุมัติและแก้ข้อมูลแล้ว'); await reload(); } catch (x) { toast(x.message); } };
ACTIONS.reqNo = async id => { try { await api('handleEditRequest', { id, approve: false }); toast('ไม่อนุมัติคำขอ'); await reload(); } catch (x) { toast(x.message); } };
document.addEventListener('input', e => { if (e.target.id === 'aq') { AUDIT_Q = e.target.value; clearTimeout(window._aq); window._aq = setTimeout(() => { const pos = e.target.selectionStart; render(); const el = $('#aq'); el.focus(); el.setSelectionRange(pos, pos); }, 300); } });

/* ---------- boot ---------- */
(async function boot() {
  if (!TOKEN) return renderLogin();
  try { await reload(); } catch (x) { renderLogin(x.message); }
})();
