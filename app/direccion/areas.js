/* VozAmiga · Dirección · Pestañas propias de cada puesto (2 por puesto)
   Todos comparten las pestañas comunes; cada puesto suma dos herramientas de su trabajo.
   CEO, CFO y Control de Gestión tienen plena disposición: ven y usan todas. */
(window.DIR_MODS = window.DIR_MODS || []).push(function (D) {
  'use strict';
  const { $, $$, fmt, LS, mkChart, PROJECT, MAP } = D;
  const esc = (t) => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const K = (lbl, v, sub, bad, good) => `<div class="kpi static ${bad ? 'bad' : ''} ${good ? 'good' : ''}"><div class="k-h">${lbl}</div><div class="k-v">${v}</div><div class="k-m">${sub || ''}</div></div>`;
  const P = (title, sub, inner, cls = '') => `<div class="panel ${cls}"><div class="p-h"><b>${title}</b><span>${sub || ''}</span></div>${inner}</div>`;
  const hash = (s) => { let h = 2166136261; for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  const rnd = (seed) => { let s = hash(seed) || 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
  const sec = (tab) => document.getElementById('t-' + tab);
  const sim = () => D.sim();
  const MES = PROJECT.mesActual;
  const sliders = (defs, st, id) => `<div class="a-sl" id="${id}">${defs.map(([k, l, a, b, s, f]) => `<div class="sl"><label>${l}<output data-o="${k}">${f(st[k])}</output></label><input type="range" data-k="${k}" min="${a}" max="${b}" step="${s}" value="${st[k]}"></div>`).join('')}</div>`;
  const bindSliders = (id, defs, st, cb) => $$('#' + id + ' input').forEach(i => i.addEventListener('input', () => { st[i.dataset.k] = +i.value; const d = defs.find(x => x[0] === i.dataset.k); $('#' + id + ` [data-o="${i.dataset.k}"]`).textContent = d[5](st[i.dataset.k]); cb(); }));
  const reg = (tab, role, title, short, render) => D.register(tab, { title, short, roles: [role], render });
  const tip = (t) => `<p class="note">${t}</p>`;

  /* =====================================================================
     CEO · Dirección General
     ===================================================================== */
  // 1 · Cartera de iniciativas estratégicas (Gantt + avance)
  reg('ceo-iniciativas', 'CEO', 'Cartera de iniciativas estratégicas', 'Iniciativas estratégicas', function render() {
    const av = LS.get('va.ini.avance', {});
    const ini = MAP.map((o, i) => { const r = rnd(o.id); const ini0 = 1 + Math.floor(r() * 8), dur = 6 + Math.floor(r() * 14); return { o, ini0, fin: Math.min(30, ini0 + dur), pres: Math.round((8 + r() * 60)) * 1000, av: av[o.id] ?? Math.round(Math.min(100, Math.max(5, (MES - ini0) / dur * 100 + (r() - .5) * 40))) }; });
    ini.forEach(x => { x.esperado = Math.max(0, Math.min(100, (MES - x.ini0) / (x.fin - x.ini0) * 100)); x.estado = x.av >= 100 ? 'Terminada' : x.av + 10 < x.esperado ? 'Retrasada' : 'En plazo'; });
    const late = ini.filter(x => x.estado === 'Retrasada');
    const W = 30;
    sec('ceo-iniciativas').innerHTML = `<div class="kpi-grid k4">
        ${K('Iniciativas activas', ini.filter(x => x.av < 100).length, `${ini.length} vinculadas al mapa estratégico`)}
        ${K('Presupuesto asignado', fmt.k(ini.reduce((a, x) => a + x.pres, 0)), 'suma de las iniciativas')}
        ${K('Avance medio', fmt.n(ini.reduce((a, x) => a + x.av, 0) / ini.length, 0) + ' %', `esperado ${fmt.n(ini.reduce((a, x) => a + x.esperado, 0) / ini.length, 0)} % en el mes ${MES}`)}
        ${K('Retrasadas', late.length, late.length ? late.map(x => x.o.id).join(' · ') : 'ninguna', late.length > 0)}</div>
      ${P('Diagrama de Gantt', `meses 1–${W} · línea = hoy (mes ${MES}) · arrastra el avance para actualizarlo`, `<div class="gantt">
        <div class="g-row g-head"><span></span><div class="g-track">${Array.from({ length: W }, (_, i) => `<i>${(i + 1) % 3 === 0 ? i + 1 : ''}</i>`).join('')}</div><span>Avance</span></div>
        ${ini.map(x => `<div class="g-row"><span><b>${x.o.id}</b> ${esc(x.o.iniciativa)}<small>${esc(x.o.resp)} · ${fmt.k(x.pres)}</small></span>
          <div class="g-track"><div class="g-bar ${x.estado === 'Retrasada' ? 'late' : x.estado === 'Terminada' ? 'done' : ''}" style="left:${(x.ini0 - 1) / W * 100}%;width:${(x.fin - x.ini0 + 1) / W * 100}%"><i style="width:${x.av}%"></i></div><em class="today" style="left:${(MES - .5) / W * 100}%"></em></div>
          <span class="g-av"><input type="range" min="0" max="100" step="5" value="${x.av}" data-ini="${x.o.id}" aria-label="Avance ${x.o.id}"><output>${x.av} %</output><small class="${x.estado === 'Retrasada' ? 'neg' : x.estado === 'Terminada' ? 'pos' : ''}">${x.estado}</small></span></div>`).join('')}
      </div>`)}`;
    $$('[data-ini]').forEach(i => { i.addEventListener('input', () => { i.nextElementSibling.textContent = i.value + ' %'; }); i.addEventListener('change', () => { const a = LS.get('va.ini.avance', {}); a[i.dataset.ini] = +i.value; LS.set('va.ini.avance', a); render(); }); });
  });

  // 2 · Mapa de riesgos
  const RISK0 = [
    { id: 'R1', t: 'Dependencia de un único proveedor de IA', p: 3, i: 5, resp: 'CTO', m: 'Doble proveedor con conmutación automática (P5)' },
    { id: 'R2', t: 'Tesorería negativa en los meses 13–22', p: 4, i: 4, resp: 'CFO', m: 'Póliza de crédito de 40.000 € y escalonar contrataciones' },
    { id: 'R3', t: 'Falsas alarmas que cansan a las familias', p: 3, i: 3, resp: 'COO', m: 'Revisión humana de cada alerta y umbral ajustado' },
    { id: 'R4', t: 'Incumplimiento RGPD / AI Act', p: 2, i: 5, resp: 'CEO', m: 'DPO externo, auditoría anual y solo indicadores' },
    { id: 'R5', t: 'Entrada de grandes tecnológicas', p: 3, i: 4, resp: 'CSO', m: 'Diferenciación: equipo humano 24/7 + convenios públicos' },
    { id: 'R6', t: 'Retraso de los convenios con ayuntamientos', p: 4, i: 3, resp: 'DCOM', m: 'Pilotos gratuitos de 3 meses con informe de impacto' },
    { id: 'R7', t: 'Rotación del equipo de bienestar', p: 2, i: 3, resp: 'COO', m: 'Plan de formación (A1) y turnos estables' },
    { id: 'R8', t: 'Rechazo de la tecnología por las personas mayores', p: 2, i: 4, resp: 'CMO', m: 'Instalación en casa y primer mes gratis' }
  ];
  let riskSel = null;
  reg('ceo-riesgos', 'CEO', 'Mapa de riesgos', 'Mapa de riesgos', function render() {
    const R = LS.get('va.riesgos', RISK0);
    const lvl = (r) => r.p * r.i, col = (v) => v >= 15 ? 'rojo' : v >= 8 ? 'ambar' : 'verde';
    let grid = '';
    for (let i = 5; i >= 1; i--) { for (let p = 1; p <= 5; p++) { const rs = R.filter(r => r.p === p && r.i === i); grid += `<div class="rm-c ${col(p * i)} ${rs.some(r => r.id === riskSel) ? 'sel' : ''}">${rs.map(r => `<button data-risk="${r.id}" title="${esc(r.t)}">${r.id}</button>`).join('')}</div>`; } }
    const s = R.find(r => r.id === riskSel);
    sec('ceo-riesgos').innerHTML = `<div class="kpi-grid k4">${K('Riesgos identificados', R.length, 'registro de riesgos')}${K('Críticos', R.filter(r => lvl(r) >= 15).length, 'probabilidad × impacto ≥ 15', R.some(r => lvl(r) >= 15))}${K('Moderados', R.filter(r => lvl(r) >= 8 && lvl(r) < 15).length, 'entre 8 y 14')}${K('Exposición media', fmt.n(R.reduce((a, r) => a + lvl(r), 0) / R.length, 1), 'sobre 25')}</div>
      <div class="two-col">
        ${P('Matriz probabilidad × impacto', 'pulsa un riesgo', `<div class="rmap"><span class="ax-y">IMPACTO →</span><div class="rm-grid">${grid}</div><span class="ax-x">PROBABILIDAD →</span></div>`)}
        ${P(s ? `${s.id} · ${esc(s.t)}` : 'Registro de riesgos', s ? `responsable ${s.resp}` : 'ordenados por exposición', s ? `<div class="risk-det"><div class="kv"><span>Probabilidad</span><input type="range" min="1" max="5" value="${s.p}" data-rp="p"><b>${s.p}</b></div><div class="kv"><span>Impacto</span><input type="range" min="1" max="5" value="${s.i}" data-rp="i"><b>${s.i}</b></div><p><b>Exposición:</b> <span class="sem ${col(lvl(s))}"></span> ${lvl(s)} / 25</p><p><b>Plan de mitigación:</b> ${esc(s.m)}</p><button class="btn ghost sm" data-risk="">← Volver al registro</button> <button class="btn ghost sm" data-rdel="${s.id}">Eliminar</button></div>`
          : `<ul class="rlist">${R.slice().sort((a, b) => lvl(b) - lvl(a)).map(r => `<li><span class="sem ${col(lvl(r))}"></span><button data-risk="${r.id}"><b>${r.id}</b> ${esc(r.t)}</button><em>${lvl(r)}</em><small>${r.resp}</small></li>`).join('')}</ul>
          <form class="add-risk" id="addRisk"><input name="t" required placeholder="Nuevo riesgo"><select name="p">${[1, 2, 3, 4, 5].map(v => `<option ${v === 3 ? 'selected' : ''}>${v}</option>`).join('')}</select><select name="i">${[1, 2, 3, 4, 5].map(v => `<option ${v === 3 ? 'selected' : ''}>${v}</option>`).join('')}</select><select name="resp">${Object.keys(D.ROLE_NAMES).map(k => `<option>${k}</option>`).join('')}</select><input name="m" placeholder="Mitigación"><button class="btn sm">Añadir</button></form>`)}
      </div>`;
    $$('#t-ceo-riesgos [data-risk]').forEach(b => b.addEventListener('click', () => { riskSel = b.dataset.risk || null; render(); }));
    $$('#t-ceo-riesgos [data-rp]').forEach(i => i.addEventListener('change', () => { const R2 = LS.get('va.riesgos', RISK0); const r = R2.find(x => x.id === riskSel); r[i.dataset.rp] = +i.value; LS.set('va.riesgos', R2); render(); }));
    const del = $('#t-ceo-riesgos [data-rdel]'); if (del) del.addEventListener('click', () => { LS.set('va.riesgos', LS.get('va.riesgos', RISK0).filter(r => r.id !== del.dataset.rdel)); riskSel = null; render(); });
    const f = $('#addRisk'); if (f) f.addEventListener('submit', e => { e.preventDefault(); const R2 = LS.get('va.riesgos', RISK0); const g = n => f.elements[n].value; R2.push({ id: 'R' + (Math.max(0, ...R2.map(r => +r.id.slice(1))) + 1), t: g('t'), p: +g('p'), i: +g('i'), resp: g('resp'), m: g('m') || 'Pendiente de definir' }); LS.set('va.riesgos', R2); render(); });
  });

  /* =====================================================================
     CONTROL DE GESTIÓN (controller)
     ===================================================================== */
  // Datos "reales" simulados de los meses ya cerrados, a partir del presupuesto
  function realOf(c) {
    const uR = 2380 / Math.max(1, c.uEnd[MES - 1]), pR = 13.6 / sim().ingresoMedio;
    return c.rows.map(({ p, m }) => {
      const r = rnd(p.id + p.concepto); const dev = p.tipo === 'ingreso' ? 0 : (r() - .35) * .2;
      const real = m.map((v, i) => { if (i >= MES) return null; if (p.tipo === 'ingreso') return v * uR * pR; if (['usuario', 'alta', 'ventas'].includes(p.metodo)) return v * uR * (1 + dev / 2); return v * (1 + dev + (r() - .5) * .04); });
      return { p, m, real };
    });
  }
  let cgPer = 'anio', cgTol = 5;
  reg('cg-desviaciones', 'CG', 'Control presupuestario: desviaciones', 'Desviaciones presupuestarias', function render() {
    const PR = window.PRES; const c = PR.calc();
    const rr = realOf(c);
    const [a, b] = cgPer === 'mes' ? [MES - 1, MES] : cgPer === 'anio' ? [12, MES] : [0, MES];
    const S = (arr) => arr.slice(a, b).reduce((x, y) => x + (y || 0), 0);
    const rows = rr.filter(x => ['ingreso', 'gasto', 'financiero'].includes(x.p.tipo)).map(x => {
      const pres = S(x.m), real = S(x.real), d = real - pres, pct = pres ? d / pres * 100 : 0;
      const fav = x.p.tipo === 'ingreso' ? d >= 0 : d <= 0;
      return { p: x.p, pres, real, d, pct, fav, sem: Math.abs(pct) <= cgTol ? 'verde' : fav ? 'verde' : Math.abs(pct) <= cgTol * 2 ? 'ambar' : 'rojo' };
    }).filter(x => x.pres || x.real);
    const ing = rows.filter(r => r.p.tipo === 'ingreso'), gas = rows.filter(r => r.p.tipo !== 'ingreso');
    const T = (rs, k) => rs.reduce((s, r) => s + r[k], 0);
    const resP = T(ing, 'pres') - T(gas, 'pres'), resR = T(ing, 'real') - T(gas, 'real');
    // Análisis de la desviación en ventas: volumen y precio
    const Up = c.um.slice(a, b).reduce((x, y) => x + y, 0), Ur = Up * 2380 / c.uEnd[MES - 1];
    const Pp = T(ing, 'pres') / Up, Pr = T(ing, 'real') / Ur;
    const dVol = (Ur - Up) * Pp, dPre = (Pr - Pp) * Ur;
    const byArea = PR.AREAS.map(ar => { const rs = gas.filter(r => r.p.area === ar); return { ar, d: T(rs, 'd') }; });
    const notas = LS.get('va.cg.notas', {});
    sec('cg-desviaciones').innerHTML = `<div class="filters"><div class="seg" id="cgPer">${[['mes', `Mes ${MES}`], ['anio', `Acumulado año 2 (M13–M${MES})`], ['origen', `Desde el inicio (M1–M${MES})`]].map(([k, l]) => `<button data-p="${k}" class="${cgPer === k ? 'on' : ''}">${l}</button>`).join('')}</div>
        <label class="tol">Tolerancia <input type="range" id="cgTol" min="1" max="15" value="${cgTol}"><b>±${cgTol} %</b></label></div>
      <div class="kpi-grid k4">${K('Ventas reales', fmt.k(T(ing, 'real')), `presupuesto ${fmt.k(T(ing, 'pres'))} · ${fmt.n((T(ing, 'real') / T(ing, 'pres') - 1) * 100, 1)} %`, T(ing, 'd') < 0)}
        ${K('Gastos reales', fmt.k(T(gas, 'real')), `presupuesto ${fmt.k(T(gas, 'pres'))} · ${fmt.n((T(gas, 'real') / T(gas, 'pres') - 1) * 100, 1)} %`, T(gas, 'd') > 0)}
        ${K('Resultado real', fmt.k(resR), `presupuesto ${fmt.k(resP)} · desviación ${fmt.k(resR - resP)}`, resR < resP)}
        ${K('Partidas fuera de tolerancia', rows.filter(r => r.sem === 'rojo').length, `${rows.filter(r => r.sem === 'ambar').length} a vigilar`, rows.some(r => r.sem === 'rojo'))}</div>
      <div class="two-col">
        ${P('Desviación en ventas: volumen y precio', '€ · real − presupuesto', `<canvas id="chVP" height="170"></canvas><p class="note">Volumen: (usuarios reales − presupuestados) × precio presupuestado = <b class="${dVol < 0 ? 'neg' : 'pos'}">${fmt.eur(Math.round(dVol))}</b>. Precio: (precio real − presupuestado) × usuarios reales = <b class="${dPre < 0 ? 'neg' : 'pos'}">${fmt.eur(Math.round(dPre))}</b>.</p>`)}
        ${P('Desviación de gastos por centro', 'rojo = gasta más de lo presupuestado', '<canvas id="chDA" height="170"></canvas>')}
      </div>
      <div class="panel table-wrap"><table class="cmi budget dev"><thead><tr><th></th><th>Partida</th><th>Centro</th><th class="num">Presupuesto</th><th class="num">Real</th><th class="num">Desviación</th><th class="num">%</th><th>Tipo</th><th>Acción</th></tr></thead><tbody>
        ${rows.sort((x, y) => (y.sem === 'rojo') - (x.sem === 'rojo') || Math.abs(y.d) - Math.abs(x.d)).map(r => `<tr><td><i class="sem ${r.sem}"></i></td><td>${esc(r.p.concepto)}</td><td>${r.p.area}</td><td class="num">${fmt.n(Math.round(r.pres))}</td><td class="num">${fmt.n(Math.round(r.real))}</td><td class="num ${r.fav ? 'pos' : 'neg'}">${r.d > 0 ? '+' : ''}${fmt.n(Math.round(r.d))}</td><td class="num">${fmt.n(r.pct, 1)} %</td><td>${r.fav ? 'Favorable' : 'Desfavorable'}</td><td>${r.sem === 'rojo' ? (notas[r.p.id] ? `<span class="ok-tag">Pedida a ${r.p.resp} ✓</span>` : `<button class="btn ghost sm" data-nota="${r.p.id}">Pedir explicación a ${r.p.resp}</button>`) : ''}</td></tr>`).join('')}
      </tbody></table></div>
      ${tip('Valores reales simulados para la demo: los usuarios reales salen del KPI F1 (2.380 en el mes 14) y el ingreso medio real es de 13,60 €. El presupuesto es el de la pestaña 08 Presupuestos.')}`;
    mkChart('chVP', 'bar', { labels: ['Presupuesto', 'Efecto volumen', 'Efecto precio', 'Real'], datasets: [{ data: [[0, T(ing, 'pres')], [T(ing, 'pres'), T(ing, 'pres') + dVol], [T(ing, 'pres') + dVol, T(ing, 'real')], [0, T(ing, 'real')]], backgroundColor: ['#6aa9ff', dVol < 0 ? '#e5484d' : '#3fa66b', dPre < 0 ? '#e5484d' : '#3fa66b', '#6aa9ff'], borderRadius: 3 }] }, { plugins: { legend: { display: false }, tooltip: { callbacks: { label: x => fmt.eur(Math.round(x.raw[1] - x.raw[0])) } } }, scales: { y: { ticks: { callback: v => fmt.n(v / 1000) + 'k' } } } });
    mkChart('chDA', 'bar', { labels: byArea.map(x => x.ar), datasets: [{ data: byArea.map(x => Math.round(x.d)), backgroundColor: byArea.map(x => x.d > 0 ? '#e5484d' : '#3fa66b'), borderRadius: 3 }] }, { indexAxis: 'y', plugins: { legend: { display: false } }, scales: { x: { ticks: { callback: v => fmt.n(v / 1000) + 'k' } } } });
    $$('#cgPer button').forEach(bt => bt.addEventListener('click', () => { cgPer = bt.dataset.p; render(); }));
    $('#cgTol').addEventListener('change', e => { cgTol = +e.target.value; render(); });
    $$('[data-nota]').forEach(bt => bt.addEventListener('click', () => { const n = LS.get('va.cg.notas', {}); n[bt.dataset.nota] = Date.now(); LS.set('va.cg.notas', n); render(); }));
  });

  // 2 · Contabilidad analítica: coste completo por centro y rentabilidad por plan
  let anYear = 1, anCrit = 'gasto';
  reg('cg-analitica', 'CG', 'Contabilidad analítica', 'Contabilidad analítica', function render() {
    const PR = window.PRES; const c = PR.calc();
    const a = anYear * 12, b = a + 12, S = (arr) => arr.slice(a, b).reduce((x, y) => x + y, 0);
    const DIR = ['Comercial', 'Marketing', 'Operaciones', 'Tecnología'], IND = ['Estructura', 'Finanzas'];
    const direct = Object.fromEntries(DIR.map(ar => [ar, S(c.areaFij[ar])]));
    const indirect = IND.reduce((s, ar) => s + S(c.areaFij[ar]), 0) + S(c.amort) + S(c.fin);
    const HC = { Comercial: 2, Marketing: 1, Operaciones: 6, 'Tecnología': 4 };
    const w = DIR.map(ar => anCrit === 'gasto' ? direct[ar] : anCrit === 'personal' ? HC[ar] : 1), wt = w.reduce((x, y) => x + y, 0);
    const full = DIR.map((ar, i) => ({ ar, dir: direct[ar], rep: indirect * w[i] / wt }));
    // Imputación a planes: ingresos del modelo; costes variables por usuario; fijos con su inductor
    const PL = ['Familia', 'Básico', 'Institucional'], mix = [.72, .20, .08];
    const ingP = PL.map((_, j) => c.um.slice(a, b).reduce((s, _u, k) => s + c.planV(j, a + k), 0));
    const umT = S(c.um);
    const intens = [1.25, .8, 1]; // uso relativo de la IA y del equipo (Familia habla más)
    const usoW = mix.map((m, j) => m * intens[j]), usoT = usoW.reduce((x, y) => x + y, 0);
    const altW = [.75, .22, .03];
    const ventT = ingP.reduce((x, y) => x + y, 0);
    const driver = { Comercial: ['ventas', ingP.map(v => v / ventT)], Marketing: ['altas', altW], Operaciones: ['uso', usoW.map(v => v / usoT)], 'Tecnología': ['uso', usoW.map(v => v / usoT)] };
    const varP = usoW.map(v => S(c.varc) * v / usoT);
    const fixP = PL.map((_, j) => full.reduce((s, f) => s + (f.dir + f.rep) * driver[f.ar][1][j], 0));
    const usersP = mix.map(m => umT * m);
    sec('cg-analitica').innerHTML = `<div class="filters"><div class="seg" id="anYear">${[0, 1, 2].map(y => `<button data-y="${y}" class="${anYear === y ? 'on' : ''}">Año ${y + 1}</button>`).join('')}</div>
        <label class="tol">Reparto de costes indirectos <select id="anCrit"><option value="gasto" ${anCrit === 'gasto' ? 'selected' : ''}>proporcional al coste directo</option><option value="personal" ${anCrit === 'personal' ? 'selected' : ''}>por número de personas</option><option value="igual" ${anCrit === 'igual' ? 'selected' : ''}>a partes iguales</option></select></label></div>
      <div class="two-col">
        ${P('Coste completo por centro', `directo + reparto de estructura, amortización e intereses (${fmt.k(indirect)})`, '<canvas id="chCC" height="190"></canvas>')}
        ${P('Rentabilidad por plan', 'ingresos − costes imputados', '<canvas id="chPlan" height="190"></canvas>')}
      </div>
      <div class="panel table-wrap"><table class="cmi budget"><thead><tr><th>Plan</th><th class="num">Usuarios medios</th><th class="num">Ingresos</th><th class="num">Costes variables</th><th class="num">Margen de contribución</th><th class="num">Fijos imputados</th><th class="num">Resultado analítico</th><th class="num">€ / usuario · mes</th></tr></thead><tbody>
        ${PL.map((pl, j) => { const mc = ingP[j] - varP[j], res = mc - fixP[j]; return `<tr><th>${pl}</th><td class="num">${fmt.n(usersP[j] / 12)}</td><td class="num">${fmt.n(Math.round(ingP[j]))}</td><td class="num neg">−${fmt.n(Math.round(varP[j]))}</td><td class="num">${fmt.n(Math.round(mc))}</td><td class="num neg">−${fmt.n(Math.round(fixP[j]))}</td><td class="num ${res < 0 ? 'neg' : 'pos'}"><b>${fmt.n(Math.round(res))}</b></td><td class="num ${res < 0 ? 'neg' : 'pos'}">${fmt.eur(res / Math.max(1, usersP[j]), 2)}</td></tr>`; }).join('')}
      </tbody></table></div>
      <div class="panel table-wrap"><table class="cmi budget"><thead><tr><th>Centro</th><th class="num">Coste directo</th><th class="num">Reparto indirectos</th><th class="num">Coste completo</th><th>Inductor de imputación a planes</th></tr></thead><tbody>
        ${full.map(f => `<tr><th>${f.ar}</th><td class="num">${fmt.n(Math.round(f.dir))}</td><td class="num">${fmt.n(Math.round(f.rep))}</td><td class="num"><b>${fmt.n(Math.round(f.dir + f.rep))}</b></td><td>${{ ventas: 'ventas de cada plan', altas: 'altas captadas por plan', uso: 'minutos de uso (Familia ×1,25 · Básico ×0,8)' }[driver[f.ar][0]]}</td></tr>`).join('')}
      </tbody></table></div>
      ${tip('Modelo de costes completos: los centros de estructura (dirección, finanzas, amortizaciones e intereses) se reparten entre los centros operativos y después se imputan a cada plan con su inductor. Cambia el criterio y mira cómo cambia la rentabilidad del plan Institucional.')}`;
    mkChart('chCC', 'bar', { labels: DIR, datasets: [{ label: 'Directo', data: full.map(f => Math.round(f.dir)), backgroundColor: DIR.map(ar => PR.AREA_COL[ar]), stack: 's', borderRadius: 3 }, { label: 'Reparto de estructura', data: full.map(f => Math.round(f.rep)), backgroundColor: 'rgba(179,140,255,.55)', stack: 's', borderRadius: 3 }] }, { plugins: { legend: { position: 'bottom', labels: { boxWidth: 10 } } }, scales: { x: { stacked: true }, y: { stacked: true, ticks: { callback: v => fmt.n(v / 1000) + 'k' } } } });
    mkChart('chPlan', 'bar', { labels: PL, datasets: [{ label: 'Ingresos', data: ingP.map(Math.round), backgroundColor: '#6aa9ff', borderRadius: 3 }, { label: 'Costes imputados', data: PL.map((_, j) => Math.round(varP[j] + fixP[j])), backgroundColor: 'rgba(255,122,92,.8)', borderRadius: 3 }] }, { plugins: { legend: { position: 'bottom', labels: { boxWidth: 10 } } }, scales: { y: { ticks: { callback: v => fmt.n(v / 1000) + 'k' } } } });
    $$('#anYear button').forEach(bt => bt.addEventListener('click', () => { anYear = +bt.dataset.y; render(); }));
    $('#anCrit').addEventListener('change', e => { anCrit = e.target.value; render(); });
  });

  /* =====================================================================
     CFO · Finanzas
     ===================================================================== */
  reg('cfo-ratios', 'CFO', 'Estados financieros previsionales y ratios', 'Balance y ratios', function render() {
    const PR = window.PRES; const c = PR.calc(); const st = PR.state();
    const fin = st.partidas.filter(p => p.tipo === 'financiacion');
    const amt = (re) => fin.filter(p => re.test(p.concepto)).reduce((s, p) => s + (+p.v[0] || 0), 0);
    const deuda = amt(/préstamo|ENISA|crédito/i), subv = amt(/subvenc/i), capital = fin.reduce((s, p) => s + (+p.v[0] || 0), 0) - deuda - subv;
    const B = [0, 1, 2].map(y => {
      const e = (y + 1) * 12, S = (arr) => arr.slice(0, e).reduce((x, z) => x + z, 0);
      const invCap = S(c.inv) - S(c.expInv), inm = invCap - S(c.amort);
      const deud = S(c.ing) - S(c.cobros);
      const acr = (S(c.varc) + S(c.fij) - S(c.expInv) + S(c.fin) + S(c.inv)) - (S(c.pagos) - S(c.pagoTax));
      const taxD = c.tax.slice(0, y + 1).reduce((x, z) => x + z, 0), hac = taxD - S(c.pagoTax);
      const caja = c.saldo[e - 1], poliza = Math.max(0, -caja);
      const res = c.years.slice(0, y + 1).reduce((x, z) => x + z.neto, 0);
      const act = inm + deud + Math.max(0, caja), pn = capital + subv + res, pas = deuda + poliza + acr + hac;
      const Y = c.years[y];
      return { inm, deud, caja: Math.max(0, caja), act, capital, subv, res, pn, deuda, poliza, acr, hac, pas, Y,
        ratios: { 'Margen EBITDA': [Y.ventas ? Y.ebitda / Y.ventas * 100 : 0, '%', v => v > 15], 'Rentabilidad económica (ROA)': [act ? Y.neto / act * 100 : 0, '%', v => v > 5], 'Rentabilidad financiera (ROE)': [pn > 0 ? Y.neto / pn * 100 : 0, '%', v => v > 8], 'Liquidez (AC / PC)': [(deud + Math.max(0, caja)) / Math.max(1, poliza + acr + hac), 'x', v => v >= 1.5], 'Endeudamiento (Pasivo / PN)': [pn > 0 ? pas / pn : 99, 'x', v => v <= 1], 'Cobertura de intereses (EBIT / gastos fin.)': [Y.fin ? Y.ebit / Y.fin : 0, 'x', v => v >= 3] } };
    });
    const r = (lbl, f, cls = '') => `<tr class="${cls}"><th>${lbl}</th>${B.map(x => `<td class="num ${f(x) < 0 ? 'neg' : ''}">${fmt.n(Math.round(f(x)))}</td>`).join('')}</tr>`;
    const runway = c.saldo[MES - 1] / Math.max(1, (c.pagos.slice(MES - 3, MES).reduce((x, y) => x + y, 0) - c.cobros.slice(MES - 3, MES).reduce((x, y) => x + y, 0)) / 3);
    sec('cfo-ratios').innerHTML = `<div class="kpi-grid k4">${K('Fondo de maniobra (A3)', fmt.k(B[2].deud + B[2].caja - B[2].poliza - B[2].acr - B[2].hac), 'activo corriente − pasivo corriente')}${K('Patrimonio neto (A3)', fmt.k(B[2].pn), `capital ${fmt.k(capital)} · subvenciones ${fmt.k(subv)}`, B[2].pn < 0)}${K('Póliza necesaria', fmt.k(Math.max(0, -c.cajaMin.v)), `caja mínima en el mes ${c.cajaMin.m}`, c.cajaMin.v < 0)}${K('Autonomía de caja', runway > 0 && isFinite(runway) ? fmt.n(runway, 1) + ' meses' : 'genera caja', `al ritmo de consumo del mes ${MES}`)}</div>
      <div class="two-col">
        <div class="panel table-wrap"><div class="p-h"><b>Balance previsional</b><span>a cierre de cada año · €</span></div><table class="cmi budget"><thead><tr><th></th><th class="num">Año 1</th><th class="num">Año 2</th><th class="num">Año 3</th></tr></thead><tbody>
          <tr class="grp"><td colspan="4">Activo</td></tr>${r('Inmovilizado neto', x => x.inm)}${r('Clientes (pendiente de cobro)', x => x.deud)}${r('Tesorería', x => x.caja)}${r('Total activo', x => x.act, 'strong')}
          <tr class="grp"><td colspan="4">Patrimonio neto y pasivo</td></tr>${r('Capital (socios y business angels)', x => x.capital)}${r('Subvenciones', x => x.subv)}${r('Resultados acumulados', x => x.res)}${r('Patrimonio neto', x => x.pn, 'strong')}${r('Préstamo ENISA', x => x.deuda)}${r('Póliza de crédito', x => x.poliza)}${r('Proveedores y acreedores', x => x.acr)}${r('Hacienda (impuesto)', x => x.hac)}${r('Total PN + pasivo', x => x.pn + x.pas, 'strong')}
        </tbody></table><p class="note">Cuadre: activo − (PN + pasivo) = ${B.map(x => fmt.n(Math.round(x.act - x.pn - x.pas))).join(' · ')} €</p></div>
        <div class="panel"><div class="p-h"><b>Ratios financieros</b><span>verde = saludable</span></div><table class="cmi budget"><thead><tr><th></th><th class="num">Año 1</th><th class="num">Año 2</th><th class="num">Año 3</th></tr></thead><tbody>
          ${Object.keys(B[0].ratios).map(k => `<tr><th>${k}</th>${B.map(x => { const [v, u, ok] = x.ratios[k]; return `<td class="num ${ok(v) ? 'pos' : 'neg'}">${fmt.n(v, u === '%' ? 1 : 2)}${u === '%' ? ' %' : '×'}</td>`; }).join('')}</tr>`).join('')}
        </tbody></table><canvas id="chEst" height="150"></canvas></div>
      </div>`;
    mkChart('chEst', 'bar', { labels: ['Año 1', 'Año 2', 'Año 3'], datasets: [{ label: 'Patrimonio neto', data: B.map(x => Math.round(x.pn)), backgroundColor: '#8fb39a', stack: 'p', borderRadius: 3 }, { label: 'Pasivo', data: B.map(x => Math.round(x.pas)), backgroundColor: 'rgba(255,122,92,.75)', stack: 'p', borderRadius: 3 }, { label: 'Activo', data: B.map(x => Math.round(x.act)), backgroundColor: '#6aa9ff', stack: 'a', borderRadius: 3 }] }, { plugins: { legend: { position: 'bottom', labels: { boxWidth: 10 } } }, scales: { x: { stacked: true }, y: { stacked: true, ticks: { callback: v => fmt.n(v / 1000) + 'k' } } } });
  });

  const loan = { imp: 135000, tin: 4, anios: 7, car: 2 };
  const LDEF = [['imp', 'Importe', 20000, 500000, 5000, v => fmt.eur(v)], ['tin', 'Tipo de interés (TIN)', 0, 10, .25, v => fmt.n(v, 2) + ' %'], ['anios', 'Plazo total (años)', 1, 15, 1, v => v + ' años'], ['car', 'Carencia (años, solo intereses)', 0, 4, 1, v => v + ' años']];
  reg('cfo-financiacion', 'CFO', 'Financiación y préstamos', 'Financiación', function render() {
    const PR = window.PRES; const c = PR.calc();
    const n = loan.anios * 12, nc = Math.min(loan.car * 12, n - 1), i = loan.tin / 1200;
    const cuota = i ? (loan.imp * i) / (1 - Math.pow(1 + i, -(n - nc))) : loan.imp / (n - nc);
    let pend = loan.imp, intT = 0; const tabla = [];
    for (let m = 1; m <= n; m++) { const int = pend * i; const am = m <= nc ? 0 : cuota - int; pend = Math.max(0, pend - am); intT += int; tabla.push({ m, int, am, cuota: int + am, pend }); }
    const anual = Array.from({ length: loan.anios }, (_, y) => { const s = tabla.slice(y * 12, y * 12 + 12); return { y: y + 1, int: s.reduce((a, x) => a + x.int, 0), am: s.reduce((a, x) => a + x.am, 0), pend: s[s.length - 1].pend }; });
    const need = Math.max(0, -c.cajaMin.v);
    const F = PROJECT.financiacion, Ft = F.reduce((a, x) => a + x[1], 0);
    sec('cfo-financiacion').innerHTML = `<div class="kpi-grid k4">${K('Cuota mensual', fmt.eur(cuota, 2), `tras ${loan.car} año(s) de carencia`)}${K('Intereses totales', fmt.eur(Math.round(intT)), `${fmt.n(intT / loan.imp * 100, 1)} % del principal`)}${K('Coste total', fmt.eur(Math.round(loan.imp + intT)), `${n} meses`)}${K('Póliza recomendada', need ? fmt.eur(Math.ceil(need / 10000) * 10000) : 'no hace falta', need ? `coste estimado al 6 %: ${fmt.eur(Math.round(need * .06 * 10 / 12))}` : 'la caja no baja de cero', need > 0)}</div>
      <div class="sim">
        <div class="panel sim-ctrl"><div class="p-h"><b>Simulador de préstamo</b><span>sistema francés</span></div>${sliders(LDEF, loan, 'loanSl')}
          <p class="note">Por defecto: préstamo ENISA de 135.000 € del plan de financiación (diap. 21).</p>
          <h4 class="mini-h">Estructura de la financiación inicial</h4><canvas id="chMix" height="170"></canvas></div>
        <div>
          ${P('Capital pendiente e intereses', 'por año', '<canvas id="chLoan" height="140"></canvas>')}
          <div class="panel table-wrap"><table class="cmi budget"><thead><tr><th>Año</th><th class="num">Intereses</th><th class="num">Amortización</th><th class="num">Cuota anual</th><th class="num">Capital pendiente</th></tr></thead><tbody>${anual.map(a => `<tr><th>${a.y}</th><td class="num">${fmt.n(Math.round(a.int))}</td><td class="num">${fmt.n(Math.round(a.am))}</td><td class="num">${fmt.n(Math.round(a.int + a.am))}</td><td class="num">${fmt.n(Math.round(a.pend))}</td></tr>`).join('')}</tbody></table></div>
          ${P('Fuentes de financiación', `${fmt.eur(Ft)} en total`, `<table class="cmi budget"><tbody>${F.map(([n2, v]) => `<tr><th>${n2}</th><td class="num">${fmt.eur(v)}</td><td class="num">${fmt.n(v / Ft * 100, 1)} %</td><td>${/angels|socios/i.test(n2) ? 'Recursos propios (sin coste financiero, diluye)' : /ENISA/i.test(n2) ? 'Préstamo participativo (interés variable)' : 'No reintegrable si se cumplen las condiciones'}</td></tr>`).join('')}</tbody></table>`)}
        </div>
      </div>`;
    mkChart('chLoan', 'bar', { labels: anual.map(a => 'Año ' + a.y), datasets: [{ label: 'Intereses', data: anual.map(a => Math.round(a.int)), backgroundColor: 'rgba(255,122,92,.8)', stack: 's', borderRadius: 3 }, { label: 'Amortización', data: anual.map(a => Math.round(a.am)), backgroundColor: '#8fb39a', stack: 's', borderRadius: 3 }, { type: 'line', label: 'Capital pendiente', data: anual.map(a => Math.round(a.pend)), borderColor: '#6aa9ff', yAxisID: 'y2', tension: .2 }] }, { plugins: { legend: { position: 'bottom', labels: { boxWidth: 10 } } }, scales: { x: { stacked: true }, y: { stacked: true, ticks: { callback: v => fmt.n(v / 1000) + 'k' } }, y2: { position: 'right', grid: { display: false }, ticks: { callback: v => fmt.n(v / 1000) + 'k' } } } });
    mkChart('chMix', 'doughnut', { labels: F.map(x => x[0]), datasets: [{ data: F.map(x => x[1]), backgroundColor: ['#ff7a5c', '#6aa9ff', '#8fb39a', '#f2b33d'], borderColor: '#0c1530', borderWidth: 2 }] }, { cutout: '60%', plugins: { legend: { position: 'bottom', labels: { boxWidth: 10 } } } });
    bindSliders('loanSl', LDEF, loan, () => { clearTimeout(render.t); render.t = setTimeout(render, 120); });
  });

  /* =====================================================================
     COO · Operaciones y RRHH
     ===================================================================== */
  reg('coo-servicio', 'COO', 'Calidad del servicio (SLA)', 'Calidad del servicio', function render() {
    const r = rnd('sla' + MES);
    const days = Array.from({ length: 30 }, (_, d) => { const base = 15.5 - d * .1 + (r() - .5) * 4 + (d === 11 ? 7 : 0) + (d === 23 ? -4.5 : 0); return Math.max(4, base); });
    const mean = days.reduce((a, b) => a + b, 0) / days.length;
    const sd = Math.sqrt(days.reduce((a, b) => a + (b - mean) ** 2, 0) / days.length);
    const ucl = mean + 3 * sd * .75, lcl = Math.max(0, mean - 3 * sd * .75);
    const out = days.map((v, i) => (v > ucl || v < lcl) ? i : -1).filter(i => i >= 0);
    const alerts = Array.from({ length: 400 }, () => Math.max(1, -Math.log(1 - r()) * mean * .9));
    const pct15 = alerts.filter(x => x <= 15).length / alerts.length * 100;
    const bins = Array.from({ length: 12 }, (_, b) => alerts.filter(x => x >= b * 3 && x < (b + 1) * 3 + (b === 11 ? 99 : 0)).length);
    sec('coo-servicio').innerHTML = `<div class="kpi-grid k4">${K('Tiempo medio de atención', fmt.n(mean, 1) + ' min', 'meta < 15 min (KPI P2)', mean > 15)}${K('Alertas atendidas en < 15 min', fmt.n(pct15, 0) + ' %', 'meta 90 %', pct15 < 90)}${K('Falsas alarmas', '8,4 %', 'meta < 10 % · revisión humana', false, true)}${K('Puntos fuera de control', out.length, out.length ? 'días ' + out.map(i => i + 1).join(', ') : 'proceso estable', out.length > 0)}</div>
      ${P('Gráfico de control (Shewhart)', 'tiempo medio diario de atención · últimos 30 días', '<canvas id="chCtrl" height="110"></canvas>')}
      <div class="two-col">
        ${P('Distribución de tiempos de atención', 'minutos · 400 alertas del mes', '<canvas id="chHist" height="170"></canvas>')}
        ${P('Lectura del controller', 'qué hacer', `<ul class="bul"><li><b>Media ${fmt.n(mean, 1)} min</b> y límites de control ${fmt.n(lcl, 1)}–${fmt.n(ucl, 1)} min.</li>${out.map(i => `<li class="${days[i] > ucl ? 'neg' : 'pos'}">Día ${i + 1}: ${fmt.n(days[i], 1)} min → ${days[i] > ucl ? 'causa especial (p. ej. baja en el turno de noche): investigar y documentar.' : 'mejora excepcional: estandarizar lo que se hizo.'}</li>`).join('')}<li>La tendencia baja ${fmt.n(.1 * 30, 1)} min en 30 días: el plan de formación (A1) funciona.</li><li>Para llegar al 90 % en &lt; 15 min hace falta reforzar las horas punta (ver Capacidad y turnos).</li></ul>`)}
      </div>${tip('Datos simulados para la demo. En producción saldrían del registro de alertas del equipo de bienestar.')}`;
    mkChart('chCtrl', 'line', { labels: days.map((_, i) => 'D' + (i + 1)), datasets: [
      { label: 'Tiempo medio (min)', data: days.map(v => +v.toFixed(1)), borderColor: '#e9e4da', pointBackgroundColor: days.map((v, i) => out.includes(i) ? '#e5484d' : '#e9e4da'), pointRadius: days.map((v, i) => out.includes(i) ? 6 : 3), tension: .2 },
      { label: 'Media', data: days.map(() => +mean.toFixed(1)), borderColor: '#6aa9ff', borderDash: [4, 4], pointRadius: 0 },
      { label: 'Límite superior (LCS)', data: days.map(() => +ucl.toFixed(1)), borderColor: '#e5484d', borderDash: [2, 3], pointRadius: 0 },
      { label: 'Límite inferior (LCI)', data: days.map(() => +lcl.toFixed(1)), borderColor: '#e5484d', borderDash: [2, 3], pointRadius: 0 },
      { label: 'Meta 15 min', data: days.map(() => 15), borderColor: '#3fa66b', pointRadius: 0 }
    ] }, { plugins: { legend: { position: 'bottom', labels: { boxWidth: 10 } } } });
    mkChart('chHist', 'bar', { labels: bins.map((_, b) => b === 11 ? '33+' : `${b * 3}–${b * 3 + 3}`), datasets: [{ data: bins, backgroundColor: bins.map((_, b) => b * 3 < 15 ? '#8fb39a' : '#ff7a5c'), borderRadius: 3 }] }, { plugins: { legend: { display: false } } });
  });

  const cap = { usuarios: 0, alertas: 6, minAlerta: 12, bienvenida: 25, ocup: 75, plantilla: 6 };
  const CDEF = [['usuarios', 'Usuarios activos', 500, 16000, 100, v => fmt.n(v)], ['alertas', 'Alertas por 1.000 usuarios y día', 1, 20, .5, v => fmt.n(v, 1)], ['minAlerta', 'Minutos por alerta (revisión + llamada)', 4, 30, 1, v => v + ' min'], ['bienvenida', 'Llamadas de seguimiento al día', 0, 120, 5, v => v], ['ocup', 'Ocupación objetivo del equipo', 50, 90, 5, v => v + ' %'], ['plantilla', 'Plantilla actual (personas)', 2, 40, 1, v => v]];
  const PROF = [.4, .3, .25, .25, .3, .5, 1, 1.6, 1.9, 1.8, 1.6, 1.5, 1.4, 1.3, 1.2, 1.3, 1.5, 1.6, 1.7, 1.6, 1.3, 1, .7, .5];
  reg('coo-capacidad', 'COO', 'Capacidad y turnos del equipo de bienestar', 'Capacidad y turnos', function render() {
    if (!cap.usuarios) cap.usuarios = 2380;
    const pf = PROF.reduce((a, b) => a + b, 0);
    const minDia = cap.usuarios / 1000 * cap.alertas * cap.minAlerta + cap.bienvenida * 10;
    const perHour = PROF.map(p => minDia * p / pf / 60 / (cap.ocup / 100)); // personas necesarias en cada hora
    const turns = [['Noche (0–8 h)', 0, 8], ['Mañana (8–16 h)', 8, 16], ['Tarde (16–24 h)', 16, 24]].map(([n, a, b]) => ({ n, need: Math.max(1, Math.ceil(Math.max(...perHour.slice(a, b)))) }));
    const fte = turns.reduce((a, t) => a + t.need, 0) * 7 / 5 * 1.12; // 7 días, 5 jornadas por persona, 12 % absentismo/vacaciones
    const coste = Math.ceil(fte) * 2300 * 1.32;
    const PR = window.PRES; const c = PR.calc();
    const presM = (c.rows.find(r => /bienestar/i.test(r.p.concepto) && r.p.metodo === 'mensual') || { m: [0] }).m[MES - 1];
    const days = ['L', 'M', 'X', 'J', 'V', 'S', 'D'], dayW = [1, .95, .95, 1, 1.05, 1.15, 1.25];
    const maxH = Math.max(...perHour) * 1.25;
    sec('coo-capacidad').innerHTML = `<div class="kpi-grid k4">${K('Plantilla necesaria', fmt.n(Math.ceil(fte)) + ' personas', `${turns.map(t => t.need).join(' + ')} por turno · 24/7`)}${K('Plantilla actual', cap.plantilla, Math.ceil(fte) > cap.plantilla ? `faltan ${Math.ceil(fte) - cap.plantilla}` : 'suficiente', Math.ceil(fte) > cap.plantilla, Math.ceil(fte) <= cap.plantilla)}${K('Coste de personal necesario', fmt.eur(coste) + '/mes', `presupuesto del mes ${MES}: ${fmt.eur(Math.round(presM))}`, coste > presM * 1.05)}${K('Carga diaria', fmt.n(minDia / 60, 1) + ' h', `${fmt.n(cap.usuarios / 1000 * cap.alertas, 0)} alertas/día`)}</div>
      <div class="sim">
        <div class="panel sim-ctrl"><div class="p-h"><b>Hipótesis</b><span>dimensionamiento</span></div>${sliders(CDEF, cap, 'capSl')}<p class="note">Plantilla = personas por turno × 7 días ÷ 5 jornadas × 1,12 (vacaciones y bajas). Coste: 2.300 € brutos + 32 % de Seguridad Social.</p></div>
        <div>
          ${P('Mapa de carga semanal', 'personas necesarias por hora y día', `<div class="heat7">${days.map((d, di) => `<div class="hr"><b>${d}</b>${perHour.map((v, h) => { const x = v * dayW[di] / maxH; return `<i style="background:rgba(255,122,92,${(.08 + x * .9).toFixed(2)})" title="${d} ${h}:00 · ${fmt.n(v * dayW[di], 1)} personas"></i>`; }).join('')}</div>`).join('')}<div class="hr hx"><b></b>${perHour.map((_, h) => `<i>${h % 3 === 0 ? h : ''}</i>`).join('')}</div></div>`)}
          ${P('Necesidad por hora frente a cobertura de turnos', '', '<canvas id="chCap" height="120"></canvas>')}
        </div>
      </div>`;
    mkChart('chCap', 'bar', { labels: perHour.map((_, h) => h + ' h'), datasets: [{ label: 'Necesidad', data: perHour.map(v => +v.toFixed(2)), backgroundColor: 'rgba(255,122,92,.75)', borderRadius: 3 }, { type: 'line', label: 'Personas en turno', data: perHour.map((_, h) => turns[h < 8 ? 0 : h < 16 ? 1 : 2].need), borderColor: '#8fb39a', stepped: true, pointRadius: 0 }] }, { plugins: { legend: { position: 'bottom', labels: { boxWidth: 10 } } } });
    bindSliders('capSl', CDEF, cap, () => { clearTimeout(render.t); render.t = setTimeout(render, 120); });
  });

  /* =====================================================================
     CTO · Tecnología
     ===================================================================== */
  let thr = 0.6;
  reg('cto-plataforma', 'CTO', 'Plataforma e IA', 'Plataforma e IA', function render() {
    const r = rnd('lat');
    const lat = Array.from({ length: 30 }, (_, i) => 700 + r() * 220 + (i === 17 ? 380 : 0));
    // Detección de riesgo: 1.000 conversaciones, 60 con riesgo real. El umbral cambia precisión y sensibilidad
    const sens = 1 / (1 + Math.exp((thr - .78) * 12)), fpr = 1 / (1 + Math.exp((thr - .42) * 11));
    const TP = Math.round(60 * sens), FN = 60 - TP, FP = Math.round(940 * fpr * .25), TN = 940 - FP;
    const prec = TP / Math.max(1, TP + FP), falsas = FP / Math.max(1, TP + FP) * 100;
    const PR = window.PRES; const c = PR.calc();
    const iaP = (c.rows.find(x => /IA, nube/i.test(x.p.concepto)) || { p: { v: [2, 2, 2] } }).p.v[1];
    const iaR = 1.84;
    sec('cto-plataforma').innerHTML = `<div class="kpi-grid k4">${K('Disponibilidad (30 días)', '99,95 %', 'meta ≥ 99,9 % · 21 min de caída', false, true)}${K('Latencia p95 de la voz', fmt.n(Math.max(...lat) * .92, 0) + ' ms', 'meta < 900 ms (conversación natural)', Math.max(...lat) * .92 > 900)}${K('Coste de IA por usuario', fmt.eur(iaR, 2) + '/mes', `presupuesto ${fmt.eur(iaP, 2)} · ${fmt.n((iaR / iaP - 1) * 100, 1)} %`, iaR > iaP, iaR <= iaP)}${K('Proveedores de IA', '2 activos', 'principal + respaldo con conmutación < 3 s (P5)', false, true)}</div>
      <div class="two-col">
        ${P('Detector de riesgo: umbral de alerta', 'mueve el umbral y mira el equilibrio', `<div class="sl"><label>Umbral de confianza<output>${fmt.n(thr, 2)}</output></label><input type="range" id="thr" min="0.2" max="0.95" step="0.05" value="${thr}"></div>
          <div class="cm"><div></div><b>Riesgo real</b><b>Sin riesgo</b><b>Alerta</b><div class="tp">${TP}<small>aciertos</small></div><div class="fp">${FP}<small>falsas alarmas</small></div><b>Sin alerta</b><div class="fn">${FN}<small>casos perdidos</small></div><div class="tn">${TN}<small>correctos</small></div></div>
          <p class="note">Sensibilidad <b>${fmt.n(sens * 100, 0)} %</b> · precisión <b>${fmt.n(prec * 100, 0)} %</b> · falsas alarmas <b class="${falsas > 10 ? 'neg' : 'pos'}">${fmt.n(falsas, 1)} %</b> (meta &lt; 10 %). ${FN > 6 ? '⚠ Demasiados casos de riesgo sin detectar: baja el umbral.' : falsas > 10 ? '⚠ Demasiadas falsas alarmas: cansan a las familias.' : '✓ Equilibrio adecuado.'}</p>`)}
        ${P('Latencia p95 diaria', 'ms · últimos 30 días', '<canvas id="chLat" height="190"></canvas>')}
      </div>`;
    mkChart('chLat', 'line', { labels: lat.map((_, i) => 'D' + (i + 1)), datasets: [{ label: 'p95', data: lat.map(Math.round), borderColor: '#6aa9ff', tension: .3, fill: true, backgroundColor: 'rgba(106,169,255,.1)', pointRadius: 2 }, { label: 'Meta 900 ms', data: lat.map(() => 900), borderColor: '#e5484d', borderDash: [4, 4], pointRadius: 0 }] }, { plugins: { legend: { position: 'bottom', labels: { boxWidth: 10 } } } });
    $('#thr').addEventListener('input', e => { thr = +e.target.value; clearTimeout(render.t); render.t = setTimeout(render, 60); });
  });

  const RM0 = [
    { id: 'k1', t: 'Voz neuronal con emociones', col: 'hecho', obj: 'C2', pts: 8, q: 'T1' }, { id: 'k2', t: 'Doble proveedor de IA', col: 'hecho', obj: 'P5', pts: 13, q: 'T1' },
    { id: 'k3', t: 'Detección temprana de soledad v2', col: 'curso', obj: 'P1', pts: 21, q: 'T2' }, { id: 'k4', t: 'Resumen semanal para familias', col: 'curso', obj: 'C3', pts: 5, q: 'T2' },
    { id: 'k5', t: 'Panel municipal de impacto', col: 'curso', obj: 'F2', pts: 13, q: 'T2' }, { id: 'k6', t: 'Recordatorios de medicación con foto', col: 'pend', obj: 'C2', pts: 8, q: 'T3' },
    { id: 'k7', t: 'Modo sin conexión del altavoz', col: 'pend', obj: 'P5', pts: 13, q: 'T3' }, { id: 'k8', t: 'Integración con teleasistencia pública', col: 'pend', obj: 'F2', pts: 21, q: 'T4' }
  ];
  reg('cto-roadmap', 'CTO', 'Hoja de ruta de producto', 'Hoja de ruta', function render() {
    const R = LS.get('va.roadmap', RM0);
    const COLS = [['pend', 'Pendiente'], ['curso', 'En curso'], ['hecho', 'Hecho']];
    const pts = (k) => R.filter(x => x.col === k).reduce((a, x) => a + x.pts, 0);
    sec('cto-roadmap').innerHTML = `<div class="kpi-grid k4">${K('Puntos entregados', pts('hecho'), 'trimestres T1–T2')}${K('En curso', pts('curso') + ' pts', R.filter(x => x.col === 'curso').length + ' iniciativas')}${K('Pendiente', pts('pend') + ' pts', 'backlog priorizado')}${K('Avance', fmt.n(pts('hecho') / Math.max(1, pts('hecho') + pts('curso') + pts('pend')) * 100, 0) + ' %', 'de la hoja de ruta anual')}</div>
      <div class="kanban">${COLS.map(([k, l]) => `<div class="kb-col"><h4>${l} <span>${R.filter(x => x.col === k).length}</span></h4>${R.filter(x => x.col === k).map(x => `<div class="kb-card"><b>${esc(x.t)}</b><small>${x.q} · ${x.pts} pts · objetivo <em>${x.obj}</em></small><div class="kb-act">${k !== 'pend' ? `<button data-mv="${x.id}" data-d="-1">←</button>` : ''}${k !== 'hecho' ? `<button data-mv="${x.id}" data-d="1">→</button>` : ''}<button data-rmdel="${x.id}">✕</button></div></div>`).join('')}</div>`).join('')}</div>
      <form class="add-risk" id="addRm"><input name="t" required placeholder="Nueva funcionalidad"><select name="obj">${MAP.map(o => `<option>${o.id}</option>`).join('')}</select><select name="q">${['T1', 'T2', 'T3', 'T4'].map(q => `<option>${q}</option>`).join('')}</select><input name="pts" type="number" min="1" max="40" value="8" aria-label="Puntos"><button class="btn sm">Añadir al backlog</button></form>
      ${tip('Cada funcionalidad se vincula a un objetivo del mapa estratégico: así la tecnología trabaja para la estrategia.')}`;
    const COLK = COLS.map(c2 => c2[0]);
    $$('#t-cto-roadmap [data-mv]').forEach(b => b.addEventListener('click', () => { const R2 = LS.get('va.roadmap', RM0); const x = R2.find(y => y.id === b.dataset.mv); x.col = COLK[COLK.indexOf(x.col) + +b.dataset.d]; LS.set('va.roadmap', R2); render(); }));
    $$('#t-cto-roadmap [data-rmdel]').forEach(b => b.addEventListener('click', () => { LS.set('va.roadmap', LS.get('va.roadmap', RM0).filter(y => y.id !== b.dataset.rmdel)); render(); }));
    $('#addRm').addEventListener('submit', e => { e.preventDefault(); const f = e.target, R2 = LS.get('va.roadmap', RM0); R2.push({ id: 'k' + Date.now(), t: f.elements.t.value, obj: f.elements.obj.value, q: f.elements.q.value, pts: +f.elements.pts.value || 5, col: 'pend' }); LS.set('va.roadmap', R2); render(); });
  });

  /* =====================================================================
     CMO · Marketing
     ===================================================================== */
  const CH = [['Buscadores (SEM)', 9800, 310, 520], ['Redes sociales', 8200, 190, 380], ['Farmacias y centros de salud', 4100, 140, 260], ['Prensa local y radio', 3500, 70, 150], ['Recomendación (referidos)', 600, 60, 90]];
  let alloc = null;
  reg('cmo-campanas', 'CMO', 'Campañas y retorno de la inversión', 'Campañas y ROI', function render() {
    const PR = window.PRES; const c = PR.calc();
    const mkt = Math.round(PR.sum(c.areaTot.Marketing, 12, 24) / 12);
    if (!alloc) alloc = CH.map(x => x[1] / CH.reduce((a, y) => a + y[1], 0));
    const ltv = (14 - 3.5) / .034;
    // Rendimientos decrecientes: altas = k · gasto^0,7 (k calibrado con los datos de cada canal)
    const kf = CH.map(([, g, a]) => a / Math.pow(g, .7));
    const proj = alloc.map((w, i) => kf[i] * Math.pow(Math.max(1, w * mkt), .7));
    const tot = proj.reduce((a, b) => a + b, 0);
    sec('cmo-campanas').innerHTML = `<div class="kpi-grid k4">${K('Inversión en campañas (mes 14)', fmt.eur(CH.reduce((a, x) => a + x[1], 0)), `${CH.reduce((a, x) => a + x[2], 0)} altas`)}${K('CAC medio', fmt.eur(CH.reduce((a, x) => a + x[1], 0) / CH.reduce((a, x) => a + x[2], 0)), 'meta ≤ 64 €')}${K('LTV / CAC', fmt.n(ltv / (CH.reduce((a, x) => a + x[1], 0) / CH.reduce((a, x) => a + x[2], 0)), 1) + '×', 'meta ≥ 3×', false, true)}${K('Presupuesto de marketing (año 2)', fmt.eur(mkt) + '/mes', 'pestaña 08 Presupuestos')}</div>
      <div class="panel table-wrap"><table class="cmi budget"><thead><tr><th>Canal</th><th class="num">Inversión</th><th class="num">Leads</th><th class="num">Altas</th><th class="num">CAC</th><th class="num">ROI a 12 meses</th></tr></thead><tbody>${CH.map(([n, g, a, l]) => { const roi = (a * (14 - 3.5) * 12 - g) / g * 100; return `<tr><th>${n}</th><td class="num">${fmt.eur(g)}</td><td class="num">${l}</td><td class="num">${a}</td><td class="num ${g / a > 64 ? 'neg' : 'pos'}">${fmt.eur(g / a, 1)}</td><td class="num ${roi < 0 ? 'neg' : 'pos'}">${fmt.n(roi, 0)} %</td></tr>`; }).join('')}</tbody></table></div>
      <div class="sim"><div class="panel sim-ctrl"><div class="p-h"><b>Reparto del presupuesto</b><span>${fmt.eur(mkt)}/mes</span></div>
        <div class="a-sl">${CH.map(([n], i) => `<div class="sl"><label>${n}<output>${fmt.n(alloc[i] * 100, 0)} % · ${fmt.eur(alloc[i] * mkt)}</output></label><input type="range" min="0" max="100" value="${Math.round(alloc[i] * 100)}" data-al="${i}"></div>`).join('')}</div>
        <button class="btn" id="optAl">✦ Optimizar reparto</button> <button class="btn ghost sm" id="resAl">Reparto actual</button>
        <p class="note">Modelo de rendimientos decrecientes (altas = k · gasto<sup>0,7</sup>), calibrado con los datos de cada canal.</p></div>
        <div>${P('Altas previstas por canal', `${fmt.n(tot, 0)} altas/mes · CAC ${fmt.eur(mkt / tot, 1)}`, '<canvas id="chAl" height="170"></canvas>')}</div></div>`;
    mkChart('chAl', 'bar', { labels: CH.map(x => x[0]), datasets: [{ label: 'Altas previstas', data: proj.map(v => Math.round(v)), backgroundColor: '#f2b33d', borderRadius: 3 }, { label: 'CAC (€)', type: 'line', data: proj.map((v, i) => +(alloc[i] * mkt / Math.max(.1, v)).toFixed(1)), borderColor: '#ff7a5c', yAxisID: 'y2' }] }, { plugins: { legend: { position: 'bottom', labels: { boxWidth: 10 } } }, scales: { y2: { position: 'right', grid: { display: false } } } });
    $$('[data-al]').forEach(i => i.addEventListener('change', () => { alloc[+i.dataset.al] = +i.value / 100; const s = alloc.reduce((a, b) => a + b, 0) || 1; alloc = alloc.map(v => v / s); render(); }));
    $('#optAl').addEventListener('click', () => { const steps = 200, w = CH.map(() => 0); for (let s = 0; s < steps; s++) { let best = 0, bv = -1; w.forEach((x, i) => { const gain = kf[i] * (Math.pow((x + 1 / steps) * mkt, .7) - Math.pow(Math.max(1e-9, x * mkt), .7)); if (gain > bv) { bv = gain; best = i; } }); w[best] += 1 / steps; } alloc = w; render(); });
    $('#resAl').addEventListener('click', () => { alloc = null; render(); });
  });

  reg('cmo-marca', 'CMO', 'Marca y satisfacción (NPS)', 'Marca y NPS', function render() {
    const nps = MAP.find(o => /NPS/i.test(o.kpi)) || { id: 'C2' };
    const h = VA.history(nps).map(v => Math.round(v));
    const r = rnd('nps');
    const pro = h.map(v => Math.round(55 + v / 3 + r() * 3)), det = h.map((v, i) => Math.max(3, pro[i] - v)), pas = pro.map((p, i) => 100 - p - det[i]);
    const TEMAS = [['La voz es cálida y cercana', 46, 1], ['Me quedo tranquila con las alertas', 38, 1], ['Instalación muy fácil', 27, 1], ['Recuerda cosas de mi familia', 24, 1], ['A veces no me entiende', 14, -1], ['El precio para dos personas', 9, -1], ['Quiero más juegos', 7, 0]];
    sec('cmo-marca').innerHTML = `<div class="kpi-grid k4">${K('NPS de familias', h[11], 'meta ≥ 50 (KPI C2)', h[11] < 50, h[11] >= 50)}${K('Promotores', pro[11] + ' %', 'puntúan 9–10')}${K('Detractores', det[11] + ' %', 'puntúan 0–6', det[11] > 15)}${K('Reseñas', '4,7 ★', '312 opiniones verificadas', false, true)}</div>
      <div class="two-col">${P('Evolución del NPS', 'últimos 12 meses', '<canvas id="chNps" height="190"></canvas>')}${P('Qué dicen las familias', 'temas de las encuestas (menciones)', `<ul class="temas">${TEMAS.map(([t, n, s]) => `<li><span>${t}</span><i style="width:${n * 2}%;background:${s > 0 ? '#8fb39a' : s < 0 ? '#ff7a5c' : '#f2b33d'}"></i><b>${n}</b></li>`).join('')}</ul>`)}</div>
      ${P('Notoriedad y presencia', 'cuota de conversación en medios y redes (Aragón)', '<canvas id="chSov" height="90"></canvas>')}
      ${tip('Los comentarios se analizan agregados y de forma anónima; nunca se usan conversaciones de las personas mayores.')}`;
    mkChart('chNps', 'bar', { labels: h.map((_, i) => 'M' + (MES - 11 + i)), datasets: [{ label: 'Promotores', data: pro, backgroundColor: '#8fb39a', stack: 's' }, { label: 'Pasivos', data: pas, backgroundColor: 'rgba(233,228,218,.25)', stack: 's' }, { label: 'Detractores', data: det, backgroundColor: '#ff7a5c', stack: 's' }, { type: 'line', label: 'NPS', data: h, borderColor: '#6aa9ff', yAxisID: 'y2', tension: .3 }] }, { plugins: { legend: { position: 'bottom', labels: { boxWidth: 10 } } }, scales: { x: { stacked: true }, y: { stacked: true, max: 100 }, y2: { position: 'right', grid: { display: false } } } });
    mkChart('chSov', 'bar', { labels: ['Cuota de conversación'], datasets: [['VozAmiga', 31, '#ff7a5c'], ['Teleasistencia tradicional', 38, '#6aa9ff'], ['Asistentes de voz genéricos', 22, '#b38cff'], ['Otros', 9, 'rgba(233,228,218,.3)']].map(([l, v, cl]) => ({ label: l, data: [v], backgroundColor: cl, stack: 's' })) }, { indexAxis: 'y', plugins: { legend: { position: 'bottom', labels: { boxWidth: 10 } } }, scales: { x: { stacked: true, max: 100 }, y: { stacked: true, display: false } } });
  });

  /* =====================================================================
     DIRECCIÓN COMERCIAL
     ===================================================================== */
  const STG = [['contacto', 'Contacto', 10], ['demo', 'Demo', 25], ['piloto', 'Piloto', 50], ['propuesta', 'Propuesta', 70], ['convenio', 'Convenio firmado', 100]];
  const OPP0 = [['Zaragoza', 1200, 'piloto'], ['Huesca', 300, 'propuesta'], ['Teruel', 180, 'demo'], ['Calatayud', 120, 'convenio'], ['Ejea de los Caballeros', 90, 'contacto'], ['Barbastro', 110, 'demo'], ['Logroño', 450, 'contacto'], ['Pamplona', 600, 'demo'], ['Utebo', 80, 'propuesta']].map(([m, u, s], i) => ({ id: 'o' + i, m, u, s }));
  reg('com-pipeline', 'DCOM', 'Pipeline institucional (ayuntamientos)', 'Pipeline institucional', function render() {
    const O = LS.get('va.pipeline', OPP0);
    const val = (o) => o.u * 6 * 12, prob = (o) => STG.find(s => s[0] === o.s)[2];
    const tot = O.reduce((a, o) => a + val(o), 0), pond = O.reduce((a, o) => a + val(o) * prob(o) / 100, 0);
    const conv = O.filter(o => o.s === 'convenio').length;
    sec('com-pipeline').innerHTML = `<div class="kpi-grid k4">${K('Pipeline total', fmt.k(tot) + '/año', `${O.length} municipios · ${fmt.n(O.reduce((a, o) => a + o.u, 0))} usuarios`)}${K('Pipeline ponderado', fmt.k(pond) + '/año', 'valor × probabilidad de la etapa')}${K('Convenios firmados', `${conv} / 5`, 'meta del CMI (F2)', conv < 5)}${K('Ticket medio', fmt.eur(tot / Math.max(1, O.length)), '6 €/usuario/mes (plan Institucional)')}</div>
      <div class="kanban k5">${STG.map(([k, l, p]) => { const os = O.filter(o => o.s === k); return `<div class="kb-col"><h4>${l} <span>${p} %</span></h4><small class="kb-sum">${fmt.k(os.reduce((a, o) => a + val(o), 0))}</small>${os.map(o => `<div class="kb-card"><b>${esc(o.m)}</b><small>${fmt.n(o.u)} usuarios · ${fmt.k(val(o))}/año</small><div class="kb-act">${k !== 'contacto' ? `<button data-st="${o.id}" data-d="-1">←</button>` : ''}${k !== 'convenio' ? `<button data-st="${o.id}" data-d="1">→</button>` : ''}<button data-odel="${o.id}">✕</button></div></div>`).join('')}</div>`; }).join('')}</div>
      <form class="add-risk" id="addOpp"><input name="m" required placeholder="Municipio o entidad"><input name="u" type="number" min="10" value="100" aria-label="Usuarios"><button class="btn sm">Añadir oportunidad</button></form>`;
    const K2 = STG.map(s => s[0]);
    $$('#t-com-pipeline [data-st]').forEach(b => b.addEventListener('click', () => { const O2 = LS.get('va.pipeline', OPP0); const o = O2.find(x => x.id === b.dataset.st); o.s = K2[K2.indexOf(o.s) + +b.dataset.d]; LS.set('va.pipeline', O2); render(); }));
    $$('#t-com-pipeline [data-odel]').forEach(b => b.addEventListener('click', () => { LS.set('va.pipeline', LS.get('va.pipeline', OPP0).filter(x => x.id !== b.dataset.odel)); render(); }));
    $('#addOpp').addEventListener('submit', e => { e.preventDefault(); const O2 = LS.get('va.pipeline', OPP0); O2.push({ id: 'o' + Date.now(), m: e.target.elements.m.value, u: +e.target.elements.u.value || 100, s: 'contacto' }); LS.set('va.pipeline', O2); render(); });
  });

  const com = { base: 8, acel: 1.5, cuota: 100 };
  reg('com-prevision', 'DCOM', 'Previsión de ventas y comisiones', 'Previsión y comisiones', function render() {
    const PR = window.PRES; const c = PR.calc();
    const SELL = [['Ana · Farmacias', 46, 40], ['Jorge · Online', 118, 110], ['Lucía · Institucional', 31, 35], ['Equipo de referidos', 22, 20]];
    const r = rnd('fc');
    const hist = Array.from({ length: 6 }, (_, i) => Math.round(c.altas[MES - 6 + i] * (.92 + r() * .14)));
    const fc = [1, 2, 3].map(k => Math.round(c.altas[MES - 1 + k] * (.97 + r() * .06)));
    const tramos = (pct) => pct < 80 ? 0 : pct <= 100 ? com.base : com.base * com.acel;
    sec('com-prevision').innerHTML = `<div class="kpi-grid k4">${K('Altas del mes', SELL.reduce((a, s) => a + s[1], 0), `cuota ${SELL.reduce((a, s) => a + s[2], 0)}`)}${K('Cumplimiento de cuota', fmt.n(SELL.reduce((a, s) => a + s[1], 0) / SELL.reduce((a, s) => a + s[2], 0) * 100, 0) + ' %', 'equipo comercial', false, true)}${K('Previsión próximo trimestre', fmt.n(fc.reduce((a, b) => a + b, 0)) + ' altas', fc.join(' · '))}${K('Comisiones del mes', fmt.eur(Math.round(SELL.reduce((a, s) => a + s[1] * 14 * tramos(s[1] / s[2] * 100) / 100 * 12, 0))), 'sobre el valor anual de cada alta')}</div>
      <div class="two-col">${P('Altas: real y previsión', 'histórico 6 meses + 3 de previsión (presupuesto ajustado)', '<canvas id="chFc" height="190"></canvas>')}
        ${P('Plan de comisiones', 'tramos', `<div class="a-sl" id="comSl">${[['base', 'Comisión base (80–100 % de cuota)', 2, 15, .5, v => fmt.n(v, 1) + ' %'], ['acel', 'Acelerador por encima del 100 %', 1, 3, .1, v => '×' + fmt.n(v, 1)]].map(([k, l, a, b, s, f]) => `<div class="sl"><label>${l}<output>${f(com[k])}</output></label><input type="range" data-k="${k}" min="${a}" max="${b}" step="${s}" value="${com[k]}"></div>`).join('')}</div>
          <table class="cmi budget"><thead><tr><th>Comercial</th><th class="num">Altas</th><th class="num">Cuota</th><th class="num">%</th><th class="num">Comisión</th></tr></thead><tbody>${SELL.map(([n, a, q]) => { const p = a / q * 100; return `<tr><th>${n}</th><td class="num">${a}</td><td class="num">${q}</td><td class="num ${p >= 100 ? 'pos' : p < 80 ? 'neg' : ''}">${fmt.n(p, 0)} %</td><td class="num">${fmt.eur(Math.round(a * 14 * 12 * tramos(p) / 100))}</td></tr>`; }).join('')}</tbody></table>`)}</div>`;
    mkChart('chFc', 'bar', { labels: [...hist.map((_, i) => 'M' + (MES - 5 + i)), ...fc.map((_, i) => 'M' + (MES + 1 + i))], datasets: [{ label: 'Real', data: [...hist, null, null, null], backgroundColor: '#ff7a5c', borderRadius: 3 }, { label: 'Previsión', data: [null, null, null, null, null, null, ...fc], backgroundColor: 'rgba(255,122,92,.35)', borderColor: '#ff7a5c', borderWidth: 1, borderDash: [3, 3], borderRadius: 3 }, { type: 'line', label: 'Presupuesto', data: [...hist.map((_, i) => Math.round(c.altas[MES - 6 + i])), ...fc.map((_, i) => Math.round(c.altas[MES + i]))], borderColor: '#6aa9ff', pointRadius: 2 }] }, { plugins: { legend: { position: 'bottom', labels: { boxWidth: 10 } } } });
    $$('#comSl input').forEach(i => i.addEventListener('change', () => { com[i.dataset.k] = +i.value; render(); }));
  });

  /* =====================================================================
     CSO · Estrategia
     ===================================================================== */
  let sens = 10;
  reg('cso-sensibilidad', 'CSO', 'Escenarios y sensibilidad', 'Sensibilidad', function render() {
    const base = JSON.parse(JSON.stringify(sim()));
    const res3 = (o) => VA.finance(o).years[2].resultado;
    const r0 = res3(base);
    const vars = [['Usuarios', o => { o.usuarios = o.usuarios.map(u => u * (1 + sens / 100)); }, o => { o.usuarios = o.usuarios.map(u => u * (1 - sens / 100)); }], ['Ingreso medio', o => { o.ingresoMedio *= 1 + sens / 100; }, o => { o.ingresoMedio *= 1 - sens / 100; }], ['Coste variable', o => { o.costeVariable *= 1 - sens / 100; }, o => { o.costeVariable *= 1 + sens / 100; }], ['Costes fijos', o => { o.fijos = o.fijos.map(f => f * (1 - sens / 100)); }, o => { o.fijos = o.fijos.map(f => f * (1 + sens / 100)); }]];
    const T = vars.map(([n, up, dn]) => { const a = JSON.parse(JSON.stringify(base)), b = JSON.parse(JSON.stringify(base)); up(a); dn(b); return { n, up: res3(a) - r0, dn: res3(b) - r0 }; }).sort((x, y) => (Math.abs(y.up) + Math.abs(y.dn)) - (Math.abs(x.up) + Math.abs(x.dn)));
    const U = [6000, 8000, 10000, 12000, 16000], PZ = [10, 12, 14, 16, 18];
    const grid = PZ.map(p => U.map(u => { const o = JSON.parse(JSON.stringify(base)); o.usuarios = [o.usuarios[0], o.usuarios[1], u]; o.ingresoMedio = p; return res3(o); }));
    const mx = Math.max(...grid.flat().map(Math.abs));
    sec('cso-sensibilidad').innerHTML = `<div class="filters"><label class="tol">Variación de cada hipótesis <input type="range" id="sens" min="5" max="30" step="5" value="${sens}"><b>±${sens} %</b></label><span class="note" style="margin:0">Resultado del año 3 con las hipótesis del simulador: <b>${fmt.k(r0)}</b></span></div>
      <div class="two-col">${P('Diagrama de tornado', 'impacto en el resultado del año 3', '<canvas id="chTor" height="190"></canvas>')}
        ${P('Matriz de escenarios', 'resultado del año 3 · usuarios × ingreso medio', `<table class="cmi budget heatm"><thead><tr><th>€/usuario ↓ · usuarios →</th>${U.map(u => `<th class="num">${fmt.n(u)}</th>`).join('')}</tr></thead><tbody>${grid.map((row, i) => `<tr><th>${PZ[i]} €</th>${row.map(v => `<td class="num" style="background:${v < 0 ? `rgba(229,72,77,${(Math.abs(v) / mx * .7 + .1).toFixed(2)})` : `rgba(63,166,107,${(v / mx * .7 + .1).toFixed(2)})`}">${fmt.k(v)}</td>`).join('')}</tr>`).join('')}</tbody></table>`)}</div>
      ${tip(`La variable más sensible es <b>${T[0].n.toLowerCase()}</b>: un ${sens} % de error en esa hipótesis mueve el resultado ${fmt.k(Math.max(Math.abs(T[0].up), Math.abs(T[0].dn)))}. Es la que más hay que vigilar en el CMI.`)}`;
    mkChart('chTor', 'bar', { labels: T.map(t => t.n), datasets: [{ label: `Favorable (±${sens} %)`, data: T.map(t => Math.round(t.up)), backgroundColor: '#3fa66b', borderRadius: 3 }, { label: 'Desfavorable', data: T.map(t => Math.round(t.dn)), backgroundColor: '#e5484d', borderRadius: 3 }] }, { indexAxis: 'y', plugins: { legend: { position: 'bottom', labels: { boxWidth: 10 } } }, scales: { x: { stacked: true, ticks: { callback: v => fmt.n(v / 1000) + 'k' } }, y: { stacked: true } } });
    $('#sens').addEventListener('change', e => { sens = +e.target.value; render(); });
  });

  reg('cso-competencia', 'CSO', 'Competencia y posicionamiento', 'Competencia', function render() {
    const C = [['VozAmiga', 16.5, 9, 6, '#ff7a5c'], ['Teleasistencia tradicional', 22, 3, 40, '#6aa9ff'], ['Asistente de voz genérico', 4, 4, 25, '#b38cff'], ['Cuidador por horas', 180, 9.5, 20, '#8fb39a'], ['Apps de seguimiento familiar', 8, 2.5, 9, '#f2b33d']];
    const F5 = [['Rivalidad entre competidores', 3], ['Amenaza de nuevos entrantes', 4], ['Productos sustitutivos', 3], ['Poder de los clientes', 2], ['Poder de los proveedores (IA)', 4]];
    sec('cso-competencia').innerHTML = `<div class="two-col">${P('Mapa de posicionamiento', 'precio (€/mes, escala log) × nivel de compañía · tamaño = cuota', '<canvas id="chPos" height="220"></canvas>')}${P('Cinco fuerzas de Porter', 'intensidad 1–5', '<canvas id="chPorter" height="220"></canvas>')}</div>
      <div class="panel table-wrap"><table class="cmi budget"><thead><tr><th>Alternativa</th><th class="num">Precio/mes</th><th>Compañía diaria</th><th>Detección temprana</th><th>Equipo humano 24/7</th><th>Sin pantallas</th></tr></thead><tbody>${[['VozAmiga', '16,5 €', '✓', '✓', '✓', '✓'], ['Teleasistencia tradicional', '~22 €', '—', '—', '✓', '✓'], ['Asistente de voz genérico', '~4 €', 'parcial', '—', '—', '✓'], ['Cuidador por horas', '>150 €', '✓', 'parcial', '—', '✓'], ['Apps de seguimiento familiar', '~8 €', '—', 'parcial', '—', '—']].map(r => `<tr>${r.map((x, i) => i ? `<td class="${x === '✓' ? 'pos' : x === '—' ? 'muted' : ''}">${x}</td>` : `<th>${x}</th>`).join('')}</tr>`).join('')}</tbody></table></div>
      ${tip('Propuesta de valor: intimidad con el cliente. VozAmiga es la única opción asequible que combina compañía diaria, detección temprana y personas reales detrás de cada alerta.')}`;
    mkChart('chPos', 'bubble', { datasets: C.map(([n, p, l, s, cl]) => ({ label: n, data: [{ x: p, y: l, r: 6 + s / 2.5 }], backgroundColor: cl + 'aa', borderColor: cl })) }, { plugins: { legend: { position: 'bottom', labels: { boxWidth: 10 } }, tooltip: { callbacks: { label: x => `${x.dataset.label}: ${x.raw.x} €/mes · compañía ${x.raw.y}/10` } } }, scales: { x: { type: 'logarithmic', min: 2, max: 300, title: { display: true, text: '€/mes' } }, y: { min: 0, max: 11, title: { display: true, text: 'compañía y cuidado' } } } });
    mkChart('chPorter', 'radar', { labels: F5.map(f => f[0]), datasets: [{ label: 'Intensidad', data: F5.map(f => f[1]), borderColor: '#ff7a5c', backgroundColor: 'rgba(255,122,92,.25)', pointBackgroundColor: '#ff7a5c' }] }, { plugins: { legend: { display: false } }, scales: { r: { min: 0, max: 5, ticks: { display: false }, grid: { color: 'rgba(251,243,230,.1)' }, angleLines: { color: 'rgba(251,243,230,.1)' }, pointLabels: { color: 'rgba(233,228,218,.8)', font: { size: 11 } } } } });
  });
});
