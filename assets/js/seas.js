/* VozAmiga · Capa «Seas»
   - Partículas de fondo (burbujas/estrellas) en toda la web
   - Escena inicial de la portada: un día de Carmen, del amanecer a la noche, guiado por el scroll
   - Carrusel de servicios con flechas, puntos, teclado y arrastre
   - Apariciones al hacer scroll y coordenadas en el hero de las subpáginas */
(function () {
  'use strict';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = t => t * t * (3 - 2 * t);
  const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const mix = (A, B, t) => A.map((v, i) => Math.round(lerp(v, B[i], t)));
  const rgb = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

  /* ---------- Partículas: suben despacio, como burbujas; arriba parecen estrellas ---------- */
  function particles() {
    if (reduced) return;
    const cv = document.createElement('canvas'); cv.className = 'seas-fx'; cv.setAttribute('aria-hidden', 'true');
    document.body.prepend(cv);
    const c = cv.getContext('2d'); let W, H, d, P = [];
    const make = (y) => ({ x: Math.random() * W, y: y ?? Math.random() * H, r: (Math.random() * 1.6 + .4) * d, v: (Math.random() * .18 + .05) * d, a: Math.random() * .5 + .15, w: Math.random() * 6.28, big: Math.random() < .06 });
    const rs = () => { d = Math.min(2, devicePixelRatio || 1); W = cv.width = innerWidth * d; H = cv.height = innerHeight * d; P = Array.from({ length: Math.round(innerWidth / 26) }, () => make()); };
    rs(); addEventListener('resize', rs);
    let lastY = scrollY;
    (function loop(t) {
      const dy = (scrollY - lastY) * d * .15; lastY = scrollY;
      c.clearRect(0, 0, W, H);
      for (const p of P) {
        p.y -= p.v + dy * (p.r / d) * .4; p.x += Math.sin(t / 2400 + p.w) * .15 * d;
        if (p.y < -10) Object.assign(p, make(H + 10)); if (p.y > H + 12) Object.assign(p, make(-8));
        const tw = .6 + .4 * Math.sin(t / 900 + p.w * 3);
        if (p.big) { const g = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 6); g.addColorStop(0, `rgba(255,255,255,${.55 * tw})`); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.beginPath(); c.arc(p.x, p.y, p.r * 6, 0, 6.29); c.fill(); }
        c.fillStyle = `rgba(230,240,255,${p.a * tw})`; c.beginPath(); c.arc(p.x, p.y, p.r, 0, 6.29); c.fill();
      }
      requestAnimationFrame(loop);
    })(0);
  }

  /* ---------- Escena: un día de Carmen ---------- */
  function scene() {
    const root = $('[data-scene-root]'); if (!root) return;
    const cv = $('[data-scene-cv]', root), c = cv.getContext('2d');
    const gate = $('[data-gate]', root), cap = $('[data-scene-cap]', root), title = $('[data-scene-title]', root);
    // Paleta del cielo a lo largo del día
    const SKY = [
      [0.00, '#081a33', '#0d2747'], [0.10, '#22406e', '#f0a27c'], [0.30, '#3f7dbd', '#cfe4f3'],
      [0.52, '#3d4f8c', '#ffb07a'], [0.64, '#2c2e66', '#ff7a5c'], [0.78, '#121a44', '#5a3462'], [1.00, '#04081f', '#0b2a45']
    ].map(k => [k[0], hex(k[1]), hex(k[2])]);
    const skyAt = p => { let i = 0; while (i < SKY.length - 2 && p > SKY[i + 1][0]) i++; const a = SKY[i], b = SKY[i + 1], t = smooth(clamp((p - a[0]) / (b[0] - a[0]))); return [mix(a[1], b[1], t), mix(a[2], b[2], t)]; };
    const CAPS = [[0, '07:30 · Amanece en Zaragoza'], [.12, '08:00 · Buenos días, Carmen'], [.27, '10:00 · La pastilla de la tensión'], [.4, '13:30 · ¿Qué tal la comida?'],
      [.52, '17:30 · Un juego de memoria'], [.66, '20:30 · Laura recibe el resumen'], [.8, '22:00 · Buenas noches, Carmen'], [.92, 'Siempre al otro lado']];

    // Ciudad generada (semilla fija para que sea siempre igual)
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const layer = (n, hMin, hMax, wMin, wMax) => { const out = []; let x = -.05; while (x < 1.05) { const w = lerp(wMin, wMax, rnd()); out.push({ x, w, h: lerp(hMin, hMax, rnd()), roof: rnd(), win: Array.from({ length: 40 }, () => rnd()) }); x += w + rnd() * .006; } return out; };
    const FAR = layer(0, .14, .3, .03, .07), MID = layer(0, .16, .38, .04, .08), NEAR = layer(0, .08, .22, .05, .11);
    const STARS = Array.from({ length: 140 }, () => [rnd(), rnd() * .62, rnd() * 1.4 + .3, rnd() * 6.28]);
    const CLOUDS = Array.from({ length: 7 }, () => [rnd(), .08 + rnd() * .3, .12 + rnd() * .16, rnd()]);
    const HOME = { x: .455, w: .09, h: .5 };   // el edificio de Carmen

    let W, H, U, d, p = 0, pT = 0, vis = true, lastCap = -1;
    const rs = () => { d = Math.min(2, devicePixelRatio || 1); W = cv.width = cv.clientWidth * d; H = cv.height = cv.clientHeight * d; U = Math.min(H, W * 1.15); };
    rs(); addEventListener('resize', rs);
    const readP = () => { const r = root.getBoundingClientRect(); pT = clamp(-r.top / Math.max(1, r.height - innerHeight)); };
    addEventListener('scroll', readP, { passive: true }); readP(); p = pT;
    new IntersectionObserver(es => { vis = es[0].isIntersecting; }).observe(root);

    function building(b, baseY, scaleY, fill, winOn, winCol, t) {
      const x = b.x * W, w = b.w * W, h = b.h * U * scaleY, y = baseY - h;
      c.fillStyle = fill; c.fillRect(x, y, w, h + 2);
      if (b.roof > .7) { c.fillRect(x + w * .3, y - h * .08, w * .12, h * .08); }
      if (b.roof < .15) { c.beginPath(); c.moveTo(x + w * .5, y - h * .14); c.lineTo(x + w * .5, y); c.lineWidth = 1 * d; c.strokeStyle = fill; c.stroke(); }
      if (winOn <= 0) return;
      const cols = Math.max(2, Math.floor(w / (9 * d))), rows = Math.max(3, Math.floor(h / (13 * d)));
      const cw = w / cols, rh = h / rows; let k = 0;
      for (let r = 1; r < rows; r++) for (let q = 0; q < cols; q++) {
        const v = b.win[k++ % 40]; if (v > winOn) continue;
        const fl = .75 + .25 * Math.sin(t / 1600 + v * 50);
        c.fillStyle = rgb(winCol, .85 * fl); c.fillRect(x + q * cw + cw * .3, y + r * rh + rh * .25, cw * .38, rh * .42);
      }
    }

    function draw(t) {
      requestAnimationFrame(draw);
      if (!vis) return;
      p += (pT - p) * (reduced ? 1 : .09);
      const [top, bot] = skyAt(p);
      const night = smooth(clamp((p - .6) / .25)), dusk = clamp(1 - Math.abs(p - .6) / .12);
      // Cámara: se acerca poco a poco a la ventana de Carmen
      const z = 1 + smooth(clamp((p - .12) / .8)) * .7 + smooth(clamp((p - .7) / .3)) * 1.3; // al final, se «entra» por su ventana
      const fx = HOME.x * W + HOME.w * W / 2, fy = H * .84 - HOME.h * U * .66;
      c.setTransform(1, 0, 0, 1, 0, 0);
      const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, rgb(top)); g.addColorStop(.72, rgb(bot)); g.addColorStop(1, rgb(bot));
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      c.setTransform(z, 0, 0, z, fx * (1 - z), fy * (1 - z));
      // Estrellas
      if (night > 0) for (const s of STARS) { c.fillStyle = `rgba(255,255,255,${night * (.4 + .6 * Math.abs(Math.sin(t / 1300 + s[3])))})`; c.beginPath(); c.arc(s[0] * W, s[1] * H, s[2] * d, 0, 6.29); c.fill(); }
      // Sol (arco del día) y luna
      const sp = clamp((p - .04) / .62), sx = lerp(.12, .9, sp) * W, sy = (.78 - Math.sin(sp * Math.PI) * .58) * H;
      if (sp < 1) {
        const sg = c.createRadialGradient(sx, sy, 0, sx, sy, H * .32); sg.addColorStop(0, `rgba(255,236,200,${.9 - night})`); sg.addColorStop(.12, `rgba(255,196,140,${.55 - night * .5})`); sg.addColorStop(1, 'rgba(255,160,120,0)');
        c.fillStyle = sg; c.fillRect(0, 0, W, H);
        c.fillStyle = `rgba(255,246,228,${1 - night})`; c.beginPath(); c.arc(sx, sy, H * .035, 0, 6.29); c.fill();
      }
      if (night > 0) { const mx = W * .78, my = H * .2; c.fillStyle = `rgba(240,244,255,${night * .95})`; c.beginPath(); c.arc(mx, my, H * .028, 0, 6.29); c.fill(); c.fillStyle = rgb(top, night); c.beginPath(); c.arc(mx + H * .012, my - H * .006, H * .025, 0, 6.29); c.fill(); }
      // Nubes
      for (const cl of CLOUDS) {
        const x = ((cl[0] + p * .25 + t / 900000) % 1.3 - .15) * W, y = cl[1] * H * .8, w = cl[2] * W * .8, col = mix(bot, [255, 255, 255], .55 - night * .45), al = (.1 + dusk * .08) * (1 - night * .5);
        for (let k = 0; k < 4; k++) { const bx = x + (k - 1.5) * w * .32, by = y + Math.sin(k * 2.1 + cl[3] * 6) * w * .04, br = w * (.28 + (k % 2) * .1); const cg = c.createRadialGradient(bx, by, 0, bx, by, br); cg.addColorStop(0, rgb(col, al)); cg.addColorStop(1, rgb(col, 0)); c.fillStyle = cg; c.fillRect(bx - br, by - br, br * 2, br * 2); }
      }
      // Ciudad en tres capas
      const base = H * .84;
      const farC = mix(mix(top, bot, .65), [8, 20, 45], .35 + night * .3), midC = mix(mix(top, bot, .4), [6, 14, 34], .6 + night * .2), nearC = mix(top, [4, 9, 24], .82);
      FAR.forEach(b => building(b, base - H * .07, 1.25, rgb(farC), night * .25, [255, 214, 160], t));
      MID.forEach(b => building(b, base - H * .03, 1.1, rgb(midC), .05 + night * .4, [255, 205, 150], t));
      // Edificio de Carmen con su ventana
      const hx = HOME.x * W, hw = Math.max(HOME.w * W, U * .07), hh = HOME.h * U, hy = base - hh;
      c.fillStyle = rgb(mix(nearC, [22, 34, 62], .35)); c.fillRect(hx, hy, hw, hh);
      c.fillStyle = rgb(mix(nearC, [40, 52, 86], .25)); c.fillRect(hx - hw * .04, hy - hh * .02, hw * 1.08, hh * .025);
      for (let r = 0; r < 7; r++) for (let q = 0; q < 3; q++) { if (r === 2 && q === 1) continue; const on = ((r * 3 + q) * 0.37) % 1 < .15 + night * .45; c.fillStyle = on ? 'rgba(255,212,150,.8)' : 'rgba(255,255,255,.06)'; c.fillRect(hx + hw * (.12 + q * .29), hy + hh * (.08 + r * .13), hw * .18, hh * .07); }
      const wx = hx + hw * .41, wy = hy + hh * .34, ww = hw * .18, wh = hh * .07;
      const glow = .7 + .3 * Math.sin(t / 700);
      const wg = c.createRadialGradient(wx + ww / 2, wy + wh / 2, 0, wx + ww / 2, wy + wh / 2, hw * 1.2); wg.addColorStop(0, `rgba(255,122,92,${.45 * glow})`); wg.addColorStop(1, 'rgba(255,122,92,0)');
      c.fillStyle = wg; c.fillRect(wx - hw * 1.2, wy - hw * 1.2, hw * 2.4 + ww, hw * 2.4 + wh);
      c.fillStyle = `rgba(255,${170 + 40 * glow},${120 + 30 * glow},1)`; c.fillRect(wx, wy, ww, wh);
      // Ondas de voz que salen de su ventana
      const talk = .55 + .45 * Math.sin(p * 40);
      for (let k = 0; k < 4; k++) {
        const ph = ((t / 2600) + k / 4) % 1, R = hw * (.25 + ph * 1.6);
        c.strokeStyle = `rgba(255,150,120,${(1 - ph) * .7 * talk})`; c.lineWidth = 1.2 * d;
        c.beginPath(); c.arc(wx + ww / 2, wy + wh / 2, R, -Math.PI * .85, -Math.PI * .15); c.stroke();
      }
      NEAR.forEach(b => { if (Math.abs(b.x + b.w / 2 - HOME.x - HOME.w / 2) < .08) return; building(b, base + H * .02, 1, rgb(nearC), .02 + night * .3, [255, 196, 140], t); });
      c.fillStyle = rgb(nearC); c.fillRect(-W, base - 2, W * 3, H);
      for (let k = 0; k < 14; k++) { const lx = (k / 13) * W, ly = base + H * .035; c.fillStyle = `rgba(255,210,150,${.15 + night * .7})`; c.beginPath(); c.arc(lx, ly, 2.2 * d, 0, 6.29); c.fill(); const lg = c.createRadialGradient(lx, ly, 0, lx, ly, 40 * d); lg.addColorStop(0, `rgba(255,190,130,${night * .25})`); lg.addColorStop(1, 'rgba(255,190,130,0)'); c.fillStyle = lg; c.fillRect(lx - 40 * d, ly - 40 * d, 80 * d, 80 * d); }
      // Al final, la escena se funde con el azul profundo (como la inmersión de Seas)
      c.setTransform(1, 0, 0, 1, 0, 0);
      // De abajo arriba, para que el texto de la siguiente sección suba ya sobre azul
      const out = smooth(clamp((p - .74) / .1));
      const fb = smooth(clamp((p - .72) / .16)), ft = smooth(clamp((p - .8) / .19));
      if (fb > 0) { c.globalCompositeOperation = 'destination-out'; const fg = c.createLinearGradient(0, 0, 0, H); fg.addColorStop(0, `rgba(0,0,0,${ft})`); fg.addColorStop(.55, `rgba(0,0,0,${Math.max(ft, fb * .85)})`); fg.addColorStop(1, `rgba(0,0,0,${fb})`); c.fillStyle = fg; c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'source-over'; } // se borra a transparente: debajo está el mismo fondo que el resto de la página
      // Capas HTML
      if (gate) { const go = clamp(1 - p / .07); gate.style.opacity = go; gate.style.visibility = go < .01 ? 'hidden' : 'visible'; gate.style.transform = `scale(${1 + (1 - go) * .25})`; }
      if (title) { title.style.opacity = clamp((p - .03) / .06) * (1 - out); title.style.transform = `translate3d(0,${(1 - clamp((p - .03) / .1)) * 40 + out * -60}px,0)`; }
      if (cap) {
        let k = 0; CAPS.forEach((cc, i) => { if (p >= cc[0]) k = i; });
        cap.style.opacity = clamp((p - .05) / .05) * (1 - out);
        if (k !== lastCap) { lastCap = k; scrambleTo(cap, CAPS[k][1]); }
      }
    }
    requestAnimationFrame(draw);
  }

  const GL = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&*+';
  function scrambleTo(el, text) {
    if (reduced) { el.textContent = text; return; }
    const t0 = performance.now(), dur = 700;
    (function tick(now) {
      const q = clamp((now - t0) / dur), n = Math.floor(text.length * q);
      let s = text.slice(0, n); for (let i = n; i < text.length; i++) s += text[i] === ' ' ? ' ' : GL[(Math.random() * GL.length) | 0];
      el.textContent = s; if (q < 1) requestAnimationFrame(tick);
    })(t0);
  }

  /* ---------- Carrusel de servicios ---------- */
  function carousel() {
    const root = $('[data-car]'); if (!root) return;
    const slides = $$('.slide', root), dots = $('[data-car-dots]', root);
    const tt = $('[data-car-title]', root), desc = $('[data-car-desc]', root), tag = $('[data-car-tag]', root), link = $('[data-car-link]', root);
    let i = 0, timer;
    slides.forEach((s, k) => { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', 'Servicio ' + (k + 1)); b.addEventListener('click', () => go(k)); dots.append(b); });
    function go(k, dir) {
      const n = slides.length; k = (k + n) % n; dir = dir || (k > i ? 1 : -1);
      slides.forEach((s, j) => {
        const off = ((j - k + n + Math.floor(n / 2)) % n) - Math.floor(n / 2);
        s.style.setProperty('--o', off); s.classList.toggle('on', off === 0); s.classList.toggle('near', Math.abs(off) === 1);
        s.setAttribute('aria-hidden', off !== 0);
      });
      [...dots.children].forEach((b, j) => b.classList.toggle('on', j === k));
      const s = slides[k];
      root.classList.remove('swap'); void root.offsetWidth; root.classList.add('swap');
      tt.textContent = s.querySelector('h3').textContent;
      desc.textContent = s.querySelector('p').textContent;
      tag.textContent = s.querySelector('.tag').textContent;
      link.href = s.dataset.href || 'como-funciona.html';
      i = k;
    }
    const auto = () => { clearInterval(timer); if (!reduced) timer = setInterval(() => go(i + 1, 1), 6500); };
    $('[data-car-prev]', root).addEventListener('click', () => { go(i - 1, -1); auto(); });
    $('[data-car-next]', root).addEventListener('click', () => { go(i + 1, 1); auto(); });
    root.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') { go(i - 1, -1); auto(); } if (e.key === 'ArrowRight') { go(i + 1, 1); auto(); } });
    let sx = null;
    root.addEventListener('pointerdown', e => { sx = e.clientX; });
    root.addEventListener('pointerup', e => { if (sx === null) return; const dx = e.clientX - sx; sx = null; if (Math.abs(dx) > 50) { go(i + (dx < 0 ? 1 : -1)); auto(); } });
    slides.forEach((s, k) => s.addEventListener('click', () => { if (!s.classList.contains('on')) { go(k); auto(); } }));
    root.addEventListener('mouseenter', () => clearInterval(timer)); root.addEventListener('mouseleave', auto);
    go(0); auto();
  }

  /* ---------- Apariciones ---------- */
  function reveals() {
    const els = $$('.rv:not(.in), .val, .git-card, .stats4>div, .safe-list li, .bubble');
    if (reduced || !('IntersectionObserver' in window)) { els.forEach(e => e.classList.add('in')); return; }
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -10% 0px' });
    els.forEach((e, k) => { if (!e.classList.contains('rv') && !e.classList.contains('val')) e.classList.add('rv'); io.observe(e); });
    $$('.vals .val').forEach((v, k) => v.style.setProperty('--d', k * .12 + 's'));
    $$('.stats4>div, .safe-list li').forEach((v, k) => v.style.setProperty('--d', (k % 4) * .1 + 's'));
  }

  /* ---------- Hero de subpáginas: coordenadas y botón «Descubrir» ---------- */
  function subHero() {
    const h = $('.hero.sub'); if (!h) return;
    if (!$('.coords', h)) { const c = document.createElement('span'); c.className = 'coords'; c.textContent = '41.6488° N / 0.8891° O · Zaragoza'; h.append(c); }
    const side = $('.side', h);
    if (side && !$('.dive', side)) {
      const a = document.createElement('a'); a.className = 'pill dive'; a.href = '#'; a.innerHTML = 'Descubrir <svg width="17" height="17" viewBox="0 0 17 17" aria-hidden="true"><circle cx="8.5" cy="8.5" r="8" fill="none" stroke="currentColor"/><path fill="none" stroke="currentColor" d="M8.5 5v6.4M5.7 8.6l2.8 2.8 2.8-2.8"/></svg>';
      a.addEventListener('click', e => { e.preventDefault(); const nx = h.nextElementSibling; if (!nx) return; window.__lenis ? window.__lenis.scrollTo(nx) : nx.scrollIntoView({ behavior: 'smooth' }); });
      side.append(a);
    }
    // Primera palabra del título en coral, como en Seas
    const first = $('h1 .line span', h);
    if (first && !first.querySelector('.coral') && !first.classList.contains('coral')) { const t = first.innerHTML; const m = t.match(/^(\S+)(\s[\s\S]*)?$/); if (m) first.innerHTML = `<span class="coral">${m[1]}</span>${m[2] || ''}`; }
  }

  /* ---------- Flujo continuo al bajar ----------
     Cada sección entra subiendo y aclarándose, y al salir por arriba se aleja y se desvanece,
     ligado al scroll (no a un disparo): así no se nota dónde acaba una y empieza la otra.
     Detrás, unas luces muy suaves cambian de tono y de sitio a lo largo de toda la página. */
  function flow() {
    if (reduced) return;
    const amb = document.createElement('div'); amb.className = 'flow-amb'; amb.setAttribute('aria-hidden', 'true');
    amb.innerHTML = '<i></i><i></i><i></i>'; document.body.prepend(amb);
    const secs = $$('main > section, main > .git, .git, .ftr').filter((s, i, a) => a.indexOf(s) === i)
      .filter(s => !s.matches('.s-scene') && !s.querySelector('.pin-steps, [data-services]') && !s.matches('.pin-steps, [data-services]'));
    secs.forEach(s => s.classList.add('flow'));
    let vh = innerHeight; addEventListener('resize', () => { vh = innerHeight; });
    let last = -1;
    (function tick() {
      requestAnimationFrame(tick);
      const y = scrollY; if (y === last) return; last = y;
      const docH = Math.max(1, document.documentElement.scrollHeight - vh);
      amb.style.setProperty('--pp', (y / docH).toFixed(4));
      for (const s of secs) {
        const r = s.getBoundingClientRect();
        if (r.bottom < -vh * .2 || r.top > vh * 1.2) continue;
        const e = Math.min(1, Math.max(0, (vh - r.top) / (vh * .55)));        // entrada
        const x = Math.min(1, Math.max(0, (vh * .35 - r.bottom) / (vh * .35))); // salida por arriba
        s.style.setProperty('--fe', e.toFixed(3));
        s.style.setProperty('--fx', x.toFixed(3));
      }
    })();
  }


  /* ---------- Fondo vivo tras la escena ----------
     Ondas de voz que fluyen como corrientes marinas, anillos tipo sónar y luces que derivan.
     Aparece al terminar la escena de inicio (en subpáginas, desde el principio) y se mueve con el scroll. */
  function waves() {
    if (reduced) return;
    const cv = document.createElement('canvas'); cv.className = 'flow-waves'; cv.setAttribute('aria-hidden', 'true');
    document.body.prepend(cv);
    const c = cv.getContext('2d'); let W, H, d;
    const rs = () => { d = Math.min(1.5, devicePixelRatio || 1); W = cv.width = innerWidth * d; H = cv.height = innerHeight * d; };
    rs(); addEventListener('resize', rs);
    const scene = $('.s-scene');
    const LINES = Array.from({ length: 7 }, (_, i) => ({ y: .18 + i * .11, a: .03 + Math.random() * .035, f: 1.2 + Math.random() * 1.6, s: .00012 + Math.random() * .00014, ph: Math.random() * 6.28, w: i % 3 }));
    const COLS = [[255, 122, 92], [90, 190, 200], [150, 130, 255]];
    let vel = 0, lastY = scrollY, sm = 0;
    (function loop(t) {
      requestAnimationFrame(loop);
      const y = scrollY; vel += (Math.abs(y - lastY) - vel) * .08; lastY = y;
      // Visibilidad: tras la escena de inicio
      let vis = 1;
      if (scene) { const end = scene.offsetTop + scene.offsetHeight - innerHeight * 1.6; vis = Math.min(1, Math.max(0, (y - end) / (innerHeight * .8))); }
      cv.style.opacity = vis.toFixed(3);
      if (vis <= 0) return;
      sm += (y - sm) * .1;
      const amp = 1 + Math.min(2.2, vel / 18);   // al bajar rápido, la «voz» se anima
      c.clearRect(0, 0, W, H);
      // Anillos tipo sónar desde un punto que deriva con el scroll
      const cx = W * (.72 + .18 * Math.sin(sm / 2600)), cy = H * (.35 + .25 * Math.cos(sm / 3100));
      for (let k = 0; k < 9; k++) {
        const ph = ((t / 9000) + k / 9) % 1, R = (60 + ph * Math.max(W, H) * .75);
        c.strokeStyle = `rgba(255,255,255,${(1 - ph) * .07})`; c.lineWidth = 1 * d;
        c.beginPath(); c.arc(cx, cy, R, 0, 6.29); c.stroke();
      }
      // Corrientes / ondas de voz
      LINES.forEach((L, i) => {
        const col = COLS[L.w], base = ((L.y * H - sm * d * (.12 + i * .03)) % (H * 1.2) + H * 1.2) % (H * 1.2) - H * .1;
        const g = c.createLinearGradient(0, 0, W, 0);
        g.addColorStop(0, `rgba(${col},0)`); g.addColorStop(.3, `rgba(${col},.32)`); g.addColorStop(.7, `rgba(${col},.22)`); g.addColorStop(1, `rgba(${col},0)`);
        for (let r = 0; r < 3; r++) {
          c.beginPath();
          for (let x = 0; x <= W; x += 14 * d) {
            const u = x / W;
            const yy = base + Math.sin(u * L.f * 6.28 + t * L.s * 6.28 + L.ph + r * .35) * H * L.a * amp * (1 - r * .22)
              + Math.sin(u * 13 + t * .0009 + i) * H * .006 * amp;
            x ? c.lineTo(x, yy) : c.moveTo(x, yy);
          }
          c.strokeStyle = g; c.globalAlpha = r ? .45 : 1; c.lineWidth = (r ? .8 : 1.4) * d; c.stroke();
        }
        c.globalAlpha = 1;
      });
      // Luces que derivan
      for (let k = 0; k < 5; k++) {
        const lx = W * (.5 + .45 * Math.sin(t / (14000 + k * 3000) + k * 2)), ly = H * (.5 + .42 * Math.cos(t / (17000 + k * 2500) + k));
        const col = COLS[k % 3], R = Math.min(W, H) * (.22 + k * .03);
        const lg = c.createRadialGradient(lx, ly, 0, lx, ly, R); lg.addColorStop(0, `rgba(${col},.07)`); lg.addColorStop(1, `rgba(${col},0)`);
        c.fillStyle = lg; c.fillRect(lx - R, ly - R, R * 2, R * 2);
      }
    })(0);
  }

  // Hora real en la barra de estado de los teléfonos
  function devClock() {
    const set = () => { const d = new Date(); document.querySelectorAll('[data-dv-time]').forEach(e => { e.textContent = d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0'); }); };
    set(); setInterval(set, 20000);
  }

  document.addEventListener('DOMContentLoaded', () => { particles(); scene(); carousel(); subHero(); reveals(); flow(); waves(); devClock(); });
})();
