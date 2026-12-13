/* لوحة المالك */
(function () {
  const U = window.EdaraUI, { S, I, ar, pct, esc } = U;
  const { DB } = window.Edara;
  const A = {};
  function wrap(inner, title, back, head) {
    return '<div class="page nonav" style="padding-bottom:30px">' +
      '<div style="background:linear-gradient(150deg,#1b2a63,#2c3c85);color:#fff;padding:16px 18px 22px;border-radius:0 0 26px 26px">' +
      '<div class="row between"><a class="chip glass" href="' + (back || '#/owner/dashboard') + '">' + I.lock + ' مدخل المالك</a>' +
      '<div class="row" style="gap:8px;align-items:center">' + (head || '') +
      '<span class="small" style="color:rgba(255,255,255,.7)">' + esc(window.Edara.CFG.appName) + ' ' + window.Edara.CFG.year + '</span></div></div>' +
      '<h1 style="font-size:22px;margin-top:14px">' + title + '</h1></div>' +
      '<div class="pad" style="margin-top:16px">' + inner + '</div></div>';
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
        '<div class="field"><label>كلمة المرور</label><input name="password" type="password" placeholder="••••••••••" value="' + esc((U.savedLogin ? U.savedLogin().pass : '')) + '"></div>' +
        '<button class="btn btn-primary" type="submit">دخول كمالك</button></form>' :
        '<div class="callout amber"><div class="h">وضع تجربة</div>قاعدة البيانات لسه مش مربوطة، فلوحة المالك هنا بتفتح للمعاينة بس والتعديلات مش بتتحفظ.</div>' +
        '<button class="btn btn-primary" id="demoOwner" style="margin-top:12px">دخول لوحة المالك (معاينة)</button>') +
      '<div class="center small muted" style="margin-top:16px"><a href="#/login">رجوع لتسجيل دخول الطلبة</a></div>' +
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
    const [subs, students, attempts, users] = await Promise.all([
      DB.subjects(),
      DB.students().catch(() => []),
      DB.allAttempts().catch(() => []),
      DB.listUsers().catch(() => [])
    ]);
    const people = (users && users.length) ? users : students;
    const qn = (await Promise.all(subs.map(s => DB.subjectQuestions(s.id).catch(() => [])))).reduce((n, l) => n + l.length, 0);
    const pendingRows = people.filter(x => x.role !== 'owner' && x.status && x.status !== 'approved');
    const tiles = [[subs.length, 'مواد'], [people.filter(x => x.role !== 'owner').length, 'طالب مسجل'], [attempts.length, 'اختبار مكتمل'], [qn, 'سؤال في البنك']];
    const usersBtn = '<a class="btn btn-primary" href="#/owner/users" style="margin-top:14px;width:100%;justify-content:center">' + I.users + ' المستخدمون والموافقات</a>';
    const bell = pendingRows.length ? '<a class="bell chip glass" href="#/owner/users/pending" title="طلبات في الانتظار">' + I.bell + '<span class="bd">' + ar(pendingRows.length) + '</span></a>' : '';
    const pendingBlock = pendingRows.length ? ('<a class="card" href="#/owner/users" style="display:block;margin-top:14px;background:#fff8e8;border:1px solid #f3e2b8"><div class="row between"><b style="font-size:14px">' + ar(pendingRows.length) + ' طلب تسجيل في الانتظار</b><span class="chip amber">موافقة مطلوبة</span></div><div class="small" style="margin-top:8px;line-height:1.9">' + pendingRows.slice(0, 5).map(r => esc(r.name || 'بدون اسم') + ' — ' + esc(r.email || '')).join('<br>') + '</div><div class="small" style="margin-top:8px;color:#4f46e5;font-weight:700">افتح المستخدمين للموافقة أو الرفض</div></a>') : '';
    const menu = [
      ['#/owner/users', 'المستخدمون والموافقات', I.users],
      ['#/owner/students', 'الطلاب والاشتراكات', I.users],
      ['#/owner/subjects', 'المواد والدكاترة', I.layers],
      ['#/owner/questions', 'بنك الأسئلة', I.edit],
      ['#/owner/results', 'نتائج الاختبارات', I.chart],
      ['#/owner/import', 'استيراد محتوى', I.file]
    ];
    return wrap(
      '<div class="tiles">' + tiles.map(([n, l]) => '<div class="tile"><div class="n">' + ar(n) + '</div><div class="l">' + l + '</div></div>').join('') + '</div>' +
      usersBtn +
      pendingBlock +
      '<div class="rows" style="margin-top:14px">' + menu.map(([h, t, ic]) =>
        '<a class="lrow" href="' + h + '"><span class="ic">' + ic + '</span><div class="tx"><div class="a">' + t + '</div></div><span class="chev">' + I.chev + '</span></a>').join('') + '</div>' +
      '<div class="card" style="margin-top:14px"><div class="row between"><b style="font-size:13.5px">حالة النظام</b><span class="chip ' + (DB.mode === 'cloud' ? 'green' : 'amber') + '">' + (DB.mode === 'cloud' ? 'متصل' : 'وضع تجربة') + '</span></div>' +
      '<div class="small muted" style="margin-top:6px">' + (DB.mode === 'cloud' ? 'البيانات بتتحفظ في قاعدة البيانات وكل الطلبة بيشوفوا نفس المحتوى.' : 'التعديلات مش بتتحفظ. اربط قاعدة البيانات عشان اللوحة تشتغل بجد.') + '</div></div>' +
      '<a class="btn btn-outline" href="#/login" style="margin-top:14px">' + I.logout + ' رجوع لتطبيق الطلبة</a>',
      'لوحة تحكم صاحب المنصة', undefined, bell);
  };

  A.students = async function () {
    const rows = await DB.students().catch(() => []);
    const list = rows.filter(r => r.role !== 'owner');
    return wrap('<div class="section-title"><h2>الطلاب (' + ar(list.length) + ')</h2></div>' +
      (list.length ? '<div class="rows">' + list.map(r =>
        '<div class="lrow"><span class="ic">' + I.user + '</span><div class="tx"><div class="a">' + esc(r.name || 'بدون اسم') + '</div>' +
        '<div class="b">' + esc(r.email || '') + ' · ' + U.fmtDate(r.created_at) + '</div></div></div>').join('') + '</div>'
        : '<div class="card"><div class="empty" style="padding:26px 8px"><div class="em">' + I.layers + '</div>لسه مفيش طلبة مسجلين</div></div>') +
      '<div class="small muted" style="margin-top:12px">الطالب بيعمل حسابه بنفسه من شاشة «إنشاء حساب طالب جديد».</div>', 'الطلاب والاشتراكات');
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
    const ch = chs.find(c => c.id === chapterId) || {};
    return A.wrap('<div class="section-title"><h2>' + esc(ch.title || '') + '</h2><span class="chip">' + ar(qs.length) + ' سؤال</span></div>' +
      (qs.length ? '<div class="rows" style="margin-bottom:12px">' + qs.map(q =>
        '<div class="lrow"><span class="ic">' + ({ mcq: 'أ', tf: '✓', essay: '✎' }[q.type] || '؟') + '</span>' +
        '<div class="tx"><div class="a" style="font-size:13px">' + esc(q.prompt).slice(0, 70) + '</div>' +
        '<div class="b">' + ({ mcq: 'اختيار من متعدد', tf: 'صح أو خطأ', essay: 'مقالي' }[q.type]) + ' · ' + ar(q.points) + ' درجة</div></div>' +
        '<button class="btn btn-outline btn-sm" data-editq="' + q.id + '">تعديل</button>' +
        '<button class="btn btn-danger btn-sm" data-delq="' + q.id + '">حذف</button></div>').join('') + '</div>' : '') +
      '<div class="card" id="qCard"><h3 style="margin-bottom:10px" id="qTitle">إضافة سؤال</h3><form id="qForm">' +
      '<input type="hidden" name="qid">' +
      '<div class="field"><label>نوع السؤال</label><select name="type"><option value="mcq">اختيار من متعدد</option><option value="tf">صح أو خطأ</option><option value="essay">مقالي</option></select></div>' +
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
    U.root.querySelectorAll('[data-delq]').forEach(b => b.addEventListener('click', async () => {
      if (!confirm('حذف السؤال؟')) return;
      try { await DB.deleteQuestion(b.dataset.delq); U.route(); } catch (e) { U.toast(e.message); }
    }));
    const f = document.getElementById('qForm');
    // تعديل سؤال موجود: بنحمّل بياناته في نفس الفورم
    const resetForm = () => {
      if (!f) return;
      f.qid.value = ''; f.prompt.value = ''; f.options.value = ''; f.answer.value = ''; f.points.value = '1'; f.hint.value = '';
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
          answer, points: +f.points.value || 1, hint: f.hint.value.trim(), sort: editing ? undefined : 999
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
    const rows = await DB.listUsers().catch(() => []);
    const pending = rows.filter(r => r.status === 'pending');
    const approved = rows.filter(r => r.status === 'approved');
    const f = (filter === 'all' || filter === 'pending' || filter === 'approved') ? filter : '';
    const chip = st => st === 'approved' ? '<span class="chip green">مقبول</span>' : st === 'rejected' ? '<span class="chip gray">مرفوض</span>' : '<span class="chip amber">في الانتظار</span>';
    const row = (r, mode) => {
      const isOwner = r.role === 'owner';
      const delBtn = '<button class="btn ' + (isOwner ? 'btn-outline' : 'btn-danger') + ' btn-sm" data-del="' + esc(r.email || '') + '" data-name="' + esc(r.name || '') + '"' + (isOwner ? ' data-owner="1" style="opacity:.6"' : '') + '>' + I.trash + ' حذف</button>';
      const showDel = mode !== 'pending' && !isOwner;
      const showApprove = mode === 'pending' || (mode === 'default' && !isOwner && r.status !== 'approved');
      const showReject = mode === 'pending' || (mode === 'default' && !isOwner && r.status !== 'rejected');
      const resetBtn = (!isOwner && r.email) ? '<button class="btn btn-outline btn-sm" data-reset="' + esc(r.email) + '" data-name="' + esc(r.name || '') + '">' + I.edit + ' كلمة مرور جديدة</button>' : '';
      return '<div class="card" style="margin-bottom:10px">' +
        '<div class="row between" style="align-items:flex-start;gap:10px"><div style="min-width:0;flex:1">' +
        '<div style="font-weight:800;font-size:13.5px">' + esc(r.name || 'بدون اسم') + '</div>' +
        '<div class="small muted" style="margin-top:4px;display:flex;align-items:center;gap:8px;flex-wrap:wrap">' +
        '<span style="word-break:break-all">' + esc(r.email || '') + '</span>' + (showDel ? delBtn : (isOwner ? '<span class="small muted" style="opacity:.75">مش بيتحذف</span>' : '')) + '</div>' +
        '<div class="small muted" style="margin-top:4px">' + (isOwner ? 'صاحب المنصة' : 'طالب') + ' · ' + U.fmtDate(r.created_at) + '</div>' +
        '</div>' + chip(r.status) + '</div>' +
        ((showApprove || showReject || resetBtn) ?
          '<div class="row" style="gap:8px;margin-top:10px;flex-wrap:wrap">' +
          (showApprove ? '<button class="btn btn-primary btn-sm" data-approve="' + r.id + '">' + I.check + ' موافقة</button>' : '') +
          (showReject ? '<button class="btn btn-outline btn-sm" data-reject="' + r.id + '">' + I.x + ' رفض</button>' : '') +
          resetBtn +
          '</div>' : '') + '</div>';
    };
    const tile = (href, n, label, on) => '<a class="tile tile-link' + (on ? ' on' : '') + '" href="' + href + '"><div class="n">' + ar(n) + '</div><div class="l">' + label + '</div></a>';
    const tiles = '<div class="tiles">' +
      tile('#/owner/users/all', rows.length, 'مستخدم مسجل', f === 'all') +
      tile('#/owner/users/pending', pending.length, 'في الانتظار', f === 'pending') +
      tile('#/owner/users/approved', approved.length, 'مقبول', f === 'approved') + '</div>';
    let body = '';
    if (f) {
      const list = f === 'pending' ? pending : f === 'approved' ? approved : rows;
      const mode = f === 'pending' ? 'pending' : 'delete';
      const title = f === 'pending' ? 'إيميلات في الانتظار' : f === 'approved' ? 'إيميلات مقبولة' : 'كل الإيميلات المسجلة';
      body = '<div class="section-title"><h2>' + title + ' (' + ar(list.length) + ')</h2></div>' +
        (list.length ? list.map(r => row(r, mode)).join('') : '<div class="card"><div class="empty"><div class="em">' + I.users + '</div>مفيش حسابات هنا</div></div>') +
        '<a class="btn btn-outline" href="#/owner/users" style="margin-top:14px">رجوع للمستخدمين</a>';
    } else {
      body = (pending.length ? '<div class="section-title"><h2>طلبات في الانتظار (' + ar(pending.length) + ')</h2></div><div>' + pending.map(r => row(r, 'pending')).join('') + '</div>' : '') +
        '<div class="section-title"><h2>كل المستخدمين (' + ar(rows.length) + ')</h2></div>' +
        (rows.length ? rows.map(r => row(r, 'default')).join('') : '<div class="card"><div class="empty"><div class="em">' + I.users + '</div>لسه مفيش مستخدمين</div></div>') +
        '<div class="callout amber" style="margin-top:14px"><div class="h">قبل الحذف</div>حذف حساب بيشيل معاه كل نتايج الطالب وتقدمه وأسئلته المعلّمة. مش بيترجع.</div>' +
        '<a class="btn btn-outline" href="#/owner/dashboard" style="margin-top:14px">رجوع للوحة</a>';
    }
    return A.wrap(tiles + '<div class="small muted" style="margin:10px 2px 0;text-align:center">دوس على أي مربع تشوف الحسابات اللي جواه</div>' + body, 'المستخدمون والموافقات');
  };
  A.bindUsers = function () {
    document.querySelectorAll('[data-approve]').forEach(b => b.addEventListener('click', async () => {
      b.disabled = true;
      try { await DB.setUserStatus(b.dataset.approve, 'approved'); U.toast('تمت الموافقة'); U.route(); }
      catch (e) { U.toast(e.message); b.disabled = false; }
    }));
    document.querySelectorAll('[data-reject]').forEach(b => b.addEventListener('click', async () => {
      if (!confirm('ترفض طلب الحساب ده؟ مش هيقدر يدخل المواد.')) return;
      b.disabled = true;
      try { await DB.setUserStatus(b.dataset.reject, 'rejected'); U.toast('تم الرفض'); U.route(); }
      catch (e) { U.toast(e.message); b.disabled = false; }
    }));
    document.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', async () => {
      const email = b.dataset.del, name = b.dataset.name || '';
      if (b.dataset.owner === '1') { U.toast('مينفعش تحذف حساب صاحب المنصة'); return; }
      const msg = 'حذف حساب ' + (name ? name + ' ' : '') + '(' + email + ') نهائيًا؟\n\nهيتشال معاه: كل نتايج الاختبارات، التقدم في الفصول، الأسئلة المعلّمة، ومراجعة الأخطاء. الخطوة دي مش بترجع.';
      if (!confirm(msg)) return;
      b.disabled = true;
      try { await DB.deleteUserByEmail(email); U.toast('اتحذف الحساب'); U.route(); }
      catch (e) { U.toast(e.message); b.disabled = false; }
    }));
    document.querySelectorAll('[data-reset]').forEach(b => b.addEventListener('click', async () => {
      const email = b.dataset.reset, name = b.dataset.name || '';
      if (!email) return;
      if (!confirm('تعمل كلمة مرور جديدة لـ ' + (name || email) + '؟\n\nالكلمة القديمة هتبطل تشتغل فورًا، وانت اللي هتسلّم الجديدة للطالب.')) return;
      b.disabled = true;
      try {
        const pw = A.tempPassword();
        await DB.resetUserPassword(email, pw);
        A.showPassword(name || email, email, pw);
      } catch (e) { U.toast(e.message); }
      b.disabled = false;
    }));
  };
  /* كلمة مرور مؤقتة سهلة القراءة على الواتساب (من غير حروف بتتلخبط) */
  A.tempPassword = function () {
    const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
    const buf = new Uint8Array(8);
    (window.crypto || window.msCrypto).getRandomValues(buf);
    let s = '';
    for (let i = 0; i < 8; i++) s += chars[buf[i] % chars.length];
    return s;
  };
  A.showPassword = function (name, email, pw) {
    let box = document.getElementById('pwBox');
    const page = document.querySelector('.page') || document.body;
    if (!box) {
      box = document.createElement('div');
      box.id = 'pwBox';
      page.insertBefore(box, page.firstChild);
    }
    box.innerHTML = '<div class="card" style="margin:12px;background:#eef7f1;border:1px solid #bfe3cd">' +
      '<div class="row between"><b style="font-size:14px">كلمة مرور جديدة لـ ' + esc(name) + '</b><span class="chip green">جاهزة</span></div>' +
      '<div class="small muted" style="margin-top:8px;line-height:1.9">ابعت الكلمة دي للطالب وخلّيه يغيّرها بعد ما يدخل. مش هتظهر تاني بعد ما تسيب الصفحة.</div>' +
      '<div class="field" id="pwVal" style="margin-top:10px;font-family:monospace;font-size:19px;letter-spacing:2px;text-align:center;direction:ltr">' + esc(pw) + '</div>' +
      '<button class="btn btn-primary" id="pwCopy" style="margin-top:8px">انسخ كلمة المرور</button>' +
      '<div class="small muted" style="margin-top:8px;direction:ltr;text-align:center">' + esc(email) + '</div></div>';
    const cp = document.getElementById('pwCopy');
    if (cp) cp.addEventListener('click', () => U.copyText(pw, cp));
    box.scrollIntoView({ block: 'start' });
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
      location.hash = '#/owner/dashboard';
    } catch (e) { render('<div class="page nonav"><div class="empty"> ' + esc(e.message) + '</div></div>'); }
  };
  window.EdaraAdmin = A;
})();
