/* شاشات الطالب */
(function () {
  const U = window.EdaraUI, { S, I, ICONS, ar, pct, esc, bold, donut } = U;
  const { DB, CFG } = window.Edara;
  const V = {};

  /* «تذكرني»: بنحفظ الإيميل بس عشان نملّي الخانة — مفيش أي كلمة مرور بتتخزن على الجهاز.
     البقاء مسجّل داخل بيجي من جلسة Supabase نفسها (توكن بيجدّد نفسه)، مش من الباسورد. */
  U.savedLogin = function () {
    try { return { email: localStorage.getItem('edara_last_email') || '', pass: '' }; }
    catch (e) { return { email: '', pass: '' }; }
  };
  U.saveLogin = function (email) {
    try { localStorage.setItem('edara_last_email', email || ''); localStorage.removeItem('edara_last_pass'); } catch (e) { }
  };
  U.clearSavedLogin = function () {
    try { localStorage.removeItem('edara_last_email'); localStorage.removeItem('edara_last_pass'); } catch (e) { }
  };
  /* النسخ القديمة كانت بتحفظ كلمة مرور المالك كنص صريح في localStorage.
     بنمسح أي قيمة زي دي من أي جهاز أول ما التطبيق يفتح، من غير ما ننقلها لحتة تانية. */
  U.scrubPasswords = function () {
    try {
      const kill = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (!k) continue;
        if (k === 'edara_last_pass') { kill.push(k); continue; }
        if (/pass/i.test(k) && !/^sb-/.test(k) && !/auth-token/.test(k)) kill.push(k);
      }
      kill.forEach(k => localStorage.removeItem(k));
      for (let i = 0; i < sessionStorage.length; i++) {
        const k = sessionStorage.key(i);
        if (!k) continue;
        if (k === 'edara_last_pass' || (/pass/i.test(k) && !/^sb-/.test(k) && !/auth-token/.test(k))) sessionStorage.removeItem(k);
      }
    } catch (e) { }
  };
  U.scrubPasswords();

  function subIcon(s) {
    const ic = ICONS[s.icon] || I.book;
    return '<div class="sub-ic tint-' + esc(s.color || 'blue') + '">' + ic + '</div>';
  }

  /* عين إظهار/إخفاء كلمة المرور */
  function bindEyes(scope) {
    (scope || document).querySelectorAll('.eye[data-eye]').forEach(btn => {
      btn.addEventListener('click', e => {
        e.preventDefault();
        const inp = btn.parentNode.querySelector('input');
        if (!inp) return;
        const show = inp.type === 'password';
        inp.type = show ? 'text' : 'password';
        btn.innerHTML = show ? I.eyeoff : I.eye;
        btn.setAttribute('aria-label', show ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور');
      });
    });
  }
  V.bindEyes = bindEyes;

  /* ---------------- دخول الطالب باسم المستخدم ---------------- */
  const SFLD = 'edara_student_fields';
  function savedFields() {
    try { return JSON.parse(localStorage.getItem(SFLD) || '{}'); } catch (e) { return {}; }
  }
  V.start = function () {
    const f = savedFields();
    return '<div class="page nonav" style="padding-bottom:0">' +
      '<div class="hero" style="padding-bottom:0"><div class="hero-in">' +
      '<div class="hero-top"><div style="display:flex;gap:6px;color:rgba(255,255,255,.6)">● ● ●</div><div class="small" style="color:rgba(255,255,255,.8)">' + ar('9:41') + '</div></div>' +
      '<div style="display:flex;justify-content:flex-start"><div class="logo-tile">إ.م</div></div>' +
      '<h1 style="margin-top:14px">إدارة مدرسية<br>' + CFG.year + '</h1>' +
      '<p>دبلوم الإدارة التربوية — جامعة جنوب الوادي، قنا<br>اكتب اسمك وادخل على طول، من غير باسورد</p>' +
      '</div></div>' +
      '<div class="sheet">' +
      '<div class="row between" style="margin-bottom:16px"><h2>ادخل باسمك</h2><span class="chip">' + I.user + ' طالب</span></div>' +
      '<form id="startForm">' +
      '<div class="field"><label>اسم المستخدم</label><input name="username" type="text" autocomplete="username" placeholder="ahmed2026" dir="ltr" value="' + esc(f.username || '') + '"></div>' +
      '<div class="field"><label>اسم الطالب</label><input name="name" type="text" autocomplete="name" placeholder="أحمد خليفة" value="' + esc(f.name || '') + '"></div>' +
      '<div class="checkline"><label><input type="checkbox" name="remember"' + (f.username ? ' checked' : ' checked') + '> تذكرنى على هذا الجهاز</label><a href="#/about">عن التطبيق</a></div>' +
      '<button class="btn btn-primary" type="submit">دخول</button>' +
      '</form>' +
      '<div class="callout blue" style="margin-top:14px"><div class="h">اسم المستخدم هو مفتاح حسابك</div>اكتب نفس الاسم كل مرة ترجع بيها، وهتلاقي تقدمك ودرجاتك وملاحظاتك زي ما سبتها. اسم جديد يبدأ من الأول.</div>' +
      '<div class="center small muted" style="margin-top:16px"><a href="#/about" style="color:#4f46e5;font-weight:700">عن التطبيق</a> · <a href="#/owner" style="color:#9aa3bd">لوحة المالك لها مدخل منفصل ومحمي</a><br>الإصدار ' + ar(CFG.version) + '</div>' +
      '</div></div>';
  };
  V.bindStart = function () {
    const f = document.getElementById('startForm');
    if (!f) return;
    f.addEventListener('submit', async e => {
      e.preventDefault();
      const u = f.username.value.trim(), n = f.name.value.trim(), remember = !!(f.remember && f.remember.checked);
      if (u.length < 3) return U.toast('اسم المستخدم لازم ٣ حروف على الأقل');
      if (n.length < 2) return U.toast('اكتب اسمك');
      const b = f.querySelector('button[type=submit]'); b.disabled = true; b.textContent = 'بندخل…';
      try {
        const st = await DB.studentLogin(u, n, remember);
        try {
          if (remember) localStorage.setItem(SFLD, JSON.stringify({ username: st.username, name: st.name }));
          else localStorage.removeItem(SFLD);
        } catch (e2) { }
        if (U.resetUserState) U.resetUserState();
        S.user = { id: st.id, username: st.username };
        S.profile = { id: st.id, name: st.name, role: 'student', status: 'approved', username: st.username };
        let target = null;
        try { target = sessionStorage.getItem('edara_after_login'); sessionStorage.removeItem('edara_after_login'); } catch (e3) { }
        location.hash = (target && target !== '#/' && target !== '#/start' && target !== '#/login') ? target : '#/';
      } catch (err) {
        U.toast(err.message); b.disabled = false; b.textContent = 'دخول';
      }
    });
  };

  /* ---------------- تسجيل الدخول ---------------- */
  V.login = function () {
    return '<div class="page nonav" style="padding-bottom:0">' +
      '<div class="hero" style="padding-bottom:0"><div class="hero-in">' +
      '<div class="hero-top"><div style="display:flex;gap:6px;color:rgba(255,255,255,.6)">● ● ●</div><div class="small" style="color:rgba(255,255,255,.8)">' + ar('9:41') + '</div></div>' +
      '<div style="display:flex;justify-content:flex-start"><div class="logo-tile">إ.م</div></div>' +
      '<h1 style="margin-top:14px">إدارة مدرسية<br>' + CFG.year + '</h1>' +
      '<p>دبلوم الإدارة التربوية — جامعة جنوب الوادي، قنا<br>كل مادة مع دكتورها، وكل فصل بشرحه وأسئلته</p>' +
      '</div></div>' +
      '<div class="sheet">' +
      '<div class="row between" style="margin-bottom:16px"><h2>تسجيل الدخول</h2><span class="chip">' + I.user + ' طالب</span></div>' +
      '<form id="loginForm">' +
      '<div class="field"><label>البريد الإلكتروني أو الموبايل</label><input name="email" type="text" autocomplete="username" placeholder="ahmed@example.com" value="' + esc(U.savedLogin().email) + '"></div>' +
      '<div class="field"><label>كلمة المرور</label><div class="pwwrap"><input name="password" type="password" autocomplete="current-password" placeholder="••••••••"><button type="button" class="eye" data-eye="password" aria-label="إظهار كلمة المرور">' + I.eye + '</button></div></div>' +
      '<div class="checkline"><label><input type="checkbox" name="remember" checked> تذكرني على هذا الجهاز</label><a href="#/forgot">نسيت كلمة المرور؟</a></div>' +
      '<button class="btn btn-primary" type="submit">دخول</button>' +
      '</form>' +
      '<div class="divider">أو</div>' +
      '<a class="btn btn-outline" href="#/register">إنشاء حساب طالب جديد</a>' +
      '<div style="margin-top:18px">' +
      '<div class="feat"><div class="ic">' + I.layers + '</div><span>' + ar(CFG.subjectsCount || 9) + ' مواد، كل مادة تحت دكتورها</span></div>' +
      '<div class="feat"><div class="ic">' + I.edit + '</div><span>شرح وأهم نقاط وأسئلة لكل فصل</span></div>' +
      '<div class="feat"><div class="ic">' + I.chart + '</div><span>امتحان كامل لكل مادة وتقدمك قدامك</span></div>' +
      '</div>' +
      '<div class="center small muted" style="margin-top:16px"><a href="#/about" style="color:#4f46e5;font-weight:700">عن التطبيق</a> · <a href="#/owner" style="color:#9aa3bd">لوحة المالك لها مدخل منفصل ومحمي</a><br>الإصدار ' + ar(CFG.version) + '</div>' +
      '</div></div>';
  };
  V.bindLogin = function () {
    const f = document.getElementById('loginForm');
    f.addEventListener('submit', async e => {
      e.preventDefault();
      const b = f.querySelector('button'); b.disabled = true; b.textContent = 'جاري الدخول...';
      try {
        await DB.signIn(f.email.value.trim(), f.password.value, !!(f.remember && f.remember.checked));
        const s = await DB.session();
        if (!s) throw new Error('مش قادر أفتح الجلسة، جرّب تاني');
        if (U.resetUserState) U.resetUserState();
        S.user = s.user; S.profile = s.profile;
        if (f.remember && f.remember.checked) U.saveLogin(f.email.value.trim());
        else U.clearSavedLogin();
        let target = null;
        try { target = sessionStorage.getItem('edara_after_login'); sessionStorage.removeItem('edara_after_login'); } catch (e) { }
        const isOwner = !!(s.profile && s.profile.role === 'owner');
        const deep = !!(target && target !== '#/login' && target !== '#/' && target !== '#');
        if (deep) location.hash = target;
        else location.hash = isOwner ? '#/owner/dashboard' : '#/';
      } catch (err) {
        U.toast(err.message); b.disabled = false; b.textContent = 'دخول';
      }
    });
    bindEyes(f);
  };

  /* ---------------- نسيت كلمة المرور ---------------- */
  V.forgot = function () {
    return '<div class="page nonav">' +
      '<div class="topbar"><a class="iconbtn ghost" href="#/login">' + I.chev + '</a><b style="font-size:16px">نسيت كلمة المرور</b><span style="width:40px"></span></div>' +
      '<div class="pad">' +
      '<div class="card"><div class="row" style="gap:10px;align-items:flex-start">' +
      '<span class="ic" style="width:34px;height:34px;border-radius:10px;flex:none">' + I.user + '</span>' +
      '<div><b style="font-size:14px">كلمة المرور بتتغير من صاحب المنصة</b>' +
      '<div class="small muted" style="margin-top:6px;line-height:1.9">مفيش إيميل بيتصرف لوحده في النسخة دي، عشان محدش غير صاحب المنصة يقدر يغيّر كلمة مرورك. ابعتله إيميلك، وهو بيديك كلمة مرور جديدة من شاشة المستخدمين في ثانية.</div>' +
      '</div></div></div>' +
      '<div class="card" style="margin-top:12px">' +
      '<div class="small muted">الإيميل اللي سجلت بيه</div>' +
      '<div class="field" style="margin-top:8px"><input id="fpEmail" type="email" placeholder="ahmed@example.com" value="' + esc(U.savedLogin().email) + '"></div>' +
      '<button class="btn btn-primary" id="fpCopy" style="margin-top:10px">انسخ الرسالة وابعتها لصاحب المنصة</button>' +
      '<div class="small" id="fpOut" style="margin-top:10px;line-height:1.9;color:#4f46e5;word-break:break-word"></div>' +
      '</div>' +
      '<a class="btn btn-outline" href="#/login" style="margin-top:14px">رجوع لتسجيل الدخول</a>' +
      '</div></div>';
  };
  V.bindForgot = function () {
    const b = document.getElementById('fpCopy');
    if (!b) return;
    b.addEventListener('click', () => {
      const em = (document.getElementById('fpEmail') || {}).value || '';
      const msg = 'مرحبًا، نسيت كلمة المرور بتاعة حسابي في تطبيق إدارة مدرسية ٢٠٢٦ / ٢٠٢٧.\nالإيميل: ' + (em.trim() || '...') + '\nمحتاج كلمة مرور جديدة، شكرًا.';
      const out = document.getElementById('fpOut');
      if (out) out.textContent = msg;
      if (U.copyText) U.copyText(msg, b);
      U.toast('الرسالة اتنسخت — ابعتها لصاحب المنصة');
    });
  };

  /* ---------------- إنشاء حساب ---------------- */
  V.register = function () {
    return '<div class="page nonav" style="padding-bottom:0">' +
      '<div class="hero" style="padding-bottom:0"><div class="hero-in">' +
      '<div class="hero-top"><a class="iconbtn ghost" href="#/login" style="color:#fff">' + I.chev + '</a><div class="small" style="color:rgba(255,255,255,.8)">' + ar('9:41') + '</div></div>' +
      '<h1>حساب طالب جديد</h1><p>اكتب اسمك زي ما هو في الكلية، هو اللي هيظهر في نتايجك.</p>' +
      '</div></div>' +
      '<div class="sheet"><form id="regForm">' +
      '<div class="field"><label>الاسم بالكامل</label><input name="name" placeholder="أحمد خليفة"></div>' +
      '<div class="field"><label>البريد الإلكتروني</label><input name="email" type="email" placeholder="ahmed@example.com"></div>' +
      '<div class="field"><label>كلمة المرور</label><div class="pwwrap"><input name="password" type="password" autocomplete="new-password" placeholder="٦ حروف على الأقل"><button type="button" class="eye" data-eye="password" aria-label="إظهار كلمة المرور">' + I.eye + '</button></div></div>' +
      '<div class="field"><label>تأكيد كلمة المرور</label><div class="pwwrap"><input name="password2" type="password" autocomplete="new-password" placeholder="••••••••"><button type="button" class="eye" data-eye="password2" aria-label="إظهار كلمة المرور">' + I.eye + '</button></div></div>' +
      '<div class="checkline"><label><input type="checkbox" name="remember" checked> تذكرني على هذا الجهاز</label><a href="#/about">عن التطبيق</a></div>' +
      '<button class="btn btn-primary" type="submit">إنشاء الحساب</button>' +
      '<div class="center small muted" style="margin-top:14px">عندك حساب؟ <a href="#/login" style="color:#4f46e5;font-weight:700">سجّل دخول</a></div>' +
      '</form></div></div>';
  };
  V.bindRegister = function () {
    const f = document.getElementById('regForm');
    bindEyes(f);
    f.addEventListener('submit', async e => {
      e.preventDefault();
      const name = f.name.value.trim(), email = f.email.value.trim(), p1 = f.password.value, p2 = f.password2.value;
      if (name.length < 3) return U.toast('اكتب اسمك بالكامل');
      if (!/^\S+@\S+\.\S+$/.test(email)) return U.toast('صيغة البريد غير صحيحة');
      if (p1.length < 6) return U.toast('كلمة المرور لازم ٦ حروف على الأقل');
      if (p1 !== p2) return U.toast('كلمتا المرور مش زي بعض');
      const b = f.querySelector('button[type=submit]'); b.disabled = true; b.textContent = 'جاري الإنشاء...';
      try {
        await DB.signUp(name, email, p1, !!(f.remember && f.remember.checked));
        const s = await DB.session();
        if (s) { S.user = s.user; S.profile = s.profile; location.hash = '#/'; }
        else location.hash = '#/login';
      } catch (err) { U.toast(err.message); b.disabled = false; b.textContent = 'إنشاء الحساب'; }
    });
  };

  /* ---------------- التذييل السفلي ---------------- */
  function nav(active, cls) {
    const items = [['#/', 'الرئيسية', I.home], ['#/subjects', 'موادي', I.layers], ['#/exams', 'الاختبارات', I.edit], ['#/progress', 'تقدمي', I.chart]];
    return '<div class="nav' + (cls ? ' ' + cls : '') + '">' + items.map(([h, t, ic]) =>
      '<a href="' + h + '" class="' + (active === h ? 'on' : '') + '"><span class="nvi">' + ic + '</span><span>' + t + '</span></a>').join('') + '</div>';
  }
  V.nav = nav;

  /* ---------------- الرئيسية ---------------- */
  /* ================= pilot44: ذاكر إيه النهاردة، التذكير، الكروت، PDF، الوضع الليلي ================= */
  const MOON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z"/></svg>';
  const SUN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4"/></svg>';
  const THEME_KEY = 'edara_theme';
  function themeNow() { try { return localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light'; } catch (e) { return 'light'; } }
  function themeIcon() { return themeNow() === 'dark' ? SUN : MOON; }
  function applyTheme(t) {
    try { localStorage.setItem(THEME_KEY, t === 'dark' ? 'dark' : 'light'); } catch (e) { }
    try {
      if (t === 'dark') document.documentElement.setAttribute('data-theme', 'dark');
      else document.documentElement.removeAttribute('data-theme');
      const m = document.querySelector('meta[name=theme-color]');
      if (m) m.setAttribute('content', t === 'dark' ? '#0f1424' : '#4f46e5');
    } catch (e) { }
  }
  function toggleTheme() {
    const t = themeNow() === 'dark' ? 'light' : 'dark';
    applyTheme(t);
    document.querySelectorAll('#themeBtn').forEach(b => { b.innerHTML = themeIcon(); });
    U.toast(t === 'dark' ? 'الوضع الليلي اتفعّل' : 'الوضع العادي رجع');
  }
  V.toggleTheme = toggleTheme;
  U.toggleTheme = toggleTheme;
  applyTheme(themeNow());

  /* ---------- تخزين محلي: موعد الامتحان وإعدادات التذكير ---------- */
  function dayKey(d) { try { return new Date(d).toISOString().slice(0, 10); } catch (e) { return ''; } }
  function getExam() { try { const v = JSON.parse(localStorage.getItem('edara_exam_v1') || 'null'); return v && v.date ? v : null; } catch (e) { return null; } }
  function setExam(v) { try { if (v) localStorage.setItem('edara_exam_v1', JSON.stringify(v)); else localStorage.removeItem('edara_exam_v1'); } catch (e) { } }
  function remSettings() { try { return Object.assign({ on: false }, JSON.parse(localStorage.getItem('edara_rem_v1') || '{}')); } catch (e) { return { on: false }; } }
  function setRem(v) { try { localStorage.setItem('edara_rem_v1', JSON.stringify(v)); } catch (e) { } }
  function flashLast() { try { const v = JSON.parse(localStorage.getItem('edara_flash_v1') || 'null'); return v && v.at && (Date.now() - v.at) < 30 * 86400000 ? v : null; } catch (e) { return null; } }
  function saveFlash(known, total) { try { localStorage.setItem('edara_flash_v1', JSON.stringify({ known, total, at: Date.now() })); } catch (e) { } }
  function lastStudyDays() {
    let last = '';
    (S.attempts || []).forEach(a => { const t = a.created_at || ''; if (t > last) last = t; });
    if (!last) return null;
    const d = Math.floor((Date.now() - new Date(last).getTime()) / 86400000);
    return isNaN(d) ? null : d;
  }
  function examDays(ex) {
    if (!ex || !ex.date) return null;
    const t = new Date(ex.date + 'T09:00:00').getTime();
    if (isNaN(t)) return null;
    return Math.ceil((t - Date.now()) / 86400000);
  }

  /* ---------- إشعارات ---------- */
  async function notify(title, body) {
    try {
      const reg = await navigator.serviceWorker.ready;
      if (reg && reg.showNotification) { await reg.showNotification(title, { body, icon: 'icon-192.png', badge: 'icon-192.png', dir: 'rtl', lang: 'ar', tag: 'edara-daily' }); return true; }
    } catch (e) { }
    try { new Notification(title, { body, dir: 'rtl', lang: 'ar' }); return true; } catch (e) { }
    return false;
  }
  async function maybeNotify() {
    const st = remSettings();
    if (!st.on) return;
    try { if (!('Notification' in window) || Notification.permission !== 'granted') return; } catch (e) { return; }
    const today = dayKey(Date.now());
    if (st.lastNotif === today) return;
    const ex = getExam(), ed = examDays(ex);
    const d = lastStudyDays();
    let title = '', body = '';
    if (ed !== null && ed >= 0 && ed <= 7) { title = 'فاضل ' + ar(ed) + ' يوم على الامتحان'; body = 'افتح التطبيق وذاكر فصلين النهاردة — ١٠ دقايق كفاية'; }
    else if (d === null || d >= 1) { title = 'لسه مذاكرتش النهاردة'; body = '١٠ دقايق مراجعة تفرق — ابدأ من «ذاكر إيه النهاردة»'; }
    else return;
    if (await notify(title, body)) { st.lastNotif = today; setRem(st); }
  }
  U.maybeNotify = maybeNotify;

  /* ---------- ملف التقويم (.ics) ---------- */
  function icsEsc(t) { return String(t || '').replace(/\\/g, '\\\\').replace(/[;,]/g, m => '\\' + m).replace(/\n/g, '\\n'); }
  function icsText(title, dateStr, desc) {
    const d = String(dateStr || '').replace(/-/g, '');
    const stamp = new Date().toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
    return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Edara//AR//EN', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT',
      'UID:edara-exam-' + d + '@edara-app', 'DTSTAMP:' + stamp, 'DTSTART;VALUE=DATE:' + d, 'DTEND;VALUE=DATE:' + d,
      'SUMMARY:' + icsEsc(title), 'DESCRIPTION:' + icsEsc(desc), 'BEGIN:VALARM', 'TRIGGER:-P1D', 'ACTION:DISPLAY',
      'DESCRIPTION:' + icsEsc(title), 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  }
  function downloadIcs() {
    const ex = getExam();
    if (!ex) { U.toast('حدّد موعد الامتحان الأول'); return; }
    const s = S.subjects.find(x => x.id === ex.sid);
    const name = s ? s.name : 'امتحان';
    const txt = icsText('امتحان ' + name, ex.date, 'من تطبيق إدارة مدرسية ' + CFG.year);
    try {
      const blob = new Blob(['\ufeff' + txt], { type: 'text/calendar;charset=utf-8' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'edara-exam-' + ex.date + '.ics';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => { try { URL.revokeObjectURL(a.href); } catch (e) { } }, 4000);
      U.toast('ملف التقويم اتنزّل — افتحه يضيف الموعد والتنبيه');
    } catch (e) { U.toast('مش قادر أنزّل الملف هنا'); }
  }

  /* ---------- «ذاكر إيه النهاردة» ---------- */
  async function todayCard(chaptersBySubject, best) {
    const sc = {};
    (S.attempts || []).forEach(a => {
      const b = a.breakdown || {}; const o = (b.mcq ? b.mcq.p : 0) + (b.tf ? b.tf.p : 0);
      if (!o) return;
      const p = Math.round((a.score / o) * 100);
      const c = sc[a.subject_id] || (sc[a.subject_id] = { sum: 0, n: 0 });
      c.sum += p; c.n++;
    });
    const avgOf = id => (sc[id] && sc[id].n) ? Math.round(sc[id].sum / sc[id].n) : null;
    let weak = null;
    S.subjects.forEach(s => { const a = avgOf(s.id); if (a === null) return; if (!weak || a < weak.avg) weak = { s, avg: a }; });
    const lastCh = {};
    (S.attempts || []).forEach(a => { if (a.chapter_id) { const t = a.created_at || ''; if (!lastCh[a.chapter_id] || t > lastCh[a.chapter_id]) lastCh[a.chapter_id] = t; } });

    /* أخطاء كل فصل: بنقراها للمادة الأضعف بس، عشان الصفحة تفضل سريعة */
    const mk = {};
    try {
      const rows = await DB.mistakes();
      const sid = (weak && weak.s) ? weak.s.id : (S.subjects[0] && S.subjects[0].id);
      if (rows && rows.length && sid) {
        const qs = await DB.subjectQuestions(sid);
        const byId = {}; (qs || []).forEach(q => byId[q.id] = q.chapter_id);
        rows.forEach(r => { const c = byId[r.question_id]; if (c) mk[c] = (mk[c] || 0) + 1; });
      }
    } catch (e) { }

    const cand = [];
    S.subjects.forEach(s => {
      const chs = chaptersBySubject[s.id] || [];
      chs.forEach(ch => {
        const p = U.chapterPct(ch, best);
        if (p >= 100) return;
        const isWeak = !!(weak && weak.s.id === s.id);
        const m = mk[ch.id] || 0;
        let score = 0, why = '';
        if (m) { score = 100 + Math.min(40, m * 6); why = 'عندك ' + ar(m) + ' سؤال غلط هنا'; }
        else if (p > 0) { score = 70 + (100 - p) / 4; why = 'وقفت عند ' + pct(p) + ' — كمّل'; }
        else { score = 40; why = 'لسه مفتحتهوش'; }
        if (isWeak) score += 12;
        const lt = lastCh[ch.id];
        if (lt) {
          const days = Math.floor((Date.now() - new Date(lt).getTime()) / 86400000);
          if (days >= 3) { score += 4; if (!m) why = 'آخر مرة ذاكرته من ' + ar(days) + ' يوم'; }
        }
        cand.push({ ch, sid: s.id, sname: s.name, p, why, score });
      });
    });
    cand.sort((x, y) => y.score - x.score);
    const picks = cand.slice(0, 3);
    const d = lastStudyDays();
    const hi = d === null ? 'أول خطوة النهاردة' : d === 0 ? 'ذاكرت النهاردة — كمّل شوية' : d === 1 ? 'آخر مذاكرة كانت امبارح' : 'آخر مذاكرة من ' + ar(d) + ' يوم';

    if (!picks.length) {
      return '<div class="todaycard"><div class="th"><b>ذاكر إيه النهاردة</b><span class="chip glass">' + ar(S.subjects.length) + ' مواد</span></div>' +
        '<div class="empty-line">' + (S.subjects.length ? 'خلصت كل الفصول المتاحة 🎉 راجع كارت أو اعمل امتحان مادة.' : 'المحتوى لسه بيترفع — أول ما يجهز هنقترح عليك فصول.') + '</div></div>';
    }
    return '<div class="todaycard">' +
      '<div class="th"><b>ذاكر إيه النهاردة</b><span class="chip glass">' + ar(picks.length) + ' فصول</span></div>' +
      '<div class="tsub">' + hi + (weak ? ' · أضعف مادة: ' + esc(weak.s.name) : '') + '</div>' +
      '<div class="titems">' + picks.map((x, i) =>
        '<a class="todayitem" href="#/chapter/' + x.ch.id + '"><span class="tn">' + ar(i + 1) + '</span>' +
        '<div class="tx"><div class="ta">' + esc(x.ch.title) + '</div><div class="tb">' + esc(x.sname) + ' · ' + x.why + '</div></div>' +
        '<span class="tc">' + I.chev + '</span></a>').join('') + '</div>' +
      '<div class="tfoot"><a class="btn" href="#/flash">مراجعة ٥ دقايق</a><a class="btn" href="#/reminders">موعد الامتحان</a></div>' +
      '</div>';
  }

  function examCard() {
    const ex = getExam();
    const ed = examDays(ex);
    const s = ex ? S.subjects.find(x => x.id === ex.sid) : null;
    if (ex && ed !== null) {
      const chs = (S.subjects.find(x => x.id === ex.sid)) ? null : null;
      const line = ed > 1 ? 'فاضل ' + ar(ed) + ' يوم' : ed === 1 ? 'فاضل يوم واحد' : ed === 0 ? 'الامتحان النهاردة' : 'الموعد فات — عدّله';
      return '<div class="remcard"><div class="ri">' + I.bell + '</div><div class="rt">' +
        '<div class="ra">' + line + ' — ' + esc(s ? s.name : 'امتحان') + '</div>' +
        '<div class="rb">' + ar(ex.date.split('-').reverse().map((v, i) => i === 0 ? v : v).join('/')) + ' · ' + (ed >= 0 ? 'التطبيق بيحسب الباقي' : 'تعديل الموعد') + '</div></div>' +
        '<a class="go" href="#/reminders">تعديل</a></div>';
    }
    return '<a class="remcard" href="#/reminders" style="display:flex"><div class="ri">' + I.bell + '</div><div class="rt">' +
      '<div class="ra">حدّد موعد امتحانك</div><div class="rb">هنحسبلك الباقي ونطلّع ملف للتقويم</div></div><span class="go">' + I.chev + '</span></a>';
  }

  /* ---------- كروت المراجعة السريعة ---------- */
  let FL = null;
  /* دالة واحدة توقف مؤقّت الكروت — الملف مقسّم لأكتر من بلوك، فالمسار بينده عليها من برّه */
  U.flashStop = function () { if (FL && FL.timer) { clearInterval(FL.timer); FL.timer = null; } FL = null; };
  function paraList(v) { if (Array.isArray(v)) return v.filter(Boolean); if (typeof v === 'string') return v.split(/\n+/).map(x => x.trim()).filter(Boolean); return []; }
  function firstLine(t) { const x = String(t || '').replace(/\s+/g, ' ').trim(); if (!x) return ''; const m = x.split(/[.؟!،]/)[0]; return (m || x).slice(0, 90); }
  function shuffle(a) { const r = a.slice(); for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = r[i]; r[i] = r[j]; r[j] = t; } return r; }
  async function buildDeck(scope) {
    const subs = await DB.subjects();
    const list = (scope && scope !== 'all') ? subs.filter(s => s.id === scope) : subs;
    const cards = [];
    for (const s of list) {
      const chs = await (DB.chapterBody ? DB.chapterBody(s.id) : DB.chapters(s.id)).catch(() => []);
      (chs || []).forEach(ch => {
        const pts = (ch.points || []).filter(p => p && (p.title || p.body));
        if (pts.length) pts.forEach((p, i) => cards.push({ k: p.title || firstLine(p.body) || ('نقطة ' + ar(i + 1)), a: p.body || '', ch: ch.id, cht: ch.title, sname: s.name }));
        else (ch.elements || []).filter(e => e && (e.term || e.definition)).forEach(e => cards.push({ k: e.term || '', a: e.definition || '', ch: ch.id, cht: ch.title, sname: s.name }));
      });
    }
    return shuffle(cards).slice(0, 18);
  }
  function flashResultHtml() {
    const total = FL.deck.length, known = FL.known, unk = FL.unknown;
    const p = total ? Math.round(known / total * 100) : 0;
    return '<div class="page"><div class="topbar"><a class="iconbtn ghost" href="#/flash">' + I.chev + '</a><b style="font-size:16px">نتيجة المراجعة</b><span style="width:40px"></span></div>' +
      '<div class="pad"><div class="flashres"><div class="box"><div class="n" style="color:#0b7a58">' + ar(known) + '</div><div class="l">عرفتها</div></div>' +
      '<div class="box"><div class="n" style="color:#b3261e">' + ar(unk.length) + '</div><div class="l">مش عارفها</div></div></div>' +
      '<div class="card" style="margin-top:12px;text-align:center"><div class="small muted">نتيجتك السريعة</div><div style="font-size:26px;font-weight:800;margin-top:4px">' + pct(p) + '</div>' +
      '<div class="bar" style="margin-top:10px"><i style="width:' + p + '%"></i></div></div>' +
      (unk.length ? '<div class="section-title"><h2>راجعهم تاني (' + ar(unk.length) + ')</h2></div>' +
        unk.slice(0, 8).map(c => '<div class="misscard"><div class="mq">' + esc(c.k) + '</div><div class="small muted" style="margin-top:4px">' + esc(c.cht || '') + '</div>' +
          '<a class="mlink" href="#/chapter/' + c.ch + '">افتح الفصل ›</a></div>').join('') : '') +
      '<div class="row" style="gap:10px;margin-top:14px"><button class="btn btn-primary" id="flashAgain">جلسة تانية</button><a class="btn btn-outline" href="#/flash">اختار مادة</a></div>' +
      '</div></div>';
  }
  V.flash = async function (scope) {
    const last = flashLast();
    if (!scope) {
      const subs = await DB.subjects();
      return '<div class="page"><div class="topbar"><a class="iconbtn ghost" href="#/">' + I.chev + '</a><b style="font-size:16px">مراجعة ٥ دقايق</b><span style="width:40px"></span></div>' +
        '<div class="pad"><div class="card"><div class="row between"><b>اختار مادة</b>' + (last ? '<span class="chip">آخر جلسة ' + ar(last.known) + ' من ' + ar(last.total) + '</span>' : '') + '</div>' +
        '<div class="small muted" style="margin:6px 0 12px">كروت سريعة من أهم نقاط كل فصل — وش وضهر، وتقول «أعرفها» أو «مش عارفها».</div>' +
        (subs.length ? '<div class="rows">' + subs.map((s, i) => '<a class="lrow" href="#/flash/' + s.id + '"><span class="ic">' + ar(i + 1) + '</span>' +
          '<div class="tx"><div class="a">' + esc(s.name) + '</div><div class="b">كروت الفصول</div></div><span class="chev">' + I.chev + '</span></a>').join('') + '</div>' : '<div class="empty">مفيش مواد</div>') +
        '<a class="btn btn-outline" style="margin-top:12px" href="#/flash/all">كل المواد مع بعض</a></div></div></div>';
    }
    if (!FL || FL.scope !== scope) {
      const deck = await buildDeck(scope);
      if (!deck.length) return '<div class="page nonav"><div class="empty">مفيش كروت متاحة للمادة دي</div><div class="center"><a class="btn btn-outline btn-sm" href="#/flash">اختار مادة تانية</a></div></div>';
      FL = { scope, deck, i: 0, known: 0, unknown: [], left: 300, done: false, timer: null };
      FL.timer = setInterval(() => {
        if (!FL || FL.done) return;
        FL.left--;
        const el = document.getElementById('flashTime');
        if (el) el.textContent = U.mmss(FL.left);
        if (FL.left <= 0) { FL.done = true; if (FL.timer) { clearInterval(FL.timer); FL.timer = null; } saveFlash(FL.known, FL.deck.length); try { U.route(); } catch (e) { } }
      }, 1000);
    }
    if (FL.done || FL.i >= FL.deck.length) return flashResultHtml();
    const c = FL.deck[FL.i];
    return '<div class="page"><div class="topbar"><a class="iconbtn ghost" href="#/flash">' + I.chev + '</a><b style="font-size:15px">مراجعة سريعة</b>' +
      '<span class="flashtime">' + I.clock + ' <span id="flashTime">' + U.mmss(FL.left) + '</span></span></div>' +
      '<div class="pad"><div class="row between small muted" style="margin-bottom:8px"><span>كارت ' + ar(FL.i + 1) + ' من ' + ar(FL.deck.length) + '</span><span>' + esc(c.sname || '') + '</span></div>' +
      '<div class="bar" style="margin-bottom:14px"><i style="width:' + Math.round(FL.i / FL.deck.length * 100) + '%"></i></div>' +
      '<div class="flashcard" id="flashCard"><div class="fk">' + esc(c.cht || '') + '</div><div class="fq">' + esc(c.k) + '</div>' +
      '<div class="fa">' + bold(c.a || '') + '</div><div class="fhint" id="flashHint">دوس على الكارت تشوف الإجابة</div></div>' +
      '<div class="flashbar" style="margin-top:14px"><button class="btn btn-unknown" data-fk="0">مش عارفها</button><button class="btn btn-known" data-fk="1">أعرفها</button></div>' +
      '<div class="center small muted" style="margin-top:10px"><a href="#/chapter/' + c.ch + '">افتح الفصل كامل</a></div></div></div>';
  };
  V.bindFlash = function () {
    const card = document.getElementById('flashCard');
    if (card) card.addEventListener('click', () => { card.classList.toggle('flipped'); const h = document.getElementById('flashHint'); if (h) h.style.display = 'none'; });
    document.querySelectorAll('[data-fk]').forEach(b => b.addEventListener('click', () => {
      if (!FL || FL.done) return;
      if (b.dataset.fk === '1') FL.known++; else FL.unknown.push(FL.deck[FL.i]);
      FL.i++;
      if (FL.i >= FL.deck.length) { FL.done = true; if (FL.timer) { clearInterval(FL.timer); FL.timer = null; } saveFlash(FL.known, FL.deck.length); }
      U.route();
    }));
    const again = document.getElementById('flashAgain');
    if (again) again.addEventListener('click', () => { FL = null; U.route(); });
  };

  /* ---------- تصدير ملخص الفصل PDF ---------- */
  V.printChapter = async function (id) {
    const rc = await DB.resolveChapter(id).catch(() => null);
    const sid = rc ? rc.subjectId : id.replace(/-\d+$/, '');
    let chs = await (DB.chapterBody ? DB.chapterBody(sid) : DB.chapters(sid)).catch(() => []);
    const ch = (chs || []).find(c => c.id === id) || (rc && rc.chapter);
    if (!ch) return '<div class="page nonav"><div class="empty">الفصل مش موجود</div></div>';
    const s = S.subjects.find(x => x.id === sid);
    const els = (ch.elements || []).filter(e => e && (e.term || e.explanation || e.definition));
    const secs = ch.explain || [];
    const pts = ch.points || [];
    let body = '';
    if (els.length) {
      body = '<h2>شرح الفصل</h2>' + els.map(e => '<div class="pel"><div class="pt">' + esc(e.term || '') + '</div>' +
        (e.definition ? '<div class="pd">' + bold(e.definition) + '</div>' : '') +
        paraList(e.explanation).map(t => '<p class="pp">' + bold(t) + '</p>').join('') +
        (e.example ? '<div class="pd"><b>مثال: </b>' + bold(e.example) + '</div>' : '') + '</div>').join('');
    } else if (secs.length) {
      body = '<h2>شرح الفصل</h2>' + secs.map(x => '<div class="pel">' + (x.heading ? '<div class="pt">' + esc(x.heading) + '</div>' : '') +
        (x.paragraphs || []).map(t => '<p class="pp">' + bold(t) + '</p>').join('') +
        (x.key_idea ? '<div class="pd"><b>الفكرة المهمة: </b>' + bold(x.key_idea) + '</div>' : '') + '</div>').join('');
    }
    if (pts.length) body += '<h2>أهم النقاط</h2>' + pts.map((p, i) => '<div class="ppoint"><span class="pn">' + ar(i + 1) + '</span><div>' +
      (p.title ? '<b>' + esc(p.title) + '</b> — ' : '') + bold(p.body || '') + '</div></div>').join('');
    return '<div class="page nonav" style="padding-bottom:24px"><div class="printbar no-print"><a class="btn btn-outline" href="#/chapter/' + id + '">رجوع</a>' +
      '<button class="btn btn-primary" id="doPrint">اطبع / احفظ PDF</button></div>' +
      '<div class="pad"><div class="printdoc"><h1>' + esc(ch.title) + '</h1>' +
      '<div class="pmeta">' + esc(s ? s.name : '') + (s && s.doctor ? ' — ' + esc(s.doctor) : '') + ' · الفصل ' + ar(ch.number) + (ch.pages ? ' · صفحات ' + esc(ch.pages) : '') + ' · إدارة مدرسية ' + CFG.year + '</div>' +
      body + '</div></div></div>';
  };
  V.bindPrint = function () { const b = document.getElementById('doPrint'); if (b) b.addEventListener('click', () => { try { window.print(); } catch (e) { U.toast('المتصفح مش سامح بالطباعة هنا'); } }); };

  /* ---------- صفحة التذكير وموعد الامتحان ---------- */
  V.reminders = function () {
    const ex = getExam();
    const st = remSettings();
    const perm = (() => { try { return ('Notification' in window) ? Notification.permission : 'unsupported'; } catch (e) { return 'unsupported'; } })();
    return '<div class="page"><div class="topbar"><a class="iconbtn ghost" href="#/">' + I.chev + '</a><b style="font-size:16px">التذكير وموعد الامتحان</b><span style="width:40px"></span></div>' +
      '<div class="pad"><div class="card"><b>موعد الامتحان</b>' +
      '<div class="small muted" style="margin:6px 0 12px">حدّده مرة واحدة، والتطبيق يحسب الباقي ويطلّع ملف تحطه في تقويم موبايلك.</div>' +
      '<div class="field"><label>المادة</label><select id="exSub">' + S.subjects.map(s => '<option value="' + s.id + '"' + (ex && ex.sid === s.id ? ' selected' : '') + '>' + esc(s.name) + '</option>').join('') + '</select></div>' +
      '<div class="field"><label>تاريخ الامتحان</label><input id="exDate" type="date" value="' + (ex ? ex.date : '') + '"></div>' +
      '<button class="btn btn-primary" id="saveExam">حفظ الموعد</button>' +
      (ex ? '<button class="btn btn-outline" id="icsBtn" style="margin-top:8px">أضف للتقويم (.ics)</button><button class="btn btn-ghost" id="delExam" style="margin-top:8px">امسح الموعد</button>' : '') +
      '</div>' +
      '<div class="card" style="margin-top:12px"><b>تذكير المذاكرة</b>' +
      '<div class="remrow"><div><div class="lab">تذكير يومي</div><div class="hint">إشعار «لسه مذاكرتش النهاردة» — بيظهر لما تفتح التطبيق (مفيش سيرفر يبعت وانت مقفول)</div></div>' +
      '<button class="switch ' + (st.on ? 'on' : '') + '" id="remSwitch" aria-label="تذكير يومي"></button></div>' +
      '<div class="remrow"><div><div class="lab">حالة الإشعارات</div><div class="hint">' +
      (perm === 'granted' ? 'مسموح — الإشعار هيظهر على الجهاز' : perm === 'denied' ? 'مرفوض من إعدادات المتصفح — فعّله من إعدادات الموقع' : perm === 'unsupported' ? 'المتصفح ده مش بيدعم الإشعارات' : 'لسه مطلبش إذن — دوّر التذكير وهو هيطلب') +
      '</div></div><button class="btn btn-outline btn-sm" id="testNotif">جرّب</button></div>' +
      '</div>' +
      '<div class="callout amber" style="margin-top:12px"><div class="h">إيه اللي بيشتغل فعلًا؟</div>' +
      'الإشعار بيظهر لما التطبيق مفتوح أو في الخلفية القريبة، ومحتاج إذن من المتصفح. الإشعارات وانت مقفول تمامًا محتاجة سيرفر (Web Push) — عشان كده ملف التقويم هو الطريقة المضمونة قبل الامتحان.</div>' +
      '</div></div>';
  };
  V.bindReminders = function () {
    const sv = document.getElementById('saveExam');
    if (sv) sv.addEventListener('click', () => {
      const sid = (document.getElementById('exSub') || {}).value || '';
      const date = (document.getElementById('exDate') || {}).value || '';
      if (!date) { U.toast('اختار تاريخ الامتحان'); return; }
      setExam({ sid, date });
      U.toast('اتحفظ الموعد');
      U.route();
    });
    const ics = document.getElementById('icsBtn'); if (ics) ics.addEventListener('click', downloadIcs);
    const del = document.getElementById('delExam'); if (del) del.addEventListener('click', () => { setExam(null); U.toast('اتمسح الموعد'); U.route(); });
    const sw = document.getElementById('remSwitch');
    if (sw) sw.addEventListener('click', async () => {
      const st = remSettings();
      if (!st.on) {
        let perm = 'unsupported';
        try { if ('Notification' in window) perm = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission(); } catch (e) { }
        if (perm !== 'granted') { U.toast('المتصفح مش سامح بالإشعارات — فعّلها من إعدادات الموقع'); }
        st.on = true; setRem(st); sw.classList.add('on');
        if (perm === 'granted') U.toast('التذكير اتفعّل');
      } else { st.on = false; setRem(st); sw.classList.remove('on'); U.toast('التذكير اتوقف'); }
    });
    const tn = document.getElementById('testNotif');
    if (tn) tn.addEventListener('click', async () => {
      let perm = 'unsupported';
      try { if ('Notification' in window) perm = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission(); } catch (e) { }
      if (perm !== 'granted') { U.toast('لازم تسمح بالإشعارات الأول'); return; }
      const ok = await notify('إدارة مدرسية', 'كده شكل التذكير — ذاكر ١٠ دقايق النهاردة');
      U.toast(ok ? 'الإشعار اتبعت' : 'مش قادر أبعت إشعار هنا');
    });
  };


  V.home = async function () {
    const best = U.bestAttemptByChapter();
    const per = {}, chaptersBySubject = {};
    let doneAll = 0, totalAll = 0;
    for (const s of S.subjects) {
      const chs = await DB.chapters(s.id);
      chaptersBySubject[s.id] = chs;
      const st = U.subjectStats(s.id, chs, best);
      per[s.id] = st.pct; doneAll += st.done; totalAll += st.total;
    }
    /* متوسط الدرجة لكل مادة + أضعف مادة (اللي عندها محاولات) */
    const sc = {};
    S.attempts.forEach(a => {
      const b = a.breakdown || {}; const o = (b.mcq ? b.mcq.p : 0) + (b.tf ? b.tf.p : 0);
      if (!o) return;
      const p = Math.round((a.score / o) * 100);
      const cur = sc[a.subject_id] || (sc[a.subject_id] = { sum: 0, n: 0 });
      cur.sum += p; cur.n++;
    });
    let weakest = null;
    S.subjects.forEach(s => {
      const c = sc[s.id]; if (!c || !c.n) return;
      const avgS = Math.round(c.sum / c.n);
      if (!weakest || avgS < weakest.avg) weakest = { s, avg: avgS, n: c.n };
    });
    const dp = U.diplomaPct(per);
    const name = (S.profile && S.profile.name) || 'طالب';
    const first = name.split(' ')[0];
    const hour = new Date().getHours();
    const hi = hour < 12 ? 'صباح الخير' : hour < 17 ? 'نهارك سعيد' : 'مساء الخير';
    let html = '<div class="page">' +
      '<div class="topbar"><div class="row"><div class="avatar">' + esc(first.charAt(0)) + '</div>' +
      '<div class="greet"><span class="hi">' + hi + '</span><span class="nm">' + esc(name) + '</span></div></div>' +
      '<div class="row" style="gap:8px">' + ((S.profile && S.profile.role === 'owner') ? '<a class="iconbtn" href="#/owner/dashboard" title="لوحة المالك" aria-label="لوحة المالك">' + I.lock + '</a>' : '') + '<button class="iconbtn" id="themeBtn" aria-label="الوضع الليلي" title="الوضع الليلي">' + themeIcon() + '</button><a class="iconbtn" href="#/search">' + I.search + '</a><a class="iconbtn" href="#/me">' + I.user + '</a></div></div>' +
      '<div class="pad">' +
      '<div class="statcard rise"><div class="grow"><div class="t">إجمالي تقدمك في الدبلوم</div>' +
      '<div class="s">' + ar(doneAll) + ' فصول مكتملة من ' + ar(totalAll) + ' — كمّل من حيث ما وقفت</div>' +
      '<div class="bar amber"><i style="width:' + dp + '%"></i></div></div>' +
      '<div class="donut"><svg viewBox="0 0 80 80" width="100%" height="100%"><circle cx="40" cy="40" r="34" fill="none" stroke="rgba(255,255,255,.16)" stroke-width="9"/>' +
      '<circle cx="40" cy="40" r="34" fill="none" stroke="#f59e0b" stroke-width="9" stroke-linecap="round" stroke-dasharray="213.6" stroke-dashoffset="' + (213.6 * (1 - dp / 100)).toFixed(1) + '"/></svg>' +
      '<div class="val">' + pct(dp) + '</div></div></div>' +
      '<div id="todaySlot">' + await todayCard(chaptersBySubject, best) + examCard() + '</div>' +
      '<div class="section-title"><h2>موادي (' + ar(S.subjects.length) + ')</h2><a class="link" href="#/subjects">عرض الكل</a></div>';
    for (const [i, s] of S.subjects.entries()) {
      const st = U.subjectStats(s.id, chaptersBySubject[s.id] || [], best);
      html += '<a class="subject rise d' + Math.min(6, i + 1) + '" href="#/subject/' + s.id + '">' + subIcon(s) +
        '<div class="sub-body"><div class="nm">' + esc(s.name) + '</div><div class="dr">' + esc(s.doctor) + '</div>' +
        '<div class="bar"><i style="width:' + st.pct + '%"></i></div></div>' +
        '<div class="sub-pct">' + pct(st.pct) + '</div></a>';
    }
    html += '</div>' + nav('#/') + '</div>';
    return html;
  };

  /* ---------------- كل المواد ---------------- */
  V.subjects = async function () {
    const best = U.bestAttemptByChapter();
    let html = '<div class="page"><div class="topbar"><div><div class="hi small muted">دبلوم إدارة مدرسية</div><h2>موادي</h2></div><span class="chip">' + ar(S.subjects.length) + ' مواد</span></div><div class="pad">';
    if (window.EdaraStartFlag && window.EdaraStartFlag()) {
      html += '<a class="card rise" href="#/where" style="display:block;text-align:right;margin-bottom:14px"><div class="row between"><div><div style="font-weight:800">من فين أبدأ؟</div>' +
        '<div class="small muted" style="margin-top:4px">ترتيب المواد بالأسهل والأصغر، على حسب محتواك ودرجاتك</div></div><span class="chip">جديد</span></div></a>';
    }
    for (const [i, s] of S.subjects.entries()) {
      const chs = await DB.chapters(s.id);
      const st = U.subjectStats(s.id, chs, best);
      html += '<a class="subject rise d' + Math.min(6, i + 1) + '" href="#/subject/' + s.id + '">' + subIcon(s) +
        '<div class="sub-body"><div class="nm">' + esc(s.name) + '</div><div class="dr">' + esc(s.doctor) + '</div>' +
        '<div class="bar"><i style="width:' + st.pct + '%"></i></div></div>' +
        '<div class="sub-pct">' + pct(st.pct) + '</div></a>';
    }
    html += '</div>' + nav('#/subjects') + '</div>';
    return html;
  };

  /* ---------------- من فين أبدأ؟ (خلف فلاج) ---------------- */
  (function () {
    const U = window.EdaraUI, { S, I, ar, pct, esc } = U;
    const { DB } = window.Edara;
    /* الشاشة بقت مفتوحة للطلبة كلهم بعد ما اتعتمدت. لو احتجنا نقفلها مؤقتًا:
       ?flags=off في اللينك، أو localStorage edara_flag_start = '0' */
    const flag = () => {
      try {
        if (/(^|[?&])flags?=[^&]*off/.test(location.search)) return false;
        if (localStorage.getItem('edara_flag_start') === '0') return false;
        return true;
      } catch (e) { return true; }
    };
    window.EdaraStartFlag = flag;

    const fmtWords = w => w >= 10000 ? '~' + ar(Math.round(w / 1000)) + ' ألف كلمة' : w >= 1000 ? '~' + ar(Math.round(w / 100) / 10) + ' ألف كلمة' : '~' + ar(w) + ' كلمة';
    const fmtHours = h => { const i = Math.floor(h), f = h - i; if (f >= 0.25 && f < 0.75) return (i === 1 ? 'ساعة ونص' : ar(i) + ' ساعات ونص'); const r = Math.max(1, Math.round(h)); return (r === 1 ? 'ساعة' : ar(r) + ' ساعات'); };
    function words(x) {
      if (!x) return 0;
      if (typeof x === 'string') return x.trim().split(/\s+/).filter(Boolean).length;
      if (Array.isArray(x)) return x.reduce((a, y) => a + words(y), 0);
      let n = 0;
      ['paragraphs', 'body', 'term', 'definition', 'explanation', 'title', 'text'].forEach(k => { if (x[k]) n += words(x[k]); });
      return n;
    }
    function scoreOf(a) {
      const b = a.breakdown || {}; const o = (b.mcq ? b.mcq.p : 0) + (b.tf ? b.tf.p : 0);
      return o ? Math.round((a.score / o) * 100) : null;
    }
    async function stats(s) {
      const chs = await (DB.chapterBody ? DB.chapterBody(s.id) : DB.chapters(s.id));
      let w = 0, full = 0, withPages = 0, pages = 0;
      chs.forEach(c => {
        w += words(c.explain) + words(c.points) + words(c.elements);
        if ((c.elements || []).length) full++;
        if (c.pages_from && c.pages_to) { withPages++; pages += Math.max(0, (+c.pages_to) - (+c.pages_from) + 1); }
      });
      const mine = S.attempts.filter(a => a.subject_id === s.id).map(scoreOf).filter(x => x !== null);
      const avg = mine.length ? Math.round(mine.reduce((a, x) => a + x, 0) / mine.length) : null;
      const hours = Math.round(((w / 120) + 75 + 3 * chs.length) / 60 * 10) / 10;
      return { s, ch: chs.length, qs: chs.length * 24, w, full, withPages, pages, avg, n: mine.length, hours };
    }
    function band(ease, list) {
      const sorted = list.map(x => x.ease).slice().sort((a, b) => b - a);
      const hi = sorted[Math.floor(sorted.length / 3)] || 100, lo = sorted[Math.floor(sorted.length * 2 / 3)] || 0;
      if (ease >= hi) return { k: 'easy', t: 'سهل', c: 'green' };
      if (ease <= lo) return { k: 'hard', t: 'صعب', c: 'amber' };
      return { k: 'mid', t: 'متوسط', c: 'blue' };
    }
    V.where = async function (mode) {
      const list = [];
      for (const s of S.subjects) list.push(await stats(s));
      const ws = list.map(x => x.w), cs = list.map(x => x.ch);
      const wmin = Math.min(...ws), wmax = Math.max(...ws), cmin = Math.min(...cs), cmax = Math.max(...cs);
      list.forEach(x => {
        const nw = wmax === wmin ? 0 : (x.w - wmin) / (wmax - wmin);
        const nc = cmax === cmin ? 0 : (x.ch - cmin) / (cmax - cmin);
        x.struct = Math.round(100 * (1 - (0.6 * nw + 0.4 * nc)));
        x.ease = x.avg === null ? x.struct : Math.round(0.6 * x.avg + 0.4 * x.struct);
        x.weak = x.avg !== null && x.avg < 60;
      });
      list.forEach(x => { x.b = band(x.ease, list); });
      const weak = list.filter(x => x.weak).sort((a, b) => a.avg - b.avg);
      const rest = list.filter(x => !x.weak).sort(mode === 'biggest' ? (a, b) => b.w - a.w : (a, b) => b.ease - a.ease);
      const ordered = weak.concat(rest);
      const seg = (k, t) => '<a href="#/where' + (k === 'biggest' ? '/biggest' : '') + '" style="text-decoration:none;padding:10px 16px;border-radius:14px;font-weight:800;font-size:14px;' +
        (mode === k ? 'background:#4f46e5;color:#fff;box-shadow:0 6px 14px rgba(79,70,229,.28)' : 'background:#eef0f6;color:#5b6480') + '">' + t + '</a>';
      let html = '<div class="page"><div class="topbar"><a class="iconbtn ghost" href="#/subjects">' + I.chev + '</a><b style="font-size:16px">من فين أبدأ؟</b><span style="width:40px"></span></div><div class="pad">' +
        '<div class="row" style="gap:8px;margin:2px 0 12px">' + seg('easiest', 'الأسهل الأول') + seg('biggest', 'الأكبر أولًا') + '</div>' +
        '<div class="callout" style="background:#eef0ff;border:1px solid #dcdffb;text-align:right"><div class="small" style="line-height:1.9">الترتيب بيحسب <b>حجم المحتوى</b> و<b>متوسط درجاتك</b>. أي مادة متوسطك فيها أقل من ٦٠٪ بتظهر الأول بعلامة «محتاج تركيز». الساعات تقديرية.</div></div>';
      const card = x => {
        const sizeLine = fmtWords(x.w) + ' · ~' + fmtHours(x.hours);
        const pageLine = x.withPages === x.ch && x.pages ? ' · ' + ar(x.pages) + ' صفحة' : '';
        const summaryNote = x.full === 0 ? '<div class="small" style="color:#b06a00;margin-top:6px">الفصول دي ملخصات مش محاضرات كاملة، فالحجم مش مقياس كامل لصعوبتها.</div>' : '';
        const reason = x.weak ? '<div class="small" style="color:#b06a00;margin-top:6px">متوسطك ' + pct(x.avg) + ' في ' + ar(x.n) + ' محاولة — ابدأ بيها قبل غيرها.</div>' : '';
        return '<div class="card rise whereCard" style="text-align:right">' +
          '<div class="row between"><div style="font-weight:800">' + esc(x.s.name) + '</div><span class="row" style="gap:6px">' +
          (x.weak ? '<span class="chip amber">محتاج تركيز</span>' : '<span class="chip ' + x.b.c + '">' + x.b.t + '</span>') + '</span></div>' +
          '<div class="small muted" style="margin-top:2px">' + esc(x.s.doctor) + '</div>' +
          '<div class="row small muted" style="gap:6px;margin-top:8px;flex-wrap:wrap"><span class="chip gray">' + ar(x.ch) + ' فصول</span>' +
          '<span class="chip gray">' + ar(x.qs) + ' سؤال</span><span class="chip gray">' + sizeLine + pageLine + '</span>' +
          (x.avg !== null ? '<span class="chip ' + (x.avg >= 60 ? 'green' : 'amber') + '">' + ar(x.n) + ' محاولة</span>' : '<span class="chip gray">لسه مفيش امتحان</span>') + '</div>' +
          summaryNote + reason +
          '<div style="margin-top:10px"><a class="btn btn-primary btn-sm" style="display:inline-block;width:auto;padding:9px 26px" href="#/subject/' + x.s.id + '">ابدأ</a></div></div>';
      };
      const gridCss = '<style>@media(min-width:980px){[data-route="where"] .whereGrid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;align-items:stretch}[data-route="where"] .whereGrid--wide{grid-template-columns:1fr}[data-route="where"] .whereCard{display:flex;flex-direction:column;justify-content:space-between;height:100%;margin:0}[data-route="where"] .whereGrid--wide .whereCard{flex-direction:row;flex-wrap:wrap;align-items:center;gap:18px}[data-route="where"] .whereGrid--wide .whereCard>div:first-child{flex:1 1 320px}[data-route="where"] .whereGrid+.section-title{margin-top:22px}}</style>';
      html = html.replace('</div><div class="pad">', '</div><div class="pad">' + gridCss).replace('</div>' + '</div>', '</div>' + '</div>');
      if (weak.length) html += '<div class="section-title"><h2>محتاج تركيز</h2></div><div class="whereGrid whereGrid--wide">' + weak.map(card).join('') + '</div>';
      html += '<div class="section-title"><h2>' + (mode === 'biggest' ? 'من الأكبر للأصغر' : 'من الأسهل للأصعب') + '</h2></div><div class="whereGrid">' + rest.map(card).join('') + '</div>';
      html += '</div>' + V.nav('#/subjects') + '</div>';
      return html;
    };
  })();

  window.EdaraViews = V;
})();

;
/* شاشات: المادة والفصل */
(function () {
  const U = window.EdaraUI, { S, I, ICONS, ar, pct, esc, bold, donut } = U;
  const { DB } = window.Edara;
  const V = window.EdaraViews;

  /* شاشة ودّية لما المحتوى يتغير أو الرابط يبقى قديم */
  function goneScreen(kind) {
    const msg = kind === 'subject'
      ? 'المادة دي اتحدّثت أو اتشالت من المنهج، فالرابط اللي معاك بقى قديم.'
      : kind === 'chapter'
        ? 'الفصل ده اتحدّث أو اتشال من المنهج، فالرابط اللي معاك بقى قديم.'
        : 'الحاجة اللي بتدوّر عليها اتحدّثت أو اتشالت من المنهج.';
    return '<div class="page nonav" style="display:flex;align-items:center;justify-content:center;min-height:80vh"><div style="text-align:center;padding:0 18px;max-width:420px">' +
      '<div style="width:64px;height:64px;border-radius:20px;background:#eef0ff;color:#4f46e5;display:grid;place-items:center;margin:0 auto 16px">' + I.layers + '</div>' +
      '<h2 style="font-size:19px">المحتوى اتغيّر</h2>' +
      '<div class="small muted" style="line-height:1.9;margin:8px 0 18px">' + msg + ' هتلاقي النسخة الجديدة من المنهج زي ما هي.</div>' +
      '<a class="btn btn-primary" href="#/subjects">المواد كلها</a>' +
      '<a class="btn btn-outline" href="#/" style="margin-top:10px">الرئيسية</a></div></div>';
  }
  V.goneScreen = goneScreen;

  /* ---------------- صفحة المادة ---------------- */
  V.subject = async function (id) {
    const s = S.subjects.find(x => x.id === id);
    if (!s) { S.quiz = null; return goneScreen('subject'); }
    const chs = await DB.chapters(id);
    const best = U.bestAttemptByChapter();
    const st = U.subjectStats(id, chs, best);
    const qs = window.EdaraLiveQ(await DB.subjectQuestions(id));
    let nextCh = chs.find(c => U.chapterPct(c, best) < 80) || chs[0];
    let html = '<div class="page" style="padding-bottom:0">' +
      '<div class="hero" style="padding-bottom:26px"><div class="hero-in">' +
      '<div class="hero-top"><a class="chip glass" href="#/subjects">' + I.file + ' مادة أساسية</a><a href="#/" style="color:#fff;opacity:.8">' + I.chev + '</a></div>' +
      '<h1 style="font-size:24px">' + esc(s.name) + '</h1>' +
      '<p style="margin-top:6px">' + esc(s.doctor) + '</p>' +
      '<div class="row" style="margin-top:18px;gap:8px">' +
      '<div class="card tight" style="flex:1;background:rgba(255,255,255,.13);box-shadow:none;color:#fff;text-align:center;padding:10px 6px">' +
      '<div class="small" style="color:rgba(255,255,255,.72)">الفصول</div><div style="font-weight:800;font-size:17px">' + ar(chs.length) + ' فصول</div></div>' +
      '<div class="card tight" style="flex:1;background:rgba(255,255,255,.13);box-shadow:none;color:#fff;text-align:center;padding:10px 6px">' +
      '<div class="small" style="color:rgba(255,255,255,.72)">الأسئلة</div><div style="font-weight:800;font-size:17px">' + ar(qs.length) + ' سؤال</div></div>' +
      '<div class="card tight" style="flex:1;background:rgba(255,255,255,.13);box-shadow:none;color:#fff;text-align:center;padding:10px 6px">' +
      '<div class="small" style="color:rgba(255,255,255,.72)">أنهيت</div><div style="font-weight:800;font-size:17px">' + ar(st.done) + ' من ' + ar(st.total) + '</div></div>' +
      '</div></div></div>' +
      '<div class="pad" style="margin-top:18px">' +
      '<div class="row between" style="margin-bottom:6px"><h3>تقدمك في المادة</h3><b style="color:#4f46e5">' + pct(st.pct) + '</b></div>' +
      '<div class="bar"><i style="width:' + st.pct + '%"></i></div>' +
      '<div class="row between" style="margin-top:16px"><h3>الفصول</h3><span class="small muted">' + ar(chs.length) + ' فصل' + (chs.length ? ' · ' + ar(chs.reduce((a, c) => a + ((c.pages_to || 0) - (c.pages_from || 0) + 1), 0)) + ' صفحة' : '') + '</span></div>';
    if (!chs.length) {
      html += '<div class="card"><div class="empty" style="padding:26px 8px"><div class="em">' + I.layers + '</div>محتوى المادة لسه بيترفع.<br>هيظهر هنا أول ما صاحب المنصة يرفعه.</div></div>';
    }
    /* فصول معلّمة «مهم» — الفصل اللي الدكتور شرح فيه أسئلة مقالية محددة */
    const HOT_CH = new Set(['33819400-268d-4954-bfa2-bb7cec510ca1']);
    for (const ch of chs) {
      const p = U.chapterPct(ch, best);
      const done = p >= 80;
      const isNext = nextCh && nextCh.id === ch.id && !done;
      const qcount = window.EdaraLiveQ(await DB.questions(ch.id)).length;
      const hot = HOT_CH.has(ch.id);
      html += '<a class="chapter ' + (done ? 'done' : '') + ' ' + (isNext ? 'active' : '') + (hot ? ' hot' : '') + '" href="#/chapter/' + ch.id + '">' +
        '<div class="badge">' + (done ? I.check : ar(ch.number)) + '</div>' +
        '<div class="grow"><div class="tt">' + esc(ch.title) + (hot ? ' <span class="hotchip">مهم</span>' : '') + '</div>' +
        '<div class="mm">' + ar(qcount) + ' سؤال · ' + (done ? 'مكتمل' : p > 0 ? 'جاري الآن' : 'لم يبدأ') + '</div></div>' +
        '<div class="small" style="font-weight:800;color:' + (p > 0 ? '#4f46e5' : '#b6bdd0') + '">' + (p > 0 ? pct(p) : '—') + '</div></a>';
    }
    html += '</div>' +
      '<div class="row" style="gap:8px;margin-top:12px"><button class="btn btn-ghost" id="shareSubj"> شارك المادة</button>' +
      '<a class="btn btn-ghost" href="#/plan/' + s.id + '"> خطتي</a>' +
      '<a class="btn btn-ghost" href="#/cards/' + s.id + '"> كروت المراجعة</a></div>' +
      '<div class="actionbar"><a class="btn btn-outline" href="#/exam/' + s.id + '">امتحان المادة</a>' +
      (nextCh ? '<a class="btn btn-primary" href="#/chapter/' + nextCh.id + '">ابدأ الفصل ' + ar(nextCh.number) + '</a>' : '<a class="btn btn-primary" href="#/exam/' + s.id + '">امتحان المادة</a>') +
      '</div>' + V.nav('#/subjects', 'rail-only') + '</div>';
    return html;
  };

  /* ---------------- صفحة الفصل ---------------- */
  /* الشرح الطويل بيتقسم لفقرات قصيرة (٢–٣ جمل) عشان ما يبقاش كتلة نص واحدة على الموبايل */
  function paragraphsOf(text) {
    const raw = String(text || '').trim();
    if (!raw) return [];
    if (raw.indexOf('\n') > -1) return raw.split(/\n+/).map(s => s.trim()).filter(Boolean);
    const sents = raw.replace(/([.؟!])\s+/g, '$1|').split('|').map(s => s.trim()).filter(Boolean);
    if (sents.length <= 2) return [raw];
    const per = sents.length > 6 ? 3 : 2;
    const out = [];
    for (let i = 0; i < sents.length; i += per) out.push(sents.slice(i, i + per).join(' '));
    return out;
  }

  /* ---------------- شرح الدكتور (نسخة مكتوبة من المحاضرة) — خلف فلاج ---------------- */
  /* الشاشة مفتوحة للجميع بعد ما اتعتمدت. للقفل المؤقت: ?flags=off أو edara_flag_doctor='0' */
  window.EdaraDoctorFlag = function () {
    try {
      if (/(^|[?&])flags?=[^&]*(off|0)/.test(location.search)) return false;
      if (localStorage.getItem('edara_flag_doctor') === '0') return false;
      return true;
    } catch (e) { return true; }
  };
  /* النص بيتقسم أقسام: أي سطر قصير بينتهي بنقطتين، أو سطر بيبدأ بـ ## ، يبقى عنوان */
  function transcriptSections(txt) {
    const blocks = String(txt || '').split(/\n{2,}/).map(x => x.trim()).filter(Boolean);
    const out = [];
    let cur = { h: '', ps: [] };
    const push = () => { if (cur.h || cur.ps.length) out.push(cur); };
    blocks.forEach(b => {
      const lines = b.split('\n').map(x => x.trim()).filter(Boolean);
      const first = lines[0] || '';
      /* عنوان: سطر قصير بينتهي بنقطتين، أو سطر بيبدأ بـ ## — حتى لو جوه بلوك فيه كلام بعده */
      const isHead = /^##\s+/.test(first) || (first.length <= 70 && /:$/.test(first) && !/[.؟!]/.test(first));
      if (isHead) {
        push();
        cur = { h: first.replace(/^##\s+/, '').replace(/:$/, ''), ps: [] };
        lines.shift();
      }
      if (lines.length) cur.ps.push(lines.join(' ').replace(/\s+/g, ' '));
    });
    push();
    return out.filter(x => x.h || x.ps.length);
  }
  function transcriptStats(txt) {
    const words = String(txt || '').trim().split(/\s+/).filter(Boolean).length;
    return { words, minutes: Math.max(1, Math.round(words / 170)) };
  }
  V.doctorTab = async function (ch) {
    let list = [];
    try { list = await DB.chapterLectures(ch.id); } catch (e) { list = []; }
    list = (list || []).filter(r => r && String(r.text || '').trim());
    if (!list.length) {
      return '<div class="card"><div class="empty" style="padding:30px 8px"><div class="em">' + I.layers + '</div>' +
        'شرح الدكتور لسه بيترفع<br><span class="small muted">النص المكتوب لمحاضرة الفصل هيظهر هنا أول ما الدكتور يرفعه.</span></div></div>';
    }
    const many = list.length > 1;
    return list.map((rec, li) => {
      const txt = rec.text;
      const secs = transcriptSections(txt);
      const st = transcriptStats(txt);
      const title = String(rec.title || '').trim() || 'شرح الدكتور';
      const hcount = secs.filter(x => x.h).length;
      const head = '<div class="card drhead">' +
        '<div class="row between" style="align-items:flex-start;gap:10px"><div>' +
        '<div class="small muted">نسخة مكتوبة من تسجيل المحاضرة</div>' +
        '<h3 style="margin:4px 0 0">' + esc(title) + '</h3></div>' +
        '<span class="chip green">متاح</span></div>' +
        '<div class="row small muted drmeta">' +
        (many ? '<span class="chip gray">محاضرة ' + ar(li + 1) + ' من ' + ar(list.length) + '</span>' : '') +
        '<span class="chip gray">' + ar(st.words) + ' كلمة</span>' +
        '<span class="chip gray">~' + ar(st.minutes) + ' دقيقة قراءة</span>' +
        (hcount ? '<span class="chip gray">' + ar(hcount) + ' أقسام</span>' : '') + '</div>' +
        '<div class="small muted" style="margin-top:10px;line-height:1.9">النص ده نفس كلام المحاضرة، مكتوب زي ما اتقال. تقدر تقراه كله أو تروح للقسم اللي محتاجه.</div>' +
        '</div>';
      const toc = hcount ? '<div class="card tight drtoc"><b class="small">أقسام المحاضرة</b><div class="drchips">' +
        secs.filter(x => x.h).map((x, i) => '<button class="chip drjump" data-target="drsec-' + li + '-' + i + '">' + ar(i + 1) + '. ' + esc(x.h) + '</button>').join('') +
        '</div></div>' : '';
      /* ألوان الأقسام المهمة: الأهمية · الأبعاد · المعوقات · المتطلبات — تلوين فقط، بدون أي تغيير في المحتوى */
      const DR_ACCENTS = [
        { k: /مهم/, c: '#b91c1c', band: 'rgba(185,28,28,.06)', head: 'rgba(185,28,28,.15)' },
        { k: /الأهمية|الاهمية/, c: '#2563eb', band: 'rgba(37,99,235,.055)', head: 'rgba(37,99,235,.13)' },
        { k: /الأبعاد|الابعاد/, c: '#0d9488', band: 'rgba(13,148,136,.055)', head: 'rgba(13,148,136,.13)' },
        { k: /المعوقات/, c: '#dc2626', band: 'rgba(220,38,38,.05)', head: 'rgba(220,38,38,.12)' },
        { k: /المتطلبات|الوظائف|الآليات|اليات|أفضل الممارسات/, c: '#ca8a04', band: 'rgba(202,138,4,.07)', head: 'rgba(202,138,4,.16)' },
        { k: /الخصائص/, c: '#7c3aed', band: 'rgba(124,58,237,.055)', head: 'rgba(124,58,237,.13)' },
        { k: /المعوقات|التحديات/, c: '#dc2626', band: 'rgba(220,38,38,.05)', head: 'rgba(220,38,38,.12)' },
        { k: /الأنواع|أنواعها/, c: '#c2410c', band: 'rgba(194,65,12,.055)', head: 'rgba(194,65,12,.14)' },
        { k: /الأهداف|أهدافها/, c: '#0891b2', band: 'rgba(8,145,178,.055)', head: 'rgba(8,145,178,.13)' },
        { k: /المقارنة|التقليدية/, c: '#475569', band: 'rgba(71,85,105,.055)', head: 'rgba(71,85,105,.13)' }
      ];
      const drAccent = h => { for (let i = 0; i < DR_ACCENTS.length; i++) { if (DR_ACCENTS[i].k.test(h || '')) return DR_ACCENTS[i]; } return null; };
      let n = 0;
      const body = secs.map(x => {
        const idx = x.h ? n++ : -1;
        const ac = x.h ? drAccent(x.h) : null;
        const secStyle = ac ? ' style="background:' + ac.band + ';border-right:4px solid ' + ac.c + ';border-radius:12px;padding:10px 12px;margin:10px 0"' : '';
        const hStyle = ac ? ' style="background:' + ac.head + ';color:' + ac.c + ';border-radius:9px;padding:6px 10px;margin:0 0 6px"' : '';
        const nStyle = ac ? ' style="background:' + ac.c + ';color:#fff"' : '';
        return '<section class="drsec"' + (idx >= 0 ? ' id="drsec-' + li + '-' + idx + '"' : '') + secStyle + '>' +
          (x.h ? '<h3 class="drh"' + hStyle + '><span class="drn"' + nStyle + '>' + ar(idx + 1) + '</span>' + esc(x.h) + '</h3>' : '') +
          x.ps.map(t => '<p>' + bold(t) + '</p>').join('') + '</section>';
      }).join('');
      return '<div class="drwrap">' + head + toc + '<div class="card drbody">' + body + '</div></div>';
    }).join('');
  };
  V.bindDoctor = function () {
    document.querySelectorAll('.drjump').forEach(b => b.addEventListener('click', () => {
      const el = document.getElementById(b.dataset.target || ('drsec-' + b.dataset.sec));
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }));
  };

  V.chapter = async function (id, tab) {
    let rc = await DB.resolveChapter(id).catch(() => null);
    let sid = rc ? rc.subjectId : id.replace(/-\d+$/, '');
    let ch = rc ? rc.chapter : null;
    let chs = await DB.chapters(sid).catch(() => []);
    if (DB.chapterBody) chs = await DB.chapterBody(sid).catch(() => chs);
    if (!ch) ch = chs.find(c => c.id === id);
    else ch = chs.find(c => c.id === id) || ch;
    const s = S.subjects.find(x => x.id === sid);
    /* أوفلاين وفصل ما اتفتحش قبل كده: نقولها بصراحة بدل ما نقول الفصل مش موجود */
    if ((typeof navigator !== 'undefined' && navigator.onLine === false) && (!ch || ch.explain === undefined || !chs.length)) {
      return '<div class="page nonav" style="display:flex;align-items:center;justify-content:center;min-height:70vh"><div style="text-align:center;padding:0 18px;max-width:420px">' +
        '<h2 style="font-size:19px">الفصل ده محتاج نت أول مرة</h2>' +
        '<div class="small muted" style="margin:8px 0 18px;line-height:1.9">انت أوفلاين ومحتوى الفصل ده مش متخزن على جهازك. افتحه مرة واحدة وأنت متصل، وبعد كده هيفتح من غير نت.</div>' +
        '<a class="btn btn-primary" href="#/subjects">المواد كلها</a></div></div>';
    }
    if (!ch) { S.quiz = null; S.reader = null; return goneScreen('chapter'); }
    const idx = chs.findIndex(c => c.id === id);
    const prev = chs[idx - 1], next = chs[idx + 1];
    const qs = window.EdaraLiveQ(await DB.questions(id));
    const note = await DB.chapterNote(id).catch(() => null);
    const hlSet = new Set((note && note.highlights) || []);
    const best = U.bestAttemptByChapter();
    const p = U.chapterPct(ch, best);
    tab = tab || 'explain';
    const secs = ch.explain || [];
    const sec = S.reader && S.reader.chapterId === id ? S.reader.index : 0;

    /* الفصل ممكن يكون شرحه بالعناصر (مصطلح + تعريف مظلّل + شرح + مثال)،
       أو الشرح القديم المقسّم أقسام. الاتنين بيفتحوا عادي. */
    const els = (ch.elements || []).filter(e => e && (e.term || e.explanation || e.definition));
    const byEls = els.length > 0;

    let body = '';
    if (tab === 'explain') {
      if (byEls) {
        body = '<div class="card rise el-wrap">' +
          '<div class="row between" style="margin-bottom:6px"><span class="sec-h">شرح الفصل عنصر عنصر</span>' +
          '<span class="small muted">' + ar(els.length) + ' عنصر</span></div>' +
          els.map((e, i) => '<div class="el-item" data-el="' + i + '">' +
            '<h3 class="el-term">' + esc(e.term || ('عنصر ' + ar(i + 1))) + '</h3>' +
            (e.definition ? '<div class="el-def">' + bold(e.definition) + '</div>' : '') +
            '<div class="el-body">' + paragraphsOf(e.explanation).map(t => '<p>' + bold(t) + '</p>').join('') + '</div>' +
            (e.example ? '<div class="el-ex"><span class="el-ex-h">مثال</span>' + bold(e.example) + '</div>' : '') +
            '</div>').join('') +
          '</div>' +
          (ch.pages ? '<div class="row between small muted" style="margin:12px 2px"><span>صفحات الفصل ' + esc(ch.pages) + '</span><button class="chip" id="bookmark">أضف علامة</button></div>' : '');
      } else if (!secs.length) body = '<div class="card"><div class="empty" style="padding:30px 8px"><div class="em">' + I.layers + '</div>شرح الفصل لسه بيترفع</div></div>';
      else {
        const x = secs[Math.min(sec, secs.length - 1)] || {};
        body = '<div class="card rise">' +
          '<div class="row between" style="margin-bottom:12px"><span class="sec-h">' + esc(x.heading || ('القسم ' + ar(Math.min(sec, secs.length - 1) + 1) + ' من الفصل')) + '</span>' +
          '<span class="small muted">' + I.clock.replace('<svg', '<svg style="width:13px;height:13px;vertical-align:-2px"') + ' ' + ar(x.minutes || 3) + ' دقائق قراءة</span></div>' +
          '<div class="reader">' + (x.paragraphs || []).map((t, k) => '<p data-pi="' + sec + ':' + k + '" class="' + (hlSet.has(sec + ':' + k) ? 'hl' : '') + '">' + bold(t) + '</p>').join('') + '</div>' +
          (x.key_idea ? '<div class="callout amber" style="margin-top:6px"><div class="h">' + I.bulb.replace('<svg', '<svg style="width:16px;height:16px"') + ' الفكرة اللي لازم تفتكرها</div>' + bold(x.key_idea) + '</div>' : '') +
          '</div>' +
          (x.pages ? '<div class="row between small muted" style="margin:12px 2px"><span>الصفحات ' + esc(x.pages) + '</span><button class="chip" id="bookmark">أضف علامة</button></div>' : '') +
          ((x.terms || []).length ? '<div class="card" style="margin-top:12px"><h3 style="margin-bottom:10px">مصطلحات لازم تعرفها في الفصل ده</h3><div class="terms">' +
            x.terms.map(t => '<div class="term"><span class="k">' + esc(t.term) + ' —</span><span>' + esc(t.def) + '</span></div>').join('') + '</div></div>' : '');
      }
    } else if (tab === 'points') {
      const pts = ch.points || [];
      body = pts.length ? '<div class="card"><div class="row between" style="margin-bottom:12px"><h3>أهم النقاط</h3><a class="chip" href="#/flash/' + sid + '">مراجعة ٥ دقايق</a></div>' +
        pts.map((p2, i) => '<div style="display:flex;gap:10px;margin-bottom:14px"><span style="width:24px;height:24px;border-radius:8px;background:#eef0fb;color:#4f46e5;font-weight:800;font-size:12px;display:grid;place-items:center;flex:none">' + ar(i + 1) + '</span>' +
          '<div>' + (p2.title ? '<div style="font-weight:700;font-size:14px">' + esc(p2.title) + '</div>' : '') + '<div class="small muted" style="line-height:1.9">' + bold(p2.body || '') + '</div></div></div>').join('') +
        '</div>' : '<div class="card"><div class="empty" style="padding:30px 8px"><div class="em">' + I.layers + '</div>أهم نقاط الفصل لسه بتترفع</div></div>';
    } else if (tab === 'questions') {
      body = qs.length ? '<div class="card"><div class="row between"><h3>أسئلة الفصل</h3><span class="chip">' + ar(qs.length) + ' سؤال</span></div>' +
        '<div class="small muted" style="margin:6px 0 12px">اختبر نفسك في الفصل، وتقدر تعلّم أي سؤال ترجع له بعدين.</div>' +
        '<a class="btn btn-primary" href="#/quiz/' + id + '">ابدأ الأسئلة</a></div>' : '<div class="card"><div class="empty" style="padding:30px 8px"><div class="em">' + I.layers + '</div>أسئلة الفصل لسه بتترفع</div></div>';
      const flagged = qs.filter(q => S.flags.has(q.id));
      if (flagged.length) body += '<div class="card" style="margin-top:12px"><h3 style="margin-bottom:8px">أسئلة علّمتها للرجوع</h3>' +
        flagged.map(q => '<div class="lrow" style="padding:10px 0"><span class="ic" style="width:30px;height:30px;border-radius:9px">' + I.flag + '</span><div class="tx"><div class="a" style="font-size:13px;font-weight:600">' + esc(q.prompt).slice(0, 90) + '</div></div></div>').join('') + '</div>';
    } else if (tab === 'doctor') {
      body = await V.doctorTab(ch);
    } else {
      body = V.notesCard(id, note);
    }

    return '<div class="page" style="padding-bottom:0">' +
      '<div class="topbar"><a class="chip" href="#/subject/' + sid + '">' + I.chev + ' ' + esc(s ? s.name : 'المادة') + '</a>' +
      '<div class="row" style="gap:8px"><button class="iconbtn" id="printCh" data-id="' + id + '" aria-label="اطبع الفصل" title="اطبع أو احفظ PDF">' + I.download + '</button><button class="iconbtn" id="shareCh">' + I.share + '</button><span class="small muted" style="white-space:nowrap">' + ar(ch.number) + ' من ' + ar(chs.length) + '</span></div></div>' +
      '<div class="pad"><h2 style="font-size:17px;line-height:1.6;margin-bottom:14px">' + esc(ch.title) + '</h2>' +
      '<div class="tabs"><button data-tab="explain" class="' + (tab === 'explain' ? 'on' : '') + '">الشرح</button>' +
      '<button data-tab="points" class="' + (tab === 'points' ? 'on' : '') + '">أهم النقاط</button>' +
      '<button data-tab="questions" class="' + (tab === 'questions' ? 'on' : '') + '">أسئلة الفصل</button>' +
      ((window.EdaraDoctorFlag && window.EdaraDoctorFlag()) ? '<button data-tab="doctor" class="' + (tab === 'doctor' ? 'on' : '') + '">شرح الدكتور</button>' : '') +
      '<button data-tab="notes" class="' + (tab === 'notes' ? 'on' : '') + '">ملاحظاتي</button></div>' +
      '<div style="margin-top:14px">' + body + '</div>' +
      '<div class="card tight" style="margin-top:12px"><div class="row between"><b style="font-size:13.5px">تقدمك في الفصل ده</b><b style="color:#4f46e5">' + pct(p) + '</b></div>' +
      '<div class="bar" style="margin-top:8px"><i style="width:' + p + '%"></i></div>' +
      '<div class="small muted" style="margin-top:6px">' + (tab === 'explain' ? (byEls ? (p >= 100 ? 'خلصت شرح الفصل كله' : 'دوس «التالي» بعد ما تخلص القراءة عشان تتسجل') : 'خلصت ' + ar(Math.min(sec + 1, secs.length)) + ' أقسام من ' + ar(secs.length)) : 'محاولة الامتحان بتزود نسبة الفصل') + '</div></div>' +
      '</div>' +
      (tab === 'explain' && (secs.length || byEls) ? '<div class="actionbar"><button class="btn btn-outline" id="prevSec" ' + ((!byEls && secs.length && sec > 0) ? '' : 'disabled') + '>السابق</button>' +
        '<div class="counter"><div class="small muted" style="white-space:nowrap">' + (byEls ? ar(els.length) + ' عنصر' : 'قسم ' + ar(Math.min(sec, secs.length - 1) + 1) + ' من ' + ar(secs.length)) + '</div>' +
        '<div class="bar" style="margin-top:4px"><i style="width:' + (byEls ? Math.max(p, 6) : (((sec + 1) / secs.length) * 100)) + '%"></i></div></div>' +
        '<button class="btn btn-primary" id="nextSec" style="width:auto;padding:14px 22px">' + (sec >= secs.length - 1 ? 'التالي' : 'التالي') + '</button></div>'
        : '<div class="actionbar"><a class="btn btn-outline" href="' + (prev ? '#/chapter/' + prev.id : '#/subject/' + sid) + '">السابق</a>' +
          '<a class="btn btn-primary" href="' + (next ? '#/chapter/' + next.id : '#/exam/' + sid) + '">' + (next ? 'التالي' : 'امتحان المادة') + '</a></div>') +
      '</div>';
  };
  window.EdaraViews = V;
})();

;
/* شاشات: الأسئلة والنتيجة */
(function () {
  const U = window.EdaraUI, { S, I, ar, pct, esc, donut } = U;
  const { DB } = window.Edara;
  const V = window.EdaraViews;
  let timerId = null;
  V.stopTimer = function () { if (timerId) { clearInterval(timerId); timerId = null; } };
  function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  function letters(i) { return ['أ', 'ب', 'ج', 'د', 'هـ'][i] || ar(i + 1); }
  /* ترتيب الاختيارات: عشوائي لكل سؤال وثابت جوه المحاولة الواحدة.
     بنولّد seed للمحاولة مرة واحدة، وترتيب كل سؤال بيتحسب من (seed المحاولة + id السؤال)
     وقت العرض نفسه — مفيش ترتيب محفوظ في القاعدة بيتعرض خالص.
     كده لو رجع لنفس السؤال في نفس المحاولة يلاقي نفس الترتيب، وفي محاولة جديدة يلاقي ترتيب تاني.
     الإجابة الصح متخزنة في القاعدة بالـ index الأصلي، فالتصحيح والمحاولات القديمة مايتأثروش. */
  function hashSeed(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function rngFrom(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function optionsOrder(item, seed) {
    const n = ((item && item.options) || []).length;
    const idx = [];
    for (let k = 0; k < n; k++) idx.push(k);
    if (n < 2) return idx;
    const rand = rngFrom(hashSeed(String(seed == null ? 'x' : seed) + '|' + ((item && item.id) || '') + '|' + n));
    for (let i = n - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      const t = idx[i]; idx[i] = idx[j]; idx[j] = t;
    }
    return idx;
  }
  function newSeed() { return Math.random().toString(36).slice(2) + '-' + Date.now().toString(36); }


  function feedback(item, ans, kind) {
    const answered = ans !== null && ans !== undefined && ans !== '';
    if (kind === 'exam' || !answered) return '';
    if (item.type === 'essay') return '<div class="callout blue" style="margin-top:12px"><div class="h">إجابة نموذجية</div>' + esc(item.answer || '') + (item.explanation ? '<div class="hr"></div>' + esc(item.explanation) : '') + '</div>';
    const ok = ans === item.answer;
    const correct = item.type === 'mcq' ? ((item.options || [])[item.answer] || '') : (item.answer ? 'صح' : 'خطأ');
    return '<div class="callout ' + (ok ? 'green' : 'red') + '" style="margin-top:12px"><div class="h">' + (ok ? '✓ إجابة صحيحة' : '✗ الإجابة الصح: ' + esc(correct)) + '</div>' + (item.explanation ? esc(item.explanation) : '') + '</div>';
  }

  V.startQuiz = async function (kind, id) {
    let qs, subjectId, chapterId = null, limitSec = 0;
    const LV = window.EdaraLevels;
    let mix = null;
    const seed = newSeed();
    if (kind === 'chapter') {
      chapterId = id;
      const rc = await DB.resolveChapter(id).catch(() => null);
      subjectId = rc ? rc.subjectId : id.replace(/-\d+$/, '');
      /* أسئلة الفصل بترتيب عشوائي كل مرة، مش بنفس الترتيب المحفوظ */
      qs = shuffle(window.EdaraLiveQ(await DB.questions(id)));
    } else {
      subjectId = id;
      const s = S.subjects.find(x => x.id === id) || {};
      mix = s.exam_mix || (window.EDARA_CONFIG || {}).examMix || null;
      qs = LV.pick(window.EdaraLiveQ(await DB.subjectQuestions(id)), mix);
      limitSec = (s.exam_minutes || (window.EDARA_CONFIG || {}).examMinutes || 75) * 60;
    }
    if (!qs.length) {
      /* أوفلاين والأسئلة مش متخزنة: نقول السبب الحقيقي بدل «مفيش أسئلة» */
      const off = (window.Edara && window.Edara.offline) ? window.Edara.offline() : (navigator.onLine === false);
      if (off) {
        U.toast('الامتحان ده محتاج نت أول مرة — افتحه مرة واحدة وأنت متصل، وبعد كده هيشتغل من غير نت');
        location.hash = '#/exams';
        return;
      }
      U.toast('مفيش أسئلة في الجزء ده لسه');
      location.hash = kind === 'chapter' ? '#/chapter/' + id : '#/subject/' + id;
      return;
    }
    S.quiz = { kind, subjectId, chapterId, qs, answers: qs.map(() => null), flagged: new Set(), idx: 0, startedAt: Date.now(), limitSec, mix, seed };
    location.hash = kind === 'chapter' ? '#/quiz/' + id : '#/exam/' + id;
  };

  V.quiz = function () {
    const q = S.quiz;
    if (!q) return '<div class="page nonav"><div class="empty"><div class="em">' + I.layers + '</div>مفيش اختبار مفتوح<br><a href="#/" style="color:#4f46e5;font-weight:700">الرئيسية</a></div></div>';
    const i = q.idx, item = q.qs[i];
    const typeName = { mcq: 'اختيار من متعدد', tf: 'صح أو خطأ', essay: 'سؤال مقالي' }[item.type] || 'سؤال';
    const ans = q.answers[i];
    let input = '';
    if (item.type === 'mcq') {
      const opts = item.options || [];
      /* العرض بالترتيب المخلوط (مشتق من seed المحاولة + id السؤال)، و data-opt بيرجع للـ index الأصلي */
      const order = optionsOrder(item, q.seed);
      input = order.map((orig, k) =>
        '<button class="opt ' + (ans === orig ? 'on' : '') + '" data-opt="' + orig + '"><span class="lt">' + letters(k) + '</span><span>' + esc(opts[orig]) + '</span></button>').join('');
    } else if (item.type === 'tf') {
      input = '<div class="tf"><button data-tf="true" class="' + (ans === true ? 'on' : '') + '">' + I.check + ' صح</button>' +
        '<button data-tf="false" class="' + (ans === false ? 'on err' : '') + '">' + I.x + ' خطأ</button></div>';
    } else {
      input = '<div class="field" style="min-height:110px"><label>إجابتك</label><textarea id="essayBox" placeholder="اكتب إجابتك هنا... (الحد الأدنى سطرين)">' + esc(ans || '') + '</textarea></div>';
    }
    const flagged = q.flagged.has(item.id);
    const subjName = (S.subjects.find(s => s.id === q.subjectId) || {}).name || '';
    return '<div class="page nonav" style="padding-bottom:96px">' +
      '<div class="topbar"><span class="chip amber" id="quizTimer">' + I.clock + ' ' + U.mmss(q.limitSec ? Math.max(0, q.limitSec - (Date.now() - q.startedAt) / 1000) : (Date.now() - q.startedAt) / 1000) + '</span>' +
      '<b style="font-size:16px">' + (q.kind === 'exam' ? 'امتحان ' + esc(subjName) : 'أسئلة الفصل') + '</b>' +
      '<button class="iconbtn ghost" id="quizExit">' + I.x + '</button></div>' +
      '<div class="pad"><div class="row between small"><span class="chip gray">سؤال ' + ar(i + 1) + ' من ' + ar(q.qs.length) + '</span><b style="color:#4f46e5">' + pct(((i + 1) / q.qs.length) * 100) + '</b></div>' +
      '<div class="bar" style="margin:8px 0 16px"><i style="width:' + (((i + 1) / q.qs.length) * 100) + '%"></i></div>' +
      '<div class="row between" style="margin-bottom:12px"><span class="small muted">' + ar(item.points || 1) + ' ' + ((item.points || 1) > 2 ? 'درجات' : (item.points || 1) > 1 ? 'درجتين' : 'درجة') + '</span><span class="chip">' + typeName + '</span></div>' +
      '<h2 style="font-size:17px;line-height:1.8;margin-bottom:16px">' + esc(item.prompt) + '</h2>' + input +
      '<div id="fbWrap">' + feedback(item, ans, q.kind) + '</div>' +
      (item.hint ? '<div class="callout amber" style="margin-top:14px"><div class="h"> تلميح</div>' + esc(item.hint) + '</div>' : '') +
      '<div class="row between" style="margin-top:14px"><button class="chip ' + (flagged ? 'amber' : '') + '" id="flagBtn">' + I.flag + ' ' + (flagged ? 'متعلّم للرجوع' : 'علّمه للرجوع له بعدين') + '</button>' +
      '<span class="small muted">' + (q.flagged.size ? ar(q.flagged.size) + ' سؤال متعلّم' : '') + '</span></div>' +
      '</div>' +
      '<div class="actionbar"><button class="btn btn-outline" id="prevQ" ' + (i === 0 ? 'disabled' : '') + '>السابق</button>' +
      '<button class="btn btn-primary" id="nextQ">' + (i === q.qs.length - 1 ? 'خلّص واعرض النتيجة' : 'السؤال التالي') + '</button></div></div>';
  };

  V.bindQuiz = function () {
    const q = S.quiz; if (!q) return;
    const item = q.qs[q.idx];
    const fbWrap = document.getElementById('fbWrap');
    const paint = () => {
      const ansNow = q.answers[q.idx];
      U.root.querySelectorAll('[data-opt]').forEach(b => b.classList.toggle('on', +b.dataset.opt === ansNow));
      U.root.querySelectorAll('[data-tf]').forEach(b => {
        const on = (b.dataset.tf === 'true') === ansNow;
        b.classList.toggle('on', on); b.classList.toggle('err', on && b.dataset.tf === 'false');
      });
      if (fbWrap) fbWrap.innerHTML = feedback(item, ansNow, q.kind);
    };
    U.root.querySelectorAll('[data-opt]').forEach(b => b.addEventListener('click', () => { q.answers[q.idx] = +b.dataset.opt; paint(); }));
    U.root.querySelectorAll('[data-tf]').forEach(b => b.addEventListener('click', () => { q.answers[q.idx] = b.dataset.tf === 'true'; paint(); }));
    const eb = document.getElementById('essayBox');
    if (eb) eb.addEventListener('input', () => { q.answers[q.idx] = eb.value; });
    document.getElementById('flagBtn').addEventListener('click', async () => {
      const on = !q.flagged.has(item.id);
      on ? q.flagged.add(item.id) : q.flagged.delete(item.id);
      try { await DB.toggleFlag(item.id, on); on ? S.flags.add(item.id) : S.flags.delete(item.id); } catch (e) { }
      U.route();
    });
    document.getElementById('prevQ').addEventListener('click', () => { if (q.idx > 0) { q.idx--; U.route(); } });
    document.getElementById('nextQ').addEventListener('click', () => { if (q.idx < q.qs.length - 1) { q.idx++; U.route(); } else V.finishQuiz(); });
    document.getElementById('quizExit').addEventListener('click', () => { if (confirm('تطلع من الاختبار؟ إجاباتك هتضيع.')) { S.quiz = null; V.stopTimer(); location.hash = q.chapterId ? '#/chapter/' + q.chapterId : '#/subject/' + q.subjectId; } });
    V.stopTimer();
    timerId = setInterval(() => {
      const el = document.getElementById('quizTimer'); if (!el) return;
      const used = (Date.now() - q.startedAt) / 1000;
      const left = q.limitSec ? q.limitSec - used : used;
      el.innerHTML = I.clock + ' ' + U.mmss(Math.max(0, left));
      if (q.limitSec && left <= 0) { V.stopTimer(); V.finishQuiz(); }
    }, 1000);
  };

  V.finishQuiz = async function () {
    const q = S.quiz; if (!q) return;
    /* دوسة تانية على «خلّص واعرض النتيجة» وهي بتحفظ كانت بتعمل محاولات مكررة */
    if (q._saving) return;
    q._saving = true;
    const saveBtn = document.getElementById('nextQ');
    if (saveBtn) { saveBtn.disabled = true; saveBtn.textContent = 'بيتحفظ…'; }
    V.stopTimer();
    const bd = { mcq: { c: 0, n: 0, p: 0 }, tf: { c: 0, n: 0, p: 0 }, essay: { c: 0, n: 0, p: 0, pending: 0 } };
    let score = 0, total = 0;
    q.qs.forEach((item, i) => {
      const pts = Number(item.points) || 1;
      const t = item.type; bd[t] = bd[t] || { c: 0, n: 0, p: 0 };
      bd[t].n++; bd[t].p += pts; total += pts;
      if (t === 'essay') { bd[t].pending++; return; }
      if (q.answers[i] === item.answer) { bd[t].c++; score += pts; }
    });
    const duration = Math.round((Date.now() - q.startedAt) / 1000);
    const row = {
      subject_id: q.subjectId, chapter_id: q.chapterId, kind: q.kind, score, total,
      breakdown: bd, answers: q.qs.map((x, i) => ({ q: x.id, a: q.answers[i], ok: x.type === 'essay' ? null : q.answers[i] === x.answer, lv: (window.EdaraLevels ? window.EdaraLevels.of(x) : 'medium') })),
      duration_seconds: duration
    };
    try {
      const saved = await DB.saveAttempt(row);
      S.attempts.unshift(saved);
      if (q.chapterId) {
        const objTotal = total - bd.essay.p;
        const p = objTotal ? Math.round((score / objTotal) * 100) : 0;
        /* الاختبار مينزّلش نسبة القراءة اللي وصلت ١٠٠٪ */
        const kept = Math.max(S.progress[q.chapterId] || 0, p);
        await DB.setProgress(q.chapterId, kept);
        S.progress[q.chapterId] = kept;
      }
      const wrongIds = q.qs.filter((x, i) => x.type !== 'essay' && q.answers[i] !== x.answer).map(x => x.id);
      const rightIds = q.qs.filter((x, i) => x.type !== 'essay' && q.answers[i] === x.answer).map(x => x.id);
      try { await DB.recordMistakes(wrongIds, rightIds); } catch (e) { }
      S.quiz = null;
      location.hash = '#/result/' + saved.id;
    } catch (e) {
      q._saving = false;
      if (saveBtn) { saveBtn.disabled = false; saveBtn.textContent = 'خلّص واعرض النتيجة'; }
      U.toast(e.message);
    }
  };

  V.result = async function (id) {
    const a = S.attempts.find(x => x.id === id) || await DB.attempt(id);
    if (!a) return V.goneScreen('result');
    const chs = await DB.chapters(a.subject_id);
    const ch = chs.find(c => c.id === a.chapter_id);
    const subj = S.subjects.find(s => s.id === a.subject_id) || {};
    const bd = a.breakdown || {};
    /* الدرجة والنسبة من نفس المقام: المقالي بيدخل في الدرجة الكلية بعد التصحيح */
    const sc = U.attemptScore(a);
    const p = sc.p;
    const pending = sc.graded ? 0 : sc.essayP;
    const passed = p >= 60;
    const wrongN = (a.answers || []).filter(x => x && x.ok === false).length;
    const prev = S.attempts.filter(x => x.id !== a.id && x.chapter_id === a.chapter_id && new Date(x.created_at) < new Date(a.created_at))[0];
    const prevP = prev ? U.attemptScore(prev).p : 0;
    const rows = [['mcq', 'اختيار من متعدد'], ['tf', 'صح أو خطأ'], ['essay', 'أسئلة مقالية']].filter(k => bd[k[0]]).map(([k, t]) => {
      const x = bd[k];
      const shown = k !== 'essay' || sc.graded;
      /* المقالي بعد التقييم بيتعرض بدرجاته اللي اتاخدت، مش بعدد الإجابات */
      const got = k === 'essay' ? Math.round((bd.essay_earned || 0) * 10) / 10 : x.c;
      return '<div class="lrow"><span class="ic" style="width:26px;height:26px;border-radius:8px">' + (shown ? I.check : '…') + '</span>' +
        '<div class="tx"><div class="a">' + t + '</div></div>' +
        '<span class="small" style="font-weight:800;color:' + (shown ? '#0b7a58' : '#b06a00') + '">' + (shown ? ar(got) + ' من ' + ar(x.p) : 'قيد التصحيح') + '</span></div>';
    }).join('');
    const LV = window.EdaraLevels;
    const lvMix = (LV && a.answers && a.answers.some(x => x && x.lv)) ? LV.mixOf(a.answers) : null;
    const lvCard = lvMix ? '<div class="card" style="margin-top:12px"><div class="row between" style="margin-bottom:10px"><b>الدرجة على المستويات</b><span class="small muted">سهل · متوسط · صعب</span></div>' +
      LV.ORDER.filter(l => lvMix[l].n).map(l => '<div class="lrow" style="padding:8px 0"><span class="ic" style="width:28px;height:28px;border-radius:9px;font-size:12px">' + ar(LV.ORDER.indexOf(l) + 1) + '</span>' +
        '<div class="tx"><div class="a">' + LV.AR[l] + '</div><div class="b">' + ar(lvMix[l].n) + ' سؤال</div></div>' +
        '<span class="chip ' + LV.COLOR[l] + '">' + ar(lvMix[l].c) + ' من ' + ar(lvMix[l].n) + '</span></div>').join('') + '</div>' : '';
    return '<div class="page nonav" style="padding-bottom:100px">' +
      '<div class="topbar"><a class="iconbtn ghost" href="#/progress"></a><b style="font-size:16px">نتيجة الاختبار</b><a class="iconbtn ghost" href="' + (a.chapter_id ? '#/chapter/' + a.chapter_id : '#/subject/' + a.subject_id) + '">' + I.x + '</a></div>' +
      '<div class="pad center"><div class="chip ' + (passed ? 'green' : 'amber') + '">' + (passed ? 'مبروك، نجحت' : 'لسه محتاج مراجعة') + '</div>' +
      '<div style="display:flex;justify-content:center;margin:18px 0 6px">' + donut(p, 'lg', passed ? '#10b981' : '#f59e0b') + '</div>' +
      '<div class="small muted">' + ar(sc.earned) + ' من ' + ar(sc.denom) + '</div>' +
      '<h2 style="margin-top:14px">' + esc(subj.name) + (ch ? ' — ' + esc(ch.title.replace(/^الفصل [^:]+:\s*/, '')) : ' — امتحان المادة') + '</h2>' +
      '<div class="small muted" style="margin-top:4px">' + ar(a.answers ? a.answers.length : 0) + ' سؤال · ' + ar(Math.floor(a.duration_seconds / 60)) + ' دقيقة و' + ar(a.duration_seconds % 60) + ' ثانية</div>' +
      '<div class="rows" style="margin-top:18px;text-align:right">' + rows + '</div>' + lvCard +
      (pending ? '<div class="callout amber" style="margin-top:12px;text-align:right"><div class="h">أسئلة مقالية قيد التصحيح</div>' + ar(pending) + ' درجة من الأسئلة المقالية بتتصحح يدوي، مش داخلة في النسبة.</div>' : '') +
      '<div class="callout amber" style="margin-top:12px;text-align:right"><div class="h"> نصيحة للمرة الجاية</div>' +
      (p >= 60 ? 'راجع أهم النقاط في الفصل قبل الامتحان الكامل، وخد وقتك في الأسئلة المقالية.' : 'ارجع لشرح الفصل وأهم النقاط، وبعدين أعد الأسئلة.') + '</div>' +
      (prev ? '<div class="card" style="margin-top:12px;text-align:right"><div class="row between"><b>مقارنة بآخر محاولة</b><span class="chip ' + (p >= prevP ? 'green' : 'amber') + '">' + (p >= prevP ? '+' : '') + ar(p - prevP) + '٪</span></div>' +
        '<div class="small muted" style="margin:10px 0 4px">المحاولة السابقة — ' + pct(prevP) + '</div><div class="bar"><i style="width:' + prevP + '%"></i></div>' +
        '<div class="small muted" style="margin:10px 0 4px">المحاولة الحالية — ' + pct(p) + '</div><div class="bar"><i style="width:' + p + '%"></i></div></div>' : '') +
      '</div>' +
      '<div class="actionbar"><a class="btn btn-primary" href="' + (a.chapter_id ? '#/quiz/' + a.chapter_id : '#/exam/' + a.subject_id) + '">أعد الاختبار</a>' +
      (wrongN
        ? '<a class="btn btn-outline" href="#/review/' + a.id + '/wrong">راجع أخطائي (' + ar(wrongN) + ')</a>'
        : '<a class="btn btn-outline" href="#/review/' + a.id + '">راجع إجاباتك</a>') + '</div>' +
      (wrongN ? '<div class="pad" style="padding-top:0"><a class="btn btn-ghost" href="#/review/' + a.id + '">راجع كل الإجابات</a></div>' : '') +
      (bd.essay && (bd.essay.n || 0) > 0 ? '<div class="pad" style="padding-top:0"><a class="btn btn-ghost" href="#/rate/' + a.id + '">قيّم إجابتك المقالية</a></div>' : '') +
      '</div>';
  };
  window.EdaraViews = V;
})();

;
/* شاشات: التقدم والاختبارات وحسابي */
(function () {
  const U = window.EdaraUI, { S, I, ar, pct, esc, donut } = U;
  const { DB } = window.Edara;
  const V = window.EdaraViews;

  /* ---------------- في انتظار موافقة المالك ---------------- */
  V.pending = function () {
    const name = (S.profile && S.profile.name) || '';
    return '<div class="page nonav" style="padding-bottom:0">' +
      '<div class="hero" style="padding-bottom:0"><div class="hero-in">' +
      '<div class="hero-top"><span class="small" style="color:rgba(255,255,255,.8)">' + ar(window.Edara.CFG.version) + '</span><span class="small" style="color:rgba(255,255,255,.8)">' + window.Edara.CFG.year + '</span></div>' +
      '<div style="display:flex;justify-content:flex-start"><div class="logo-tile">إ.م</div></div>' +
      '<h1 style="margin-top:14px">حسابك في انتظار الموافقة</h1>' +
      '<p>أهلاً' + (name ? ' ' + esc(name.split(' ')[0]) : '') + ' — حسابك اتسجل، وباقي موافقة صاحب المنصة عشان تدخل المواد.</p>' +
      '</div></div>' +
      '<div class="sheet">' +
      '<div class="card" style="margin-top:6px"><div class="row" style="gap:10px;align-items:flex-start">' +
      '<span class="ic" style="width:38px;height:38px;border-radius:12px;background:#eef0ff;color:#4f46e5;display:flex;align-items:center;justify-content:center">' + I.clock + '</span>' +
      '<div><div style="font-weight:800">الطلب وصل</div><div class="small muted" style="margin-top:4px;line-height:1.8">صاحب المنصة بيشوف الطلبات وبيوافق عليها. أول ما يوافق، اضغط «تحقق من الموافقة» وهتفتح لك المواد كلها.</div></div></div></div>' +
      '<button class="btn btn-primary" id="checkApproval" style="margin-top:14px">تحقق من الموافقة</button>' +
      '<button class="btn btn-outline" id="pendingOut" style="margin-top:10px">' + I.logout + ' خروج</button>' +
      '<div class="center small muted" style="margin-top:16px"><a href="#/about">عن التطبيق</a></div>' +
      '</div></div>';
  };
  V.bindPending = function () {
    const b = document.getElementById('checkApproval');
    if (b) b.addEventListener('click', async () => {
      b.disabled = true; b.textContent = 'بنتحقق...';
      try {
        const s = await DB.session();
        if (s && s.profile) { S.profile = s.profile; }
        if (S.profile && S.profile.status === 'approved') { U.toast('تمت الموافقة، أهلاً بيك'); location.hash = '#/'; }
        else { U.toast('لسه في انتظار موافقة صاحب المنصة'); b.disabled = false; b.textContent = 'تحقق من الموافقة'; }
      } catch (e) { U.toast(e.message); b.disabled = false; b.textContent = 'تحقق من الموافقة'; }
    });
    const o = document.getElementById('pendingOut');
    if (o) o.addEventListener('click', async () => { await DB.signOut(); if (U.resetUserState) U.resetUserState(); if (U.clearSavedLogin) U.clearSavedLogin(); S.user = null; S.profile = null; location.hash = '#/login'; });
  };

  /* ---------------- زر التثبيت ---------------- */
  function installRow() {
    const ins = window.EdaraInstall;
    if (ins && ins.installed()) {
      return '<div class="lrow"><span class="ic">' + I.check + '</span><div class="tx"><div class="a">التطبيق مثبّت على شاشتك</div><div class="b">افتحه من الأيقونة زي أي تطبيق تاني</div></div></div>';
    }
    if (ins && ins.canInstall()) {
      return '<button class="btn btn-primary" id="installBtn" style="margin-top:14px">' + I.download + ' تثبيت التطبيق على شاشة الهاتف</button>';
    }
    return '<div class="lrow"><span class="ic">' + I.download + '</span><div class="tx"><div class="a">تثبيت على شاشة الهاتف</div><div class="b">لو الزر مش ظاهر: من قائمة المتصفح اختار «إضافة إلى الشاشة الرئيسية»</div></div></div>';
  }
  function bindInstall() {
    const b = document.getElementById('installBtn');
    if (!b) return;
    b.addEventListener('click', async () => {
      const ok = await window.EdaraInstall.prompt();
      U.toast(ok ? 'تم التثبيت، هتلاقي التطبيق على شاشتك' : 'تقدر تثبته في أي وقت من هنا');
      U.route();
    });
  }

  function buildRow() {
    const b = window.EdaraUpdate.build();
    return '<div class="lrow"><span class="ic">' + I.file + '</span><div class="tx"><div class="a">الإصدار</div>' +
      '<div class="b">' + ar(window.Edara.CFG.version) + ' — نسخة ' + esc(String(b.id)) + '</div>' +
      '<div class="b small muted">آخر تحديث: <span dir="ltr" style="unicode-bidi:isolate">' + esc(String(b.time)) + '</span></div></div></div>';
  }
  function updateBtn(id) {
    return '<button class="btn btn-outline" id="' + id + '" disabled style="margin-top:12px">' + I.download + ' بيدوّر على تحديث…</button>' +
      '<div class="center small muted" id="' + id + 'Hint" style="margin-top:8px">بنتأكد من النسخة اللي على السيرفر…</div>';
  }
  function wireUpdate(id) {
    const u = document.getElementById(id);
    if (!u) return;
    const hint = document.getElementById(id + 'Hint');
    let state = 'checking';
    const paint = s => {
      state = s.state;
      if (s.state === 'checking') {
        u.disabled = true; u.textContent = 'بيدوّر على تحديث…';
        if (hint) hint.textContent = 'بنتأكد من النسخة اللي على السيرفر…';
      } else if (s.state === 'current') {
        u.disabled = true; u.textContent = 'إنت على آخر تحديث';
        if (hint) hint.textContent = 'النسخة اللي عندك هي أحدث نسخة على السيرفر (' + String(s.build || '') + ').';
      } else if (s.state === 'newer') {
        u.disabled = false; u.textContent = 'تحديث التطبيق';
        if (hint) hint.textContent = 'فيه نسخة أحدث (' + String(s.build || '') + '). اضغط هنا: بيمسح النسخة المحفوظة على الجهاز وينزّل أحدث نسخة. مش هيسجّل خروجك.';
      } else {
        u.disabled = true; u.textContent = 'مش قادر أتأكد من النسخة';
        if (hint) hint.textContent = 'معرفتش أوصل للسيرفر عشان أشوف فيه نسخة أحدث. جرّب تاني لما النت يرجع.';
      }
    };
    u.addEventListener('click', async () => {
      if (state !== 'newer') return;
      u.disabled = true; u.textContent = 'بيحدّث…';
      if (hint) hint.textContent = 'بيمسح النسخة المحفوظة على الجهاز وينزّل أحدث نسخة…';
      let ok = false;
      try { ok = await window.EdaraUpdate.reset(); } catch (e) { ok = false; }
      if (ok === false) {
        u.disabled = false; u.textContent = 'تحديث التطبيق';
        if (hint) hint.textContent = 'السيرفر لسه بيقدّم النسخة القديمة. استنى دقيقة وجرّب تاني.';
      }
    });
    window.EdaraUpdate.check().then(paint).catch(() => paint({ state: 'unknown' }));
  }

  /* ---------------- عن التطبيق ---------------- */
  V.about = function () {
    const n = S.subjects.length || 9;
    return '<div class="page"><div class="topbar"><a class="iconbtn ghost" href="#/">' + I.chev + '</a><b style="font-size:16px">عن التطبيق</b><span style="width:40px"></span></div>' +
      '<div class="pad">' +
      '<div class="statcard rise" style="display:block"><div class="t">إدارة مدرسية ' + window.Edara.CFG.year + '</div>' +
      '<div class="s" style="margin-top:6px">تطبيق مذاكرة لدبلوم الإدارة التربوية — شعبة إدارة مدرسية، جامعة قنا (جنوب الوادي).</div></div>' +
      '<div class="card" style="margin-top:14px"><h3 style="margin-bottom:8px">إيه هو التطبيق</h3>' +
      '<div class="small" style="line-height:1.9">تطبيق واحد بيجمع لك المنهج كله في مكان واحد: كل مادة بدكتورها، وكل فصل بشرحه وأهم نقاطه وأسئلته. الشرح جوّه الفصل مقسّم عناصر: كل عنصر فيه المصطلح وتعريفه المميز، وبعده شرح كامل، ومثال من الكتاب. تقرا الفصل عنصر ورا التاني، تشوف أهم نقاطه، تحل أسئلته، وتختبر نفسك بامتحان كامل بمؤقت — وكل ده شغال حتى من غير إنترنت.</div></div>' +
      '<div class="card" style="margin-top:12px"><h3 style="margin-bottom:8px">لمين</h3>' +
      '<div class="small" style="line-height:1.9">لطلاب دبلوم الإدارة التربوية، شعبة إدارة مدرسية، جامعة قنا، العام الدراسي ' + window.Edara.CFG.year + '.</div></div>' +
      '<div class="card" style="margin-top:12px"><h3 style="margin-bottom:10px">اللي جواه</h3>' +
      '<div class="small" style="line-height:2">' +
      '<div class="feat"><div class="ic">' + I.layers + '</div><span>' + ar(n) + ' مواد، وكل مادة تحت دكتورها</span></div>' +
      '<div class="feat"><div class="ic">' + I.book + '</div><span>شرح كل فصل عنصر عنصر: المصطلح وتعريفه المميز، وبعده شرح كامل، ومثال من الكتاب</span></div>' +
      '<div class="feat"><div class="ic">' + I.check + '</div><span>كل فصل بيتقري كصفحة واحدة، وآخر عنصر بتدوس «التالي» فبيتسجل إنك خلّصته</span></div>' +
      '<div class="feat"><div class="ic">' + I.bulb + '</div><span>أهم نقاط كل فصل في كروت سريعة</span></div>' +
      '<div class="feat"><div class="ic">' + I.edit + '</div><span>بنك أسئلة كامل: اختيار من متعدد، صح وخطأ، ومقالي بإجابته</span></div>' +
      '<div class="feat"><div class="ic">' + I.clock + '</div><span>امتحان كامل لكل مادة بمؤقت وعدد أسئلة تحدده</span></div>' +
      '<div class="feat"><div class="ic">' + I.search + '</div><span>بحث في المنهج كله بكلمة واحدة</span></div>' +
      '<div class="feat"><div class="ic">' + I.flag + '</div><span>علّم على أي سؤال ترجع له بعدين، ومراجعة تلقائية لأخطائك</span></div>' +
      '<div class="feat"><div class="ic">' + I.download + '</div><span>يشتغل من غير إنترنت بعد أول فتحة</span></div>' +
      '</div></div>' +
      '<div class="card" style="margin-top:12px;background:#fff8e8;border:1px solid #f3e2b8"><div class="small" style="line-height:1.9">' +
      '<b>ملاحظة عن المحتوى:</b> عناصر الشرح مستخرجة من كتب المقرر نفسه. أما الملخصات وأهم النقاط فمكتوبة بمعرفتنا بالاستعانة بالكتب كمرجع.</div></div>' +
      '<div class="rows" style="margin-top:14px">' +
      installRow() + buildRow() +
      '</div>' +
      updateBtn('appUpdate') +
      '<a class="btn btn-outline" href="#/login" style="margin-top:14px">رجوع لتسجيل الدخول</a>' +
      '<div style="height:10px"></div></div></div>';
  };
  V.bindAbout = function () { bindInstall(); wireUpdate('appUpdate'); };

  /* ---------------- تقدمي ---------------- */
  V.progress = async function () {
    const best = U.bestAttemptByChapter();
    const per = {}; let doneAll = 0, totalAll = 0, sum = 0, n = 0;
    const rows = [];
    /* متوسط الدرجة لكل مادة + أضعف مادة (اللي عندها محاولات) */
    const sc = {};
    S.attempts.forEach(a => {
      const b = a.breakdown || {}; const o = (b.mcq ? b.mcq.p : 0) + (b.tf ? b.tf.p : 0);
      if (!o) return;
      const p = Math.round((a.score / o) * 100);
      const cur = sc[a.subject_id] || (sc[a.subject_id] = { sum: 0, n: 0 });
      cur.sum += p; cur.n++;
    });
    let weakest = null;
    S.subjects.forEach(s => {
      const c = sc[s.id]; if (!c || !c.n) return;
      const avgS = Math.round(c.sum / c.n);
      if (!weakest || avgS < weakest.avg) weakest = { s, avg: avgS, n: c.n };
    });
    for (const s of S.subjects) {
      const chs = await DB.chapters(s.id);
      const st = U.subjectStats(s.id, chs, best);
      per[s.id] = st.pct; doneAll += st.done; totalAll += st.total; sum += st.pct; n++;
      const cs = sc[s.id];
      const avgS = cs && cs.n ? Math.round(cs.sum / cs.n) : null;
      rows.push('<div style="margin-bottom:14px"><div class="row between small" style="margin-bottom:6px"><span style="font-weight:700">' + esc(s.name) + '</span>' +
        '<span class="row" style="gap:8px">' + (avgS === null ? '<span class="chip gray">لسه مفيش امتحان</span>' : '<span class="chip ' + (avgS >= 60 ? 'green' : 'amber') + '">متوسطك ' + pct(avgS) + '</span>') +
        '<b style="color:#4f46e5">' + pct(st.pct) + '</b></span></div><div class="bar"><i style="width:' + st.pct + '%"></i></div></div>');
    }
    const dp = U.diplomaPct(per);
    const solved = S.attempts.reduce((a, x) => a + (x.answers ? x.answers.length : 0), 0);
    const avg = S.attempts.length ? Math.round(S.attempts.reduce((a, x) => {
      const b = x.breakdown || {}; const o = (b.mcq ? b.mcq.p : 0) + (b.tf ? b.tf.p : 0);
      return a + (o ? (x.score / o) * 100 : 0);
    }, 0) / S.attempts.length) : 0;
    const st = U.streak();
    const recent = S.attempts.slice(0, 6).map(a => {
      const subj = S.subjects.find(s => s.id === a.subject_id) || {};
      const b = a.breakdown || {}; const o = (b.mcq ? b.mcq.p : 0) + (b.tf ? b.tf.p : 0);
      const p = o ? Math.round((a.score / o) * 100) : 0;
      return '<a class="lrow" href="#/result/' + a.id + '"><span class="chip ' + (p >= 60 ? 'green' : 'amber') + '">' + pct(p) + '</span>' +
        '<div class="tx"><div class="a">' + (a.kind === 'exam' ? 'امتحان ' : 'اختبار ') + esc(subj.name) + '</div><div class="b">' + U.fmtDate(a.created_at) + '</div></div></a>';
    }).join('');
    return '<div class="page"><div class="topbar"><div><div class="hi small muted">دبلوم إدارة مدرسية</div><h2>تقدمي</h2></div>' +
      '<span class="chip">' + ar(st) + ' أيام متواصلة</span></div><div class="pad">' +
      '<div class="statcard rise"><div class="grow"><div class="t">إجمالي الدبلوم</div>' +
      '<div class="s">' + ar(doneAll) + ' فصول مكتملة من ' + ar(totalAll) + ' · ' + ar(solved) + ' سؤال محلول</div>' +
      '<div class="chip green" style="margin-top:10px">متوسط درجاتك ' + pct(avg) + '</div></div>' +
      '<div class="donut"><svg viewBox="0 0 80 80" width="100%" height="100%"><circle cx="40" cy="40" r="34" fill="none" stroke="rgba(255,255,255,.16)" stroke-width="9"/>' +
      '<circle cx="40" cy="40" r="34" fill="none" stroke="#f59e0b" stroke-width="9" stroke-linecap="round" stroke-dasharray="213.6" stroke-dashoffset="' + (213.6 * (1 - dp / 100)).toFixed(1) + '"/></svg><div class="val">' + pct(dp) + '</div></div></div>' +
      '<div class="tiles" style="margin-top:14px">' +
      '<div class="tile"><div class="n">' + ar(doneAll) + '</div><div class="l">فصول مكتملة</div></div>' +
      '<div class="tile"><div class="n">' + ar(solved) + '</div><div class="l">سؤال محلول</div></div>' +
      '<div class="tile"><div class="n">' + ar(S.subjects.length) + '</div><div class="l">مواد مسجلة</div></div>' +
      '<div class="tile"><div class="n">' + pct(avg) + '</div><div class="l">متوسط الدرجات</div></div></div>' +
      (weakest ? '<div class="card rise" style="margin-top:14px;text-align:right"><div class="row between"><b>أضعف مادة عندك</b><span class="chip amber">' + pct(weakest.avg) + '</span></div>' +
        '<div class="small muted" style="margin:8px 0 12px">' + esc(weakest.s.name) + ' — متوسط ' + pct(weakest.avg) + ' في ' + ar(weakest.n) + ' محاولة. ابدأ بفصولها وذاكر أهم النقاط.</div>' +
        '<a class="btn btn-primary btn-sm" href="#/subject/' + weakest.s.id + '">افتح المادة</a></div>'
        : '<div class="card" style="margin-top:14px;text-align:right"><div class="small muted">لسه مفيش امتحانات كفاية عشان نحدد أضعف مادة. خلّص أول امتحان.</div></div>') +
      '<div class="section-title"><h2>التقدم في كل مادة</h2></div><div class="card">' + rows.join('') + '</div>' +
      '<div class="section-title"><h2>آخر نشاط</h2></div>' +
      (recent ? '<div class="rows">' + recent + '</div>' : '<div class="card"><div class="empty" style="padding:26px 8px"><div class="em">' + I.layers + '</div>لسه مفيش نشاط، ابدأ أول فصل.</div></div>') +
      '</div>' + V.nav('#/progress') + '</div>';
  };

  /* ---------------- الاختبارات ---------------- */
  V.exams = async function () {
    let html = '<div class="page"><div class="topbar"><div><div class="hi small muted">اختبر نفسك</div><h2>الاختبارات</h2></div></div><div class="pad">';
    /* الأسئلة المعلّمة بس — من غير ما نسحب بنك الأسئلة كله */
    const flaggedQs = [];
    if (S.flags && S.flags.size) {
      const ids = Array.from(S.flags).slice(0, 60);
      const rows = await DB.questionsByIds(ids).catch(() => []);
      const byCh = {};
      (await DB.chaptersForIds ? [] : []).forEach(() => { });
      rows.forEach(q => { flaggedQs.push({ q, s: S.subjects.find(x => x.id === q.subject_id) || { name: '' } }); });
    }
    if (flaggedQs.length) {
      html += '<div class="card rise"><div class="row between"><h3>أسئلة علّمتها للرجوع</h3><span class="chip amber">' + ar(flaggedQs.length) + '</span></div>' +
        '<div class="small muted" style="margin:6px 0 10px">الأسئلة اللي قلت عليها «رجع لي بعدين».</div>' +
        flaggedQs.slice(0, 12).map(x => '<div class="lrow" style="padding:10px 0"><span class="ic" style="width:30px;height:30px;border-radius:9px">' + I.flag + '</span>' +
          '<div class="tx"><div class="a" style="font-size:13px;font-weight:600">' + esc(x.q.prompt).slice(0, 80) + '…</div><div class="b">' + esc(x.s.name) + '</div></div></div>').join('') +
        '</div>';
    }
    const mis = await DB.mistakes();
    const due = mis.filter(r => !r.due_at || new Date(r.due_at) <= new Date()).length;
    html += '<div class="card" style="margin-top:12px"><div class="row between"><div><div style="font-weight:800">مراجعة الأخطاء</div>' +
      '<div class="small muted">' + (due ? ar(due) + ' سؤال مستحق للمراجعة' : 'مفيش أسئلة مستحقة دلوقتي') + '</div></div>' +
      '<a class="btn btn-primary btn-sm" href="#/retry">افتح</a></div></div>' +
      '<div class="section-title"><h2>امتحان كامل لكل مادة</h2></div>';
    for (const [i, s] of S.subjects.entries()) {
      const off = (typeof navigator !== 'undefined' && navigator.onLine === false);
      /* الشاشة دي محتاجة أعداد بس — مش بنك الأسئلة كله */
      const cnt = await DB.subjectLevelCounts(s.id);
      const want = s.exam_mix || { easy: 12, medium: 16, hard: 12 };
      let mx = { easy: Math.min(cnt.easy, want.easy), medium: Math.min(cnt.medium, want.medium), hard: Math.min(cnt.hard, want.hard) };
      let mxTotal = mx.easy + mx.medium + mx.hard;
      /* بنحفظ أعداد الأسئلة لكل مادة، عشان شاشة الاختبارات أوفلاين تعرض نفس التوزيع مش صفر */
      try {
        if (cnt.total) {
          localStorage.setItem('edara_qc_' + s.id, JSON.stringify({ easy: mx.easy, medium: mx.medium, hard: mx.hard }));
        } else if (off) {
          const raw = localStorage.getItem('edara_qc_' + s.id);
          if (raw) { const c = JSON.parse(raw); if (c && typeof c.easy === 'number') { mx = c; mxTotal = c.easy + c.medium + c.hard; } }
        }
      } catch (e) { }
      html += '<div class="exam card rise d' + Math.min(6, i + 1) + '" style="margin-bottom:12px"><div class="row between"><div><div style="font-weight:800">' + esc(s.name) + '</div>' +
        '<div class="small muted">' + esc(s.doctor) + '</div></div><span class="chip">' + ar(mxTotal) + ' سؤال</span></div>' +
        '<div class="row small muted" style="gap:6px;margin-top:8px;flex-wrap:wrap"><span class="chip green">' + ar(mx.easy) + ' سهل</span><span class="chip blue">' + ar(mx.medium) + ' متوسط</span><span class="chip amber">' + ar(mx.hard) + ' صعب</span></div>' +
        '<div class="row between small muted" style="margin-top:8px"><span>' + I.clock + ' ' + ar(s.exam_minutes || (window.EDARA_CONFIG || {}).examMinutes || 75) + ' دقيقة</span>' +
        (cnt.total ? '<a class="btn btn-primary btn-sm" href="#/exam/' + s.id + '">ابدأ الامتحان</a>'
          : '<span class="chip gray">' + (off ? 'محتاجة نت أول مرة' : 'الأسئلة لسه') + '</span>') + '</div></div>';
    }
    html += '</div>' + V.nav('#/exams') + '</div>';
    return html;
  };

  /* ---------------- حسابي ---------------- */
  V.me = async function () {
    const name = (S.profile && S.profile.name) || 'طالب';
    return '<div class="page"><div class="topbar"><a class="iconbtn ghost" href="#/">' + I.chev + '</a><b style="font-size:16px">حسابي</b><span style="width:40px"></span></div>' +
      '<div class="pad center"><div class="avatar" style="margin:10px auto;width:70px;height:70px;border-radius:22px;font-size:26px">' + esc(name.charAt(0)) + '</div>' +
      '<h2>' + esc(name) + '</h2><div class="small muted">' + esc((S.profile && S.profile.username) ? ('@' + S.profile.username) : ((S.user && S.user.email) || '')) + '</div>' +
      ((S.profile && S.profile.username)
        ? '<div class="card" style="margin-top:18px;text-align:right"><div class="small muted" style="line-height:1.9">اسم المستخدم بتاعك <b style="color:#4f46e5">' + esc(S.profile.username) + '</b> — بترجع بيه لتقدمك من أي جهاز. لو نسيته، صاحب المنصة يشوفه لك من قائمة الأشخاص المسجلين.</div></div>'
        : '<div class="card" style="margin-top:18px;text-align:right"><div class="field"><label>الاسم الظاهر في النتائج</label><input id="nameIn" value="' + esc(name) + '"></div>' +
          '<button class="btn btn-primary" id="saveName">حفظ الاسم</button></div>') +
      '<div class="rows" style="margin-top:14px;text-align:right">' +
      '<div class="lrow"><span class="ic">' + I.chart + '</span><div class="tx"><div class="a">وضع التشغيل</div><div class="b">' + (DB.mode === 'cloud' ? 'متصل بقاعدة البيانات' : 'وضع تجربة على هذا الجهاز') + '</div></div></div>' +
      ((S.profile && S.profile.role === 'owner') ? '<a class="lrow" href="#/owner/users"><span class="ic">' + I.users + '</span><div class="tx"><div class="a">المستخدمون والموافقات</div><div class="b">الموافقة على الطلبات وحذف الحسابات</div></div></a>' : '') +
      '<a class="lrow" href="#/about"><span class="ic">' + I.info + '</span><div class="tx"><div class="a">عن التطبيق</div><div class="b">إيه هو، ولمين، واللي جواه</div></div></a>' +
      buildRow() +
      '</div>' +
      installRow() + updateBtn('appUpdate2') +
      '<button class="btn btn-outline" id="logout" style="margin-top:14px">' + I.logout + ' خروج</button>' +
      '<div class="center small muted" style="margin-top:14px"><a href="#/owner" style="color:#9aa3bd">لوحة المالك</a></div>' +
      '</div></div>';
  };
  V.bindMe = function () {
    const b = document.getElementById('saveName');
    if (b) b.addEventListener('click', async () => {
      const v = document.getElementById('nameIn').value.trim();
      if (v.length < 3) return U.toast('اكتب اسمك بالكامل');
      try { await DB.updateName(v); S.profile.name = v; U.toast('تم الحفظ'); U.route(); } catch (e) { U.toast(e.message); }
    });
    bindInstall();
    wireUpdate('appUpdate2');
    const l = document.getElementById('logout');
    if (l) l.addEventListener('click', async () => {
      if (DB.studentLogout) DB.studentLogout();
      await DB.signOut().catch(() => { });
      if (U.resetUserState) U.resetUserState();
      S.user = null; S.profile = null; S.quiz = null;
      location.hash = '#/start';
    });
  };
  window.EdaraViews = V;
})();

;
/* شاشات: البحث، كروت المراجعة، مراجعة الأخطاء */
(function () {
  const U = window.EdaraUI, { S, I, ar, pct, esc } = U;
  const { DB } = window.Edara;
  const V = window.EdaraViews;
  let idxCache = null;

  /* ---------------- البحث ---------------- */
  const fold = s => String(s || '').toLowerCase()
    .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/[ىئ]/g, 'ي').replace(/ؤ/g, 'و');
  async function buildResults(q) {
    q = String(q || '').trim();
    if (q.length < 2) return '';
    if (!idxCache) idxCache = await DB.searchIndex();
    const needle = fold(q);
    const hits = idxCache.filter(x => fold(x.title + ' ' + (x.text || '')).includes(needle)).slice(0, 40);
    if (!hits.length) return '<div class="card"><div class="empty" style="padding:26px 8px"><div class="em">' + I.search + '</div>مفيش نتايج لـ «' + esc(q) + '»</div></div>';
    return '<div class="rows">' + hits.map(h => {
      const t = String(h.text || '');
      const pos = fold(t).indexOf(needle);
      const snip = pos >= 0 ? t.slice(Math.max(0, pos - 40), pos + 80) : t.slice(0, 90);
      return '<a class="lrow" href="' + h.href + '"><span class="ic">' + ({ subject: I.layers, chapter: I.book, point: I.edit, question: '؟' }[h.kind] || I.book) + '</span>' +
        '<div class="tx"><div class="a" style="font-size:13.5px">' + esc(h.title).slice(0, 90) + '</div>' +
        '<div class="b">' + esc(h.subjectName) + (snip ? ' — ' + esc(snip) + '…' : '') + '</div></div><span class="chev">' + I.chev + '</span></a>';
    }).join('') + '</div>';
  }
  V.search = async function (q) {
    q = decodeURIComponent(q || '');
    const results = await buildResults(q);
    return '<div class="page"><div class="topbar"><a class="iconbtn ghost" href="#/">' + I.chev + '</a><b style="font-size:16px">بحث في المنهج</b><span style="width:40px"></span></div>' +
      '<div class="pad"><form id="searchForm" class="field" style="flex-direction:row;align-items:center;gap:8px"><span class="muted">' + I.search + '</span>' +
      '<input id="searchIn" placeholder="اكتب كلمة أو اسم نظرية…" value="' + esc(q) + '" style="font-weight:600"></form>' +
      '<div class="small muted" style="margin:-4px 0 12px">بيدور لوحده وإنت بتكتب في أسماء المواد والفصول والشرح وأهم النقاط والأسئلة.</div>' +
      '<div id="searchResults">' + results + '</div></div></div>';
  };
  V.bindSearch = function () {
    const f = document.getElementById('searchForm'), inp = document.getElementById('searchIn');
    if (!f || !inp) return;
    f.addEventListener('submit', e => { e.preventDefault(); location.hash = '#/search/' + encodeURIComponent(inp.value.trim()); });
    let timer = null, seq = 0;
    inp.addEventListener('input', () => {
      clearTimeout(timer);
      const val = inp.value;
      timer = setTimeout(async () => {
        const box = document.getElementById('searchResults');
        if (!box || document.getElementById('searchIn') !== inp) return;
        const my = ++seq;
        const busy = val.trim().length >= 2;
        box.innerHTML = busy ? '<div class="card"><div class="empty" style="padding:18px 8px">بيدور…</div></div>' : '';
        const html = await buildResults(val);
        if (my !== seq) return;
        const live = document.getElementById('searchResults');
        if (!live || document.getElementById('searchIn') !== inp) return;
        live.innerHTML = html;
        if (busy) { try { history.replaceState(null, '', '#/search/' + encodeURIComponent(val.trim())); } catch (e) { } }
      }, 350);
    });
    setTimeout(() => inp && inp.focus(), 50);
  };

  /* ---------------- كروت المراجعة ---------------- */
  V.cards = async function (subjectId, chapterId) {
    const subs = await DB.subjects();
    if (!chapterId) {
      const s = subs.find(x => x.id === subjectId) || subs[0];
      if (!s) return '<div class="page nonav"><div class="empty">مفيش مواد</div></div>';
      const chs = await DB.chapters(s.id);
      return '<div class="page"><div class="topbar"><a class="iconbtn ghost" href="#/subject/' + s.id + '">' + I.chev + '</a><b style="font-size:16px">كروت المراجعة</b><span style="width:40px"></span></div>' +
        '<div class="pad"><div class="small muted" style="margin-bottom:12px">' + esc(s.name) + ' — اختار فصل وشوف أهم نقاطه كروت سريعة.</div>' +
        (chs.length ? '<div class="rows">' + chs.map(c => '<a class="lrow" href="#/cards/' + s.id + '/' + c.id + '"><span class="ic">' + ar(c.number) + '</span>' +
          '<div class="tx"><div class="a">' + esc(c.title) + '</div><div class="b">' + ar((c.points || []).length) + ' كارت</div></div><span class="chev">' + I.chev + '</span></a>').join('') + '</div>'
          : '<div class="card"><div class="empty">مفيش فصول</div></div>') + '</div></div>';
    }
    const chs = await (DB.chapterBody ? DB.chapterBody(subjectId) : DB.chapters(subjectId));
    const ch = chs.find(c => c.id === chapterId);
    if (!ch) { S.quiz = null; S.reader = null; return V.goneScreen('chapter'); }
    const pts = ch.points || [];
    return '<div class="page"><div class="topbar"><a class="iconbtn ghost" href="#/cards/' + subjectId + '">' + I.chev + '</a><b style="font-size:16px">كروت المراجعة</b><span class="chip">' + ar(pts.length) + '</span></div>' +
      '<div class="pad"><div class="small muted" style="margin-bottom:12px">' + esc(ch.title) + ' — دوس على الكارت عشان يتقلب.</div>' +
      (pts.length ? pts.map((p, i) => '<div class="card flip" data-flip="' + i + '" style="margin-bottom:10px;min-height:96px;cursor:pointer">' +
        '<div class="row between"><span class="chip gray">' + ar(i + 1) + '</span><span class="small muted">دوس للتقليب</span></div>' +
        '<div style="font-weight:800;margin-top:8px">' + esc(p.title || '') + '</div>' +
        '<div class="flip-body" style="display:none;margin-top:8px;line-height:1.9;font-size:13.5px">' + U.bold(p.body || '') + '</div></div>').join('')
        : '<div class="card"><div class="empty" style="padding:26px 8px"><div class="em">' + I.layers + '</div>مفيش نقاط لسه في الفصل ده</div></div>') +
      '</div></div>';
  };
  V.bindCards = function () {
    document.querySelectorAll('[data-flip]').forEach(c => c.addEventListener('click', () => {
      const b = c.querySelector('.flip-body');
      b.style.display = b.style.display === 'none' ? 'block' : 'none';
    }));
  };

  /* ---------------- مراجعة الأخطاء ---------------- */
  V.retry = async function () {
    const rows = await DB.mistakes();
    const due = rows.filter(r => !r.due_at || new Date(r.due_at) <= new Date());
    const byChapter = {};
    const chapterCache = {};
    for (const r of due) {
      let ch = chapterCache[r.question_id];
      if (ch === undefined) {
        const q = await DB.questionById(r.question_id).catch(() => null);
        ch = q ? q.chapter_id : null;
        chapterCache[r.question_id] = ch;
      }
      const cid = ch || String(r.question_id).split('-q')[0];
      (byChapter[cid] = byChapter[cid] || []).push(r.question_id);
    }
    const items = [];
    const subs = await DB.subjects();
    for (const cid of Object.keys(byChapter)) {
      let ch = null;
      const rc = await DB.resolveChapter(cid).catch(() => null);
      if (rc) ch = rc.chapter;
      const sid = rc ? rc.subjectId : cid.replace(/-\d+$/, '');
      const s = subs.find(x => x.id === sid) || {};
      items.push({ cid, sid, name: s.name || '', title: (ch && ch.title) || '', n: byChapter[cid].length });
    }
    return '<div class="page"><div class="topbar"><a class="iconbtn ghost" href="#/exams">' + I.chev + '</a><b style="font-size:16px">مراجعة الأخطاء</b><span class="chip amber">' + ar(due.length) + '</span></div>' +
      '<div class="pad"><div class="callout blue" style="margin-bottom:14px"><div class="h">إزاي بتشتغل؟</div>أي سؤال بتغلط فيه بيتحفظ لوحده، ويجيلك تاني بعد يوم. لو جاوبته صح مرتين يخرج من القائمة.</div>' +
      (items.length ? '<div class="rows">' + items.map(it => '<div class="lrow"><span class="ic">' + I.flag + '</span>' +
        '<div class="tx"><div class="a">' + esc(it.name) + '</div><div class="b">' + esc(it.title) + ' · ' + ar(it.n) + ' سؤال</div></div>' +
        '<button class="btn btn-primary btn-sm" data-retry="' + it.cid + '">راجع</button></div>').join('') + '</div>'
        : '<div class="card"><div class="empty" style="padding:30px 8px"><div class="em">' + I.layers + '</div>مفيش أسئلة مستحقة للمراجعة دلوقتي</div></div>') +
      '<div class="small muted" style="margin-top:12px">الأسئلة دي غير «علّمه للرجوع» — دي بتتولد لوحدها من إجاباتك الغلط.</div>' +
      '</div></div>';
  };
  V.bindRetry = function () {
    document.querySelectorAll('[data-retry]').forEach(b => b.addEventListener('click', async () => {
      const cid = b.dataset.retry;
      const rows = await DB.mistakes();
      const all = await DB.questions(cid);
      const dueIds = new Set(rows.filter(r => !r.due_at || new Date(r.due_at) <= new Date()).map(r => r.question_id));
      const qs = all.filter(q => dueIds.has(q.id));
      if (!qs.length) return U.toast('مفيش أسئلة مستحقة');
      const rc2 = await DB.resolveChapter(cid).catch(() => null);
      S.quiz = { kind: 'retry', subjectId: rc2 ? rc2.subjectId : cid.replace(/-\d+$/, ''), chapterId: cid, qs, answers: qs.map(() => null), flagged: new Set(), idx: 0, startedAt: Date.now(), limitSec: 0, seed: newSeed() };
      location.hash = '#/quiz/' + cid;
    }));
  };

  /* ---------------- مراجعة إجابات محاولة ---------------- */
  V.review = async function (id, onlyWrong) {
    const a = S.attempts.find(x => x.id === id) || await DB.attempt(id);
    if (!a) return '<div class="page nonav"><div class="empty">المحاولة مش موجودة</div></div>';
    const qs = a.chapter_id ? await DB.questions(a.chapter_id) : await DB.subjectQuestions(a.subject_id);
    const byId = {}; qs.forEach(q => byId[q.id] = q);
    const all = (a.answers || []);
    const wrongN = all.filter(x => x && x.ok === false).length;
    const chs = a.chapter_id ? [] : await DB.chapters(a.subject_id);
    const chTitle = {}; (chs || []).forEach(c => chTitle[c.id] = c.title.replace(/^الفصل [^:]+:\s*/, ''));
    const list = onlyWrong ? all.map((ans, i) => ({ ans, i })).filter(x => x.ans && x.ans.ok === false) : all.map((ans, i) => ({ ans, i }));
    let lastCh = null;
    const rows = list.map(({ ans, i }) => {
      const q = byId[ans.q] || { prompt: 'سؤال', type: 'mcq', options: [] };
      const mine = ans.a;
      const ok = ans.ok;
      const mineTxt = q.type === 'mcq' ? ((q.options || [])[mine] || '—') : q.type === 'tf' ? (mine === true ? 'صح' : mine === false ? 'خطأ' : '—') : (mine || '—');
      const correct = q.type === 'mcq' ? ((q.options || [])[q.answer] || '') : q.type === 'tf' ? (q.answer ? 'صح' : 'خطأ') : (q.answer || '');
      const LVr = window.EdaraLevels;
      const lvKey = LVr ? (ans.lv || LVr.of(q)) : 'medium';
      let head = '';
      if (onlyWrong && !a.chapter_id) {
        const cid = ans.ch || (q && q.chapter_id) || '';
        if (cid !== lastCh) {
          lastCh = cid;
          const nWrong = list.filter(x => ((x.ans.ch || (byId[x.ans.q] || {}).chapter_id) || '') === cid).length;
          head = '<div class="section-title" style="margin-top:6px"><h2>' + esc(chTitle[cid] || 'فصل') + '</h2></div>' +
            '<div class="card" style="margin-bottom:12px;text-align:right"><div class="small muted" style="margin-bottom:10px">' + ar(nWrong) + ' سؤال غلط في الفصل ده</div>' +
            '<a class="btn btn-primary btn-sm" href="#/quiz/' + cid + '">اختبرني تاني في الفصل ده</a></div>';
        }
      }
      return head + '<div class="card" style="margin-bottom:10px"><div class="row between"><span class="chip gray">' + ar(i + 1) + '</span>' +
        '<span class="row" style="gap:6px">' + (LVr ? '<span class="chip ' + LVr.COLOR[lvKey] + '">' + LVr.AR[lvKey] + '</span>' : '') +
        '<span class="chip ' + (ok === null ? 'gray' : ok ? 'green' : 'amber') + '">' + (ok === null ? 'مقالي' : ok ? 'صح' : 'غلط') + '</span></span></div>' +
        '<div style="font-weight:700;margin:8px 0">' + esc(q.prompt) + '</div>' +
        '<div class="small" style="color:' + (ok === false ? '#c02626' : '#0b7a58') + '">إجابتك: ' + esc(mineTxt) + '</div>' +
        (ok === false ? '<div class="small" style="color:#0b7a58">الصح: ' + esc(correct) + '</div>' : '') +
        (q.explanation ? '<div class="callout amber" style="margin-top:8px">' + esc(q.explanation) + '</div>' : '') + '</div>';
    }).join('');
    const chapBtn = (onlyWrong && a.chapter_id)
      ? '<div class="card" style="margin-bottom:12px;text-align:right"><div class="small muted" style="margin-bottom:10px">' + ar(wrongN) + ' سؤال غلط في الفصل ده</div>' +
        '<a class="btn btn-primary btn-sm" href="#/quiz/' + a.chapter_id + '">اختبرني تاني في الفصل ده</a></div>' : '';
    const empty = onlyWrong ? '<div class="card"><div class="empty" style="padding:26px 8px"><div class="em">' + I.check + '</div>مفيش أخطاء في المحاولة دي — كل الإجابات صح.</div></div>'
      : '<div class="card"><div class="empty">مفيش إجابات محفوظة</div></div>';
    return '<div class="page"><div class="topbar"><a class="iconbtn ghost" href="#/result/' + id + '">' + I.chev + '</a>' +
      '<b style="font-size:16px">' + (onlyWrong ? 'مراجعة أخطائك' : 'مراجعة إجاباتك') + '</b><span style="width:40px"></span></div>' +
      '<div class="pad">' + (onlyWrong && wrongN ? '<div class="small muted" style="margin:0 0 10px">' + ar(wrongN) + ' سؤال غلط من ' + ar(all.length) + '</div>' : '') +
      chapBtn + (rows || empty) + '</div></div>';
  };

  V.share = async function (href, title) {
    const url = location.origin + location.pathname + href;
    try {
      if (navigator.share) { await navigator.share({ title, url }); return; }
      await navigator.clipboard.writeText(url); U.toast('اتنسخ اللينك');
    } catch (e) { prompt('انسخ اللينك:', url); }
  };
  window.EdaraViews = V;
})();

;
/* شاشات: خطة المذاكرة، تقييم إجابتك المقالية، ملاحظات الفصل */
(function () {
  const U = window.EdaraUI, { S, I, ar, pct, esc, bold } = U;
  const { DB } = window.Edara;
  const V = window.EdaraViews;

  function dayName(d) {
    const names = ['الأحد', 'الاتنين', 'التلاتا', 'الأربع', 'الخميس', 'الجمعة', 'السبت'];
    return names[d.getDay()];
  }
  function dstr(d) { return ar(d.getDate()) + '/' + ar(d.getMonth() + 1); }

  /* ---------------- خطة المذاكرة ---------------- */
  V.plan = async function (subjectId) {
    const s = S.subjects.find(x => x.id === subjectId);
    if (!s) return V.goneScreen('subject');
    const chs = await DB.chapters(subjectId);
    const plans = await DB.plans();
    const date = plans[subjectId] || '';
    const best = U.bestAttemptByChapter();
    const pending = chs.filter(c => U.chapterPct(c, best) < 80);

    let plan = '';
    if (date) {
      const today = new Date(); today.setHours(0, 0, 0, 0);
      const exam = new Date(date + 'T00:00:00');
      const daysLeft = Math.round((exam - today) / 86400000);
      if (daysLeft < 0) {
        plan = '<div class="card"><div class="empty" style="padding:22px 8px"><div class="em">' + I.clock + '</div>تاريخ الامتحان اللي كتبته عدّى.<br>غيّره لتاريخ جديد وأنا أرتّب الخطة من الأول.</div></div>';
      } else if (!pending.length) {
        plan = '<div class="card"><div class="empty" style="padding:22px 8px"><div class="em">' + I.check + '</div>خلصت فصول المادة كلها.<br>راجع أهم النقاط قبل الامتحان وادخل امتحان كامل.</div></div>';
      } else {
        const perDay = Math.max(1, Math.ceil(pending.length / Math.max(1, daysLeft)));
        let rows = '', idx = 0;
        const totalDays = Math.max(1, daysLeft);
        for (let d = 0; d < totalDays && idx < pending.length; d++) {
          const day = new Date(today.getTime() + d * 86400000);
          const slice = pending.slice(idx, idx + perDay);
          idx += slice.length;
          const isToday = d === 0;
          rows += '<div class="card tight" style="margin-bottom:10px' + (isToday ? ';border:1.5px solid #4f46e5' : '') + '">' +
            '<div class="row between"><b style="font-size:14px">' + (isToday ? 'النهاردة' : dayName(day) + ' ' + dstr(day)) + '</b>' +
            '<span class="chip ' + (isToday ? '' : 'gray') + '">' + ar(slice.length) + ' فصل</span></div>' +
            slice.map(c => '<a class="lrow" style="padding:8px 0" href="#/chapter/' + c.id + '">' +
              '<span class="ic" style="width:28px;height:28px;border-radius:8px">' + ar(c.number) + '</span>' +
              '<div class="tx"><div class="a" style="font-size:13px;font-weight:600">' + esc(c.title) + '</div></div></a>').join('') +
            '</div>';
        }
        plan = '<div class="card" style="margin-bottom:12px"><div class="row between"><div><div style="font-weight:800">باقي ' + ar(Math.max(0, daysLeft)) + ' يوم</div>' +
          '<div class="small muted">' + ar(pending.length) + ' فصل لسه، يعني ' + ar(perDay) + ' فصل في اليوم</div></div>' +
          '<span class="chip green">خطة جاهزة</span></div></div>' + rows;
      }
    }

    return '<div class="page"><div class="topbar"><a class="iconbtn ghost" href="#/subject/' + s.id + '">' + I.chev + '</a>' +
      '<b style="font-size:16px">خطة المذاكرة</b><span style="width:40px"></span></div>' +
      '<div class="pad">' +
      '<div class="card"><h3 style="margin-bottom:8px">' + esc(s.name) + '</h3>' +
      '<div class="small muted" style="margin-bottom:12px">اكتب تاريخ امتحان المادة، والتطبيق يقسّم الفصول عليك لحد اليوم ده.</div>' +
      '<div class="field"><label>تاريخ الامتحان</label><input type="date" id="planDate" value="' + esc(date) + '"></div>' +
      '<button class="btn btn-primary" id="savePlan">احفظ الخطة</button>' +
      (date ? '<button class="btn btn-ghost" id="clearPlan" style="margin-top:8px">امسح الخطة</button>' : '') +
      '</div>' +
      '<div style="margin-top:14px">' + plan + '</div>' +
      '</div></div>';
  };

  V.bindPlan = function (subjectId) {
    const inp = document.getElementById('planDate');
    const btn = document.getElementById('savePlan');
    const clear = document.getElementById('clearPlan');
    if (btn && inp) btn.addEventListener('click', async () => {
      if (!inp.value) return U.toast('اختار تاريخ الامتحان الأول');
      btn.disabled = true; btn.textContent = 'بيتحفظ…';
      try { await DB.savePlan(subjectId, inp.value); U.toast('اتحفظت الخطة'); U.route(); }
      catch (e) { U.toast(e.message); btn.disabled = false; btn.textContent = 'احفظ الخطة'; }
    });
    if (clear) clear.addEventListener('click', async () => {
      try { await DB.savePlan(subjectId, null); U.toast('اتمسحت الخطة'); U.route(); }
      catch (e) { U.toast(e.message); }
    });
  };

  /* ---------------- تقييم إجابتك المقالية ---------------- */
  V.rate = async function (id) {
    const a = S.attempts.find(x => x.id === id) || await DB.attempt(id).catch(() => null);
    if (!a) return V.goneScreen('result');
    const answers = a.answers || [];
    const essays = [];
    for (const item of answers) {
      const q = await DB.questionById(item.q).catch(() => null);
      if (q && q.type === 'essay') essays.push({ q, a: item });
    }
    const bd = a.breakdown || {};
    const saved = (bd.essay_self || {});

    if (!essays.length) {
      return '<div class="page"><div class="topbar"><a class="iconbtn ghost" href="#/result/' + a.id + '">' + I.chev + '</a>' +
        '<b style="font-size:16px">تقييم إجابتك</b><span style="width:40px"></span></div>' +
        '<div class="pad"><div class="card"><div class="empty" style="padding:26px 8px"><div class="em">' + I.edit + '</div>المحاولة دي مفيش فيها أسئلة مقالية.</div></div></div></div>';
    }

    const cards = essays.map((e, i) => {
      const val = saved[e.a.q];
      const opt = (v, t) => '<button class="chip ' + (val === v ? 'on' : '') + '" data-essay="' + e.a.q + '" data-val="' + v + '">' + t + '</button>';
      return '<div class="card" style="margin-bottom:12px">' +
        '<div class="small muted" style="margin-bottom:6px">سؤال مقالي ' + ar(i + 1) + ' · ' + ar(e.q.points || 1) + ' درجة</div>' +
        '<div style="font-weight:700;font-size:14.5px;line-height:1.8;margin-bottom:10px">' + esc(e.q.prompt) + '</div>' +
        '<div class="callout blue" style="margin-bottom:10px"><div class="h">إجابتك</div>' + esc(e.a.a || '— كتبت حاجة؟') + '</div>' +
        '<div class="callout green"><div class="h">الإجابة النموذجية</div>' + esc(e.q.answer || '') + '</div>' +
        '<div class="small muted" style="margin:10px 0 6px">قيّم نفسك بصراحة:</div>' +
        '<div class="row" style="gap:6px;flex-wrap:wrap">' + opt(0, 'مكتبتش') + opt(0.5, 'نص الإجابة') + opt(1, 'كاملة') + '</div>' +
        '</div>';
    }).join('');

    return '<div class="page"><div class="topbar"><a class="iconbtn ghost" href="#/result/' + a.id + '">' + I.chev + '</a>' +
      '<b style="font-size:16px">تقييم إجابتك المقالية</b><span style="width:40px"></span></div>' +
      '<div class="pad">' +
      '<div class="card" style="margin-bottom:12px"><div class="small" style="line-height:1.9">الأسئلة المقالية مش بتتصحح لوحدها. قارن إجابتك بالنموذج وقيّم نفسك، والدرجة بتتحدّث في نتيجتك.</div></div>' +
      cards +
      '<button class="btn btn-primary" id="saveRate">احفظ التقييم</button>' +
      '</div></div>';
  };

  V.bindRate = function (id) {
    const picks = {};
    document.querySelectorAll('[data-essay]').forEach(b => b.addEventListener('click', () => {
      const q = b.dataset.essay;
      picks[q] = Number(b.dataset.val);
      document.querySelectorAll('[data-essay="' + q + '"]').forEach(x => x.classList.toggle('on', x === b));
    }));
    const save = document.getElementById('saveRate');
    if (!save) return;
    save.addEventListener('click', async () => {
      save.disabled = true; save.textContent = 'بيتحفظ…';
      try {
        const a = S.attempts.find(x => x.id === id) || await DB.attempt(id);
        const bd = Object.assign({}, a.breakdown || {});
        const self = Object.assign({}, bd.essay_self || {});
        Object.keys(picks).forEach(q => { self[q] = picks[q]; });
        // الدرجة = الجزء الموضوعي + المقالي بعد التقييم، ومش بتعدّي مجموع درجات المحاولة
        let essayCount = 0, gradedCount = 0, essayPoints = 0, earned = 0;
        for (const item of (a.answers || [])) {
          const q = await DB.questionById(item.q).catch(() => null);
          if (!q || q.type !== 'essay') continue;
          const pts = Number(q.points) || 1;
          essayCount++;
          const v = self[item.q];
          if (v != null) { gradedCount++; essayPoints += v; earned += pts * v; }
        }
        const objective = Math.max(0, (Number(a.score) || 0) - (bd.essay_earned || 0));
        const cap = (bd.mcq ? Number(bd.mcq.p) || 0 : 0) + (bd.tf ? Number(bd.tf.p) || 0 : 0) + (bd.essay ? Number(bd.essay.p) || 0 : 0);
        const newScore = cap ? Math.min(cap, Math.round((objective + earned) * 10) / 10) : Math.round((objective + earned) * 10) / 10;
        bd.essay_self = self;
        bd.essay_earned = earned;
        bd.essay = Object.assign({}, bd.essay || {}, { c: Math.round(essayPoints * 10) / 10, pending: Math.max(0, essayCount - gradedCount) });
        const updated = await DB.updateAttempt(a.id, { score: newScore, breakdown: bd });
        const i = S.attempts.findIndex(x => x.id === id);
        if (i >= 0) S.attempts[i] = Object.assign({}, S.attempts[i], updated || { score: newScore, breakdown: bd });
        U.toast('اتحفظ التقييم — درجتك بقت ' + ar(newScore));
        location.hash = '#/result/' + a.id;
      } catch (e) { U.toast(e.message); save.disabled = false; save.textContent = 'احفظ التقييم'; }
    });
  };

  /* ---------------- ملاحظات الفصل ---------------- */
  V.notesCard = function (chapterId, note) {
    const hl = (note && note.highlights) || [];
    return '<div class="card"><h3 style="margin-bottom:8px">ملاحظاتي على الفصل</h3>' +
      '<div class="small muted" style="margin-bottom:10px">اكتب اللي فهمته بكلامك. الملاحظة بتتحفظ على حسابك وتفتحها من أي جهاز.</div>' +
      '<div class="field" style="min-height:130px"><textarea id="noteBox" placeholder="اكتب ملاحظتك هنا…">' + esc((note && note.body) || '') + '</textarea></div>' +
      '<button class="btn btn-primary" id="saveNote">حفظ الملاحظة</button>' +
      '<div class="row between small muted" style="margin-top:12px"><span>الأجزاء المظللة: ' + ar(hl.length) + '</span>' +
      (hl.length ? '<button class="chip" id="clearHl">امسح التظليل</button>' : '') + '</div>' +
      '<div class="small muted" style="margin-top:6px">عشان تظلّل: افتح تبويب «الشرح» واضغط على أي فقرة.</div>' +
      '</div>';
  };

  window.EdaraViews = V;
})();

;
/* الموجّه: يقرأ الهاش ويعرض الشاشة */
(function () {
  const U = window.EdaraUI, { S, I } = U;
  const { DB } = window.Edara;
  const V = window.EdaraViews;

  let prefetched = false;
  function schedulePrefetch() {
    if (true) return; // المحتوى بقى بيتحمّل مرة واحدة في warmContent
    prefetched = true;
    const run = () => { DB.prefetchAll().catch(() => { }); };
    if ('requestIdleCallback' in window) requestIdleCallback(run, { timeout: 4000 });
    else setTimeout(run, 1500);
  }

  /* المحتوى والبيانات بتتحمّل مع بعض بدل ما تستنى بعض: الشاشة تفتح أسرع بكتير */
  let warmP = null;
  function warmOnce() { if (!warmP) warmP = DB.warmContent().catch(() => ({})); return warmP; }
  async function loadStudentData() {
    await warmOnce();
    const [subs, prog, att, fl] = await Promise.all([DB.subjects(), DB.progress(), DB.attempts(), DB.flags()]);
    S.subjects = subs || [];
    S.progress = prog || {};
    S.attempts = att || [];
    S.flags = new Set(fl || []);
    /* بنعلّم البيانات دي لمين — عشان لو دخل حساب تاني على نفس الجهاز
       منعرضش تقدم الحساب اللي قبله */
    S.dataUserId = (S.user && S.user.id) || '';
  }
  /* وقت الدخول والخروج: بنمسح كل حاجة بتخص المستخدم من الذاكرة */
  function resetUserState() {
    S.progress = {};
    S.attempts = [];
    S.flags = new Set();
    S.counts = {};
    S.quiz = null;
    S.dataUserId = '';
  }

  function banner() {
    if (DB.mode === 'cloud') return '';
    return '<div class="banner">نسخة تجربة — البيانات محفوظة على هذا الجهاز بس. أول ما تربط قاعدة البيانات كل حاجة تتحفظ في السحابة.</div>';
  }

  /* التنقّل بقى بيتنفّذ واحد ورا التاني: قبل كده مسار قديم كان ممكن يخلص
     بعد مسار أحدث فيخطف الشاشة أو يرجّعك للرئيسية وانت فاتح لينك مباشر. */
  let routeChain = Promise.resolve();
  function route() {
    const run = () => doRoute();
    routeChain = routeChain.then(run, run);
    return routeChain;
  }
  async function doRoute() {
    const h = (location.hash || '#/').replace(/^#/, '');
    const h0 = h;
    const parts = h.split('/').filter(Boolean);
    const a = parts[0] || '', b = parts[1] || '', c = parts[2] || '';
    if (a !== 'flash' && U.flashStop) { try { U.flashStop(); } catch (e) { } }
    try {
      if (!S.user) {
        /* الطالب بيدخل باسم المستخدم — الجلسة محفوظة على الجهاز.
           المالك بس هو اللي بيدخل بالإيميل والباسورد من لوحة المالك. */
        const st = DB.studentSession ? DB.studentSession() : null;
        if (st) {
          S.user = { id: st.id, username: st.username };
          S.profile = { id: st.id, name: st.name, role: 'student', status: 'approved', username: st.username };
        } else {
          const [s] = await Promise.all([DB.session(), warmOnce()]);
          if (s) { S.user = s.user; S.profile = s.profile; }
        }
      }
      const isPublic = (a === 'start' || a === 'login' || a === 'register' || a === 'owner' || a === 'about' || a === 'pending' || a === 'forgot');
      if (!isPublic && !S.user) {
        /* بنفتكر الصفحة اللي كان بيفتحها (زي لينك مشاركة) ونرجّعه لها بعد الدخول */
        try { sessionStorage.setItem('edara_after_login', location.hash || '#/'); } catch (e) { }
        /* بنحوّل للدخول بس لو لسه على نفس المسار — عشان ما نخطفش تنقّل أحدث */
        /* المقارنة بالمسار المطبَّع: الهاش الفاضي بيطلع '/' و'#/' + '/' بيطلع '#//'،
           فالمقارنة الخام كانت بتفشل والزائر من غير جلسة يقعد على شاشة التحميل */
        const normPath = (x) => String(x || '').replace(/^#/, '').replace(/^\/+/, '').replace(/\/+$/, '');
        if (normPath(location.hash) === normPath('#/' + h0)) location.hash = '#/start';
        return;
      }
      let html = '';
      let st = S.profile && S.profile.status;
      if (!isPublic && (!S.subjects.length || S.dataUserId !== ((S.user && S.user.id) || ''))) {
        await loadStudentData();
        if (!S.subjects.length && S.profile && S.profile.role !== 'owner') {
          const fresh = await DB.profile().catch(() => null);
          if (fresh) { S.profile = fresh; st = fresh.status; }
        }
      }

      if (a === 'start') { html = V.start(); render(html, true); V.bindStart(); return; }
      if (a === 'login') { location.hash = '#/owner'; return; }
      if (a === 'register') { location.hash = '#/start'; return; }
      if (a === 'about') { html = V.about(); render(html, true); V.bindAbout(); return; }
      if (a === 'pending') { location.hash = '#/start'; return; }
      if (a === 'forgot') { location.hash = '#/start'; return; }
      if (a === 'owner') { window.EdaraAdmin.route(parts.slice(1)); return; }

      if (a === '') { html = await V.home(); render(html); schedulePrefetch(); return; }
      if (a === 'subjects') { html = await V.subjects(); render(html); return; }
      if (a === 'subject' && b) { html = await V.subject(b); render(html); return; }
      if (a === 'plan' && b) { html = await V.plan(b); render(html); V.bindPlan(b); return; }
      if (a === 'rate' && b) { html = await V.rate(b); render(html); V.bindRate(b); return; }
      if (a === 'chapter' && b) {
        html = await V.chapter(b, c); render(html); bindChapter(b, c); V.bindDoctor();
        try { const on = document.querySelector('.tabs button.on'); if (on && on.scrollIntoView) on.scrollIntoView({ block: 'nearest', inline: 'center' }); } catch (e) { }
        return;
      }
      if (a === 'quiz' && b) {
        if (S.quiz && (S.quiz.kind !== 'chapter' || S.quiz.chapterId !== b)) S.quiz = null;
        if (!S.quiz) { await V.startQuiz('chapter', b); if (!S.quiz) return; }
        html = V.quiz(); render(html); V.bindQuiz(); return;
      }
      if (a === 'exam' && b) {
        if (S.quiz && (S.quiz.kind !== 'exam' || S.quiz.subjectId !== b)) S.quiz = null;
        if (!S.quiz) { await V.startQuiz('exam', b); if (!S.quiz) return; }
        html = V.quiz(); render(html); V.bindQuiz(); return;
      }
      if (a === 'result' && b) { html = await V.result(b); render(html); return; }
      if (a === 'progress') { html = await V.progress(); render(html); return; }
      if (a === 'where') {
        if (!(window.EdaraStartFlag && window.EdaraStartFlag())) { location.hash = '#/'; return; }
        html = await V.where(b === 'biggest' ? 'biggest' : 'easiest'); render(html); return;
      }
      if (a === 'exams') { html = await V.exams(); render(html); return; }
      if (a === 'me') { html = await V.me(); render(html); V.bindMe(); return; }
      if (a === 'review' && b) { html = await V.review(b, c === 'wrong'); render(html); return; }
      if (a === 'search') { html = await V.search(b); render(html); V.bindSearch(); return; }
      if (a === 'cards') { html = await V.cards(b, c); render(html); V.bindCards(); return; }
      if (a === 'flash') { html = await V.flash(b); render(html); V.bindFlash(); return; }
      if (a === 'reminders') { html = V.reminders(); render(html); V.bindReminders(); return; }
      if (a === 'print' && b) { html = await V.printChapter(b); render(html, true); V.bindPrint(); return; }
      if (a === 'retry') { html = await V.retry(); render(html); V.bindRetry(); return; }
      location.hash = '#/';
    } catch (e) {
      try{ console.error('ROUTE_ERR', (e&&(e.stack||e.message))||e); }catch(_){}
      render('<div class="page nonav" style="display:flex;align-items:center;justify-content:center;min-height:80vh"><div style="text-align:center;padding:0 18px;max-width:420px"><h2 style="font-size:19px">حصلت مشكلة في الصفحة دي</h2><div class="small muted" style="margin:8px 0 18px;line-height:1.9">جرّب ترجع للرئيسية وتفتحها تاني.</div><a class="btn btn-primary" href="#/">الرئيسية</a><a class="btn btn-outline" href="#/subjects" style="margin-top:10px">المواد كلها</a></div></div>');
    }
  }

  function render(html, bare) {
    U.root.innerHTML = (bare ? '' : banner()) + html;
    /* بندّي الصفحة الحالية اسم مسار، عشان تخطيط سطح المكتب يستهدف كل شاشة لوحدها */
    try {
      const seg = (location.hash || '').replace(/^#\/?/, '').split('/')[0];
      document.documentElement.setAttribute('data-route', seg || 'home');
    } catch (e) { }
    const hasNav = html.indexOf('class="nav"') !== -1;
    const hasBar = html.indexOf('class="actionbar"') !== -1;
    if (!bare && !hasNav) {
      const pg = U.root.querySelector('.page');
      if (pg) { pg.classList.add('has-float'); if (hasBar) pg.classList.add('has-bar'); }
      /* أزرار الرجوع والرئيسية بتتحط في الشريط العلوي بدل الدواير العايمة،
         عشان ما تغطيش نص الشرح وهو بيتقري. الدواير تفضل بس لو مفيش شريط علوي. */
      const goBack = () => { if (history.length > 1) history.back(); else location.hash = '#/'; };
      const tb = html.indexOf('class="page nonav"') === -1 ? U.root.querySelector('.page > .topbar') : null;
      const hasOwnNav = !!U.root.querySelector('.page .topbar, .page .hero');
      if (tb) {
        const back = document.createElement('button');
        back.type = 'button'; back.className = 'iconbtn ghost'; back.id = 'fnBack';
        back.setAttribute('aria-label', 'رجوع'); back.innerHTML = I.back;
        back.addEventListener('click', goBack);
        const home = document.createElement('a');
        home.className = 'iconbtn ghost'; home.href = '#/';
        home.setAttribute('aria-label', 'الرئيسية'); home.innerHTML = I.home;
        tb.insertBefore(back, tb.firstChild);
        tb.appendChild(home);
      } else if (html.indexOf('class="page nonav"') === -1 && !hasOwnNav) {
        const bar = document.createElement('div');
        bar.className = hasBar ? 'floatnav above-bar' : 'floatnav';
        bar.innerHTML = '<button type="button" class="fnbtn" id="fnBack" aria-label="رجوع">' + I.back + '</button>' +
          '<a class="fnbtn" href="#/" aria-label="الرئيسية">' + I.home + '</a>';
        U.root.appendChild(bar);
        bar.querySelector('#fnBack').addEventListener('click', goBack);
      }
    }
    window.scrollTo(0, 0);
  }

  function bindChapter(id, tab) {
    document.querySelectorAll('.tabs button').forEach(btn => btn.addEventListener('click', () => {
      location.hash = '#/chapter/' + id + '/' + btn.dataset.tab;
    }));
    const nx = document.getElementById('nextSec'), pv = document.getElementById('prevSec');
    if (nx) nx.addEventListener('click', async () => {
      const ch = await DB.chapterById(id).catch(() => null); if (!ch) return;
      /* فصل بالعناصر بيتقري كصفحة واحدة: دوسة «التالي» واحدة بعد القراءة تسجّل ١٠٠٪ وتنقل للأسئلة */
      const byEls = !!(ch.elements && ch.elements.length);
      const total = byEls ? 1 : (ch.explain || []).length;
      const cur = (S.reader && S.reader.chapterId === id) ? S.reader.index : 0;
      if (!total) { location.hash = '#/chapter/' + id + '/questions'; return; }
      /* القسم اللي قدامك بيتحسب مقروء أول ما تدوس «التالي»، حتى لو ده آخر قسم —
         قبل كده آخر قسم مكانش بيتسجل فالفصل مكانش بيوصل ١٠٠٪. */
      const p = Math.round(((cur + 1) / total) * 100);
      try { await DB.setProgress(id, Math.max(p, S.progress[id] || 0)); S.progress[id] = Math.max(S.progress[id] || 0, p); } catch (e) { }
      if (cur >= total - 1) { location.hash = '#/chapter/' + id + '/questions'; return; }
      S.reader = { chapterId: id, index: cur + 1 };
      route();
    });
    if (pv) pv.addEventListener('click', () => {
      const cur = (S.reader && S.reader.chapterId === id) ? S.reader.index : 0;
      if (cur > 0) { S.reader = { chapterId: id, index: cur - 1 }; route(); }
    });
    const bm = document.getElementById('bookmark');
    if (bm) bm.addEventListener('click', () => { bm.innerHTML = I.flag + ' اتضافت علامة'; U.toast('اتحفظت علامة على القسم ده'); });
    const nb = document.getElementById('noteBox'), sn = document.getElementById('saveNote');
    if (sn && nb) sn.addEventListener('click', async () => {
      sn.disabled = true; sn.textContent = 'بيتحفظ…';
      try {
        const note = await DB.chapterNote(id).catch(() => null);
        await DB.saveChapterNote(id, nb.value, (note && note.highlights) || []);
        U.toast('اتحفظت الملاحظة');
      } catch (e) { U.toast(e.message); }
      sn.disabled = false; sn.textContent = 'حفظ الملاحظة';
    });
    const chl = document.getElementById('clearHl');
    if (chl) chl.addEventListener('click', async () => {
      try {
        const note = await DB.chapterNote(id).catch(() => null);
        await DB.saveChapterNote(id, (note && note.body) || '', []);
        U.toast('اتمسح التظليل'); route();
      } catch (e) { U.toast(e.message); }
    });
    document.querySelectorAll('.reader p[data-pi]').forEach(p => p.addEventListener('click', async () => {
      const key = p.dataset.pi;
      const note = (await DB.chapterNote(id).catch(() => null)) || { body: '', highlights: [] };
      const hl = new Set(note.highlights || []);
      if (hl.has(key)) hl.delete(key); else hl.add(key);
      p.classList.toggle('hl');
      try { await DB.saveChapterNote(id, note.body || '', Array.from(hl)); } catch (e) { U.toast('مش قادر أحفظ التظليل'); }
    }));
  }

  /* الطالب اللي صفه اتشال من القاعدة (نداءاته بترجع 400): بنمسح جلسته من
     الذاكرة ومن التخزين ونرجّعه لشاشة الدخول بدل ما نفضل عارضين داشبورد متخزن. */
  U.dropStudentSession = function () {
    try { if (DB.studentLogout) DB.studentLogout(); } catch (e) { }
    S.user = null; S.profile = null;
    resetUserState();
    U.toast('الحساب ده مش موجود على السيرفر، ادخل باسمك تاني');
    if (location.hash !== '#/start') location.hash = '#/start';
    else { try { U.route(); } catch (e) { } }
  };

  U.render = render;
  U.resetUserState = resetUserState;
  U.route = route;
  window.addEventListener('hashchange', route);
  let started = false;
  function boot() {
    if (started) return; started = true;
    route();
    setTimeout(() => { try { if (U.maybeNotify) U.maybeNotify(); } catch (e) { } }, 1500);
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(reg => {
        try { reg.update(); } catch (e) { }
      }).catch(() => { });
    }
  }
  /* أزرار ثابتة في الهيدر بتتفعّل من مكان واحد، عشان تشتغل على أي شاشة */
  document.addEventListener('click', e => {
    const el = e.target && e.target.closest ? e.target : null;
    if (!el) return;
    if (el.closest('#themeBtn')) { e.preventDefault(); if (U.toggleTheme) U.toggleTheme(); return; }
    const pr = el.closest('#printCh');
    if (pr) { e.preventDefault(); location.hash = '#/print/' + pr.getAttribute('data-id'); return; }
  });
  if (document.readyState === 'loading') window.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
