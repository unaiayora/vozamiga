/* VozAmiga · App de Dirección / Control de Gestión
   Acceso restringido (demo) · CMI · mapa estratégico · fichas · simulador · operaciones en vivo */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const { MAP, PROJECT, PERSPECTIVAS, fmt } = VA;
  const CODE = 'VOZ-CG-2026'; // código de equipo de demostración (ver README)
  const ROLE_NAMES = { CEO: 'CEO · Dirección General', CG: 'Control de Gestión', CFO: 'CFO · Finanzas', COO: 'COO · Operaciones y RRHH', CTO: 'CTO · Tecnología', CMO: 'CMO · Marketing', DCOM: 'Dirección Comercial', CSO: 'CSO · Estrategia' };
  const SEECOLOR = { verde: '#3fa66b', ambar: '#f2b33d', rojo: '#e5484d' };
  const LINE_COLOR = { 'Penetración': '#ff7a5c', 'Nuevos mercados': '#6aa9ff', 'Nuevos productos': '#b38cff' };
  let role = sessionStorage.getItem('va.dir.role');
  const charts = {};

  if (window.Chart) {
    Chart.defaults.color = 'rgba(233,228,218,.6)';
    Chart.defaults.font.family = "'DM Sans', sans-serif";
    Chart.defaults.borderColor = 'rgba(251,243,230,.08)';
  }

  /* ============ Acceso ============ */
  $('#gateForm').addEventListener('submit', (e) => {
    e.preventDefault();
    if ($('#code').value.trim().toUpperCase() !== CODE) {
      const err = $('#gateErr'); err.textContent = 'Código incorrecto. Acceso solo para el equipo directivo.';
      err.classList.remove('shake'); void err.offsetWidth; err.classList.add('shake'); $('#code').value = ''; return;
    }
    role = $('#role').value; sessionStorage.setItem('va.dir.role', role); boot();
  });
  $('#logout').addEventListener('click', () => { sessionStorage.removeItem('va.dir.role'); location.reload(); });
  $('#fillCode').addEventListener('click', () => { const c = $('#code'); c.type = 'text'; c.value = ''; let i = 0; const t = setInterval(() => { c.value += CODE[i++]; if (i >= CODE.length) { clearInterval(t); setTimeout(() => { c.type = 'password'; }, 600); } }, 55); });

  /* ============ Estado local (overrides y planes) ============ */
  const LS = {
    get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } },
    set: (k, v) => localStorage.setItem(k, JSON.stringify(v))
  };
  const overrides = () => LS.get('va.kpi.overrides', {});
  const planes = () => LS.get('va.planes', {});
  // Máquina del tiempo: mes que se está viendo (3…mes actual). Los meses pasados salen del histórico simulado.
  let mesView = PROJECT.mesActual;
  const realOf = (o) => { if (mesView === PROJECT.mesActual) return overrides()[o.id] ?? o.real; const v = VA.history(o)[11 - (PROJECT.mesActual - mesView)]; return ['usuarios', 'convenios', 'incid.'].includes(o.unidad) ? Math.round(v) : v; };
  const st = (o) => VA.status(o, realOf(o), mesView);
  const byId = (id) => MAP.find(o => o.id === id);
  function fv(o, v) {
    if (v == null || isNaN(v)) return '—';
    const n = Math.abs(v) >= 1000 ? fmt.n(v) : fmt.n(v, Number.isInteger(+v) ? 0 : (o.unidad === '%' && o.id === 'A4' ? 2 : 1));
    return { '€': n + ' €', '%': n + ' %', 'min': n + ' min', 'h': n + ' h', 'pts': n, 'usuarios': n, 'convenios': n, 'incid.': n }[o.unidad] ?? n;
  }
  const semHTML = (s) => `<i class="sem ${s}" title="${{ verde: 'En meta', ambar: 'Vigilar', rojo: 'Fuera de meta' }[s]}"></i>`;
  function trend(o) {
    const h = VA.history(o); const kk = 11 - (PROJECT.mesActual - mesView); const a = h[Math.max(0, kk - 1)], b = realOf(o);
    const better = o.dir === 'up' ? b > a : b < a;
    return Math.abs(b - a) < 1e-9 ? '→' : `<span class="${better ? 'pos' : 'neg'}">${b > a ? '▲' : '▼'}</span>`;
  }

  /* ============ Navegación ============ */
  const TITLES = { resumen: 'Resumen de dirección', estrategia: 'Estrategia', mapa: 'Mapa estratégico', cmi: 'Cuadro de Mando Integral', fichas: 'Fichas de objetivos', simulador: 'Simulador financiero', ops: 'Operaciones en vivo', presupuestos: 'Presupuestos de ventas y tesorería', clientes: 'Clientes y captación' };
  const RENDER = { resumen: renderResumen, estrategia: renderEstrategia, mapa: renderMapa, cmi: renderCMI, fichas: (arg) => renderFichas(arg), simulador: renderSim, ops: renderOps, clientes: renderClientes };
  // Acceso: las pestañas comunes las ve todo el equipo. Cada puesto suma 2 pestañas propias.
  // Control de Gestión, CFO y CEO tienen plena disposición (ven y editan todas las áreas).
  const FULL = ['CEO', 'CG', 'CFO'];
  const ACCESS = {}, AREA_TABS = [];
  const allowed = (tab) => !ACCESS[tab] || FULL.includes(role) || ACCESS[tab].includes(role);
  document.addEventListener('click', (e) => {
    const b = e.target.closest('.nav button[data-tab], .nav-area button[data-tab]'); if (b) return go(b.dataset.tab);
    const g = e.target.closest('[data-goto]'); if (g) { e.preventDefault(); go(g.dataset.goto); }
  });
  function go(tab, arg) {
    if (!TITLES[tab] || !allowed(tab)) tab = 'resumen';
    const btns = $$('.nav button[data-tab], .nav-area button[data-tab]');
    btns.forEach(x => x.classList.toggle('on', x.dataset.tab === tab));
    const b = btns.find(x => x.dataset.tab === tab);
    if (b) { const d = b.closest('details'); if (d) d.open = true; }
    $('#crumb').textContent = `[ ${b ? b.querySelector('i').textContent : '··'} ] ${TITLES[tab].toUpperCase()}`;
    $$('.tab').forEach(t => t.classList.toggle('on', t.id === 't-' + tab));
    $('#h1').textContent = TITLES[tab];
    location.hash = tab;
    RENDER[tab](arg);
    window.scrollTo(0, 0);
  }
  function buildAreaNav() {
    const box = $('#navArea'); if (!box) return;
    const full = FULL.includes(role);
    const mine = AREA_TABS.filter(t => t.roles.includes(role));
    let n = 10, html = '';
    const btn = (t) => `<button data-tab="${t.tab}"><i>${String(n++).padStart(2, '0')}</i>${t.short || t.title}</button>`;
    if (!full) {
      html = `<div class="na-h"><span>Tu área</span><b>${role}</b></div>` + mine.map(btn).join('');
    } else {
      html = `<div class="na-h"><span>Todas las áreas</span><b class="full">ACCESO TOTAL</b></div>`;
      const roles = [...new Set(AREA_TABS.flatMap(t => t.roles))];
      roles.sort((a, b) => (b === role) - (a === role));
      html += roles.map(r => `<details ${r === role ? 'open' : ''}><summary>${ROLE_NAMES[r] || r}</summary>${AREA_TABS.filter(t => t.roles[0] === r).map(btn).join('')}</details>`).join('');
    }
    box.innerHTML = html;
  }

  /* ============ 01 · RESUMEN ============ */
  function spark(canvas, o) {
    let h = VA.history(o); h[h.length - 1] = mesView === PROJECT.mesActual ? realOf(o) : h[h.length - 1]; h = h.slice(0, 12 - (PROJECT.mesActual - mesView));
    if (h.length < 2) h = [h[0], h[0]];
    const ctx = canvas.getContext('2d'), w = canvas.width = 220, hh = canvas.height = 80;
    const min = Math.min(...h, VA.metaPeriodo(o, mesView)), max = Math.max(...h, VA.metaPeriodo(o, mesView)), r = (max - min) || 1;
    const y = v => hh - 8 - (v - min) / r * (hh - 16);
    ctx.strokeStyle = 'rgba(233,228,218,.25)'; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(0, y(VA.metaPeriodo(o, mesView))); ctx.lineTo(w, y(VA.metaPeriodo(o, mesView))); ctx.stroke(); ctx.setLineDash([]);
    ctx.strokeStyle = SEECOLOR[st(o)]; ctx.lineWidth = 3; ctx.beginPath();
    h.forEach((v, i) => { const x = i / (h.length - 1) * (w - 6) + 3; i ? ctx.lineTo(x, y(v)) : ctx.moveTo(x, y(v)); }); ctx.stroke();
  }
  function kpiCard(o, opts = {}) {
    const s = st(o), meta = VA.metaPeriodo(o, mesView);
    return `<div class="kpi ${s === 'rojo' ? 'bad' : ''} ${opts.static ? 'static' : ''}" data-id="${o.id}">
      <div class="k-h">${semHTML(s)}<span class="id">${o.id}</span>${PERSPECTIVAS[o.p]}</div>
      <div class="k-name">${o.kpi}</div>
      <div class="k-v">${fv(o, realOf(o))}</div>
      <div class="k-m">Meta ${o.progresivo || mesView < PROJECT.mesActual ? 'mes ' + mesView + ': ' + fv(o, meta) + ' · ' : ''}${o.metaTxt}</div>
      <canvas></canvas></div>`;
  }
  function renderResumen() {
    const counts = { verde: 0, ambar: 0, rojo: 0 }; MAP.forEach(o => counts[st(o)]++);
    $('#semRow').innerHTML = `
      <div class="sem-card"><div><div class="big">${MAP.length}</div><small>objetivos en el mapa</small></div><div class="bars">${MAP.map(o => `<i style="background:${SEECOLOR[st(o)]}"></i>`).join('')}</div></div>
      <div class="sem-card">${semHTML('verde')}<div><div class="big">${counts.verde}</div><small>en meta</small></div></div>
      <div class="sem-card">${semHTML('ambar')}<div><div class="big">${counts.ambar}</div><small>a vigilar</small></div></div>
      <div class="sem-card">${semHTML('rojo')}<div><div class="big">${counts.rojo}</div><small>fuera de meta → plan de mejora</small></div></div>`;
    const keys = ['F1', 'F2', 'C1', 'C2', 'P2', 'A1'];
    $('#kpiGrid').innerHTML = keys.map(k => kpiCard(byId(k))).join('');
    $$('#kpiGrid .kpi').forEach(el => { spark($('canvas', el), byId(el.dataset.id)); el.addEventListener('click', () => go('fichas', el.dataset.id)); });

    const devs = MAP.filter(o => st(o) !== 'verde').sort((a, b) => (st(a) === 'rojo' ? 0 : 1) - (st(b) === 'rojo' ? 0 : 1));
    const pl = planes();
    $('#devCount').textContent = `${devs.length} desviaciones`;
    $('#devs').innerHTML = devs.map(o => `<li>${semHTML(st(o))}<div class="t"><b>${o.id} · ${o.kpi}:</b> ${fv(o, realOf(o))} frente a meta ${fv(o, VA.metaPeriodo(o, mesView))}
      <small>Responsable: ${o.resp} · Iniciativa: ${o.iniciativa}</small></div>
      ${pl[o.id] ? `<span class="done">✓ PLAN ${new Date(pl[o.id].fecha).toLocaleDateString('es-ES')}</span>` : st(o) === 'rojo' ? `<button class="btn sm" data-plan="${o.id}">Plan de mejora</button>` : `<button class="btn sm ghost" data-ficha="${o.id}">Ver ficha</button>`}</li>`).join('') || '<li class="empty">Todos los indicadores en meta 🎉</li>';
    $$('#devs [data-plan]').forEach(b => b.addEventListener('click', () => openPlan(b.dataset.plan)));
    $$('#devs [data-ficha]').forEach(b => b.addEventListener('click', () => go('fichas', b.dataset.ficha)));

    // Usuarios vs senda
    const f = VA.finance();
    const months = Array.from({ length: 18 }, (_, i) => i + 1);
    const plan = months.map(m => f.months[m - 1].usuarios);
    const senda = months.map(m => m < 12 ? null : VA.metaPeriodo(byId('F1'), m));
    const real = months.map(m => m > mesView ? null : Math.round(m === mesView ? realOf(byId('F1')) : plan[m - 1] * (0.9 + 0.05 * Math.sin(m))));
    const be = months.map(m => f.puntoMuerto[m <= 12 ? 0 : 1]);
    mkChart('chUsers', 'line', {
      labels: months.map(m => 'M' + m),
      datasets: [
        { label: 'Real', data: real, borderColor: '#ff7a5c', backgroundColor: 'rgba(255,122,92,.15)', fill: true, tension: .3, pointRadius: 2 },
        { label: 'Plan CFO', data: plan, borderColor: 'rgba(233,228,218,.5)', borderDash: [5, 5], pointRadius: 0, tension: .3 },
        { label: 'Meta CMI (senda a 2.600)', data: senda, borderColor: '#3fa66b', pointRadius: 0, borderWidth: 2 },
        { label: 'Usuarios para cubrir costes', data: be, borderColor: '#e5484d', borderDash: [2, 3], pointRadius: 0, stepped: true, borderWidth: 1.5 }
      ]
    }, { plugins: { legend: { position: 'bottom', labels: { boxWidth: 10, font: { size: 11 } } } } });
    $('#usersNote').innerHTML = `⚠ <b>Coherencia de la meta:</b> el punto muerto de 2.600 usuarios se calculó con los costes fijos del año 1 (27.000 €/mes). En el año 2 los fijos suben a ~35.000 €/mes, así que hacen falta <b>${fmt.n(f.puntoMuerto[1])} usuarios</b>. El plan del CFO llega a 3.500 en el mes 18 y por eso cuadra; conviene revisar la meta del CMI.`;
  }

  /* ============ Plan de mejora ============ */
  let planFor = null;
  function openPlan(id) {
    const o = byId(id); planFor = id;
    $('#planLbl').textContent = `[ ${o.id} · ${PERSPECTIVAS[o.p]} ]`;
    $('#planH').textContent = 'Plan de mejora · ' + o.kpi;
    const p = planes()[id] || {};
    $('#planCausa').value = p.causa || ''; $('#planAccion').value = p.accion || o.iniciativa;
    $('#planResp').value = p.resp || o.resp;
    const d = new Date(); d.setDate(d.getDate() + 30); $('#planFecha').value = p.fecha || d.toISOString().slice(0, 10);
    $('#planModal').showModal();
  }
  $('#planModal').addEventListener('close', () => {
    if ($('#planModal').returnValue !== 'ok' || !planFor) return;
    const pl = planes(); pl[planFor] = { causa: $('#planCausa').value, accion: $('#planAccion').value, resp: $('#planResp').value, fecha: $('#planFecha').value, por: role, ts: Date.now() };
    LS.set('va.planes', pl); rerender();
  });
  function rerender() { const t = (location.hash || '#resumen').slice(1); const cur = $('.f-list button.on'); go(t, cur ? cur.dataset.id : undefined); }

  /* ============ 02 · ESTRATEGIA ============ */
  function renderEstrategia() {
    const f = VA.finance();
    const obj = [
      ['10.000', 'usuarios activos en 3 años', `${fmt.n(realOf(byId('F1')))} hoy · ${Math.round(realOf(byId('F1')) / 100)} %`],
      ['5', 'convenios con administraciones en 2 años', `${realOf(byId('C5'))} firmados`],
      ['Mes 18', 'alcanzar el punto muerto', `modelo: mes ${f.mesPuntoMuerto}`],
      ['−30 %', 'soledad percibida (UCLA) a 6 meses', `${realOf(byId('C1'))} % medido`]
    ];
    $('#obj4').innerHTML = obj.map(o => `<div class="kpi static"><div class="k-h"><span class="id">OBJETIVO ESTRATÉGICO</span></div><div class="k-v">${o[0]}</div><div class="k-name">${o[1]}</div><div class="k-m">${o[2]}</div></div>`).join('');
    const box = (cls, t, items) => `<div class="${cls}"><h4>${t}</h4><ul>${items.map(i => `<li>${i}</li>`).join('')}</ul></div>`;
    $('#dafo').innerHTML =
      box('d', 'Debilidades · internas', ['Marca nueva, sin confianza inicial', 'Alta inversión en desarrollo de IA', 'Dependencia de proveedores de nube e IA', 'Manejamos datos muy sensibles']) +
      box('a', 'Amenazas · externas', ['Grandes tecnológicas con asistentes de voz', 'Regulación exigente: RGPD y AI Act', 'Desconfianza social hacia la IA', 'Brecha digital y falta de conexión']) +
      box('f', 'Fortalezas · internas', ['100 % por voz: sin pantallas', 'Detección temprana como diferencial', 'Doble cliente: el mayor y su familia', 'Privacidad como valor de marca']) +
      box('o', 'Oportunidades · externas', ['Envejecimiento rápido de la población', 'Soledad no deseada en la agenda pública', 'Subvenciones al envejecimiento activo', 'Alianzas con teleasistencia y ayuntamientos']);
    $('#came').innerHTML =
      box('d', 'Corregir', ['Pilotos con ayuntamientos y testimonios reales', 'Financiación mixta: ENISA, subvenciones, inversores', 'Contratos con dos proveedores de IA']) +
      box('a', 'Afrontar', ['Especializarnos en mayores', 'Privacidad y legalidad desde el diseño', 'Explicar la IA con cercanía']) +
      box('f', 'Mantener', ['Simplicidad radical: nunca añadir pantallas', 'Validar la detección con expertos clínicos', 'La privacidad, en el centro del mensaje']) +
      box('o', 'Explotar', ['Convenios con servicios sociales', 'Optar a ayudas de envejecimiento activo', 'Expansión a Latinoamérica: mismo idioma']);
    const L = [
      ['Penetración', 'Más familias en España con el plan Familia. Es la vía más rápida al punto muerto: aprovecha la fortaleza del doble cliente y el ingreso medio de 14 €.'],
      ['Nuevos mercados', 'Latinoamérica a partir del año 4. Mismo idioma y misma IA: explota la oportunidad del envejecimiento hispanohablante sin rehacer el producto.'],
      ['Nuevos productos', 'Integración con teleasistencia, centros de salud y plan Institucional. Diversifica ingresos y responde a la amenaza de las grandes tecnológicas con alianzas.']
    ];
    $('#lines').innerHTML = L.map(l => `<div style="border-color:${LINE_COLOR[l[0]]}55"><small style="color:${LINE_COLOR[l[0]]}">LÍNEA ESTRATÉGICA</small><h4>${l[0]}</h4><p>${l[1]}</p><small style="color:var(--mut)">${MAP.filter(o => o.linea === l[0]).map(o => o.id).join(' · ')}</small></div>`).join('');
    const n = (r, a, cls = '') => `<div class="node ${cls}"><b>${r}</b>${a}</div>`;
    $('#org').innerHTML = `<div class="lvl">${n('CEO', 'Dirección General · Adrián', 'top')}</div>
      <div class="lvl">
        <div>${n('CMO', 'Marketing · Alejandro')}<div class="sub">${n('DISEÑO', 'Comunicación y Diseño')}</div></div>
        <div>${n('CSO', 'Estrategia · Hugo')}</div>
        <div>${n('COMERCIAL', 'Dirección Comercial')}</div>
        <div>${n('CTO', 'Tecnología · Unai')}<div class="sub">${n('CONTRATACIÓN', 'Desarrollo IA · 2 personas', 'hire')}</div></div>
        <div>${n('COO', 'Operaciones y RRHH')}<div class="sub">${n('CONTRATACIÓN', 'Bienestar 24/7 · 2 personas', 'hire')}${n('CONTRATACIÓN', 'Instalación · 1 persona', 'hire')}</div></div>
        <div>${n('CFO', 'Finanzas')}<div class="sub">${n('CONTROL', 'Control de Gestión')}</div></div>
      </div>`;
  }

  /* ============ 03 · MAPA ESTRATÉGICO (SVG) ============ */
  function wrap(text, max) { const w = text.split(' '); const out = []; let l = ''; w.forEach(x => { if ((l + ' ' + x).trim().length > max) { out.push(l.trim()); l = x; } else l += ' ' + x; }); out.push(l.trim()); return out; }
  function renderMapa() {
    const svg = $('#map'), W = 1240, LEFT = 150, BAND = 200, TOP = 50;
    const order = ['F', 'C', 'P', 'A'];
    const pos = {};
    let html = `<defs><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="rgba(233,228,218,.55)"/></marker></defs>`;
    html += `<text x="${LEFT}" y="26" fill="#ff7a5c" font-family="Outfit" font-size="11" letter-spacing="1.5">VISIÓN 2030 · REFERENCIA EN ESPAÑA EN COMPAÑÍA Y CUIDADO PREVENTIVO POR VOZ</text>`;
    order.forEach((p, bi) => {
      const y0 = TOP + bi * BAND;
      html += `<rect x="0" y="${y0}" width="${W}" height="${BAND - 10}" rx="16" fill="${bi % 2 ? 'rgba(251,243,230,.025)' : 'rgba(251,243,230,.045)'}"/>`;
      html += `<text x="22" y="${y0 + BAND / 2 - 2}" fill="#e9e4da" font-family="Outfit" font-size="19">${PERSPECTIVAS[p].split(' ')[0]}</text>`;
      const q = [['¿CÓMO NOS VEN', 'LOS SOCIOS?'], ['¿CÓMO NOS VEN', 'LOS CLIENTES?'], ['¿EN QUÉ DEBEMOS', 'SER EXCELENTES?'], ['¿CÓMO SEGUIMOS', 'MEJORANDO?']][bi];
      html += `<text x="22" y="${y0 + BAND / 2 + 18}" fill="rgba(233,228,218,.45)" font-family="Outfit" font-size="9" letter-spacing="1"><tspan x="22">${q[0]}</tspan><tspan x="22" dy="13">${q[1]}</tspan></text>`;
      const objs = MAP.filter(o => o.p === p);
      const gap = 16, nodeW = Math.min(200, (W - LEFT - 20 - gap * (objs.length - 1)) / objs.length);
      const total = objs.length * nodeW + (objs.length - 1) * gap;
      const x0 = LEFT + (W - LEFT - 20 - total) / 2;
      const yN = y0 + (p === 'C' ? 62 : 48);
      if (p === 'C') html += `<g><rect x="${LEFT}" y="${y0 + 14}" width="${W - LEFT - 20}" height="30" rx="15" fill="rgba(255,122,92,.12)" stroke="#ff7a5c" stroke-opacity=".5"/><text x="${LEFT + (W - LEFT - 20) / 2}" y="${y0 + 34}" text-anchor="middle" fill="#ff9a7f" font-family="Outfit" font-size="11" letter-spacing="1.5">PROPUESTA DE VALOR · INTIMIDAD CON EL CLIENTE · compañía cercana + tranquilidad familiar + privacidad</text></g>`;
      objs.forEach((o, i) => { pos[o.id] = { x: x0 + i * (nodeW + gap), y: yN, w: nodeW, h: p === 'C' ? 112 : 120 }; });
    });
    // flechas
    let arrows = '';
    MAP.forEach(o => (o.causa || []).forEach(t => {
      const a = pos[o.id], b = pos[t]; if (!a || !b) return;
      let d;
      if (Math.abs(a.y - b.y) < 5) { // misma perspectiva
        const left = a.x < b.x; const x1 = left ? a.x + a.w : a.x, x2 = left ? b.x : b.x + b.w, y = a.y + a.h / 2;
        d = `M${x1},${y} L${x2 - (left ? 4 : -4)},${y}`;
      } else {
        const x1 = a.x + a.w / 2, y1 = a.y, x2 = b.x + b.w / 2, y2 = b.y + b.h + 4, my = (y1 + y2) / 2;
        d = `M${x1},${y1} C${x1},${my} ${x2},${my} ${x2},${y2}`;
      }
      arrows += `<path class="arrow" data-from="${o.id}" data-to="${t}" d="${d}" fill="none" stroke="rgba(233,228,218,.3)" stroke-width="1.4" marker-end="url(#ah)"/>`;
    }));
    html += arrows;
    // nodos
    MAP.forEach(o => {
      const p = pos[o.id], s = st(o), lines = wrap(o.nombre, Math.floor(p.w / 8.6));
      html += `<g class="node" data-id="${o.id}" tabindex="0" role="button" aria-label="${o.id} ${o.nombre}">
        <rect class="box" x="${p.x}" y="${p.y}" width="${p.w}" height="${p.h}" rx="14" fill="#0c1530" stroke="${SEECOLOR[s]}" stroke-width="1.4" ${o.orig ? '' : 'stroke-dasharray="5 4"'}/>
        <rect x="${p.x + 12}" y="${p.y + p.h - 10}" width="${p.w - 24}" height="3" rx="1.5" fill="${LINE_COLOR[o.linea]}" opacity=".85"/>
        <text x="${p.x + 12}" y="${p.y + 20}" fill="#ff7a5c" font-family="Outfit" font-size="10" letter-spacing="1">${o.id}${o.orig ? '' : ' · PROPUESTA'}</text>
        <circle cx="${p.x + p.w - 16}" cy="${p.y + 16}" r="6" fill="${SEECOLOR[s]}"/>
        ${lines.map((l, i) => `<text x="${p.x + 12}" y="${p.y + 42 + i * 17}" fill="#e9e4da" font-family="DM Sans" font-weight="700" font-size="13.5">${l}</text>`).join('')}
        <text x="${p.x + 12}" y="${p.y + p.h - 18}" fill="rgba(233,228,218,.5)" font-family="Outfit" font-size="9.5">${fv(o, realOf(o))} / ${o.metaTxt.length > 16 ? fv(o, VA.metaPeriodo(o, mesView)) : o.metaTxt}</text>
      </g>`;
    });
    svg.innerHTML = html;
    $('#mapCount').textContent = `${MAP.length} objetivos (${MAP.filter(o => o.orig).length} de la presentación + ${MAP.filter(o => !o.orig).length} propuestos) · requisito del trabajo: entre 16 y 22.`;
    // cadena causa-efecto
    const down = (id, acc = new Set()) => { (byId(id).causa || []).forEach(t => { if (!acc.has(t)) { acc.add(t); down(t, acc); } }); return acc; };
    const up = (id, acc = new Set()) => { MAP.filter(o => (o.causa || []).includes(id)).forEach(o => { if (!acc.has(o.id)) { acc.add(o.id); up(o.id, acc); } }); return acc; };
    $$('#map .node').forEach(g => {
      const id = g.dataset.id;
      const on = () => {
        const chain = new Set([id, ...down(id), ...up(id)]);
        $$('#map .node').forEach(n => n.classList.toggle('dim', !chain.has(n.dataset.id)));
        $$('#map path.arrow').forEach(a => { const hl = chain.has(a.dataset.from) && chain.has(a.dataset.to); a.classList.toggle('hl', hl); a.classList.toggle('dim', !hl); });
      };
      const off = () => { $$('#map .dim').forEach(n => n.classList.remove('dim')); $$('#map .hl').forEach(n => n.classList.remove('hl')); };
      g.addEventListener('mouseenter', on); g.addEventListener('focus', on);
      g.addEventListener('mouseleave', off); g.addEventListener('blur', off);
      g.addEventListener('click', () => go('fichas', id));
      g.addEventListener('keydown', e => { if (e.key === 'Enter') go('fichas', id); });
    });
  }

  /* ============ 04 · CMI ============ */
  let cmiP = '';
  $$('#perspSeg button').forEach(b => b.addEventListener('click', () => { cmiP = b.dataset.p; $$('#perspSeg button').forEach(x => x.classList.toggle('on', x === b)); renderCMI(); }));
  $('#mine').addEventListener('change', renderCMI);
  function cmiRows() {
    const mine = $('#mine').checked && !['CEO', 'CG'].includes(role);
    return MAP.filter(o => (!cmiP || o.p === cmiP) && (!mine || o.roles.includes(role) || (role === 'CSO')));
  }
  function renderCMI() {
    $('#mineRole').textContent = role;
    const rows = cmiRows();
    let html = `<thead><tr><th>Objetivo</th><th>Indicador (KPI)</th><th>Meta</th><th>Real</th><th>Estado</th><th>Tend.</th><th>Iniciativa</th><th>Responsable</th><th>Frec.</th></tr></thead><tbody>`;
    ['F', 'C', 'P', 'A'].forEach(p => {
      const g = rows.filter(o => o.p === p); if (!g.length) return;
      html += `<tr class="grp"><td colspan="9">Perspectiva ${PERSPECTIVAS[p]}</td></tr>`;
      g.forEach(o => {
        html += `<tr class="row" data-id="${o.id}"><td><b>${o.id}</b> · ${o.nombre}${o.orig ? '' : '<span class="pr">PROPUESTA</span>'}</td>
          <td>${o.kpi}<span class="f">${o.formula}</span></td>
          <td class="num">${o.metaTxt}${o.progresivo ? `<span class="f">senda: ${fv(o, VA.metaPeriodo(o, mesView))}</span>` : ''}</td>
          <td class="num"><b>${fv(o, realOf(o))}</b>${overrides()[o.id] != null ? '<span class="f">simulado</span>' : ''}</td>
          <td>${semHTML(st(o))}</td><td class="num">${trend(o)}</td>
          <td>${o.iniciativa}</td><td>${o.resp}</td><td class="num">${o.freq}</td></tr>`;
      });
    });
    $('#cmiTable').innerHTML = html + '</tbody>';
    $$('#cmiTable tr.row').forEach(r => r.addEventListener('click', () => go('fichas', r.dataset.id)));
  }
  $('#csv').addEventListener('click', () => {
    const head = ['Perspectiva', 'ID', 'Objetivo', 'Propuesta', 'KPI', 'Fórmula', 'Fuente', 'Frecuencia', 'Meta', 'Meta periodo', 'Real', 'Estado', 'Iniciativa', 'Responsable'];
    const esc = v => `"${String(v).replace(/"/g, '""')}"`;
    const lines = [head.join(';')].concat(MAP.map(o => [PERSPECTIVAS[o.p], o.id, o.nombre, o.orig ? 'No' : 'Sí', o.kpi, o.formula, o.fuente, o.freq, o.metaTxt, VA.metaPeriodo(o, mesView), realOf(o), st(o), o.iniciativa, o.resp].map(esc).join(';')));
    const blob = new Blob(['﻿' + lines.join('\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'VozAmiga_CMI.csv'; a.click(); URL.revokeObjectURL(a.href);
  });

  /* ============ 05 · FICHAS ============ */
  let fichaId = 'F1';
  function renderFichas(id) {
    if (id) fichaId = id;
    $('#fList').innerHTML = ['F', 'C', 'P', 'A'].map(p => `<div class="g">${PERSPECTIVAS[p]}</div>` + MAP.filter(o => o.p === p).map(o => `<button data-id="${o.id}" class="${o.id === fichaId ? 'on' : ''}">${semHTML(st(o))}<i>${o.id}</i>${o.nombre}</button>`).join('')).join('');
    $$('#fList button').forEach(b => b.addEventListener('click', () => renderFichas(b.dataset.id)));
    const o = byId(fichaId), s = st(o), plan = planes()[o.id], meta = VA.metaPeriodo(o, mesView);
    const thrTxt = o.dir === 'up'
      ? [`≥ ${fv(o, meta)}`, `${fv(o, meta - o.amber)} – ${fv(o, meta)}`, `< ${fv(o, meta - o.amber)}`]
      : [`≤ ${fv(o, meta)}`, `${fv(o, meta)} – ${fv(o, meta + o.amber)}`, `> ${fv(o, meta + o.amber)}`];
    $('#fDetail').innerHTML = `
      <span class="lbl">[ FICHA ${o.id} · ${PERSPECTIVAS[o.p].toUpperCase()} · LÍNEA ${o.linea.toUpperCase()} ]${o.orig ? '' : ' · <span class="pr" style="font-size:.6rem">PROPUESTA</span>'}</span>
      <h2>${o.nombre}</h2>
      <div class="f-grid">
        <div class="span2"><small>Indicador (KPI)</small><b>${o.kpi}</b></div>
        <div><small>Valor real</small><div class="f-big">${fv(o, realOf(o))}</div></div>
        <div><small>Estado</small><div class="f-big" style="display:flex;align-items:center;gap:10px">${semHTML(s)}${{ verde: 'En meta', ambar: 'Vigilar', rojo: 'Fuera' }[s]}</div></div>
        <div class="span4"><small>Fórmula</small>${o.formula}</div>
        <div><small>Meta</small><b>${o.metaTxt}</b>${o.progresivo ? `<br><small style="margin-top:4px">senda mes ${mesView}: ${fv(o, meta)}</small>` : ''}</div>
        <div><small>Fuente de datos</small>${o.fuente}</div>
        <div><small>Frecuencia</small>${o.freq}</div>
        <div><small>Responsable</small><b>${o.resp}</b></div>
        <div class="span2"><small>Iniciativa estratégica</small><b>${o.iniciativa}</b></div>
        <div class="span2"><small>Umbrales del semáforo</small><div class="thr"><span>${semHTML('verde')}${thrTxt[0]}</span><span>${semHTML('ambar')}${thrTxt[1]}</span><span>${semHTML('rojo')}${thrTxt[2]}</span></div></div>
        <div class="span4"><small>Relación causa-efecto</small>${(o.causa || []).length ? 'Impulsa a → ' + o.causa.map(c => `<b>${c}</b> ${byId(c).nombre}`).join(' · ') : 'Resultado final (perspectiva financiera)'}${MAP.filter(x => (x.causa || []).includes(o.id)).length ? '<br>Impulsado por ← ' + MAP.filter(x => (x.causa || []).includes(o.id)).map(x => `<b>${x.id}</b> ${x.nombre}`).join(' · ') : ''}</div>
      </div>
      <div class="p-h"><b>Evolución últimos 12 meses</b><span>real vs. meta</span></div>
      <canvas id="chFicha" height="110"></canvas>
      <div class="whatif">🧪 <b>¿Y si…?</b> Cambiar el valor real: <input type="number" step="any" id="wiVal" value="${realOf(o)}"> ${o.unidad}
        <button class="btn sm" id="wiApply">Aplicar</button><button class="btn sm ghost" id="wiReset">Restablecer</button>
        <span style="color:var(--mut);font-size:.8rem">El semáforo, el mapa y las alertas se recalculan.</span></div>
      ${plan ? `<div class="plan-saved"><b>✓ Plan de mejora registrado</b> por ${plan.por} · revisión ${new Date(plan.fecha).toLocaleDateString('es-ES')}<br><b>Causa:</b> ${plan.causa}<br><b>Acción:</b> ${plan.accion} · <b>Responsable:</b> ${plan.resp}</div>` : ''}
      <div style="margin-top:12px"><button class="btn ${s === 'rojo' ? '' : 'ghost'}" id="fPlan">${plan ? 'Editar plan de mejora' : 'Registrar plan de mejora'}</button></div>`;
    const h = VA.history(o); h[h.length - 1] = realOf(o);
    const labels = h.map((_, i) => 'M' + (PROJECT.mesActual - h.length + 1 + i));
    mkChart('chFicha', 'line', {
      labels, datasets: [
        { label: 'Real', data: h, borderColor: SEECOLOR[s], backgroundColor: SEECOLOR[s] + '22', fill: true, tension: .35, pointRadius: 3 },
        { label: 'Meta', data: labels.map((_, i) => VA.metaPeriodo(o, PROJECT.mesActual - h.length + 1 + i)), borderColor: 'rgba(233,228,218,.5)', borderDash: [5, 5], pointRadius: 0 }
      ]
    }, { plugins: { legend: { display: true, position: 'bottom', labels: { boxWidth: 10 } } } });
    $('#wiApply').addEventListener('click', () => { const v = parseFloat($('#wiVal').value); if (isNaN(v)) return; const ov = overrides(); ov[o.id] = v; LS.set('va.kpi.overrides', ov); renderFichas(); });
    $('#wiReset').addEventListener('click', () => { const ov = overrides(); delete ov[o.id]; LS.set('va.kpi.overrides', ov); renderFichas(); });
    $('#fPlan').addEventListener('click', () => openPlan(o.id));
  }

  /* ============ 06 · SIMULADOR ============ */
  const DEF = () => ({ usuarios: PROJECT.escenarios.esperado.usuarios.slice(), ingresoMedio: 14, costeVariable: 3.5, fijos: PROJECT.costesFijosAnio.slice(), retrasoCobro: 0, financiacion: 450000, inversion: 250000 });
  let sim = DEF();
  const SL = [
    ['g', 'Usuarios a fin de año'],
    ['usuarios.0', 'Año 1', 200, 6000, 100, v => fmt.n(v)], ['usuarios.1', 'Año 2', 500, 15000, 100, v => fmt.n(v)], ['usuarios.2', 'Año 3', 1000, 25000, 250, v => fmt.n(v)],
    ['g', 'Unitario (€/usuario/mes)'],
    ['ingresoMedio', 'Ingreso medio (sin IVA)', 6, 20, 0.5, v => fmt.eur(v, 1), 'Mezcla de planes: Básico 8,26 € · Familia 16,52 € · Institucional 6 €'], ['costeVariable', 'Coste variable (IA + atención)', 1, 8, 0.25, v => fmt.eur(v, 2)],
    ['g', 'Costes fijos (€/mes)'],
    ['fijos.0', 'Año 1', 15000, 60000, 500, v => fmt.eur(v)], ['fijos.1', 'Año 2', 15000, 80000, 500, v => fmt.eur(v)], ['fijos.2', 'Año 3', 15000, 100000, 500, v => fmt.eur(v)],
    ['g', 'Tesorería'],
    ['retrasoCobro', 'Retraso en cobros (meses)', 0, 3, 1, v => v + (v === 1 ? ' mes' : ' meses'), 'Simula impagos o cobros institucionales a 60–90 días'], ['financiacion', 'Financiación inicial', 200000, 800000, 10000, v => fmt.eur(v)], ['inversion', 'Inversión inicial', 100000, 400000, 10000, v => fmt.eur(v)]
  ];
  const getP = (k) => k.includes('.') ? sim[k.split('.')[0]][+k.split('.')[1]] : sim[k];
  const setP = (k, v) => { if (k.includes('.')) sim[k.split('.')[0]][+k.split('.')[1]] = v; else sim[k] = v; };
  function buildSliders() {
    $('#sliders').innerHTML = SL.map(s => s[0] === 'g' ? `<div class="sl-g">${s[1]}</div>` :
      `<div class="sl"><label for="sl-${s[0]}">${s[1]}<output id="o-${s[0]}"></output></label><input type="range" id="sl-${s[0]}" data-k="${s[0]}" min="${s[2]}" max="${s[3]}" step="${s[4]}">${s[6] ? `<div class="hint">${s[6]}</div>` : ''}</div>`).join('');
    $$('#sliders input').forEach(inp => inp.addEventListener('input', () => { setP(inp.dataset.k, parseFloat(inp.value)); $$('#scSeg button').forEach(b => b.classList.remove('on')); calcSim(); }));
  }
  function syncSliders() { SL.forEach(s => { if (s[0] === 'g') return; const el = $('#sl-' + CSS.escape(s[0])); if (el) el.value = getP(s[0]); }); }
  $$('#scSeg button').forEach(b => b.addEventListener('click', () => { sim.usuarios = PROJECT.escenarios[b.dataset.sc].usuarios.slice(); $$('#scSeg button').forEach(x => x.classList.toggle('on', x === b)); syncSliders(); calcSim(); }));
  $('#simReset').addEventListener('click', () => { sim = DEF(); $$('#scSeg button').forEach(x => x.classList.toggle('on', x.dataset.sc === 'esperado')); syncSliders(); calcSim(); });
  function renderSim() { if (!$('#sliders').children.length) buildSliders(); syncSliders(); calcSim(); }
  function calcSim() {
    SL.forEach(s => { if (s[0] !== 'g') { const o = $('#o-' + CSS.escape(s[0])); if (o) o.textContent = s[5](getP(s[0])); } });
    const f = VA.finance(JSON.parse(JSON.stringify(sim)));
    const acum = f.years.reduce((a, y) => a + y.resultado, 0);
    const k = (lbl, v, sub, bad) => `<div class="kpi static ${bad ? 'bad' : ''}"><div class="k-h">${lbl}</div><div class="k-v">${v}</div><div class="k-m">${sub}</div></div>`;
    $('#simKpis').innerHTML =
      k('Punto muerto · año 1', f.margen > 0 ? fmt.n(f.puntoMuerto[0]) : '∞', `usuarios · margen ${fmt.eur(f.margen, 2)}/usuario`) +
      k('Mes del punto muerto', f.mesPuntoMuerto ? 'Mes ' + f.mesPuntoMuerto : 'No llega', 'objetivo: mes 18', !f.mesPuntoMuerto || f.mesPuntoMuerto > 18) +
      k('Resultado 3 años', fmt.k(acum), `año 3: ${fmt.k(f.years[2].resultado)}`, acum < 0) +
      k('Caja mínima', fmt.k(f.cajaMinima.v), `en el mes ${f.cajaMinima.m}`, f.cajaMinima.v < 0);
    // Aviso de tesorería
    const w = $('#simWarn');
    if (f.cajaMinima.v < 0) {
      const negs = f.months.filter(m => m.caja < 0);
      w.hidden = false; w.className = 'panel warn-box bad';
      w.innerHTML = `<b>⚠ Tesorería negativa entre el mes ${negs[0].m} y el mes ${negs[negs.length - 1].m}.</b> El mínimo es ${fmt.eur(f.cajaMinima.v)} en el mes ${f.cajaMinima.m}. Con ${fmt.eur(sim.financiacion)} de financiación no basta: hace falta una póliza de crédito de al menos <b>${fmt.eur(Math.ceil(-f.cajaMinima.v / 10000) * 10000)}</b>, ampliar el colchón o escalonar las contrataciones del año 2.`;
    } else if (f.cajaMinima.v < 50000) {
      w.hidden = false; w.className = 'panel warn-box';
      w.innerHTML = `<b>Atención:</b> la caja mínima es de solo ${fmt.eur(f.cajaMinima.v)} (mes ${f.cajaMinima.m}). Cualquier retraso en los cobros la pondría en negativo.`;
    } else w.hidden = true;
    // Gráficas
    const cfo = PROJECT.previsionCFO;
    mkChart('chPL', 'bar', {
      labels: ['Año 1', 'Año 2', 'Año 3'],
      datasets: [
        { label: 'Ingresos', data: f.years.map(y => Math.round(y.ingresos / 1000)), backgroundColor: '#8fb39a', borderRadius: 6 },
        { label: 'Costes', data: f.years.map(y => Math.round(y.costes / 1000)), backgroundColor: '#ff7a5c', borderRadius: 6 },
        { type: 'line', label: 'Plan CFO ingresos', data: cfo.map(c => c.ingresos), borderColor: '#d6ecda', pointStyle: 'rectRot', pointRadius: 7, showLine: false },
        { type: 'line', label: 'Plan CFO costes', data: cfo.map(c => c.costes), borderColor: '#ffd0c4', pointStyle: 'rectRot', pointRadius: 7, showLine: false }
      ]
    }, { plugins: { legend: { position: 'bottom', labels: { boxWidth: 10, font: { size: 11 } } } } });
    mkChart('chCash', 'line', {
      labels: f.months.map(m => 'M' + m.m),
      datasets: [{ label: 'Caja', data: f.months.map(m => Math.round(m.caja)), borderColor: '#6aa9ff', backgroundColor: 'rgba(106,169,255,.12)', fill: { target: { value: 0 }, above: 'rgba(106,169,255,.12)', below: 'rgba(229,72,77,.35)' }, pointRadius: 0, tension: .25,
        segment: { borderColor: c => c.p1.parsed.y < 0 ? '#e5484d' : '#6aa9ff' } }]
    }, { plugins: { legend: { display: false } }, scales: { y: { ticks: { callback: v => (v / 1000) + 'k' } }, x: { ticks: { maxTicksLimit: 12 } } } });
    mkChart('chBE', 'line', {
      labels: f.months.map(m => 'M' + m.m),
      datasets: [
        { label: 'Usuarios', data: f.months.map(m => m.usuarios), borderColor: '#ff7a5c', pointRadius: 0, tension: .2 },
        { label: 'Necesarios para cubrir costes', data: f.months.map(m => f.margen > 0 ? Math.ceil(sim.fijos[Math.floor((m.m - 1) / 12)] / f.margen) : null), borderColor: '#e5484d', borderDash: [4, 4], stepped: true, pointRadius: 0 }
      ]
    }, { plugins: { legend: { position: 'bottom', labels: { boxWidth: 10 } } }, scales: { x: { ticks: { maxTicksLimit: 12 } } } });
    $('#simTable').innerHTML = `<thead><tr><th>Año</th><th>Usuarios fin</th><th>Ingresos</th><th>Costes</th><th>Resultado</th><th>Plan CFO</th><th>Desviación</th><th>Caja fin de año</th></tr></thead><tbody>` +
      f.years.map((y, i) => { const dv = y.resultado / 1000 - cfo[i].resultado; return `<tr><td>Año ${y.anio}</td><td>${fmt.n(y.usuarios)}</td><td>${fmt.k(y.ingresos)}</td><td>${fmt.k(y.costes)}</td><td class="${y.resultado >= 0 ? 'pos' : 'neg'}">${fmt.k(y.resultado)}</td><td>${cfo[i].resultado} k€</td><td class="${dv >= 0 ? 'pos' : 'neg'}">${dv >= 0 ? '+' : '−'}${fmt.n(Math.abs(Math.round(dv)))} k€</td><td class="${y.caja >= 0 ? '' : 'neg'}">${fmt.k(y.caja)}</td></tr>`; }).join('') + '</tbody>';
  }

  /* ============ 07 · OPERACIONES EN VIVO ============ */
  const alerts = () => VA.store.get().eventos.filter(e => e.tipo === 'alerta').sort((a, b) => b.ts - a.ts);
  const mins = (ms) => { const s = Math.floor(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  function renderOps() {
    const al = alerts(), open = al.filter(a => !['revisada', 'resuelta'].includes(a.estado));
    const at = (a) => a.atendidaTs || a.resueltaTs;
    const att = al.filter(at);
    const avg = att.length ? att.reduce((s, a) => s + (at(a) - a.ts), 0) / att.length / 60000 : null;
    const inTime = att.length ? Math.round(att.filter(a => at(a) - a.ts <= 15 * 60000).length / att.length * 100) : null;
    const d0 = new Date(); d0.setHours(0, 0, 0, 0);
    const today = VA.store.get().eventos.filter(e => e.ts >= d0.getTime());
    const k = (lbl, v, sub, bad) => `<div class="kpi static ${bad ? 'bad' : ''}"><div class="k-h">${lbl}</div><div class="k-v">${v}</div><div class="k-m">${sub}</div></div>`;
    $('#opsKpis').innerHTML =
      k('Alertas abiertas', open.length, open.length ? 'pendientes de revisión' : 'cola vacía', open.length > 0) +
      k('Tiempo medio de atención', avg == null ? '—' : fmt.n(avg, 1) + ' min', 'meta < 15 min (P2)', avg != null && avg > 15) +
      k('Atendidas en plazo', inTime == null ? '—' : inTime + ' %', 'alertas de la demo') +
      k('Indicadores hoy', today.length, 'usuaria demo: Carmen');
    $('#queue').innerHTML = al.map(a => {
      const done = ['revisada', 'resuelta'].includes(a.estado);
      const el = (at(a) || Date.now()) - a.ts;
      return `<li class="${a.nivel} ${done ? 'ok' : ''}" data-id="${a.id}">
        <div class="q-h"><span>${a.nivel === 'urgente' ? '🆘 URGENTE' : '⚠️ Detección IA'} · Usuario #0001</span><span class="timer ${!done && el > 15 * 60000 ? 'late' : ''}" data-ts="${a.ts}" data-done="${done ? 1 : 0}">${mins(el)}</span></div>
        <small>${a.motivo} · ${fmt.hora(a.ts)} · estado: <b>${a.estado}</b>${a.resueltaPor ? ' por ' + a.resueltaPor : ''}</small>
        ${a.estado === 'resuelta' ? '' : `<div class="q-a">${!done ? `<button class="btn sm" data-act="revisada">Revisar y avisar a familia</button>` : ''}<button class="btn sm ghost" data-act="resuelta">Cerrar como resuelta</button></div>`}
      </li>`;
    }).join('') || '<li class="empty">Sin alertas. Pulsa «¡Ayuda!» en la app de Carmen o <button class="btn sm" id="simAlert">simula una detección</button></li>';
    $$('#queue [data-act]').forEach(b => b.addEventListener('click', () => {
      const id = b.closest('li').dataset.id, a = alerts().find(x => x.id === id);
      const patch = { estado: b.dataset.act };
      if (!a.atendidaTs) patch.atendidaTs = Date.now();
      if (b.dataset.act === 'resuelta') { patch.resueltaPor = 'Equipo de bienestar'; }
      VA.updateEvent(id, patch); renderOps();
    }));
    const sa = $('#simAlert'); if (sa) sa.addEventListener('click', () => { VA.emit('alerta', { nivel: 'deteccion', motivo: 'Ánimo bajo sostenido 3 días', origen: 'ia', estado: 'pendiente de revisión' }); });
    const label = { animo: e => `ánimo ${e.valor}/5`, charla: e => `charla +${e.segundos}s`, medicacion: () => 'medicación confirmada', juego: e => `juego ${e.aciertos}/3`, alerta: e => `ALERTA ${e.nivel}`, nota: () => 'usuaria indica que está bien', config: e => `familia: ${e.cambio}` };
    $('#stream').innerHTML = today.slice(-40).reverse().map(e => `<li data-id="${e.id}"><span>#0001</span><span>${(label[e.tipo] || (() => e.tipo))(e)}</span><time>${fmt.hora(e.ts)}</time></li>`).join('') || '<li class="empty">Sin actividad hoy todavía.</li>';
    $('#opsDot').hidden = !open.length;
  }
  setInterval(() => {
    $$('.timer').forEach(t => { if (t.dataset.done === '1') return; const ms = Date.now() - +t.dataset.ts; t.textContent = mins(ms); t.classList.toggle('late', ms > 15 * 60000); });
    $('#clock').textContent = new Date().toLocaleTimeString('es-ES');
  }, 1000);
  VA.on(ev => {
    if ($('#shell').hidden) return;
    const open = alerts().filter(a => !['revisada', 'resuelta'].includes(a.estado)).length;
    $('#opsDot').hidden = !open;
    if ($('#t-ops').classList.contains('on')) { renderOps(); const li = $(`#stream li[data-id="${ev.id}"]`); if (li) li.classList.add('new'); }
  });


  /* ============ 09 · CLIENTES Y CAPTACIÓN ============ */
  const ue = { arpu: 14, cv: 3.5, churn: 3.4, cac: 64 };
  const UESL = [['arpu', 'Ingreso medio (ARPU)', 8, 20, .5, v => fmt.eur(v, 1)], ['cv', 'Coste variable', 1, 8, .25, v => fmt.eur(v, 2)], ['churn', 'Bajas mensuales (churn)', 1, 10, .1, v => fmt.n(v, 1) + ' %'], ['cac', 'Coste de captación (CAC)', 10, 200, 1, v => fmt.eur(v)]];
  function renderClientes() {
    if (!$('#ueSliders').children.length) {
      $('#ueSliders').innerHTML = UESL.map(s => `<div class="sl"><label>${s[1]}<output id="ueo-${s[0]}"></output></label><input type="range" data-ue="${s[0]}" min="${s[2]}" max="${s[3]}" step="${s[4]}" value="${ue[s[0]]}"></div>`).join('');
      $$('#ueSliders input').forEach(i => i.addEventListener('input', () => { ue[i.dataset.ue] = +i.value; calcUE(); }));
    }
    calcUE();
    // Embudo (mes actual, simulado)
    const F = [['Visitas a la web', 42000], ['Contactos (leads)', 3150], ['Prueba gratis de 1 mes', 1260], ['Clientes de pago', 820]];
    $('#funnel').innerHTML = F.map(([l, v], i) => `<div class="f-step" style="--w:${(42 + 58 * Math.sqrt(v / F[0][1])).toFixed(1)}%"><div class="f-bar"><b>${fmt.n(v)}</b><span>${l}</span></div>${i ? `<em>${fmt.n(v / F[i - 1][1] * 100, 1)} %</em>` : ''}</div>`).join('') + `<p class="note">Conversión total ${fmt.n(820 / 42000 * 100, 2)} %. De prueba gratis a pago: ${fmt.n(820 / 1260 * 100, 0)} % (meta ≥ 60 %).</p>`;
    // Canales
    const CH = [['Buscadores y web', 1250, 310, 9800], ['Redes sociales', 900, 190, 8200], ['Farmacias y centros de salud', 420, 140, 4100], ['Ayuntamientos (B2B)', 260, 120, 6900], ['Recomendación', 320, 60, 600]];
    $('#chanTable').innerHTML = '<thead><tr><th>Canal</th><th>Leads</th><th>Clientes</th><th>Conv.</th><th>Gasto</th><th>CAC</th></tr></thead><tbody>' + CH.map(([c, l, cl, g]) => { const cac = g / cl; return `<tr><td>${c}</td><td>${fmt.n(l)}</td><td>${fmt.n(cl)}</td><td>${fmt.n(cl / l * 100, 1)} %</td><td>${fmt.eur(g)}</td><td class="${cac > ue.cac ? 'neg' : 'pos'}">${fmt.eur(cac)}</td></tr>`; }).join('') + `</tbody>`;
    // Radar del CMI por perspectiva
    const sc = { verde: 100, ambar: 60, rojo: 20 };
    const per = ['F', 'C', 'P', 'A'].map(p => { const os = MAP.filter(o => o.p === p); return Math.round(os.reduce((a, o) => a + sc[st(o)], 0) / os.length); });
    mkChart('chRadar', 'radar', { labels: ['Financiera', 'Clientes', 'Procesos', 'Aprendizaje'], datasets: [
      { label: `Mes ${mesView}`, data: per, borderColor: '#ff7a5c', backgroundColor: 'rgba(255,122,92,.25)', pointBackgroundColor: '#ff7a5c' },
      { label: 'Meta', data: [100, 100, 100, 100], borderColor: 'rgba(143,179,154,.6)', backgroundColor: 'rgba(143,179,154,.05)', borderDash: [4, 4], pointRadius: 0 }
    ] }, { interaction: { mode: 'nearest' }, scales: { r: { min: 0, max: 100, ticks: { display: false }, grid: { color: 'rgba(251,243,230,.1)' }, angleLines: { color: 'rgba(251,243,230,.1)' }, pointLabels: { color: 'rgba(233,228,218,.8)', font: { size: 12 } } } }, plugins: { legend: { position: 'bottom', labels: { boxWidth: 10 } } } });
  }
  function calcUE() {
    UESL.forEach(s => { const o = $('#ueo-' + s[0]); if (o) o.textContent = s[5](ue[s[0]]); });
    const m = ue.arpu - ue.cv, ch = ue.churn / 100;
    const ltv = m / ch, ratio = ltv / ue.cac, pay = ue.cac / m, vida = 1 / ch;
    const k = (lbl, v, sub, bad) => `<div class="kpi static ${bad ? 'bad' : ''}"><div class="k-h">${lbl}</div><div class="k-v">${v}</div><div class="k-m">${sub}</div></div>`;
    $('#ueKpis').innerHTML =
      k('Margen por cliente', fmt.eur(m, 2), 'al mes (ARPU − coste variable)', m <= 0) +
      k('Vida media', fmt.n(vida, 0) + ' meses', `con ${fmt.n(ue.churn, 1)} % de bajas al mes (C4)`) +
      k('Valor del cliente (LTV)', fmt.eur(ltv), 'margen × vida media', ltv < ue.cac) +
      k('LTV / CAC', fmt.n(ratio, 1) + '×', ratio >= 3 ? 'sano (meta ≥ 3×)' : 'por debajo de 3×', ratio < 3);
    gauge($('#gLtv'), Math.min(ratio / 6, 1), fmt.n(ratio, 1) + '×', 'LTV / CAC', ratio >= 3 ? '#3fa66b' : ratio >= 1.5 ? '#f2b33d' : '#e5484d', 3 / 6);
    gauge($('#gPay'), Math.min(pay / 24, 1), fmt.n(pay, 1) + ' m', 'Recuperar el CAC', pay <= 12 ? '#3fa66b' : pay <= 18 ? '#f2b33d' : '#e5484d', 12 / 24);
    // Cohortes
    let html = '<div class="c-row c-head"><span>Cohorte</span>' + Array.from({ length: 12 }, (_, i) => `<span>M${i}</span>`).join('') + '</div>';
    for (let c = 0; c < 8; c++) {
      html += `<div class="c-row"><span>Mes ${c + 1}</span>`;
      for (let i = 0; i < 12; i++) {
        if (i > 11 - c) { html += '<i class="na"></i>'; continue; }
        const noise = 1 + (Math.sin(c * 3.1 + i * 1.7) * .015);
        const v = Math.max(0, Math.pow(1 - ch * noise * (i === 1 ? 1.8 : 1), i) * 100); // el primer mes tras la prueba hay más bajas
        html += `<i style="background:rgba(255,122,92,${(v / 100 * .9 + .05).toFixed(2)})" title="${fmt.n(v, 0)} %">${fmt.n(v, 0)}</i>`;
      }
      html += '</div>';
    }
    $('#cohort').innerHTML = html;
  }
  function gauge(el, p, val, lbl, col, target) {
    const a = (t) => Math.PI + t * Math.PI, R = 70, cx = 90, cy = 86;
    const pt = (t, r = R) => `${cx + Math.cos(a(t)) * r},${cy + Math.sin(a(t)) * r}`;
    el.innerHTML = `<svg viewBox="0 0 180 110"><path d="M${pt(0)} A${R} ${R} 0 0 1 ${pt(1)}" stroke="rgba(251,243,230,.1)" stroke-width="14" fill="none" stroke-linecap="round"/>
      <path d="M${pt(0)} A${R} ${R} 0 0 1 ${pt(Math.max(.001, p))}" stroke="${col}" stroke-width="14" fill="none" stroke-linecap="round" class="g-arc"/>
      <line x1="${pt(target, R - 12).split(',')[0]}" y1="${pt(target, R - 12).split(',')[1]}" x2="${pt(target, R + 12).split(',')[0]}" y2="${pt(target, R + 12).split(',')[1]}" stroke="#fbf3e6" stroke-width="2"/>
      <text x="90" y="80" text-anchor="middle" class="g-v">${val}</text><text x="90" y="104" text-anchor="middle" class="g-l">${lbl}</text></svg>`;
  }

  /* ============ Máquina del tiempo ============ */
  const tmR = $('#tmRange');
  tmR.max = PROJECT.mesActual; tmR.value = PROJECT.mesActual;
  function setMes(m) {
    mesView = +m; tmR.value = m;
    $('#mesChip').textContent = mesView === PROJECT.mesActual ? `MES ${mesView} DE OPERACIÓN` : `VIENDO EL MES ${mesView} · HISTÓRICO`;
    $('#mesChip').classList.toggle('past', mesView !== PROJECT.mesActual);
    const t = (location.hash || '#resumen').slice(1);
    if (['resumen', 'cmi', 'mapa', 'clientes'].includes(t)) rerender();
  }
  tmR.addEventListener('input', () => setMes(tmR.value));
  let tmTimer = null;
  $('#tmPlay').addEventListener('click', () => {
    if (tmTimer) { clearInterval(tmTimer); tmTimer = null; $('#tmPlay').textContent = '▶'; return; }
    $('#tmPlay').textContent = '❚❚'; let m = 3; setMes(m);
    tmTimer = setInterval(() => { m++; setMes(m); if (m >= PROJECT.mesActual) { clearInterval(tmTimer); tmTimer = null; $('#tmPlay').textContent = '▶'; } }, 700);
  });

  /* ============ Informe del comité (imprimir / PDF) ============ */
  $('#reportBtn').addEventListener('click', () => {
    const counts = { verde: 0, ambar: 0, rojo: 0 }; MAP.forEach(o => counts[st(o)]++);
    const pl = planes(), f = VA.finance(JSON.parse(JSON.stringify(sim)));
    const devs = MAP.filter(o => st(o) !== 'verde');
    const SEM = { verde: '● En meta', ambar: '● Vigilar', rojo: '● Fuera de meta' };
    $('#report').innerHTML = `
      <p class="r-k">VOZAMIGA · COMITÉ DE DIRECCIÓN · ${new Date().toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
      <h1>Informe mensual del Cuadro de Mando · mes ${mesView}</h1>
      <p>Preparado por: ${ROLE_NAMES[role]}. Datos simulados para el trabajo de Control de Gestión.</p>
      <div class="r-sem"><div><b>${MAP.length}</b>objetivos</div><div class="v"><b>${counts.verde}</b>en meta</div><div class="a"><b>${counts.ambar}</b>a vigilar</div><div class="r"><b>${counts.rojo}</b>fuera de meta</div></div>
      <h2>Cuadro de Mando Integral</h2>
      <table><thead><tr><th>Id</th><th>Objetivo</th><th>Indicador</th><th>Meta</th><th>Real</th><th>Estado</th><th>Responsable</th></tr></thead><tbody>
      ${MAP.map(o => `<tr><td>${o.id}</td><td>${o.nombre}</td><td>${o.kpi}</td><td>${fv(o, VA.metaPeriodo(o, mesView))}</td><td>${fv(o, realOf(o))}</td><td class="${st(o)}">${SEM[st(o)]}</td><td>${o.resp}</td></tr>`).join('')}</tbody></table>
      <h2>Desviaciones y planes de mejora</h2>
      <table><thead><tr><th>Id</th><th>Desviación</th><th>Plan de mejora</th><th>Revisión</th></tr></thead><tbody>
      ${devs.map(o => `<tr><td>${o.id}</td><td>${o.kpi}: ${fv(o, realOf(o))} frente a ${fv(o, VA.metaPeriodo(o, mesView))}</td><td>${pl[o.id] ? pl[o.id].accion + ' (' + pl[o.id].resp + ')' : (st(o) === 'rojo' ? '<b>PENDIENTE</b> · ' : '') + o.iniciativa}</td><td>${pl[o.id] ? new Date(pl[o.id].fecha).toLocaleDateString('es-ES') : '—'}</td></tr>`).join('') || '<tr><td colspan="4">Sin desviaciones</td></tr>'}</tbody></table>
      <h2>Previsión financiera (escenario del simulador)</h2>
      <table><thead><tr><th>Año</th><th>Usuarios</th><th>Ingresos</th><th>Costes</th><th>Resultado</th><th>Caja fin</th></tr></thead><tbody>
      ${f.years.map(y => `<tr><td>${y.anio}</td><td>${fmt.n(y.usuarios)}</td><td>${fmt.k(y.ingresos)}</td><td>${fmt.k(y.costes)}</td><td>${fmt.k(y.resultado)}</td><td>${fmt.k(y.caja)}</td></tr>`).join('')}</tbody></table>
      <p>Punto muerto: mes ${f.mesPuntoMuerto || '—'} · Caja mínima: ${fmt.eur(f.cajaMinima.v)} en el mes ${f.cajaMinima.m}.${f.cajaMinima.v < 0 ? ' <b>Se recomienda una póliza de crédito.</b>' : ''}</p>
      <h2>Acuerdos</h2><ol><li>Los responsables de los indicadores en rojo presentan su plan de mejora antes del próximo comité.</li><li>Control de Gestión revisa la meta de F1 con los costes fijos del año 2.</li><li>Próximo comité: primer lunes del mes que viene.</li></ol>
      <p class="r-foot">VozAmiga · Siempre al otro lado · Documento interno</p>`;
    setTimeout(() => window.print(), 100);
  });

  /* ============ Utilidades ============ */
  function mkChart(id, type, data, options = {}) {
    if (!window.Chart) return;
    if (charts[id]) charts[id].destroy();
    charts[id] = new Chart(document.getElementById(id), { type, data, options: Object.assign({ responsive: true, animation: { duration: 500 }, interaction: { mode: 'index', intersect: false } }, options) });
  }

  /* ============ API para módulos (presupuesto.js, areas.js) ============ */
  const D = {
    $, $$, fmt, LS, mkChart, charts, PROJECT, MAP, PERSPECTIVAS, ROLE_NAMES, FULL, SEECOLOR,
    sim: () => sim, role: () => role, isFull: () => FULL.includes(role), mesView: () => mesView,
    realOf, st, fv, go, scenario: () => ($('#scSeg .on') || { dataset: { sc: 'personalizado' } }).dataset.sc,
    register(tab, o) {
      TITLES[tab] = o.title; RENDER[tab] = o.render;
      if (o.roles) { ACCESS[tab] = o.roles; AREA_TABS.push(Object.assign({ tab }, o)); }
      if (!document.getElementById('t-' + tab)) { const sec = document.createElement('section'); sec.className = 'tab'; sec.id = 't-' + tab; $('.main').appendChild(sec); }
    }
  };
  window.DIR = D;
  (window.DIR_MODS || []).forEach(f => { try { f(D); } catch (e) { console.error('[módulo]', e); } });

  /* ============ Arranque ============ */
  function boot() {
    $('#gate').hidden = true; $('#shell').hidden = false;
    $('#who').innerHTML = `<b>${role}</b>${ROLE_NAMES[role]}`;
    $('#mesChip').textContent = `MES ${PROJECT.mesActual} DE OPERACIÓN`;
    if (['CEO', 'CG'].includes(role)) $('#mine').closest('label').hidden = true;
    buildAreaNav();
    const t = (location.hash || '#resumen').slice(1);
    go(TITLES[t] ? t : 'resumen');
  }
  if (role) boot();
})();
