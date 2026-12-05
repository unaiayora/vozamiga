/* VozAmiga · Capa «Seas» común para las apps
   - Partículas de fondo (las mismas que en la web)
   - Cortinilla entre páginas: continúa la de la web al entrar y la repite al volver
   - Reglas laterales con la hora del día
   - Primera palabra en coral en los títulos marcados con [data-c1] */
(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const LOGO = '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 5C13 5 5 12.4 5 21.6c0 5.3 2.7 10 6.9 13L10 43l9.2-5.2c1.5.3 3.1.5 4.8.5 11 0 19-7.4 19-16.7S35 5 24 5z" fill="#ff7a5c"/><g stroke="#13213f" stroke-width="2.6" stroke-linecap="round"><path d="M16 18.5v6"/><path d="M21 14.5v14"/><path d="M26 17v9"/><path d="M31 15.5v12"/></g></svg>';

  function particles() {
    if (reduced) return;
    const cv = document.createElement('canvas'); cv.className = 'seas-fx'; cv.setAttribute('aria-hidden', 'true');
    document.body.prepend(cv);
    const c = cv.getContext('2d'); let W, H, d, P = [];
    const make = (y) => ({ x: Math.random() * W, y: y ?? Math.random() * H, r: (Math.random() * 1.6 + .4) * d, v: (Math.random() * .18 + .05) * d, a: Math.random() * .5 + .15, w: Math.random() * 6.28, big: Math.random() < .06 });
    const rs = () => { d = Math.min(2, devicePixelRatio || 1); W = cv.width = innerWidth * d; H = cv.height = innerHeight * d; P = Array.from({ length: Math.round(innerWidth / 30) }, () => make()); };
    rs(); addEventListener('resize', rs);
    (function loop(t) {
      c.clearRect(0, 0, W, H);
      for (const p of P) {
        p.y -= p.v; p.x += Math.sin(t / 2400 + p.w) * .15 * d;
        if (p.y < -10) Object.assign(p, make(H + 10));
        const tw = .6 + .4 * Math.sin(t / 900 + p.w * 3);
        if (p.big) { const g = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 6); g.addColorStop(0, `rgba(255,255,255,${.5 * tw})`); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.beginPath(); c.arc(p.x, p.y, p.r * 6, 0, 6.29); c.fill(); }
        c.fillStyle = `rgba(230,240,255,${p.a * tw})`; c.beginPath(); c.arc(p.x, p.y, p.r, 0, 6.29); c.fill();
      }
      requestAnimationFrame(loop);
    })(0);
  }

  function curtain() {
    // Nombre del destino que se muestra en la cortinilla
    const NAMES = { 'index': 'Inicio', 'como-funciona': 'Cómo funciona', 'planes': 'Planes', 'ayuntamientos': 'Ayuntamientos', 'privacidad': 'Privacidad', 'contacto': 'Contacto', 'carmen': 'Hablar con Carmen', 'familia': 'App de la familia', 'direccion': 'Dirección · CMI' };
    const nameOf = href => { const parts = href.split('#')[0].split('/').filter(Boolean); let f = (parts.pop() || 'index.html').replace('.html', ''); if (f === 'index' && parts.length && parts[parts.length - 1] !== '..') f = parts.pop(); return NAMES[f] || 'VozAmiga'; };
    const c = document.createElement('div');
    c.className = 'curtain';
    c.setAttribute('aria-hidden', 'true');
    c.innerHTML = `<div class="c-lead"></div><div class="c-main"><div class="c-in"><span class="c-logo">${LOGO}</span><span class="c-to"></span><span class="c-sub">Siempre al otro lado</span></div></div>`;
    document.body.append(c);
    const to = c.querySelector('.c-to');
    const saved = sessionStorage.getItem('va.curtain');
    if (saved && !reduced) {
      sessionStorage.removeItem('va.curtain');
      const [dir, name] = saved.split('|');
      if (dir === 'back') c.classList.add('back');
      to.textContent = name || nameOf(location.pathname);
      c.classList.add('cover');
      document.documentElement.classList.add('va-arriving');
      let done = false;
      const go = () => {
        if (done) return; done = true;
        c.classList.remove('cover'); c.classList.add('leave');
        document.documentElement.classList.add('va-settle'); document.documentElement.classList.remove('va-arriving');
        setTimeout(() => { c.classList.remove('leave', 'back'); document.documentElement.classList.remove('va-settle'); }, 1400);
      };
      setTimeout(() => requestAnimationFrame(() => requestAnimationFrame(go)), 260);
      setTimeout(go, 420); // por si la pestaña aún no pinta fotogramas
    }
    document.addEventListener('click', e => {
      const a = e.target.closest('a[href]');
      if (!a || a.target === '_blank' || e.metaKey || e.ctrlKey || e.shiftKey || reduced) return;
      const href = a.getAttribute('href') || '';
      if (!/\.html(#.*)?$/.test(href) || /^https?:/.test(href)) return;
      const here = location.pathname.split('/').pop() || 'index.html';
      if (href.split('#')[0] === here && href.includes('#')) return;
      e.preventDefault();
      const back = a.matches('.back, [data-back]');
      const name = nameOf(href);
      sessionStorage.setItem('va.curtain', (back ? 'back' : 'fwd') + '|' + name);
      to.textContent = name;
      c.classList.toggle('back', back);
      document.documentElement.classList.toggle('va-back', back);
      document.documentElement.classList.add('va-leaving');
      c.classList.add('enter');
      setTimeout(() => { location.href = href; }, 900);
    });
    addEventListener('pageshow', ev => { if (ev.persisted) { c.className = 'curtain'; document.documentElement.classList.remove('va-leaving', 'va-back', 'va-arriving'); } });
  }

  function rulers() {
    const wrap = document.createElement('div'); wrap.className = 'sx-rulers'; wrap.setAttribute('aria-hidden', 'true');
    const hours = [7, 9, 11, 13, 15, 17, 19, 21, 23];
    const col = side => `<div class="sx-ruler ${side}">${hours.map(h => `<span data-h="${h}">${String(h).padStart(2, '0')}:00</span>`).join('')}</div>`;
    wrap.innerHTML = col('l') + col('r');
    document.body.append(wrap);
    const mark = () => {
      const h = new Date().getHours();
      let best = hours[0]; hours.forEach(x => { if (h >= x) best = x; });
      wrap.querySelectorAll('span').forEach(s => s.classList.toggle('now', +s.dataset.h === best));
    };
    mark(); setInterval(mark, 60000);
  }

  // Primera palabra en coral, también cuando el texto cambia (p. ej., el saludo de Carmen)
  function firstWord() {
    const paint = el => {
      if (el.querySelector('span.c')) return;
      const t = el.textContent.trim(); if (!t) return;
      const i = t.search(/[\s,]/);
      const a = i < 0 ? t : t.slice(0, i), b = i < 0 ? '' : t.slice(i);
      el.innerHTML = '';
      const s = document.createElement('span'); s.className = 'c'; s.textContent = a;
      el.append(s, document.createTextNode(b));
    };
    document.querySelectorAll('[data-c1]').forEach(el => {
      paint(el);
      new MutationObserver(() => paint(el)).observe(el, { childList: true, characterData: true, subtree: true });
    });
  }


  // Hora real en la barra de estado de los teléfonos
  function devClock() {
    const set = () => { const d = new Date(); document.querySelectorAll('[data-dv-time]').forEach(e => { e.textContent = d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0'); }); };
    set(); setInterval(set, 20000);
  }

  document.addEventListener('DOMContentLoaded', () => {
    document.body.classList.add('sx');
    particles(); curtain(); firstWord(); devClock();
    if (document.body.dataset.rulers !== 'off') rulers();
  });
  window.VA_SX = { LOGO };
})();
