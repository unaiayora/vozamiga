/* VozAmiga · web pública
   Cabecera, menú y pie comunes + animaciones (GSAP/ScrollTrigger + Lenis si están disponibles) */
(function () {
  'use strict';
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.documentElement.classList.remove('no-js');
  if (reduced) document.documentElement.classList.add('reduced');

  const IMG = (id, w = 1600) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=75`;
  window.VA_IMG = IMG;

  const LOGO = `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 5C13 5 5 12.4 5 21.6c0 5.3 2.7 10 6.9 13L10 43l9.2-5.2c1.5.3 3.1.5 4.8.5 11 0 19-7.4 19-16.7S35 5 24 5z" fill="#ff7a5c"/><g stroke="#13213f" stroke-width="2.6" stroke-linecap="round"><path d="M16 18.5v6"/><path d="M21 14.5v14"/><path d="M26 17v9"/><path d="M31 15.5v12"/></g></svg>`;
  window.VA_LOGO = LOGO;

  const PAGES = [
    ['index.html', 'Inicio', '1446161543652-83eaa65fddab', 'Compañía diaria por voz para tus mayores.'],
    ['como-funciona.html', 'Cómo funciona', '1581579438930-a0269719fde7', 'Habla, conversa, analiza y avisa. Sin pantallas.'],
    ['planes.html', 'Planes y precios', '1593100126453-19b562a800c1', 'Desde 9,99 € al mes. Primer mes gratis.'],
    ['ayuntamientos.html', 'Para ayuntamientos', '1533551223731-024de510ab2c', 'Programas municipales contra la soledad no deseada.'],
    ['privacidad.html', 'Privacidad', '1454875392665-2ac2c85e8d3e', 'La familia sabe cómo está. Nunca lo que dice.'],
    ['contacto.html', 'Contacto y demo', '1525599428495-0441bd5c67de', 'Pide una demostración en casa.']
  ];
  const here = (location.pathname.split('/').pop() || 'index.html');

  /* ---------- Cabecera + menú + pie ---------- */
  function chrome() {
    const hdr = document.createElement('header');
    hdr.className = 'hdr';
    hdr.innerHTML = `
      <div class="left">
        <button class="pill menu-btn" aria-expanded="false" aria-controls="menu"><span class="bars"><i></i><i></i></span><span class="txt">Menú</span></button>
      </div>
      <a href="index.html" class="logo" aria-label="VozAmiga, inicio">${LOGO}<span>VozAmiga<small>Siempre al otro lado</small></span></a>
      <div class="right">
        <a class="family-link" href="app/familia/index.html">Acceso familias</a>
        <a class="pill solid" href="contacto.html#prueba"><span class="txt">Prueba 1 mes gratis</span><span class="ico">+</span></a>
      </div>`;
    document.body.prepend(hdr);

    const menu = document.createElement('nav');
    menu.className = 'menu'; menu.id = 'menu'; menu.setAttribute('aria-label', 'Menú principal');
    menu.innerHTML = `
      <div class="list">
        ${PAGES.map((p, i) => `<a href="${p[0]}" data-i="${i}" class="${p[0] === here ? 'active' : ''}"><span>[0${i + 1}]</span>${p[1]}</a>`).join('')}
        <div class="apps">
          <a class="pill ghost" href="app/carmen/index.html">Probar a Carmen <span class="ico">↗</span></a>
          <a class="pill ghost" href="app/familia/index.html">Acceso familias <span class="ico">↗</span></a>
        </div>
      </div>
      <div class="preview">
        ${PAGES.map((p, i) => `<img src="${IMG(p[2], 1200)}" alt="" data-i="${i}" class="${i === 0 ? 'on' : ''}" loading="lazy">`).join('')}
        <div class="cap"><div class="eyebrow">VozAmiga</div><p class="h-s" id="menuCap">${PAGES[0][3]}</p></div>
      </div>`;
    document.body.append(menu);

    const ftr = document.createElement('footer');
    ftr.className = 'ftr';
    ftr.innerHTML = `
      <div class="wrap">
        <div class="cols">
          <div><div class="lbl">Dirección</div><p>Campus Río Ebro<br>50018 Zaragoza, España</p></div>
          <div><div class="lbl">Contacto</div><a href="mailto:hola@vozamiga.es">hola@vozamiga.es</a><a href="tel:+34900000000">900 000 000 · gratuito</a><a href="contacto.html">Pedir una demo</a></div>
          <div><div class="lbl">Servicio</div>${PAGES.slice(1).map(p => `<a href="${p[0]}">${p[1]}</a>`).join('')}</div>
          <div class="app-access"><div class="lbl">Aplicaciones</div>
            <a href="app/carmen/index.html">◉ Probar a Carmen (demo)</a>
            <a href="app/familia/index.html">◉ Acceso familias</a>
            <a href="app/direccion/index.html">◉ Área equipo</a></div>
        </div>
        <div class="mark">${LOGO}</div>
        <div class="giant" aria-hidden="true">VozAmiga</div>
        <div class="bottom"><span>© 2026 VozAmiga · Proyecto académico, Control de Gestión (Universidad de Zaragoza)</span>
          <nav><a href="privacidad.html">Privacidad</a><a href="privacidad.html#cookies">Cookies</a><a href="privacidad.html#aviso">Aviso legal</a></nav></div>
      </div>`;
    document.body.append(ftr);

    // Menú
    const btn = hdr.querySelector('.menu-btn');
    const toggle = (open) => {
      menu.classList.toggle('open', open);
      btn.setAttribute('aria-expanded', open);
      btn.querySelector('.txt').textContent = open ? 'Cerrar' : 'Menú';
      const bars = btn.querySelectorAll('.bars i');
      bars[0].style.transform = open ? 'translateY(2.25px) rotate(45deg)' : '';
      bars[1].style.transform = open ? 'translateY(-2.25px) rotate(-45deg)' : '';
      document.body.style.overflow = open ? 'hidden' : '';
      if (window.__lenis) open ? window.__lenis.stop() : window.__lenis.start();
    };
    btn.addEventListener('click', () => toggle(!menu.classList.contains('open')));
    document.addEventListener('keydown', e => { if (e.key === 'Escape') toggle(false); });
    menu.querySelectorAll('.list a[data-i]').forEach(a => a.addEventListener('mouseenter', () => {
      const i = a.dataset.i;
      menu.querySelectorAll('.preview img').forEach(im => im.classList.toggle('on', im.dataset.i === i));
      menu.querySelector('#menuCap').textContent = PAGES[i][3];
    }));

    // Ocultar cabecera al bajar
    let last = 0;
    window.addEventListener('scroll', () => {
      const y = window.scrollY;
      hdr.classList.toggle('scrolled', y > 40);
      hdr.classList.toggle('hide', y > last && y > 300 && !menu.classList.contains('open'));
      last = y;
    }, { passive: true });
  }

  /* ---------- Texto scramble / decode (Seas) ---------- */
  const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&*+=<>/';
  function scramble(el, text, dur = 1400) {
    if (reduced) { el.textContent = text; return; }
    const start = performance.now();
    const tick = (now) => {
      const p = Math.min(1, (now - start) / dur);
      const n = Math.floor(text.length * p);
      let out = text.slice(0, n);
      for (let i = n; i < text.length; i++) out += text[i] === ' ' ? ' ' : GLYPHS[(Math.random() * GLYPHS.length) | 0];
      el.textContent = out;
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  /* ---------- Lectura en vivo del hero ---------- */
  function readout() {
    const el = document.querySelector('[data-readout]');
    if (!el) return;
    const estados = ['ÁNIMO ESTABLE', 'MEDICACIÓN TOMADA', 'CHARLA: 22 MIN', 'JUEGO DE MEMORIA 3/3', 'SIN ALERTAS'];
    let i = 0;
    const paint = () => {
      const d = new Date();
      const h = d.getHours();
      const saludo = h < 13 ? 'BUENOS DÍAS' : h < 21 ? 'BUENAS TARDES' : 'BUENAS NOCHES';
      el.innerHTML = `<span class="dot"></span>EN DIRECTO · ${d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}<br>
        <b>${saludo}, CARMEN</b><br>${estados[i % estados.length]}<br>ZARAGOZA 41.65° N / 0.88° W`;
    };
    paint(); setInterval(paint, 1000); setInterval(() => i++, 3000);
  }

  /* ---------- Contadores ---------- */
  function counter(el) {
    const to = parseFloat(el.dataset.count), dec = +(el.dataset.dec || 0);
    const suf = el.dataset.suf || '';
    const dur = 1800, start = performance.now();
    const step = (now) => {
      const p = Math.min(1, (now - start) / dur), e = 1 - Math.pow(1 - p, 4);
      el.innerHTML = (to * e).toLocaleString('es-ES', { minimumFractionDigits: dec, maximumFractionDigits: dec }) + (suf ? `<small>${suf}</small>` : '');
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  /* ---------- Pestañas ---------- */
  function tabs() {
    document.querySelectorAll('[data-tabs]').forEach(root => {
      const btns = root.querySelectorAll('[role=tab]');
      btns.forEach(b => b.addEventListener('click', () => {
        btns.forEach(x => x.setAttribute('aria-selected', x === b));
        root.querySelectorAll('[role=tabpanel]').forEach(p => p.classList.toggle('on', p.id === b.getAttribute('aria-controls')));
        if (window.ScrollTrigger) setTimeout(() => ScrollTrigger.refresh(), 50);
        root.querySelectorAll('.panel.on .asset .img img').forEach(img => img.style.transform = 'scale(1.04)');
      }));
    });
  }

  /* ---------- Orbe de voz: esfera de partículas en canvas ---------- */
  class VoiceOrb {
    constructor(canvas, opts = {}) {
      this.c = canvas; this.ctx = canvas.getContext('2d');
      this.n = opts.n || 900; this.rot = 0; this.paused = false; this.level = 0.15; this.target = 0.15;
      this.mode = 0; this.colors = ['#ff7a5c', '#fbf3e6', '#8fb39a', '#ff7a5c'];
      this.pts = [];
      const g = Math.PI * (3 - Math.sqrt(5));
      for (let i = 0; i < this.n; i++) {
        const y = 1 - (i / (this.n - 1)) * 2, r = Math.sqrt(1 - y * y), th = g * i;
        this.pts.push([Math.cos(th) * r, y, Math.sin(th) * r, Math.random()]);
      }
      this.resize(); window.addEventListener('resize', () => this.resize());
      this.t0 = performance.now();
      const io = new IntersectionObserver(es => { this.visible = es[0].isIntersecting; if (this.visible) this.loop(); });
      io.observe(canvas);
    }
    resize() { const r = this.c.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); this.c.width = r.width * d; this.c.height = r.height * d; this.d = d; }
    loop() {
      if (this.raf) return;
      const f = (now) => {
        this.raf = null;
        if (!this.visible) return;
        this.draw(now); this.raf = requestAnimationFrame(f);
      };
      this.raf = requestAnimationFrame(f);
    }
    draw(now) {
      const { ctx, c } = this, t = (now - this.t0) / 1000;
      if (!this.paused && !reduced) this.rot += 0.0035;
      // "voz": nivel que oscila como si alguien hablase
      const talk = this.mode === 1 || this.mode === 0 ? (Math.sin(t * 7) * .5 + .5) * (Math.sin(t * 2.3) * .5 + .5) : 0.15;
      this.target = this.mode === 3 ? 0.55 + Math.sin(t * 9) * .2 : 0.12 + talk * 0.45;
      this.level += (this.target - this.level) * 0.08;
      ctx.clearRect(0, 0, c.width, c.height);
      const cx = c.width / 2, cy = c.height / 2, R = Math.min(cx, cy) * 0.62;
      // halo
      const grd = ctx.createRadialGradient(cx, cy, R * 0.2, cx, cy, R * 1.6);
      grd.addColorStop(0, this.mode === 3 ? 'rgba(255,122,92,.30)' : 'rgba(255,122,92,.16)');
      grd.addColorStop(1, 'rgba(11,21,48,0)');
      ctx.fillStyle = grd; ctx.beginPath(); ctx.arc(cx, cy, R * 1.6, 0, 7); ctx.fill();
      const cr = Math.cos(this.rot), sr = Math.sin(this.rot), tilt = 0.35, ct = Math.cos(tilt), st = Math.sin(tilt);
      const col = this.colors[this.mode];
      for (const p of this.pts) {
        let [x, y, z, s] = p;
        const wave = 1 + this.level * 0.22 * Math.sin(y * 6 + t * 4 + s * 2) + (this.mode === 2 ? 0.05 * Math.sin(x * 10 + t * 3) : 0);
        x *= wave; y *= wave; z *= wave;
        const x1 = x * cr - z * sr, z1 = x * sr + z * cr;
        const y2 = y * ct - z1 * st, z2 = y * st + z1 * ct;
        const persp = 1.8 / (2.6 - z2);
        const px = cx + x1 * R * persp, py = cy + y2 * R * persp;
        const a = (z2 + 1.2) / 2.2;
        ctx.globalAlpha = Math.max(0.05, a * 0.9);
        ctx.fillStyle = z2 > 0.2 && s > 0.7 ? col : '#fbf3e6';
        const size = (s > 0.93 ? 2.6 : 1.3) * this.d * persp;
        ctx.fillRect(px, py, size, size);
      }
      ctx.globalAlpha = 1;
      // anillo de "escucha"
      ctx.strokeStyle = 'rgba(255,122,92,.35)'; ctx.lineWidth = 1 * this.d;
      ctx.beginPath(); ctx.arc(cx, cy, R * (1.25 + this.level * 0.15), 0, 7); ctx.stroke();
    }
  }
  window.VoiceOrb = VoiceOrb;

  function orbSection() {
    const cv = document.querySelector('[data-orb]');
    if (!cv) return;
    const orb = new VoiceOrb(cv);
    const steps = [...document.querySelectorAll('.orb-sec .step')];
    const say = document.querySelector('.orb-stage .say');
    const lines = ['«Buenos días, Carmen. ¿Qué tal ha dormido?»', '«Ayer me contó que venía su nieto…»', 'Tono · ritmo · pausas · palabras', 'Aviso a Laura · resumen del lunes'];
    let i = 0, timer;
    const set = (k) => {
      i = k; orb.mode = k;
      steps.forEach(s => s.classList.toggle('on', +s.dataset.step === k));
      if (say) { say.style.opacity = 0; setTimeout(() => { say.textContent = lines[k]; say.style.opacity = 1; }, 250); }
    };
    const auto = () => { clearInterval(timer); timer = setInterval(() => set((i + 1) % 4), 3800); };
    steps.forEach(s => s.addEventListener('click', () => { set(+s.dataset.step); auto(); }));
    set(0); auto();
    const pb = document.querySelector('[data-orb-pause]');
    if (pb) pb.addEventListener('click', () => {
      orb.paused = !orb.paused;
      pb.innerHTML = orb.paused ? '▶' : '❚❚';
      pb.setAttribute('aria-label', orb.paused ? 'Reanudar rotación' : 'Pausar rotación');
      orb.paused ? clearInterval(timer) : auto();
    });
  }

  /* ---------- Planes: mensual / anual ---------- */
  function billing() {
    const root = document.querySelector('[data-billing]');
    if (!root) return;
    root.querySelectorAll('button').forEach(b => b.addEventListener('click', () => {
      root.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
      const anual = b.dataset.mode === 'anual';
      document.querySelectorAll('[data-m]').forEach(el => {
        const m = parseFloat(el.dataset.m);
        el.firstChild.textContent = anual ? (m * 0.85).toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €' : m.toLocaleString('es-ES', { minimumFractionDigits: m % 1 ? 2 : 0 }) + ' €';
      });
      document.querySelectorAll('[data-anual]').forEach(el => el.hidden = !anual);
    }));
  }

  /* ---------- Formularios (solo frontend: no se envía nada) ---------- */
  function forms() {
    document.querySelectorAll('form[data-form]').forEach(f => {
      f.addEventListener('submit', e => {
        e.preventDefault();
        let ok = true;
        f.querySelectorAll('[required]').forEach(inp => {
          const field = inp.closest('.field') || inp.closest('.check');
          let valid = inp.type === 'checkbox' ? inp.checked : inp.value.trim() !== '';
          if (valid && inp.type === 'email') valid = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(inp.value);
          if (valid && inp.type === 'tel') valid = /^[\d\s+]{9,}$/.test(inp.value);
          field && field.classList.toggle('err', !valid);
          const msg = field && field.querySelector('.msg');
          if (msg) msg.textContent = valid ? '' : (inp.type === 'email' ? 'Revisa el correo' : inp.type === 'tel' ? 'Revisa el teléfono' : 'Campo obligatorio');
          if (!valid) ok = false;
        });
        if (!ok) return;
        const okBox = document.querySelector(f.dataset.form);
        f.style.display = 'none';
        if (okBox) {
          const name = (f.querySelector('[name=nombre]') || {}).value || '';
          const n = okBox.querySelector('[data-name]'); if (n) n.textContent = name.split(' ')[0];
          okBox.classList.add('on');
        }
      });
    });
  }

  /* ---------- Animaciones con GSAP ---------- */
  function animate() {
    const hasG = window.gsap && window.ScrollTrigger && !reduced;
    const ready = window.__preloader || Promise.resolve();
    // Scramble lines (tras la precarga)
    document.querySelectorAll('[data-scramble]').forEach((el, i) => {
      const txt = el.textContent.trim(); el.textContent = '';
      ready.then(() => setTimeout(() => scramble(el, txt, 1600), 500 + i * 250));
    });
    // Counters on view
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { counter(e.target); io.unobserve(e.target); } }), { threshold: .5 });
    document.querySelectorAll('[data-count]').forEach(el => io.observe(el));

    if (!hasG) {
      document.querySelectorAll('[data-reveal]').forEach(el => { el.style.opacity = 1; el.style.transform = 'none'; });
      document.querySelectorAll('.manifest .w').forEach(w => w.style.opacity = 1);
      document.querySelectorAll('[data-split] .ln > span,[data-clip]').forEach(el => { el.style.transform = 'none'; el.style.clipPath = 'none'; });
      document.dispatchEvent(new Event('va:ready'));
      return;
    }
    gsap.registerPlugin(ScrollTrigger);
    if (window.Lenis) {
      const lenis = new Lenis({ lerp: 0.09 });
      window.__lenis = lenis;
      lenis.on('scroll', ScrollTrigger.update);
      gsap.ticker.add(t => lenis.raf(t * 1000));
      gsap.ticker.lagSmoothing(0);
      document.querySelectorAll('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
        const t = document.querySelector(a.getAttribute('href')); if (t) { e.preventDefault(); lenis.scrollTo(t, { offset: -80 }); }
      }));
    }
    // Hero
    const heroIn = () => {
      gsap.from('.hero h1 .line > span', { yPercent: 110, duration: 1.3, ease: 'expo.out', stagger: .1, delay: .15 });
      gsap.from('.hero .side > *', { opacity: 0, y: 20, duration: 1, stagger: .12, delay: .6 });
    };
    ready.then(heroIn);
    // Títulos que se revelan por líneas
    document.querySelectorAll('[data-split]').forEach(el => gsap.fromTo(el.querySelectorAll('.ln > span'), { y: 0, yPercent: 110 }, { yPercent: 0, duration: 1.2, ease: 'expo.out', stagger: .09, scrollTrigger: { trigger: el, start: 'top 85%' } }));
    // Imágenes que se descubren (clip-path)
    document.querySelectorAll('[data-clip]').forEach(el => gsap.fromTo(el, { clipPath: 'inset(18% 12% 18% 12% round 28px)' }, { clipPath: 'inset(0% 0% 0% 0% round 28px)', ease: 'none', scrollTrigger: { trigger: el, start: 'top 90%', end: 'top 30%', scrub: true } }));
    // Cambio de tema de fondo según la sección (noche ↔ crema)
    document.querySelectorAll('[data-theme]').forEach(sec => ScrollTrigger.create({ trigger: sec, start: 'top 55%', end: 'bottom 55%', onToggle: self => { if (self.isActive) document.body.dataset.theme = sec.dataset.theme; } }));
    gsap.to('.hero .bg img', { yPercent: 12, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
    // Reveal
    document.querySelectorAll('[data-reveal]').forEach(el => gsap.to(el, { opacity: 1, y: 0, duration: 1.1, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 88%' } }));
    // Stagger groups
    document.querySelectorAll('[data-stagger]').forEach(g => gsap.from(g.children, { opacity: 0, y: 50, duration: 1, ease: 'expo.out', stagger: .08, scrollTrigger: { trigger: g, start: 'top 85%' } }));
    // Parallax images
    document.querySelectorAll('.asset .img img, [data-parallax]').forEach(img => gsap.fromTo(img, { yPercent: -6 }, { yPercent: 6, ease: 'none', scrollTrigger: { trigger: img.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } }));
    // Manifest word reveal
    document.querySelectorAll('.manifest p').forEach(p => {
      const ws = p.querySelectorAll('.w');
      gsap.to(ws, { opacity: 1, stagger: .05, ease: 'none', scrollTrigger: { trigger: p, start: 'top 80%', end: 'bottom 45%', scrub: true } });
    });
    // Footer giant
    gsap.from('.ftr .giant', { yPercent: 40, opacity: 0, duration: 1.4, ease: 'expo.out', scrollTrigger: { trigger: '.ftr', start: 'top 80%' } });
    // Pin steps (cómo funciona)
    const pin = document.querySelector('.pin-steps');
    if (pin && window.innerWidth > 1000) {
      const txts = pin.querySelectorAll('.txt'), bars = pin.querySelectorAll('.progress b');
      const orbC = pin.querySelector('canvas'); const orb = orbC ? new VoiceOrb(orbC) : null;
      ScrollTrigger.create({
        trigger: pin, start: 'top top', end: '+=' + (window.innerHeight * 3), pin: '.pin-steps .stage', scrub: true,
        onUpdate: self => {
          const p = self.progress * 4, k = Math.min(3, Math.floor(p));
          txts.forEach((t, i) => t.classList.toggle('on', i === k));
          bars.forEach((b, i) => b.style.transform = `scaleX(${Math.max(0, Math.min(1, p - i))})`);
          if (orb) orb.mode = k;
        }
      });
      txts[0].classList.add('on');
    }
    document.dispatchEvent(new Event('va:ready'));
  }

  /* ---------- Títulos por líneas: envuelve cada línea ---------- */
  function splitLines() {
    document.querySelectorAll('[data-split]').forEach(el => {
      el.innerHTML = el.innerHTML.split(/<br\s*\/?>/i).map(l => `<span class="ln"><span>${l}</span></span>`).join('');
    });
  }

  /* ---------- Transición entre páginas (cortinilla) ---------- */
  function curtain() {
    const c = document.createElement('div');
    c.className = 'curtain';
    c.innerHTML = `<div class="c-in">${LOGO}<span class="mono">Siempre al otro lado</span></div>`;
    document.body.append(c);
    if (sessionStorage.getItem('va.curtain') && !reduced) {
      sessionStorage.removeItem('va.curtain');
      c.classList.add('cover');
      requestAnimationFrame(() => requestAnimationFrame(() => { c.classList.remove('cover'); c.classList.add('leave'); }));
      setTimeout(() => c.classList.remove('leave'), 1100);
    }
    document.addEventListener('click', e => {
      const a = e.target.closest('a');
      if (!a || a.target === '_blank' || e.metaKey || e.ctrlKey || e.shiftKey) return;
      const href = a.getAttribute('href') || '';
      if (!/\.html(#.*)?$/.test(href) || href.startsWith('http') || reduced) return;
      if (href.split('#')[0] === here && href.includes('#')) return;
      e.preventDefault();
      sessionStorage.setItem('va.curtain', '1');
      c.classList.add('enter');
      setTimeout(() => { location.href = href; }, 750);
    });
    window.addEventListener('pageshow', ev => { if (ev.persisted) c.className = 'curtain'; });
  }

  /* ---------- Cursor propio + botones magnéticos ---------- */
  function cursor() {
    if (reduced || !matchMedia('(hover:hover) and (pointer:fine)').matches) return;
    const dot = document.createElement('div'), ring = document.createElement('div');
    dot.className = 'cur-dot'; ring.className = 'cur-ring'; ring.innerHTML = '<span></span>';
    document.body.append(dot, ring);
    let x = innerWidth / 2, y = innerHeight / 2, rx = x, ry = y;
    addEventListener('mousemove', e => { x = e.clientX; y = e.clientY; dot.style.transform = `translate(${x}px,${y}px)`; }, { passive: true });
    (function loop() { rx += (x - rx) * .16; ry += (y - ry) * .16; ring.style.transform = `translate(${rx}px,${ry}px)`; requestAnimationFrame(loop); })();
    document.addEventListener('mouseover', e => {
      const t = e.target.closest('a,button,[data-cursor],summary,[role=tab]');
      ring.classList.toggle('hover', !!t);
      const lbl = t && t.closest('[data-cursor]') ? t.closest('[data-cursor]').dataset.cursor : '';
      ring.classList.toggle('label', !!lbl); ring.querySelector('span').textContent = lbl;
    });
    document.querySelectorAll('.pill').forEach(b => {
      b.addEventListener('mousemove', e => { const r = b.getBoundingClientRect(); b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * .22}px,${(e.clientY - r.top - r.height / 2) * .3}px)`; });
      b.addEventListener('mouseleave', () => { b.style.transform = ''; });
    });
  }

  /* ---------- Split de palabras del manifiesto ---------- */
  function splitWords() {
    document.querySelectorAll('.manifest p').forEach(p => {
      p.innerHTML = p.innerHTML.split(/(\s+|<[^>]+>)/).map(t => (t.trim() && !t.startsWith('<')) ? `<span class="w">${t}</span>` : t).join('');
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    chrome(); curtain(); splitWords(); splitLines(); readout(); tabs(); orbSection(); billing(); forms(); cursor();
    if (document.readyState === 'complete') animate(); else window.addEventListener('load', animate);
  });
})();
