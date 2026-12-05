/* =====================================================================
   VozAmiga · Datos del proyecto + bus de eventos entre aplicaciones
   ---------------------------------------------------------------------
   - VA.PROJECT : cifras oficiales del proyecto (presentación y guion)
   - VA.MAP     : mapa estratégico (17 objetivos, 4 perspectivas)
   - VA.finance : modelo financiero (reproduce las cifras del CFO)
   - VA.store / VA.emit / VA.on : estado compartido entre Carmen,
     Familia y Dirección (localStorage + BroadcastChannel).
   Privacidad: solo se guardan INDICADORES, nunca texto de conversaciones.
   ===================================================================== */
(function () {
  'use strict';

  const PROJECT = {
    nombre: 'VozAmiga',
    lema: 'Siempre al otro lado',
    mercado: { mayoresSolos: 2100000, costeSoledadMEUR: 14141, objetivoUsuarios: 10000 },
    planes: [
      { id: 'basico', nombre: 'Básico', precio: 9.99 },
      { id: 'familia', nombre: 'Familia', precio: 19.99 },
      { id: 'institucional', nombre: 'Institucional', precio: 6, minimo: 100 }
    ],
    altavoz: 49,
    unitario: { ingresoMedio: 14, costeVariable: 3.5 }, // €/usuario/mes sin IVA
    costesFijosMes: { personal: 18000, nubeIA: 3000, marketing: 3000, oficina: 1500, seguros: 1500 }, // año 1 = 27.000
    costesFijosAnio: [27000, 35000, 50000], // €/mes en años 1, 2 y 3 (deducido de la previsión del CFO)
    inversion: [
      ['Desarrollo de la app y la IA', 130000],
      ['Stock inicial de altavoces', 30000],
      ['Marketing de lanzamiento', 40000],
      ['Legal, RGPD y certificaciones', 20000],
      ['Equipos y oficina', 30000]
    ],
    colchon: 200000,
    financiacion: [
      ['Business angels', 180000],
      ['Préstamo ENISA', 135000],
      ['Subvenciones', 90000],
      ['Capital de los socios', 45000]
    ],
    escenarios: {
      pesimista: { nombre: 'Pesimista', usuarios: [1500, 3500, 6000] },
      esperado: { nombre: 'Esperado', usuarios: [2000, 5000, 10000] },
      optimista: { nombre: 'Optimista', usuarios: [2500, 7500, 16000] }
    },
    previsionCFO: [ // miles de € · diapositiva 22
      { anio: 1, usuarios: 2000, ingresos: 168, costes: 366, resultado: -198 },
      { anio: 2, usuarios: 5000, ingresos: 588, costes: 567, resultado: 21 },
      { anio: 3, usuarios: 10000, ingresos: 1260, costes: 915, resultado: 345 }
    ],
    mesActual: 14, // mes de operación simulado para el cuadro de mando
    equipo: [
      { rol: 'CEO', nombre: 'Adrián', area: 'Dirección General' },
      { rol: 'CMO', nombre: 'Alejandro', area: 'Marketing y Comunicación' },
      { rol: 'CSO', nombre: 'Hugo', area: 'Estrategia' },
      { rol: 'CTO', nombre: 'Unai', area: 'Tecnología' },
      { rol: 'DCOM', nombre: 'Dir. Comercial', area: 'Comercial' },
      { rol: 'COO', nombre: 'COO', area: 'Operaciones y RRHH' },
      { rol: 'CFO', nombre: 'CFO', area: 'Finanzas' },
      { rol: 'CG', nombre: 'Control de Gestión', area: 'Control' },
      { rol: 'DIS', nombre: 'Comunicación y Diseño', area: 'Marca' }
    ]
  };

  /* ---------- Mapa estratégico ----------
     11 objetivos de la presentación (orig:true) + 6 propuestos para cumplir
     el requisito del trabajo (entre 16 y 22 objetivos). */
  const P = { F: 'Financiera', C: 'Clientes', P: 'Procesos internos', A: 'Aprendizaje y crecimiento' };

  // causa = objetivos a los que IMPULSA (relación causa → efecto, de abajo arriba)
  // kpi: dir 'up' = cuanto más mejor; 'down' = cuanto menos mejor. amber = margen de tolerancia (en unidades del KPI)
  const MAP = [
    // FINANCIERA
    { id: 'F1', p: 'F', orig: true, nombre: 'Alcanzar el punto muerto en el mes 18', linea: 'Penetración',
      kpi: 'Usuarios de pago activos', formula: 'Nº de suscripciones activas con cobro al día', fuente: 'Pasarela de pago + CRM', freq: 'Mensual',
      meta: 2600, metaTxt: '2.600 en el mes 18', real: 2380, dir: 'up', amber: 150, unidad: 'usuarios', progresivo: true,
      iniciativa: 'Campañas a familias en redes', resp: 'CFO y Comercial', roles: ['CFO', 'DCOM'], causa: [] },
    { id: 'F2', p: 'F', orig: true, nombre: 'Diversificar ingresos: familias + instituciones', linea: 'Nuevos productos',
      kpi: '% de ingresos institucionales', formula: 'Ingresos licencias institucionales / ingresos totales × 100', fuente: 'Contabilidad', freq: 'Trimestral',
      meta: 20, metaTxt: '≥ 20 % en el año 2', real: 11, dir: 'up', amber: 4, unidad: '%',
      iniciativa: 'Plan Institucional y pilotos municipales', resp: 'Dir. Comercial', roles: ['DCOM', 'CEO'], causa: [] },
    { id: 'F3', p: 'F', orig: false, nombre: 'Mantener un ingreso medio ≥ 14 € por usuario', linea: 'Penetración',
      kpi: 'Ingreso medio por usuario (ARPU)', formula: 'Ingresos por suscripción del mes / usuarios de pago', fuente: 'Contabilidad', freq: 'Mensual',
      meta: 14, metaTxt: '≥ 14 €/mes sin IVA', real: 14.3, dir: 'up', amber: 0.7, unidad: '€',
      iniciativa: 'Recomendar el plan Familia en el alta', resp: 'Dir. Comercial', roles: ['DCOM', 'CFO'], causa: ['F1'] },

    // CLIENTES (propuesta de valor: intimidad con el cliente)
    { id: 'C1', p: 'C', orig: true, nombre: 'Reducir la soledad del mayor', linea: 'Penetración',
      kpi: 'Variación en la escala UCLA de soledad', formula: '(UCLA a 6 meses − UCLA inicial) / UCLA inicial × 100', fuente: 'Cuestionario UCLA en el alta y a 6 meses', freq: 'Semestral',
      meta: -30, metaTxt: '−30 % en 6 meses', real: -24, dir: 'down', amber: 6, unidad: '%',
      iniciativa: 'Charla diaria personalizada', resp: 'CTO', roles: ['CTO'], causa: ['F1'] },
    { id: 'C2', p: 'C', orig: true, nombre: 'Tranquilidad de la familia', linea: 'Penetración',
      kpi: 'Satisfacción de familias (NPS)', formula: '% promotores − % detractores', fuente: 'Encuesta trimestral a familias', freq: 'Trimestral',
      meta: 50, metaTxt: 'Más de 50', real: 56, dir: 'up', amber: 8, unidad: 'pts',
      iniciativa: 'Resumen semanal claro', resp: 'CMO', roles: ['CMO'], causa: ['F1', 'F3'] },
    { id: 'C3', p: 'C', orig: true, nombre: 'Confianza en la marca', linea: 'Penetración',
      kpi: 'Altas por recomendación', formula: 'Altas con código «Recomienda a un amigo» / altas totales × 100', fuente: 'CRM', freq: 'Mensual',
      meta: 25, metaTxt: '≥ 25 % de las altas', real: 19, dir: 'up', amber: 5, unidad: '%',
      iniciativa: 'Testimonios reales de pilotos', resp: 'CMO', roles: ['CMO'], causa: ['C4', 'F1'] },
    { id: 'C4', p: 'C', orig: false, nombre: 'Fidelizar: reducir las bajas', linea: 'Penetración',
      kpi: 'Tasa de bajas mensual (churn)', formula: 'Bajas del mes / usuarios al inicio del mes × 100', fuente: 'CRM', freq: 'Mensual',
      meta: 3, metaTxt: '< 3 % al mes', real: 3.4, dir: 'down', amber: 1, unidad: '%',
      iniciativa: 'Llamada de bienvenida a los 30 días', resp: 'COO', roles: ['COO', 'CMO'], causa: ['F1', 'F3'] },
    { id: 'C5', p: 'C', orig: false, nombre: 'Convenios con administraciones', linea: 'Nuevos productos',
      kpi: 'Convenios firmados', formula: 'Nº de convenios activos con ayuntamientos o CC. AA.', fuente: 'Registro de contratos', freq: 'Trimestral',
      meta: 5, metaTxt: '5 en 2 años', real: 2, dir: 'up', amber: 1, unidad: 'convenios', progresivo: true,
      iniciativa: 'Pilotos con ayuntamientos', resp: 'CEO y Dir. Comercial', roles: ['CEO', 'DCOM'], causa: ['F2'] },

    // PROCESOS
    { id: 'P1', p: 'P', orig: true, nombre: 'Detección temprana fiable', linea: 'Nuevos productos',
      kpi: '% de falsas alarmas', formula: 'Alertas descartadas tras revisión / alertas totales × 100', fuente: 'Registro de alertas', freq: 'Mensual',
      meta: 10, metaTxt: '< 10 %', real: 8.5, dir: 'down', amber: 3, unidad: '%',
      iniciativa: 'Validar la detección con geriatras y psicólogos', resp: 'CTO', roles: ['CTO'], causa: ['C1', 'C2'] },
    { id: 'P2', p: 'P', orig: true, nombre: 'Alertas atendidas en menos de 15 min', linea: 'Penetración',
      kpi: 'Tiempo medio de atención a alertas', formula: 'Σ (hora atención − hora alerta) / nº de alertas', fuente: 'Registro de alertas', freq: 'Diaria',
      meta: 15, metaTxt: 'Menos de 15 min', real: 17, dir: 'down', amber: 3, unidad: 'min',
      iniciativa: 'Equipo de bienestar 24/7', resp: 'COO', roles: ['COO'], causa: ['C2', 'C3'] },
    { id: 'P3', p: 'P', orig: true, nombre: 'Alta en casa en 48 h', linea: 'Penetración',
      kpi: '% de altas en ≤ 48 h', formula: 'Altas instaladas en ≤ 48 h / altas totales × 100', fuente: 'Agenda de instalaciones', freq: 'Semanal',
      meta: 95, metaTxt: '≥ 95 %', real: 91, dir: 'up', amber: 5, unidad: '%',
      iniciativa: 'Técnico de instalación + red de farmacias', resp: 'COO', roles: ['COO'], causa: ['C3', 'C4'] },
    { id: 'P4', p: 'P', orig: false, nombre: 'Captación eficiente por canales', linea: 'Penetración',
      kpi: 'Coste de captación por usuario (CAC)', formula: 'Gasto en marketing y ventas / nuevas altas', fuente: 'Contabilidad + CRM', freq: 'Mensual',
      meta: 60, metaTxt: '≤ 60 €', real: 64, dir: 'down', amber: 10, unidad: '€',
      iniciativa: 'Farmacias, Día de los Abuelos y «Recomienda a un amigo»', resp: 'Dir. Comercial', roles: ['DCOM', 'CMO'], causa: ['C5', 'F1'] },
    { id: 'P5', p: 'P', orig: false, nombre: 'Privacidad y legalidad desde el diseño', linea: 'Nuevos mercados',
      kpi: 'Incidencias de protección de datos', formula: 'Nº de incidencias notificadas al DPD', fuente: 'Registro del DPD', freq: 'Mensual',
      meta: 0, metaTxt: '0 incidencias', real: 0, dir: 'down', amber: 0.5, unidad: 'incid.',
      iniciativa: 'Auditoría RGPD + AI Act semestral', resp: 'CTO', roles: ['CTO', 'CEO'], causa: ['C3'] },

    // APRENDIZAJE
    { id: 'A1', p: 'A', orig: true, nombre: 'Equipo formado en gerontología', linea: 'Penetración',
      kpi: 'Horas de formación por persona', formula: 'Horas de formación / plantilla (anualizado)', fuente: 'Registro de RRHH', freq: 'Trimestral',
      meta: 40, metaTxt: '40 h al año', real: 31, dir: 'up', amber: 6, unidad: 'h',
      iniciativa: 'Plan de formación en gerontología', resp: 'COO (RRHH)', roles: ['COO'], causa: ['P2', 'P3'] },
    { id: 'A2', p: 'A', orig: true, nombre: 'Mejora continua de la IA', linea: 'Nuevos productos',
      kpi: 'Precisión de la detección', formula: 'Alertas confirmadas / alertas generadas × 100 (validación clínica)', fuente: 'Panel de validación', freq: 'Mensual',
      meta: 85, metaTxt: '≥ 85 %', real: 86, dir: 'up', amber: 5, unidad: '%',
      iniciativa: 'Actualización mensual del modelo', resp: 'CTO', roles: ['CTO'], causa: ['P1'] },
    { id: 'A3', p: 'A', orig: true, nombre: 'Cultura de privacidad', linea: 'Penetración',
      kpi: 'Plantilla formada en RGPD', formula: 'Personas con formación RGPD vigente / plantilla × 100', fuente: 'Registro de RRHH', freq: 'Semestral',
      meta: 100, metaTxt: '100 %', real: 100, dir: 'up', amber: 5, unidad: '%',
      iniciativa: 'Formación inicial y reciclaje anual', resp: 'COO (RRHH)', roles: ['COO'], causa: ['P5'] },
    { id: 'A4', p: 'A', orig: false, nombre: 'Tecnología robusta con doble proveedor', linea: 'Nuevos mercados',
      kpi: 'Disponibilidad del servicio', formula: 'Minutos en servicio / minutos totales × 100', fuente: 'Monitorización de la nube', freq: 'Diaria',
      meta: 99.9, metaTxt: '≥ 99,9 %', real: 99.95, dir: 'up', amber: 0.3, unidad: '%',
      iniciativa: 'Contratos con dos proveedores de IA en la UE', resp: 'CTO', roles: ['CTO'], causa: ['P1', 'P2'] }
  ];

  /* ---------- Meta del periodo (senda) ----------
     F1: 2.000 usuarios al cierre del año 1 → 2.600 en el mes 18 (lineal).
     C5: 5 convenios en 24 meses (lineal). */
  function metaPeriodo(o, mes = PROJECT.mesActual) {
    if (o.id === 'F1') return mes < 12 ? Math.round(2000 * mes / 12) : Math.round(2000 + (2600 - 2000) * Math.min(1, Math.max(0, (mes - 12) / 6)));
    if (o.id === 'C5') return +(5 * Math.min(1, mes / 24)).toFixed(1);
    // Meses anteriores: la meta sigue una senda progresiva (algo más exigente que la mejora real simulada)
    const back = Math.min(11, Math.max(0, PROJECT.mesActual - mes));
    if (!back || typeof o.meta !== 'number') return o.meta;
    const k = Math.abs(o.meta || 1) * 0.27 * back / 12;
    return +(o.dir === 'up' ? o.meta - k : o.meta + k).toFixed(2);
  }

  /* ---------- Semáforo ---------- */
  function status(o, value, mes) {
    const v = value ?? o.real;
    const meta = metaPeriodo(o, mes);
    const gap = o.dir === 'up' ? meta - v : v - meta; // >0 = por debajo de lo deseado
    if (gap <= 0) return 'verde';
    if (gap <= o.amber) return 'ambar';
    return 'rojo';
  }

  /* ---------- Series históricas simuladas (para fichas) ---------- */
  function rng(seed) { let s = seed; return () => (s = (s * 9301 + 49297) % 233280) / 233280; }
  function history(o, months = 12) {
    const r = rng(o.id.charCodeAt(0) * 31 + o.id.charCodeAt(1));
    const out = [];
    for (let i = 0; i < months; i++) {
      const t = (i + 1) / months;
      let start;
      if (o.id === 'F1') start = 100;
      else if (o.dir === 'up') start = o.real - Math.abs(o.meta) * 0.35;
      else start = o.real + Math.abs(o.meta || 1) * 0.35 + (o.meta === 0 ? 2 : 0);
      let v = start + (o.real - start) * t + (r() - 0.5) * Math.abs(o.meta || 1) * 0.06;
      if (i === months - 1) v = o.real;
      out.push(+v.toFixed(2));
    }
    return out;
  }

  /* ---------- Modelo financiero (36 meses) ----------
     Usuarios crecen linealmente dentro de cada año hasta el objetivo de fin de año.
     Ingresos = usuarios × ingreso medio; costes = fijos del año + usuarios × coste variable.
     Con los valores por defecto reproduce: 168k/366k · 588k/567k · 1.260k/915k */
  function finance(opts = {}) {
    const o = Object.assign({
      usuarios: PROJECT.escenarios.esperado.usuarios.slice(),
      ingresoMedio: PROJECT.unitario.ingresoMedio,
      costeVariable: PROJECT.unitario.costeVariable,
      fijos: PROJECT.costesFijosAnio.slice(),
      retrasoCobro: 0, // meses
      financiacion: 450000,
      inversion: 250000
    }, opts);
    const months = [];
    let cash = o.financiacion - o.inversion;
    let prevEnd = 0;
    const revenues = [];
    let bePoint = null, minCash = { v: Infinity, m: 0 };
    for (let y = 0; y < 3; y++) {
      const end = o.usuarios[y];
      for (let k = 1; k <= 12; k++) {
        const m = y * 12 + k;
        // promedio del mes (crecimiento lineal desde prevEnd hasta end)
        const u = prevEnd + (end - prevEnd) * (k - 0.5) / 12;
        const uEnd = prevEnd + (end - prevEnd) * k / 12;
        const ing = u * o.ingresoMedio;
        const cost = o.fijos[y] + u * o.costeVariable;
        revenues.push(ing);
        const cobro = m - o.retrasoCobro >= 1 ? revenues[m - 1 - o.retrasoCobro] : 0;
        cash += cobro - cost;
        if (bePoint === null && ing >= cost) bePoint = m;
        if (cash < minCash.v) minCash = { v: cash, m };
        months.push({ m, usuarios: Math.round(uEnd), usuariosMedios: u, ingresos: ing, costes: cost, resultado: ing - cost, caja: cash });
      }
      prevEnd = end;
    }
    const years = [0, 1, 2].map(y => {
      const s = months.slice(y * 12, y * 12 + 12);
      const ingresos = s.reduce((a, b) => a + b.ingresos, 0);
      const costes = s.reduce((a, b) => a + b.costes, 0);
      return { anio: y + 1, usuarios: o.usuarios[y], ingresos, costes, resultado: ingresos - costes, caja: s[11].caja };
    });
    const margen = o.ingresoMedio - o.costeVariable;
    return {
      opts: o, months, years,
      margen,
      puntoMuerto: margen > 0 ? o.fijos.map(f => Math.ceil(f / margen)) : [Infinity, Infinity, Infinity],
      mesPuntoMuerto: bePoint,
      cajaMinima: minCash
    };
  }

  /* ---------- Estado compartido entre apps ---------- */
  const KEY = 'vozamiga.demo.v1';
  const dayKey = (off = 0) => { const d = new Date(); d.setDate(d.getDate() + off); const z = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`; };
  const defaults = () => ({
    perfil: { mayor: 'Carmen', edad: 79, ciudad: 'Zaragoza' },
    familiares: [
      { nombre: 'Laura', relacion: 'Hija', tel: '600 000 001', avisos: true },
      { nombre: 'Pablo', relacion: 'Nieto', tel: '600 000 002', avisos: true },
      { nombre: 'Marta', relacion: 'Vecina', tel: '600 000 003', avisos: false }
    ],
    recordatorios: [
      { id: 'r1', tipo: 'med', texto: 'la pastilla de la tensión', hora: '10:00' },
      { id: 'r2', tipo: 'med', texto: 'el Sintrom (media pastilla)', hora: '20:00' },
      { id: 'r3', tipo: 'cita', texto: 'la cita con la doctora Ruiz en el centro de salud', hora: 'jueves a las 11:30' }
    ],
    memoria: { nieto: 'Pablo', gusto: 'las jotas y la huerta' },
    objetos: {},            // memoria de objetos de Carmen («las llaves, en el cajón»): solo en su altavoz
    mensajes: [             // mensajes que la familia deja para que VozAmiga se los lea
      { id: 'm0', ts: Date.now() - 3 * 3600000, de: 'Laura', para: 'Carmen', texto: 'Mamá, el domingo vamos a comer contigo. ¡Te quiero!', leido: false }
    ],
    temas: ['las fiestas del Pilar', 'cómo va la huerta', 'el viaje de Pablo a Valencia'], // temas que la IA sacará en la charla
    agenda: [
      { id: 'a1', dia: dayKey(0), hora: '18:00', texto: 'videollamada con Pablo' },
      { id: 'a2', dia: dayKey(1), hora: '12:00', texto: 'visita de Marta, la vecina' },
      { id: 'a3', dia: dayKey(3), hora: '11:30', texto: 'cita con la doctora Ruiz' }
    ],
    cumples: [
      { nombre: 'Pablo', relacion: 'nieto', fecha: '03-14' },
      { nombre: 'Laura', relacion: 'hija', fecha: '09-22' },
      { nombre: 'Marta', relacion: 'vecina', fecha: '12-20' }
    ],
    plan: 'familia',
    eventos: [] // {id, ts, tipo, ...indicadores}  · nunca texto
  });

  const store = {
    get() {
      try { return Object.assign(defaults(), JSON.parse(localStorage.getItem(KEY) || '{}')); }
      catch (e) { return defaults(); }
    },
    set(state) { localStorage.setItem(KEY, JSON.stringify(state)); },
    update(fn) { const s = store.get(); fn(s); store.set(s); return s; },
    reset() { localStorage.removeItem(KEY); bc && bc.postMessage({ tipo: 'reset' }); }
  };

  let bc = null;
  try { bc = new BroadcastChannel('vozamiga'); } catch (e) { /* sin soporte */ }
  const listeners = [];
  function on(cb) { listeners.push(cb); }
  function fire(ev) { listeners.forEach(cb => { try { cb(ev); } catch (e) { console.error(e); } }); }
  if (bc) bc.onmessage = (m) => fire(m.data);
  // Respaldo: evento storage (otras pestañas) si BroadcastChannel no existe
  window.addEventListener('storage', (e) => { if (!bc && e.key === KEY) fire({ tipo: 'sync' }); });

  function emit(tipo, datos = {}) {
    const ev = Object.assign({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), ts: Date.now(), tipo }, datos);
    store.update(s => { s.eventos.push(ev); if (s.eventos.length > 400) s.eventos.splice(0, s.eventos.length - 400); });
    bc && bc.postMessage(ev);
    fire(ev);
    return ev;
  }
  function updateEvent(id, patch) {
    let found;
    store.update(s => { found = s.eventos.find(e => e.id === id); if (found) Object.assign(found, patch); });
    if (found) { const ev = Object.assign({}, found, { tipo: 'update', ref: found.tipo }); bc && bc.postMessage(ev); fire(ev); }
  }

  /* ---------- Historial simulado de bienestar (familia) ---------- */
  function semanaSimulada(offsetSemanas = 0) {
    const r = rng(77 + offsetSemanas * 13);
    const dias = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
    return dias.map((d, i) => ({
      dia: d,
      animo: Math.max(2, Math.min(5, Math.round((3.6 + (r() - 0.45) * 1.8 - offsetSemanas * 0.15) * 10) / 10)),
      minutos: Math.round(14 + r() * 22),
      medicacion: r() > 0.12 ? 1 : 0,
      juegos: Math.round(r() * 2)
    }));
  }

  /* ---------- Utilidades de formato ---------- */
  // Formato español con separador de miles siempre (también en números de 4 cifras: 2.380)
  const group = (v, d = 0) => {
    const [i, dec] = Math.abs(Number(v)).toFixed(d).split('.');
    return i.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (dec ? ',' + dec : '');
  };
  const fmt = {
    eur: (v, d = 0) => (v < 0 ? '−' : '') + group(v, d) + ' €',
    k: (v) => (v < 0 ? '−' : '') + group(Math.round(Math.abs(v) / 1000)) + ' k€',
    n: (v, d = 0) => (v < 0 ? '−' : '') + group(v, d),
    hora: (ts) => new Date(ts).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }),
    fecha: (ts) => new Date(ts).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })
  };

  window.VA = { dayKey, metaPeriodo, PROJECT, PERSPECTIVAS: P, MAP, status, history, finance, store, emit, on, updateEvent, semanaSimulada, fmt };
})();
