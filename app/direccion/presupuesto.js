/* VozAmiga · Dirección · 08 PRESUPUESTOS
   Presupuesto maestro editable a 36 meses, por centros de responsabilidad:
   partidas → cuenta de resultados presupuestada → tesorería → objetivos presupuestarios,
   con circuito de aprobación (borrador → revisión → validado por Control de Gestión → aprobado por CFO/CEO)
   y versiones comparables. Todo se guarda en este navegador (localStorage). */
(window.DIR_MODS = window.DIR_MODS || []).push(function (D) {
  'use strict';
  const { $, $$, fmt, LS, mkChart, PROJECT, ROLE_NAMES } = D;
  const KEY = 'va.pres.v2';
  const M = 36;
  const AREAS = ['Comercial', 'Marketing', 'Operaciones', 'Tecnología', 'Estructura', 'Finanzas'];
  const AREA_ROLE = { Comercial: 'DCOM', Marketing: 'CMO', Operaciones: 'COO', 'Tecnología': 'CTO', Estructura: 'CEO', Finanzas: 'CFO' };
  const AREA_COL = { Comercial: '#ff7a5c', Marketing: '#f2b33d', Operaciones: '#8fb39a', 'Tecnología': '#6aa9ff', Estructura: '#b38cff', Finanzas: '#d9d2c5' };
  const TIPOS = { ingreso: 'Ingreso', gasto: 'Gasto de explotación', financiero: 'Gasto financiero', inversion: 'Inversión', financiacion: 'Financiación' };
  const METODOS = { mensual: 'Importe fijo al mes', anual: 'Importe anual (÷12)', usuario: '€ por usuario activo/mes', alta: '€ por alta nueva', ventas: '% sobre ventas', puntual: 'Importe único (un mes)', modelo: 'Ventas del modelo' };
  const UNIDAD = { mensual: '€/mes', anual: '€/año', usuario: '€/usuario·mes', alta: '€/alta', ventas: '% ventas', puntual: '€', modelo: 'modelo' };
  const MET_POR_TIPO = { ingreso: ['mensual', 'anual', 'usuario', 'alta', 'puntual'], gasto: ['mensual', 'anual', 'usuario', 'alta', 'ventas', 'puntual'], financiero: ['mensual', 'anual', 'puntual'], inversion: ['puntual'], financiacion: ['puntual'] };
  const VARIABLES = ['usuario', 'alta', 'ventas'];
  const MIX = [['Familia', 0.72, 19.99], ['Básico', 0.20, 9.99], ['Institucional', 0.08, 6 * 1.21]]; // precio con IVA
  const IS = 0.25; // impuesto sobre sociedades
  const ESTADOS = [['borrador', 'Borrador'], ['revision', 'En revisión'], ['revisado', 'Validado por Control de Gestión'], ['aprobado', 'Aprobado']];
  const esc = (t) => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  let seq = 0; const nid = (p = 'p') => p + Date.now().toString(36) + (seq++).toString(36);

  /* ================= Datos iniciales (cuadran con la previsión del CFO) ================= */
  function seed() {
    const P = (tipo, area, concepto, metodo, v, extra = {}) => Object.assign({ id: nid(), tipo, area, concepto, metodo, v, desde: 1, hasta: 36, plazo: 0, resp: AREA_ROLE[area], nota: '' }, extra);
    const invArea = (c) => /Marketing/.test(c) ? 'Marketing' : /altavoces/.test(c) ? 'Operaciones' : /Legal|Equipos/.test(c) ? 'Estructura' : 'Tecnología';
    const partidas = [
      ...MIX.map(([n], j) => P('ingreso', 'Comercial', `Ventas plan ${n}`, 'modelo', [0, 0, 0], { plan: j, bloqueada: true, nota: 'Usuarios y precio medio del simulador financiero' })),
      P('gasto', 'Tecnología', 'IA, nube y conectividad por usuario', 'usuario', [2, 2, 2]),
      P('gasto', 'Operaciones', 'Atención y soporte por usuario', 'usuario', [1.5, 1.5, 1.5]),
      P('gasto', 'Operaciones', 'Personal · equipo de bienestar 24/7', 'mensual', [8000, 10500, 15000]),
      P('gasto', 'Tecnología', 'Personal · desarrollo e IA', 'mensual', [5000, 7000, 10000]),
      P('gasto', 'Comercial', 'Personal · comercial e institucional', 'mensual', [2500, 3500, 5000]),
      P('gasto', 'Estructura', 'Personal · dirección y administración', 'mensual', [2500, 3000, 4000]),
      P('gasto', 'Tecnología', 'Servidores y licencias de IA', 'mensual', [3000, 4000, 6000]),
      P('gasto', 'Marketing', 'Marketing digital y campañas', 'mensual', [3000, 4000, 6000]),
      P('gasto', 'Estructura', 'Oficina y suministros', 'mensual', [1500, 1500, 2000]),
      P('gasto', 'Estructura', 'Seguros, asesoría y otros', 'mensual', [1500, 1500, 2000]),
      ...PROJECT.inversion.map(([c, v]) => P('inversion', invArea(c), c, 'puntual', [v, 0, 0], { desde: 1, hasta: 1, vida: /Marketing/.test(c) ? 3 : 5 })),
      ...PROJECT.financiacion.map(([c, v]) => P('financiacion', 'Finanzas', c, 'puntual', [v, 0, 0], { desde: 1, hasta: 1 })),
      P('financiero', 'Finanzas', 'Intereses del préstamo ENISA', 'mensual', [450, 400, 300], { nota: '135.000 € al ~4 % anual' })
    ];
    const O = (nombre, metrica, periodo, op, meta, resp) => ({ id: nid('o'), nombre, metrica, periodo, op, meta, resp });
    const objetivos = [
      O('Ventas del año 1 del plan del CFO', 'ventas', 'A1', '>=', 168000, 'DCOM'),
      O('Margen de contribución mínimo', 'margenPct', 'A1', '>=', 70, 'CFO'),
      O('EBITDA positivo en el año 2', 'ebitda', 'A2', '>=', 0, 'CEO'),
      O('Marketing ≤ 12 % de las ventas', 'areaPct:Marketing', 'A2', '<=', 12, 'CMO'),
      O('Coste completo por usuario y mes', 'costeUsuario', 'A3', '<=', 10, 'COO'),
      O('La caja nunca en negativo', 'cajaMin', 'T', '>=', 0, 'CFO')
    ];
    return { nombre: 'Presupuesto 2026–2028', version: 1, estado: 'borrador', partidas, objetivos, historial: [{ ts: Date.now(), por: 'Sistema', txt: 'Presupuesto inicial creado con las cifras del plan del CFO' }], versiones: [] };
  }
  let state = LS.get(KEY, null) || seed();
  const save = () => LS.set(KEY, state);
  const log = (txt) => { state.historial.unshift({ ts: Date.now(), por: D.role(), txt }); state.historial = state.historial.slice(0, 60); };

  /* ================= Motor de cálculo ================= */
  const range = (per) => per === 'A1' ? [0, 12] : per === 'A2' ? [12, 24] : per === 'A3' ? [24, 36] : [0, 36];
  const sum = (arr, a = 0, b = arr.length) => { let s = 0; for (let i = a; i < b; i++) s += arr[i]; return s; };
  const zeros = () => new Array(M).fill(0);
  const shift = (arr, d) => arr.map((_, i) => i - d >= 0 ? arr[i - d] : 0);

  function calc(st = state) {
    const sim = D.sim();
    const f = VA.finance(JSON.parse(JSON.stringify(sim)));
    const base = MIX.reduce((a, [, w, p]) => a + w * p / 1.21, 0), kk = sim.ingresoMedio / base;
    const um = f.months.map(m => m.usuariosMedios), uEnd = f.months.map(m => m.usuarios);
    const altas = uEnd.map((u, i) => Math.max(0, u - (i ? uEnd[i - 1] : 0)));
    const planV = (j, i) => um[i] * MIX[j][1] * MIX[j][2] / 1.21 * kk;
    const rows = st.partidas.map(p => ({ p, m: zeros() }));
    const val = (p, i, ingTot) => {
      const mth = i + 1, y = Math.floor(i / 12), v = +(p.v[y] || 0);
      if (p.metodo === 'puntual') return mth === +p.desde ? +(p.v[0] || 0) : 0;
      if (mth < +p.desde || mth > +p.hasta) return 0;
      switch (p.metodo) {
        case 'modelo': return planV(p.plan, i);
        case 'mensual': return v;
        case 'anual': return v / 12;
        case 'usuario': return v * um[i];
        case 'alta': return v * altas[i];
        case 'ventas': return v / 100 * ingTot[i];
      }
      return 0;
    };
    const ing = zeros();
    rows.filter(r => r.p.tipo === 'ingreso').forEach(r => { for (let i = 0; i < M; i++) { r.m[i] = val(r.p, i); ing[i] += r.m[i]; } });
    rows.filter(r => r.p.tipo !== 'ingreso').forEach(r => { for (let i = 0; i < M; i++) r.m[i] = val(r.p, i, ing); });
    const varc = zeros(), fij = zeros(), fin = zeros(), amort = zeros(), inv = zeros(), finIn = zeros(), expInv = zeros();
    const areaFij = Object.fromEntries(AREAS.map(a => [a, zeros()])), areaTot = Object.fromEntries(AREAS.map(a => [a, zeros()]));
    rows.forEach(({ p, m }) => {
      for (let i = 0; i < M; i++) {
        const v = m[i]; if (!v) continue;
        if (p.tipo === 'gasto') {
          if (VARIABLES.includes(p.metodo)) varc[i] += v; else { fij[i] += v; areaFij[p.area][i] += v; }
          areaTot[p.area][i] += v;
        } else if (p.tipo === 'financiero') fin[i] += v;
        else if (p.tipo === 'inversion') {
          inv[i] += v;
          const vida = +p.vida || 0;
          if (vida <= 0) { expInv[i] += v; fij[i] += v; areaFij[p.area][i] += v; areaTot[p.area][i] += v; }
          else { const cuota = v / (vida * 12); for (let j = i; j < Math.min(M, i + vida * 12); j++) amort[j] += cuota; }
        } else if (p.tipo === 'financiacion') finIn[i] += v;
      }
    });
    const mc = ing.map((v, i) => v - varc[i]), ebitda = mc.map((v, i) => v - fij[i]);
    const ebit = ebitda.map((v, i) => v - amort[i]), bai = ebit.map((v, i) => v - fin[i]);
    // Impuesto anual con compensación de pérdidas de años anteriores
    let bases = 0; const tax = [0, 1, 2].map(y => { const b = sum(bai, y * 12, y * 12 + 12); bases += b; const t = bases > 0 ? Math.min(bases, Math.max(0, b)) * IS : 0; if (bases > 0) bases = 0; return t; });
    const years = [0, 1, 2].map(y => {
      const a = y * 12, b = a + 12, S = (arr) => sum(arr, a, b);
      return { ventas: S(ing), varc: S(varc), mc: S(mc), fij: S(fij), ebitda: S(ebitda), amort: S(amort), ebit: S(ebit), fin: S(fin), bai: S(bai), tax: tax[y], neto: S(bai) - tax[y], um: S(um) };
    });
    // Tesorería: cada partida se cobra/paga con su plazo; el impuesto se paga en julio del año siguiente
    const cobros = zeros(), pagos = zeros(), pagosArea = Object.fromEntries(AREAS.map(a => [a, zeros()])), pagoFin = zeros(), pagoInv = zeros(), pagoTax = zeros();
    rows.forEach(({ p, m }) => {
      const s = shift(m, +p.plazo || 0);
      for (let i = 0; i < M; i++) {
        if (!s[i]) continue;
        if (p.tipo === 'ingreso') cobros[i] += s[i];
        else if (p.tipo === 'gasto') { pagos[i] += s[i]; pagosArea[p.area][i] += s[i]; }
        else if (p.tipo === 'financiero') { pagos[i] += s[i]; pagoFin[i] += s[i]; }
        else if (p.tipo === 'inversion') { pagos[i] += s[i]; pagoInv[i] += s[i]; }
      }
    });
    tax.forEach((t, y) => { const i = (y + 1) * 12 + 6; if (t && i < M) { pagos[i] += t; pagoTax[i] += t; } });
    const saldo = zeros(), ini = zeros(); let s = 0;
    for (let i = 0; i < M; i++) { ini[i] = s; s += cobros[i] + finIn[i] - pagos[i]; saldo[i] = s; }
    let minI = 0; saldo.forEach((v, i) => { if (v < saldo[minI]) minI = i; });
    return { sim, f, um, uEnd, altas, planV, rows, ing, varc, fij, fin, amort, inv, finIn, expInv, mc, ebitda, ebit, bai, tax, years, areaFij, areaTot, cobros, pagos, pagosArea, pagoFin, pagoInv, pagoTax, ini, saldo, cajaMin: { v: saldo[minI], m: minI + 1 } };
  }

  /* ================= Objetivos presupuestarios ================= */
  const METRICAS = [
    ['ventas', 'Ventas', '€'], ['margenContrib', 'Margen de contribución', '€'], ['margenPct', 'Margen de contribución', '%'],
    ['gastosFijos', 'Costes fijos', '€'], ['gastosTot', 'Gastos de explotación', '€'], ['ebitda', 'EBITDA', '€'], ['ebitdaPct', 'EBITDA sobre ventas', '%'],
    ['neto', 'Resultado neto', '€'], ['cajaMin', 'Saldo de caja mínimo', '€'], ['costeUsuario', 'Coste completo por usuario y mes', '€'],
    ...AREAS.map(a => ['area:' + a, `Gasto de ${a}`, '€']), ...AREAS.map(a => ['areaPct:' + a, `Gasto de ${a} sobre ventas`, '%'])
  ];
  const metaInfo = (k) => METRICAS.find(m => m[0] === k) || [k, k, ''];
  const PER = { A1: 'Año 1', A2: 'Año 2', A3: 'Año 3', T: '36 meses' };
  function metric(c, key, per) {
    const [a, b] = range(per), S = (arr) => sum(arr, a, b);
    const ventas = S(c.ing);
    const [k, area] = key.split(':');
    switch (k) {
      case 'ventas': return ventas;
      case 'margenContrib': return S(c.mc);
      case 'margenPct': return ventas ? S(c.mc) / ventas * 100 : 0;
      case 'gastosFijos': return S(c.fij);
      case 'gastosTot': return S(c.fij) + S(c.varc);
      case 'ebitda': return S(c.ebitda);
      case 'ebitdaPct': return ventas ? S(c.ebitda) / ventas * 100 : 0;
      case 'neto': return per === 'T' ? c.years.reduce((x, y) => x + y.neto, 0) : c.years[+per[1] - 1].neto;
      case 'cajaMin': return Math.min(...c.saldo.slice(a, b));
      case 'costeUsuario': { const u = S(c.um); return u ? (S(c.varc) + S(c.fij) + S(c.amort) + S(c.fin)) / u : 0; }
      case 'area': return S(c.areaTot[area]);
      case 'areaPct': return ventas ? S(c.areaTot[area]) / ventas * 100 : 0;
    }
    return 0;
  }
  function evalObj(c, o) {
    const v = metric(c, o.metrica, o.periodo), unit = metaInfo(o.metrica)[2];
    const ok = o.op === '>=' ? v >= o.meta : v <= o.meta;
    const tol = Math.max(Math.abs(o.meta) * 0.05, unit === '%' ? 1 : unit === '€' && o.metrica === 'costeUsuario' ? .5 : 5000);
    const gap = o.op === '>=' ? v - o.meta : o.meta - v;
    const sem = ok ? 'verde' : -gap <= tol ? 'ambar' : 'rojo';
    return { v, ok, gap, sem, unit };
  }
  const fu = (v, unit) => unit === '%' ? fmt.n(v, 1) + ' %' : Math.abs(v) >= 10000 ? fmt.k(v) : fmt.eur(v, Math.abs(v) < 100 ? 2 : 0);

  /* ================= Permisos y circuito de aprobación ================= */
  const canEdit = (p) => !p.bloqueada && (D.isFull() || AREA_ROLE[p.area] === D.role());
  const myAreas = () => D.isFull() ? AREAS : AREAS.filter(a => AREA_ROLE[a] === D.role());
  function touched() {
    if (state.estado !== 'borrador') { log(`Cambio tras «${ESTADOS.find(e => e[0] === state.estado)[1]}»: vuelve a borrador (v${state.version + 1})`); state.estado = 'borrador'; state.version++; }
    save();
  }

  /* ================= Interfaz ================= */
  let view = 'partidas', fArea = 'todas', fTipo = 'todos', pygMode = 'anual', pygYear = 0, cashMode = 'trimestral', salesYear = 'all', cmpVer = null;
  const VIEWS = [['partidas', 'Partidas'], ['pyg', 'Cuenta de resultados'], ['tesoreria', 'Tesorería'], ['objetivos', 'Objetivos'], ['ventas', 'Ventas por plan'], ['versiones', 'Versiones e historial']];

  function render() {
    const c = calc();
    const app = $('#presApp');
    const est = ESTADOS.findIndex(e => e[0] === state.estado);
    const r = D.role();
    const objs = state.objetivos.map(o => evalObj(c, o));
    const okN = objs.filter(x => x.ok).length;
    const tot = (k) => c.years.reduce((a, y) => a + y[k], 0);
    const kpi = (lbl, v, sub, bad) => `<div class="kpi static ${bad ? 'bad' : ''}"><div class="k-h">${lbl}</div><div class="k-v">${v}</div><div class="k-m">${sub}</div></div>`;
    app.innerHTML = `
      <div class="panel pres-head">
        <div class="ph-l">
          <span class="ph-k">PRESUPUESTO MAESTRO · 36 MESES · ${esc(D.scenario()).toUpperCase()}</span>
          <h2><input id="presName" value="${esc(state.nombre)}" ${D.isFull() ? '' : 'readonly'} aria-label="Nombre del presupuesto"><em>v${state.version}</em></h2>
          <ol class="flow">${ESTADOS.map(([k, l], i) => `<li class="${i < est ? 'done' : i === est ? 'on' : ''}"><i>${i < est ? '✓' : i + 1}</i>${l}</li>`).join('')}</ol>
        </div>
        <div class="ph-r">
          ${state.estado === 'borrador' ? `<button class="btn" data-act="enviar">Enviar a revisión ▸</button>` : ''}
          ${state.estado === 'revision' ? (r === 'CG' ? `<button class="btn" data-act="validar">✓ Validar (Control de Gestión)</button>` : `<span class="wait">Pendiente de Control de Gestión</span>`) : ''}
          ${state.estado === 'revisado' ? (['CFO', 'CEO'].includes(r) ? `<button class="btn" data-act="aprobar">✓ Aprobar presupuesto</button>` : `<span class="wait">Pendiente de aprobación del CFO o del CEO</span>`) : ''}
          ${state.estado === 'aprobado' ? `<span class="stamp">APROBADO</span>` : ''}
          ${state.estado !== 'borrador' && D.isFull() ? `<button class="btn ghost sm" data-act="devolver">↺ Devolver a borrador</button>` : ''}
          <button class="btn ghost sm" data-act="csv">⇩ Excel (CSV)</button>
          ${D.isFull() ? `<button class="btn ghost sm" data-act="reset">Restaurar plan del CFO</button>` : ''}
        </div>
      </div>
      <div class="kpi-grid k5">
        ${kpi('Ventas · 3 años', fmt.k(tot('ventas')), c.years.map((y, i) => `A${i + 1} ${fmt.k(y.ventas)}`).join(' · '))}
        ${kpi('EBITDA acumulado', fmt.k(tot('ebitda')), c.years.map((y, i) => `A${i + 1} ${fmt.k(y.ebitda)}`).join(' · '), tot('ebitda') < 0)}
        ${kpi('Resultado neto · 3 años', fmt.k(tot('neto')), `impuestos ${fmt.k(tot('tax'))}`, tot('neto') < 0)}
        ${kpi('Caja mínima', fmt.k(c.cajaMin.v), `mes ${c.cajaMin.m}${c.cajaMin.v < 0 ? ' · necesita póliza' : ''}`, c.cajaMin.v < 0)}
        ${kpi('Objetivos presupuestarios', `${okN}/${state.objetivos.length}`, okN === state.objetivos.length ? 'todos se cumplen' : `${state.objetivos.length - okN} sin cumplir`, okN < state.objetivos.length)}
      </div>
      <div class="pres-tabs" role="tablist">${VIEWS.map(([k, l]) => `<button data-view="${k}" class="${view === k ? 'on' : ''}">${l}${k === 'objetivos' && okN < state.objetivos.length ? ` <b class="cnt">${state.objetivos.length - okN}</b>` : ''}</button>`).join('')}</div>
      <div id="pvBody"></div>`;
    ({ partidas: vPartidas, pyg: vPyG, tesoreria: vTes, objetivos: vObj, ventas: vVentas, versiones: vVer })[view](c);
  }

  /* ---------- Partidas ---------- */
  function vPartidas(c) {
    const body = $('#pvBody');
    const mine = myAreas();
    const groups = [
      ['Ingresos', r => r.p.tipo === 'ingreso'], ['Gastos variables', r => r.p.tipo === 'gasto' && VARIABLES.includes(r.p.metodo)],
      ['Gastos fijos de estructura', r => r.p.tipo === 'gasto' && !VARIABLES.includes(r.p.metodo)], ['Gastos financieros', r => r.p.tipo === 'financiero'],
      ['Inversiones', r => r.p.tipo === 'inversion'], ['Financiación', r => r.p.tipo === 'financiacion']
    ];
    const vis = c.rows.filter(r => (fArea === 'todas' || r.p.area === fArea) && (fTipo === 'todos' || r.p.tipo === fTipo));
    const y = (r, k) => sum(r.m, k * 12, k * 12 + 12);
    const cell = (r, k) => {
      const p = r.p;
      if (p.metodo === 'modelo') return `<td class="num"><span class="calc">${fmt.n(Math.round(y(r, k)))}</span></td>`;
      if (p.metodo === 'puntual' && k > 0) return `<td class="num muted">—</td>`;
      const dis = canEdit(p) ? '' : 'disabled';
      return `<td class="num"><input type="number" step="any" value="${+(p.v[k] || 0)}" data-id="${p.id}" data-k="${k}" ${dis} aria-label="${esc(p.concepto)} año ${k + 1}"><span class="calc">${p.metodo === 'mensual' || p.metodo === 'anual' ? '' : '= ' + fmt.n(Math.round(y(r, k))) + ' €'}</span></td>`;
    };
    let html = `
      <div class="pt-tools">
        <div class="chips"><button data-area="todas" class="${fArea === 'todas' ? 'on' : ''}">Todas</button>${AREAS.map(a => `<button data-area="${a}" class="${fArea === a ? 'on' : ''}"><i style="background:${AREA_COL[a]}"></i>${a}${mine.includes(a) && !D.isFull() ? ' ✎' : ''}</button>`).join('')}</div>
        <select id="fTipo" aria-label="Filtrar por tipo"><option value="todos">Todos los tipos</option>${Object.entries(TIPOS).map(([k, l]) => `<option value="${k}" ${fTipo === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
        ${mine.length ? `<button class="btn" data-act="nueva">＋ Nueva partida</button>` : ''}
      </div>
      <p class="note perm">${D.isFull() ? `🔓 <b>Acceso total</b> (${ROLE_NAMES[D.role()]}): puedes editar todas las partidas, aprobar y restaurar.` : mine.length ? `✎ Puedes editar las partidas de tu centro de responsabilidad: <b>${mine.join(', ')}</b>. El resto es de solo lectura.` : '👁 Tu puesto consulta el presupuesto en modo lectura (no es responsable de ningún centro de coste).'}</p>
      <div class="panel table-wrap"><table class="cmi ptable"><thead><tr><th>Área</th><th>Partida</th><th>Método</th><th class="num">Año 1</th><th class="num">Año 2</th><th class="num">Año 3</th><th class="num">Total 36 m</th><th>Cobro/pago</th><th></th></tr></thead><tbody>`;
    groups.forEach(([g, fn]) => {
      const rs = vis.filter(fn); if (!rs.length) return;
      const tt = [0, 1, 2].map(k => rs.reduce((a, r) => a + y(r, k), 0));
      html += `<tr class="grp"><td colspan="9">${g}</td></tr>`;
      html += rs.map(r => { const p = r.p; return `<tr class="${canEdit(p) ? 'ed' : 'ro'}">
        <td><span class="adot" style="background:${AREA_COL[p.area]}"></span>${p.area}</td>
        <td class="pc"><b>${esc(p.concepto)}</b>${p.nota ? `<small>${esc(p.nota)}</small>` : ''}${p.tipo === 'inversion' ? `<small>amortización ${p.vida ? p.vida + ' años' : 'en el año (gasto)'}</small>` : ''}</td>
        <td><span class="met">${UNIDAD[p.metodo]}</span>${p.metodo === 'puntual' ? `<small>mes ${p.desde}</small>` : (p.desde > 1 || p.hasta < 36) ? `<small>meses ${p.desde}–${p.hasta}</small>` : ''}</td>
        ${cell(r, 0)}${cell(r, 1)}${cell(r, 2)}
        <td class="num tot">${fmt.n(Math.round(sum(r.m)))}</td>
        <td class="muted">${+p.plazo ? `a ${p.plazo} mes${p.plazo > 1 ? 'es' : ''}` : 'al mes'}</td>
        <td class="acts">${canEdit(p) || (p.bloqueada && D.isFull()) ? `<button data-edit="${p.id}" title="Editar">✎</button>` : ''}${canEdit(p) ? `<button data-dup="${p.id}" title="Duplicar">⧉</button><button data-del="${p.id}" title="Eliminar">✕</button>` : p.bloqueada ? '<span title="Calculada con el simulador">🔒</span>' : ''}</td></tr>`; }).join('');
      html += `<tr class="sub"><td></td><td>Total ${g.toLowerCase()}</td><td></td>${tt.map(v => `<td class="num">${fmt.n(Math.round(v))}</td>`).join('')}<td class="num tot">${fmt.n(Math.round(tt[0] + tt[1] + tt[2]))}</td><td colspan="2"></td></tr>`;
    });
    html += `</tbody></table></div>
      <div class="two-col">
        <div class="panel"><div class="p-h"><b>Gasto por centro de responsabilidad</b><span>3 años · explotación</span></div><canvas id="chArea" height="200"></canvas></div>
        <div class="panel"><div class="p-h"><b>Gasto mensual por área</b><span>€ · 36 meses</span></div><canvas id="chAreaM" height="200"></canvas></div>
      </div>`;
    body.innerHTML = html;
    mkChart('chArea', 'doughnut', { labels: AREAS, datasets: [{ data: AREAS.map(a => Math.round(sum(c.areaTot[a]))), backgroundColor: AREAS.map(a => AREA_COL[a]), borderColor: '#0c1530', borderWidth: 2 }] },
      { cutout: '62%', plugins: { legend: { position: 'right', labels: { boxWidth: 10 } }, tooltip: { callbacks: { label: x => `${x.label}: ${fmt.eur(x.raw)}` } } } });
    mkChart('chAreaM', 'bar', { labels: Array.from({ length: M }, (_, i) => 'M' + (i + 1)), datasets: AREAS.map(a => ({ label: a, data: c.areaTot[a].map(Math.round), backgroundColor: AREA_COL[a], stack: 's', borderRadius: 2 })) },
      { plugins: { legend: { display: false } }, scales: { x: { stacked: true, ticks: { maxTicksLimit: 12 } }, y: { stacked: true, ticks: { callback: v => fmt.n(v / 1000) + 'k' } } } });
  }

  /* ---------- Modal de partida ---------- */
  function modal(p) {
    const isNew = !p;
    const mine = myAreas();
    p = p ? JSON.parse(JSON.stringify(p)) : { id: nid(), tipo: 'gasto', area: mine[0], concepto: '', metodo: 'mensual', v: [0, 0, 0], desde: 1, hasta: 36, plazo: 0, resp: AREA_ROLE[mine[0]] || D.role(), nota: '', vida: 5 };
    let dlg = $('#ptModal');
    if (!dlg) { dlg = document.createElement('dialog'); dlg.className = 'modal pt-modal'; dlg.id = 'ptModal'; document.body.appendChild(dlg); }
    const opts = (arr, sel) => arr.map(([k, l]) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${l}</option>`).join('');
    const draw = () => {
      const mets = p.bloqueada ? ['modelo'] : MET_POR_TIPO[p.tipo];
      if (!mets.includes(p.metodo)) p.metodo = mets[0];
      const punt = p.metodo === 'puntual';
      dlg.innerHTML = `<form method="dialog" class="pm">
        <h3>${isNew ? 'Nueva partida' : 'Editar partida'}</h3>
        <label class="span2">Concepto<input name="concepto" required value="${esc(p.concepto)}" placeholder="p. ej. Campaña de Navidad en farmacias" ${p.bloqueada ? 'readonly' : ''}></label>
        <label>Centro de responsabilidad<select name="area" ${p.bloqueada ? 'disabled' : ''}>${opts((p.bloqueada ? AREAS : mine).map(a => [a, a]), p.area)}</select></label>
        <label>Tipo<select name="tipo" ${p.bloqueada ? 'disabled' : ''}>${opts(Object.entries(TIPOS), p.tipo)}</select></label>
        <label class="span2">Cómo se calcula<select name="metodo" ${p.bloqueada ? 'disabled' : ''}>${opts(mets.map(m => [m, METODOS[m]]), p.metodo)}</select></label>
        ${p.metodo === 'modelo' ? `<p class="span2 note">Esta partida se calcula con los usuarios y el ingreso medio del <a href="#simulador" data-goto="simulador">simulador financiero</a>. Solo puedes cambiar su plazo de cobro.</p>` : `
        <div class="span2 yrs">${(punt ? [0] : [0, 1, 2]).map(k => `<label>${punt ? 'Importe (€)' : `Año ${k + 1} <small>${UNIDAD[p.metodo]}</small>`}<input name="v${k}" type="number" step="any" value="${+(p.v[k] || 0)}"></label>`).join('')}
          ${!punt ? `<button type="button" class="btn ghost sm" id="pmGrow">Año 1 + crecimiento…</button>` : ''}</div>`}
        ${punt ? `<label>Mes en que ocurre<input name="desde" type="number" min="1" max="36" value="${p.desde}"></label>` : `<label>Desde el mes<input name="desde" type="number" min="1" max="36" value="${p.desde}"></label><label>Hasta el mes<input name="hasta" type="number" min="1" max="36" value="${p.hasta}"></label>`}
        ${p.tipo !== 'financiacion' ? `<label>${p.tipo === 'ingreso' ? 'Plazo de cobro' : 'Plazo de pago'}<select name="plazo">${opts([[0, 'Al contado (mismo mes)'], [1, 'A 30 días'], [2, 'A 60 días'], [3, 'A 90 días']].map(([a, b]) => [String(a), b]), String(p.plazo))}</select></label>` : ''}
        ${p.tipo === 'inversion' ? `<label>Vida útil (años)<input name="vida" type="number" min="0" max="20" value="${p.vida ?? 5}"><small>0 = se lleva a gasto ese año</small></label>` : ''}
        <label>Responsable<select name="resp">${opts(Object.keys(ROLE_NAMES).map(k => [k, ROLE_NAMES[k]]), p.resp)}</select></label>
        <label class="span2">Nota / hipótesis<input name="nota" value="${esc(p.nota)}" placeholder="p. ej. 2 técnicos más a partir del mes 13"></label>
        <div class="span2 pm-prev"><canvas id="pmChart" height="70"></canvas><span id="pmSum"></span></div>
        <div class="span2 m-act">${!isNew && canEdit(p) ? '<button type="button" class="btn ghost" id="pmDel">Eliminar</button>' : ''}<span style="flex:1"></span><button value="cancel" class="btn ghost" formnovalidate>Cancelar</button><button value="ok" class="btn">${isNew ? 'Añadir al presupuesto' : 'Guardar cambios'}</button></div>
      </form>`;
      const fm = dlg.querySelector('form');
      const read = () => {
        const g = (n) => fm.elements[n];
        if (g('concepto')) p.concepto = g('concepto').value;
        if (g('area') && !g('area').disabled) p.area = g('area').value;
        if (g('metodo') && !g('metodo').disabled) p.metodo = g('metodo').value;
        [0, 1, 2].forEach(k => { if (g('v' + k)) p.v[k] = +g('v' + k).value || 0; });
        if (g('desde')) p.desde = Math.max(1, Math.min(36, +g('desde').value || 1));
        if (g('hasta')) p.hasta = Math.max(p.desde, Math.min(36, +g('hasta').value || 36)); else if (p.metodo === 'puntual') p.hasta = p.desde;
        if (g('plazo')) p.plazo = +g('plazo').value;
        if (g('vida')) p.vida = Math.max(0, +g('vida').value || 0);
        if (g('resp')) p.resp = g('resp').value;
        if (g('nota')) p.nota = g('nota').value;
      };
      const preview = () => {
        read();
        const tmp = calc(Object.assign({}, state, { partidas: state.partidas.filter(x => x.id !== p.id).concat([p]) }));
        const row = tmp.rows.find(x => x.p.id === p.id);
        $('#pmSum').innerHTML = `Total 36 meses: <b>${fmt.eur(Math.round(sum(row.m)))}</b> · EBITDA 3 años: <b>${fmt.k(tmp.years.reduce((a, y) => a + y.ebitda, 0))}</b> · caja mínima: <b class="${tmp.cajaMin.v < 0 ? 'neg' : ''}">${fmt.k(tmp.cajaMin.v)}</b>`;
        mkChart('pmChart', 'bar', { labels: row.m.map((_, i) => i + 1), datasets: [{ data: row.m.map(Math.round), backgroundColor: AREA_COL[p.area], borderRadius: 2 }] }, { animation: false, plugins: { legend: { display: false }, tooltip: { callbacks: { title: x => 'Mes ' + x[0].label, label: x => fmt.eur(x.raw) } } }, scales: { x: { ticks: { maxTicksLimit: 12 } }, y: { ticks: { callback: v => fmt.n(v / 1000) + 'k' } } } });
      };
      fm.addEventListener('input', preview);
      fm.addEventListener('change', (e) => { if (['tipo', 'metodo'].includes(e.target.name)) { read(); if (e.target.name === 'tipo') p.tipo = e.target.value; draw(); } });
      const grow = dlg.querySelector('#pmGrow');
      if (grow) grow.addEventListener('click', () => { read(); const g = parseFloat(prompt('Crecimiento anual (%) a aplicar sobre el año 1:', '10')); if (isNaN(g)) return; p.v = [p.v[0], +(p.v[0] * (1 + g / 100)).toFixed(2), +(p.v[0] * Math.pow(1 + g / 100, 2)).toFixed(2)]; draw(); });
      const del = dlg.querySelector('#pmDel');
      if (del) del.addEventListener('click', () => { if (!confirm(`¿Eliminar «${p.concepto}» del presupuesto?`)) return; state.partidas = state.partidas.filter(x => x.id !== p.id); log(`Elimina la partida «${p.concepto}»`); touched(); dlg.close(); render(); });
      fm.addEventListener('submit', (e) => {
        if (e.submitter && e.submitter.value === 'cancel') return;
        read();
        if (!p.concepto.trim()) { e.preventDefault(); fm.elements.concepto.focus(); return; }
        const i = state.partidas.findIndex(x => x.id === p.id);
        if (i >= 0) { state.partidas[i] = p; log(`Modifica «${p.concepto}» (${p.area})`); } else { state.partidas.push(p); log(`Añade la partida «${p.concepto}» (${p.area}, ${UNIDAD[p.metodo]})`); }
        touched(); setTimeout(render, 0);
      });
      preview();
    };
    draw();
    dlg.showModal();
  }

  /* ---------- Cuenta de resultados ---------- */
  function vPyG(c) {
    const body = $('#pvBody');
    const cols = pygMode === 'anual' ? [0, 1, 2].map(y => ({ l: `Año ${y + 1}`, a: y * 12, b: y * 12 + 12, y }))
      : pygMode === 'trimestral' ? Array.from({ length: 12 }, (_, q) => ({ l: `T${q % 4 + 1}·A${Math.floor(q / 4) + 1}`, a: q * 3, b: q * 3 + 3 }))
        : Array.from({ length: 12 }, (_, m) => ({ l: `M${pygYear * 12 + m + 1}`, a: pygYear * 12 + m, b: pygYear * 12 + m + 1 }));
    const ann = pygMode === 'anual';
    const S = (arr, col) => sum(arr, col.a, col.b);
    const vent = cols.map(col => S(c.ing, col));
    const row = (lbl, vals, cls = '', pct = true) => `<tr class="${cls}"><th>${lbl}</th>${vals.map((v, i) => `<td class="num ${v < 0 ? 'neg' : ''}">${v == null ? '—' : fmt.n(Math.round(v))}</td>${ann ? `<td class="num pct">${pct && v != null && vent[i] ? fmt.n(v / vent[i] * 100, 1) + ' %' : ''}</td>` : ''}`).join('')}${ann ? `<td class="num tot ${vals.reduce((a, b) => a + (b || 0), 0) < 0 ? 'neg' : ''}">${fmt.n(Math.round(vals.reduce((a, b) => a + (b || 0), 0)))}</td>` : ''}</tr>`;
    const lines = (filter) => c.rows.filter(r => filter(r.p)).map(r => row(`<span class="adot" style="background:${AREA_COL[r.p.area]}"></span>${esc(r.p.concepto)}`, cols.map(col => S(r.m, col)), 'lv'));
    const taxV = cols.map(col => ann ? c.tax[col.y] : null);
    let html = `<div class="filters">
        <div class="seg" id="pygMode">${[['anual', 'Anual'], ['trimestral', 'Trimestral'], ['mensual', 'Mensual']].map(([k, l]) => `<button data-m="${k}" class="${pygMode === k ? 'on' : ''}">${l}</button>`).join('')}</div>
        ${pygMode === 'mensual' ? `<div class="seg" id="pygYear">${[0, 1, 2].map(y => `<button data-y="${y}" class="${pygYear === y ? 'on' : ''}">Año ${y + 1}</button>`).join('')}</div>` : ''}
        <span class="note" style="margin:0">Cuenta de resultados analítica: margen de contribución → EBITDA → resultado neto.</span>
      </div>
      <div class="panel table-wrap"><table class="cmi budget pyg"><thead><tr><th>€</th>${cols.map(col => `<th class="num">${col.l}</th>${ann ? '<th class="num pct">% vtas</th>' : ''}`).join('')}${ann ? '<th class="num">Total</th>' : ''}</tr></thead><tbody>
        ${lines(p => p.tipo === 'ingreso').join('')}
        ${row('Ingresos de explotación', vent, 'strong')}
        ${lines(p => p.tipo === 'gasto' && VARIABLES.includes(p.metodo)).join('')}
        ${row('Costes variables', cols.map(col => -S(c.varc, col)), 'strong')}
        ${row('Margen de contribución', cols.map(col => S(c.mc, col)), 'strong hl')}
        ${AREAS.map(a => row(`<span class="adot" style="background:${AREA_COL[a]}"></span>Costes fijos · ${a}`, cols.map(col => -S(c.areaFij[a], col)), 'lv')).join('')}
        ${row('Costes fijos', cols.map(col => -S(c.fij, col)), 'strong')}
        ${row('EBITDA', cols.map(col => S(c.ebitda, col)), 'strong hl')}
        ${row('Amortizaciones', cols.map(col => -S(c.amort, col)), 'lv')}
        ${row('Resultado de explotación (EBIT)', cols.map(col => S(c.ebit, col)), 'strong')}
        ${row('Gastos financieros', cols.map(col => -S(c.fin, col)), 'lv')}
        ${row('Resultado antes de impuestos', cols.map(col => S(c.bai, col)), 'strong')}
        ${ann ? row(`Impuesto sobre sociedades (${IS * 100} %)`, taxV.map(v => -v), 'lv') + row('Resultado neto', cols.map((col, i) => S(c.bai, col) - c.tax[col.y]), 'strong hl') : ''}
        ${ann ? row('Referencia · resultado del plan del CFO (diap. 22)', PROJECT.previsionCFO.map(x => x.resultado * 1000), 'muted', false) : ''}
      </tbody></table></div>
      ${ann ? `<p class="note">El plan del CFO no incluye amortizaciones, intereses ni impuestos: su «resultado» equivale al <b>EBITDA</b> de esta cuenta. Las pérdidas del año 1 se compensan en el impuesto de los años siguientes.</p>` : `<p class="note">El impuesto se calcula al cierre de cada año (vista anual).</p>`}
      <div class="panel"><div class="p-h"><b>Cascada de resultados</b><div class="seg sm" id="wfYear">${[0, 1, 2].map(y => `<button data-y="${y}" class="${pygYear === y ? 'on' : ''}">Año ${y + 1}</button>`).join('')}</div></div><canvas id="chWf" height="110"></canvas></div>`;
    body.innerHTML = html;
    // cascada
    const Y = c.years[pygYear];
    const steps = [['Ventas', Y.ventas, 'tot'], ['Costes variables', -Y.varc], ['Margen contrib.', Y.mc, 'tot'], ...AREAS.map(a => [a, -sum(c.areaFij[a], pygYear * 12, pygYear * 12 + 12)]).filter(s => s[1]), ['EBITDA', Y.ebitda, 'tot'], ['Amortización', -Y.amort], ['Financieros', -Y.fin], ['Impuesto', -Y.tax], ['Resultado neto', Y.neto, 'tot']];
    let run = 0; const data = steps.map(([l, v, t]) => { if (t) { run = v; return [0, v]; } const a = run; run += v; return [a, run]; });
    mkChart('chWf', 'bar', { labels: steps.map(s => s[0]), datasets: [{ data, backgroundColor: steps.map(([l, v, t]) => t ? (v < 0 ? '#e5484d' : '#6aa9ff') : v < 0 ? 'rgba(255,122,92,.8)' : 'rgba(143,179,154,.85)'), borderRadius: 3 }] },
      { plugins: { legend: { display: false }, tooltip: { callbacks: { label: x => fmt.eur(steps[x.dataIndex][1]) } } }, scales: { y: { ticks: { callback: v => fmt.n(v / 1000) + 'k' } } } });
  }

  /* ---------- Tesorería ---------- */
  function vTes(c) {
    const body = $('#pvBody');
    const cols = cashMode === 'trimestral' ? Array.from({ length: 12 }, (_, q) => ({ l: `T${q % 4 + 1}·A${Math.floor(q / 4) + 1}`, a: q * 3, b: q * 3 + 3 })) : Array.from({ length: 12 }, (_, m) => ({ l: `M${pygYear * 12 + m + 1}`, a: pygYear * 12 + m, b: pygYear * 12 + m + 1 }));
    const S = (arr, col) => sum(arr, col.a, col.b);
    const row = (lbl, vals, cls = '') => `<tr class="${cls}"><th>${lbl}</th>${vals.map(v => `<td class="num ${v < 0 ? 'neg' : ''}">${fmt.n(Math.round(v))}</td>`).join('')}</tr>`;
    const need = c.cajaMin.v < 0 ? Math.ceil(-c.cajaMin.v / 10000) * 10000 : 0;
    const negM = c.saldo.map((v, i) => v < 0 ? i + 1 : 0).filter(Boolean);
    body.innerHTML = `<div class="filters">
        <div class="seg" id="cashMode">${[['trimestral', 'Trimestral (36 m)'], ['mensual', 'Mensual']].map(([k, l]) => `<button data-m="${k}" class="${cashMode === k ? 'on' : ''}">${l}</button>`).join('')}</div>
        ${cashMode === 'mensual' ? `<div class="seg" id="pygYear">${[0, 1, 2].map(y => `<button data-y="${y}" class="${pygYear === y ? 'on' : ''}">Año ${y + 1}</button>`).join('')}</div>` : ''}
      </div>
      <div class="cash-alert ${need ? 'bad' : 'ok'}">${need ? `<b>⚠ Necesidad de financiación:</b> la caja es negativa entre el mes ${negM[0]} y el ${negM[negM.length - 1]} (mínimo ${fmt.eur(Math.round(c.cajaMin.v))} en el mes ${c.cajaMin.m}). Recomendación: póliza de crédito de <b>${fmt.eur(need)}</b> o retrasar contrataciones del año 2.` : `<b>✓ Tesorería suficiente:</b> el saldo mínimo es ${fmt.eur(Math.round(c.cajaMin.v))} en el mes ${c.cajaMin.m}.`}</div>
      <div class="panel"><div class="p-h"><b>Cobros, pagos y saldo</b><span>según el plazo de cobro/pago de cada partida</span></div><canvas id="chCash" height="110"></canvas></div>
      <div class="panel table-wrap"><table class="cmi budget"><thead><tr><th>€</th>${cols.map(c2 => `<th class="num">${c2.l}</th>`).join('')}</tr></thead><tbody>
        ${row('Saldo inicial', cols.map(col => c.ini[col.a]), 'muted')}
        ${row('Cobros de clientes', cols.map(col => S(c.cobros, col)))}
        ${row('Financiación recibida', cols.map(col => S(c.finIn, col)))}
        ${row('Total entradas', cols.map(col => S(c.cobros, col) + S(c.finIn, col)), 'strong')}
        ${AREAS.map(a => row(`<span class="adot" style="background:${AREA_COL[a]}"></span>Pagos · ${a}`, cols.map(col => -S(c.pagosArea[a], col)))).join('')}
        ${row('Intereses', cols.map(col => -S(c.pagoFin, col)))}
        ${row('Inversiones', cols.map(col => -S(c.pagoInv, col)))}
        ${row('Impuesto sobre sociedades', cols.map(col => -S(c.pagoTax, col)))}
        ${row('Total salidas', cols.map(col => -S(c.pagos, col)), 'strong')}
        ${row('Saldo final', cols.map(col => c.saldo[col.b - 1]), 'strong hl')}
      </tbody></table></div>`;
    mkChart('chCash', 'bar', { labels: c.saldo.map((_, i) => 'M' + (i + 1)), datasets: [
      { label: 'Entradas', data: c.cobros.map((v, i) => Math.round(v + c.finIn[i])), backgroundColor: 'rgba(143,179,154,.8)', borderRadius: 3 },
      { label: 'Salidas', data: c.pagos.map(v => -Math.round(v)), backgroundColor: 'rgba(255,122,92,.75)', borderRadius: 3 },
      { type: 'line', label: 'Saldo final', data: c.saldo.map(Math.round), borderColor: '#6aa9ff', pointRadius: 2, tension: .25, yAxisID: 'y2', segment: { borderColor: x => x.p1.parsed.y < 0 ? '#e5484d' : '#6aa9ff' } }
    ] }, { plugins: { legend: { position: 'bottom', labels: { boxWidth: 10 } } }, scales: { x: { stacked: true, ticks: { maxTicksLimit: 18 } }, y: { stacked: true, ticks: { callback: v => fmt.n(v / 1000) + 'k' } }, y2: { position: 'right', grid: { display: false }, ticks: { callback: v => fmt.n(v / 1000) + 'k' } } } });
  }

  /* ---------- Objetivos presupuestarios ---------- */
  const SUGERENCIAS = [
    ['EBITDA positivo en el año 3 ≥ 15 % de ventas', 'ebitdaPct', 'A3', '>=', 15, 'CFO'],
    ['Tecnología ≤ 30 % de las ventas', 'areaPct:Tecnología', 'A2', '<=', 30, 'CTO'],
    ['Resultado neto positivo en el año 3', 'neto', 'A3', '>=', 0, 'CEO'],
    ['Costes fijos del año 2 ≤ 420.000 €', 'gastosFijos', 'A2', '<=', 420000, 'CG'],
    ['Operaciones ≤ 25 % de las ventas', 'areaPct:Operaciones', 'A3', '<=', 25, 'COO']
  ];
  function vObj(c) {
    const body = $('#pvBody');
    const canObj = (o) => D.isFull() || o.resp === D.role();
    const cards = state.objetivos.map(o => {
      const e = evalObj(c, o); const [, lbl, unit] = metaInfo(o.metrica);
      const prog = o.op === '>=' ? (o.meta > 0 ? Math.max(0, Math.min(1.2, e.v / o.meta)) : e.v >= o.meta ? 1 : .4) : (e.v > 0 ? Math.max(0, Math.min(1.2, o.meta / e.v)) : 1);
      return `<div class="ocard ${e.sem}">
        <div class="oc-h"><i class="sem ${e.sem}"></i><span>${PER[o.periodo]} · ${o.resp}</span>${canObj(o) ? `<button data-odel="${o.id}" title="Eliminar objetivo">✕</button>` : ''}</div>
        <b>${esc(o.nombre)}</b>
        <small>${lbl} ${o.op === '>=' ? '≥' : '≤'} ${fu(o.meta, unit)}</small>
        <div class="oc-v"><span>Presupuesto</span><strong>${fu(e.v, unit)}</strong></div>
        <div class="oc-bar"><i style="width:${Math.min(100, prog * 100).toFixed(0)}%"></i></div>
        <em>${e.ok ? (Math.abs(e.gap) < 1e-6 ? '✓ Se cumple justo en la meta' : `✓ Se cumple con ${fu(Math.abs(e.gap), unit)} de margen`) : `✗ Faltan ${fu(Math.abs(e.gap), unit)} · ajusta las partidas o revisa la meta`}</em>
      </div>`;
    }).join('');
    body.innerHTML = `
      <div class="panel">
        <div class="p-h"><b>Nuevo objetivo presupuestario</b><span>se evalúa al instante contra el presupuesto</span></div>
        <form class="obj-form" id="objForm" autocomplete="off">
          <input name="nombre" required placeholder="Nombre del objetivo (p. ej. Gasto de marketing contenido)">
          <select name="metrica">${METRICAS.map(([k, l, u]) => `<option value="${k}">${l} (${u})</option>`).join('')}</select>
          <select name="periodo">${Object.entries(PER).map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select>
          <select name="op"><option value=">=">≥ como mínimo</option><option value="<=">≤ como máximo</option></select>
          <input name="meta" type="number" step="any" required placeholder="Meta">
          <select name="resp">${Object.keys(ROLE_NAMES).map(k => `<option value="${k}" ${k === D.role() ? 'selected' : ''}>${k}</option>`).join('')}</select>
          <button class="btn">＋ Añadir objetivo</button>
        </form>
        <div class="sugg"><span>Sugerencias:</span>${SUGERENCIAS.filter(s => !state.objetivos.some(o => o.nombre === s[0])).map((s, i) => `<button data-sug="${SUGERENCIAS.indexOf(s)}">＋ ${s[0]}</button>`).join('') || '<em>todas añadidas</em>'}</div>
      </div>
      <div class="obj-grid">${cards || '<p class="note">Aún no hay objetivos presupuestarios.</p>'}</div>
      <p class="note">Semáforo: verde = se cumple · ámbar = falla por menos de un 5 % · rojo = desviación importante. Cambia cualquier partida o el simulador y los objetivos se recalculan.</p>`;
    const fm = $('#objForm');
    fm.addEventListener('submit', (e) => {
      e.preventDefault();
      const g = (n) => fm.elements[n].value;
      state.objetivos.push({ id: nid('o'), nombre: g('nombre').trim(), metrica: g('metrica'), periodo: g('periodo'), op: g('op'), meta: +g('meta'), resp: g('resp') });
      log(`Añade el objetivo «${g('nombre').trim()}»`); save(); render();
    });
    fm.elements.metrica.addEventListener('change', () => { const u = metaInfo(fm.elements.metrica.value)[2]; fm.elements.meta.placeholder = u === '%' ? 'Meta en %' : 'Meta en €'; });
  }

  /* ---------- Ventas por plan ---------- */
  function vVentas(c) {
    const body = $('#pvBody');
    const idx = salesYear === 'all' ? Array.from({ length: M }, (_, i) => i) : Array.from({ length: 12 }, (_, i) => +salesYear * 12 + i);
    const cols = ['#ff7a5c', '#8fb39a', '#6aa9ff'];
    const grp = salesYear === 'all' ? Array.from({ length: 12 }, (_, q) => ({ l: `T${q % 4 + 1}·A${Math.floor(q / 4) + 1}`, is: [q * 3, q * 3 + 1, q * 3 + 2] })) : idx.map(i => ({ l: 'M' + (i + 1), is: [i] }));
    const line = (lbl, fn, cls = '', last = false) => { const vals = grp.map(g => last ? fn(g.is[g.is.length - 1]) : g.is.reduce((a, i) => a + fn(i), 0)); return `<tr class="${cls}"><th>${lbl}</th>${vals.map(v => `<td class="num">${fmt.n(Math.round(v))}</td>`).join('')}<td class="num tot">${last ? '' : fmt.n(Math.round(vals.reduce((a, b) => a + b, 0)))}</td></tr>`; };
    body.innerHTML = `<div class="filters"><div class="seg" id="salesYear">${[['0', 'Año 1'], ['1', 'Año 2'], ['2', 'Año 3'], ['all', '36 meses']].map(([k, l]) => `<button data-y="${k}" class="${salesYear === k ? 'on' : ''}">${l}</button>`).join('')}</div><span class="note" style="margin:0">Usuarios e ingreso medio del <a href="#simulador" data-goto="simulador">simulador</a>. Mezcla: Familia 72 % · Básico 20 % · Institucional 8 % (€ sin IVA).</span></div>
      <div class="panel"><canvas id="chSales2" height="110"></canvas></div>
      <div class="panel table-wrap"><table class="cmi budget"><thead><tr><th>€</th>${grp.map(g => `<th class="num">${g.l}</th>`).join('')}<th class="num">Total</th></tr></thead><tbody>
        ${line('Usuarios (fin)', i => c.uEnd[i], 'muted', true)}
        ${line('Altas nuevas', i => c.altas[i], 'muted')}
        ${MIX.map(([n], j) => line(`Plan ${n}`, i => c.planV(j, i))).join('')}
        ${line('Otros ingresos', i => c.ing[i] - MIX.reduce((a, _m, j) => a + c.planV(j, i), 0))}
        ${line('Total ventas', i => c.ing[i], 'strong')}
        ${line('Altavoces instalados (uds.)', i => Math.round(c.altas[i] * .6), 'muted')}
      </tbody></table></div>`;
    mkChart('chSales2', 'bar', { labels: idx.map(i => 'M' + (i + 1)), datasets: MIX.map(([n], j) => ({ label: n, data: idx.map(i => Math.round(c.planV(j, i))), backgroundColor: cols[j], borderRadius: 3, stack: 's' })) },
      { plugins: { legend: { position: 'bottom', labels: { boxWidth: 10 } } }, scales: { x: { stacked: true, ticks: { maxTicksLimit: 18 } }, y: { stacked: true, ticks: { callback: v => fmt.n(v / 1000) + 'k' } } } });
  }

  /* ---------- Versiones e historial ---------- */
  const snap = (c) => ({ ventas: c.years.map(y => y.ventas), ebitda: c.years.map(y => y.ebitda), neto: c.years.map(y => y.neto), gastos: c.years.map(y => y.varc + y.fij), caja: c.cajaMin.v });
  function vVer(c) {
    const body = $('#pvBody');
    const cur = snap(c);
    const v = state.versiones.find(x => x.id === cmpVer);
    const d = (a, b) => { const x = a - b; return `<td class="num ${x < 0 ? 'neg' : x > 0 ? 'pos' : ''}">${x > 0 ? '+' : ''}${fmt.n(Math.round(x))}</td>`; };
    body.innerHTML = `<div class="two-col">
      <div class="panel">
        <div class="p-h"><b>Versiones guardadas</b><span>fotos del presupuesto para comparar</span></div>
        <form class="ver-form" id="verForm"><input name="n" required placeholder="Nombre (p. ej. Propuesta comité de enero)" value="v${state.version} · ${ESTADOS.find(e => e[0] === state.estado)[1]}"><button class="btn">Guardar versión</button></form>
        <ul class="vers">${state.versiones.map(x => `<li class="${x.id === cmpVer ? 'on' : ''}"><div><b>${esc(x.nombre)}</b><small>${new Date(x.ts).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' })} · ${x.por} · ventas ${fmt.k(x.s.ventas.reduce((a, b) => a + b, 0))} · EBITDA ${fmt.k(x.s.ebitda.reduce((a, b) => a + b, 0))}</small></div><button data-cmp="${x.id}" class="btn ghost sm">Comparar</button>${D.isFull() ? `<button data-restore="${x.id}" class="btn ghost sm">Restaurar</button>` : ''}</li>`).join('') || '<li class="muted">Todavía no hay versiones guardadas.</li>'}</ul>
      </div>
      <div class="panel">
        <div class="p-h"><b>Historial de cambios</b><span>quién cambió qué</span></div>
        <ul class="hist">${state.historial.map(h => `<li><span>${new Date(h.ts).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' })}</span><b>${h.por}</b>${esc(h.txt)}</li>`).join('')}</ul>
      </div></div>
      ${v ? `<div class="panel table-wrap"><div class="p-h"><b>Actual frente a «${esc(v.nombre)}»</b><span>diferencias en €</span></div><table class="cmi budget"><thead><tr><th></th>${[1, 2, 3].map(y => `<th class="num">Año ${y} actual</th><th class="num">Año ${y} versión</th><th class="num">Δ</th>`).join('')}</tr></thead><tbody>
        ${[['ventas', 'Ventas'], ['gastos', 'Gastos de explotación'], ['ebitda', 'EBITDA'], ['neto', 'Resultado neto']].map(([k, l]) => `<tr><th>${l}</th>${[0, 1, 2].map(y => `<td class="num">${fmt.n(Math.round(cur[k][y]))}</td><td class="num muted">${fmt.n(Math.round(v.s[k][y]))}</td>${d(cur[k][y], v.s[k][y])}`).join('')}</tr>`).join('')}
        <tr class="strong"><th>Caja mínima</th><td class="num" colspan="3">${fmt.eur(Math.round(cur.caja))}</td><td class="num muted" colspan="3">${fmt.eur(Math.round(v.s.caja))}</td>${d(cur.caja, v.s.caja)}<td colspan="2"></td></tr>
      </tbody></table></div>` : ''}`;
    $('#verForm').addEventListener('submit', (e) => { e.preventDefault(); const n = e.target.elements.n.value.trim(); state.versiones.unshift({ id: nid('v'), nombre: n, ts: Date.now(), por: D.role(), s: snap(c), partidas: JSON.parse(JSON.stringify(state.partidas)), objetivos: JSON.parse(JSON.stringify(state.objetivos)) }); state.versiones = state.versiones.slice(0, 12); log(`Guarda la versión «${n}»`); save(); render(); });
  }

  /* ---------- Exportar ---------- */
  function csv() {
    const c = calc();
    const r2 = (v) => String(Math.round(v * 100) / 100).replace('.', ',');
    const q = (t) => '"' + String(t).replace(/"/g, '""') + '"';
    const head = ['Tipo', 'Área', 'Partida', 'Método', 'Responsable', ...Array.from({ length: M }, (_, i) => 'M' + (i + 1)), 'Total'];
    const lines = [q(state.nombre) + ';v' + state.version + ';' + state.estado, head.join(';')];
    c.rows.forEach(({ p, m }) => lines.push([TIPOS[p.tipo], p.area, q(p.concepto), UNIDAD[p.metodo], p.resp, ...m.map(r2), r2(sum(m))].join(';')));
    lines.push('');
    [['Ventas', c.ing], ['Costes variables', c.varc], ['Margen de contribución', c.mc], ['Costes fijos', c.fij], ['EBITDA', c.ebitda], ['Amortizaciones', c.amort], ['Gastos financieros', c.fin], ['Resultado antes de impuestos', c.bai], ['Cobros', c.cobros], ['Pagos', c.pagos], ['Saldo de caja', c.saldo]]
      .forEach(([l, arr]) => lines.push(['Resumen', '', l, '', '', ...arr.map(r2), r2(l === 'Saldo de caja' ? arr[M - 1] : sum(arr))].join(';')));
    const blob = new Blob(['﻿' + lines.join('\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `vozamiga_presupuesto_v${state.version}.csv`; a.click();
  }

  /* ---------- Eventos (delegados) ---------- */
  document.addEventListener('click', (e) => {
    if (!e.target.closest('#presApp')) return;
    const t = e.target.closest('button'); if (!t) return;
    const ds = t.dataset;
    if (ds.view) { view = ds.view; return render(); }
    if (ds.area) { fArea = ds.area; return render(); }
    if (ds.edit) return modal(state.partidas.find(p => p.id === ds.edit));
    if (ds.dup) { const p = JSON.parse(JSON.stringify(state.partidas.find(x => x.id === ds.dup))); p.id = nid(); p.concepto += ' (copia)'; state.partidas.splice(state.partidas.findIndex(x => x.id === ds.dup) + 1, 0, p); log(`Duplica «${p.concepto}»`); touched(); return render(); }
    if (ds.del) { const p = state.partidas.find(x => x.id === ds.del); if (!confirm(`¿Eliminar «${p.concepto}» del presupuesto?`)) return; state.partidas = state.partidas.filter(x => x.id !== ds.del); log(`Elimina «${p.concepto}»`); touched(); return render(); }
    if (ds.odel) { const o = state.objetivos.find(x => x.id === ds.odel); state.objetivos = state.objetivos.filter(x => x.id !== ds.odel); log(`Elimina el objetivo «${o.nombre}»`); save(); return render(); }
    if (ds.sug) { const s = SUGERENCIAS[+ds.sug]; state.objetivos.push({ id: nid('o'), nombre: s[0], metrica: s[1], periodo: s[2], op: s[3], meta: s[4], resp: s[5] }); log(`Añade el objetivo «${s[0]}»`); save(); return render(); }
    if (ds.cmp) { cmpVer = cmpVer === ds.cmp ? null : ds.cmp; return render(); }
    if (ds.restore) { const v = state.versiones.find(x => x.id === ds.restore); if (!confirm(`¿Restaurar las partidas y objetivos de «${v.nombre}»? El presupuesto actual se sustituye.`)) return; state.partidas = JSON.parse(JSON.stringify(v.partidas)); state.objetivos = JSON.parse(JSON.stringify(v.objetivos)); log(`Restaura la versión «${v.nombre}»`); touched(); return render(); }
    if (t.closest('#pygMode')) { pygMode = ds.m; return render(); }
    if (t.closest('#cashMode')) { cashMode = ds.m; return render(); }
    if (t.closest('#pygYear') || t.closest('#wfYear')) { pygYear = +ds.y; return render(); }
    if (t.closest('#salesYear')) { salesYear = ds.y; return render(); }
    switch (ds.act) {
      case 'nueva': return modal(null);
      case 'csv': return csv();
      case 'enviar': state.estado = 'revision'; log('Envía el presupuesto a revisión de Control de Gestión'); save(); return render();
      case 'validar': state.estado = 'revisado'; log('Control de Gestión valida el presupuesto (coherencia con el CMI y el plan financiero)'); save(); return render();
      case 'aprobar': state.estado = 'aprobado'; log(`${D.role()} aprueba el presupuesto v${state.version}`); state.versiones.unshift({ id: nid('v'), nombre: `v${state.version} · Aprobado`, ts: Date.now(), por: D.role(), s: snap(calc()), partidas: JSON.parse(JSON.stringify(state.partidas)), objetivos: JSON.parse(JSON.stringify(state.objetivos)) }); save(); return render();
      case 'devolver': state.estado = 'borrador'; log('Devuelve el presupuesto a borrador'); save(); return render();
      case 'reset': if (!confirm('¿Restaurar el presupuesto inicial con las cifras del plan del CFO? Se pierden los cambios (las versiones guardadas se conservan).')) return; { const v = state.versiones; state = seed(); state.versiones = v; log('Restaura el plan inicial del CFO'); save(); } return render();
    }
  });
  document.addEventListener('change', (e) => {
    const el = e.target;
    if (!el.closest('#presApp')) return;
    if (el.id === 'fTipo') { fTipo = el.value; return render(); }
    if (el.id === 'presName') { state.nombre = el.value.trim() || state.nombre; log(`Renombra el presupuesto a «${state.nombre}»`); save(); return; }
    if (el.dataset.id && el.dataset.k) {
      const p = state.partidas.find(x => x.id === el.dataset.id); if (!p || !canEdit(p)) return;
      const old = p.v[+el.dataset.k]; p.v[+el.dataset.k] = +el.value || 0;
      log(`«${p.concepto}» año ${+el.dataset.k + 1}: ${fmt.n(old, 2)} → ${fmt.n(p.v[+el.dataset.k], 2)} ${UNIDAD[p.metodo]}`);
      touched(); render();
    }
  });

  D.register('presupuestos', { title: 'Presupuestos', render });
  // API para las pestañas de área (desviaciones del controller, etc.)
  window.PRES = { calc, state: () => state, AREAS, AREA_ROLE, AREA_COL, VARIABLES, sum, evalObj, metaInfo, PER, fu, objetivos: () => state.objetivos };
});
