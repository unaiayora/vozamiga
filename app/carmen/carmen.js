/* VozAmiga · App de Carmen (persona mayor)
   Voz: Web Speech API (reconocimiento + síntesis) con respaldo de botones y texto.
   - Voz natural: elige voces neuronales (Edge «Natural», Google), habla por frases con pausas,
     cambia ritmo y tono según la emoción, subtítulos sincronizados palabra a palabra.
   - Conversación continua (manos libres) y visualizador que reacciona al micrófono.
   - Muchas intenciones: tiempo real, chistes, refranes, adivinanzas, cuentos, recetas, respiración,
     gimnasia, música, llamadas y mensajes con la familia, agenda, cumpleaños, síntomas, objetos…
   Solo registra INDICADORES, nunca el texto de lo que dice Carmen. */
(function () {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];
  const C = window.VA_CONTENT;
  const orb = $('#orb'), hint = $('#hint'), you = $('#you'), va = $('#va'), card = $('#card');
  const S = () => VA.store.get();
  const nombre = () => S().perfil.mayor;
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const wait = (ms) => new Promise(r => setTimeout(r, ms));
  const esc = (t) => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* ---------- Reloj, saludo y tiempo en la cabecera ---------- */
  function saludoBase() { const h = new Date().getHours(); return h < 13 ? 'Buenos días' : h < 21 ? 'Buenas tardes' : 'Buenas noches'; }
  function tick() {
    const d = new Date();
    $('#clock').textContent = d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
    $('#date').textContent = d.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
    $('#greet').textContent = `${saludoBase()}, ${nombre()}`;
    proactivo(d);
  }

  /* =====================================================================
     VOZ HUMANA: motor en voz.js (neuronal / premium / navegador)
     Aquí: estilo de conversación natural, subtítulos y estados del círculo
     ===================================================================== */
  // Pequeñas muletillas y reacciones, como haría una persona (nunca dos seguidas iguales)
  const FILLERS = { calida: ['Mire, ', 'Pues mire, ', 'Bueno, ', 'A ver, '], alegre: ['¡Ay, ', '¡Huy, ', '¡Anda, ', '¡Qué bien! '], calma: ['Bueno… ', 'Tranquila… '], triste: ['Ay, ', 'Vaya… '] };
  let lastFiller = '';
  VOZ.fillers = [...new Set(Object.values(FILLERS).flat())]; // la voz grabada las trata como frases aparte
  const ACKS = ['Mmm, a ver…', 'Déjeme pensar…', 'A ver…', 'Un segundito…'];

  let speakToken = 0, speaking = false, lastText = '', lastOpts = {};
  function renderSubs(text) {
    let i = 0;
    va.innerHTML = text.split(/(\s+)/).map(w => { const s = i; i += w.length; return /\s+/.test(w) ? w : `<span data-i="${s}">${esc(w)}</span>`; }).join('');
    va.classList.add('karaoke');
  }
  let shown = -1;
  function karaoke(ci) {
    if (ci <= shown) return; shown = ci;
    va.querySelectorAll('span[data-i]').forEach(s => { if (+s.dataset.i <= ci) s.classList.add('on'); });
  }
  // Variedad: a veces usa el nombre de Carmen, a veces una muletilla; evita repetirse
  function humanize(text, opts) {
    const emo = opts.emo || 'calida';
    if (opts.filler && Math.random() < .5) {
      const f = pick((FILLERS[emo] || ['']).filter(x => x !== lastFiller)) || '';
      lastFiller = f;
      if (f && !/^[¡¿]/.test(text)) text = f + (/^[A-ZÁÉÍÓÚ][a-záéíóúñ]/.test(text) && !/^(Carmen|Laura|Pablo|Marta|VozAmiga)/.test(text) ? text.charAt(0).toLowerCase() + text.slice(1) : text);
    }
    return text;
  }

  function say(text, opts = {}) {
    if (typeof opts === 'function') opts = { then: opts };
    text = humanize(text, opts);
    lastText = text; lastOpts = opts;
    const my = ++speakToken;
    shown = -1; renderSubs(text);
    speaking = true; orb.classList.add('speaking', 'thinking'); orb.classList.remove('listening');
    hint.textContent = '…';
    const done = () => {
      if (my !== speakToken) return;
      speaking = false; karaoke(1e9);
      orb.classList.remove('speaking', 'thinking'); hint.textContent = handsFree ? 'Le escucho cuando quiera…' : 'Toque el círculo y hable';
      opts.then && opts.then();
      if (handsFree && !opts.noListen && !opts.then) setTimeout(() => { if (!speaking && handsFree) startListening(); }, 350);
    };
    VOZ.speak(text, {
      emo: opts.emo || 'calida', slow: opts.slow,
      onStart: () => { if (my !== speakToken) return; orb.classList.remove('thinking'); hint.textContent = 'VozAmiga le está hablando…'; updateEngineTag(); },
      onWord: (ci) => { if (my === speakToken) karaoke(ci); },
      onEnd: done
    });
  }
  const sayP = (t, o = {}) => new Promise(r => say(t, Object.assign({}, o, { then: r })));
  function stopAll() { speakToken++; routine++; speaking = false; VOZ.stop(); stopMusic(); orb.classList.remove('speaking', 'thinking'); }

  /* ---------- Sonidos suaves (campanilla) ---------- */
  let actx;
  const ac = () => (actx = actx || new (window.AudioContext || window.webkitAudioContext)());
  function chime() {
    try {
      const c = ac(), t = c.currentTime;
      [[880, 0], [1318.5, .16]].forEach(([f, d]) => { const o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0, t + d); g.gain.linearRampToValueAtTime(.12, t + d + .02); g.gain.exponentialRampToValueAtTime(.001, t + d + 1.1); o.connect(g); g.connect(c.destination); o.start(t + d); o.stop(t + d + 1.2); });
    } catch (e) { }
  }
  let musicNodes = [];
  function playJota() {
    stopMusic();
    const c = ac(), bpm = 168, beat = 60 / bpm; let t = c.currentTime + .1;
    const master = c.createGain(); master.gain.value = .1; master.connect(c.destination);
    C.jota.forEach(([m, d], k) => {
      const f = 440 * Math.pow(2, (m - 69) / 12);
      const o = c.createOscillator(), g = c.createGain(); o.type = 'triangle'; o.frequency.value = f;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + .02); g.gain.exponentialRampToValueAtTime(.01, t + d * beat * .95);
      o.connect(g); g.connect(master); o.start(t); o.stop(t + d * beat); musicNodes.push(o);
      // bajo y «castañuela» en cada compás
      if (k % 3 === 0) { const b = c.createOscillator(), bg = c.createGain(); b.type = 'sine'; b.frequency.value = f / 4; bg.gain.setValueAtTime(.6, t); bg.gain.exponentialRampToValueAtTime(.01, t + beat * 2); b.connect(bg); bg.connect(master); b.start(t); b.stop(t + beat * 2); musicNodes.push(b); }
      t += d * beat;
    });
    musicNodes.master = master; musicNodes.end = t;
    return (t - c.currentTime) * 1000;
  }
  function stopMusic() { musicNodes.forEach(n => { try { n.stop(); } catch (e) { } }); musicNodes = []; }

  /* =====================================================================
     ESCUCHA: reconocimiento, conversación continua y visualizador
     ===================================================================== */
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  let rec = null, listening = false, handsFree = false, gotResult = false;
  if (SR) {
    rec = new SR();
    rec.lang = 'es-ES'; rec.interimResults = true; rec.maxAlternatives = 1;
    rec.onresult = (e) => {
      let txt = '', final = false;
      for (let i = e.resultIndex; i < e.results.length; i++) { txt += e.results[i][0].transcript; if (e.results[i].isFinal) final = true; }
      you.textContent = txt;
      if (final) { gotResult = true; stopListening(); handle(txt); }
    };
    rec.onerror = (e) => {
      stopListening();
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { setHandsFree(false); hint.textContent = 'Micrófono bloqueado: use los botones de abajo'; }
      else if (e.error !== 'no-speech' && e.error !== 'aborted') hint.textContent = 'No le he oído bien. Toque otra vez.';
      $('#micStatus').textContent = 'Micrófono: ' + e.error;
    };
    rec.onend = () => {
      const wasListening = listening;
      if (listening) stopListening();
      if (handsFree && wasListening && !gotResult && !speaking) setTimeout(() => handsFree && !speaking && startListening(), 300);
    };
    $('#micStatus').textContent = 'Reconocimiento de voz disponible (es-ES).';
  } else {
    $('#micStatus').textContent = 'Este navegador no reconoce voz: use Chrome o Edge, o los botones.';
  }
  function startListening() {
    if (!rec) { hint.textContent = 'Use los botones o escriba abajo'; $('#typed').focus(); return; }
    if (speaking) stopAll();
    gotResult = false;
    try { rec.start(); listening = true; orb.classList.add('listening'); orb.classList.remove('speaking'); hint.textContent = 'Le escucho…'; you.textContent = ''; micOn(); }
    catch (e) { /* ya estaba escuchando */ }
  }
  function stopListening() { listening = false; orb.classList.remove('listening'); try { rec && rec.stop(); } catch (e) { } if (!speaking) hint.textContent = handsFree ? 'Le escucho cuando quiera…' : 'Toque el círculo y hable'; }
  orb.addEventListener('click', () => { if (speaking) { stopAll(); return; } listening ? stopListening() : startListening(); });
  document.addEventListener('keydown', (e) => { if (e.code === 'Space' && document.activeElement === document.body) { e.preventDefault(); orb.click(); } });

  const hfBtn = $('#hf');
  function setHandsFree(on) { handsFree = on; hfBtn.setAttribute('aria-pressed', on); hfBtn.classList.toggle('on', on); }
  hfBtn.addEventListener('click', () => {
    setHandsFree(!handsFree);
    if (handsFree) { if (!rec) { setHandsFree(false); return say('Para hablar sin tocar nada necesito un navegador con micrófono, como Chrome o Edge.'); } say(`Perfecto, ${nombre()}. Ahora puede hablarme cuando quiera, sin tocar nada.`, { emo: 'alegre' }); }
    else { stopListening(); hint.textContent = 'Toque el círculo y hable'; }
  });

  // Visualizador alrededor del círculo
  const viz = $('#viz'), vctx = viz.getContext('2d');
  let analyser = null, fdata = null, level = 0;
  function micOn() {
    if (analyser || !navigator.mediaDevices) return;
    navigator.mediaDevices.getUserMedia({ audio: true }).then(st => {
      const c = ac(); const src = c.createMediaStreamSource(st); analyser = c.createAnalyser(); analyser.fftSize = 128; src.connect(analyser); fdata = new Uint8Array(analyser.frequencyBinCount);
    }).catch(() => { });
  }
  function sizeViz() { const r = viz.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); viz.width = r.width * d; viz.height = r.height * d; }
  sizeViz(); addEventListener('resize', sizeViz);
  (function drawViz(now) {
    const W = viz.width, H = viz.height, cx = W / 2, cy = H / 2, N = 72;
    vctx.clearRect(0, 0, W, H);
    let bins = null;
    if (listening && analyser) { analyser.getByteFrequencyData(fdata); bins = fdata; }
    const t = now / 1000;
    const lv = VOZ.level();
    const talk = speaking ? (lv >= 0 && !orb.classList.contains('thinking') ? Math.min(1, .12 + lv * 1.1) : (.45 + .55 * Math.abs(Math.sin(t * 9.3) * Math.sin(t * 3.7)))) : 0;
    level += ((listening ? .35 : speaking ? talk : .08) - level) * .15;
    const R = Math.min(W, H) * .34;
    for (let i = 0; i < N; i++) {
      const a = i / N * Math.PI * 2 - Math.PI / 2;
      let v = bins ? bins[Math.floor((i < N / 2 ? i : N - i) / (N / 2) * bins.length * .7)] / 255 : level * (.55 + .45 * Math.sin(i * .9 + t * 4) * Math.sin(i * .37 - t * 2));
      v = Math.max(.04, Math.abs(v));
      const L = R * .08 + v * R * .5;
      vctx.strokeStyle = listening ? `rgba(143,179,154,${.35 + v * .6})` : `rgba(255,122,92,${.22 + v * .6})`;
      vctx.lineWidth = Math.max(2, W / 260); vctx.lineCap = 'round';
      vctx.beginPath(); vctx.moveTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); vctx.lineTo(cx + Math.cos(a) * (R + L), cy + Math.sin(a) * (R + L)); vctx.stroke();
    }
    requestAnimationFrame(drawViz);
  })(0);

  /* ---------- Entradas alternativas ---------- */
  document.querySelectorAll('[data-say]').forEach(b => b.addEventListener('click', () => { you.textContent = b.dataset.say; handle(b.dataset.say); }));
  $('#typebox').addEventListener('submit', (e) => { e.preventDefault(); const t = $('#typed').value.trim(); if (!t) return; you.textContent = t; $('#typed').value = ''; handle(t); });
  $('#moreBtn').addEventListener('click', () => { const l = $('#moreList'); l.hidden = !l.hidden; $('#moreBtn').setAttribute('aria-expanded', !l.hidden); $('#moreBtn').textContent = l.hidden ? 'Más ▾' : 'Menos ▴'; });

  /* ---------- Registro de indicadores (privacidad) ---------- */
  const logEl = $('#log');
  function logInd(txt) { const li = document.createElement('li'); li.textContent = `${VA.fmt.hora(Date.now())} · ${txt}`; logEl.prepend(li); }
  function turno() { VA.emit('charla', { segundos: 35 }); logInd('charla +35s'); }
  function animo(valor, motivo) { VA.emit('animo', { valor, fuente: motivo }); logInd(`ánimo ${valor}/5 (${motivo})`); }
  function actividad(tipo) { VA.emit('actividad', { actividad: tipo }); logInd(`actividad: ${tipo}`); }

  /* =====================================================================
     TARJETAS VISUALES (lo que «se ve» mientras habla)
     ===================================================================== */
  function showCard(html, cls = '') {
    card.innerHTML = `<article class="vcard ${cls}">${html}</article>`;
    requestAnimationFrame(() => card.firstElementChild && card.firstElementChild.classList.add('in'));
  }
  const clearCard = () => { card.innerHTML = ''; };

  /* =====================================================================
     MOTOR DE DIÁLOGO
     ===================================================================== */
  const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[¿?¡!.,;:«»"]/g, ' ').replace(/\s+/g, ' ').trim();
  let game = null, pending = null, receta = null, routine = 0, fallbackI = 0, temaI = 0;
  const RELS = 'nieto|nieta|hija|hijo|vecina|vecino|amiga|amigo|hermana|hermano|sobrina|sobrino';
  const SI = /^(si|sí|vale|claro|bueno|venga|por favor|de acuerdo|vale vale|si por favor|adelante|me parece bien|ok)\b/;
  const NO = /^(no|ahora no|dejalo|mejor no|luego|no gracias)\b/;

  function proximaMed() {
    const meds = S().recordatorios.filter(r => r.tipo === 'med');
    if (!meds.length) return null;
    const now = new Date(); const mins = now.getHours() * 60 + now.getMinutes();
    const withMin = meds.map(m => { const [h, mi] = (m.hora.match(/\d{1,2}:\d{2}/) || ['0:00'])[0].split(':').map(Number); return Object.assign({}, m, { min: h * 60 + (mi || 0) }); });
    return withMin.find(m => m.min >= mins) || withMin[0];
  }
  function medsHoy() { const d0 = new Date(); d0.setHours(0, 0, 0, 0); return S().eventos.filter(e => e.tipo === 'medicacion' && e.ts >= d0.getTime()); }

  function handle(raw) {
    const t = norm(raw);
    if (!t) return;
    stopAll();
    turno();

    // 1. Ayuda: siempre primero
    if (!/dios le ayuda/.test(t) && /\b(ayuda|socorro|auxilio|emergencia|me he caido|me cai|me caigo|no puedo levantarme|me duele el pecho|me ahogo)\b/.test(t)) return sos('voz');

    // 2. Parar cualquier cosa
    if (/^(para|calla|callate|silencio|basta|stop|vale ya)\b/.test(t)) { game = null; receta = null; pending = null; clearCard(); return say('De acuerdo, me callo. Aquí sigo si me necesita.', { emo: 'calma' }); }

    // 3. Respuesta a una pregunta de sí / no pendiente
    if (pending) {
      const p = pending; pending = null;
      if (p.libre) return p.libre(raw, t);
      if (SI.test(t)) return p.si();
      if (NO.test(t)) return p.no ? p.no() : say('Muy bien, como usted quiera.', { emo: 'calida' });
    }

    // 4. Juego en curso
    if (game) return gameStep(t);

    // 5. Repetir
    if (/(repite|repitelo|repitemelo|como dices|como has dicho|no te he oido|no te he entendido|mas despacio|que has dicho)/.test(t)) return say(lastText || 'Todavía no le he dicho nada.', Object.assign({}, lastOpts, { slow: true, filler: false }));

    // 6. Receta en curso: siguiente paso
    if (receta && /(siguiente|y luego|y despues|y ahora|continua|sigue|otro paso|vale)/.test(t)) return recetaPaso();

    // 7. Borrado (derecho RGPD)
    if (/(borra|olvida) (todo|lo que)/.test(t)) {
      VA.store.update(s => { s.memoria = {}; s.objetos = {}; });
      logInd('memoria borrada a petición de la usuaria');
      clearCard();
      return say(`De acuerdo, ${nombre()}. He olvidado todo lo que me había contado. Empezamos de cero cuando quiera.`, { emo: 'calma' });
    }

    // 8. Objetos: guardar y buscar
    const gObj = t.match(/(?:he dejado|he puesto|he guardado|dejo|guardo|pongo) (las |los |la |el |mis |mi )?([a-zñ]+(?: de [a-zñ]+)?) (en|encima de|debajo de|dentro de|junto a|al lado de|detras de) (.+)/);
    if (gObj) {
      const [, art0, obj, prep, lugar] = gObj;
      const art = (art0 || '').trim() === 'mis' ? 'sus ' : (art0 || '').trim() === 'mi' ? 'su ' : (art0 || '');
      VA.store.update(s => { s.objetos[obj] = { art, donde: `${prep} ${lugar}` }; });
      logInd('objeto guardado en su memoria privada');
      showCard(`<div class="vc-ico">📍</div><div><span class="vc-k">Lo recuerdo por usted</span><h3>${esc(obj)}</h3><p>${esc(prep + ' ' + lugar)}</p></div>`, 'row');
      return say(`Apuntado, ${nombre()}: ${obj}, ${prep} ${lugar}. Cuando lo busque, pregúnteme.`);
    }
    const bObj = t.match(/donde (?:estan|esta|he dejado|he puesto|he guardado|deje|puse|guarde|tengo) (?:las |los |la |el |mis |mi )?([a-zñ]+(?: de [a-zñ]+)?)/);
    if (bObj) {
      const objs = S().objetos || {}; const k = Object.keys(objs).find(o => o.startsWith(bObj[1]) || bObj[1].startsWith(o));
      if (k) {
        const o = typeof objs[k] === 'string' ? { art: '', donde: objs[k] } : objs[k];
        const pl = /s$/.test(k);
        showCard(`<div class="vc-ico">🔑</div><div><span class="vc-k">Usted me dijo</span><h3>${esc(k)}</h3><p>${esc(o.donde)}</p></div>`, 'row');
        return say(`Me dijo que ${o.art}${k} ${pl ? 'estaban' : 'estaba'} ${o.donde}. ¡Mire ahí, ${nombre()}!`, { emo: 'alegre' });
      }
      return say(`No me ha dicho dónde dejó ${bObj[1]}. La próxima vez dígame, por ejemplo, «he dejado ${bObj[1]} en el cajón», y yo me acuerdo.`);
    }

    // 9. Memoria: "mi nieto Pablo..."
    const mm = t.match(new RegExp(`\\bmi (${RELS}) ([a-zñ]+)`));
    if (mm && !/^(que|se|me|no|ya|va|viene|esta|ha|es|y|tambien)$/.test(mm[2])) {
      const nom = mm[2].charAt(0).toUpperCase() + mm[2].slice(1);
      VA.store.update(s => { s.memoria[mm[1]] = nom; });
      logInd(`memoria: ${mm[1]} (nombre guardado cifrado)`);
      animo(4, 'conversación animada');
      const extra = /viene|visita|sabado|domingo|manana|vendra/.test(t) ? ` ¡Qué alegría que venga a verla! Luego le pregunto qué tal fue.` : '';
      showCard(`<div class="vc-ico">💛</div><div><span class="vc-k">Memoria</span><h3>Su ${mm[1]}: ${esc(nom)}</h3><p>Me acordaré la próxima vez</p></div>`, 'row');
      return say(`Qué bonito, ${nombre()}. Me acordaré de ${nom}.${extra}`, { emo: 'alegre' });
    }

    // 10. Mensajes de la familia
    if (/(mensaje|recado|me ha (dicho|escrito|mandado)|algo de (laura|pablo|marta)|tengo (algo|correo))/.test(t)) return leerMensajes();

    // 11. Llamar a un familiar
    const ll = t.match(/(llama|llamar|llamame|telefonea|marca|habla con|hablar con|quiero hablar con) (?:a )?(?:mi )?(laura|hija|pablo|nieto|marta|vecina)/);
    if (ll) return llamar(ll[2]);

    // 12. Medicación
    if (/(pastilla|medicina|medicacion|sintrom|tension|me la he tomado|ya me la tome|tomado)/.test(t)) {
      if (/(ya me la he tomado|ya me la tome|me la he tomado|ya la he tomado|si me la tome|ya esta)/.test(t)) {
        const m = proximaMed();
        VA.emit('medicacion', { ok: 1, recordatorio: m ? m.id : null }); logInd('medicación tomada ✓');
        showCard(`<div class="vc-ico ok">✓</div><div><span class="vc-k">Medicación</span><h3>Tomada a las ${VA.fmt.hora(Date.now())}</h3><p>Su familia lo verá tranquila</p></div>`, 'row');
        return say(`Muy bien, ${nombre()}. Lo apunto: pastilla tomada. Así su familia está tranquila.`, { emo: 'alegre' });
      }
      const hoy = medsHoy();
      if (hoy.length) return say(`Sí, ${nombre()}. Hoy ya se ha tomado la pastilla, a las ${VA.fmt.hora(hoy[hoy.length - 1].ts)}. No hace falta que se tome otra.`);
      const m = proximaMed();
      if (m) showCard(`<div class="vc-ico">💊</div><div><span class="vc-k">Próxima toma</span><h3>${esc(m.hora)}</h3><p>${esc(m.texto)}</p></div>`, 'row');
      return say(m ? `Todavía no me consta, ${nombre()}. Le toca ${m.texto} a las ${m.hora}. Cuando se la tome, dígame «ya me la he tomado».` : 'No tengo ninguna medicina apuntada. Su familia puede añadirla desde su móvil.');
    }

    // 13. Agenda
    if (/(que tengo hoy|que hay hoy|que tengo manana|agenda|planes|que hago hoy|tengo algo)/.test(t)) return agenda(/manana/.test(t) ? 1 : 0);

    // 14. Citas
    if (/(cita|medico|medica|doctora|doctor|centro de salud|ambulatorio)/.test(t)) {
      const c = S().recordatorios.find(r => r.tipo === 'cita');
      if (c) showCard(`<div class="vc-ico">🩺</div><div><span class="vc-k">Cita médica</span><h3>${esc(c.hora)}</h3><p>${esc(c.texto)}</p></div>`, 'row');
      return say(c ? `Tiene ${c.texto} el ${c.hora}. Se lo recordaré el día antes, y si quiere aviso a Laura para que la acompañe.` : 'No tiene ninguna cita apuntada esta semana.');
    }

    // 15. Cumpleaños
    if (/(cumpleanos|cumple)/.test(t)) return cumples(t);

    // 16. Juegos
    if (/(refran)/.test(t)) return /(jugar|juego|completar|juguemos)/.test(t) ? gameStart('refranes') : refranSuelto();
    if (/(adivinanza|adivina)/.test(t)) return gameStart('adivinanzas');
    if (/(jugar|juego|juguemos|memoria|entretener|aburrida|aburrido)/.test(t)) return gameStart('memoria');

    // 17. Tiempo
    if (/(tiempo hace|que tiempo|llover|llueve|lluvia|calor|frio|temperatura|cierzo|viento|paraguas|abrigo)/.test(t)) return tiempo();

    // 18. Entretenimiento
    if (/(chiste|algo gracioso|hazme reir|hacerme reir)/.test(t)) return chiste();
    if (/(cuento|historia|cuentame algo bonito)/.test(t)) return cuento();
    if (/(curiosidad|algo interesante|sabias que|dato)/.test(t)) return curiosidad();
    if (/(jota|musica|cancion|canta|cantar|pon algo)/.test(t)) return musica();

    // 19. Recetas
    const rc = t.match(/(migas|tortilla|sopa de ajo|sopa|receta|cocinar|que hago de comer|que como hoy)/);
    if (rc) return recetaStart(rc[1]);

    // 20. Bienestar físico
    if (/(respirar|respiracion|relajar|relajarme|nerviosa|nervioso|ansiedad|no puedo dormir|agobiada)/.test(t)) return respirar();
    if (/(gimnasia|ejercicio|moverme|estirar|estiramientos)/.test(t)) return gimnasia();
    const dol = t.match(/(?:me duele|me duelen|dolor de|tengo dolor en) (?:la |el |los |las |mi |mis )?([a-zñ]+)/);
    if (dol || /(mareada|mareado|mareo|me encuentro mal|no me encuentro bien)/.test(t)) return sintoma(dol ? dol[1] : 'mareo');

    // 21. Buenas noches (rutina)
    if (/(buenas noches|me voy a (dormir|acostar)|a la cama|hasta manana)/.test(t)) return buenasNoches();

    // 22. Ánimo bajo
    if (/(triste|sola\b|solo\b|me siento sola|deprimid|llorar|llorando|no tengo ganas|desanimad|\bmal\b|cansad|echo de menos)/.test(t)) {
      animo(2, 'expresa tristeza');
      const nieto = S().memoria.nieto;
      pending = { si: () => pick([chiste, cuento, musica])(), no: () => say(`Entonces cuénteme, ${nombre()}, ¿qué le ronda por la cabeza? Le escucho.`, { emo: 'calma' }) };
      showCard(`<div class="vc-ico">🤍</div><div><span class="vc-k">Estoy con usted</span><h3>Un día gris también pasa</h3><p>¿Un cuento, un chiste o una jota?</p></div>`, 'row soft');
      return say(pick([
        `Vaya, ${nombre()}, siento que hoy esté así. Estoy aquí con usted. ¿Quiere que le cuente algo bonito para animarnos?`,
        `Es normal tener días grises, ${nombre()}.${nieto ? ` Seguro que a su nieto ${nieto} le encantaría oírla.` : ''} ¿Le apetece que le cuente algo para distraernos?`
      ]), { emo: 'triste' });
    }

    // 23. Ánimo bueno
    if (/(bien|contenta|contento|estupend|genial|feliz|fenomenal|alegre|de maravilla)/.test(t) && !/no (estoy|me siento|me encuentro) bien/.test(t)) {
      animo(4.5, 'se siente bien');
      return say(`¡Cuánto me alegro, ${nombre()}! Así da gusto. ¿Ha salido hoy a dar un paseo?`, { emo: 'alegre', filler: true });
    }

    // 24. Recuerdos
    if (/(te acuerdas|recuerdas|que te conte|sabes quien|que sabes de mi)/.test(t)) {
      const mem = S().memoria; const ks = Object.keys(mem).filter(k => RELS.includes(k));
      if (!ks.length) return say('Todavía no me ha contado de su familia. Me encantaría que me hablara de ellos.');
      showCard(`<div class="vc-ico">💛</div><div><span class="vc-k">Lo que recuerdo</span><h3>${ks.map(k => `${esc(mem[k])} <small>(${k})</small>`).join(' · ')}</h3>${mem.gusto ? `<p>Le gustan ${esc(mem.gusto)}</p>` : ''}</div>`, 'row');
      return say(`Claro que me acuerdo. ${ks.map(k => `Su ${k} se llama ${mem[k]}`).join('. ')}. ${mem.gusto ? `Y sé que le gustan ${mem.gusto}.` : ''}`);
    }

    // 25. Quién eres
    if (/(quien eres|como te llamas|que eres|eres una maquina|eres de verdad)/.test(t)) return say(`Soy VozAmiga, ${nombre()}. Una voz para hacerle compañía, recordarle sus cosas y avisar a su familia si me necesita. No soy una persona, pero estoy siempre al otro lado.`);

    // 26. Saludo
    if (/^(hola|buenos|buenas|buen dia|que tal|vozamiga|hey|como estas)/.test(t) || /(buenos dias|buenas tardes)/.test(t)) {
      const mem = S().memoria; const m = proximaMed();
      const recuerdo = mem.nieto ? ` Ayer me contó que venía su nieto ${mem.nieto}… ¿qué tal fue?` : ' ¿Qué tal ha dormido?';
      const med = m && !medsHoy().length ? ` Recuerde que a las ${m.hora} toca ${m.texto}.` : '';
      const unread = (S().mensajes || []).filter(x => !x.leido && x.para === 'Carmen').length;
      const msg = unread ? ` Y tiene ${unread === 1 ? 'un mensaje' : unread + ' mensajes'} de su familia.` : '';
      animo(3.5, 'saludo');
      weatherHeader();
      return say(`${saludoBase()}, ${nombre()}.${recuerdo}${med}${msg}`, { emo: 'alegre' });
    }

    // 27. Hora / día
    if (/(que hora|la hora)/.test(t)) return say(`Son las ${new Date().toLocaleTimeString('es-ES', { hour: 'numeric', minute: '2-digit' })}, ${nombre()}.`);
    if (/(que dia|dia es hoy|fecha|en que mes)/.test(t)) return say(`Hoy es ${VA.fmt.fecha(Date.now())}.`);

    // 28. Gracias / despedida
    if (/(gracias|adios|hasta luego|me voy)/.test(t)) return say(`A usted, ${nombre()}. Aquí estaré cuando me necesite. Siempre al otro lado.`, { emo: 'calida' });

    // 29. Conversación general (con temas que propone la familia)
    const mem = S().memoria, temas = S().temas || [];
    const genericas = [
      `Qué interesante, ${nombre()}. Cuénteme más, que me gusta mucho escucharla.`,
      temas.length ? `Por cierto, ${nombre()}, ¿qué me cuenta de ${temas[temaI++ % temas.length]}?` : `¿Y eso cómo fue? Me encanta cuando me cuenta sus cosas.`,
      mem.gusto ? `Oiga, ${nombre()}, ¿cómo va ${mem.gusto.split(' y ')[1] || mem.gusto}? Hace días que no me cuenta.` : `¿Qué ha hecho hoy de bueno, ${nombre()}?`,
      `Le escucho, ${nombre()}. ¿Quiere que luego juguemos un ratito o le cuento un chiste?`
    ];
    animo(3.5, 'conversación');
    return say(genericas[fallbackI++ % genericas.length], { filler: true });
  }

  /* =====================================================================
     FUNCIONES
     ===================================================================== */
  /* ---------- Tiempo real (Open-Meteo, sin clave) ---------- */
  const WX = (c) => c === 0 ? ['☀️', 'despejado'] : c <= 2 ? ['🌤️', 'con algunas nubes'] : c === 3 ? ['☁️', 'nublado'] : c <= 48 ? ['🌫️', 'con niebla'] : c <= 67 ? ['🌧️', 'lluvioso'] : c <= 77 ? ['❄️', 'con nieve'] : c <= 82 ? ['🌦️', 'con chubascos'] : ['⛈️', 'con tormenta'];
  let wxCache = null;
  async function getWx() {
    if (wxCache && Date.now() - wxCache.ts < 15 * 60000) return wxCache;
    const r = await fetch('https://api.open-meteo.com/v1/forecast?latitude=41.65&longitude=-0.88&current=temperature_2m,weather_code,wind_speed_10m&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=Europe%2FMadrid&forecast_days=1');
    const j = await r.json();
    wxCache = { ts: Date.now(), t: Math.round(j.current.temperature_2m), code: j.current.weather_code, wind: Math.round(j.current.wind_speed_10m), max: Math.round(j.daily.temperature_2m_max[0]), min: Math.round(j.daily.temperature_2m_min[0]), rain: j.daily.precipitation_probability_max[0] };
    return wxCache;
  }
  function weatherHeader() { getWx().then(w => { const el = $('#wx'); el.hidden = false; el.textContent = `${WX(w.code)[0]} ${w.t}°`; }).catch(() => { }); }
  async function tiempo() {
    actividad('tiempo');
    const ciudad = S().perfil.ciudad;
    showCard(`<div class="vc-ico spin">⛅</div><div><span class="vc-k">${esc(ciudad)}</span><h3>Mirando el cielo…</h3></div>`, 'row');
    try {
      const w = await getWx(); const [ico, desc] = WX(w.code);
      const cierzo = w.wind >= 25;
      showCard(`<div class="wx-big"><span class="wx-ico">${ico}</span><b>${w.t}°</b></div><div><span class="vc-k">${esc(ciudad)} · ahora</span><h3>Día ${desc}</h3><div class="wx-row"><span>↑ ${w.max}°</span><span>↓ ${w.min}°</span><span>💧 ${w.rain}%</span><span>🌬️ ${w.wind} km/h</span></div></div>`, 'row wx');
      const consejo = w.rain >= 50 ? ' Si sale, coja el paraguas.' : w.max >= 30 ? ' Hace calor: beba agua y evite salir a mediodía.' : w.min <= 5 ? ' Hace frío: abríguese bien si sale.' : cierzo ? ' Sopla el cierzo, así que póngase algo de abrigo.' : ' Buen día para dar un paseo.';
      say(`En ${ciudad} ahora hace ${w.t} grados y el día está ${desc}. La máxima será de ${w.max} y la mínima de ${w.min}.${consejo}`, { filler: true });
    } catch (e) {
      showCard(`<div class="vc-ico">🌤️</div><div><span class="vc-k">${esc(ciudad)}</span><h3>Sin conexión al tiempo</h3><p>Dato no disponible ahora</p></div>`, 'row');
      say(`Ahora mismo no puedo consultar el tiempo, ${nombre()}. Por si acaso, si sale, abríguese un poco.`);
    }
  }

  function chiste() {
    actividad('chiste'); animo(4, 'se ríe');
    const [q, a] = pick(C.chistes);
    showCard(`<div class="vc-ico">😄</div><div><span class="vc-k">Un chiste</span><h3>${esc(q)}</h3><p class="reveal">${esc(a)}</p></div>`, 'row joke');
    sayP(q, { emo: 'juego' }).then(() => wait(700)).then(() => { card.querySelector('.reveal') && card.querySelector('.reveal').classList.add('on'); say(a + ' ¡Ja, ja! ¿Le cuento otro?', { emo: 'alegre' }); pending = { si: chiste }; });
  }
  function refranSuelto() {
    actividad('refrán');
    const [a, b] = pick(C.refranes);
    showCard(`<div class="vc-ico">🗣️</div><div><span class="vc-k">Refrán</span><h3>${esc(a)}… <em>${esc(b)}</em></h3></div>`, 'row');
    say(`Ahí va uno: ${a}, ${b}. ¿Quiere que juguemos a completar refranes?`, { emo: 'alegre' });
    pending = { si: () => gameStart('refranes') };
  }
  function curiosidad() {
    actividad('curiosidad');
    const c = pick(C.curiosidades);
    showCard(`<div class="vc-ico">💡</div><div><span class="vc-k">¿Sabía que…?</span><h3>${esc(c)}</h3></div>`, 'row');
    say(`¿Sabía que… ${c.charAt(0).toLowerCase() + c.slice(1)}`, { filler: true });
  }
  async function cuento() {
    actividad('cuento'); const my = ++routine;
    const c = pick(C.cuentos);
    showCard(`<div class="book"><span class="vc-k">Cuento</span><h3>${esc(c.t)}</h3><div class="pages">${c.p.map((p, i) => `<p data-p="${i}">${esc(p)}</p>`).join('')}</div></div>`, 'story');
    await sayP(`Le cuento uno que se llama «${c.t}».`, { emo: 'cuento' });
    for (let i = 0; i < c.p.length; i++) {
      if (my !== routine) return;
      card.querySelectorAll('[data-p]').forEach(p => p.classList.toggle('on', +p.dataset.p === i));
      await sayP(c.p[i], { emo: 'cuento' });
      await wait(250);
    }
    if (my === routine) { animo(4, 'cuento escuchado'); say('Y colorín, colorado, este cuento se ha acabado. ¿Le ha gustado?', { emo: 'alegre' }); pending = { si: () => say('¡Qué bien! Mañana le cuento otro.', { emo: 'alegre' }), no: () => say('Vaya, mañana le busco uno mejor.') }; }
  }
  function musica() {
    actividad('música'); animo(4, 'música');
    showCard(`<div class="notes"><i>♪</i><i>♫</i><i>♪</i><i>♬</i></div><div><span class="vc-k">Música</span><h3>Una jotica aragonesa</h3><p>Diga «para» cuando quiera</p></div>`, 'row music');
    sayP('¡Allá va una jotica, para alegrar el día!', { emo: 'alegre' }).then(() => {
      const my = routine; const ms = playJota();
      setTimeout(() => { if (my === routine) { clearCard(); say(`¡Olé, ${nombre()}! ¿Se la sabía?`, { emo: 'alegre' }); } }, ms + 300);
    });
  }

  /* ---------- Recetas paso a paso ---------- */
  function recetaStart(k) {
    const key = /tortilla/.test(k) ? 'tortilla' : /sopa/.test(k) ? 'sopa' : /migas/.test(k) ? 'migas' : pick(Object.keys(C.recetas));
    const r = C.recetas[key]; receta = { r, paso: -1 }; actividad('receta');
    renderReceta();
    say(`¡Qué buena idea! ${r.t}. Necesita: ${r.ing.slice(0, -1).join(', ')} y ${r.ing.slice(-1)}. Cuando tenga todo, dígame «siguiente» y le voy diciendo los pasos.`, { emo: 'alegre' });
  }
  function renderReceta() {
    const { r, paso } = receta;
    showCard(`<div class="rec"><div class="rec-h"><span class="vc-ico">${r.ico}</span><div><span class="vc-k">Receta</span><h3>${esc(r.t)}</h3></div></div>
      <ul class="ing">${r.ing.map(i => `<li>${esc(i)}</li>`).join('')}</ul>
      <ol class="steps">${r.p.map((p, i) => `<li class="${i < paso ? 'done' : i === paso ? 'on' : ''}">${esc(p)}</li>`).join('')}</ol>
      <div class="rec-bar"><i style="width:${Math.max(0, (paso + 1) / r.p.length * 100)}%"></i></div></div>`, 'recipe');
  }
  function recetaPaso() {
    receta.paso++;
    const { r, paso } = receta;
    if (paso >= r.p.length) { receta = null; animo(4, 'cocina'); return say('¡Y ya está! Que aproveche. Seguro que le ha quedado buenísimo.', { emo: 'alegre' }); }
    renderReceta();
    say(`Paso ${paso + 1}. ${r.p[paso]}${paso === r.p.length - 1 ? '' : ' Dígame «siguiente» cuando esté.'}`);
  }

  /* ---------- Respiración guiada y gimnasia ---------- */
  async function respirar() {
    actividad('respiración'); const my = ++routine;
    showCard(`<div class="breath"><div class="b-circle"><span>Prepárese</span></div></div><div><span class="vc-k">Respiración</span><h3>Tres respiraciones tranquilas</h3><p>Siga el círculo</p></div>`, 'row breathe');
    const bc = () => card.querySelector('.b-circle'), lbl = (t) => { const c = bc(); if (c) c.querySelector('span').textContent = t; };
    await sayP(`Vamos a respirar juntas, ${nombre()}. Póngase cómoda y siga mi voz.`, { emo: 'calma' });
    for (let i = 0; i < 3; i++) {
      if (my !== routine) return;
      bc() && (bc().className = 'b-circle in'); lbl('Inspire');
      await sayP('Inspire despacio por la nariz…', { emo: 'calma' }); await wait(2600);
      if (my !== routine) return;
      bc() && (bc().className = 'b-circle hold'); lbl('Mantenga');
      await sayP('Mantenga.', { emo: 'calma' }); await wait(1200);
      if (my !== routine) return;
      bc() && (bc().className = 'b-circle out'); lbl('Suelte');
      await sayP('Y suelte el aire por la boca, muy despacito…', { emo: 'calma' }); await wait(3000);
    }
    if (my !== routine) return;
    lbl('¡Muy bien!'); animo(4, 'relajación');
    say('Muy bien. ¿Se nota más tranquila? Cuando quiera lo repetimos.', { emo: 'calma' });
  }
  async function gimnasia() {
    actividad('gimnasia'); const my = ++routine;
    const G = C.gimnasia;
    const draw = (i) => showCard(`<div class="gym"><div class="g-ico">${G[i].e}</div><div><span class="vc-k">Gimnasia suave · ${i + 1} de ${G.length}</span><h3>${esc(G[i].t)}</h3><p>${esc(G[i].d)}</p><div class="g-bar"><i></i></div></div></div>`, 'gymcard');
    await sayP(`¡Vamos a movernos un poquito, ${nombre()}! Siempre sentada y sin forzar. Si algo le molesta, paramos.`, { emo: 'alegre' });
    for (let i = 0; i < G.length; i++) {
      if (my !== routine) return;
      draw(i);
      await sayP(G[i].d, { emo: 'calida' });
      const bar = card.querySelector('.g-bar i'); if (bar) { bar.style.transition = 'width 6s linear'; requestAnimationFrame(() => bar.style.width = '100%'); }
      await wait(6000);
    }
    if (my !== routine) return;
    animo(4.2, 'ejercicio');
    say(`¡Estupendo, ${nombre()}! Cinco minutos de gimnasia hechos. Su cuerpo se lo agradece.`, { emo: 'alegre' });
  }

  /* ---------- Síntomas ---------- */
  function sintoma(zona) {
    const z = zona === 'mareo' ? 'mareo' : zona;
    VA.emit('sintoma', { zona: z }); logInd(`síntoma: ${z} (sin detalles)`);
    animo(2.5, 'malestar');
    showCard(`<div class="vc-ico warn">🩹</div><div><span class="vc-k">Me preocupo por usted</span><h3>${z === 'mareo' ? 'Se encuentra mareada' : 'Le duele ' + esc(z)}</h3><p>¿Aviso a Laura?</p></div>`, 'row warn');
    pending = {
      si: () => { VA.emit('alerta', { nivel: 'info', motivo: z === 'mareo' ? 'Dice que se encuentra mareada' : `Dice que le duele ${z}`, origen: 'voz', estado: 'detectada' }); logInd('aviso informativo a la familia'); say(`Hecho. Le he dicho a Laura que ${z === 'mareo' ? 'está mareada' : 'le duele ' + z}. Ella la llamará. Si empeora, diga «ayuda».`); },
      no: () => say(`De acuerdo. Lo apunto para el resumen y mañana le pregunto qué tal sigue. Si empeora, diga «ayuda» y aviso enseguida.`, { emo: 'calma' })
    };
    say(z === 'mareo'
      ? `Vaya, ${nombre()}. Siéntese tranquila y beba un poco de agua. ¿Quiere que avise a Laura?`
      : `Lo siento, ${nombre()}. Que le duela ${z} es muy molesto. No haga esfuerzos. ¿Quiere que avise a Laura para que lo sepa?`, { emo: 'calma' });
  }

  /* ---------- Llamadas y mensajes con la familia ---------- */
  let llamada = null;
  function llamar(quien) {
    const fam = S().familiares;
    const f = fam.find(x => x.nombre.toLowerCase() === quien) || fam.find(x => x.relacion.toLowerCase() === quien) || fam[0];
    const ev = VA.emit('llamada', { a: f.nombre, estado: 'sonando' });
    llamada = { id: ev.id, nombre: f.nombre };
    logInd(`llamada a ${f.relacion.toLowerCase()}`);
    showCard(`<div class="call"><div class="avatar">${esc(f.nombre[0])}<i></i><i></i></div><div><span class="vc-k">Llamando…</span><h3>${esc(f.nombre)}</h3><p>${esc(f.relacion)} · ${esc(f.tel)}</p></div></div>`, 'callcard');
    say(`Ahora mismo llamo a ${f.nombre}. Un momentito, ${nombre()}.`, { noListen: true });
    const id = ev.id;
    setTimeout(() => { if (llamada && llamada.id === id) { llamada = null; showCard(`<div class="vc-ico">📞</div><div><span class="vc-k">Sin respuesta</span><h3>${esc(f.nombre)} no contesta</h3><p>Le he dejado aviso para que la llame</p></div>`, 'row'); VA.updateEvent(id, { estado: 'perdida' }); say(`${f.nombre} no contesta ahora, ${nombre()}. Le he dejado aviso y la llamará en cuanto pueda.`); } }, 25000);
  }
  function leerMensajes() {
    const ms = (S().mensajes || []).filter(m => m.para === 'Carmen' && !m.leido);
    if (!ms.length) {
      const last = (S().mensajes || []).filter(m => m.para === 'Carmen').slice(-1)[0];
      return say(last ? `No tiene mensajes nuevos. El último era de ${last.de}: «${last.texto}»` : 'No tiene mensajes nuevos, ' + nombre() + '.');
    }
    const m = ms[ms.length - 1]; // primero el más reciente
    VA.store.update(s => { const x = s.mensajes.find(y => y.id === m.id); if (x) x.leido = Date.now(); });
    VA.emit('mensaje-leido', { ref: m.id }); updateBadge();
    showCard(`<div class="msg"><div class="avatar sm">${esc(m.de[0])}</div><div><span class="vc-k">Mensaje de ${esc(m.de)} · ${VA.fmt.hora(m.ts)}</span><h3>«${esc(m.texto)}»</h3></div></div>`, 'msgcard');
    sayP(`Le leo el mensaje de ${m.de}. Dice: «${m.texto}»`, { emo: 'alegre' }).then(() => {
      say(`¿Quiere contestarle algo a ${m.de}?`, { emo: 'calida' });
      pending = {
        si: () => { say('Dígame lo que quiere que le diga y yo se lo envío.'); pending = { libre: (raw) => responder(m.de, raw) }; },
        no: () => say(ms.length > 1 ? `Muy bien. Tiene ${ms.length - 1} mensaje${ms.length > 2 ? 's' : ''} más. Dígame «mensajes» para oírlos.` : 'Muy bien. Le diré que lo ha escuchado.')
      };
    });
  }
  function responder(para, raw) {
    const texto = raw.trim().replace(/^(dile|dile que|que)\s+/i, '');
    const m = { id: 'r' + Date.now(), ts: Date.now(), de: nombre(), para, texto, leido: false };
    VA.store.update(s => { s.mensajes.push(m); });
    VA.emit('mensaje', { ref: m.id, de: m.de, para });
    logInd(`mensaje de voz enviado a ${para} (elegido por ella)`);
    showCard(`<div class="msg out"><div><span class="vc-k">Enviado a ${esc(para)}</span><h3>«${esc(texto)}»</h3></div><div class="avatar sm">✓</div></div>`, 'msgcard');
    say(`Enviado. ${para} lo verá en su móvil enseguida.`, { emo: 'alegre' });
  }
  function updateBadge() {
    const n = (S().mensajes || []).filter(m => m.para === 'Carmen' && !m.leido).length;
    $('#msgBadge').hidden = !n; $('#msgCount').textContent = n;
  }
  $('#msgBadge').addEventListener('click', () => { you.textContent = '¿Tengo mensajes?'; handle('¿Tengo mensajes?'); });

  /* ---------- Agenda, cumpleaños y rutina de noche ---------- */
  function agenda(off) {
    const key = VA.dayKey(off), s = S();
    const items = [];
    s.recordatorios.filter(r => r.tipo === 'med').forEach(r => items.push({ h: r.hora, t: r.texto, ico: '💊', ok: off === 0 && medsHoy().length && r.hora < new Date().toTimeString().slice(0, 5) }));
    (s.agenda || []).filter(a => a.dia === key).forEach(a => items.push({ h: a.hora, t: a.texto, ico: '🗓️' }));
    const dname = new Date(Date.now() + off * 864e5).toLocaleDateString('es-ES', { weekday: 'long' });
    s.recordatorios.filter(r => r.tipo === 'cita' && norm(r.hora).includes(norm(dname))).forEach(r => items.push({ h: (r.hora.match(/\d{1,2}:\d{2}/) || [''])[0], t: r.texto, ico: '🩺' }));
    const md = key.slice(5);
    (s.cumples || []).filter(c => c.fecha === md).forEach(c => items.push({ h: '', t: `cumpleaños de ${c.nombre}`, ico: '🎂' }));
    items.sort((a, b) => (a.h || '99').localeCompare(b.h || '99'));
    actividad('agenda');
    showCard(`<div class="agenda"><span class="vc-k">${off ? 'Mañana' : 'Hoy'} · ${esc(VA.fmt.fecha(Date.now() + off * 864e5))}</span><ul>${items.map(i => `<li class="${i.ok ? 'ok' : ''}"><b>${esc(i.h || '·')}</b><span>${i.ico}</span>${esc(i.t)}</li>`).join('') || '<li>Día libre</li>'}</ul></div>`, 'agcard');
    if (!items.length) return say(`${off ? 'Mañana' : 'Hoy'} no tiene nada apuntado, ${nombre()}. Día tranquilo.`);
    say(`${off ? 'Mañana' : 'Hoy'} tiene: ${items.map(i => `${i.h ? 'a las ' + i.h + ', ' : ''}${i.t}`).join('; ')}.`);
  }
  function cumples(t) {
    const cs = S().cumples || []; if (!cs.length) return say('No tengo cumpleaños apuntados.');
    const c = cs.find(x => t.includes(norm(x.nombre)) || t.includes(x.relacion)) || cs.map(x => { const [m, d] = x.fecha.split('-').map(Number); let dt = new Date(new Date().getFullYear(), m - 1, d); if (dt < new Date().setHours(0, 0, 0, 0)) dt.setFullYear(dt.getFullYear() + 1); return Object.assign({ dt }, x); }).sort((a, b) => a.dt - b.dt)[0];
    const [m, d] = c.fecha.split('-').map(Number); let dt = new Date(new Date().getFullYear(), m - 1, d); if (dt < new Date().setHours(0, 0, 0, 0)) dt.setFullYear(dt.getFullYear() + 1);
    const dias = Math.round((dt - new Date().setHours(0, 0, 0, 0)) / 864e5);
    showCard(`<div class="vc-ico">🎂</div><div><span class="vc-k">Cumpleaños</span><h3>${esc(c.nombre)} · ${dt.toLocaleDateString('es-ES', { day: 'numeric', month: 'long' })}</h3><p>${dias === 0 ? '¡Es hoy!' : `Faltan ${dias} días`}</p></div>`, 'row');
    if (dias === 0) { pending = { si: () => llamar(c.nombre.toLowerCase()) }; return say(`¡Hoy es el cumpleaños de ${c.nombre}! ¿Quiere que le llamemos para felicitarle?`, { emo: 'alegre' }); }
    say(`El cumpleaños de ${c.nombre}, su ${c.relacion}, es el ${dt.toLocaleDateString('es-ES', { day: 'numeric', month: 'long' })}. Faltan ${dias} días. Se lo recordaré la víspera.`);
  }
  function buenasNoches() {
    VA.emit('rutina', { rutina: 'noche' }); logInd('rutina de buenas noches');
    const noche = S().recordatorios.filter(r => r.tipo === 'med' && r.hora >= '18:00');
    const d0 = new Date(); d0.setHours(18, 0, 0, 0);
    const tomadaNoche = S().eventos.some(e => e.tipo === 'medicacion' && e.ts >= d0.getTime());
    const manana = (S().agenda || []).filter(a => a.dia === VA.dayKey(1));
    let txt = `Buenas noches, ${nombre()}.`;
    if (noche.length && !tomadaNoche) txt += ` Antes de acostarse, ¿se ha tomado ${noche[0].texto}?`;
    else txt += ` Mañana tiene ${manana.length ? manana.map(a => `${a.texto} a las ${a.hora}`).join(' y ') : 'el día libre'}.`;
    showCard(`<div class="vc-ico">🌙</div><div><span class="vc-k">Rutina de noche</span><h3>Que descanse, ${esc(nombre())}</h3><p>${manana.length ? 'Mañana: ' + esc(manana.map(a => a.hora + ' ' + a.texto).join(' · ')) : 'Mañana, día libre'}</p></div>`, 'row night');
    if (noche.length && !tomadaNoche) {
      pending = { si: () => { VA.emit('medicacion', { ok: 1, recordatorio: noche[0].id }); logInd('medicación tomada ✓'); offerBreath(); }, no: () => { say(`Pues tómesela ahora, ${nombre()}, y luego me dice «ya me la he tomado». Le espero.`); } };
      return say(txt, { emo: 'calma' });
    }
    say(txt + ' ¿Quiere que hagamos unas respiraciones para dormir mejor?', { emo: 'calma' });
    pending = { si: respirar, no: () => say('Que descanse. Hasta mañana, aquí estaré.', { emo: 'calma' }) };
  }
  function offerBreath() { say('Muy bien. ¿Hacemos unas respiraciones para dormir mejor?', { emo: 'calma' }); pending = { si: respirar, no: () => say('Que descanse. Hasta mañana.', { emo: 'calma' }) }; }

  /* =====================================================================
     JUEGOS (memoria, refranes, adivinanzas)
     ===================================================================== */
  const LISTAS = [['manzana', 'reloj', 'guitarra'], ['tren', 'paraguas', 'naranja'], ['perro', 'ventana', 'limón'], ['sombrero', 'luna', 'cuchara']];
  const FRUTAS = ['manzana', 'pera', 'platano', 'naranja', 'fresa', 'uva', 'uvas', 'melon', 'sandia', 'kiwi', 'limon', 'melocoton', 'cereza', 'cerezas', 'pina', 'mandarina', 'albaricoque', 'ciruela', 'higo', 'higos', 'granada', 'mango'];
  function gameCard() {
    const lab = { memoria: 'Juego de memoria', refranes: 'Complete el refrán', adivinanzas: 'Adivinanzas' }[game.tipo];
    const extra = game.tipo === 'refranes' && game.items[game.ronda - 1] ? `<h3>${esc(game.items[game.ronda - 1][0])}…</h3>` : game.tipo === 'adivinanzas' && game.items[game.ronda - 1] ? `<h3>${esc(game.items[game.ronda - 1][0])}</h3>` : `<h3>Ronda ${game.ronda}</h3>`;
    showCard(`<div class="game"><span class="vc-k">${lab}</span>${extra}<div class="g-dots">${[1, 2, 3].map(i => `<i class="${i < game.ronda ? (game.res[i - 1] ? 'ok' : 'ko') : i === game.ronda ? 'on' : ''}">${i}</i>`).join('')}</div><span class="g-score">${game.aciertos} ★</span></div>`, 'gamecard');
  }
  function gameStart(tipo) {
    actividad('juego: ' + tipo);
    if (tipo === 'memoria') {
      const lista = pick(LISTAS);
      game = { tipo, ronda: 1, aciertos: 0, lista, res: [] }; gameCard();
      return say(`¡Vamos a jugar, ${nombre()}! Primera ronda. Escuche bien estas tres palabras: ${lista.join('… ')}. Ahora, repítamelas.`, { emo: 'juego' });
    }
    const src = tipo === 'refranes' ? C.refranes : C.adivinanzas;
    const items = [...src].sort(() => Math.random() - .5).slice(0, 3);
    game = { tipo, ronda: 1, aciertos: 0, items, res: [] }; gameCard();
    if (tipo === 'refranes') return say(`¡A ver qué tal se le dan los refranes! Yo empiezo y usted termina. ${items[0][0]}…`, { emo: 'juego' });
    return say(`¡Vamos con las adivinanzas! Escuche: ${items[0][0]}`, { emo: 'juego' });
  }
  function gameEnd() {
    const total = game.aciertos;
    VA.emit('juego', { aciertos: total, total: 3, juego: game.tipo }); logInd(`juego (${game.tipo}) ${total}/3`);
    animo(4, 'juego completado');
    game.ronda = 4; gameCard();
    const msg = `Ha acertado ${total} de 3. ${total >= 2 ? '¡Tiene una cabeza estupenda!' : 'Mañana lo volvemos a intentar, ya verá.'}`;
    game = null;
    return msg;
  }
  function gameStep(t) {
    if (/(dejalo|no quiero jugar|ya no quiero|parar el juego)/.test(t)) { game = null; clearCard(); return say('De acuerdo, lo dejamos aquí. ¡Lo ha hecho muy bien!'); }
    if (game.tipo === 'refranes' || game.tipo === 'adivinanzas') {
      const it = game.items[game.ronda - 1];
      const ref = game.tipo === 'refranes';
      const ok = new RegExp('(^| )(' + (ref ? it[2] : it[1]) + ')').test(t);
      game.res.push(ok); game.aciertos += ok ? 1 : 0;
      const fb = ref ? (ok ? `¡Eso es! ${it[0]}, ${it[1]}.` : `Casi. Es: ${it[0]}, ${it[1]}.`) : (ok ? pick(['¡Muy bien, acertó!', '¡Exacto!', '¡Eso es!']) : `¡Casi! Era ${it[2]}.`);
      game.ronda++;
      if (game.ronda > 3) return say(`${fb} ${gameEnd()}`, { emo: 'alegre' });
      gameCard();
      const nx = game.items[game.ronda - 1];
      return say(`${fb} ${game.tipo === 'refranes' ? `Siguiente: ${nx[0]}…` : `Otra: ${nx[0]}`}`, { emo: 'juego' });
    }
    if (game.ronda === 1) {
      const n = game.lista.filter(w => t.includes(norm(w))).length;
      game.res.push(n === 3); game.aciertos += n === 3 ? 1 : 0; game.ronda = 2; gameCard();
      return say(`${n === 3 ? '¡Perfecto, las tres!' : n ? `Ha recordado ${n} de 3. ¡Muy bien!` : 'Eran ' + game.lista.join(', ') + '. ¡No pasa nada!'} Segunda ronda: dígame tres frutas.`, { emo: 'juego' });
    }
    if (game.ronda === 2) {
      const n = FRUTAS.filter(f => new RegExp(`\\b${f}\\b`).test(t)).length;
      game.res.push(n >= 3); game.aciertos += n >= 3 ? 1 : 0; game.ronda = 3; gameCard();
      return say(`${n >= 3 ? '¡Estupendo!' : n ? `He oído ${n}. ¡Bien!` : 'Por ejemplo: manzana, pera y naranja.'} Última ronda: ¿cuánto son siete más cinco?`, { emo: 'juego' });
    }
    const ok = /\b(12|doce)\b/.test(t);
    game.res.push(ok); game.aciertos += ok ? 1 : 0;
    return say(`${ok ? '¡Doce, correcto!' : 'Eran doce.'} ${gameEnd()}`, { emo: 'alegre' });
  }

  /* ---------- Ayuda / SOS ---------- */
  let sosEv = null;
  function sos(origen) {
    const ev = VA.emit('alerta', { nivel: 'urgente', motivo: 'Ha pedido ayuda por voz', origen, estado: 'detectada' });
    sosEv = ev;
    logInd('ALERTA urgente enviada a familia y equipo de bienestar');
    $('#sos').hidden = false;
    $('#sosSteps').querySelectorAll('li').forEach((l, i) => l.classList.toggle('on', i === 0));
    $('#sosTime').textContent = `AVISO ENVIADO · ${VA.fmt.hora(ev.ts)} · LAURA + EQUIPO DE BIENESTAR`;
    say(`Tranquila, ${nombre()}. Ya he avisado a Laura y a nuestro equipo. Enseguida la llaman. Estoy aquí con usted.`, { emo: 'urgente', noListen: true });
  }
  $('#sosOk').addEventListener('click', () => {
    $('#sos').hidden = true;
    if (sosEv) VA.emit('nota', { ref: sosEv.id, texto: 'La usuaria indica que está bien' });
    say(`Me alegro mucho, ${nombre()}. Igualmente su hija la llamará para quedarse tranquila.`, { emo: 'calma' });
  });

  /* ---------- Avisos proactivos (recordatorio a su hora) ---------- */
  function proactivo(d) {
    const hhmm = d.toTimeString().slice(0, 5), key = 'va.dicho.' + VA.dayKey(0);
    const dicho = JSON.parse(sessionStorage.getItem(key) || '[]');
    S().recordatorios.filter(r => r.tipo === 'med' && r.hora === hhmm && !dicho.includes(r.id)).forEach(r => {
      dicho.push(r.id); sessionStorage.setItem(key, JSON.stringify(dicho));
      chime(); setTimeout(() => recordatorio(r), 900);
    });
  }
  function recordatorio(m) {
    showCard(`<div class="vc-ico pulse">⏰</div><div><span class="vc-k">Recordatorio · ${esc(m.hora)}</span><h3>${esc(m.texto)}</h3><p>Diga «ya me la he tomado»</p></div>`, 'row alarm');
    say(`${nombre()}, son las ${m.hora}. Le toca ${m.texto}. ¿Se la ha tomado ya?`, { emo: 'calida' });
    pending = { si: () => { VA.emit('medicacion', { ok: 1, recordatorio: m.id }); logInd('medicación tomada ✓'); showCard(`<div class="vc-ico ok">✓</div><div><span class="vc-k">Medicación</span><h3>Tomada</h3></div>`, 'row'); say('¡Muy bien! Lo apunto.', { emo: 'alegre' }); }, no: () => say('Pues cuando se la tome, dígame «ya me la he tomado». En un ratito se lo vuelvo a recordar.') };
  }

  /* ---------- Panel de demo ---------- */
  const demoBtn = $('#demoBtn'), demo = $('#demo');
  demoBtn.addEventListener('click', () => { const o = demo.hidden; demo.hidden = !o; demoBtn.setAttribute('aria-expanded', o); });
  const P = VOZ.prefs;
  const ENG_N = { grabada: 'Voz neuronal (Ximena)', servidor:'Voz neuronal (servidor local)', elevenlabs: 'Voz premium · ElevenLabs', openai: 'Voz premium · OpenAI', navegador: 'Voz del navegador' };
  function updateEngineTag() {
    const e = VOZ.lastEngine || VOZ.engineFor(); const el = $('#engTag'); if (!el) return;
    const nat = e !== 'navegador' || VOZ.isNeural(VOZ.browserVoice);
    el.textContent = (nat ? '★ ' : '') + ENG_N[e] + (e === 'navegador' && VOZ.browserVoice ? ' · ' + VOZ.browserVoice.name.replace(/Microsoft |Online |\(Natural\)| - .*$/g, '').trim() : '');
    el.classList.toggle('good', nat);
  }
  function fillBrowserVoices() {
    const sel = $('#voiceSel'), vs = VOZ.voices;
    sel.innerHTML = vs.length ? vs.map(v => `<option value="${esc(v.name)}"${v === VOZ.browserVoice ? ' selected' : ''}>${VOZ.isNeural(v) ? '★ ' : ''}${esc(v.name.replace(/Microsoft |Online |\(Natural\)/g, '').trim())} · ${v.lang}</option>`).join('') : '<option>Voz del sistema</option>';
    updateEngineTag(); voiceTip();
  }
  VOZ.onvoices = fillBrowserVoices; fillBrowserVoices();
  function voiceTip() {
    const t = $('#voiceTip'); const e = VOZ.engineFor();
    if (e === 'servidor') t.innerHTML = '★ Voz neuronal humana activa (Microsoft, a través de <code>servidor.py</code>).';
    else if (e === 'grabada') t.textContent = '★ Voz neuronal humana (Ximena), ya grabada: no hace falta instalar nada. Las frases que cambian cada vez, como la hora o un mensaje de la familia, las dice la voz del dispositivo.';
    else if (e !== 'navegador') t.textContent = '★ Voz premium activa. La clave se guarda solo en este navegador.';
    else if (VOZ.isNeural(VOZ.browserVoice)) t.textContent = '★ Voz neuronal del navegador. Para una voz aún más humana, arranca la demo con «python servidor.py».';
    else t.innerHTML = 'Esta voz es la clásica del sistema (suena robótica). Para una voz humana: <b>python servidor.py</b> (con <code>pip install edge-tts</code>), abre la demo en <b>Edge</b> o añade una clave premium.';
  }
  const showEng = () => { $$('.eng-opt').forEach(x => x.hidden = x.dataset.eng !== $('#engSel').value && !(x.dataset.eng === 'navegador' && $('#engSel').value === 'auto')); };
  $('#engSel').value = P.engine; showEng();
  $('#engSel').addEventListener('change', e => { P.engine = e.target.value; VOZ.save(); showEng(); voiceTip(); VOZ.lastEngine = null; updateEngineTag(); });
  $('#rate').value = P.rate; const outs = () => { $('#rateO').textContent = (+P.rate).toFixed(2); }; outs();
  $('#rate').addEventListener('input', e => { P.rate = +e.target.value; outs(); VOZ.save(); });
  $('#voiceSel').addEventListener('change', e => { VOZ.setBrowserVoice(e.target.value); updateEngineTag(); voiceTip(); });
  ['elKey', 'elVoice', 'oaKey'].forEach(k => { const i = $('#' + k); i.value = P[k] || ''; i.addEventListener('change', () => { P[k] = i.value.trim(); VOZ.save(); VOZ.clearCache(); voiceTip(); updateEngineTag(); }); });
  $('#oaVoice').value = P.oaVoice; $('#oaVoice').addEventListener('change', e => { P.oaVoice = e.target.value; VOZ.save(); });
  VOZ.recReady.then(() => { voiceTip(); updateEngineTag(); });
  VOZ.ready.then(async ok => {
    $('#srvState').textContent = ok ? '● conectado' : '○ no disponible';
    $('#srvState').classList.toggle('good', !!ok);
    $('#srvHelp').hidden = !!ok; if (!ok) $('#srvHelp').innerHTML = esc(VOZ.status.ayuda || '');
    voiceTip(); updateEngineTag();
    if (ok) {
      const vs = await VOZ.serverVoices();
      if (vs.length) $('#srvVoice').innerHTML = vs.map(v => `<option value="${esc(v.id)}"${v.id === P.srvVoice ? ' selected' : ''}>${esc(v.id.replace(/Neural$/, ''))}${v.genero === 'Female' ? ' ♀' : v.genero === 'Male' ? ' ♂' : ''}</option>`).join('');
      // precarga de las frases más habituales: luego suenan al instante
      VOZ.prefetch([`${saludoBase()}, ${nombre()}. Soy VozAmiga. Cuando quiera, toque el círculo y hábleme.`]);
    }
  });
  $('#srvVoice').addEventListener('change', e => { P.srvVoice = e.target.value; VOZ.save(); });
  $('#voiceTest').addEventListener('click', () => { stopAll(); say(pick([
    `¡Hola, ${nombre()}! Soy VozAmiga. ¿Qué tal ha dormido esta noche? Ayer me contó que hoy venía Pablo a verla… ¡qué alegría, oiga!`,
    `Buenas, ${nombre()}. Oiga, ¿sabe que hoy hace un día precioso en Zaragoza? Si le apetece, luego damos un paseíto con la imaginación… o me cuenta qué tal la rodilla.`,
    `Mire, ${nombre()}, le voy a contar una cosa que le va a hacer gracia… Pero antes dígame: ¿se ha tomado ya la pastilla de la mañana?`
  ]), { emo: 'alegre', noListen: true }); });
  $('#simMed').addEventListener('click', () => { chime(); setTimeout(() => recordatorio(S().recordatorios.find(r => r.tipo === 'med') || { hora: '10:00', texto: 'la pastilla', id: 'x' }), 800); });
  $('#simMsg').addEventListener('click', () => {
    const m = { id: 'm' + Date.now(), ts: Date.now(), de: 'Laura', para: 'Carmen', texto: pick(['Mamá, esta tarde te llamo a las siete. ¡Un beso!', '¿Qué tal la rodilla hoy? Te quiero mucho.', 'Pablo ha aprobado el examen. ¡Está contentísimo!']), leido: false };
    VA.store.update(s => { s.mensajes.push(m); });
    VA.emit('mensaje', { ref: m.id, de: 'Laura', para: 'Carmen' });
  });
  $('#simSad').addEventListener('click', () => {
    const day = 86400000, now = Date.now();
    VA.store.update(s => { [3, 2, 1].forEach(d => s.eventos.push({ id: 'sim' + d + now, ts: now - d * day, tipo: 'animo', valor: 1.8, fuente: 'simulado: tono apagado' })); });
    VA.emit('alerta', { nivel: 'deteccion', motivo: 'Ánimo bajo sostenido 3 días (tono y ritmo más lentos)', origen: 'ia', estado: 'pendiente de revisión' });
    logInd('IA: patrón de ánimo bajo 3 días → alerta de detección temprana');
    say('Simulación: la IA ha detectado tres días seguidos de ánimo bajo. El equipo de bienestar lo revisará antes de avisar a la familia.', { noListen: true });
  });
  $('#resetDemo').addEventListener('click', () => { if (confirm('¿Borrar los datos de la demostración en este navegador?')) { VA.store.reset(); logEl.innerHTML = ''; clearCard(); updateBadge(); say('He reiniciado la demostración.'); } });

  /* ---------- Eventos de otras apps (familia, dirección) ---------- */
  VA.on(ev => {
    if (ev.tipo === 'config') logInd('la familia ha actualizado los recordatorios');
    if (ev.tipo === 'mensaje' && ev.para === 'Carmen') {
      updateBadge(); chime();
      setTimeout(() => { say(`${nombre()}, tiene un mensaje de ${ev.de}. ¿Quiere que se lo lea?`, { emo: 'alegre' }); pending = { si: leerMensajes, no: () => say('Muy bien, se lo guardo para luego. Dígame «mensajes» cuando quiera.') }; }, 900);
    }
    if (ev.tipo === 'update' && ev.ref === 'llamada' && llamada && ev.id === llamada.id) {
      const n = llamada.nombre;
      if (ev.estado === 'aceptada') { llamada = null; showCard(`<div class="call live"><div class="avatar">${esc(n[0])}</div><div><span class="vc-k">En llamada</span><h3>${esc(n)}</h3><p class="timer" data-t0="${Date.now()}">00:00</p></div></div>`, 'callcard'); say(`${n} ya está al teléfono. Hable tranquila, ${nombre()}.`, { noListen: true }); callTimer(); }
      if (ev.estado === 'luego') { llamada = null; showCard(`<div class="vc-ico">⏳</div><div><span class="vc-k">${esc(n)}</span><h3>La llamará en 10 minutos</h3><p>Está terminando algo</p></div>`, 'row'); say(`${n} está ocupada ahora mismo, pero dice que la llama en diez minutos.`); }
    }
    if (ev.tipo === 'update' && ev.ref === 'alerta' && sosEv && ev.id === sosEv.id) {
      const lis = $('#sosSteps').querySelectorAll('li');
      lis.forEach((l, i) => l.classList.toggle('on', i <= (ev.estado === 'resuelta' ? 2 : ev.estado === 'revisada' || ev.estado === 'atendida' ? 1 : 0)));
    }
    if (ev.tipo === 'reset') { clearCard(); updateBadge(); }
  });
  function callTimer() { const el = card.querySelector('.timer'); if (!el) return; const t0 = +el.dataset.t0; const iv = setInterval(() => { if (!document.body.contains(el)) return clearInterval(iv); const s = Math.floor((Date.now() - t0) / 1000); el.textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; }, 1000); }

  /* ---------- Arranque ---------- */
  tick(); setInterval(tick, 15000);
  updateBadge(); weatherHeader();
  renderSubs(`${saludoBase()}, ${nombre()}. Soy VozAmiga. Cuando quiera, toque el círculo y hábleme.`); karaoke(1e9);
})();
