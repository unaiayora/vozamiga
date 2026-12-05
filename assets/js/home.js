/* VozAmiga · Portada (estructura Seas Geosciences)
   Precarga, hero con diapositivas y onda de voz, valores con imagen flotante,
   servicios con scroll horizontal fijado, mapa de puntos de España y bandas de texto. */
(function () {
  'use strict';
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const IMG = (id, w = 900) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=70`;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  /* ---------- 1 · Precarga tipo dial (se ejecuta antes que web.js) ---------- */
  const fromCurtain = sessionStorage.getItem('va.curtain');
  window.__preloader = new Promise(resolve => {
    document.addEventListener('DOMContentLoaded', () => {
      const pl = $('.preloader');
      if (!pl) return resolve();
      if (fromCurtain || reduced) { pl.remove(); return resolve(); }
      document.documentElement.style.overflow = 'hidden';
      // Marcas del dial
      const g = $('#pl-ticks');
      let s = '';
      for (let i = 0; i < 120; i++) {
        const a = i / 120 * Math.PI * 2, L = i % 10 === 0 ? 16 : i % 5 === 0 ? 10 : 5;
        const r1 = 190, r2 = 190 - L;
        s += `<line x1="${200 + Math.cos(a) * r1}" y1="${200 + Math.sin(a) * r1}" x2="${200 + Math.cos(a) * r2}" y2="${200 + Math.sin(a) * r2}"/>`;
      }
      g.innerHTML = s;
      const num = $('[data-pl-num]');
      let loaded = document.readyState === 'complete';
      window.addEventListener('load', () => { loaded = true; });
      const t0 = performance.now();
      (function tick(now) {
        const el = now - t0;
        // avanza rápido hasta 86 y espera a que termine la carga (como Seas)
        let p = Math.min(el / 1600, 1) * 86;
        if (loaded) p = Math.min(100, 86 + Math.max(0, el - 1600) / 6);
        num.textContent = String(Math.floor(p)).padStart(2, '0');
        if (p < 100 && el < 6000) return requestAnimationFrame(tick);
        num.textContent = '100';
        setTimeout(() => {
          pl.classList.add('done');
          document.documentElement.style.overflow = '';
          resolve();
          setTimeout(() => pl.remove(), 1200);
        }, 250);
      })(t0);
    });
  });

  /* ---------- 2 · Botón de sonido: saludo hablado + ambiente suave ---------- */
  function sound() {
    const b = $('[data-sound]'); if (!b) return;
    let ctx, nodes = [];
    const txt = $('[data-sound-txt]');
    const pickVoice = () => {
      const vs = speechSynthesis.getVoices().filter(v => /^es/i.test(v.lang));
      return vs.find(v => /natural|online/i.test(v.name)) || vs.find(v => /google/i.test(v.name)) || vs[0];
    };
    function ambient(on) {
      if (on) {
        ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
        ctx.resume();
        const master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
        master.gain.linearRampToValueAtTime(0.05, ctx.currentTime + 2);
        [196, 246.9, 293.7, 392].forEach((f, i) => {
          const o = ctx.createOscillator(), gn = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
          o.type = 'sine'; o.frequency.value = f; gn.gain.value = 0.25;
          lfo.frequency.value = 0.07 + i * 0.03; lg.gain.value = 0.2; lfo.connect(lg); lg.connect(gn.gain);
          o.connect(gn); gn.connect(master); o.start(); lfo.start();
          nodes.push(o, lfo);
        });
        nodes.master = master;
      } else if (ctx && nodes.master) {
        nodes.master.gain.linearRampToValueAtTime(0, ctx.currentTime + .6);
        const old = nodes; nodes = [];
        setTimeout(() => old.forEach(n => { try { n.stop(); } catch (e) { } }), 700);
      }
    }
    b.addEventListener('click', () => {
      const on = b.getAttribute('aria-pressed') !== 'true';
      b.setAttribute('aria-pressed', on); b.classList.toggle('on', on);
      txt.textContent = on ? 'Silenciar' : 'Activar sonido';
      window.__heroLoud = on;
      ambient(on);
      if ('speechSynthesis' in window) {
        speechSynthesis.cancel();
        if (on) {
          const u = new SpeechSynthesisUtterance('Hola, soy VozAmiga. Siempre al otro lado, para que nadie se sienta solo.');
          u.lang = 'es-ES'; u.rate = 0.95; u.pitch = 1.05; const v = pickVoice(); if (v) u.voice = v;
          speechSynthesis.speak(u);
        }
      }
    });
  }

  /* ---------- 3 · Hero: diapositivas, reloj y onda ---------- */
  function hero() {
    const imgs = $$('[data-slides] img'), dots = $('[data-dots]'), cap = $('[data-slide-cap]');
    let i = 0, timer;
    imgs.forEach((im, k) => { const b = document.createElement('button'); b.setAttribute('aria-label', 'Imagen ' + (k + 1)); b.addEventListener('click', () => { go(k); auto(); }); dots.append(b); });
    const go = k => {
      imgs[i].classList.remove('on'); dots.children[i].classList.remove('on');
      i = k; imgs[i].classList.add('on'); dots.children[i].classList.add('on');
      if (cap) { cap.style.opacity = 0; setTimeout(() => { cap.textContent = imgs[i].dataset.cap; cap.style.opacity = 1; }, 300); }
    };
    const auto = () => { clearInterval(timer); if (!reduced) timer = setInterval(() => go((i + 1) % imgs.length), 6000); };
    if (cap) cap.style.transition = 'opacity .3s';
    dots.children[0].classList.add('on'); auto();

    const clk = $('[data-live-clock]');
    const tickClock = () => { if (clk) clk.textContent = new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', second: '2-digit' }); };
    tickClock(); setInterval(tickClock, 1000);

    // Onda de voz animada (varias líneas sinusoidales)
    const cv = $('[data-wave]'); if (!cv) return;
    const c = cv.getContext('2d'); let W, H, d, mx = .5, amp = .4, vis = true;
    const rs = () => { d = Math.min(2, devicePixelRatio || 1); W = cv.width = cv.clientWidth * d; H = cv.height = cv.clientHeight * d; };
    rs(); addEventListener('resize', rs);
    addEventListener('mousemove', e => { mx = e.clientX / innerWidth; }, { passive: true });
    new IntersectionObserver(es => { vis = es[0].isIntersecting; if (vis) requestAnimationFrame(draw); }).observe(cv);
    function draw(now) {
      if (!vis) return;
      const t = now / 1000;
      const talk = (Math.sin(t * 2.1) * .5 + .5) * (Math.sin(t * .7) * .5 + .5);
      const tgt = window.__heroLoud ? .9 : .25 + talk * .5;
      amp += (tgt - amp) * .05;
      c.clearRect(0, 0, W, H);
      const lines = 5;
      for (let L = 0; L < lines; L++) {
        c.beginPath();
        const ph = t * (1.2 + L * .25) + L;
        for (let x = 0; x <= W; x += 6 * d) {
          const u = x / W;
          const env = Math.exp(-Math.pow((u - mx) * 2.6, 2)) * .8 + .2;
          const y = H / 2 + Math.sin(u * 14 + ph) * Math.sin(u * 3.1 - ph * .5) * H * .38 * amp * env * (1 - L * .14);
          x ? c.lineTo(x, y) : c.moveTo(x, y);
        }
        c.strokeStyle = L === 0 ? 'rgba(255,122,92,.95)' : `rgba(251,243,230,${.35 - L * .06})`;
        c.lineWidth = (L === 0 ? 2 : 1) * d;
        c.stroke();
      }
      if (!reduced) requestAnimationFrame(draw);
    }
    requestAnimationFrame(draw);
  }

  /* ---------- 4 · Valores: imagen que sigue al cursor ---------- */
  function values() {
    const list = $('[data-values]'), fl = $('[data-vfloat]'); if (!list || !fl) return;
    const rows = $$('.v-row', list);
    rows.forEach((r, k) => { const im = new Image(); im.src = IMG(r.dataset.img, 600); im.alt = ''; im.dataset.k = k; fl.append(im); });
    let x = 0, y = 0, fx = 0, fy = 0, on = false;
    list.addEventListener('mouseenter', () => { on = true; fl.classList.add('on'); });
    list.addEventListener('mouseleave', () => { on = false; fl.classList.remove('on'); });
    rows.forEach((r, k) => r.addEventListener('mouseenter', () => $$('img', fl).forEach(im => im.classList.toggle('on', +im.dataset.k === k))));
    addEventListener('mousemove', e => { x = e.clientX; y = e.clientY; }, { passive: true });
    (function loop() { fx += (x - fx) * .12; fy += (y - fy) * .12; fl.style.transform = `translate(${fx}px,${fy}px) rotate(${(x - fx) * .04}deg)`; requestAnimationFrame(loop); })();
  }

  /* ---------- 5 · Servicios: scroll horizontal fijado ---------- */
  function services() {
    const sec = $('[data-services]'), track = $('[data-track]'); if (!sec || !track) return;
    const bar = $('[data-svc-bar]'), idx = $('[data-svc-i]'), cards = $$('.svc', track);
    const n = cards.length - 1;
    if (!window.gsap || !window.ScrollTrigger || reduced || innerWidth <= 1000) {
      track.addEventListener('scroll', () => { const p = track.scrollLeft / (track.scrollWidth - track.clientWidth || 1); bar.style.transform = `scaleX(${p})`; idx.textContent = String(Math.min(n, 1 + Math.round(p * (n - 1)))).padStart(2, '0'); });
      return;
    }
    const dist = () => track.scrollWidth - innerWidth;
    gsap.to(track, {
      x: () => -dist(), ease: 'none',
      scrollTrigger: {
        trigger: sec, start: 'top top', end: () => '+=' + dist(), pin: true, scrub: 1, invalidateOnRefresh: true, anticipatePin: 1,
        onUpdate: self => { bar.style.transform = `scaleX(${self.progress})`; idx.textContent = String(Math.min(n, 1 + Math.floor(self.progress * n))).padStart(2, '0'); }
      }
    });
    // Ligero paralaje dentro de cada tarjeta
    cards.forEach(cd => { const im = $('img', cd); if (im) gsap.fromTo(im, { xPercent: -6 }, { xPercent: 6, ease: 'none', scrollTrigger: { trigger: sec, start: 'top top', end: () => '+=' + dist(), scrub: true } }); });
  }

  /* ---------- 6 · Mapa de puntos de España ---------- */
  const PEN = [[-8.2, 43.7], [-7.0, 43.56], [-5.8, 43.62], [-4.5, 43.42], [-3.0, 43.42], [-1.8, 43.38], [-1.6, 43.28], [-0.7, 42.82], [0.7, 42.82], [1.4, 42.6], [2.2, 42.42], [3.25, 42.3], [3.2, 41.9], [2.3, 41.42], [1.0, 41.05], [0.6, 40.62], [0.0, 40.0], [-0.25, 39.5], [0.22, 38.8], [-0.5, 38.3], [-0.75, 37.6], [-1.6, 37.3], [-2.1, 36.72], [-3.0, 36.72], [-4.4, 36.68], [-5.35, 36.05], [-6.0, 36.2], [-6.4, 36.8], [-7.4, 37.18], [-7.5, 37.6], [-7.0, 38.2], [-7.3, 38.5], [-7.0, 39.0], [-7.5, 39.66], [-6.9, 40.2], [-6.8, 41.0], [-6.2, 41.6], [-7.0, 41.95], [-8.15, 41.85], [-8.9, 41.88], [-8.9, 42.5], [-9.3, 42.9], [-9.25, 43.2]];
  const BAL = [[[2.35, 39.6], [3.1, 39.95], [3.48, 39.7], [3.2, 39.32], [2.7, 39.48]], [[3.8, 40.06], [4.32, 39.96], [4.3, 39.8], [3.82, 39.9]], [[1.2, 38.97], [1.62, 39.12], [1.6, 38.84], [1.3, 38.84]]];
  const CAN = [[-16.55, 28.28, .26], [-15.6, 27.95, .22], [-13.68, 29.05, .2], [-14.05, 28.45, .26], [-17.85, 28.65, .16], [-17.22, 28.1, .1], [-18.0, 27.75, .1]];
  const CITIES = [
    ['Zaragoza', -0.88, 41.65, 'Sede · piloto 300 usuarios', true], ['Huesca', -0.41, 42.14, 'Piloto · 80 usuarios'], ['Teruel', -1.1, 40.34, 'Piloto · 60 usuarios'],
    ['Madrid', -3.7, 40.42, 'Familias · 420 usuarios'], ['Valencia', -0.38, 39.47, 'Familias · 210 usuarios'], ['Barcelona', 2.17, 41.39, 'Familias · 260 usuarios'],
    ['Sevilla', -5.98, 37.39, 'Familias · 140 usuarios'], ['Bilbao', -2.93, 43.26, 'Familias · 110 usuarios'], ['Valladolid', -4.72, 41.65, 'Convenio en negociación'], ['A Coruña', -8.41, 43.36, 'Convenio en negociación']
  ];
  function inPoly(x, y, P) { let o = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) o = !o; } return o; }
  function map() {
    const box = $('[data-map]'); if (!box) return;
    const K = 60, CX = .77, X0 = -9.6, Y0 = 44.0;
    const px = (lon, lat) => [(lon - X0) * CX * K, (Y0 - lat) * K];
    const step = .19, dots = [];
    const [zx, zy] = px(-0.88, 41.65);
    for (let lat = 36.0; lat <= 43.9; lat += step) for (let lon = -9.5; lon <= 4.4; lon += step / CX * .8) {
      if (inPoly(lon, lat, PEN) || BAL.some(b => inPoly(lon, lat, b))) dots.push(px(lon, lat));
    }
    // Canarias en recuadro (abajo a la izquierda)
    const cOff = [-18.4, 29.6], cdots = [];
    for (let lat = 27.5; lat <= 29.5; lat += step) for (let lon = -18.3; lon <= -13.3; lon += step / CX * .8) {
      if (CAN.some(([a, b, r]) => Math.hypot((lon - a) * .9, lat - b) < r)) cdots.push([(lon - cOff[0]) * CX * K + 6, (cOff[1] - lat) * K + 470]);
    }
    const W = (4.6 - X0) * CX * K, H = 620;
    let svg = `<svg viewBox="0 0 ${W.toFixed(0)} ${H}" role="img" aria-label="Mapa de España con las ciudades piloto de VozAmiga">`;
    svg += `<g class="dots">` + [...dots, ...cdots].map(([x, y]) => { const dd = Math.hypot(x - zx, y - zy); return `<circle class="d" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.1" style="transition-delay:${(dd * 2.2).toFixed(0)}ms"/>`; }).join('') + `</g>`;
    svg += `<rect x="2" y="452" width="${(5.4 * CX * K).toFixed(0)}" height="150" rx="10" fill="none" stroke="rgba(251,243,230,.18)" stroke-dasharray="3 5"/><text x="12" y="472" class="lbl">CANARIAS</text>`;
    // arcos desde Zaragoza
    svg += `<g class="arcs">` + CITIES.slice(1).map(([, lo, la]) => { const [x, y] = px(lo, la); const mxp = (x + zx) / 2, myp = (y + zy) / 2 - Math.hypot(x - zx, y - zy) * .3; return `<path d="M${zx},${zy} Q${mxp},${myp} ${x},${y}" pathLength="1"/>`; }).join('') + `</g>`;
    svg += CITIES.map(([n, lo, la, info, hq], k) => { const [x, y] = px(lo, la); return `<g class="city" data-k="${k}" transform="translate(${x.toFixed(1)},${y.toFixed(1)})" tabindex="0"><circle class="pulse" r="5" fill="${hq ? '#ff7a5c' : '#8fb39a'}" style="animation-delay:${k * .25}s"/><circle r="${hq ? 7 : 5}" fill="${hq ? '#ff7a5c' : '#8fb39a'}" stroke="#0b1530" stroke-width="2"/>${hq ? `<text x="12" y="-10" class="lbl hq">ZARAGOZA · SEDE</text>` : ''}</g>`; }).join('');
    svg += `</svg>`;
    box.insertAdjacentHTML('beforeend', svg);
    const tip = $('[data-map-tip]');
    $$('.city', box).forEach(g => {
      const show = () => {
        const c = CITIES[+g.dataset.k], r = g.getBoundingClientRect(), b = box.getBoundingClientRect();
        tip.innerHTML = `<b>${c[0]}</b>${c[3]}`; tip.style.left = (r.left + r.width / 2 - b.left) + 'px'; tip.style.top = (r.top - b.top) + 'px'; tip.style.opacity = 1;
      };
      g.addEventListener('mouseenter', show); g.addEventListener('focus', show);
      g.addEventListener('mouseleave', () => tip.style.opacity = 0); g.addEventListener('blur', () => tip.style.opacity = 0);
    });
    const io = new IntersectionObserver(es => { if (es[0].isIntersecting) { box.classList.add('in'); io.disconnect(); } }, { threshold: .25 });
    io.observe(box);
  }

  /* ---------- 7 · Bandas de texto que aceleran con el scroll ---------- */
  function tickers() {
    const T = $$('[data-ticker]'); if (!T.length) return;
    T.forEach(t => { const tk = $('.tk', t); tk.innerHTML += tk.innerHTML + tk.innerHTML; t._x = 0; t._dir = +(t.dataset.dir || 1); });
    let last = scrollY, vel = 0;
    (function loop() {
      const dy = scrollY - last; last = scrollY;
      vel += (Math.abs(dy) - vel) * .1;
      T.forEach(t => {
        const tk = t.firstElementChild, w = tk.scrollWidth / 3;
        t._x -= (0.6 + vel * .35) * t._dir * (reduced ? 0 : 1);
        if (t._x <= -w) t._x += w; if (t._x > 0) t._x -= w;
        tk.style.transform = `translateX(${t._x}px) skewX(${Math.max(-12, Math.min(12, -dy * .3 * t._dir))}deg)`;
      });
      requestAnimationFrame(loop);
    })();
  }

  /* ---------- 8 · Testimonios ---------- */
  function testimonials() {
    const el = $('#testi'); if (!el) return;
    const T = [
      ['Mi madre vuelve a hablarme de sus jotas. Y yo duermo tranquila sabiendo que si algo va mal, me entero.', 'Laura M.', 'Hija · Madrid', '1595986630530-969786b19b4d', 6],
      ['Por las mañanas le doy los buenos días y me pregunta por mis tomates. Es muy educada.', 'Carmen R.', '79 años · Zaragoza', '1581579438930-a0269719fde7', 4],
      ['Detectó que mi padre estaba más apagado antes que nosotros. Llegamos a tiempo al médico.', 'Javier P.', 'Hijo · Huesca', '1566616213894-2d4e1baee5d8', 8],
      ['Con 300 usuarios en el piloto, el panel nos ayuda a priorizar visitas. Y los informes justifican el programa.', 'Elena S.', 'Trabajadora social', '1573496782432-8690d8148c46', 3],
      ['No sé usar el móvil, pero esto sí. Solo hay que hablar.', 'Antonio G.', '84 años · Teruel', '1627622718888-1c8f96aadbbe', 5],
      ['Lo mejor es que no la vigilo. Sé cómo está sin leer nada de lo que dice.', 'Marta L.', 'Sobrina · Valencia', '1653762379954-8943c787e78b', 2]
    ];
    const html = T.map(t => `<article class="tcard"><span class="months">${t[4]} meses con VozAmiga</span><p>«${t[0]}»</p><div class="who"><img src="${IMG(t[3], 120)}&h=120" alt="" loading="lazy"><div><b>${t[1]}</b><span>${t[2]}</span></div></div></article>`).join('');
    el.innerHTML = html + html;
  }

  /* ---------- 9 · Lectura en vivo de la foto de la intro ---------- */
  function miniReadout() {
    const el = $('[data-readout-mini]'); if (!el) return;
    const S = [['estable', '22 min', 'tomada'], ['animada', '31 min', 'tomada'], ['tranquila', '18 min', 'pendiente 20:00']];
    let k = 0;
    setInterval(() => { k = (k + 1) % S.length; el.style.opacity = .3; setTimeout(() => { el.innerHTML = `Ánimo · <b>${S[k][0]}</b><br>Charla hoy · <b>${S[k][1]}</b><br>Medicación · <b>${S[k][2]}</b>`; el.style.opacity = 1; }, 250); }, 3500);
    el.style.transition = 'opacity .25s';
  }

  /* ---------- Animaciones que dependen de GSAP (tras web.js) ---------- */
  document.addEventListener('va:ready', () => {
    const orbMini = $('[data-orb-mini]');
    if (orbMini && window.VoiceOrb) { const o = new window.VoiceOrb(orbMini, { n: 700 }); o.mode = 1; }
    services();
    if (window.gsap && window.ScrollTrigger && !reduced) {
      const ready = window.__preloader || Promise.resolve();
      gsap.set('.s-hero h1 .ln > span', { yPercent: 115 });
      gsap.set(['.s-hero .kicker', '.s-hero .cta-row', '.s-hero .corner', '.s-hero .dots', '.s-hero .slide-cap', '.sound-btn'], { opacity: 0 });
      ready.then(() => {
        const tl = gsap.timeline({ delay: .35 });
        tl.from('.s-hero .slides', { scale: 1.25, duration: 2.4, ease: 'expo.out' }, 0)
          .to('.s-hero h1 .ln > span', { yPercent: 0, duration: 1.4, ease: 'expo.out', stagger: .12 }, .1)
          .to('.s-hero .kicker', { opacity: 1, duration: .8 }, .2)
          .to('.s-hero .cta-row', { opacity: 1, duration: .8 }, .9)
          .to(['.s-hero .corner', '.s-hero .dots', '.s-hero .slide-cap', '.sound-btn'], { opacity: 1, duration: .8, stagger: .08 }, 1.1);
      });
      // Al bajar, el hero se aleja y oscurece
      gsap.to('.s-hero .center', { yPercent: -30, opacity: 0, ease: 'none', scrollTrigger: { trigger: '.s-hero', start: 'top top', end: 'bottom top', scrub: true } });
      gsap.to('.s-hero .slides', { yPercent: 18, ease: 'none', scrollTrigger: { trigger: '.s-hero', start: 'top top', end: 'bottom top', scrub: true } });
      // Valores: filas que entran
      gsap.from('.v-row', { opacity: 0, y: 60, duration: 1, ease: 'expo.out', stagger: .08, scrollTrigger: { trigger: '.v-list', start: 'top 85%' } });
      // Contacto: título gigante sube
      gsap.from('.s-safety .bgimg', { scale: 1.2, ease: 'none', scrollTrigger: { trigger: '.s-safety', start: 'top bottom', end: 'bottom top', scrub: true } });
      ScrollTrigger.sort(); ScrollTrigger.refresh();
    }
  });

  document.addEventListener('DOMContentLoaded', () => { sound(); hero(); values(); map(); tickers(); testimonials(); miniReadout(); });
})();
