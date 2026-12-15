/* تفريغ تسجيل المحاضرة: ضغط الصوت في المتصفح + Gemini Transcribe 1
   المفتاح بيتخزن في متصفح المالك بس (localStorage)، ومبيتبعتش لأي مكان غير جوجل. */
(function () {
  const KEY_STORE = 'edara_tr_key';
  const BASE = 'https://generativelanguage.googleapis.com';
  const MODEL = 'gemini-transcribe-1';
  const FALLBACK_MODEL = 'gemini-3.5-flash-lite';
  const SECTIONS_MODEL = 'gemini-3.5-flash-lite';
  const MIME = 'audio/mpeg';
  const SR = 16000;              /* 16 كيلو هرتز */
  const KBPS = 24;               /* مونو 24 كيلوبت — التسجيل الطويل يفضل صغير */
  const TIMEOUT_MS = 90000;      /* مهلة لكل طلب على حدة */
  const CHUNK = 8388608;         /* الرفع المجزأ لازم يكون مضاعف ٨ ميجا */
  /* المحرك الأساسي بياخد ٦ محاولات قبل أي تفكير في البديل: 2+5+10+20+30 ث انتظار */
  const RETRY_DELAYS = [2000, 5000, 10000, 20000, 30000];
  const TOTAL_BUDGET_MS = 360000; /* سقف ٦ دقايق للتفريغ كله عشان مايفضلش معلق */
  const FALLBACK_MODEL_CACHE = 'edara_tr_fbmodel_v1';
  const STAGE_AR = {
    'upload-start': 'رفع التسجيل',
    'upload-chunk': 'رفع التسجيل',
    'interactions': 'التفريغ',
    'sections': 'تقسيم الأقسام',
    'fallback': 'التفريغ البديل'
  };

  let baseOverride = null; /* للاختبار بس */

  function getKey() { try { return (localStorage.getItem(KEY_STORE) || '').trim(); } catch (e) { return ''; } }
  function setKey(k) {
    try { if (k) localStorage.setItem(KEY_STORE, String(k).trim()); else localStorage.removeItem(KEY_STORE); } catch (e) { }
  }
  function maskKey(k) { k = k || getKey(); return k ? '••••••••' + k.slice(-4) : ''; }
  function err(kind, msg) { const e = new Error(msg); e.kind = kind; return e; }
  function api(path) { return (baseOverride || BASE) + path; }
  function clip(s, n) { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > (n || 160) ? s.slice(0, n || 160) + '…' : s; }

  /* الصوت بيتفك، بيتحول 16 كيلو مونو، وبيتضغط MP3 جوه المتصفح */
  async function compress(file, onStage) {
    if (onStage) onStage('بفك الملف الصوتي…');
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) throw new Error('المتصفح ده مش بيدعم معالجة الصوت');
    const buf = await file.arrayBuffer();
    const ac = new AC();
    let audio;
    try { audio = await ac.decodeAudioData(buf.slice(0)); }
    catch (e) { try { ac.close(); } catch (_) { } throw new Error('الملف الصوتي مش مقروء. جرّب MP3 أو M4A أو WAV.'); }
    try { ac.close(); } catch (_) { }
    if (onStage) onStage('بحوّله 16 كيلو مونو…');
    const len = Math.max(SR, Math.ceil(audio.duration * SR));
    const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    const off = new OAC(1, len, SR);
    const src = off.createBufferSource();
    src.buffer = audio; src.connect(off.destination); src.start();
    const rendered = await off.startRendering();
    if (onStage) onStage('بضغط التسجيل…');
    const pcm = rendered.getChannelData(0);
    const samples = new Int16Array(pcm.length);
    for (let i = 0; i < pcm.length; i++) {
      const s = Math.max(-1, Math.min(1, pcm[i]));
      samples[i] = s < 0 ? s * 0x8000 : s * 0x7FFF;
    }
    if (typeof lamejs === 'undefined') throw new Error('مش لاقي مشغّل الضغط (lame)');
    const enc = new lamejs.Mp3Encoder(1, SR, KBPS);
    const blocks = [];
    const CH = 1152;
    for (let i = 0; i < samples.length; i += CH) {
      const b = enc.encodeBuffer(samples.subarray(i, Math.min(i + CH, samples.length)));
      if (b.length) blocks.push(new Uint8Array(b));
    }
    const tail = enc.flush();
    if (tail.length) blocks.push(new Uint8Array(tail));
    let total = 0;
    for (let i = 0; i < blocks.length; i++) total += blocks[i].length;
    const out = new Uint8Array(total);
    let at = 0;
    for (let i = 0; i < blocks.length; i++) { out.set(blocks[i], at); at += blocks[i].length; }
    return { bytes: out, seconds: audio.duration, sampleRate: SR };
  }

  function mapError(status, payload, label) {
    const obj = Array.isArray(payload) ? payload[0] : payload;
    const er = (obj && obj.error) || {};
    const text = String(er.message || '');
    const reason = ((er.details || [])[0] || {}).reason || '';
    const stage = STAGE_AR[label] || 'الطلب';
    const head = 'خطأ ' + status + ' من جوجل في ' + stage + ' — ';
    const g = text ? ' · رد جوجل: «' + clip(text) + '»' : '';
    if (status === 400 && (/API key not valid/i.test(text) || reason === 'API_KEY_INVALID'))
      return err('key', head + 'المفتاح مش صحيح. راجع المفتاح من AI Studio والصقه تاني.' + g);
    if (status === 401 || status === 403)
      return err('key', head + 'المفتاح مرفوض (' + (er.status || 'PERMISSION_DENIED') + '). اتأكد إنه مفتاح Gemini API وشغال ومفيهوش قيود على الدومين.' + g);
    if (status === 429)
      return err('quota', head + 'وصلت لحد الاستخدام المجاني دلوقتي. جرّب بعد شوية أو بكرة.' + g);
    if (status === 413 || /too large|Request payload size/i.test(text))
      return err('large', head + 'التسجيل كبير على الرفع المباشر. قسّمه لجزئين وفرّغ كل جزء.' + g);
    if (status === 404)
      return err('other', head + 'المسار أو الموديل مش موجود.' + g);
    if (status >= 500)
      return err('server', head + 'سيرفر جوجل مش متاح دلوقتي أو رجّع خطأ داخلي. جرّب تاني بعد لحظات.' + g);
    return err('other', head + (text || 'سبب غير معروف'));
  }

  /* طلب XHR واحد: مهلة، نسبة رفع حقيقية، وإعادة محاولة على 5xx وأخطاء الشبكة */
  function request(opts) {
    return attempt(opts, 0);
  }
  function attempt(opts, n) {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      const dl0 = Number(opts.deadline) || 0;
      const left = dl0 ? Math.max(5000, dl0 - Date.now()) : 0;
      const limit = Math.min(opts.timeoutMs || TIMEOUT_MS, left || TIMEOUT_MS);
      const started = Date.now();
      const label = opts.label || '';
      xhr.open(opts.method || 'POST', opts.url, true);
      xhr.timeout = limit;
      const h = opts.headers || {};
      Object.keys(h).forEach(k => { try { xhr.setRequestHeader(k, h[k]); } catch (e) { } });
      if (opts.onUpload) xhr.upload.onprogress = e => { if (e.lengthComputable && e.total) opts.onUpload(Math.round(e.loaded / e.total * 100)); };
      const head = name => { try { return xhr.getResponseHeader(name); } catch (e) { return null; } };
      /* 429 و5xx مؤقتة: نستنى ونعيد. لو جوجل بعتت Retry-After بنحترمها. */
      const retry = () => {
        if (n >= RETRY_DELAYS.length) return false;
        let wait = RETRY_DELAYS[n];
        if (xhr.status === 429) {
          const ra = head('retry-after');
          const secs = ra ? parseInt(ra, 10) : NaN;
          if (!isNaN(secs) && secs > 0) wait = Math.min(Math.max(wait, secs * 1000), 60000);
        }
        const dl = Number(opts.deadline) || 0;
        if (dl && Date.now() + wait > dl) {
          try { console.warn('[transcribe] ' + label + ' budget exhausted before retry ' + (n + 1)); } catch (e) { }
          return false;
        }
        try { console.warn('[transcribe] ' + label + ' retry ' + (n + 1) + '/' + RETRY_DELAYS.length + ' in ' + wait + 'ms (status ' + xhr.status + ')'); } catch (e) { }
        if (opts.onRetry) { try { opts.onRetry(n + 1, wait); } catch (e) { } }
        setTimeout(() => attempt(opts, n + 1).then(resolve, reject), wait);
        return true;
      };
      xhr.onload = () => {
        let payload = null;
        try { payload = JSON.parse(xhr.responseText); } catch (e) { payload = null; }
        const out = { status: xhr.status, payload, text: xhr.responseText, headers: {}, ms: Date.now() - started, header: head };
        (opts.wantHeaders || []).forEach(nm => { out.headers[nm] = head(nm); });
        if (xhr.status >= 200 && xhr.status < 300) return resolve(out);
        try { console.error('[transcribe] ' + label + ' HTTP ' + xhr.status + ' after ' + out.ms + 'ms (attempt ' + (n + 1) + ')', xhr.responseText.slice(0, 4000)); } catch (e) { }
        if ((xhr.status >= 500 || xhr.status === 429) && retry()) return;
        reject(mapError(xhr.status, payload, label));
      };
      xhr.onerror = () => {
        try { console.error('[transcribe] ' + label + ' network error after ' + (Date.now() - started) + 'ms (attempt ' + (n + 1) + ')'); } catch (e) { }
        if (retry()) return;
        reject(err('network', 'خطأ في الاتصال بجوجل في ' + (STAGE_AR[label] || 'الطلب') + ' — مفيش اتصال. التسجيل لسه متخزن عندك، جرّب تاني.'));
      };
      xhr.ontimeout = () => {
        try { xhr.abort(); } catch (e) { }
        try { console.warn('[transcribe] ' + label + ' timeout after ' + (Date.now() - started) + 'ms (limit ' + limit + 'ms)'); } catch (e) { }
        reject(err('timeout', 'خطأ في ' + (STAGE_AR[label] || 'الطلب') + ' — خد وقت أكبر من المتوقع (أكتر من ' + Math.round(limit / 1000) + ' ث). جرّب تاني.'));
      };
      xhr.onabort = () => reject(err('timeout', 'خطأ في ' + (STAGE_AR[label] || 'الطلب') + ' — الاتصال اتقطع. جرّب تاني.'));
      try { xhr.send(opts.body === undefined ? null : opts.body); } catch (e) { reject(err('network', 'مش قادر أبعت الطلب. جرّب تاني.')); }
    });
  }

  /* ١) رفع التسجيل عبر Files API ونجيب الـ uri */
  async function uploadAudio(bytes, key, onProgress, timeoutMs, onRetry, deadline) {
    const startHeaders = {
      'x-goog-api-key': key,
      'content-type': 'application/json',
      'x-goog-upload-protocol': 'resumable',
      'x-goog-upload-command': 'start',
      'x-goog-upload-header-content-length': String(bytes.length),
      'x-goog-upload-header-content-type': MIME,
      'x-goog-upload-file-name': 'lecture'
    };
    const start = await request({
      url: api('/upload/v1beta/files'), headers: startHeaders, label: 'upload-start', onRetry: onRetry,
      body: JSON.stringify({ file: { mime_type: MIME, size_bytes: bytes.length } }),
      timeoutMs: timeoutMs, deadline: deadline
    });
    const url = start.headers['x-goog-upload-url'] || start.header('x-goog-upload-url');
    if (!url) throw err('upload', 'خطأ في رفع التسجيل — جوجل مدّتش رابط الرفع. جرّب تاني.');
    const base = {
      'x-goog-api-key': key,
      'x-goog-upload-protocol': 'resumable',
      'content-type': MIME,
      'x-goog-upload-header-content-length': String(bytes.length),
      'x-goog-upload-header-content-type': MIME,
      'x-goog-upload-file-name': 'lecture'
    };
    let off = 0, last = null;
    do {
      const end = Math.min(off + CHUNK, bytes.length);
      const isLast = end === bytes.length;
      const headers = Object.assign({}, base, {
        'x-goog-upload-command': isLast ? 'upload, finalize' : 'upload',
        'x-goog-upload-offset': String(off)
      });
      const from = off, total = bytes.length;
      last = await request({
        url: url, headers: headers, label: 'upload-chunk', onRetry: onRetry,
        body: bytes.subarray(off, end),
        onUpload: p => { if (onProgress) onProgress(Math.min(99, Math.round((from + (end - from) * p / 100) / total * 100))); },
        timeoutMs: timeoutMs, deadline: deadline
      });
      off = end;
    } while (off < bytes.length);
    const f = last && last.payload && last.payload.file;
    if (!f || !f.uri) throw err('upload', 'خطأ في رفع التسجيل — الرفع خلص بس مفيش ملف رجع. جرّب تاني.');
    const fname = f.name || String(f.uri).split('/v1beta/')[1] || null;
    if (f.state && f.state !== 'ACTIVE') {
      const e = err('upload', 'خطأ في رفع التسجيل — الملف لسه بيتجهز (' + f.state + '). جرّب تاني بعد لحظات.');
      e.fileName = fname; throw e;
    }
    if (onProgress) onProgress(100);
    return { uri: f.uri, name: fname };
  }

  /* ٣) مسح الملف المرفوع من Files API — بيتنفذ بعد التفريغ سواء نجح أو فشل.
     أي فشل في المسح بيتسجل في الكونسول وبس، وعمره مايفشّل التفريغ. */
  async function deleteFile(name, key, timeoutMs) {
    if (!name) return { ok: false, reason: 'no-name' };
    const url = api('/v1beta/' + String(name).replace(/^\/+/, ''));
    const ms = Math.max(3000, Math.min(Number(timeoutMs) || 15000, 20000));
    const ctrl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
    const t = ctrl ? setTimeout(function () { try { ctrl.abort(); } catch (e) { } }, ms) : null;
    try {
      const r = await fetch(url, { method: 'DELETE', headers: { 'x-goog-api-key': key }, signal: ctrl ? ctrl.signal : undefined });
      if (t) clearTimeout(t);
      if (!r.ok) {
        let body = ''; try { body = await r.text(); } catch (e) { }
        try { console.warn('[transcribe] cleanup failed (' + r.status + '): ' + clip(body, 200)); } catch (e) { }
        return { ok: false, status: r.status };
      }
      return { ok: true };
    } catch (e) {
      if (t) clearTimeout(t);
      try { console.warn('[transcribe] cleanup failed: ' + ((e && e.message) || e)); } catch (e2) { }
      return { ok: false, reason: 'network' };
    }
  }

  /* ٢) التفريغ نفسه */
  async function transcribeAudio(uri, key, vocab, timeoutMs, onRetry, deadline) {
    const body = {
      model: MODEL,
      generation_config: {
        transcription_config: {
          mode: 'smart',
          language_codes: ['ar-EG'],
          custom_vocabulary: (vocab || []).slice(0, 1000)
        }
      },
      input: [{ type: 'user_input', content: [{ type: 'audio', mime_type: MIME, uri: uri }] }]
    };
    const r = await request({
      url: api('/v1beta/interactions'), label: 'interactions', onRetry: onRetry,
      headers: { 'x-goog-api-key': key, 'content-type': 'application/json', 'accept': 'application/json' },
      body: JSON.stringify(body), timeoutMs: timeoutMs, deadline: deadline
    });
    const text = extractText(r.payload);
    if (!text) throw err('empty', 'التفريغ رجع فاضي — يمكن التسجيل مافيهوش كلام واضح. جرّب تاني.');
    return text;
  }

  /* ٢ب) بديل: نفس الملف المرفوع على موديل مستقر لو محرك التفريغ رجّع 5xx */
  const FALLBACK_PROMPT = 'فرّغ التسجيل ده نصًا بالحرف بالعامية المصرية. اكتب الكلام اللي اتقال بس من غير مقدمة ولا خاتمة ولا تعليق، ومتضيفش أي شرح من عندك.';
  async function transcribeFallback(uri, key, timeoutMs, onRetry, deadline, model, vocab) {
    const useModel = model || FALLBACK_MODEL;
    const vocabLine = (vocab && vocab.length) ? ('\n\nمصطلحات المادة اللي لازم تتكتب صح: ' + vocab.slice(0, 300).join('، ')) : '';
    const r = await request({
      url: api('/v1beta/models/' + useModel + ':generateContent'), label: 'fallback', onRetry: onRetry,
      headers: { 'x-goog-api-key': key, 'content-type': 'application/json' },
      body: JSON.stringify({ contents: [{ role: 'user', parts: [{ file_data: { mime_type: MIME, file_uri: uri } }, { text: FALLBACK_PROMPT + vocabLine }] }] }),
      timeoutMs: timeoutMs, deadline: deadline
    });
    const p = r.payload;
    const t = p && p.candidates && p.candidates[0] && p.candidates[0].content && p.candidates[0].content.parts && p.candidates[0].content.parts[0]
      ? p.candidates[0].content.parts[0].text : '';
    if (!String(t || '').trim()) throw err('empty', 'التفريغ البديل رجع فاضي. جرّب تاني.');
    return String(t).trim();
  }

  /* اختيار محرك بديل من قايمة الموديلات الحية (مش من الذاكرة):
     بنستبعد lite/preview/exp والأنواع غير النصية، ونفضّل pro ثم flash. */
  function pickModelFromList(models) {
    const name = function (m) { return String((m && m.name) || '').replace(/^models\//, ''); };
    const canGen = function (m) { return ((m && m.supportedGenerationMethods) || []).indexOf('generateContent') > -1; };
    const usable = function (n) { return /^gemini/i.test(n) && !/lite|preview|exp|embedding|image|tts|live|transcribe|vision|learn|audio/i.test(n); };
    const ver = function (n) { const m = n.match(/(\d+(?:\.\d+)?)/); return m ? parseFloat(m[1]) : 0; };
    const list = (models || []).filter(function (m) { return canGen(m) && usable(name(m)); }).map(name);
    const pro = list.filter(function (n) { return /-pro$/.test(n); }).sort(function (a, b) { return ver(b) - ver(a) || a.localeCompare(b); });
    const flash = list.filter(function (n) { return /-flash$/.test(n); }).sort(function (a, b) { return ver(b) - ver(a) || a.localeCompare(b); });
    return pro[0] || flash[0] || list[0] || null;
  }
  async function pickFallbackModel(key, timeoutMs, deadline) {
    try { const cached = localStorage.getItem(FALLBACK_MODEL_CACHE); if (cached) return cached; } catch (e) { }
    try {
      const r = await request({ url: api('/v1beta/models?pageSize=200'), method: 'GET', label: 'models', headers: { 'x-goog-api-key': key }, timeoutMs: Math.min(timeoutMs || TIMEOUT_MS, 20000), deadline: deadline });
      const picked = pickModelFromList((r.payload && r.payload.models) || []);
      if (picked) { try { localStorage.setItem(FALLBACK_MODEL_CACHE, picked); } catch (e) { } return picked; }
    } catch (e) {
      try { console.warn('[transcribe] models list failed, using ' + FALLBACK_MODEL + ': ' + ((e && e.message) || e)); } catch (e2) { }
    }
    return FALLBACK_MODEL;
  }

  /* ٣) تقسيم النص لأقسام بعناوين */
  function sectionPrompt(subjectName, transcript) {
    return 'ده تفريغ محاضرة جامعية بالعامية المصرية في مادة ' + (subjectName || 'الإدارة التعليمية') + '.\n\n' +
      'قسّمه لأقسام موضوعية بالقواعد دي بالحرف:\n' +
      '- من ٦ لـ ١٢ قسم.\n' +
      '- كل قسم يبدأ بسطر عنوان قصير من ٣ لـ ٨ كلمات وينتهي بنقطتين «:» وبعده سطر جديد.\n' +
      '- تحت كل عنوان فقرة أو فقرتين من نص المحاضرة نفسه.\n' +
      '- انقل الكلام زي ما هو. ممنوع تعيد الصياغة أو تختصر أو تلخّص أو تضيف شرح من عندك.\n' +
      '- متكتبش مقدمة ولا خاتمة ولا أي تعليق.\n' +
      '- سيب المصطلحات زي ما هي.\n\n' +
      'النص:\n' + transcript;
  }
  async function splitSections(transcript, subjectName, key, timeoutMs, onRetry, deadline) {
    const r = await request({
      url: api('/v1beta/models/' + SECTIONS_MODEL + ':generateContent'), label: 'sections', onRetry: onRetry,
      headers: { 'x-goog-api-key': key, 'content-type': 'application/json' },
      body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: sectionPrompt(subjectName, transcript) }] }] }),
      timeoutMs: timeoutMs, deadline: deadline
    });
    const p = r.payload;
    const t = p && p.candidates && p.candidates[0] && p.candidates[0].content && p.candidates[0].content.parts && p.candidates[0].content.parts[0]
      ? p.candidates[0].content.parts[0].text : '';
    return String(t || '').trim();
  }

  function extractText(payload) {
    const obj = Array.isArray(payload) ? payload[0] : payload;
    const steps = (obj && obj.steps) || [];
    for (let i = 0; i < steps.length; i++) {
      const s = steps[i];
      if (!s || !Array.isArray(s.content)) continue;
      for (let j = 0; j < s.content.length; j++) {
        const c = s.content[j];
        if (c && c.type === 'text' && c.text) return String(c.text).trim();
      }
    }
    return '';
  }

  /* الكلمات اللي بندرب عليها المحرك: أسماء المواد والفصول من التطبيق */
  function vocabulary(subjectName, chapters, subjectNames) {
    const seen = {}, out = [];
    const push = v => {
      const s = String(v || '').replace(/^\d+\.\s*/, '').replace(/^الفصل\s+\S+:\s*/, '').trim();
      if (!s || s.length < 3 || s.length > 60) return;
      if (/^اختار/.test(s) || /^جاري/.test(s)) return;
      const k = s.replace(/\s+/g, ' ');
      if (seen[k]) return; seen[k] = 1; out.push(k);
    };
    (subjectNames || []).forEach(push);
    push(subjectName);
    (chapters || []).forEach(c => push(c.title));
    return out.slice(0, 1000);
  }

  async function transcribe(file, opts) {
    opts = opts || {};
    const key = opts.key || getKey();
    if (!key) throw err('nokey', 'محتاج مفتاح التفريغ الأول');
    const t0 = Date.now();
    const deadline = t0 + TOTAL_BUDGET_MS;
    const z = await compress(file, opts.onStage);
    if (opts.onCompressed) opts.onCompressed({ bytes: z.bytes.length, seconds: z.seconds });
    if (opts.onStage) opts.onStage('بيرفع التسجيل…');
    let up;
    try {
      up = await uploadAudio(z.bytes, key, opts.onUpload, opts.timeoutMs, opts.onRetry, deadline);
    } catch (e) {
      /* الرفع ممكن يكون أنشأ ملف قبل ما يفشل — بنمسحه برضه */
      if (e && e.fileName) await deleteFile(e.fileName, key, opts.timeoutMs);
      throw e;
    }
    const uri = up.uri;
    try {
    if (opts.onStage) opts.onStage('بيفرّغ…');
    let raw, fallback = false, fallbackModel = null;
    try {
      raw = await transcribeAudio(uri, key, opts.vocab, opts.timeoutMs, opts.onRetry, deadline);
    } catch (e) {
      /* الرفع نجح: منعيدش الرفع، بنجرب محرك بديل على نفس الملف.
         البديل للأعطال المؤقتة بس بعد ما الأساسي يستنفد محاولاته — مش لمفتاح غلط
         ولا لطلب غلط ولا لتفريغ فاضي (الفاضي معناه مفيش كلام واضح). */
      if (!(e && (e.kind === 'server' || e.kind === 'network' || e.kind === 'timeout' || e.kind === 'ratelimit'))) throw e;
      fallback = true;
      const fbModel = await pickFallbackModel(key, opts.timeoutMs, deadline);
      if (opts.onStage) opts.onStage('محرك التفريغ مش متاح — بجرب محرك بديل (' + fbModel + ')…');
      try { console.warn('[transcribe] interactions failed (' + e.message + '), trying ' + fbModel + ' on the same file'); } catch (_) { }
      raw = await transcribeFallback(uri, key, opts.timeoutMs, opts.onRetry, deadline, fbModel, opts.vocab);
      fallbackModel = fbModel;
    }
    let text = raw, sectioned = false;
    if (opts.onStage) opts.onStage('بيقسم الأقسام…');
    try {
      const s = await splitSections(raw, opts.subjectName, key, opts.timeoutMs, opts.onRetry, deadline);
      if (s && s.split(/\n/).filter(x => /:\s*$/.test(x.trim())).length >= 2) { text = s; sectioned = true; }
    } catch (e) {
      try { console.warn('[transcribe] sections failed: ' + (e && e.message)); } catch (_) { }
    }
    return { text: text, raw: raw, sectioned: sectioned, fallback: fallback, fallbackModel: fallbackModel, uri: uri, bytes: z.bytes.length, seconds: z.seconds, ms: Date.now() - t0 };
    } finally {
      /* الملف عمره مايفضل على جوجل بعد ما التفريغ يخلص — نجح أو فشل */
      await deleteFile(up.name, key, opts.timeoutMs);
    }
  }

  window.EdaraTranscribe = {
    getKey, setKey, maskKey, compress, transcribe, vocabulary, extractText, mapError, sectionPrompt,
    uploadAudio, transcribeAudio, transcribeFallback, splitSections, deleteFile, pickModelFromList, pickFallbackModel,
    setBase: b => { baseOverride = b || null; },
    MODEL, FALLBACK_MODEL, SECTIONS_MODEL, MIME, SR, KBPS, TIMEOUT_MS, CHUNK, RETRY_DELAYS, TOTAL_BUDGET_MS
  };
})();
