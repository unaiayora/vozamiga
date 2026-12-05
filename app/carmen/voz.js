/* VozAmiga · Motor de voz humana para Carmen
   ---------------------------------------------------------------------------
   Elige automáticamente la voz más natural disponible:
     1. «servidor»   Voz neuronal de Microsoft (edge-tts) a través de servidor.py. Gratis, sin claves.
     2. «elevenlabs» Voz premium hiperrealista con la clave del usuario (se guarda solo en este navegador).
     3. «openai»     Voz premium gpt-4o-mini-tts, con instrucciones de tono, con la clave del usuario.
     4. «navegador»  Voces del sistema. En Edge, las voces «Natural» son neuronales y suenan muy bien.
   El audio se reproduce con Web Audio: los subtítulos van sincronizados palabra a palabra
   y el círculo de Carmen se mueve con el volumen real de la voz.
*/
(function () {
  'use strict';
  const PKEY = 'va.voz';
  const DEF = { engine: 'auto', name: '', rate: 1, pitch: 1, srvVoice: 'es-ES-XimenaNeural', elKey: '', elVoice: 'EXAVITQu4vr4xnSDxMaL', oaKey: '', oaVoice: 'coral' };
  const prefs = Object.assign({}, DEF, JSON.parse(localStorage.getItem(PKEY) || '{}'));
  if (prefs.rate < .8 || prefs.rate > 1.25) prefs.rate = 1; // las voces neuronales suenan mejor cerca de su ritmo natural
  const save = () => localStorage.setItem(PKEY, JSON.stringify(prefs));

  /* ---------- Emoción → prosodia ---------- */
  // [ritmo %, tono Hz] para voces neuronales (cambios sutiles: lo exagerado suena a robot)
  const EMO_N = { calida: [0, 0], alegre: [4, 3], calma: [-10, -2], triste: [-9, -3], urgente: [6, 0], juego: [3, 3], cuento: [-7, 0] };
  // [ritmo, tono] multiplicadores para voces clásicas del navegador
  const EMO_B = { calida: [1, 1.02], alegre: [1.04, 1.08], calma: [.88, .97], triste: [.9, .96], urgente: [1.03, 1], juego: [1.02, 1.06], cuento: [.92, 1] };
  const OA_TONO = {
    calida: 'Tono cálido y cercano, sonriendo al hablar.',
    alegre: 'Tono alegre y animado, con una sonrisa evidente y algo de energía, sin gritar.',
    calma: 'Tono muy sereno y suave, ritmo lento, casi susurrando, para relajar.',
    triste: 'Tono empático y comprensivo, suave, con pausas, como quien acompaña a alguien que está triste.',
    urgente: 'Tono firme, claro y tranquilizador: hay una emergencia y hay que transmitir calma y seguridad.',
    juego: 'Tono juguetón y cómplice, como cuando se juega con una abuela.',
    cuento: 'Tono de cuentacuentos: pausado, expresivo, con pausas dramáticas suaves.'
  };
  const OA_BASE = 'Eres VozAmiga, la compañía por voz de Carmen, una señora de 79 años que vive sola en Zaragoza. Habla en español de España (castellano peninsular, acento neutro de España), como una persona real y cariñosa, nunca como un robot: entonación natural, pequeñas pausas para respirar, ritmo pausado y vocalización clara para una persona mayor. ';

  /* ---------- Texto → texto pronunciable ---------- */
  function speakable(t) {
    return String(t)
      .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, '')
      .replace(/[«»"“”]/g, '')
      .replace(/VozAmiga/g, 'Voz Amiga')
      .replace(/(\d)\s?°C?/g, '$1 grados')
      .replace(/(\d)\s?%/g, '$1 por ciento')
      .replace(/(\d)\s?km\/h/g, '$1 kilómetros por hora')
      .replace(/(\d)\s?€/g, '$1 euros')
      .replace(/\s+/g, ' ').trim();
  }

  /* ---------- Audio ---------- */
  let ctx = null, analyser = null, abuf = null, gain = null;
  function ac() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
      ctx = new AC(); analyser = ctx.createAnalyser(); analyser.fftSize = 256; analyser.smoothingTimeConstant = .6;
      gain = ctx.createGain(); gain.gain.value = 1; gain.connect(analyser); analyser.connect(ctx.destination);
      abuf = new Uint8Array(analyser.fftSize);
    }
    return ctx;
  }
  const unlock = () => { const c = ac(); if (c && c.state === 'suspended') c.resume(); };
  ['pointerdown', 'keydown', 'touchstart'].forEach(ev => addEventListener(ev, unlock, { passive: true }));

  let playing = null; // { src, t0, words, onWord, mapIdx }
  function level() {
    if (playing && analyser) {
      analyser.getByteTimeDomainData(abuf);
      let s = 0; for (let i = 0; i < abuf.length; i++) { const v = (abuf[i] - 128) / 128; s += v * v; }
      return Math.min(1, Math.sqrt(s / abuf.length) * 4.2);
    }
    return browserSpeaking ? -1 : 0; // -1 = el navegador habla pero no hay medida real
  }

  /* ---------- Caché ---------- */
  const cache = new Map();
  const b64ToBuf = (b64) => { const bin = atob(b64); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u.buffer; };
  const timeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('tiempo agotado')), ms))]);

  /* ---------- Motores ---------- */
  const status = { servidor: null, ayuda: '' };
  const STATIC_HOST = /github\.io$|netlify\.app$|vercel\.app$|pages\.dev$/i.test(location.hostname);
  async function checkServer() {
    if (location.protocol === 'file:') { status.servidor = false; status.ayuda = 'Abre la demo con «python servidor.py» para usar la voz neuronal.'; return false; }
    if (STATIC_HOST) { status.servidor = false; status.ayuda = ''; return false; } // web publicada: se usa la voz neuronal ya grabada
    try {
      const r = await timeout(fetch('/api/health', { cache: 'no-store' }), 2500);
      if (!r.ok) throw 0; const j = await r.json(); status.servidor = !!j.neural; status.ayuda = j.ayuda || '';
    } catch (e) { status.servidor = false; status.ayuda = 'Para la voz neuronal: arranca la demo con «python servidor.py» (y una vez «pip install edge-tts»).'; }
    return status.servidor;
  }
  /* ---------- Voz neuronal grabada (web publicada sin servidor) ----------
     Las frases de Carmen se generaron de antemano con la misma voz neuronal (Ximena)
     y están en voz/indice.json + voz/*.mp3. Se buscan frase a frase; si alguna frase
     no está grabada (la hora exacta, un mensaje escrito por la familia…), esa respuesta
     se dice entera con la voz del dispositivo, para no mezclar dos voces. */
  let REC = null;
  const recReady = fetch('voz/indice.json').then(r => r.ok ? r.json() : null).then(j => { REC = j && j.k ? j : null; return !!REC; }).catch(() => false);
  const recKey = (s) => speakable(s).toLowerCase().replace(/\s+/g, ' ').trim();
  function segments(display) {
    let rest = String(display).trim(); const out = [];
    const f = (VOZ.fillers || []).map(x => x.trim()).find(x => x && rest.startsWith(x) && x.length < rest.length);
    if (f) { out.push(f); rest = rest.slice(f.length).trim(); }
    sentences(rest).forEach(s => { s = s.trim(); if (s) out.push(s); });
    return out;
  }
  function recPlan(display, emo) {
    if (!REC) return null;
    const plan = [];
    for (const s of segments(display)) {
      if (!/[\p{L}\p{N}]/u.test(speakable(s))) continue; // solo signos: nada que decir
      const v = REC.k[recKey(s)]; if (!v) return null;
      const e = v[emo] || v.calida || v[Object.keys(v)[0]];
      plan.push({ s, file: e[0], words: e[2] || [] });
    }
    return plan.length ? plan : null;
  }
  const recBuf = new Map();
  function recLoad(file) {
    if (recBuf.has(file)) return recBuf.get(file);
    const p = fetch('voz/' + file).then(r => { if (!r.ok) throw new Error('voz ' + r.status); return r.arrayBuffer(); }).then(b => ac().decodeAudioData(b));
    p.catch(() => recBuf.delete(file)); recBuf.set(file, p);
    if (recBuf.size > 200) recBuf.delete(recBuf.keys().next().value);
    return p;
  }

  const ready = checkServer();

  function engineFor() {
    const e = prefs.engine;
    if (e === 'servidor' && status.servidor) return 'servidor';
    if (e === 'elevenlabs' && prefs.elKey) return 'elevenlabs';
    if (e === 'openai' && prefs.oaKey) return 'openai';
    if (e === 'grabada' && REC) return 'grabada';
    if (e === 'navegador') return 'navegador';
    // automático: la mejor disponible
    if (status.servidor) return 'servidor';
    if (prefs.elKey) return 'elevenlabs';
    if (prefs.oaKey) return 'openai';
    if (REC) return 'grabada';
    return 'navegador';
  }

  async function synthServer(text, emo, slow) {
    const [r, p] = EMO_N[emo] || [0, 0];
    const rate = Math.round(r + (prefs.rate - 1) * 100 + (slow ? -12 : 0));
    const res = await fetch('/api/tts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text, voice: prefs.srvVoice, rate: (rate >= 0 ? '+' : '') + rate + '%', pitch: (p >= 0 ? '+' : '') + p + 'Hz' }) });
    if (!res.ok) throw new Error('servidor ' + res.status);
    const j = await res.json();
    return { data: b64ToBuf(j.audio), words: j.words || [] };
  }
  async function synthEleven(text, emo) {
    const st = { calida: .45, alegre: .35, calma: .7, triste: .6, urgente: .55, juego: .3, cuento: .4 }[emo] ?? .45;
    const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(prefs.elVoice)}/with-timestamps?output_format=mp3_44100_128`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'xi-api-key': prefs.elKey },
      body: JSON.stringify({ text, model_id: 'eleven_multilingual_v2', language_code: 'es', voice_settings: { stability: st, similarity_boost: .8, style: emo === 'calma' ? .15 : .4, use_speaker_boost: true, speed: emo === 'calma' || emo === 'cuento' ? .92 : 1 } })
    });
    if (!res.ok) throw new Error('ElevenLabs ' + res.status);
    const j = await res.json();
    const words = []; const a = j.alignment || j.normalized_alignment;
    if (a && a.characters) { let w = '', t0 = null; a.characters.forEach((c, i) => { if (/\s/.test(c)) { if (w) words.push([t0 * 1000, 0, w]); w = ''; t0 = null; } else { if (t0 === null) t0 = a.character_start_times_seconds[i]; w += c; } }); if (w) words.push([t0 * 1000, 0, w]); }
    return { data: b64ToBuf(j.audio_base64), words };
  }
  async function synthOpenAI(text, emo, slow) {
    const res = await fetch('https://api.openai.com/v1/audio/speech', {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + prefs.oaKey },
      body: JSON.stringify({ model: 'gpt-4o-mini-tts', voice: prefs.oaVoice, input: text, response_format: 'mp3', instructions: OA_BASE + (OA_TONO[emo] || OA_TONO.calida) + (slow ? ' Habla todavía más despacio.' : '') })
    });
    if (!res.ok) throw new Error('OpenAI ' + res.status);
    return { data: await res.arrayBuffer(), words: null };
  }

  function synth(engine, text, emo, slow) {
    const key = [engine, prefs.srvVoice, prefs.elVoice, prefs.oaVoice, prefs.rate, emo, !!slow, text].join('|');
    if (cache.has(key)) return cache.get(key);
    const fn = engine === 'servidor' ? synthServer : engine === 'elevenlabs' ? synthEleven : synthOpenAI;
    const p = fn(text, emo, slow).then(async r => {
      const c = ac(); const buffer = await c.decodeAudioData(r.data.slice(0));
      return { buffer, words: r.words };
    });
    p.catch(() => cache.delete(key));
    cache.set(key, p);
    if (cache.size > 120) cache.delete(cache.keys().next().value);
    return p;
  }

  /* ---------- Reproducción con subtítulos sincronizados ---------- */
  let token = 0;
  function mapWords(display, words) {
    // Asocia cada palabra hablada a su posición en el texto mostrado en pantalla
    const low = display.toLowerCase(); let ptr = 0;
    return words.map(([ms, , w]) => {
      const clean = String(w).toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
      let at = -1;
      if (clean) { const re = new RegExp(clean.split('').map(c => c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('[^\\p{L}\\p{N}]*'), 'u'); const m = re.exec(low.slice(ptr)); if (m && m.index < 40) at = ptr + m.index; }
      if (at >= 0) ptr = at + 1;
      return [ms, at >= 0 ? at : ptr];
    });
  }
  async function playNeural(engine, display, opts, my) {
    const text = speakable(display);
    const { buffer, words } = await timeout(synth(engine, text, opts.emo || 'calida', opts.slow), engine === 'servidor' ? 9000 : 15000);
    if (my !== token) return;
    const c = ac(); if (c.state === 'suspended') { try { await timeout(c.resume(), 600); } catch (e) { } }
    if (c.state !== 'running') throw new Error('audio bloqueado');
    const src = c.createBufferSource(); src.buffer = buffer; src.connect(gain);
    const t0 = c.currentTime + .03; src.start(t0);
    const marks = words && words.length ? mapWords(display, words) : null;
    const dur = buffer.duration;
    playing = { src };
    opts.onStart && opts.onStart();
    await new Promise(resolve => {
      let k = 0;
      const tick = () => {
        if (my !== token) return resolve();
        const t = (c.currentTime - t0) * 1000;
        if (marks) { while (k < marks.length && marks[k][0] <= t + 60) { opts.onWord && opts.onWord(marks[k][1]); k++; } }
        else opts.onWord && opts.onWord(Math.floor(display.length * Math.min(1, t / (dur * 1000))));
        if (t < dur * 1000) setTimeout(tick, 40); // temporizador (no rAF): sigue aunque la pestaña esté en segundo plano
      };
      setTimeout(tick, 0);
      src.onended = () => { playing = null; if (marks && my === token) while (k < marks.length) opts.onWord && opts.onWord(marks[k++][1]); resolve(); };
    });
  }

  async function playRecorded(display, opts, my, plan) {
    const bufs = await timeout(Promise.all(plan.map(p => recLoad(p.file))), 12000);
    if (my !== token) return;
    const c = ac(); if (c.state === 'suspended') { try { await timeout(c.resume(), 600); } catch (e) { } }
    if (c.state !== 'running') throw new Error('audio bloqueado');
    // Encadena las frases grabadas y traslada las marcas de cada palabra al texto completo
    let t = c.currentTime + .03, ptr = 0; const srcs = [], marks = [];
    const t0 = t;
    plan.forEach((p, i) => {
      const src = c.createBufferSource(); src.buffer = bufs[i]; src.connect(gain); src.start(t); srcs.push(src);
      const at = display.indexOf(p.s, ptr); const base = at >= 0 ? at : ptr;
      const sub = mapWords(p.s, p.words.map(([ms, w]) => [ms, 0, w]));
      sub.forEach(([ms, ci]) => marks.push([(t - t0) * 1000 + ms, base + ci]));
      marks.push([(t - t0) * 1000 + bufs[i].duration * 1000 - 80, base + p.s.length - 1]);
      ptr = base + p.s.length;
      t += bufs[i].duration + (i < plan.length - 1 ? .06 : 0);
    });
    const total = (t - t0) * 1000;
    playing = { src: srcs[srcs.length - 1], srcs };
    opts.onStart && opts.onStart();
    await new Promise(resolve => {
      let k = 0;
      const tick = () => {
        if (my !== token) return resolve();
        const el = (c.currentTime - t0) * 1000;
        while (k < marks.length && marks[k][0] <= el + 60) { opts.onWord && opts.onWord(marks[k][1]); k++; }
        if (el < total + 200) setTimeout(tick, 40);
      };
      setTimeout(tick, 0);
      srcs[srcs.length - 1].onended = () => { playing = null; if (my === token) while (k < marks.length) opts.onWord && opts.onWord(marks[k++][1]); resolve(); };
    });
  }

  /* ---------- Navegador (respaldo) ---------- */
  let voices = [], bvoice = null, browserSpeaking = false;
  const isNeural = (v) => !!v && /natural|neural|online/i.test(v.name);
  const vscore = (v) => (/es-ES/i.test(v.lang) ? 4 : 0) + (/natural|neural/i.test(v.name) ? 12 : 0) + (/online/i.test(v.name) ? 3 : 0) + (/google/i.test(v.name) ? 5 : 0) + (/ximena|elvira|dalia|helena|laura|lucia|sabina|alvaro|abril/i.test(v.name) ? 2 : 0);
  function loadVoices() {
    if (!('speechSynthesis' in window)) return;
    voices = speechSynthesis.getVoices().filter(v => v.lang && /^es/i.test(v.lang)).sort((a, b) => vscore(b) - vscore(a));
    bvoice = voices.find(v => v.name === prefs.name) || voices[0] || null;
    window.VOZ && window.VOZ.onvoices && window.VOZ.onvoices();
  }
  if ('speechSynthesis' in window) { loadVoices(); speechSynthesis.onvoiceschanged = loadVoices; }
  const sentences = (t) => (t.match(/[^.!?…]+[.!?…]+\s*|[^.!?…]+$/g) || [t]).filter(s => s.trim());
  function groups(t, max) { const out = []; let cur = ''; sentences(t).forEach(s => { if ((cur + s).length > max && cur) { out.push(cur); cur = ''; } cur += s; }); if (cur) out.push(cur); return out; }

  function playBrowser(display, opts, my) {
    return new Promise(resolve => {
      if (!('speechSynthesis' in window)) { let k = 0; const iv = setInterval(() => { k += 3; opts.onWord && opts.onWord(k); if (k > display.length || my !== token) { clearInterval(iv); resolve(); } }, 60); return; }
      speechSynthesis.cancel();
      const neural = isNeural(bvoice);
      // Voz neuronal: frases largas y sin forzar el tono (así entona como una persona).
      // Voz clásica: frase a frase con pausas y algo de prosodia.
      const parts = neural ? groups(display, 230) : sentences(display);
      const [rm, pm] = neural ? [1 + (EMO_N[opts.emo || 'calida'] || [0])[0] / 100, 1] : (EMO_B[opts.emo || 'calida'] || [1, 1]);
      let idx = 0, off = 0;
      opts.onStart && opts.onStart();
      const next = () => {
        if (my !== token) { browserSpeaking = false; return resolve(); }
        if (idx >= parts.length) { browserSpeaking = false; return resolve(); }
        const part = parts[idx++], start = off; off += part.length;
        const u = new SpeechSynthesisUtterance(speakable(part));
        u.lang = (bvoice && bvoice.lang) || 'es-ES'; if (bvoice) u.voice = bvoice;
        u.rate = Math.max(.6, Math.min(1.4, prefs.rate * rm * (opts.slow ? .85 : 1)));
        u.pitch = neural ? 1 : Math.max(.6, Math.min(1.6, prefs.pitch * pm * (/\?\s*$/.test(part) ? 1.04 : 1)));
        let ended = false; const t0 = performance.now(); const cps = 14 * u.rate;
        const est = setInterval(() => { if (my !== token || ended) return clearInterval(est); opts.onWord && opts.onWord(start + Math.floor((performance.now() - t0) / 1000 * cps)); }, 90);
        u.onboundary = (e) => { if (my === token && e.name !== 'sentence') opts.onWord && opts.onWord(start + Math.min(part.length, e.charIndex)); };
        const fin = () => { if (ended) return; ended = true; clearInterval(est); opts.onWord && opts.onWord(start + part.length - 1); setTimeout(next, neural ? 120 : (/[?!]\s*$/.test(part) ? 380 : 260)); };
        u.onend = fin; u.onerror = fin;
        browserSpeaking = true;
        speechSynthesis.speak(u);
        setTimeout(() => { if (!ended && !speechSynthesis.speaking && my === token) fin(); }, 3000 + part.length * 110);
      };
      next();
    });
  }

  /* ---------- API pública ---------- */
  async function speak(display, opts = {}) {
    const my = ++token;
    stopAudio();
    await Promise.race([ready, new Promise(r => setTimeout(r, 1200))]);
    if (my !== token) return;
    if (!REC && STATIC_HOST) await Promise.race([recReady, new Promise(r => setTimeout(r, 2500))]);
    if (my !== token) return;
    const engine = engineFor();
    VOZ.lastEngine = engine;
    if (engine === 'grabada') {
      const plan = recPlan(display, opts.emo || 'calida');
      if (plan) {
        try { await playRecorded(display, opts, my, plan); if (my === token) opts.onEnd && opts.onEnd(); return; }
        catch (e) { if (my !== token) return; VOZ.lastError = e.message; console.warn('[voz] grabada no disponible:', e.message); }
      }
      VOZ.lastEngine = 'navegador';
    } else if (engine !== 'navegador') {
      try { await playNeural(engine, display, opts, my); if (my === token) opts.onEnd && opts.onEnd(); return; }
      catch (e) { if (my !== token) return; VOZ.lastError = e.message; console.warn('[voz] ' + engine + ' no disponible, uso la del navegador:', e.message); VOZ.lastEngine = 'navegador'; }
    }
    await playBrowser(display, opts, my);
    if (my === token) opts.onEnd && opts.onEnd();
  }
  function stopAudio() {
    if (playing) { (playing.srcs || [playing.src]).forEach(s => { try { s.onended = null; s.stop(); } catch (e) { } }); playing = null; }
    browserSpeaking = false;
    try { 'speechSynthesis' in window && speechSynthesis.cancel(); } catch (e) { }
  }
  function stop() { token++; stopAudio(); }
  function prefetch(list, opts = {}) {
    const engine = engineFor(); if (engine === 'navegador') return;
    if (engine === 'grabada') { list.forEach(t => { const p = recPlan(t, opts.emo || 'calida'); p && p.forEach(x => recLoad(x.file).catch(() => { })); }); return; }
    list.forEach(t => synth(engine, speakable(t), opts.emo || 'calida', opts.slow).catch(() => { }));
  }

  const VOZ = window.VOZ = {
    prefs, save, speak, stop, prefetch, level, ready, recReady, status, engineFor, checkServer, segments, recKey, recPlan, speakable,
    get recorded() { return !!REC; },
    get voices() { return voices; }, get browserVoice() { return bvoice; },
    setBrowserVoice(name) { prefs.name = name; bvoice = voices.find(v => v.name === name) || bvoice; save(); },
    isNeural, async serverVoices() { try { const r = await fetch('/api/voices'); return await r.json(); } catch (e) { return []; } },
    clearCache() { cache.clear(); }
  };
})();
