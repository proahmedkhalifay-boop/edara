/* تفريغ تسجيل المحاضرة: ضغط الصوت في المتصفح + Gemini Transcribe 1
   المفتاح بيتخزن في متصفح المالك بس (localStorage)، ومبيتبعتش لأي مكان غير جوجل. */
(function () {
  const KEY_STORE = 'edara_tr_key';
  const API = 'https://generativelanguage.googleapis.com/v1beta/interactions';
  const MODEL = 'gemini-transcribe-1';
  const SR = 16000;              /* 16 كيلو هرتز */
  const KBPS = 24;               /* مونو 24 كيلوبت — التسجيل الطويل يفضل صغير */
  const INLINE_MAX = 14 * 1024 * 1024; /* أقصى حجم MP3 بيتبعت مباشرة في الطلب */

  function getKey() { try { return (localStorage.getItem(KEY_STORE) || '').trim(); } catch (e) { return ''; } }
  function setKey(k) {
    try { if (k) localStorage.setItem(KEY_STORE, String(k).trim()); else localStorage.removeItem(KEY_STORE); } catch (e) { }
  }
  function maskKey(k) { k = k || getKey(); return k ? '••••••••' + k.slice(-4) : ''; }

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

  function toBase64(u8) {
    let s = '';
    const CH = 0x8000;
    for (let i = 0; i < u8.length; i += CH) s += String.fromCharCode.apply(null, u8.subarray(i, i + CH));
    return btoa(s);
  }

  function buildBody(mp3b64, vocab) {
    return {
      model: MODEL,
      input: [{ type: 'audio', data: mp3b64, mime_type: 'audio/mp3' }],
      generation_config: {
        transcription_config: {
          language_codes: ['ar-EG'],
          custom_vocabulary: (vocab || []).slice(0, 1000)
        }
      }
    };
  }

  function err(kind, msg) { const e = new Error(msg); e.kind = kind; return e; }

  function mapError(status, payload) {
    const obj = Array.isArray(payload) ? payload[0] : payload;
    const er = (obj && obj.error) || {};
    const text = String(er.message || '');
    const reason = ((er.details || [])[0] || {}).reason || '';
    if (status === 400 && (/API key not valid/i.test(text) || reason === 'API_KEY_INVALID'))
      return err('key', 'المفتاح مش صحيح. راجع المفتاح من AI Studio والصقه تاني.');
    if (status === 401 || status === 403)
      return err('key', 'المفتاح مرفوض (' + (er.status || status) + '). اتأكد إنه مفتاح Gemini API وشغال.');
    if (status === 429)
      return err('quota', 'وصلت لحد الاستخدام المجاني دلوقتي. جرّب بعد شوية أو بكرة.');
    if (status === 413 || /too large|Request payload size/i.test(text))
      return err('large', 'التسجيل كبير على الرفع المباشر. قسّمه لجزئين وفرّغ كل جزء.');
    if (status >= 500)
      return err('server', 'سيرفر جوجل مش متاح دلوقتي. جرّب تاني بعد لحظات.');
    return err('other', 'التفريغ وقف (' + status + '): ' + (text || 'سبب غير معروف'));
  }

  function extractText(payload) {
    const obj = Array.isArray(payload) ? payload[0] : payload;
    const steps = (obj && obj.steps) || [];
    const out = [];
    steps.forEach(s => {
      if (!s || s.type !== 'model_output' || !Array.isArray(s.content)) return;
      s.content.forEach(c => { if (c && c.type === 'text' && c.text) out.push(String(c.text)); });
    });
    return out.join('\n').trim();
  }

  /* النداء الفعلي: XHR عشان نقدر نورّي نسبة الرفع الحقيقية، وبمهلة محددة عشان مفيش تعليق */
  const TIMEOUT_MS = 90000;
  function callApi(body, key, onUpload, timeoutMs) {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      const limit = timeoutMs || TIMEOUT_MS;
      const started = Date.now();
      xhr.open('POST', API, true);
      xhr.timeout = limit;
      xhr.setRequestHeader('Content-Type', 'application/json');
      xhr.setRequestHeader('x-goog-api-key', key);
      if (onUpload) xhr.upload.onprogress = e => { if (e.lengthComputable && e.total) onUpload(Math.round(e.loaded / e.total * 100)); };
      xhr.onload = () => {
        let payload = null;
        try { payload = JSON.parse(xhr.responseText); } catch (e) { payload = null; }
        if (xhr.status >= 200 && xhr.status < 300) return resolve(payload);
        /* تشخيص: الحالة والرد كاملين في الكونسول */
        try { console.error('[transcribe] HTTP ' + xhr.status + ' after ' + (Date.now() - started) + 'ms', xhr.responseText.slice(0, 4000)); } catch (e) { }
        reject(mapError(xhr.status, payload));
      };
      xhr.onerror = () => {
        try { console.error('[transcribe] network error after ' + (Date.now() - started) + 'ms', xhr.status, xhr.responseText); } catch (e) { }
        reject(err('network', 'مفيش اتصال بجوجل. التسجيل لسه متخزن عندك — جرّب تاني.'));
      };
      xhr.ontimeout = () => {
        try { xhr.abort(); } catch (e) { }
        try { console.warn('[transcribe] timeout after ' + (Date.now() - started) + 'ms (limit ' + limit + 'ms)'); } catch (e) { }
        reject(err('timeout', 'خد وقت أكبر من المتوقع، جرّب تاني.'));
      };
      xhr.onabort = () => reject(err('timeout', 'خد وقت أكبر من المتوقع، جرّب تاني.'));
      try { xhr.send(JSON.stringify(body)); } catch (e) { reject(err('network', 'مش قادر أبعت الطلب. جرّب تاني.')); }
    });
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
    const z = await compress(file, opts.onStage);
    const mp3 = z.bytes;
    if (mp3.length > INLINE_MAX) throw err('large', 'التسجيل أطول من اللي بيتبعت في طلب واحد (حوالي ٥٥ دقيقة). قسّمه لجزئين.');
    if (opts.onCompressed) opts.onCompressed({ bytes: mp3.length, seconds: z.seconds });
    if (opts.onStage) opts.onStage('بيرفع التسجيل…');
    const payload = await callApi(buildBody(toBase64(mp3), opts.vocab), key, opts.onUpload, opts.timeoutMs);
    const text = extractText(payload);
    if (!text) throw err('empty', 'جوجل رجّع رد فاضي — يمكن التسجيل مافيهوش كلام واضح. جرّب تاني.');
    return { text, bytes: mp3.length, seconds: z.seconds, ms: Date.now() - t0 };
  }

  window.EdaraTranscribe = {
    getKey, setKey, maskKey, compress, transcribe, vocabulary, buildBody, extractText, mapError,
    MODEL, SR, KBPS, INLINE_MAX, TIMEOUT_MS
  };
})();
