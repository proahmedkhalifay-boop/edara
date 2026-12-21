/* إعدادات التطبيق
   بعد إنشاء مشروع Supabase: ضع Project URL و anon key هنا.
   لو الخانتين فاضيتين، التطبيق يشتغل في وضع تجربة محلي على نفس الجهاز. */
window.EDARA_CONFIG = {
  supabaseUrl: 'https://yhwwjyihmicupqpwnwxe.supabase.co',
  supabaseAnonKey: 'sb_publishable_TqTc3dj5AjjLsDhWV7dUrA_rxjKo7F2',
  appName: 'إدارة مدرسية',
  year: '٢٠٢٦ / ٢٠٢٧',
  version: '١.١',
  contentVersion: '2026-12-21a',
  build: 'pilot41',
  buildTime: '20/12 11:05',
  /* توزيع مستويات الامتحان الكامل: ١٢ سهل + ١٦ متوسط + ١٢ صعب */
  examMix: { easy: 12, medium: 16, hard: 12 },
  examMinutes: 75
};
/* الأسئلة المستبعدة (اتحل محلها أسئلة جديدة) بتفضل في القاعدة عشان محاولات الطلاب
   القديمة تتعرض وتتراجع، لكنها مش بتدخل الاختبارات ولا العدّ ولا البحث. */
window.EdaraLiveQ = function (list) { return (list || []).filter(function (q) { return q && q.active !== false; }); };
/* مستويات صعوبة السؤال. أي سؤال قديم مالوش مستوى بيتعامل كـ«متوسط». */
window.EdaraLevels = (function () {
  const ORDER = ['easy', 'medium', 'hard'];
  const AR = { easy: 'سهل', medium: 'متوسط', hard: 'صعب' };
  const COLOR = { easy: 'green', medium: 'blue', hard: 'amber' };
  const of = q => { const l = String((q && q.level) || '').toLowerCase(); return ORDER.indexOf(l) > -1 ? l : 'medium'; };
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  /* امتحان المادة: بنسحب من كل مستوى العدد المطلوب، ولو مستوى مش كفاية
     بنكمّل من الباقي عشان الامتحان ما ينقصش أبدًا */
  function pick(pool, mix) {
    const want = Object.assign({ easy: 12, medium: 16, hard: 12 }, mix || {});
    const by = { easy: [], medium: [], hard: [] };
    (pool || []).forEach(q => by[of(q)].push(q));
    const out = [], rest = [];
    ORDER.forEach(l => {
      const list = shuffle(by[l]);
      const take = Math.min(want[l] || 0, list.length);
      for (let i = 0; i < take; i++) out.push(list[i]);
      for (let i = take; i < list.length; i++) rest.push(list[i]);
    });
    const target = ORDER.reduce((n, l) => n + (want[l] || 0), 0);
    if (out.length < target) shuffle(rest).slice(0, target - out.length).forEach(q => out.push(q));
    return shuffle(out);
  }
  function mixOf(answers) {
    const m = { easy: { c: 0, n: 0 }, medium: { c: 0, n: 0 }, hard: { c: 0, n: 0 } };
    (answers || []).forEach(a => { const l = ORDER.indexOf(a && a.lv) > -1 ? a.lv : 'medium'; m[l].n++; if (a && a.ok) m[l].c++; });
    return m;
  }
  /* التوزيع الحقيقي اللي الامتحان هيسحبه فعلاً، بالكمّل من الباقي لو مستوى مش كفاية */
  function pickMix(pool, mix) {
    const out = { easy: 0, medium: 0, hard: 0 };
    pick(pool, mix).forEach(q => out[of(q)]++);
    return out;
  }
  return { ORDER, AR, COLOR, of, pick, mixOf, pickMix };
})();

;
/* طبقة البيانات: Supabase في السحابة، أو وضع تجربة محلي (localStorage) */
(function () {
  const CFG = window.EDARA_CONFIG;
  const KEY = 'edara.demo.v1';
  const cloud = !!(CFG.supabaseUrl && CFG.supabaseAnonKey && window.supabase);
  let sb = null;
  /* «تذكرني»: متعلمة = الجلسة تتخزن في localStorage وتفضل بعد قفل المتصفح.
     متشالة = الجلسة تتخزن في sessionStorage وتخلص أول ما المتصفح يتقفل. */
  const keepSession = () => { try { return localStorage.getItem('edara_remember') !== '0'; } catch (e) { return true; } };
  const authStore = {
    getItem(k) { try { return keepSession() ? localStorage.getItem(k) : (sessionStorage.getItem(k) || null); } catch (e) { return null; } },
    setItem(k, v) {
      try {
        if (keepSession()) { localStorage.setItem(k, v); sessionStorage.removeItem(k); }
        else { sessionStorage.setItem(k, v); localStorage.removeItem(k); }
      } catch (e) { }
    },
    removeItem(k) { try { localStorage.removeItem(k); sessionStorage.removeItem(k); } catch (e) { } }
  };
  if (cloud) sb = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseAnonKey, { auth: { storage: authStore, persistSession: true, autoRefreshToken: true } });

  /* صاحب البيانات اللي في الذاكرة: كل قراءة بتتقيّد بالحساب الحالي، والكاش المحلي
     بيتخزن باسم صاحبه — عشان حساب جديد على نفس الجهاز ميشوفش بيانات اللي قبله.
     (المالك كان بيقرا تقدم كل الطلبة مع بعض لأن قاعدة الأمان بتسمح له بكل الصفوف.) */
  /* ---------------- دخول الطالب باسم المستخدم ---------------- */
  /* الاسم بيفتح الحساب نفسه على أي جهاز. لو الاسم موجود باسم تاني، بنفتح الحساب
     وبنحدّث الاسم (زي ما اتقال للمالك). لو عايز تقفل الاسم على أول مرة، خليها false. */
  const RENAME_OK = true;
  const SKEY = 'edara_student';
  let studentMem = null;
  function readStudent() {
    try {
      const raw = localStorage.getItem(SKEY) || sessionStorage.getItem(SKEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }
  const stuNow = () => studentMem || readStudent();
  function setStudent(st, remember) {
    studentMem = st;
    try {
      localStorage.removeItem(SKEY); sessionStorage.removeItem(SKEY);
      if (st) (remember === false ? sessionStorage : localStorage).setItem(SKEY, JSON.stringify(st));
    } catch (e) { }
  }

  /* لو صف الطالب نفسه اتشال من القاعدة، كل نداء من نداءاته (student_progress /
     student_attempts / student_flags) بيرجع 400، وكان التطبيق بيسكت ويرجع للكاش
     المحلي فيفضل عارض داشبورد قديم لطالب مش موجود. هنا بنمسح جلسة الطالب وكاشها
     ونرجّعه لشاشة الدخول بدل ما نعرض بيانات مش بتاعته. */
  let staleStudentHandled = false;
  function studentGone(err) {
    if (!err) return false;
    const code = String(err.code || (err.error && err.error.code) || '');
    const status = Number(err.status || err.statusCode || (err.error && err.error.status) || 0);
    const msg = String(err.message || err.error_description || err.details || '').toLowerCase();
    if (status === 400 || status === 404) return true;
    if (code === 'P0001' && /(student|token|session|جلسة)/.test(msg)) return true;
    if (/(student not found|no such student|invalid token|session invalid|student invalid)/.test(msg)) return true;
    return false;
  }
  function dropStudentSession() {
    try {
      const kill = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && /^edara_(student$|student:|progress_v1|flags_v1|attempts_v1)/.test(k)) kill.push(k);
      }
      kill.forEach(k => localStorage.removeItem(k));
      try { sessionStorage.removeItem(SKEY); } catch (e) { }
      try { sessionStorage.removeItem('edara_live'); } catch (e) { }
    } catch (e) { }
    studentMem = null;
    setUid('');
    const V = window.EdaraViews;
    if (V && V.dropStudentSession) { try { V.dropStudentSession(); } catch (e) { } }
    else {
      try { if (V && V.resetUserState) V.resetUserState(); } catch (e) { }
      if (!staleStudentHandled) {
        staleStudentHandled = true;
        try { if (V && V.toast) V.toast('الحساب ده مش موجود على السيرفر، ادخل باسمك تاني'); } catch (e) { }
        try { if (location.hash !== '#/start') location.hash = '#/start'; } catch (e) { }
        setTimeout(() => { staleStudentHandled = false; }, 4000);
      }
    }
  }

  function studentErr(m) {
    const s = String(m || '');
    if (s.indexOf('too short') > -1) return 'اسم المستخدم لازم ٣ حروف على الأقل، والاسم حرفين على الأقل';
    if (s.indexOf('too long') > -1) return 'اسم المستخدم طويل، خليه ٢٤ حرف كتير';
    if (s.indexOf('bad chars') > -1) return 'اسم المستخدم بالإنجليزي والأرقام بس (من غير مسافات)';
    if (s.indexOf('name too short') > -1) return 'اكتب اسمك بالكامل';
    if (s.indexOf('username taken') > -1) return 'الاسم ده مستخدم، جرّب اسم تاني';
    if (s.indexOf('session invalid') > -1) return 'الجلسة بطلت، ادخل باسمك تاني';
    return 'مش قادر أدخلك، جرّب تاني';
  }

  let CUR_UID = '';
  const setUid = u => { CUR_UID = u || ''; return CUR_UID; };
  const uk = base => (CUR_UID ? base + ':' + CUR_UID : base);

  function readDemo() {
    try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; }
  }
  function writeDemo(d) { localStorage.setItem(KEY, JSON.stringify(d)); }
  function demo() {
    const d = readDemo();
    d.users = d.users || []; d.progress = d.progress || {}; d.attempts = d.attempts || [];
    d.flags = d.flags || []; d.session = d.session || null;
    return d;
  }
  const uid = () => 'd-' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  let contentCache = null;
  async function demoContent() {
    if (!contentCache) {
      const r = await fetch('content/sample-content.json', { cache: 'no-cache' });
      const raw = await r.json();
      contentCache = window.Edara.normalizePack ? window.Edara.normalizePack(raw) : raw;
    }
    return contentCache;
  }
  async function demoSubjects() {
    const c = await demoContent();
    return (c.subjects || []).map((s, i) => ({
      id: s.slug, slug: s.slug, name: s.name, doctor: s.doctor, icon: s.icon || 'book',
      color: s.color || 'blue', sort: s.sort != null ? s.sort : i,
      exam_questions: s.exam_questions || 40, exam_minutes: s.exam_minutes || (CFG.examMinutes || 75),
      exam_mix: s.exam_mix || CFG.examMix
    })).sort((a, b) => a.sort - b.sort);
  }
  async function demoChapters(subjectId) {
    const c = await demoContent();
    const s = (c.subjects || []).find(x => x.slug === subjectId);
    if (!s) return [];
    return (s.chapters || []).map(ch => ({
      id: subjectId + '-' + ch.number, subject_id: subjectId, number: ch.number,
      title: ch.title, pages_from: (ch.pages || [])[0] || null, pages_to: (ch.pages || [])[1] || null,
      explain: ch.explain || [], points: ch.points || [], elements: ch.elements || []
    }));
  }
  async function demoQuestions(chapterId) {
    const c = await demoContent();
    const out = [];
    (c.subjects || []).forEach(s => (s.chapters || []).forEach(ch => {
      if (subjectId_of(chapterId) === s.slug && Number(chapterId.split('-').pop()) === ch.number) {
        (ch.questions || []).forEach((q, i) => out.push(Object.assign({ id: chapterId + '-q' + (i + 1), chapter_id: chapterId, sort: i, points: q.points || 1 }, q)));
      }
    }));
    return out;
  }
  const subjectId_of = cid => cid.replace(/-\d+$/, '');

  /* ---------- كاش المحتوى: يخلي التنقل فوري ويشتغل أوفلاين ----------
     كل حاجة متخزنة على مفتاح صغير لوحدها (المواد، فصول كل مادة، أسئلة كل فصل)
     والكتابة بتتأجل لوقت فراغ الجهاز، عشان مايتجمّدش التطبيق على موبايل ضعيف. */
  const CACHE_TAG = 'edara_c_' + ((window.EDARA_CONFIG && window.EDARA_CONFIG.contentVersion) || (window.Edara && window.Edara.CFG && window.Edara.CFG.contentVersion) || 'v1') + ':';
  function cGet(key) {
    try { const raw = localStorage.getItem(CACHE_TAG + key); return raw ? JSON.parse(raw) : null; } catch (e) { return null; }
  }
  const waiting = new Map();
  let flushQueued = false;
  function idle(fn) {
    if ('requestIdleCallback' in window) return requestIdleCallback(fn, { timeout: 600 });
    return setTimeout(fn, 40);
  }
  /* لو مساحة الجهاز اتملت: نفضّي كاش الأسئلة (بيتحمّل تاني بسهولة) ونحاول تاني،
     عشان نص المحاضرات يفضل متخزن ويفتح أوفلاين */
  function persist(key, json) {
    try { localStorage.setItem(CACHE_TAG + key, json); return true; }
    catch (e) {
      try {
        const drop = [];
        for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.indexOf(CACHE_TAG + 'q:') === 0) drop.push(k); }
        if (drop.length) { drop.forEach(k => localStorage.removeItem(k)); localStorage.setItem(CACHE_TAG + key, json); return true; }
      } catch (e2) { }
      return false;
    }
  }
  function flushNow() {
    if (!waiting.size) return;
    const items = Array.from(waiting.entries());
    waiting.clear();
    for (const [k, v] of items) { try { persist(k, JSON.stringify(v)); } catch (e) { } }
  }
  function cSet(key, value) {
    waiting.set(key, value);
    if (flushQueued) return;
    flushQueued = true;
    idle(() => { flushQueued = false; flushNow(); });
  }
  function cSetNow(key, value) { waiting.delete(key); try { persist(key, JSON.stringify(value)); } catch (e) { } }
  if (typeof window !== 'undefined') {
    window.addEventListener('pagehide', flushNow);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushNow(); });
  }
  const CC = { subjects: cGet('subjects'), chapters: {}, questions: {} };

  /* ---------- طابور العمليات: يشتغل أوفلاين ويتزامن لما الشبكة ترجع ---------- */
  const OPS_KEY = 'edara_ops_v1';
  function opsLoad() { try { return JSON.parse(localStorage.getItem(OPS_KEY) || '[]'); } catch (e) { return []; } }
  function opsSave(list) { try { localStorage.setItem(OPS_KEY, JSON.stringify(list)); } catch (e) { } }
  function queueOp(op) { const l = opsLoad(); l.push(op); opsSave(l); }
  const online = () => (typeof navigator === 'undefined' ? true : navigator.onLine !== false);
  /* لو الجهاز أوفلاين: منستناش الشبكة خالص، نقرأ من المتخزن على طول */
  const offlineNow = () => (typeof navigator !== 'undefined' && navigator.onLine === false);
  /* بعد ما المحاولة توصل للسيرفر، بنشيل نسختها المحلية عشان ماتظهرش مرتين */
  function dropLocalAttempt(localId) {
    if (!localId) return;
    try {
      const list = JSON.parse(localStorage.getItem('edara_attempts_v1') || '[]');
      localStorage.setItem('edara_attempts_v1', JSON.stringify(list.filter(x => x.id !== localId)));
    } catch (e) { }
  }
  /* تنظيف الكاش القديم (كان بلوك واحد كبير) بعد تقسيمه */
  try { localStorage.removeItem('edara_content_v1'); } catch (e) { }
  /* محاولات محلية اتزامنت خلاص مالهاش لازمة: بنسيب اللي لسه في الطابور بس */
  try {
    const ids = new Set(opsLoad().filter(o => o.t === 'attempt' && o.localId).map(o => o.localId));
    const list = JSON.parse(localStorage.getItem('edara_attempts_v1') || '[]');
    const kept = list.filter(x => ids.has(x.id));
    if (kept.length !== list.length) localStorage.setItem('edara_attempts_v1', JSON.stringify(kept));
  } catch (e) { }

  const DB = {
    mode: cloud ? 'cloud' : 'demo',
    pendingOps() { return opsLoad().length; },
    async flushOps() {
      if (!cloud || !online()) return { flushed: 0 };
      const list = opsLoad();
      if (!list.length) return { flushed: 0 };
      const left = [];
      let done = 0;
      for (const op of list) {
        try {
          if (op.t === 'progress') await this._setProgressRemote(op.chapterId, op.percent);
          else if (op.t === 'flag') await this._toggleFlagRemote(op.questionId, op.on);
          else if (op.t === 'attempt') { await this._saveAttemptRemote(op.row); dropLocalAttempt(op.localId); }
          done++;
        } catch (e) { left.push(op); }
      }
      opsSave(left);
      return { flushed: done, left: left.length };
    },
    _setProgressRemote: null, _toggleFlagRemote: null, _saveAttemptRemote: null,
    client: sb,

    /* ---------------- auth ---------------- */
    async session() {
      if (cloud) {
        const { data } = await sb.auth.getSession();
        if (!data.session) return null;
        if (localStorage.getItem('edara_remember') === '0' && !sessionStorage.getItem('edara_live')) {
          await sb.auth.signOut();
          return null;
        }
        setUid(data.session.user.id);
        const p = await this.profile();
        return { user: data.session.user, profile: p };
      }
      const d = demo();
      if (!d.session && /[?&]demo=student/.test(location.search)) {
        let u = d.users.find(x => x.email === 'demo@edara.app');
        if (!u) { u = { id: 'demo-student', name: 'أحمد خليفة', email: 'demo@edara.app', password: 'x', role: 'student', created_at: new Date().toISOString() }; d.users.push(u); }
        d.session = u.id; writeDemo(d);
      }
      if (!d.session) return null;
      if (d.remember === false && !sessionStorage.getItem('edara_live')) { d.session = null; writeDemo(d); return null; }
      const u = d.users.find(x => x.id === d.session) || { id: d.session, name: 'طالب تجربة', email: '', role: 'owner' };
      setUid(u.id);
      return { user: { id: u.id, email: u.email }, profile: u };
    },
    async profile() {
      const { data: s } = await sb.auth.getUser();
      if (!s || !s.user) return null;
      const { data, error } = await sb.from('profiles').select('id,name,role,status').eq('id', s.user.id).maybeSingle();
      if (error) throw error;
      return data || { id: s.user.id, name: '', role: 'student', status: 'pending' };
    },
    async signIn(email, password, remember) {
      const keep = remember !== false;
      if (cloud) {
        /* بنحدد مكان تخزين الجلسة قبل الدخول نفسه، عشان التوكن يتكتب في المكان الصح */
        const prev = localStorage.getItem('edara_remember');
        localStorage.setItem('edara_remember', keep ? '1' : '0');
        if (!keep) sessionStorage.setItem('edara_live', '1'); else sessionStorage.removeItem('edara_live');
        const { error } = await sb.auth.signInWithPassword({ email, password });
        if (error) {
          if (prev === null) localStorage.removeItem('edara_remember'); else localStorage.setItem('edara_remember', prev);
          throw new Error(translateAuth(error.message));
        }
        try { const { data: su } = await sb.auth.getUser(); setUid(su && su.user && su.user.id); } catch (e) { setUid(''); }
        return;
      }
      const d = demo();
      const u = d.users.find(x => x.email === email.trim().toLowerCase());
      if (!u || u.password !== password) throw new Error('البريد أو كلمة المرور غلط');
      d.session = u.id; d.remember = keep; writeDemo(d); setUid(u.id);
      if (!keep) sessionStorage.setItem('edara_live', '1'); else sessionStorage.removeItem('edara_live');
    },
    async signUp(name, email, password, remember) {
      const keep = remember !== false;
      if (cloud) {
        localStorage.setItem('edara_remember', keep ? '1' : '0');
        if (!keep) sessionStorage.setItem('edara_live', '1'); else sessionStorage.removeItem('edara_live');
        const { data, error } = await sb.auth.signUp({ email, password, options: { data: { name } } });
        if (error) throw new Error(translateAuth(error.message));
        if (!data.session) throw new Error('اتعمل الحساب، بس محتاج تأكيد على البريد. راجع بريدك.');
        return;
      }
      const d = demo();
      if (d.users.some(x => x.email === email.trim().toLowerCase())) throw new Error('البريد مسجل قبل كده');
      const u = { id: uid(), name, email: email.trim().toLowerCase(), password, role: 'student', created_at: new Date().toISOString() };
      d.users.push(u); d.session = u.id; d.remember = keep; writeDemo(d);
      if (!keep) sessionStorage.setItem('edara_live', '1');
    },
    /* ---------------- واجهة جلسة الطالب ---------------- */
    studentSession() { return stuNow(); },
    async studentLogin(username, name, remember) {
      if (!cloud) throw new Error('الدخول باسم المستخدم بيشتغل بعد ربط قاعدة البيانات');
      const { data, error } = await sb.rpc('student_login', { p_username: username, p_name: name, p_rename: RENAME_OK });
      if (error) throw new Error(studentErr(error.message));
      setStudent({ id: data.id, token: data.token, username: data.username, name: data.name }, remember !== false);
      setUid('');
      return data;
    },
    async studentRename(name) {
      const st = stuNow();
      if (!st) throw new Error('مش داخل');
      const { data, error } = await sb.rpc('student_login', { p_username: st.username, p_name: name, p_rename: true });
      if (error) throw new Error(studentErr(error.message));
      setStudent({ id: data.id, token: data.token, username: data.username, name: data.name }, localStorage.getItem(SKEY) ? true : false);
      return data;
    },
    studentLogout() { setStudent(null); },

    async signOut() {
      setUid('');
      sessionStorage.removeItem('edara_live');
      if (cloud) { await sb.auth.signOut(); return; }
      const d = demo(); d.session = null; d.remember = true; writeDemo(d);
    },
    async updateName(name) {
      if (cloud) { const { error } = await sb.rpc('set_my_name', { new_name: name }); if (error) throw error; return; }
      const d = demo(); const u = d.users.find(x => x.id === d.session); if (u) u.name = name; writeDemo(d);
    },

    /* ---------------- content ---------------- */
    async subjects() {
      if (cloud) {
        if (CC.subjects) return CC.subjects;
        if (offlineNow()) return [];
        try {
          const { data, error } = await sb.from('subjects').select('*').order('sort');
          if (error) return [];
          CC.subjects = data || []; cSetNow('subjects', CC.subjects);
          return CC.subjects;
        } catch (e) { return []; }
      }
      return demoSubjects();
    },
    contentCached() { return !!(CC.subjects && CC.subjects.length); },
    async warmContent() {
      if (!cloud) return { ok: false };
      const haveChapters = Object.keys(CC.chapters).length > 0;
      if (this.contentCached() && haveChapters) { this._scheduleWarm(); return { ok: true, fromCache: true }; }
      /* الخفيف الأول: المواد وقايمة الفصول بدون نص المحاضرات، عشان الشاشة تفتح بسرعة */
      const [subsRes, chsRes] = await Promise.all([
        sb.from('subjects').select('*').order('sort'),
        sb.from('chapters').select('id,subject_id,number,title,pages_from,pages_to,hidden').order('number')
      ]);
      if (subsRes.error) throw subsRes.error;
      if (chsRes.error) throw chsRes.error;
      CC.subjects = subsRes.data || [];
      cSetNow('subjects', CC.subjects);
      const grouped = {};
      (chsRes.data || []).forEach(c => { if (c.hidden) return; (grouped[c.subject_id] = grouped[c.subject_id] || []).push(c); });
      /* قايمة الفصول الخفيفة متمسحش نص المحاضرات المتخزن قبل كده (الأوفلاين بيعتمد عليه) */
      Object.keys(grouped).forEach(k => {
        const prev = CC.chapters[k] || cGet('ch:' + k) || [];
        const byId = {}; prev.forEach(c => { byId[c.id] = c; });
        const merged = grouped[k].map(c => {
          const p2 = byId[c.id];
          if (p2 && p2.explain !== undefined) return Object.assign({}, c, { explain: p2.explain, points: p2.points, elements: p2.elements });
          return c;
        });
        CC.chapters[k] = merged; cSetNow('ch:' + k, merged);
      });
      flushNow();
      this._scheduleWarm();
      return { ok: true, subjects: CC.subjects.length, chapters: (chsRes.data || []).length };
    },
    /* نص المحاضرات والأسئلة: بعد أول رسمة، في وقت الفراغ، مش في مسار أي شاشة */
    _warmScheduled: false,
    _scheduleWarm() {
      if (this._warmScheduled) return; this._warmScheduled = true;
      /* التحميل الخلفي ميتزاحمش مع أي شاشة: بيبدأ بعد ما التطبيق يهدى، وبهدوء */
      let slow = false;
      try { const cn = navigator.connection || {}; slow = !!cn.saveData || /(^|-)2g$/.test(cn.effectiveType || '') || cn.effectiveType === 'slow-2g'; } catch (e) { }
      const run = () => {
        if (slow) return;
        this.warmBodies().then(() => this.prefetchQuestions()).catch(() => { });
      };
      setTimeout(() => { if ('requestIdleCallback' in window) requestIdleCallback(run, { timeout: 8000 }); else run(); }, 20000);
    },
    /* نص الفصل بيتحمّل لما يحتاجه فعلاً (فتح فصل/كروت/بحث/خطة)، وبيتخزن عشان يفتح أوفلاين بعد كده */
    async chapterBody(subjectId) {
      const list = await this.chapters(subjectId);
      if (!cloud) return list;
      const missing = list.filter(c => c.explain === undefined || c.elements === undefined);
      if (!missing.length) return list;
      if (offlineNow()) return list;
      try {
        const { data, error } = await sb.from('chapters').select('id,explain,points,elements').in('id', missing.map(c => c.id));
        if (error || !data) return list;
        const byId = {}; data.forEach(r => byId[r.id] = r);
        const merged = list.map(c => byId[c.id] ? Object.assign({}, c, { explain: byId[c.id].explain || [], points: byId[c.id].points || [], elements: byId[c.id].elements || [] }) : c);
        CC.chapters[subjectId] = merged; cSet('ch:' + subjectId, merged);
        return merged;
      } catch (e) { return list; }
    },
    /* شرح الدكتور: محاضرات الفصل من جدول lectures، بتتخزن للأوفلاين (الأحدث الأول) */
    async chapterLectures(chapterId) {
      if (!chapterId) return [];
      const key = 'lecs:' + chapterId;
      const cached = cGet(key);
      if (!cloud || offlineNow()) return cached || [];
      try {
        const { data, error } = await sb.from('lectures')
          .select('id,title,body,updated_at')
          .eq('chapter_id', chapterId)
          .order('created_at', { ascending: true });
        if (error) return cached || [];
        const v = (data || []).filter(r => String(r.body || '').trim())
          .map(r => ({ id: r.id, title: r.title, text: r.body, at: r.updated_at }));
        cSet(key, v);
        return v;
      } catch (e) { return cached || []; }
    },
    async chapterLecture(chapterId) {
      const list = await this.chapterLectures(chapterId);
      return (list && list[0]) || null;
    },
    async lectures() {
      if (!cloud) return [];
      const COLS = 'id,chapter_id,subject_id,title,body,created_at,updated_at';
      let { data, error } = await sb.from('lectures').select(COLS + ',source').order('created_at', { ascending: false });
      /* لو عمود source لسه مش موجود في القاعدة، منكسرش الشاشة */
      if (error && /source/i.test(error.message || '')) {
        ({ data, error } = await sb.from('lectures').select(COLS).order('created_at', { ascending: false }));
      }
      if (error) throw error;
      return data || [];
    },
    async saveLecture(l) {
      if (!cloud) throw new Error('الحفظ بيشتغل بعد ربط قاعدة البيانات');
      const payload = {
        chapter_id: l.chapter_id,
        subject_id: l.subject_id || null,
        title: (l.title || 'محاضرة').slice(0, 160),
        body: l.text,
        published: true,
        source: l.source === 'fallback' ? 'fallback' : 'primary',
        updated_at: new Date().toISOString()
      };
      /* عمود source بيتشال لو القاعدة لسه مفيهاش العمود، بدل ما الحفظ يفشل */
      const stripSource = r => { const c = Object.assign({}, r); delete c.source; return c; };
      const noSource = e => /source/i.test((e && e.message) || '') && /column|schema/i.test((e && e.message) || '');
      let id = l.id;
      if (id) {
        let { error } = await sb.from('lectures').update(payload).eq('id', id);
        if (error && noSource(error)) ({ error } = await sb.from('lectures').update(stripSource(payload)).eq('id', id));
        if (error) throw error;
      } else {
        let { data, error } = await sb.from('lectures').insert(payload).select('id').single();
        if (error && noSource(error)) ({ data, error } = await sb.from('lectures').insert(stripSource(payload)).select('id').single());
        if (error) throw error;
        id = data && data.id;
      }
      try { localStorage.removeItem(CACHE_TAG + 'lecs:' + l.chapter_id); localStorage.removeItem(CACHE_TAG + 'lec:' + l.chapter_id); } catch (e) { }
      return id;
    },
    async deleteLecture(id, chapterId) {
      if (!cloud) throw new Error('الحذف بيشتغل بعد ربط قاعدة البيانات');
      const { error } = await sb.from('lectures').delete().eq('id', id);
      if (error) throw error;
      try { if (chapterId) { localStorage.removeItem(CACHE_TAG + 'lecs:' + chapterId); localStorage.removeItem(CACHE_TAG + 'lec:' + chapterId); } } catch (e) { }
    },
    async warmBodies() {
      if (!cloud) return { ok: false };
      const sids = Object.keys(CC.chapters);
      for (const sid of sids) {
        if (offlineNow()) break;
        await this.chapterBody(sid);
        await new Promise(r => setTimeout(r, 500));
      }
      return { ok: true, subjects: sids.length };
    },
    /* أعداد الأسئلة لكل مستوى: استعلام خفيف بدل ما الشاشة تسحب بنك الأسئلة كله */
    async questionsByIds(ids) {
      const list = (ids || []).filter(Boolean).slice(0, 60);
      if (!list.length) return [];
      if (!cloud || offlineNow()) {
        const out = [];
        Object.keys(CC.questions).forEach(cid => CC.questions[cid].forEach(q => { if (list.indexOf(q.id) > -1) out.push(q); }));
        return out;
      }
      try {
        const { data, error } = await sb.from('questions').select('id,prompt,chapter_id,level,type').in('id', list);
        if (error || !data) return [];
        return data;
      } catch (e) { return []; }
    },
    async chapterIds(subjectId) {
      const list = await this.chapters(subjectId);
      return (list || []).map(c => c.id);
    },
    async subjectLevelCounts(subjectId) {
      const key = 'lc:' + subjectId;
      const cached = cGet(key);
      if (cached && cached.at && (Date.now() - cached.at) < 6 * 3600 * 1000) return cached.v;
      const ids = await this.chapterIds(subjectId);
      const out = { easy: 0, medium: 0, hard: 0, total: 0 };
      if (!ids.length) return out;
      if (offlineNow()) { const st = cGet(key); if (st && st.v) return st.v; return this._countsFromCache(ids, out); }
      try {
        const { data, error } = await sb.from('questions').select('chapter_id,level,active').in('chapter_id', ids);
        if (error || !data) return this._countsFromCache(ids, out);
        data.forEach(q => { if (q.active === false) return; const l = q.level === 'easy' || q.level === 'hard' ? q.level : 'medium'; out[l]++; out.total++; });
        cSet(key, { at: Date.now(), v: out });
        return out;
      } catch (e) { return this._countsFromCache(ids, out); }
    },
    _countsFromCache(ids, out) {
      ids.forEach(id => { (CC.questions[id] || []).forEach(q => { if (q.active === false) return; const l = q.level === 'easy' || q.level === 'hard' ? q.level : 'medium'; out[l]++; out.total++; }); });
      return out;
    },
    /* بنك الأسئلة بيتحمّل في الخلفية وقت ما الجهاز فاضي: الشاشة تفتح بسرعة،
       والتحميل يخلص قبل ما يحتاجه الطالب، والأوفلاين يبقى كامل. */
    _prefetching: false,
    async prefetchQuestions() {
      if (!cloud || this._prefetching) return { ok: false };
      this._prefetching = true;
      try {
        const ids = [];
        Object.keys(CC.chapters).forEach(sid => (CC.chapters[sid] || []).forEach(c => {
          if (!CC.questions[c.id] && !localStorage.getItem(CACHE_TAG + 'q:' + c.id)) ids.push(c.id);
        }));
        for (let i = 0; i < ids.length; i += 8) {
          const chunk = ids.slice(i, i + 8);
          const { data, error } = await sb.from('questions').select('*').in('chapter_id', chunk).order('sort');
          if (error) break;
          const byCh = {};
          (data || []).forEach(q => { (byCh[q.chapter_id] = byCh[q.chapter_id] || []).push(q); });
          chunk.forEach(id => { const list = byCh[id] || []; CC.questions[id] = list; cSet('q:' + id, list); });
          await new Promise(r => idle(r));
        }
        flushNow();
        return { ok: true, chapters: ids.length };
      } finally { this._prefetching = false; }
    },
    async prefetchAll(onProgress) {
      if (!cloud) return { ok: false };
      const subs = await this.subjects();
      let done = 0;
      const total = subs.length;
      for (const s of subs) {
        const chs = await this.chapters(s.id);
        await Promise.all(chs.map(c => this.questions(c.id).catch(() => [])));
        done++; if (onProgress) onProgress(done, total);
      }
      flushNow();
      return { ok: true, subjects: subs.length };
    },
    async chapters(subjectId) {
      if (cloud) {
        if (!subjectId || !/^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(String(subjectId))) return [];
        if (CC.chapters[subjectId]) return CC.chapters[subjectId];
        const stored = cGet('ch:' + subjectId);
        if (stored) { const vis = stored.filter(c => !c.hidden); CC.chapters[subjectId] = vis; return vis; }
        if (offlineNow()) return [];
        try {
          const { data, error } = await sb.from('chapters').select('*').eq('subject_id', subjectId).order('number');
          if (error) return [];
          CC.chapters[subjectId] = (data || []).filter(c => !c.hidden); cSet('ch:' + subjectId, CC.chapters[subjectId]);
          return CC.chapters[subjectId];
        } catch (e) { return []; }
      }
      return demoChapters(subjectId);
    },
    async questions(chapterId) {
      if (cloud) {
        if (CC.questions[chapterId]) return CC.questions[chapterId];
        const stored = cGet('q:' + chapterId);
        if (stored) { CC.questions[chapterId] = stored; return stored; }
        if (offlineNow()) return [];
        try {
          const { data, error } = await sb.from('questions').select('*').eq('chapter_id', chapterId).order('sort');
          if (error) return [];
          CC.questions[chapterId] = data || []; cSet('q:' + chapterId, CC.questions[chapterId]);
          return CC.questions[chapterId];
        } catch (e) { return []; }
      }
      return demoQuestions(chapterId);
    },
    async subjectQuestions(subjectId) {
      if (cloud) {
        const chs = await this.chapters(subjectId);
        const ids = chs.map(c => c.id);
        if (!ids.length) return [];
        if (ids.every(id => CC.questions[id])) {
          const out = [];
          ids.forEach(id => out.push(...CC.questions[id]));
          return out;
        }
        if (offlineNow()) {
          const out0 = [];
          ids.forEach(id => { const l = CC.questions[id]; if (l) out0.push(...l); });
          return out0;
        }
        try {
          const { data, error } = await sb.from('questions').select('*').in('chapter_id', ids).order('sort');
          if (error) return []; return data || [];
        } catch (e) {
          /* أوفلاين: بنستخدم اللي متخزن، ولو مفيش نرجع فاضي بدل ما الشاشة تقع */
          const out = [];
          ids.forEach(id => { const l = CC.questions[id]; if (l) out.push(...l); });
          return out;
        }
      }
      const chs = await demoChapters(subjectId); const out = [];
      for (const c of chs) out.push(...await demoQuestions(c.id));
      return out;
    },
    async questionCounts() {
      // {subjectId: n}
      if (cloud) {
        const m = {};
        let complete = Object.keys(CC.chapters).length > 0;
        Object.keys(CC.chapters).forEach(sid => (CC.chapters[sid] || []).forEach(c => {
          const list = CC.questions[c.id] || cGet('q:' + c.id);
          if (!list) { complete = false; return; }
          m[sid] = (m[sid] || 0) + list.length;
        }));
        if (complete) return m;
        const stored = cGet('counts');
        if (stored) return stored;
        if (offlineNow()) return m;
        const { data, error } = await sb.from('questions').select('chapter_id, chapters(subject_id)');
        if (error) throw error;
        const out = {};
        (data || []).forEach(r => { const s = r.chapters && r.chapters.subject_id; if (s) out[s] = (out[s] || 0) + 1; });
        cSetNow('counts', out);
        return out;
      }
      const subs = await demoSubjects(); const m = {};
      for (const s of subs) m[s.id] = (await this.subjectQuestions(s.id)).length;
      return m;
    },

    /* ---------------- progress ---------------- */
    async progress() {
      if (cloud) {
        const st = stuNow();
        if (st) {
          try {
            const { data, error } = await sb.rpc('student_progress', { p_id: st.id, p_token: st.token });
            if (error) throw error;
            const m = {}; (data || []).forEach(r => m[r.chapter_id] = r.percent);
            try { localStorage.setItem(uk('edara_progress_v1'), JSON.stringify(m)); } catch (e) { }
            return m;
          } catch (e) {
            if (studentGone(e)) { dropStudentSession(); return {}; }
            try { return JSON.parse(localStorage.getItem(uk('edara_progress_v1')) || '{}'); } catch (e2) { return {}; }
          }
        }
        const key = uk('edara_progress_v1');
        if (offlineNow()) { try { return JSON.parse(localStorage.getItem(key) || '{}'); } catch (e0) { return {}; } }
        try {
          if (!CUR_UID) return {};
          const { data, error } = await sb.from('progress').select('chapter_id,percent').eq('user_id', CUR_UID);
          if (error) throw error;
          const m = {}; (data || []).forEach(r => m[r.chapter_id] = r.percent);
          try { localStorage.setItem(key, JSON.stringify(m)); } catch (e) { }
          return m;
        } catch (e) {
          try { return JSON.parse(localStorage.getItem(key) || '{}'); } catch (e2) { return {}; }
        }
      }
      return demo().progress;
    },
    async setProgress(chapterId, percent) {
      if (cloud) {
        try { await this._setProgressRemote(chapterId, percent); }
        catch (e) { queueOp({ t: 'progress', chapterId, percent }); }
        return;
      }
      const d = demo(); d.progress[chapterId] = Math.max(d.progress[chapterId] || 0, percent); writeDemo(d);
    },

    /* ---------------- flags ---------------- */
    async flags() {
      if (cloud) {
        const st = stuNow();
        if (st) {
          try {
            const { data, error } = await sb.rpc('student_flags', { p_id: st.id, p_token: st.token });
            if (error) throw error;
            const ids = (data || []).map(r => r.question_id || r);
            try { localStorage.setItem(uk('edara_flags_v1'), JSON.stringify(ids)); } catch (e) { }
            return ids;
          } catch (e) {
            if (studentGone(e)) { dropStudentSession(); return []; }
            try { return JSON.parse(localStorage.getItem(uk('edara_flags_v1')) || '[]'); } catch (e2) { return []; }
          }
        }
        const key = uk('edara_flags_v1');
        if (offlineNow()) { try { return JSON.parse(localStorage.getItem(key) || '[]'); } catch (e0) { return []; } }
        try {
          if (!CUR_UID) return [];
          const { data, error } = await sb.from('flags').select('question_id').eq('user_id', CUR_UID);
          if (error) throw error;
          const ids = (data || []).map(r => r.question_id);
          try { localStorage.setItem(key, JSON.stringify(ids)); } catch (e) { }
          return ids;
        } catch (e) {
          try { return JSON.parse(localStorage.getItem(key) || '[]'); } catch (e2) { return []; }
        }
      }
      return demo().flags;
    },
    async toggleFlag(questionId, on) {
      if (cloud) {
        try {
          const fkey = uk('edara_flags_v1');
          const cached = JSON.parse(localStorage.getItem(fkey) || '[]');
          const set = new Set(cached); on ? set.add(questionId) : set.delete(questionId);
          localStorage.setItem(fkey, JSON.stringify([...set]));
        } catch (e) { }
        try { await this._toggleFlagRemote(questionId, on); }
        catch (e) { queueOp({ t: 'flag', questionId, on }); }
        return;
      }
      const d = demo(); const set = new Set(d.flags);
      on ? set.add(questionId) : set.delete(questionId);
      d.flags = [...set]; writeDemo(d);
    },

    /* ---------------- attempts ---------------- */
    async saveAttempt(a) {
      if (cloud) {
        try { return await this._saveAttemptRemote(a); }
        catch (e) {
          const local = Object.assign({ id: 'local-' + Date.now(), created_at: new Date().toISOString(), _pending: true }, a);
          queueOp({ t: 'attempt', row: a, localId: local.id });
          try {
            const list = JSON.parse(localStorage.getItem('edara_attempts_v1') || '[]');
            list.unshift(local); localStorage.setItem('edara_attempts_v1', JSON.stringify(list.slice(0, 200)));
          } catch (e2) { }
          return local;
        }
      }
      const d = demo();
      const row = Object.assign({ id: uid(), created_at: new Date().toISOString() }, a);
      d.attempts.push(row); writeDemo(d); return row;
    },
    async attempts() {
      if (cloud) {
        const st = stuNow();
        if (st) {
          try {
            const { data, error } = await sb.rpc('student_attempts', { p_id: st.id, p_token: st.token });
            if (error) throw error;
            return data || [];
          } catch (e) {
            if (studentGone(e)) { dropStudentSession(); return []; }
            try { return JSON.parse(localStorage.getItem(uk('edara_attempts_v1')) || '[]'); } catch (e2) { return []; }
          }
        }
        const key = uk('edara_attempts_v1');
        if (offlineNow()) { try { return JSON.parse(localStorage.getItem(key) || '[]'); } catch (e0) { return []; } }
        try {
          if (!CUR_UID) return [];
          const { data, error } = await sb.from('attempts').select('*').eq('user_id', CUR_UID).order('created_at', { ascending: false });
          if (error) throw error;
          let local = [];
          try { local = JSON.parse(localStorage.getItem(key) || '[]'); } catch (e) { }
          return (local || []).concat(data || []);
        } catch (e) {
          try { return JSON.parse(localStorage.getItem(key) || '[]'); } catch (e2) { return []; }
        }
      }
      return demo().attempts.slice().sort((x, y) => (y.created_at || '').localeCompare(x.created_at || ''));
    },
    async attempt(id) {
      if (cloud) { const { data, error } = await sb.from('attempts').select('*').eq('id', id).maybeSingle(); if (error) throw error; return data; }
      return demo().attempts.find(a => a.id === id) || null;
    },

    /* ---------------- owner ---------------- */
    async students() {
      if (cloud) {
        const { data, error } = await sb.from('profiles').select('id,name,email,role,status,created_at').order('created_at', { ascending: false });
        if (error) throw error; return data || [];
      }
      return demo().users.map(u => ({ id: u.id, name: u.name, role: u.role, status: u.status || 'approved', created_at: u.created_at, email: u.email }));
    },
    async listStudents() {
      if (!cloud) return demo().users.map(u => ({ id: u.id, username: (u.email || '').split('@')[0], name: u.name, created_at: u.created_at, attempts: 0 }));
      const { data, error } = await sb.rpc('owner_students');
      if (error) throw error;
      return data || [];
    },
    async deleteStudent(id) {
      if (!cloud) throw new Error('حذف الحساب بيشتغل بعد ربط قاعدة البيانات');
      const { error } = await sb.rpc('owner_delete_student', { p_id: id });
      if (error) throw error;
    },
    async listUsers() {
      if (!cloud) return demo().users.map(u => ({ id: u.id, email: u.email, name: u.name, role: u.role, status: u.status || 'approved', created_at: u.created_at }));
      const { data, error } = await sb.rpc('owner_list_users');
      if (error) throw error; return data || [];
    },
    async setUserStatus(id, status) {
      if (!cloud) { const d = demo(); const u = d.users.find(x => x.id === id); if (u) { u.status = status; localStorage.setItem('edara_demo_v1', JSON.stringify(d)); } return; }
      const { error } = await sb.rpc('owner_set_status', { target: id, new_status: status });
      if (error) throw error;
    },
    async resetUserPassword(email, newPassword) {
      if (!cloud) throw new Error('إعادة تعيين كلمة المرور بتشتغل بعد ربط قاعدة البيانات');
      const { error } = await sb.rpc('owner_set_password', { target_email: email, new_password: newPassword });
      if (error) throw error;
    },
    async deleteUserByEmail(email) {
      if (!cloud) throw new Error('حذف الحساب بيشتغل بعد ربط قاعدة البيانات');
      const { error } = await sb.rpc('owner_delete_user', { target_email: email });
      if (error) throw error;
    },
    async allAttempts() {
      if (cloud) {
        /* مفيش علاقة مباشرة بين attempts وprofiles، فبنجيب الأسماء في طلب تاني
           ونربطهم هنا — قبل كده الطلب كان بيرجع خطأ فالنتايج تظهر فاضية. */
        const { data, error } = await sb.from('attempts').select('*').order('created_at', { ascending: false }).limit(300);
        if (error) throw error;
        const { data: profs0 } = await sb.from('profiles').select('id,name,email');
        let profs = profs0 || [];
        /* قواعد الأمان بتخلي المالك يقرا بروفايله هو بس، فبنجيب الأسماء من دالة المالك */
        if (profs.length <= 1) {
          const rpc = await sb.rpc('owner_list_users');
          if (!rpc.error && rpc.data) profs = rpc.data;
        }
        const byId = {};
        (profs || []).forEach(p => { byId[p.id] = p; });
        return (data || []).map(a => Object.assign({}, a, { profiles: byId[a.user_id] || null }));
      }
      return demo().attempts;
    },
    /* بعد أي تعديل من صاحب المنصة بنمسح الكاش المحلي عشان التغيير يبان فورًا */
    invalidateContent() {
      try { Object.keys(localStorage).forEach(k => { if (k.indexOf(CACHE_TAG) === 0) localStorage.removeItem(k); }); } catch (e) { }
      CC.subjects = null;
      Object.keys(CC.chapters).forEach(k => { delete CC.chapters[k]; });
      Object.keys(CC.questions).forEach(k => { delete CC.questions[k]; });
    },
    async saveSubject(s) {
      if (cloud) {
        const row = { slug: s.slug, name: s.name, doctor: s.doctor || '', icon: s.icon || 'book', color: s.color || 'blue', sort: s.sort || 0, exam_questions: s.exam_questions || 40, exam_minutes: s.exam_minutes || 60 };
        if (s.id) { const { error } = await sb.from('subjects').update(row).eq('id', s.id); if (error) throw error; this.invalidateContent(); return s.id; }
        const { data, error } = await sb.from('subjects').insert(row).select().single();
        if (error) throw error; this.invalidateContent(); return data.id;
      }
      throw new Error('وضع التجربة: التعديل محتاج ربط قاعدة البيانات');
    },
    async deleteSubject(id) {
      const { error } = await sb.from('subjects').delete().eq('id', id); if (error) throw error; this.invalidateContent();
    },
    async chapterById(id) {
      if (cloud) {
        if (!id || !/^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(String(id))) return null;
        {
          for (const k of Object.keys(CC.chapters)) {
            const hit = (CC.chapters[k] || []).find(c => c.id === id);
            if (hit) return hit;
          }
        }
        try {
          const { data, error } = await sb.from('chapters').select('*').eq('id', id).maybeSingle();
          if (error) return null; return data;
        } catch (e) { return null; }
      }
      const chs = await this.chapters(id.replace(/-\d+$/, ''));
      return chs.find(c => c.id === id) || null;
    },
    async resolveChapter(id) {
      const ch = await this.chapterById(id);
      return ch ? { chapter: ch, subjectId: ch.subject_id } : null;
    },
    async questionById(id) {
      if (cloud) {
        if (!id || !/^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(String(id))) return null;
        /* بندوّر في الأسئلة المحمّلة قبل ما نطلب من السيرفر: شاشات المراجعة والتقييم
           كانت بتعمل طلب لكل سؤال، فتاخد ثواني */
        for (const k in CC.questions) {
          const hit = (CC.questions[k] || []).find(q => q.id === id);
          if (hit) return hit;
        }
        const { data, error } = await sb.from('questions').select('*').eq('id', id).maybeSingle();
        if (error) return null; return data;
      }
      return null;
    },
    async saveChapter(c) {
      const row = { subject_id: c.subject_id, number: c.number, title: c.title, pages_from: c.pages_from || null, pages_to: c.pages_to || null, explain: c.explain || [], points: c.points || [] };
      /* العناصر بتتحفظ بس لما تتبعت، عشان محرر الفصول القديم ما يمسحهاش */
      if (c.elements !== undefined) row.elements = c.elements || [];
      if (c.id) { const { error } = await sb.from('chapters').update(row).eq('id', c.id); if (error) throw error; this.invalidateContent(); return c.id; }
      const { data, error } = await sb.from('chapters').insert(row).select().single();
      if (error) throw error; this.invalidateContent(); return data.id;
    },
    async deleteChapter(id) { const { error } = await sb.from('chapters').delete().eq('id', id); if (error) throw error; this.invalidateContent(); },
    async saveQuestion(q) {
      const row = { chapter_id: q.chapter_id, type: q.type, prompt: q.prompt, options: q.options || [], answer: q.answer, points: q.points || 1, hint: q.hint || '', explanation: q.explanation || '', level: (window.EdaraLevels ? window.EdaraLevels.of(q) : (q.level || 'medium')) };
      if (q.sort != null) row.sort = q.sort;
      /* لو قاعدة البيانات لسه مفيهاش عمود level، بنحفظ باقي السؤال بدل ما الحفظ يفشل */
      const dropLevel = r => { const c = Object.assign({}, r); delete c.level; return c; };
      const isMissingLevel = e => /level/i.test((e && e.message) || '') && /column|schema/i.test((e && e.message) || '');
      if (q.id) {
        let { error } = await sb.from('questions').update(row).eq('id', q.id);
        if (error && isMissingLevel(error)) ({ error } = await sb.from('questions').update(dropLevel(row)).eq('id', q.id));
        if (error) throw error; this.invalidateContent(); return q.id;
      }
      if (row.sort == null) row.sort = 0;
      let { data, error } = await sb.from('questions').insert(row).select().single();
      if (error && isMissingLevel(error)) ({ data, error } = await sb.from('questions').insert(dropLevel(row)).select().single());
      if (error) throw error; this.invalidateContent(); return data.id;
    },
    async deleteQuestion(id) { const { error } = await sb.from('questions').delete().eq('id', id); if (error) throw error; this.invalidateContent(); },

    async importContent(rawPack) {
      if (!cloud) throw new Error('الاستيراد بيشتغل بعد ربط قاعدة البيانات');
      const pack = window.Edara.normalizePack ? window.Edara.normalizePack(rawPack) : rawPack;
      const log = { subjects: 0, chapters: 0, questions: 0 };
      const existingSubjects = await this.subjects();
      for (const [i, s] of (pack.subjects || []).entries()) {
        const prevSubj = existingSubjects.find(x => x.slug === s.slug);
        const subjId = await this.saveSubject({ id: prevSubj ? prevSubj.id : undefined, slug: s.slug, name: s.name, doctor: s.doctor, icon: s.icon, color: s.color, sort: s.sort != null ? s.sort : i, exam_questions: s.exam_questions, exam_minutes: s.exam_minutes });
        log.subjects++;
        const existing = await this.chapters(subjId);
        for (const ch of (s.chapters || [])) {
          const prev = existing.find(c => c.number === ch.number);
          const chapId = await this.saveChapter({
            id: prev ? prev.id : undefined, subject_id: subjId, number: ch.number, title: ch.title,
            pages_from: (ch.pages || [])[0], pages_to: (ch.pages || [])[1],
            explain: ch.explain || [], points: ch.points || [],
            elements: ch.elements && ch.elements.length ? ch.elements : undefined
          });
          log.chapters++;
          if (prev) { const old = await this.questions(chapId); for (const o of old) await this.deleteQuestion(o.id); }
          for (const [j, q] of (ch.questions || []).entries()) {
            await this.saveQuestion({ chapter_id: chapId, type: q.type, prompt: q.prompt, options: q.options || [], answer: q.answer, points: q.points || 1, hint: q.hint || '', explanation: q.explanation || '', level: q.level || 'medium', sort: j });
            log.questions++;
          }
        }
      }
      return log;
    }
  };

  function translateAuth(m) {
    const s = (m || '').toLowerCase();
    if (s.includes('invalid login')) return 'البريد أو كلمة المرور غلط';
    if (s.includes('already registered')) return 'البريد مسجل قبل كده، جرّب تسجيل الدخول';
    if (s.includes('password')) return 'كلمة المرور قصيرة، لازم ٦ حروف على الأقل';
    if (s.includes('email')) return 'صيغة البريد غير صحيحة';
    if (s.includes('fetch') || s.includes('network')) return 'مفيش اتصال بالإنترنت';
    return m || 'حصل خطأ، جرّب تاني';
  }
  /* تنفيذ العمليات الحقيقية على القاعدة (بتُستخدم مباشرة وللمزامنة بعد الأوفلاين) */
  DB._setProgressRemote = async function (chapterId, percent) {
    const st = stuNow();
    if (st) {
      const { error } = await sb.rpc('student_progress_set', { p_id: st.id, p_token: st.token, p_chapter: chapterId, p_percent: percent });
      if (error) throw error; return;
    }
    const { data: s } = await sb.auth.getUser();
    const { error } = await sb.from('progress').upsert({ user_id: s.user.id, chapter_id: chapterId, percent, updated_at: new Date().toISOString() });
    if (error) throw error;
  };
  DB._toggleFlagRemote = async function (questionId, on) {
    const st = stuNow();
    if (st) {
      const { error } = await sb.rpc('student_flag_set', { p_id: st.id, p_token: st.token, p_question: questionId, p_on: !!on });
      if (error) throw error; return;
    }
    const { data: s } = await sb.auth.getUser();
    if (on) { const { error } = await sb.from('flags').upsert({ user_id: s.user.id, question_id: questionId }); if (error) throw error; }
    else { const { error } = await sb.from('flags').delete().eq('user_id', s.user.id).eq('question_id', questionId); if (error) throw error; }
  };
  DB._saveAttemptRemote = async function (a) {
    const st = stuNow();
    if (st) {
      const { data, error } = await sb.rpc('student_attempt_save', { p_id: st.id, p_token: st.token, p_row: a });
      if (error) throw error;
      return data;
    }
    const { data: s } = await sb.auth.getUser();
    const row = Object.assign({ user_id: s.user.id }, a);
    const { data, error } = await sb.from('attempts').insert(row).select().single();
    if (error) throw error;
    try {
      const akey = uk('edara_attempts_v1');
      const list = JSON.parse(localStorage.getItem(akey) || '[]');
      localStorage.setItem(akey, JSON.stringify(list.filter(x => x.id !== data.id).slice(0, 200)));
    } catch (e) { }
    return data;
  };
  /* ---------------- خطة المذاكرة من تاريخ الامتحان ---------------- */
  const PLAN_KEY = 'edara_plans_v1';
  function plansLocal() { try { return JSON.parse(localStorage.getItem(PLAN_KEY) || '{}'); } catch (e) { return {}; } }
  DB.plans = async function () {
    if (cloud && !offlineNow()) {
      const st0 = stuNow();
      if (st0) {
        try {
          const { data, error } = await sb.rpc('student_plans', { p_id: st0.id, p_token: st0.token });
          if (error) throw error;
          const m = {}; (data || []).forEach(r => { m[r.subject_id] = r.exam_date; });
          try { localStorage.setItem(PLAN_KEY, JSON.stringify(m)); } catch (e) { }
          return m;
        } catch (e) { return plansLocal(); }
      }
      try {
        const { data, error } = await sb.from('plans').select('subject_id,exam_date');
        if (error) throw error;
        const m = {}; (data || []).forEach(r => { m[r.subject_id] = r.exam_date; });
        try { localStorage.setItem(PLAN_KEY, JSON.stringify(m)); } catch (e) { }
        return m;
      } catch (e) { return plansLocal(); }
    }
    return plansLocal();
  };
  DB.savePlan = async function (subjectId, date) {
    const m = plansLocal();
    if (date) m[subjectId] = date; else delete m[subjectId];
    try { localStorage.setItem(PLAN_KEY, JSON.stringify(m)); } catch (e) { }
    if (!cloud) return;
    const stp = stuNow();
    if (stp) {
      const { error } = await sb.rpc('student_plan_set', { p_id: stp.id, p_token: stp.token, p_subject: subjectId, p_date: date || null });
      if (error) throw error;
      return;
    }
    const { data: u } = await sb.auth.getUser();
    const uid = u.user.id;
    if (date) { const { error } = await sb.from('plans').upsert({ user_id: uid, subject_id: subjectId, exam_date: date }, { onConflict: 'user_id,subject_id' }); if (error) throw error; }
    else { const { error } = await sb.from('plans').delete().eq('user_id', uid).eq('subject_id', subjectId); if (error) throw error; }
  };

  /* ---------------- ملاحظات وتظليل لكل فصل ---------------- */
  const NOTE_KEY = 'edara_notes_v1';
  function notesLocal() { try { return JSON.parse(localStorage.getItem(NOTE_KEY) || '{}'); } catch (e) { return {}; } }
  DB.chapterNote = async function (chapterId) {
    const local = notesLocal()[chapterId] || null;
    if (cloud && !offlineNow()) {
      const st = stuNow();
      if (st) {
        try {
          const { data, error } = await sb.rpc('student_note', { p_id: st.id, p_token: st.token, p_chapter: chapterId });
          if (error) throw error;
          if (data) {
            const all = notesLocal();
            all[chapterId] = { body: data.body || '', highlights: data.highlights || [] };
            try { localStorage.setItem(NOTE_KEY, JSON.stringify(all)); } catch (e) { }
            return all[chapterId];
          }
          return local || { body: '', highlights: [] };
        } catch (e) { return local || { body: '', highlights: [] }; }
      }
      try {
        const { data, error } = await sb.from('notes').select('body,highlights').eq('chapter_id', chapterId).maybeSingle();
        if (error) throw error;
        if (data) {
          const all = notesLocal();
          all[chapterId] = { body: data.body || '', highlights: data.highlights || [] };
          try { localStorage.setItem(NOTE_KEY, JSON.stringify(all)); } catch (e) { }
          return all[chapterId];
        }
      } catch (e) { }
    }
    return local || { body: '', highlights: [] };
  };
  DB.saveChapterNote = async function (chapterId, body, highlights) {
    const all = notesLocal();
    all[chapterId] = { body: body || '', highlights: highlights || [] };
    try { localStorage.setItem(NOTE_KEY, JSON.stringify(all)); } catch (e) { }
    if (!cloud) return;
    const st = stuNow();
    if (st) {
      const { error } = await sb.rpc('student_note_save', { p_id: st.id, p_token: st.token, p_chapter: chapterId, p_body: body || '', p_highlights: highlights || [] });
      if (error) throw error;
      return;
    }
    const { data: u } = await sb.auth.getUser();
    const { error } = await sb.from('notes').upsert({
      user_id: u.user.id, chapter_id: chapterId, body: body || '',
      highlights: highlights || [], updated_at: new Date().toISOString()
    }, { onConflict: 'user_id,chapter_id' });
    if (error) throw error;
  };
  DB.updateAttempt = async function (id, patch) {
    if (cloud) {
      const st = stuNow();
      if (st) {
        const { data, error } = await sb.rpc('student_attempt_update', { p_id: st.id, p_token: st.token, p_attempt: id, p_patch: patch });
        if (error) throw error;
        return data;
      }
      const { data, error } = await sb.from('attempts').update(patch).eq('id', id).select().single();
      if (error) throw error;
      return data;
    }
    const d = demo();
    const row = d.attempts.find(x => x.id === id);
    if (row) { Object.assign(row, patch); writeDemo(d); }
    return row;
  };

  if (typeof window !== 'undefined') {
    window.addEventListener('online', () => { DB.flushOps().catch(() => { }); });
    setTimeout(() => { if (online()) DB.flushOps().catch(() => { }); }, 4000);
  }

  window.Edara = { DB, CFG, offline: offlineNow };
})();

;
/* تحويل ملف المحتوى (صيغة فريق المحتوى) للصيغة الداخلية */
(function () {
  const ORD = ['الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس', 'السابع', 'الثامن', 'التاسع', 'العاشر'];
  const ICONS = ['book', 'globe', 'school', 'brain', 'compass', 'cap', 'file'];
  const COLORS = ['blue', 'purple', 'amber', 'green', 'pink', 'teal'];

  function parsePages(v) {
    if (Array.isArray(v)) return v;
    if (!v) return [];
    const nums = String(v).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).match(/\d+/g);
    return nums ? nums.slice(0, 2).map(Number) : [];
  }
  function splitSummary(text) {
    if (!text) return [];
    const sentences = String(text).split(/(?<=[.؟!])\s+/).map(s => s.trim()).filter(Boolean);
    const chunks = [];
    for (let i = 0; i < sentences.length; i += 3) chunks.push(sentences.slice(i, i + 3).join(' '));
    return chunks.map((p, i) => ({
      heading: 'القسم ' + (ORD[i] || (i + 1)) + ' من الفصل',
      pages: '', minutes: Math.max(2, Math.round(p.split(/\s+/).length / 90)),
      paragraphs: [p], key_idea: '', terms: []
    }));
  }
  const ORDMAP = { 'الأول': 1, 'الاول': 1, 'الثاني': 2, 'الثالث': 3, 'الرابع': 4, 'الخامس': 5, 'السادس': 6, 'السابع': 7, 'الثامن': 8, 'التاسع': 9, 'العاشر': 10 };
  function chapterNumber(title, fallback) {
    const t = String(title || '');
    const m = t.match(/الفصل\s+(?:ال)?([^\s:،]+)/);
    if (m) {
      const w = m[1];
      if (ORDMAP[w]) return ORDMAP[w];
      if (ORDMAP['ال' + w]) return ORDMAP['ال' + w];
      const n = w.replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
      if (/^\d+$/.test(n)) return Number(n);
    }
    return fallback;
  }

  function norm(pack) {
    const subs = pack.subject ? [pack.subject] : (pack.subjects || []);
    return {
      subjects: subs.map((s, i) => ({
        slug: s.slug || ('subject-' + (i + 1)),
        name: s.title || s.name || '',
        doctor: s.doctor || '',
        icon: s.icon || ICONS[i % ICONS.length],
        color: s.color || COLORS[i % COLORS.length],
        sort: s.sort != null ? s.sort : i,
        exam_questions: s.exam_questions || 40,
        exam_minutes: s.exam_minutes || 60,
        chapters: (s.chapters || []).map((c, j) => ({
          number: c.number || chapterNumber(c.title || c.name, j + 1),
          title: c.title || c.name || ('الفصل ' + (j + 1)),
          pages: parsePages(c.pages),
          explain: (c.explain && c.explain.length) ? c.explain : splitSummary(c.summary || ''),
          elements: (c.elements || []).map(e => ({
            term: e.term || e.title || '',
            definition: e.definition || e.def || '',
            explanation: e.explanation || e.body || '',
            example: e.example || ''
          })),
          points: (c.points && c.points.length) ? c.points
            : (c.keyPoints || []).map(k => (typeof k === 'string' ? { title: '', body: k } : k)),
          questions: (c.questions || []).map(q => ({
            type: q.type, prompt: q.prompt || '', options: q.options || [],
            answer: q.answer, points: q.points || (q.type === 'essay' ? 3 : 1),
            hint: q.hint || '', explanation: q.explanation || '',
            level: (window.EdaraLevels ? window.EdaraLevels.of(q) : (q.level || 'medium'))
          }))
        }))
      }))
    };
  }
  window.Edara = window.Edara || {};
  window.Edara.normalizePack = norm;
  window.Edara.levels = window.EdaraLevels;
})();

;
/* إضافات طبقة البيانات: الأخطاء (المراجعة التلقائية) والبحث */
(function () {
  const { DB } = window.Edara;
  const cloud = DB.mode === 'cloud';
  const sb = DB.client;
  const KEY = 'edara.demo.v1';
  const rd = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } };
  const wr = d => localStorage.setItem(KEY, JSON.stringify(d));
  const nowISO = () => new Date().toISOString();
  const plusDays = n => new Date(Date.now() + n * 86400000).toISOString();

  DB.mistakes = async function () {
    /* آخر نتيجة ناجحة بنحفظها، عشان شاشة الاختبارات تفتح أوفلاين من غير ما تقع */
    const mk = 'edara_mistakes_v1';
    const cached = () => { try { return JSON.parse(localStorage.getItem(mk) || '[]'); } catch (e) { return []; } };
    if (cloud) {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return cached();
      try {
        const st = DB.studentSession ? DB.studentSession() : null;
        let rows = [];
        if (st) {
          const { data, error } = await sb.rpc('student_mistakes', { p_id: st.id, p_token: st.token });
          if (error) throw error; rows = data || [];
        } else {
          const { data: me } = await sb.auth.getUser();
          if (!me || !me.user) return [];
          const { data, error } = await sb.from('mistakes').select('question_id,due_at,streak').eq('user_id', me.user.id);
          if (error) throw error; rows = data || [];
        }
        try { localStorage.setItem(mk, JSON.stringify(rows)); } catch (e) { }
        return rows;
      } catch (e) { return cached(); }
    }
    const d = rd(); return d.mistakes || [];
  };

  DB.recordMistakes = async function (wrongIds, rightIds) {
    if (cloud) {
      const st = DB.studentSession ? DB.studentSession() : null;
      if (st) {
        const { error } = await sb.rpc('student_mistakes_sync', { p_id: st.id, p_token: st.token, p_wrong: wrongIds || [], p_right: rightIds || [] });
        if (error) throw error;
        return;
      }
      const { data: u } = await sb.auth.getUser();
      const uid = u.user.id;
      const { data: cur } = await sb.from('mistakes').select('question_id,streak').eq('user_id', uid);
      const map = {}; (cur || []).forEach(r => map[r.question_id] = r.streak);
      for (const qid of wrongIds) {
        await sb.from('mistakes').upsert({ user_id: uid, question_id: qid, due_at: plusDays(1), streak: 0 });
      }
      for (const qid of rightIds) {
        if (map[qid] == null) continue;
        const st = (map[qid] || 0) + 1;
        const gap = st === 1 ? 3 : st === 2 ? 7 : 0;
        if (!gap) await sb.from('mistakes').delete().eq('user_id', uid).eq('question_id', qid);
        else await sb.from('mistakes').upsert({ user_id: uid, question_id: qid, due_at: plusDays(gap), streak: st });
      }
      return;
    }
    const d = rd(); d.mistakes = d.mistakes || [];
    const byQ = {}; d.mistakes.forEach(m => byQ[m.question_id] = m);
    wrongIds.forEach(qid => { byQ[qid] = { question_id: qid, due_at: plusDays(1), streak: 0 }; });
    rightIds.forEach(qid => {
      const m = byQ[qid]; if (!m) return;
      const st = (m.streak || 0) + 1;
      const gap = st === 1 ? 3 : st === 2 ? 7 : 0;
      if (!gap) delete byQ[qid]; else byQ[qid] = { question_id: qid, due_at: plusDays(gap), streak: st };
    });
    d.mistakes = Object.values(byQ); wr(d);
  };

  let SEARCH_CACHE = null;
  DB.searchIndex = async function () {
    if (SEARCH_CACHE) return SEARCH_CACHE;
    try {
      const raw = sessionStorage.getItem('edara_search_idx_v1');
      if (raw) { SEARCH_CACHE = JSON.parse(raw); return SEARCH_CACHE; }
    } catch (e) { }
    const subs = await DB.subjects();
    const out = [];
    const chapterLists = await Promise.all(subs.map(s => (DB.chapterBody ? DB.chapterBody(s.id) : DB.chapters(s.id)).catch(() => [])));
    const qLists = await Promise.all(chapterLists.map(list => Promise.all(list.map(c => DB.questions(c.id).catch(() => [])))));
    for (const [si, s] of subs.entries()) {
      out.push({ kind: 'subject', subjectId: s.id, subjectName: s.name, title: s.name, text: s.doctor, href: '#/subject/' + s.id });
      const chs = chapterLists[si];
      for (const [ci, c] of chs.entries()) {
        const body = (c.explain || []).map(x => (x.heading || '') + ' ' + (x.paragraphs || []).join(' ') + ' ' + (x.key_idea || '')).join(' ');
        out.push({ kind: 'chapter', subjectId: s.id, subjectName: s.name, chapterId: c.id, title: c.title, text: body, href: '#/chapter/' + c.id });
        const pts = (c.points || []).map(p => (p.title || '') + ' ' + (p.body || '')).join(' ');
        if (pts) out.push({ kind: 'point', subjectId: s.id, subjectName: s.name, chapterId: c.id, title: 'أهم نقاط ' + c.title, text: pts, href: '#/chapter/' + c.id + '/points' });
        const qs = qLists[si][ci] || [];
        for (const q of qs) { if (q.active === false) continue; out.push({ kind: 'question', subjectId: s.id, subjectName: s.name, chapterId: c.id, title: q.prompt, text: (q.options || []).join(' '), href: '#/chapter/' + c.id + '/questions' }); }
      }
    }
    SEARCH_CACHE = out;
    try { sessionStorage.setItem('edara_search_idx_v1', JSON.stringify(out)); } catch (e) { }
    return out;
  };
})();

;
/* التطبيق: المسارات وشاشات الطالب */
(function () {
  const { DB, CFG } = window.Edara;
  const root = document.getElementById('app');
  const AR = '٠١٢٣٤٥٦٧٨٩';
  const ar = x => String(x).replace(/[0-9]/g, d => AR[+d]);
  const pct = x => ar(Math.round(x)) + '٪';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const bold = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
  const now = () => new Date();

  const S = { user: null, profile: null, subjects: [], progress: {}, attempts: [], flags: new Set(), counts: {}, quiz: null };

  /* ---------- تثبيت التطبيق على شاشة الهاتف ---------- */
  let installEvt = null, installReadyCb = null;
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; if (installReadyCb) installReadyCb(); });
  window.addEventListener('appinstalled', () => { installEvt = null; if (installReadyCb) installReadyCb(); });
  window.EdaraInstall = {
    canInstall: () => !!installEvt,
    onReady: cb => { installReadyCb = cb; },
    installed: () => (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true,
    async prompt() {
      if (!installEvt) return false;
      installEvt.prompt();
      const r = await installEvt.userChoice;
      installEvt = null;
      return !!(r && r.outcome === 'accepted');
    }
  };

  /* ---------- نسخة التطبيق والتحديث ---------- */
  window.EdaraUpdate = {
    build() {
      const c = window.Edara.CFG || {};
      return { id: c.build || '؟', time: c.buildTime || '؟' };
    },
    /* بيدوّر على نسخة أحدث على السيرفر: بيقرأ رقم النسخة من sw.js (ملف صغير)
       وبيقارنه بالرقم اللي التطبيق اتحمّل بيه. لو الشبكة مش متاحة بيقول إنه مش عارف. */
    /* أحدث رقم نسخة منشور على السيرفر (بنقراه من sw.js اللي بيتغير مع كل نسخة) */
    async latestBuild() {
      const r = await fetch('sw.js?t=' + Date.now(), { cache: 'no-store' });
      if (!r || !r.ok) throw new Error('http');
      const txt = await r.text();
      const m = txt.match(/edara-([a-z0-9]+)/i);
      if (!m) throw new Error('parse');
      return m[1];
    },
    async check() {
      const cur = (window.Edara.CFG || {}).build || '';
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return { state: 'unknown', current: cur, why: 'offline' };
      try {
        const b = await this.latestBuild();
        return b === cur ? { state: 'current', build: cur } : { state: 'newer', build: b, current: cur };
      } catch (e) { return { state: 'unknown', current: cur, why: e.message || 'network' }; }
    },
    /* بيتأكد إن السيرفر بقى بيقدّم النسخة الجديدة فعلاً، عشان الـ reload ميرجعش للقديمة */
    async freshShell(build) {
      for (let i = 0; i < 10; i++) {
        try {
          const r = await fetch('index.html?t=' + Date.now() + '&b=' + i, { cache: 'no-store' });
          const j = await fetch('app-core.js?t=' + Date.now() + '&b=' + i, { cache: 'no-store' });
          if (r && r.ok && j && j.ok) {
            const html = await r.text();
            const core = await j.text();
            const coreBuild = (core.match(/build:\s*'([a-z0-9]+)'/) || [])[1];
            if (!build || (html.indexOf(build) !== -1 && coreBuild === build)) return true;
          }
        } catch (e) { }
        await new Promise(res => setTimeout(res, 3000));
      }
      return false;
    },
    async reset() {
      // بنمسح النسخة المحفوظة والكاش، ونسيب تسجيل الدخول وأي إجابة لسه ما اترفعتش
      try { await DB.flushOps(); } catch (e) { }
      try {
        if ('serviceWorker' in navigator) {
          const regs = await navigator.serviceWorker.getRegistrations();
          await Promise.all(regs.map(r => r.unregister()));
        }
      } catch (e) { }
      try { if (window.caches) { const ks = await caches.keys(); await Promise.all(ks.map(k => caches.delete(k))); } } catch (e) { }
      try { Object.keys(localStorage).forEach(k => { if (k.indexOf('edara_c_') === 0 || k === 'edara_content_v1') localStorage.removeItem(k); }); } catch (e) { }
      try { Object.keys(sessionStorage).forEach(k => { if (k.indexOf('sb-') !== 0 && k !== 'edara_live') sessionStorage.removeItem(k); }); } catch (e) { }
      let target = '';
      try { target = await this.latestBuild(); } catch (e) { }
      const ready = await this.freshShell(target);
      if (!ready) return false;
      location.replace(location.pathname + '?v=' + Date.now());
      return true;
    }
  };
  /* لو الـ HTML اللي اتحمّل أحدث من ملفات الكود (نشر ناقص)، بنصلّح نفسنا مرة واحدة */
  try {
    const metaId = (((document.querySelector('meta[name=edara-build]') || {}).content || '').split(' ')[0] || '').trim();
    const curId = (window.Edara.CFG || {}).build || '';
    if (metaId && curId && metaId !== curId && !sessionStorage.getItem('edara_selfheal')) {
      sessionStorage.setItem('edara_selfheal', '1');
      setTimeout(function () { try { window.EdaraUpdate.reset().catch(function () { }); } catch (e) { } }, 1500);
    }
  } catch (e) { }

  /* كل فتحة: بنجدد نسخة index.html المحفوظة في كاش المتصفح في الخلفية،
     عشان أول ما تفتح التطبيق تاني تلاقي أحدث نسخة من غير ما تدوس حاجة */
  try {
    if (typeof navigator === 'undefined' || navigator.onLine !== false) {
      setTimeout(function () {
        try { fetch('index.html?warm=' + Date.now(), { cache: 'reload' }).catch(function () { }); } catch (e) { }
      }, 2500);
    }
  } catch (e) { }

  /* أجهزة ضعيفة: نقلل الحركة والانتقالات عشان الشاشة تفتح بسرعة */
  try {
    const weak = (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4) ||
      (navigator.deviceMemory && navigator.deviceMemory <= 4) ||
      (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    if (weak) document.documentElement.classList.add('lite');
  } catch (e) { }

  /* ---------- أيقونات ---------- */
  const I = {
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M9.5 21v-6h5v6"/></svg>',
    layers: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 3 3 8l9 5 9-5-9-5Z"/><path d="m3 13 9 5 9-5"/></svg>',
    edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L20 8l-4-4L4 16v4Z"/><path d="m14 6 4 4"/></svg>',
    chart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 20V6"/><path d="M4 20h16"/><rect x="7" y="12" width="3" height="5" rx="1"/><rect x="12" y="8" width="3" height="9" rx="1"/><rect x="17" y="14" width="3" height="3" rx="1"/></svg>',
    book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H19v15H6.5A2.5 2.5 0 0 0 4 20.5v-15Z"/><path d="M19 18v3H6.5A2.5 2.5 0 0 1 4 18.5"/></svg>',
    globe: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 2.5 15.4 0 18-2.5-2.6-2.5-15.4 0-18Z"/></svg>',
    school: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M3 10 12 4l9 6"/><path d="M5 10v10h14V10"/><path d="M9 20v-5h6v5"/><path d="M12 4v6"/></svg>',
    brain: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M9 4a3 3 0 0 0-3 3 3 3 0 0 0-1 5.8V16a3 3 0 0 0 4 2.8V4.5A2 2 0 0 0 9 4Z"/><path d="M15 4a3 3 0 0 1 3 3 3 3 0 0 1 1 5.8V16a3 3 0 0 1-4 2.8V4.5A2 2 0 0 1 15 4Z"/></svg>',
    compass: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5 5-2Z"/></svg>',
    cap: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M2 9l10-4 10 4-10 4L2 9Z"/><path d="M6 11v5c0 1.5 3 3 6 3s6-1.5 6-3v-5"/></svg>',
    file: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M6 3h7l5 5v13H6V3Z"/><path d="M13 3v5h5"/><path d="M9 13h6M9 17h4"/></svg>',
    users: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5"/><path d="M16 5.2A3.2 3.2 0 0 1 16 11"/><path d="M18 14.8c2 .8 3 2.6 3 5.2"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m5 13 4 4L19 7"/></svg>',
    bell: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 9.5a6 6 0 1 1 12 0c0 4 1.2 5.2 1.7 5.8H4.3c.5-.6 1.7-1.8 1.7-5.8"/><path d="M9.8 18.5a2.4 2.4 0 0 0 4.4 0"/></svg>',
    trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 7h16M9 7V4.5h6V7M6.5 7l.9 12.5h9.2L17.5 7"/><path d="M10 11v6M14 11v6"/></svg>',
    x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12H4"/><path d="m10 6-6 6 6 6"/></svg>',
    chev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 6-6 6 6 6"/></svg>',
    clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5.5l3.5 2"/></svg>',
    flag: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M6 21V4"/><path d="M6 4h10l-2 4 2 4H6"/></svg>',
    lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="4.5" y="10" width="15" height="10.5" rx="2.5"/><path d="M8 10V7.5a4 4 0 0 1 8 0V10"/></svg>',
    user: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="8" r="3.5"/><path d="M5 20c0-3.6 3.1-6 7-6s7 2.4 7 6"/></svg>',
    bulb: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M9 17h6"/><path d="M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.5.4.8 1 .8 1.6V17h5.4v-1.5c0-.6.3-1.2.8-1.6A6 6 0 0 0 12 3Z"/></svg>',
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.6-3.6"/></svg>',
    share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="2.6"/><circle cx="6" cy="12" r="2.6"/><circle cx="18" cy="19" r="2.6"/><path d="m8.4 10.8 7.2-4.2M8.4 13.2l7.2 4.2"/></svg>',
    eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3.2"/></svg>',
    eyeoff: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3l18 18"/><path d="M10.6 6c.5-.1.9-.1 1.4-.1 6 0 9.5 6.1 9.5 6.1a17 17 0 0 1-2.4 3.3"/><path d="M6.3 7.9A16.6 16.6 0 0 0 2.5 12S6 18.1 12 18.1c1.5 0 2.8-.4 4-1"/><path d="M9.9 10a3.2 3.2 0 0 0 4.4 4.4"/></svg>',
    download: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v10"/><path d="m8 11 4 4 4-4"/><path d="M5 19h14"/></svg>',
    info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><circle cx="12" cy="8" r="0.9" fill="currentColor" stroke="none"/></svg>',
    logout: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3"/><path d="M10 8 6 12l4 4"/><path d="M6 12h9"/></svg>'
  };
  const ICONS = { book: I.book, globe: I.globe, school: I.school, brain: I.brain, compass: I.compass, cap: I.cap, file: I.file };

  /* ---------- أدوات ---------- */
  function toast(msg) {
    const t = document.createElement('div');
    t.className = 'toast'; t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 2600);
  }
  function go(hash) { if (location.hash === hash) route(); else location.hash = hash; }
  function num(x) { return Number(x) || 0; }
  function fmtDate(iso) {
    if (!iso) return '';
    const d = new Date(iso), today = new Date();
    const diff = Math.floor((today - d) / 86400000);
    if (diff === 0) return 'النهاردة ' + ar(String(d.getHours()).padStart(2, '0')) + ':' + ar(String(d.getMinutes()).padStart(2, '0'));
    if (diff === 1) return 'امبارح';
    if (diff < 7) return 'من ' + ar(diff) + ' أيام';
    return ar(d.getDate()) + '/' + ar(d.getMonth() + 1) + '/' + ar(d.getFullYear());
  }
  function mmss(sec) {
    sec = Math.max(0, Math.round(sec));
    return ar(String(Math.floor(sec / 60)).padStart(2, '0')) + ':' + ar(String(sec % 60).padStart(2, '0'));
  }
  function donut(p, size, color) {
    const r = 34, c = 2 * Math.PI * r, off = c * (1 - Math.min(100, Math.max(0, p)) / 100);
    const cls = size === 'lg' ? 'donut lg' : size === 'sm' ? 'donut sm' : 'donut';
    return '<div class="' + cls + '"><svg viewBox="0 0 80 80" width="100%" height="100%">' +
      '<circle cx="40" cy="40" r="34" fill="none" stroke="#e9ecf7" stroke-width="9"/>' +
      '<circle cx="40" cy="40" r="34" fill="none" stroke="' + (color || '#4f46e5') + '" stroke-width="9" stroke-linecap="round" stroke-dasharray="' + c.toFixed(1) + '" stroke-dashoffset="' + off.toFixed(1) + '"/></svg>' +
      '<div class="val">' + pct(p) + '</div></div>';
  }

  /* ---------- حساب التقدم ---------- */
  /* نسبة المحاولة والدرجة من نفس المقام. المقالي بيتضاف للدرجة بعد التصحيح،
     فلو حسبنا النسبة على درجات الاختيار بس تطلع أكبر من ١٠٠٪ (كانت بتطلع ١٣٣٪). */
  function attemptScore(a) {
    a = a || {};
    const bd = a.breakdown || {};
    const objP = (bd.mcq ? Number(bd.mcq.p) || 0 : 0) + (bd.tf ? Number(bd.tf.p) || 0 : 0);
    const essayP = bd.essay ? Number(bd.essay.p) || 0 : 0;
    const score = Number(a.score) || 0;
    if (!objP && !essayP) {
      const t = Number(a.total) || 0;
      return { p: t ? Math.max(0, Math.min(100, Math.round((score / t) * 100))) : 0, earned: score, denom: t, totalP: t, objP: 0, essayP: 0, graded: true };
    }
    const graded = essayP > 0 && !(bd.essay && Number(bd.essay.pending) > 0);
    const denom = graded ? objP + essayP : objP;
    const earned = graded ? Math.min(score, objP + essayP) : Math.min(score, objP);
    const p = denom ? Math.max(0, Math.min(100, Math.round((earned / denom) * 100))) : 0;
    return { p: p, earned: earned, denom: denom, totalP: objP + essayP, objP: objP, essayP: essayP, graded: graded };
  }
  function bestAttemptByChapter() {
    const m = {};
    S.attempts.forEach(a => { if (a.chapter_id) { const p = attemptScore(a).p; m[a.chapter_id] = Math.max(m[a.chapter_id] || 0, p); } });
    return m;
  }
  function copyText(txt, btn) {
    const done = () => { if (btn) { const old = btn.textContent; btn.textContent = 'اتنسخت'; setTimeout(() => { btn.textContent = old; }, 1600); } };
    const fallback = () => {
      const t = document.createElement('textarea');
      t.value = txt; t.style.position = 'fixed'; t.style.opacity = '0';
      document.body.appendChild(t); t.select();
      try { document.execCommand('copy'); done(); } catch (e) { toast('انسخها بنفسك: ' + txt); }
      t.remove();
    };
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(txt).then(done).catch(fallback); return; }
    } catch (e) { }
    fallback();
  }
  function chapterPct(ch, best) {
    const read = num(S.progress[ch.id]);
    const att = best ? (best[ch.id] || 0) : 0;
    return Math.round(Math.max(read, att));
  }
  function subjectStats(subjectId, chapters, best) {
    if (!chapters.length) return { pct: 0, done: 0, total: 0 };
    let sum = 0, done = 0;
    chapters.forEach(ch => { const p = chapterPct(ch, best); sum += p; if (p >= 80) done++; });
    return { pct: Math.round(sum / chapters.length), done, total: chapters.length };
  }
  function diplomaPct(perSubject) {
    const vals = Object.values(perSubject);
    if (!vals.length) return 0;
    return Math.round(vals.reduce((a, b) => a + b, 0) / vals.length);
  }
  function streak() {
    const days = new Set(S.attempts.map(a => (a.created_at || '').slice(0, 10)).filter(Boolean));
    let n = 0, d = new Date();
    for (;;) {
      const k = d.toISOString().slice(0, 10);
      if (days.has(k)) { n++; d.setDate(d.getDate() - 1); }
      else if (n === 0 && days.size) { d.setDate(d.getDate() - 1); if (!days.has(d.toISOString().slice(0, 10))) break; }
      else break;
    }
    return n;
  }

  window.EdaraUI = { S, I, ICONS, ar, pct, esc, bold, toast, go, donut, num, fmtDate, mmss, chapterPct, subjectStats, diplomaPct, streak, bestAttemptByChapter, attemptScore, copyText, root };
  window.Edara.router = { go, route: null };
})();

  /* ---------- شريط حالة الشبكة: بيقول بصراحة لما الجهاز يبقى أوفلاين ---------- */
  (function () {
    function paint() {
      var bar = document.getElementById('netBar');
      if (!bar) return;
      var off = (typeof navigator !== 'undefined' && navigator.onLine === false);
      bar.hidden = !off;
      try { document.documentElement.classList.toggle('is-offline', off); } catch (e) { }
    }
    window.addEventListener('online', paint);
    window.addEventListener('offline', paint);
    document.addEventListener('DOMContentLoaded', paint);
    window.addEventListener('load', paint);
    setTimeout(paint, 800);
    window.EdaraNetPaint = paint;
  })();
