/* لوحة المالك */
(function () {
  const U = window.EdaraUI, { S, I, ar, pct, esc } = U;
  const { DB } = window.Edara;
  const A = {};
  /* رف التنقّل على الكمبيوتر: نفس رف التطبيق + مدخل اللوحة نفسه، عشان اللوحة
     ما تبقاش طريق مسدود. الرف ده مخفي على الموبايل من الـ CSS، فاللوحة زي ما هي. */
  function rail() {
    const items = [['#/', 'الرئيسية', I.home], ['#/subjects', 'موادي', I.layers], ['#/exams', 'الاختبارات', I.edit], ['#/progress', 'تقدمي', I.chart], ['#/owner/dashboard', 'اللوحة', I.lock]];
    return '<div class="nav-owner">' + items.map(([h, t, ic], i) =>
      '<a href="' + h + '" class="' + (i === items.length - 1 ? 'on' : '') + '"><span class="nvi">' + ic + '</span><span>' + t + '</span></a>').join('') + '</div>';
  }

  function wrap(inner, title, back, head) {
    return '<div class="page nonav" style="padding-bottom:30px">' +
      '<div style="background:linear-gradient(150deg,#1b2a63,#2c3c85);color:#fff;padding:16px 18px 22px;border-radius:0 0 26px 26px">' +
      '<div class="row between"><a class="chip glass" href="' + (back || '#/owner/dashboard') + '">' + I.lock + ' مدخل المالك</a>' +
      '<div class="row" style="gap:8px;align-items:center">' + (head || '') +
      '<span class="small" style="color:rgba(255,255,255,.7)">' + esc(window.Edara.CFG.appName) + ' ' + window.Edara.CFG.year + '</span></div></div>' +
      '<h1 style="font-size:22px;margin-top:14px">' + title + '</h1></div>' +
      '<div class="pad" style="margin-top:16px">' + inner + '</div>' + rail() + '</div>';
  }
  A.wrap = wrap;

  A.login = function () {
    return '<div class="page nonav" style="padding-bottom:0">' +
      '<div style="background:linear-gradient(150deg,#1b2a63,#26356f);color:#fff;padding:18px 18px 30px;border-radius:0 0 30px 30px">' +
      '<div class="row between"><span class="chip glass">' + I.lock + ' مدخل المالك</span><span class="small" style="color:rgba(255,255,255,.7)">' + esc(window.Edara.CFG.appName) + ' ' + window.Edara.CFG.year + '</span></div>' +
      '<h1 style="font-size:26px;margin-top:20px">لوحة تحكم صاحب المنصة</h1>' +
      '<p style="color:rgba(255,255,255,.72);font-size:13px;margin:6px 0 0">دخول محمي — لا يوجد تسجيل عام للمالكين</p></div>' +
      '<div class="sheet" style="margin-top:-16px">' +
      (DB.mode === 'cloud' ? '<form id="ownerForm">' +
        '<div class="field"><label>بريد المالك</label><input name="email" type="email" placeholder="owner@example.com" value="' + esc((U.savedLogin ? U.savedLogin().email : '')) + '"></div>' +
        '<div class="field"><label>كلمة المرور</label><input name="password" type="password" autocomplete="current-password" placeholder="••••••••••"></div>' +
        '<button class="btn btn-primary" type="submit">دخول كمالك</button></form>' :
        '<div class="callout amber"><div class="h">وضع تجربة</div>قاعدة البيانات لسه مش مربوطة، فلوحة المالك هنا بتفتح للمعاينة بس والتعديلات مش بتتحفظ.</div>' +
        '<button class="btn btn-primary" id="demoOwner" style="margin-top:12px">دخول لوحة المالك (معاينة)</button>') +
      '<div class="center small muted" style="margin-top:16px"><a href="#/start">رجوع لتسجيل دخول الطلبة</a></div>' +
      '</div></div>';
  };
  A.bindLogin = function () {
    const f = document.getElementById('ownerForm');
    if (f) f.addEventListener('submit', async e => {
      e.preventDefault();
      try {
        await DB.signIn(f.email.value.trim(), f.password.value);
        const s = await DB.session();
        if (!s || !s.profile || s.profile.role !== 'owner') { await DB.signOut(); return U.toast('الحساب ده مش حساب مالك'); }
        if (U.resetUserState) U.resetUserState();
        S.user = s.user; S.profile = s.profile;
        location.hash = '#/owner/dashboard';
      } catch (err) { U.toast(err.message); }
    });
    const d = document.getElementById('demoOwner');
    if (d) d.addEventListener('click', () => { S.profile = { name: 'المالك', role: 'owner' }; S.user = S.user || { id: 'demo-owner' }; location.hash = '#/owner/dashboard'; });
  };

  A.dashboard = async function () {
    /* الطلبات بتاخد الإيميل من دالة المالك — قبل كده كانت بتطلع «اسم —» من غير إيميل */
    const [subs, students, attempts] = await Promise.all([
      DB.subjects(),
      DB.listStudents().catch(() => []),
      DB.allAttempts().catch(() => [])
    ]);
    /* عدد الأسئلة النشطة بس — الصفوف المتقاعدة (active=false) مش بتتحسب */
    const qn = (await Promise.all(subs.map(s => DB.subjectQuestions(s.id).catch(() => [])))).reduce((n, l) => n + l.filter(q => q && q.active !== false).length, 0);
    const tiles = [[subs.length, 'مواد'], [students.length, 'طالب مسجل'], [attempts.length, 'اختبار مكتمل'], [qn, 'سؤال في البنك']];
    const usersBtn = '<a class="btn btn-primary" href="#/owner/users" style="margin-top:14px;width:100%;justify-content:center">' + I.users + ' الأشخاص المسجلين</a>';
    const bell = '';
    const pendingBlock = '';
    const menu = [
      ['#/owner/users', 'الأشخاص المسجلين', I.users],
      ['#/owner/students', 'الطلاب والاشتراكات', I.users],
      ['#/owner/subjects', 'المواد والدكاترة', I.layers],
      ['#/owner/questions', 'بنك الأسئلة', I.edit],
      ['#/owner/results', 'نتائج الاختبارات', I.chart],
      ['#/owner/import', 'استيراد محتوى', I.file]
    ];
    if (window.EdaraDoctorFlag && window.EdaraDoctorFlag()) menu.splice(5, 0, ['#/owner/lectures', 'المحاضرات (شرح الدكتور)', I.edit]);
    return wrap(
      '<div class="tiles">' + tiles.map(([n, l]) => '<div class="tile"><div class="n">' + ar(n) + '</div><div class="l">' + l + '</div></div>').join('') + '</div>' +
      usersBtn +
      pendingBlock +
      '<div class="rows" style="margin-top:14px">' + menu.map(([h, t, ic]) =>
        '<a class="lrow" href="' + h + '"><span class="ic">' + ic + '</span><div class="tx"><div class="a">' + t + '</div></div><span class="chev">' + I.chev + '</span></a>').join('') + '</div>' +
      '<div class="card" style="margin-top:14px"><div class="row between"><b style="font-size:13.5px">حالة النظام</b><span class="chip ' + (DB.mode === 'cloud' ? 'green' : 'amber') + '">' + (DB.mode === 'cloud' ? 'متصل' : 'وضع تجربة') + '</span></div>' +
      '<div class="small muted" style="margin-top:6px">' + (DB.mode === 'cloud' ? 'البيانات بتتحفظ في قاعدة البيانات وكل الطلبة بيشوفوا نفس المحتوى.' : 'التعديلات مش بتتحفظ. اربط قاعدة البيانات عشان اللوحة تشتغل بجد.') + '</div></div>' +
      '<a class="btn btn-outline owner-back" href="#/" style="margin-top:14px">' + I.logout + ' رجوع لتطبيق الطلبة</a>',
      'لوحة تحكم صاحب المنصة', undefined, bell);
  };

  A.students = async function () {
    const list = await DB.listStudents().catch(() => []);
    return wrap('<div class="section-title"><h2>الطلاب (' + ar(list.length) + ')</h2></div>' +
      (list.length ? '<div class="rows">' + list.map(r =>
        '<div class="lrow"><span class="ic">' + I.user + '</span><div class="tx"><div class="a">' + esc(r.name || 'بدون اسم') + '</div>' +
        '<div class="b">@' + esc(r.username || '') + ' · ' + U.fmtDate(r.created_at) + '</div></div></div>').join('') + '</div>'
        : '<div class="card"><div class="empty" style="padding:26px 8px"><div class="em">' + I.layers + '</div>لسه مفيش طلبة مسجلين</div></div>') +
      '<div class="small muted" style="margin-top:12px">الطالب بيدخل بنفسه من شاشة «ادخل باسمك» — من غير باسورد.</div>', 'الطلاب والاشتراكات');
  };

  A.results = async function () {
    const rows = await DB.allAttempts().catch(() => []);
    const subs = await DB.subjects();
    const list = rows.slice(0, 100).map(a => {
      const s = subs.find(x => x.id === a.subject_id) || {};
      const b = a.breakdown || {}; const o = (b.mcq ? b.mcq.p : 0) + (b.tf ? b.tf.p : 0);
      const p = o ? Math.round((a.score / o) * 100) : 0;
      const who = (a.profiles && a.profiles.name) || '';
      return '<div class="lrow"><span class="chip ' + (p >= 60 ? 'green' : 'amber') + '">' + pct(p) + '</span>' +
        '<div class="tx"><div class="a">' + esc(who || 'طالب') + ' — ' + esc(s.name || '') + '</div>' +
        '<div class="b">' + (a.kind === 'exam' ? 'امتحان مادة' : 'اختبار فصل') + ' · ' + U.fmtDate(a.created_at) + '</div></div></div>';
    }).join('');
    return wrap('<div class="section-title"><h2>نتائج الاختبارات (' + ar(rows.length) + ')</h2></div>' +
      (rows.length ? '<div class="rows">' + list + '</div>' : '<div class="card"><div class="empty" style="padding:26px 8px"><div class="em">' + I.layers + '</div>لسه مفيش نتايج</div></div>'), 'نتائج الاختبارات');
  };

  window.EdaraAdmin = A;
})();

;
/* لوحة المالك: المواد والفصول */
(function () {
  const U = window.EdaraUI, { S, I, ar, esc } = U;
  const { DB } = window.Edara;
  const A = window.EdaraAdmin;
  A.st = A.st || {};
  const ICONKEYS = ['book', 'globe', 'school', 'brain', 'compass', 'cap', 'file'];
  const COLORS = ['blue', 'purple', 'amber', 'green', 'pink', 'teal'];

  A.subjects = async function () {
    const subs = await DB.subjects();
    const list = subs.map(s => '<a class="lrow" href="#/owner/subject/' + s.id + '"><span class="ic">' + (U.ICONS[s.icon] || I.book) + '</span>' +
      '<div class="tx"><div class="a">' + esc(s.name) + '</div><div class="b">' + esc(s.doctor) + '</div></div><span class="chev">' + I.chev + '</span></a>').join('');
    return A.wrap('<div class="section-title"><h2>المواد (' + ar(subs.length) + ')</h2></div>' +
      (subs.length ? '<div class="rows">' + list + '</div>' : '<div class="card"><div class="empty"><div class="em">' + I.layers + '</div>مفيش مواد</div></div>') +
      '<a class="btn btn-primary" href="#/owner/subject/new" style="margin-top:14px">' + I.plus + ' إضافة مادة</a>' +
      '<div class="small muted" style="margin-top:10px">كل مادة فيها فصولها وأسئلتها. تعديل أي مادة من هنا بيظهر للطلبة فورًا.</div>', 'المواد والدكاترة');
  };

  A.subjectEdit = async function (id) {
    const isNew = id === 'new';
    let s = { name: '', doctor: '', icon: 'book', color: 'blue', sort: 0, exam_questions: 40, exam_minutes: 60 };
    let chapters = [];
    if (!isNew) {
      const subs = await DB.subjects();
      s = subs.find(x => x.id === id) || s;
      chapters = await DB.chapters(id);
    }
    const iconOpts = ICONKEYS.map(k => '<option value="' + k + '" ' + (s.icon === k ? 'selected' : '') + '>' + k + '</option>').join('');
    const colorOpts = COLORS.map(k => '<option value="' + k + '" ' + (s.color === k ? 'selected' : '') + '>' + k + '</option>').join('');
    const html = A.wrap(
      '<form id="subjForm">' +
      '<div class="field"><label>اسم المادة</label><input name="name" value="' + esc(s.name) + '" placeholder="إدارة تعليمية مقارنة"></div>' +
      '<div class="field"><label>الدكتور / الدكاترة</label><input name="doctor" value="' + esc(s.doctor) + '" placeholder="د. صابرين نشأت عبد الرازق"></div>' +
      '<div class="row" style="gap:10px"><div class="field grow"><label>الأيقونة</label><select name="icon">' + iconOpts + '</select></div>' +
      '<div class="field grow"><label>اللون</label><select name="color">' + colorOpts + '</select></div></div>' +
      '<div class="row" style="gap:10px"><div class="field grow"><label>عدد أسئلة الامتحان</label><input name="eq" type="number" value="' + (s.exam_questions || 40) + '"></div>' +
      '<div class="field grow"><label>مدة الامتحان (دقيقة)</label><input name="em" type="number" value="' + (s.exam_minutes || 60) + '"></div></div>' +
      '<button class="btn btn-primary" type="submit">حفظ المادة</button></form>' +
      (isNew ? '' : '<div class="section-title"><h2>فصول المادة (' + ar(chapters.length) + ')</h2></div>' +
        (chapters.length ? '<div class="rows">' + chapters.map(c => '<a class="lrow" href="#/owner/chapter/' + c.id + '"><span class="ic">' + ar(c.number) + '</span>' +
          '<div class="tx"><div class="a">' + esc(c.title) + '</div><div class="b">' + ((c.explain || []).length) + ' أقسام · ' + ((c.points || []).length) + ' نقاط</div></div><span class="chev">' + I.chev + '</span></a>').join('') + '</div>' : '') +
        '<a class="btn btn-outline" href="#/owner/chapter/new/' + id + '" style="margin-top:12px">' + I.plus + ' إضافة فصل</a>' +
        '<button class="btn btn-danger" id="delSubj" style="margin-top:12px">حذف المادة</button>'),
      isNew ? 'إضافة مادة' : 'تعديل مادة', '#/owner/subjects');

    function bind() { }
    setTimeout(() => {
      const f = document.getElementById('subjForm');
      if (f) f.addEventListener('submit', async e => {
        e.preventDefault();
        try {
          const sid = await DB.saveSubject({
            id: isNew ? undefined : id, slug: isNew ? 's-' + Date.now() : (s.slug || 's-' + Date.now()),
            name: f.name.value.trim(), doctor: f.doctor.value.trim(), icon: f.icon.value, color: f.color.value,
            sort: s.sort || 0, exam_questions: +f.eq.value || 40, exam_minutes: +f.em.value || 60
          });
          U.toast('اتحفظت'); location.hash = '#/owner/subject/' + sid;
        } catch (err) { U.toast(err.message); }
      });
      const d = document.getElementById('delSubj');
      if (d) d.addEventListener('click', async () => {
        d.disabled = true;
        try {
          const chs = await DB.chapters(id);
          let qn = 0;
          for (const c of chs) qn += (await DB.questions(c.id)).length;
          const msg = 'حذف المادة «' + (s.name || '') + '» نهائيًا؟\n\nهيتشال معاها:\n• ' + ar(chs.length) + ' فصل\n• ' + ar(qn) + ' سؤال\n• كل نتايج الطلبة وتقدمهم في المادة دي\n\nالخطوة دي مش بترجع.';
          if (!confirm(msg)) { d.disabled = false; return; }
          await DB.deleteSubject(id);
          U.toast('اتحذفت المادة');
          location.hash = '#/owner/subjects';
        } catch (err) { U.toast(err.message); d.disabled = false; }
      });
    }, 0);
    return html;
  };

  A.chapterEdit = async function (id, subjectId) {
    const isNew = id === 'new';
    let ch = { number: 1, title: '', pages_from: null, pages_to: null, explain: [], points: [] };
    if (!isNew) {
      const all = await DB.chapters(ch.subject_id || '');
      const subs = await DB.subjects();
      let found = null;
      for (const s of subs) { const cs = await DB.chapters(s.id); const f = cs.find(x => x.id === id); if (f) { found = f; subjectId = s.id; break; } }
      if (found) ch = found;
    }
    if (!A.st.sections || A.st.chapterId !== id) { A.st.sections = JSON.parse(JSON.stringify(ch.explain || [])); A.st.chapterId = id; }
    if (!A.st.points || A.st.chapterId2 !== id) { A.st.points = JSON.parse(JSON.stringify(ch.points || [])); A.st.chapterId2 = id; }
    return renderChapter(ch, id, subjectId, isNew);
  };

  function renderChapter(ch, id, subjectId, isNew) {
    const secs = A.st.sections.map((x, i) =>
      '<div class="card" style="margin-bottom:10px;background:#fbfcff"><div class="row between"><b class="small">قسم ' + ar(i + 1) + '</b>' +
      '<button class="btn btn-danger btn-sm" data-delsec="' + i + '">حذف</button></div>' +
      '<div class="field"><label>عنوان القسم</label><input data-s="' + i + '" data-k="heading" value="' + esc(x.heading || '') + '" placeholder="القسم الأول من الفصل"></div>' +
      '<div class="row" style="gap:8px"><div class="field grow"><label>الصفحات</label><input data-s="' + i + '" data-k="pages" value="' + esc(x.pages || '') + '" placeholder="٤١–٤٨"></div>' +
      '<div class="field grow"><label>دقائق القراءة</label><input data-s="' + i + '" data-k="minutes" type="number" value="' + (x.minutes || 3) + '"></div></div>' +
      '<div class="field"><label>نص الشرح (فقرة لكل سطر فارغ، و **كلمة** تخليها غامقة)</label><textarea data-s="' + i + '" data-k="paragraphs">' + esc((x.paragraphs || []).join('\n\n')) + '</textarea></div>' +
      '<div class="field"><label>الفكرة اللي لازم تفتكرها</label><textarea data-s="' + i + '" data-k="key_idea" style="min-height:60px">' + esc(x.key_idea || '') + '</textarea></div>' +
      '<div class="field"><label>المصطلحات (كل سطر: مصطلح = تعريف)</label><textarea data-s="' + i + '" data-k="terms" style="min-height:70px">' + esc((x.terms || []).map(t => t.term + ' = ' + t.def).join('\n')) + '</textarea></div>' +
      '</div>').join('');
    return A.wrap('<form id="chForm">' +
      '<div class="field"><label>عنوان الفصل</label><input name="title" value="' + esc(ch.title) + '" placeholder="الفصل الأول: مدخل إلى الإدارة المقارنة"></div>' +
      '<div class="row" style="gap:8px"><div class="field grow"><label>رقم الفصل</label><input name="number" type="number" value="' + (ch.number || 1) + '"></div>' +
      '<div class="field grow"><label>من صفحة</label><input name="pf" type="number" value="' + (ch.pages_from || '') + '"></div>' +
      '<div class="field grow"><label>إلى صفحة</label><input name="pt" type="number" value="' + (ch.pages_to || '') + '"></div></div>' +
      '<div class="section-title"><h2>أقسام الشرح</h2><button type="button" class="btn btn-ghost btn-sm" id="addSec">' + I.plus + ' قسم</button></div>' +
      secs + '<div class="section-title"><h2>أهم النقاط</h2><button type="button" class="btn btn-ghost btn-sm" id="addPoint">' + I.plus + ' نقطة</button></div>' +
      A.st.points.map((p, i) => '<div class="card" style="margin-bottom:10px;background:#fbfcff"><div class="row between"><b class="small">نقطة ' + ar(i + 1) + '</b><button type="button" class="btn btn-danger btn-sm" data-delpt="' + i + '">حذف</button></div>' +
        '<div class="field"><label>العنوان</label><input data-p="' + i + '" data-k="title" value="' + esc(p.title || '') + '"></div>' +
        '<div class="field"><label>النص</label><textarea data-p="' + i + '" data-k="body" style="min-height:60px">' + esc(p.body || '') + '</textarea></div></div>').join('') +
      '<button class="btn btn-primary" type="submit" style="margin-top:12px">حفظ الفصل</button></form>' +
      (isNew ? '' : '<a class="btn btn-outline" href="#/owner/questions/' + subjectId + '/' + id + '" style="margin-top:10px">إدارة أسئلة الفصل</a>' +
        '<button class="btn btn-danger" id="delChap" style="margin-top:10px">حذف الفصل</button>'),
      isNew ? 'إضافة فصل' : 'تعديل فصل', '#/owner/subject/' + subjectId);
  }

  A.bindChapterEdit = function (id, subjectId, isNew) {
    const collect = () => {
      U.root.querySelectorAll('[data-s]').forEach(el => {
        const i = +el.dataset.s, k = el.dataset.k, x = A.st.sections[i];
        if (!x) return;
        if (k === 'paragraphs') x.paragraphs = el.value.split(/\n\s*\n/).map(t => t.trim()).filter(Boolean);
        else if (k === 'terms') x.terms = el.value.split('\n').map(l => l.split('=')).filter(a => a[0] && a[0].trim()).map(a => ({ term: a[0].trim(), def: a.slice(1).join('=').trim() }));
        else if (k === 'minutes') x.minutes = +el.value || 3;
        else x[k] = el.value;
      });
      U.root.querySelectorAll('[data-p]').forEach(el => {
        const i = +el.dataset.p, k = el.dataset.k;
        if (A.st.points[i]) A.st.points[i][k] = el.value;
      });
    };
    const addSec = document.getElementById('addSec');
    if (addSec) addSec.addEventListener('click', () => { collect(); A.st.sections.push({ heading: '', pages: '', minutes: 3, paragraphs: [], key_idea: '', terms: [] }); A.route(); });
    const addPoint = document.getElementById('addPoint');
    if (addPoint) addPoint.addEventListener('click', () => { collect(); A.st.points.push({ title: '', body: '' }); A.route(); });
    U.root.querySelectorAll('[data-delsec]').forEach(b => b.addEventListener('click', () => { collect(); A.st.sections.splice(+b.dataset.delsec, 1); A.route(); }));
    U.root.querySelectorAll('[data-delpt]').forEach(b => b.addEventListener('click', () => { collect(); A.st.points.splice(+b.dataset.delpt, 1); A.route(); }));
    const dc = document.getElementById('delChap');
    if (dc) dc.addEventListener('click', async () => {
      dc.disabled = true;
      try {
        const qs = await DB.questions(id);
        const title = (A.st && A.st.sections && document.querySelector('input[name=title]')) ? document.querySelector('input[name=title]').value : '';
        const msg = 'حذف الفصل «' + title + '» نهائيًا؟\n\nهيتشال معاه: ' + ar(qs.length) + ' سؤال، وكل تقدم الطلبة ونتايجهم في الفصل ده، والأسئلة المعلّمة والمراجعة المرتبطة بأسئلته.\n\nمش بترجع.';
        if (!confirm(msg)) { dc.disabled = false; return; }
        await DB.deleteChapter(id);
        U.toast('اتحذف الفصل');
        location.hash = '#/owner/subject/' + subjectId;
      } catch (err) { U.toast(err.message); dc.disabled = false; }
    });
    const f = document.getElementById('chForm');
    if (f) f.addEventListener('submit', async e => {
      e.preventDefault(); collect();
      try {
        const cid = await DB.saveChapter({
          id: isNew ? undefined : id, subject_id: subjectId, number: +f.number.value || 1, title: f.title.value.trim(),
          pages_from: +f.pf.value || null, pages_to: +f.pt.value || null, explain: A.st.sections, points: A.st.points
        });
        U.toast('اتحفظ الفصل'); A.st.sections = null; A.st.points = null;
        location.hash = '#/owner/subject/' + subjectId;
      } catch (err) { U.toast(err.message); }
    });
  };
  window.EdaraAdmin = A;
})();

;
/* لوحة المالك: الأسئلة والاستيراد والتوجيه */
(function () {
  const U = window.EdaraUI, { S, I, ar, esc } = U;
  const { DB } = window.Edara;
  const A = window.EdaraAdmin;

  A.questions = async function (subjectId, chapterId) {
    const subs = await DB.subjects();
    if (!subjectId) {
      return A.wrap('<div class="section-title"><h2>اختار المادة</h2></div><div class="rows">' +
        subs.map(s => '<a class="lrow" href="#/owner/questions/' + s.id + '"><span class="ic">' + (U.ICONS[s.icon] || I.book) + '</span><div class="tx"><div class="a">' + esc(s.name) + '</div><div class="b">' + esc(s.doctor) + '</div></div><span class="chev">' + I.chev + '</span></a>').join('') + '</div>', 'بنك الأسئلة');
    }
    const chs = await DB.chapters(subjectId);
    if (!chapterId) {
      return A.wrap('<div class="section-title"><h2>اختار الفصل</h2></div><div class="rows">' +
        (chs.length ? chs.map(c => '<a class="lrow" href="#/owner/questions/' + subjectId + '/' + c.id + '"><span class="ic">' + ar(c.number) + '</span><div class="tx"><div class="a">' + esc(c.title) + '</div></div><span class="chev">' + I.chev + '</span></a>').join('')
          : '<div class="card"><div class="empty"><div class="em">' + I.layers + '</div>مفيش فصول في المادة دي</div></div>') + '</div>', 'بنك الأسئلة', '#/owner/questions');
    }
    const qs = await DB.questions(chapterId);
    const qsAct = qs.filter(q => q && q.active !== false).length;
    const ch = chs.find(c => c.id === chapterId) || {};
    const LV = window.EdaraLevels;
    const cnt = { easy: 0, medium: 0, hard: 0 };
    if (LV) qs.forEach(q => cnt[LV.of(q)]++);
    return A.wrap('<div class="section-title"><h2>' + esc(ch.title || '') + '</h2><span class="chip">' + ar(qsAct) + ' سؤال نشط' + (qsAct !== qs.length ? ' من ' + ar(qs.length) : '') + '</span></div>' +
      (qs.length && LV ? '<div class="row" style="gap:8px;margin-bottom:10px;flex-wrap:wrap">' +
        '<button class="chip" data-lvf="">الكل ' + ar(qs.length) + '</button>' +
        LV.ORDER.map(l => '<button class="chip ' + LV.COLOR[l] + '" data-lvf="' + l + '">' + LV.AR[l] + ' ' + ar(cnt[l]) + '</button>').join('') + '</div>' : '') +
      (qs.length ? '<div class="rows" style="margin-bottom:12px">' + qs.map(q =>
        '<div class="lrow" data-lvrow="' + (LV ? LV.of(q) : 'medium') + '"><span class="ic">' + ({ mcq: 'أ', tf: '✓', essay: '✎' }[q.type] || '؟') + '</span>' +
        '<div class="tx"><div class="a" style="font-size:13px">' + esc(q.prompt).slice(0, 70) + '</div>' +
        '<div class="b">' + ({ mcq: 'اختيار من متعدد', tf: 'صح أو خطأ', essay: 'مقالي' }[q.type]) + ' · ' + ar(q.points) + ' درجة' +
        (q.active === false ? ' · <span class="chip gray" style="font-size:10.5px;padding:1px 7px">موقوف</span>' : '') +
        (LV ? ' · <span class="chip ' + LV.COLOR[LV.of(q)] + '" style="font-size:10.5px;padding:1px 7px">' + LV.AR[LV.of(q)] + '</span>' : '') + '</div></div>' +
        '<button class="btn btn-outline btn-sm" data-editq="' + q.id + '">تعديل</button>' +
        '<button class="btn btn-danger btn-sm" data-delq="' + q.id + '">حذف</button></div>').join('') + '</div>' : '') +
      '<div class="card" id="qCard"><h3 style="margin-bottom:10px" id="qTitle">إضافة سؤال</h3><form id="qForm">' +
      '<input type="hidden" name="qid">' +
      '<div class="field"><label>نوع السؤال</label><select name="type"><option value="mcq">اختيار من متعدد</option><option value="tf">صح أو خطأ</option><option value="essay">مقالي</option></select></div>' +
      '<div class="field"><label>مستوى الصعوبة</label><select name="level"><option value="easy">سهل</option><option value="medium" selected>متوسط</option><option value="hard">صعب</option></select></div>' +
      '<div class="field"><label>نص السؤال</label><textarea name="prompt" style="min-height:70px"></textarea></div>' +
      '<div class="field"><label>الاختيارات (كل اختيار في سطر) — للاختيار من متعدد بس</label><textarea name="options" style="min-height:70px"></textarea></div>' +
      '<div class="field"><label>الإجابة الصحيحة</label><input name="answer" placeholder="رقم الاختيار الصح (1) أو صح/خطأ أو إجابة نموذجية"></div>' +
      '<div class="field"><label>الدرجة</label><input name="points" type="number" value="1"></div>' +
      '<div class="field"><label>تلميح (اختياري)</label><input name="hint"></div>' +
      '<button class="btn btn-primary" type="submit" id="qSubmit">إضافة السؤال</button>' +
      '<button class="btn btn-ghost" type="button" id="qCancel" style="display:none">إلغاء التعديل</button></form></div>' +
      '<div class="small muted" style="margin-top:10px">لرفع أسئلة كثيرة مرة واحدة، استخدم «استيراد محتوى» من لوحة المالك.</div>',
      'بنك الأسئلة', '#/owner/questions/' + subjectId);
  };

  A.bindQuestions = function (subjectId, chapterId) {
    U.root.querySelectorAll('[data-lvf]').forEach(b => b.addEventListener('click', () => {
      const want = b.dataset.lvf;
      U.root.querySelectorAll('[data-lvf]').forEach(x => x.classList.toggle('on', x === b));
      U.root.querySelectorAll('[data-lvrow]').forEach(r => { r.style.display = (!want || r.dataset.lvrow === want) ? '' : 'none'; });
    }));
    U.root.querySelectorAll('[data-delq]').forEach(b => b.addEventListener('click', async () => {
      if (!confirm('حذف السؤال؟')) return;
      try { await DB.deleteQuestion(b.dataset.delq); U.route(); } catch (e) { U.toast(e.message); }
    }));
    const f = document.getElementById('qForm');
    // تعديل سؤال موجود: بنحمّل بياناته في نفس الفورم
    const resetForm = () => {
      if (!f) return;
      f.qid.value = ''; f.prompt.value = ''; f.options.value = ''; f.answer.value = ''; f.points.value = '1'; f.hint.value = '';
      if (f.level) f.level.value = 'medium';
      const t = document.getElementById('qTitle'), b = document.getElementById('qSubmit'), c = document.getElementById('qCancel');
      if (t) t.textContent = 'إضافة سؤال';
      if (b) b.textContent = 'إضافة السؤال';
      if (c) c.style.display = 'none';
    };
    U.root.querySelectorAll('[data-editq]').forEach(b => b.addEventListener('click', async () => {
      try {
        const q = await DB.questionById(b.dataset.editq);
        if (!q || !f) return U.toast('مش لاقي السؤال');
        f.qid.value = q.id;
        f.type.value = q.type || 'mcq';
        f.prompt.value = q.prompt || '';
        f.options.value = (q.options || []).join('\n');
        f.answer.value = q.type === 'mcq' ? String((Number(q.answer) || 0) + 1) : q.type === 'tf' ? (q.answer ? 'صح' : 'خطأ') : (q.answer || '');
        f.points.value = q.points || 1;
        f.hint.value = q.hint || '';
        if (f.level) f.level.value = (window.EdaraLevels ? window.EdaraLevels.of(q) : (q.level || 'medium'));
        const t = document.getElementById('qTitle'), sb = document.getElementById('qSubmit'), c = document.getElementById('qCancel');
        if (t) t.textContent = 'تعديل سؤال';
        if (sb) sb.textContent = 'حفظ التعديل';
        if (c) { c.style.display = 'block'; c.onclick = resetForm; }
        const card = document.getElementById('qCard');
        if (card) card.scrollIntoView({ block: 'start' });
      } catch (e) { U.toast(e.message); }
    }));
    if (f) f.addEventListener('submit', async e => {
      e.preventDefault();
      const type = f.type.value, prompt = f.prompt.value.trim();
      if (!prompt) return U.toast('اكتب نص السؤال');
      let answer = f.answer.value.trim();
      if (type === 'mcq') answer = Math.max(0, (+answer || 1) - 1);
      else if (type === 'tf') answer = /^(صح|true|1)$/i.test(answer);
      const editing = f.qid && f.qid.value;
      try {
        await DB.saveQuestion({
          id: editing || undefined,
          chapter_id: chapterId, type, prompt,
          options: type === 'mcq' ? f.options.value.split('\n').map(x => x.trim()).filter(Boolean) : [],
          answer, points: +f.points.value || 1, hint: f.hint.value.trim(), level: (f.level ? f.level.value : 'medium'), sort: editing ? undefined : 999
        });
        U.toast(editing ? 'اتحفظ التعديل' : 'اتضاف'); U.route();
      } catch (err) { U.toast(err.message); }
    });
  };

  A.importPage = async function () {
    return A.wrap('<div class="card"><h3>استيراد محتوى من ملف JSON</h3>' +
      '<div class="small muted" style="margin:8px 0 12px">الصيغة: ملف فيه مواد، كل مادة فيها فصول، كل فصل فيه شرحه ونقاطه وأسئلته. ' +
      'افتح <a href="content/FORMAT.md" target="_blank" style="color:#4f46e5;font-weight:700">شرح الصيغة</a> أو <a href="content/sample-content.json" target="_blank" style="color:#4f46e5;font-weight:700">الملف النموذجي</a>.</div>' +
      '<div class="field"><label>اختار ملف .json</label><input type="file" id="impFile" accept=".json,application/json"></div>' +
      '<div class="field"><label>أو الصق المحتوى هنا</label><textarea id="impText" style="min-height:120px" placeholder="{ ... }"></textarea></div>' +
      '<button class="btn btn-primary" id="impBtn">ابدأ الاستيراد</button>' +
      '<div id="impLog" class="small" style="margin-top:12px"></div></div>' +
      '<div class="callout amber" style="margin-top:12px"><div class="h">قبل ما تستورد</div>الاستيراد بيضيف المواد والفصول والأسئلة الجديدة، وبيستبدل أسئلة الفصل لو الفصل موجود بنفس الرقم. متكررش نفس الملف مرتين لنفس الفصل.</div>',
      'استيراد محتوى');
  };
  A.bindImport = function () {
    const btn = document.getElementById('impBtn');
    const file = document.getElementById('impFile');
    if (file) file.addEventListener('change', () => {
      const f = file.files[0]; if (!f) return;
      const r = new FileReader();
      r.onload = () => { document.getElementById('impText').value = r.result; };
      r.readAsText(f);
    });
    if (btn) btn.addEventListener('click', async () => {
      const raw = document.getElementById('impText').value.trim();
      const log = document.getElementById('impLog');
      if (!raw) return U.toast('الصق المحتوى أو اختار ملف');
      let pack;
      try { pack = JSON.parse(raw); } catch (e) { return U.toast('الملف مش JSON صحيح'); }
      if (!pack.subjects || !pack.subjects.length) return U.toast('مفيش مواد في الملف');
      btn.disabled = true; btn.textContent = 'جاري الاستيراد...';
      try {
        const res = await DB.importContent(pack);
        log.innerHTML = '<div class="callout green"><div class="h">تم</div>' + ar(res.subjects) + ' مادة · ' + ar(res.chapters) + ' فصل · ' + ar(res.questions) + ' سؤال</div>';
        btn.textContent = 'تم الاستيراد';
      } catch (e) { U.toast(e.message); btn.disabled = false; btn.textContent = 'ابدأ الاستيراد'; }
    });
  };

  A.findSubjectOfChapter = async function (chapterId) {
    const subs = await DB.subjects();
    const lists = await Promise.all(subs.map(s => DB.chapters(s.id).catch(() => [])));
    const i = lists.findIndex(cs => cs.some(c => c.id === chapterId));
    return i >= 0 ? subs[i].id : '';
  };

  /* ---------------- المستخدمون: الموافقة والحذف ---------------- */
  A.users = async function (filter) {
    const rows = await DB.listStudents().catch(() => []);
    const f = (filter === 'all') ? 'all' : '';
    const row = (r) => {
      return '<div class="card" style="margin-bottom:10px">' +
        '<div class="row between" style="align-items:flex-start;gap:10px"><div style="min-width:0;flex:1">' +
        '<div style="font-weight:800;font-size:13.5px">' + esc(r.name || 'بدون اسم') + '</div>' +
        '<div class="small muted" style="margin-top:4px;display:flex;align-items:center;gap:8px;flex-wrap:wrap">' +
        '<span style="word-break:break-all;direction:ltr">@' + esc(r.username || '') + '</span>' +
        '<button class="btn btn-danger btn-sm" data-del="' + esc(r.id || '') + '" data-name="' + esc(r.name || '') + '" data-user="' + esc(r.username || '') + '">' + I.trash + ' حذف</button></div>' +
        '<div class="small muted" style="margin-top:4px">' + ar(r.attempts || 0) + ' اختبار · سجل ' + U.fmtDate(r.created_at) + (r.last_seen ? ' · آخر دخول ' + U.fmtDate(r.last_seen) : '') + '</div>' +
        '</div></div></div>';
    };
    const tiles = '<div class="tiles">' +
      '<a class="tile tile-link' + (f === 'all' ? ' on' : '') + '" href="#/owner/users/all"><div class="n">' + ar(rows.length) + '</div><div class="l">طالب مسجل</div></a></div>';
    const list = rows;
    const body = '<div class="section-title"><h2>الأشخاص المسجلين (' + ar(list.length) + ')</h2></div>' +
      (list.length ? list.map(row).join('') : '<div class="card"><div class="empty"><div class="em">' + I.users + '</div>لسه مفيش حد سجل</div></div>') +
      '<div class="callout amber" style="margin-top:14px"><div class="h">قبل الحذف</div>حذف طالب بيشيل معاه كل نتايجه وتقدمه وملاحظاته وأسئلته المعلّمة. مش بيترجع.</div>' +
      '<a class="btn btn-outline" href="#/owner/dashboard" style="margin-top:14px">رجوع للوحة</a>';
    return A.wrap(tiles + '<div class="small muted" style="margin:10px 2px 0;text-align:center">اسم المستخدم واسم الطالب قدام بعض، ومعاهم زرار الحذف</div>' + body, 'الأشخاص المسجلين');
  };
  A.bindUsers = function () {
    document.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', async () => {
      const id = b.dataset.del, name = b.dataset.name || '', uname = b.dataset.user || '';
      if (!id) return;
      const msg = 'حذف ' + (name || '') + ' (@' + uname + ') نهائيًا؟\n\nهيتشال معاه: كل نتايج الاختبارات، التقدم في الفصول، الملاحظات، الأسئلة المعلّمة، ومراجعة الأخطاء. الخطوة دي مش بترجع.';
      if (!confirm(msg)) return;
      b.disabled = true;
      try { await DB.deleteStudent(id); U.toast('اتحذف'); U.route(); }
      catch (e) { U.toast(e.message); b.disabled = false; }
    }));
  };
  A.route = async function (parts) {
    const render = U.render;
    const a = parts[0] || '', b = parts[1] || '', c = parts[2] || '';
    const isOwner = S.profile && S.profile.role === 'owner';
    try {
      if (!a) { if (isOwner) { location.hash = '#/owner/dashboard'; return; } render(A.login(), true); A.bindLogin(); return; }
      if (!isOwner) {
        /* يمكن الجلسة لسه ما اتحمّلتش (فتح مباشر على #/owner) — بنقراها مرة قبل ما نعرض شاشة الدخول */
        try {
          const s2 = await DB.session();
          if (s2 && s2.profile && s2.profile.role === 'owner') { S.user = s2.user; S.profile = s2.profile; }
        } catch (e) { }
        if (!(S.profile && S.profile.role === 'owner')) { render(A.login(), true); A.bindLogin(); return; }
      }
      if (a === 'dashboard') { render(await A.dashboard()); return; }
      if (a === 'students') { render(await A.students()); return; }
      if (a === 'users') { render(await A.users(b)); A.bindUsers(); return; }
      if (a === 'results') { render(await A.results()); return; }
      if (a === 'subjects') { render(await A.subjects()); return; }
      if (a === 'subject') { render(await A.subjectEdit(b)); return; }
      if (a === 'chapter') {
        if (b === 'new') { render(await A.chapterEdit('new', c)); A.bindChapterEdit('new', c, true); }
        else { const sid = await A.findSubjectOfChapter(b); render(await A.chapterEdit(b, sid)); A.bindChapterEdit(b, sid, false); }
        return;
      }
      if (a === 'questions') { render(await A.questions(b, c)); A.bindQuestions(b, c); return; }
      if (a === 'import') { render(await A.importPage()); A.bindImport(); return; }
      if (a === 'lectures') { render(await A.lectures()); A.bindLectures(); return; }
      if (a === 'lecture') { render(await A.lectureEdit(b)); A.bindLectureEdit(b); return; }
      location.hash = '#/owner/dashboard';
    } catch (e) { render('<div class="page nonav"><div class="empty"> ' + esc(e.message) + '</div></div>'); }
  };
  window.EdaraAdmin = A;
})();

;
/* لوحة المالك: المحاضرات (شرح الدكتور) — نموذج عرض، مش بيحفظ في قاعدة البيانات */
(function () {
  const U = window.EdaraUI, { S, I, ar, esc } = U;
  const { DB } = window.Edara;
  const A = window.EdaraAdmin;
  const MIC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0"/><path d="M12 18v3"/></svg>';
  const KEY = 'edara_mock_lectures_v1';
  const on = () => !!(window.EdaraDoctorFlag && window.EdaraDoctorFlag());
  /* نص قصير للزر التجريبي بس — مش بيتحفظ ولا بيظهر لحد */
  const SAMPLE = ['ده نص نموذجي بيوضح شكل النص بعد التفريغ. في الحقيقي هيتحط هنا كلام المحاضرة نفسه.',
    'كل سطر قصير بينتهي بنقطتين بيتحول لعنوان قسم:',
    'والفقرات بتتقسم بالسطر الفاضي، فالنص الطويل بيتقري مريح.',
    'تقدر تعدّل أو تمسح أي حاجة هنا قبل ما تحفظ.'].join('\n\n');
  const mockText = () => window.EDARA_MOCK_TRANSCRIPT || SAMPLE;
  const words = t => String(t || '').trim().split(/\s+/).filter(Boolean).length;
  function load() { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { return []; } }
  function save(l) { try { localStorage.setItem(KEY, JSON.stringify(l)); } catch (e) { } }
  function fmt(ts) { try { return U.fmtDate(new Date(ts).toISOString()); } catch (e) { return ''; } }

  async function names() {
    const subs = await DB.subjects().catch(() => []);
    const byId = {};
    for (const s of subs) {
      byId[s.id] = { name: s.name, chapters: {} };
      try { const chs = await DB.chapters(s.id); (chs || []).forEach(c => { byId[s.id].chapters[c.id] = ar(c.number) + '. ' + c.title; }); } catch (e) { }
    }
    return byId;
  }

  A.lectures = async function () {
    if (!on()) { location.hash = '#/owner/dashboard'; return ''; }
    const list = await DB.lectures().catch(() => []);
    const nm = await names();
    const rows = list.map(l => {
      const s = nm[l.subject_id] || {};
      const chap = (s.chapters || {})[l.chapter_id] || '';
      return '<div class="card lectrow" style="margin-bottom:10px">' +
        '<div class="row between" style="align-items:flex-start;gap:10px"><div style="min-width:0;flex:1">' +
        '<div style="font-weight:800;font-size:14px">' + esc(l.title || 'محاضرة') + '</div>' +
        '<div class="small muted" style="margin-top:4px;line-height:1.7">' + esc(s.name || '') + (chap ? ' · ' + esc(chap) : ' · من غير فصل') + '</div>' +
        '<div class="row small muted" style="gap:6px;margin-top:8px;flex-wrap:wrap"><span class="chip gray">' + ar(words(l.body)) + ' كلمة</span>' +
        '<span class="chip gray">' + fmt(l.updated_at || l.created_at) + '</span><span class="chip green">ظاهرة للطلبة</span>' +
        (l.source === 'fallback' ? '<span class="chip amber">من المحرك البديل — مسودة</span>' : '') + '</div>' +
        '</div><div class="acts"><a class="btn btn-outline btn-sm" href="#/owner/lecture/' + l.id + '">' + I.edit + ' تعديل</a>' +
        '<button class="btn btn-danger btn-sm" data-del-lect="' + l.id + '" data-chap="' + l.chapter_id + '">' + I.trash + '</button></div></div></div>';
    }).join('');
    return A.wrap(
      '<div class="owncol">' +
      '<div class="card" style="background:#eef0ff;border:1px solid #dcdffb"><div class="small" style="line-height:1.9">' +
      'المحاضرة بتتربط <b>بمادة وبفصل</b>، والنص بيظهر للطلبة في تاب «شرح الدكتور» جوه الفصل ده.</div></div>' +
      '<a class="btn btn-primary" href="#/owner/lecture/new" style="margin:14px 0;width:100%;justify-content:center">' + I.plus + ' إضافة محاضرة</a>' +
      (list.length ? rows : '<div class="card"><div class="empty" style="padding:26px 8px"><div class="em">' + I.layers + '</div>لسه مفيش محاضرات</div></div>') +
      '<div class="small muted" style="margin-top:12px;line-height:1.9">المحاضرات بتتحفظ في قاعدة البيانات، وأي طالب يفتح الفصل هيلاقيها.</div></div>',
      'المحاضرات (شرح الدكتور)');
  };
  A.bindLectures = function () {
    document.querySelectorAll('[data-del-lect]').forEach(b => b.addEventListener('click', async () => {
      if (!confirm('حذف المحاضرة؟ النص هيتشال من الفصل.')) return;
      b.disabled = true;
      try { await DB.deleteLecture(b.dataset.delLect, b.dataset.chap); U.toast('اتحذفت'); U.route(); }
      catch (e) { U.toast(e.message); b.disabled = false; }
    }));
  };

  /* خانة مفتاح التفريغ: متخزن في المتصفح بس، ومعروض مقنّع */
  function keyBoxHtml() {
    const T = window.EdaraTranscribe;
    const k = T ? T.getKey() : '';
    if (k) {
      return '<div class="row between" style="align-items:center;gap:10px;flex-wrap:wrap">' +
        '<div><div class="small muted">مفتاح التفريغ</div>' +
        '<div class="row" style="gap:8px;align-items:center;margin-top:4px;flex-wrap:wrap"><span class="chip green" id="trKeyMask">' + esc(T.maskKey(k)) + '</span>' +
        '<span class="small muted">متخزن في المتصفح ده بس</span></div></div>' +
        '<div class="row" style="gap:6px"><button type="button" class="btn btn-outline btn-sm" id="trKeyChange">تغيير</button>' +
        '<button type="button" class="btn btn-danger btn-sm" id="trKeyClear">مسح</button></div></div>';
    }
    return '<div><div class="small muted">مفتاح التفريغ</div>' +
      '<div class="row" style="gap:8px;margin-top:6px;flex-wrap:wrap;align-items:center">' +
      '<input type="password" id="trKey" placeholder="الصق مفتاح Google AI Studio" style="flex:1;min-width:170px">' +
      '<button type="button" class="btn btn-primary btn-sm" id="trKeySave" style="width:auto;padding:10px 16px">حفظ المفتاح</button></div>' +
      '<div class="small muted" style="margin-top:6px;line-height:1.8">المفتاح بيتخزن في المتصفح ده بس، ومبيتبعتش لأي مكان غير جوجل. ' +
      '<a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">هات مفتاح مجاني من AI Studio</a></div></div>';
  }

  A.lectureEdit = async function (id) {
    if (!on()) { location.hash = '#/owner/dashboard'; return ''; }
    const subs = await DB.subjects();
    let editing = null;
    if (id && id !== 'new') {
      try { editing = (await DB.lectures()).find(x => x.id === id) || null; } catch (e) { editing = null; }
    }
    const subOpts = '<option value="">اختار المادة</option>' + subs.map(s =>
      '<option value="' + s.id + '"' + (editing && editing.subject_id === s.id ? ' selected' : '') + '>' + esc(s.name) + '</option>').join('');
    const voice = editing
      ? '<div class="vbox" style="text-align:right"><div class="row between"><div class="small muted">التسجيل المرتبط بالمحاضرة</div><span class="chip gray">محفوظة</span></div>' +
        '<div class="vfile">' + I.file + ' تسجيل المحاضرة — ' + esc(editing.title || '') + '</div>' +
        '<div class="small muted" style="margin-top:8px">تقدر تختار ملف تاني وتفرّغه من الأول لو حبيت.</div>' +
        '<div class="row" style="gap:8px;justify-content:flex-start;margin-top:10px;flex-wrap:wrap">' +
        '<label class="btn btn-outline btn-sm" style="width:auto;padding:9px 16px;cursor:pointer">' + I.file + ' اختار ملف تاني' +
        '<input type="file" id="voiceFile" accept="audio/*" style="display:none"></label></div>' +
        '<div id="voiceName"></div></div>'
      : '<div class="vbox"><div class="ic">' + MIC + '</div>' +
        '<div style="font-weight:800;font-size:14px">حط تسجيل المحاضرة</div>' +
        '<div class="small muted" style="margin-top:4px">ملف صوتي من الجهاز، أو سجّل من التطبيق (لسه مش شغال).</div>' +
        '<div class="row" style="gap:8px;justify-content:center;margin-top:12px;flex-wrap:wrap">' +
        '<label class="btn btn-primary btn-sm" style="width:auto;padding:10px 18px;cursor:pointer">' + I.file + ' اختار ملف صوتي' +
        '<input type="file" id="voiceFile" accept="audio/*" style="display:none"></label>' +
        '<button type="button" class="btn btn-outline btn-sm" id="recBtn" disabled style="opacity:.55">' + MIC + ' سجّل من التطبيق</button></div>' +
        '<div class="small muted" style="margin-top:10px">التسجيل من التطبيق جاي في المرحلة التانية.</div>' +
        '<div id="voiceName"></div></div>';
    return A.wrap(
      '<form id="lectForm" class="owncol">' +
      '<div class="step-h"><span class="step-n">١</span> التسجيل</div>' + voice +
      '<div class="step-h"><span class="step-n">٢</span> المادة والفصل</div>' +
      '<div class="card"><div class="field"><label>المادة</label><select name="subject" id="lectSub">' + subOpts + '</select></div>' +
      '<div class="field" style="margin-top:12px"><label>الفصل اللي النص هيظهر جواه</label><select name="chapter" id="lectChap"><option value="">اختار المادة الأول</option></select></div></div>' +
      '<div class="step-h"><span class="step-n">٣</span> النص</div>' +
      '<div class="card">' +
      '<div class="keybox" id="trKeyBox">' + keyBoxHtml() + '</div>' +
      '<div class="row" style="align-items:center;gap:10px;flex-wrap:wrap;justify-content:flex-start;margin-top:12px">' +
      '<button type="button" class="btn btn-primary btn-sm" id="trBtn" style="width:auto;padding:10px 18px">' + MIC + ' فرّغ التسجيل</button>' +
      '<span class="small muted" id="trTimer"></span><span class="small muted" id="trMeta"></span></div>' +
      '<div style="margin-top:10px"><span class="chip amber" id="trState">حط ملف صوتي ومفتاح التفريغ</span></div>' +
      '<div class="small muted" style="margin-top:8px;line-height:1.9">الزر بيضغط التسجيل على جهازك (١٦ كيلو مونو) وبيبعته لمحرك التفريغ، والنص بيرجع في الخانة تحت تعدّله قبل ما تنشر. ولو حبيت تلزق النص بنفسك زي الأول، ده لسه شغال.</div>' +
      '<div id="trDraft" class="callout amber" style="display:none;margin-top:12px;text-align:right;line-height:1.9">' +
      '<div class="h">مسودة تقريبية — مش نص جاهز للنشر</div>' +
      '<div class="small">النص ده طالع من محرك بديل، لأن محرك التفريغ الأساسي كان مش متاح بعد كل محاولاته. راجعه كلمة كلمة قبل النشر: كلمات مقطوعة أو مقلوبة، جمل ناقصة في آخر الفقرات، أسماء ومصطلحات المادة، وكلام الفصل اللي مش من المحاضرة.</div></div>' +
      '<div class="field" style="margin-top:12px"><label>نص المحاضرة</label><textarea id="trText" style="min-height:240px;line-height:2" placeholder="الصق نص المحاضرة هنا، أو اكتبه بنفسك. سطر قصير بينتهي بنقطتين (:) بيتحول لعنوان قسم، والسطر الفاضي بيفصل بين الفقرات">' + esc(editing ? editing.body : '') + '</textarea></div>' +
      '<div class="field" style="margin-top:10px"><label>عنوان المحاضرة</label><input name="title" id="lectTitle" placeholder="محاضرة ١ — يعني إيه إدارة تعليمية" value="' + esc(editing ? editing.title : '') + '"></div></div>' +
      '<div class="row" style="gap:10px;margin-top:14px"><button class="btn btn-primary" type="submit" style="flex:1">' + (editing ? 'حفظ التعديلات' : 'أضف للفصل') + '</button>' +
      '<a class="btn btn-outline" href="#/owner/lectures" style="flex:0 0 auto;width:auto;padding:14px 22px">لا، رجوع</a></div>' +
      (editing ? '<button type="button" class="btn btn-danger" id="delLect" style="margin-top:10px;width:100%;justify-content:center">' + I.trash + ' حذف المحاضرة</button>' : '') +
      '</form>',
      editing ? 'تعديل محاضرة' : 'إضافة محاضرة', '#/owner/lectures');
  };

  A.bindLectureEdit = function (id) {
    const f = document.getElementById('lectForm');
    if (!f) return;
    let editing = null;
    let draftFlag = false;
    const sub = document.getElementById('lectSub');
    const chap = document.getElementById('lectChap');
    const fillChapters = async (sid, sel) => {
      if (!sid) { chap.innerHTML = '<option value="">اختار المادة الأول</option>'; return; }
      chap.innerHTML = '<option value="">جاري التحميل…</option>';
      const chs = await DB.chapters(sid).catch(() => []);
      chap.innerHTML = '<option value="">اختار الفصل</option>' + chs.map(c =>
        '<option value="' + c.id + '"' + (sel === c.id ? ' selected' : '') + '>' + ar(c.number) + '. ' + esc(c.title) + '</option>').join('');
    };
    sub.addEventListener('change', () => fillChapters(sub.value, ''));
    if (id && id !== 'new') {
      DB.lectures().then(list => {
        editing = list.find(x => x.id === id) || null;
        if (editing && editing.subject_id) { sub.value = editing.subject_id; fillChapters(editing.subject_id, editing.chapter_id); }
      }).catch(() => { });
    }
    if (sub.value) fillChapters(sub.value, '');
    const vf = document.getElementById('voiceFile');
    if (vf) vf.addEventListener('change', () => {
      const n = vf.files && vf.files[0] ? vf.files[0].name : '';
      const box = document.getElementById('voiceName');
      if (box) box.innerHTML = n ? '<div class="vfile">' + I.check + ' ' + esc(n) + '</div>' : '';
    });
    const rebindKey = () => {
      const box = document.getElementById('trKeyBox');
      if (!box || !window.EdaraTranscribe) return;
      const T = window.EdaraTranscribe;
      const save = document.getElementById('trKeySave');
      if (save) save.addEventListener('click', () => {
        const inp = document.getElementById('trKey');
        const v = ((inp && inp.value) || '').trim();
        if (!v) return U.toast('الصق المفتاح الأول');
        T.setKey(v);
        box.innerHTML = keyBoxHtml(); rebindKey();
        U.toast('اتحفظ المفتاح في المتصفح ده');
      });
      const chg = document.getElementById('trKeyChange');
      if (chg) chg.addEventListener('click', () => {
        T.setKey(''); box.innerHTML = keyBoxHtml(); rebindKey();
        const inp = document.getElementById('trKey'); if (inp) inp.focus();
      });
      const clr = document.getElementById('trKeyClear');
      if (clr) clr.addEventListener('click', () => {
        T.setKey(''); box.innerHTML = keyBoxHtml(); rebindKey();
        U.toast('اتمسح المفتاح من المتصفح');
      });
    };
    rebindKey();
    const tr = document.getElementById('trBtn');
    const st = document.getElementById('trState');
    if (tr) tr.addEventListener('click', async () => {
      const T = window.EdaraTranscribe;
      const tm = document.getElementById('trTimer');
      const mt = document.getElementById('trMeta');
      const ta = document.getElementById('trText');
      const setState = (cls, txt) => { st.className = 'chip ' + cls; st.textContent = txt; };
      if (!T) { setState('red', 'محرك التفريغ مش محمّل'); return; }
      const vf2 = document.getElementById('voiceFile');
      const file = vf2 && vf2.files && vf2.files[0];
      if (!file) { setState('red', 'اختار ملف صوتي في الخطوة ١ الأول'); return; }
      if (!T.getKey()) {
        setState('red', 'محتاج مفتاح التفريغ — الصقه فوق');
        const i = document.getElementById('trKey'); if (i) i.focus();
        return;
      }
      if (ta && ta.value.trim() && !confirm('فيه نص في الخانة. أستبدله بالنص اللي هيرجع من التفريغ؟')) return;
      let usedFallback = false;
      tr.disabled = true;
      const buildTag = 'نسخة ' + (((window.Edara || {}).CFG || {}).build || '');
      if (mt) mt.textContent = buildTag;
      const t0 = Date.now();
      const tick = () => { if (tm) tm.textContent = '⏱ ' + Math.floor((Date.now() - t0) / 1000) + ' ث'; };
      tick();
      const timer = setInterval(tick, 1000);
      try {
        setState('amber', 'بيفرّغ…');
        const chs = sub.value ? await DB.chapters(sub.value).catch(() => []) : [];
        const sName = sub.selectedOptions && sub.selectedOptions[0] ? sub.selectedOptions[0].textContent : '';
        const sNames = [].map.call(sub.options, o => (o.value ? o.textContent : ''));
        const out = await T.transcribe(file, {
          vocab: T.vocabulary(sName, chs, sNames),
          subjectName: sName,
          onStage: txt => setState('amber', txt),
          onUpload: p => setState('amber', 'بيرفع ' + p + '٪'),
          onRetry: (n, wait) => setState('amber', 'جوجل مش مستجيب — إعادة محاولة ' + n + ' بعد ' + Math.round(wait / 1000) + ' ث'),
          onCompressed: z => {
            if (mt) mt.textContent = (Math.round(z.bytes / 104857.6) / 10) + ' ميجا لـ ' + Math.round(z.seconds) + ' ث · ' + buildTag;
          }
        });
        if (ta) ta.value = out.text;
        const w = out.text.split(/\s+/).filter(Boolean).length;
        const nsec = out.text.split(/\n/).filter(x => /:\s*$/.test(x.trim())).length;
        usedFallback = !!out.fallback;
        draftFlag = usedFallback;
        const dn = document.getElementById('trDraft');
        if (dn) dn.style.display = usedFallback ? 'block' : 'none';
        const tail = (out.sectioned
          ? w + ' كلمة في ' + nsec + ' أقسام'
          : w + ' كلمة (التقسيم لأقسام مظبطش، النص كله في خانة واحدة)');
        if (usedFallback) setState('amber', 'مسودة تقريبية من محرك بديل (' + (out.fallbackModel || 'بديل') + ') — ' + tail + '، راجعها كلمة كلمة');
        else setState('green', 'خلص التفريغ — ' + tail + '، راجع النص وعدّله قبل النشر');
      } catch (e) {
        setState('red', (e && e.message) || 'مش عارف أفرّغ');
        if (e && e.kind === 'key') { const i = document.getElementById('trKey'); if (i) i.focus(); }
      } finally {
        clearInterval(timer);
        if (tm) tm.textContent = '';
        tr.disabled = false;
      }
    });
    f.addEventListener('submit', async e => {
      e.preventDefault();
      const text = document.getElementById('trText').value.trim();
      const title = document.getElementById('lectTitle').value.trim() || 'محاضرة';
      const sid = sub.value, cid = chap.value;
      if (!sid) return U.toast('اختار المادة');
      if (!cid) return U.toast('اختار الفصل');
      if (!text) return U.toast('مفيش نص — الصق النص أو دوس «فرّغ التسجيل»');
      const btn = f.querySelector('button[type=submit]');
      if (draftFlag) {
        const okDraft = confirm('النص ده طالع من محرك التفريغ البديل، يعني مسودة تقريبية مش نص جاهز.\n\nراجع قبل النشر:\n• كلمات مقطوعة أو مقلوبة\n• جمل ناقصة في آخر الفقرات\n• أسماء ومصطلحات المادة\n• كلام الفصل اللي مش من المحاضرة\n\nأنشر النص زي ما هو؟');
        if (!okDraft) return;
      }
      const src = draftFlag ? 'fallback' : ((editing && editing.source) ? editing.source : 'primary');
      btn.disabled = true; btn.textContent = 'بيتحفظ…';
      try {
        await DB.saveLecture({ id: editing ? editing.id : null, chapter_id: cid, subject_id: sid, title, text, source: src });
        U.toast(editing ? 'اتحفظت التعديلات' : 'اتضافت — هتظهر في تاب شرح الدكتور');
        location.hash = '#/owner/lectures';
      } catch (err) {
        U.toast(err.message || 'مش عارف أحفظ');
        btn.disabled = false; btn.textContent = editing ? 'حفظ التعديلات' : 'أضف للفصل';
      }
    });
    const del = document.getElementById('delLect');
    if (del) del.addEventListener('click', async () => {
      if (!confirm('حذف المحاضرة نهائيًا؟')) return;
      del.disabled = true;
      try { await DB.deleteLecture(id, editing ? editing.chapter_id : ''); U.toast('اتحذفت'); location.hash = '#/owner/lectures'; }
      catch (err) { U.toast(err.message); del.disabled = false; }
    });
  };
})();
