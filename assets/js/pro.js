/* VozAmiga · capa «pro» de la web pública
   - Progreso de lectura, botón para volver arriba y cabecera con desenfoque
   - Foco de luz que sigue al cursor e inclinación 3D en tarjetas
   - Textos que se revelan, FAQ con apertura animada y pie con letras que ondean
   - «Escúchela»: conversación de ejemplo con la VOZ NEURONAL REAL de VozAmiga
     (las frases ya grabadas en app/carmen/voz), subtítulos palabra a palabra,
     altavoz que se ilumina con el volumen y notificación de lo que ve la familia
   - Escaparate de la app de la familia: móvil con tres pantallas animadas */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover:hover) and (pointer:fine)').matches;
  const wait = (ms) => new Promise(r => setTimeout(r, ms));

  /* ---------- Progreso de lectura + volver arriba ---------- */
  function progress() {
    const bar = document.createElement('div'); bar.className = 'read-prog'; bar.setAttribute('aria-hidden', 'true');
    const top = document.createElement('button'); top.className = 'to-top'; top.type = 'button'; top.setAttribute('aria-label', 'Volver arriba');
    top.innerHTML = '<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="22" pathLength="100"/></svg><b>↑</b>';
    document.body.append(bar, top);
    let raf = 0;
    const upd = () => {
      raf = 0;
      const h = document.documentElement.scrollHeight - innerHeight, p = h > 0 ? Math.min(1, scrollY / h) : 0;
      bar.style.setProperty('--p', p); top.style.setProperty('--p', p);
      top.classList.toggle('show', scrollY > innerHeight * .9);
    };
    addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(upd); }, { passive: true });
    upd();
    top.addEventListener('click', () => { if (window.__lenis) window.__lenis.scrollTo(0, { duration: 1.6 }); else scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' }); });
  }

  /* ---------- Foco de luz que sigue al cursor ---------- */
  function spotlights() {
    const sel = '.plan,.svc,.ls-scene,.app-step,.pills3>div,.stat,.step,.feat,.testi-track>*,.reach-stats>div,.cmp-card,.tl-step,.form-card,.inst-card';
    $$(sel).forEach(el => { el.classList.add('spot'); if (el.closest('.plans-sec,.s-listen,.s-app')) el.classList.add('light'); });
    if (!fine) return;
    document.addEventListener('pointermove', e => {
      const el = e.target.closest && e.target.closest('.spot'); if (!el) return;
      const r = el.getBoundingClientRect();
      el.style.setProperty('--mx', (e.clientX - r.left) + 'px'); el.style.setProperty('--my', (e.clientY - r.top) + 'px');
    }, { passive: true });
  }

  /* ---------- Inclinación 3D de las tarjetas de planes ---------- */
  function tilt() {
    if (!fine || reduced) return;
    $$('.plan').forEach(c => {
      c.addEventListener('pointermove', e => {
        const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
        c.style.transform = `rotateX(${(-y * 7).toFixed(2)}deg) rotateY(${(x * 9).toFixed(2)}deg) translateY(-6px)`;
      });
      c.addEventListener('pointerleave', () => { c.style.transform = ''; });
    });
  }

  /* ---------- Textos que se revelan al entrar en pantalla ---------- */
  function reveals() {
    const cand = $$('main section .lead, main section .eyebrow, main section .src, main section .disclaimer, .plan-foot>span, .faq details, .reach-stats>div, .ls-scene, .app-step, .ls-stage, main .hero-in .lead')
      .filter(el => !el.closest('.s-hero, .hero, [data-stagger], .ls-chat, .phone'));
    if (reduced || !('IntersectionObserver' in window)) return;
    const groups = new Map();
    cand.forEach(el => { const k = el.parentElement; const i = groups.get(k) || 0; groups.set(k, i + 1); el.style.setProperty('--d', Math.min(i, 6) * .08 + 's'); el.classList.add('rv'); });
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
    cand.forEach(el => io.observe(el));
  }

  /* ---------- FAQ con apertura y cierre animados ---------- */
  function faq() {
    $$('.faq details').forEach(d => {
      const s = d.querySelector('summary'), body = d.querySelector('p'); if (!s || !body) return;
      const pm = document.createElement('span'); pm.className = 'pm'; pm.setAttribute('aria-hidden', 'true'); s.append(pm);
      if (reduced || !d.animate) return;
      s.addEventListener('click', e => {
        e.preventDefault();
        if (d.dataset.anim) return; d.dataset.anim = 1;
        const start = d.offsetHeight;
        if (d.open) {
          const end = s.offsetHeight + parseFloat(getComputedStyle(d).paddingTop) + parseFloat(getComputedStyle(d).paddingBottom);
          d.animate({ height: [start + 'px', end + 'px'] }, { duration: 450, easing: 'cubic-bezier(.22,1,.36,1)' }).onfinish = () => { d.open = false; delete d.dataset.anim; };
          d.classList.add('closing'); setTimeout(() => d.classList.remove('closing'), 450);
        } else {
          d.open = true; const end = d.offsetHeight;
          body.animate({ opacity: [0, 1], transform: ['translateY(-8px)', 'none'] }, { duration: 500, easing: 'cubic-bezier(.22,1,.36,1)' });
          d.animate({ height: [start + 'px', end + 'px'] }, { duration: 500, easing: 'cubic-bezier(.22,1,.36,1)' }).onfinish = () => { delete d.dataset.anim; };
        }
      });
    });
  }

  /* ---------- Pie: letras gigantes que ondean ---------- */
  function giant() {
    $$('.ftr .giant').forEach(g => { const t = g.textContent; g.innerHTML = [...t].map((c, i) => `<span class="ch" style="--i:${i}">${c}</span>`).join(''); });
  }

  /* =====================================================================
     ESCÚCHELA · conversación con la voz neuronal real
     ===================================================================== */
  const SCENES = {
    manana: { name: '08:00 · Buenos días', lines: [
      ['c', 'Buenos días.'],
      ['v', 'Buenos días, Carmen. Ayer me contó que venía su nieto Pablo… ¿Qué tal fue?', 'alegre'],
      ['c', 'Muy bien. Se quedó a comer y todo.'],
      ['v', '¡Cuánto me alegro, Carmen! Así da gusto. ¿Ha salido hoy a dar un paseo?', 'alegre']
    ], notif: ['Tu madre está animada', 'Ánimo alto · 12 minutos de charla esta mañana'] },
    pastilla: { name: '10:00 · La pastilla', lines: [
      ['sys', '10:00 · Recordatorio'],
      ['v', 'Carmen, son las 10:00. Le toca la pastilla de la tensión. ¿Se la ha tomado ya?', 'calida'],
      ['c', 'Sí, ahora mismo me la tomo.'],
      ['v', '¡Muy bien! Lo apunto.', 'alegre']
    ], notif: ['Medicación tomada', 'La pastilla de la tensión · 10:02 ✓'] },
    juego: { name: '17:30 · Un juego', lines: [
      ['c', '¿Jugamos a algo?'],
      ['v', '¡Vamos a jugar, Carmen! Primera ronda. Escuche bien estas tres palabras: manzana… reloj… guitarra. Ahora, repítamelas.', 'juego'],
      ['c', 'Manzana, reloj y guitarra.'],
      ['v', '¡Perfecto, las tres! Segunda ronda: dígame tres frutas.', 'juego']
    ], notif: ['Juego de memoria', 'Primera ronda · 3 de 3 aciertos'] },
    noche: { name: '22:00 · Buenas noches', lines: [
      ['c', 'Me voy a dormir ya.'],
      ['v', 'Buenas noches, Carmen. ¿Quiere que hagamos unas respiraciones para dormir mejor?', 'calma'],
      ['c', 'Vale, venga.'],
      ['v', 'Vamos a respirar juntas, Carmen. Póngase cómoda y siga mi voz. Inspire despacio por la nariz…', 'calma']
    ], notif: ['Rutina de noche', 'Respiración guiada antes de dormir'] },
    ayuda: { name: '24 h · «¡Ayuda!»', lines: [
      ['c', '¡Ayuda! Me he caído.'],
      ['v', 'Tranquila, Carmen. Ya he avisado a Laura y a nuestro equipo. Enseguida la llaman. Estoy aquí con usted.', 'urgente'],
      ['sys', 'Aviso enviado a Laura y al equipo de bienestar']
    ], notif: ['Alerta urgente · Carmen', 'Ha pedido ayuda. El equipo de bienestar ya la está llamando.'], alert: true }
  };
  const VDIR = 'app/carmen/voz/';
  const speakable = (t) => String(t).replace(/[«»"“”]/g, '').replace(/VozAmiga/g, 'Voz Amiga').replace(/(\d)\s?%/g, '$1 por ciento').replace(/\s+/g, ' ').trim();
  const sentences = (t) => (t.match(/[^.!?…]+[.!?…]+\s*|[^.!?…]+$/g) || [t]).map(s => s.trim()).filter(Boolean);
  const vkey = (s) => speakable(s).toLowerCase().replace(/\s+/g, ' ').trim();
  const esc = (t) => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function listen() {
    const sec = $('[data-listen]'); if (!sec) return;
    const chat = $('[data-chat]', sec), stage = $('.ls-stage', sec), spk = $('[data-speaker]', sec);
    const playBtn = $('[data-play]', sec), playIc = $('[data-play-ic]', sec), prog = $('[data-prog]', sec), nameEl = $('[data-scene-name]', sec);
    const notif = $('[data-notif]', sec), scenes = $$('.ls-scene', sec);
    let idx = null, idxP = null, ctx = null, an = null, gain = null, buf = null, token = 0, current = 'manana', playing = false, srcs = [];
    const bufs = new Map();
    const loadIdx = () => idxP || (idxP = fetch(VDIR + 'indice.json').then(r => r.ok ? r.json() : null).then(j => (idx = j)).catch(() => null));
    const ensureCtx = () => {
      if (!ctx) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null; ctx = new AC(); an = ctx.createAnalyser(); an.fftSize = 256; gain = ctx.createGain(); gain.connect(an); an.connect(ctx.destination); buf = new Uint8Array(an.fftSize); }
      if (ctx.state === 'suspended') ctx.resume(); return ctx;
    };
    const getBuf = (file) => {
      if (!bufs.has(file)) bufs.set(file, fetch(VDIR + file).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(b => ensureCtx().decodeAudioData(b)));
      return bufs.get(file);
    };
    function plan(text, emo) {
      if (!idx) return null;
      const out = [];
      for (const s of sentences(text)) { const v = idx.k[vkey(s)]; if (!v) return null; const e = v[emo] || v.calida || v[Object.keys(v)[0]]; out.push(e); }
      return out;
    }
    // Nivel de voz → altavoz y halo
    (function lvl() {
      let v = 0;
      if (playing && an) { an.getByteTimeDomainData(buf); let s = 0; for (let i = 0; i < buf.length; i++) { const x = (buf[i] - 128) / 128; s += x * x; } v = Math.min(1, Math.sqrt(s / buf.length) * 5); }
      const cur = +(spk.dataset.l || 0), nv = cur + (v - cur) * .35; spk.dataset.l = nv;
      spk.style.setProperty('--lvl', nv.toFixed(3)); stage.style.setProperty('--lvl', nv.toFixed(3));
      requestAnimationFrame(lvl);
    })();

    const scroll = () => { chat.scrollTop = chat.scrollHeight; while (chat.children.length > 7) chat.firstElementChild.remove(); };
    function bubble(who, html) { const d = document.createElement('div'); d.className = 'msg ' + who; d.innerHTML = html; chat.append(d); scroll(); return d; }
    function hint() { chat.innerHTML = ''; bubble('hint', 'Elija un momento del día<br>o pulse ▶ para escuchar.'); }

    async function sayV(text, emo, my) {
      const toks = text.split(/(\s+)/);
      const el = bubble('v', `<span class="who">VozAmiga</span>` + toks.map(w => /^\s+$/.test(w) ? w : `<span class="wd">${esc(w)}</span>`).join(''));
      const wds = $$('.wd', el), M = wds.length;
      const light = (n) => { for (let i = 0; i < Math.min(n, M); i++) wds[i].classList.add('on'); };
      const p = plan(text, emo);
      let entries = null;
      if (p) { try { entries = await Promise.all(p.map(e => getBuf(e[0]))); } catch (e) { entries = null; } }
      if (my !== token) return;
      const c = ctx;
      if (entries && c && c.state === 'running') {
        let t = c.currentTime + .05; const t0 = t, marks = [];
        entries.forEach((b, i) => { const s = c.createBufferSource(); s.buffer = b; s.connect(gain); s.start(t); srcs.push(s); (p[i][2] || []).forEach(w => marks.push((t - t0) * 1000 + w[0])); t += b.duration + (i < entries.length - 1 ? .06 : 0); });
        const total = (t - t0) * 1000, W = marks.length || 1;
        playing = true;
        await new Promise(res => {
          let k = 0;
          const tick = () => {
            if (my !== token) return res();
            const el2 = (c.currentTime - t0) * 1000;
            while (k < marks.length && marks[k] <= el2 + 60) k++;
            light(Math.round(k / W * M));
            if (el2 >= total) return res();
            setTimeout(tick, 40);
          };
          tick();
        });
        playing = false;
      } else {
        // Sin audio (bloqueado o sin red): mismo ritmo, solo texto
        const dur = Math.max(1400, text.length * 62), t0 = performance.now();
        await new Promise(res => { const tick = () => { if (my !== token) return res(); const f = (performance.now() - t0) / dur; light(Math.ceil(f * M)); if (f >= 1) return res(); setTimeout(tick, 50); }; tick(); });
      }
      if (my === token) { light(M); el.classList.add('done'); }
    }
    async function sayC(text, my) {
      const ty = bubble('c typing', '<i></i><i></i><i></i>');
      await wait(Math.min(1400, 500 + text.length * 22)); if (my !== token) return ty.remove();
      ty.className = 'msg c'; ty.innerHTML = `<span class="who">Carmen</span>${esc(text)}`; scroll();
      await wait(650);
    }
    function setScene(k) {
      current = k;
      scenes.forEach(b => { const on = b.dataset.scene === k; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); b.classList.remove('playing'); });
      nameEl.textContent = SCENES[k].name;
    }
    function stop() {
      token++; playing = false;
      srcs.forEach(s => { try { s.stop(); } catch (e) { } }); srcs = [];
      playIc.textContent = '▶'; playBtn.setAttribute('aria-label', 'Escuchar la conversación');
      scenes.forEach(b => b.classList.remove('playing'));
    }
    async function run(k) {
      stop(); const my = ++token; setScene(k);
      ensureCtx(); await loadIdx(); if (my !== token) return;
      const sc = SCENES[k];
      playIc.textContent = '❚❚'; playBtn.setAttribute('aria-label', 'Parar'); scenes.find(b => b.dataset.scene === k).classList.add('playing');
      notif.classList.remove('show'); chat.innerHTML = '';
      prog.parentElement.style.setProperty('--p', 0); prog.style.setProperty('--p', 0);
      for (let i = 0; i < sc.lines.length; i++) {
        if (my !== token) return;
        const [who, txt, emo] = sc.lines[i];
        if (who === 'c') await sayC(txt, my);
        else if (who === 'v') { await sayV(txt, emo, my); await wait(450); }
        else { bubble('sys', esc(txt)); await wait(700); }
        prog.style.setProperty('--p', (i + 1) / sc.lines.length);
      }
      if (my !== token) return;
      $('[data-notif-t]', notif).textContent = sc.notif[0]; $('[data-notif-s]', notif).textContent = sc.notif[1];
      notif.classList.toggle('alert', !!sc.alert); notif.classList.add('show');
      playIc.textContent = '↻'; playBtn.setAttribute('aria-label', 'Volver a escuchar');
      scenes.forEach(b => b.classList.remove('playing'));
      setTimeout(() => { if (my === token) notif.classList.remove('show'); }, 5200);
    }
    scenes.forEach(b => b.addEventListener('click', () => run(b.dataset.scene)));
    playBtn.addEventListener('click', () => { if (playIc.textContent === '❚❚') stop(); else run(current); });
    stage.addEventListener('click', e => { if (e.target.closest('button')) return; if (playIc.textContent !== '❚❚') run(current); });
    hint();
    // Precarga del índice y de la primera escena cuando la sección se acerca
    const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); loadIdx().then(() => { const p = plan(SCENES.manana.lines[1][1], 'alegre'); p && p.forEach(e => fetch(VDIR + e[0]).catch(() => { })); }); } }, { rootMargin: '600px' });
    io.observe(sec);
    // Si sale de pantalla, se calla
    new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting && playIc.textContent === '❚❚') stop(); }), { threshold: 0 }).observe(sec);
  }

  /* =====================================================================
     ESCAPARATE DE LA APP DE LA FAMILIA
     ===================================================================== */
  function appShow() {
    const sec = $('[data-app]'); if (!sec) return;
    const steps = $$('[data-app-step]', sec), scr = $$('[data-scr]', sec), phone = $('[data-phone]', sec), vis = $('.app-visual', sec);
    let cur = 0, timer = null, visible = false, hover = false;
    const T = 5200;
    function set(i, user) {
      if (i === cur && !user) return;
      scr.forEach((s, k) => { s.classList.toggle('out', k === cur && k !== i); s.classList.toggle('on', k === i); });
      setTimeout(() => scr.forEach(s => s.classList.remove('out')), 700);
      steps.forEach((s, k) => { s.classList.toggle('on', k === i); s.classList.remove('timed'); });
      cur = i; schedule();
    }
    function schedule() {
      clearTimeout(timer);
      steps.forEach(s => s.classList.remove('timed'));
      if (!visible || hover || reduced) return;
      void steps[cur].offsetWidth; steps[cur].style.setProperty('--t', T + 'ms'); steps[cur].classList.add('timed');
      timer = setTimeout(() => set((cur + 1) % steps.length), T);
    }
    steps.forEach((s, k) => s.addEventListener('click', () => set(k, true)));
    vis.addEventListener('pointerenter', () => { hover = true; schedule(); });
    vis.addEventListener('pointerleave', () => { hover = false; schedule(); if (phone) { phone.style.removeProperty('--rx'); phone.style.removeProperty('--ry'); } });
    if (fine && !reduced) vis.addEventListener('pointermove', e => {
      const r = vis.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
      phone.style.setProperty('--ry', (x * 18).toFixed(1) + 'deg'); phone.style.setProperty('--rx', (-y * 12).toFixed(1) + 'deg');
    });
    new IntersectionObserver(es => es.forEach(e => { visible = e.isIntersecting; schedule(); }), { threshold: .35 }).observe(sec);
    // Las barras y el anillo se animan al entrar (vuelven a cero al salir)
    new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting) { const on = scr[cur]; on.classList.remove('on'); requestAnimationFrame(() => on.classList.add('on')); } }), { threshold: 0 }).observe(phone);
  }

  document.addEventListener('DOMContentLoaded', () => {
    progress(); giant(); spotlights(); tilt(); reveals(); faq(); listen(); appShow();
  });
})();
