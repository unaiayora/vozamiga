/* VozAmiga · App de la familia (Laura). De tú. Solo indicadores, nunca conversaciones.
   Inicio (anillos, llamadas entrantes, actividad) · Bienestar (semana, mapa de calor, informe PDF)
   · Hablar (mensajes que VozAmiga lee en voz alta, temas, llamadas) · Alertas · Cuidados. */
(function () {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const S = () => VA.store.get();
  const COLORS = ['#ff7a5c', '#8fb39a', '#2b4277'];
  const PIN = '2026'; // PIN de demostración (ver README)
  const esc = (t) => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  let user = sessionStorage.getItem('va.familia.user');

  /* ---------- Modo oscuro ---------- */
  const phone = $('#phone');
  if (localStorage.getItem('va.fam.dark') !== '0') phone.classList.add('dark'); // por defecto, el azul profundo de la web
  $('#themeBtn').addEventListener('click', () => { const d = phone.classList.toggle('dark'); localStorage.setItem('va.fam.dark', d ? '1' : '0'); $('#themeBtn').textContent = d ? '☀️' : '🌙'; renderCharts(); });
  $('#themeBtn').textContent = phone.classList.contains('dark') ? '☀️' : '🌙';

  /* ---------- Login ---------- */
  function renderWho() {
    const fams = S().familiares;
    $('#whoList').innerHTML = fams.map((f, i) => `<button type="button" data-n="${esc(f.nombre)}" class="${i === 0 ? 'on' : ''}"><span class="av" style="background:${COLORS[i % 3]}">${esc(f.nombre[0])}</span><span><b>${esc(f.nombre)}</b><small>${esc(f.relacion)} de ${esc(S().perfil.mayor)}</small></span></button>`).join('');
    $('#whoList').querySelectorAll('button').forEach(b => b.addEventListener('click', () => {
      $('#whoList').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
      $('#pin').focus();
    }));
  }
  $('#pinForm').addEventListener('submit', (e) => {
    e.preventDefault();
    if ($('#pin').value !== PIN) { $('#pinErr').textContent = 'PIN incorrecto. Inténtalo de nuevo.'; $('#pin').value = ''; $('#pin').classList.remove('shake'); void $('#pin').offsetWidth; $('#pin').classList.add('shake'); return; }
    user = ($('#whoList .on') || {}).dataset?.n || 'Laura';
    sessionStorage.setItem('va.familia.user', user);
    enter();
  });
  $('#logout').addEventListener('click', () => { sessionStorage.removeItem('va.familia.user'); location.reload(); });

  let relTxt = 'Tu madre';
  function enter() {
    $('#login').hidden = true; $('#app').hidden = false;
    const fam = S().familiares.find(f => f.nombre === user) || S().familiares[0];
    $('#hello').textContent = `Hola, ${user}`;
    $('#logout').textContent = user[0];
    relTxt = { Hija: 'Tu madre', Hijo: 'Tu madre', Nieto: 'Tu abuela', Nieta: 'Tu abuela' }[fam.relacion] || S().perfil.mayor;
    $('#title').dataset.base = `${relTxt} hoy`;
    $('#title').textContent = `${relTxt} hoy`;
    $('#liveCall').textContent = `📞 Llamar a ${fam.relacion === 'Hija' || fam.relacion === 'Hijo' ? 'mamá' : S().perfil.mayor}`;
    renderAll();
    checkIncoming();
  }

  /* ---------- Navegación con indicador animado ---------- */
  const TITLES = { 'v-home': null, 'v-well': 'Bienestar', 'v-talk': 'Hablar con ella', 'v-alerts': 'Alertas', 'v-care': 'Cuidados' };
  const tabs = [...document.querySelectorAll('.tabbar button')];
  tabs.forEach(b => b.addEventListener('click', () => go(b.dataset.v)));
  document.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => go(b.dataset.go)));
  function go(v) {
    const i = tabs.findIndex(x => x.dataset.v === v);
    tabs.forEach(x => x.classList.toggle('on', x.dataset.v === v));
    $('#tabInd').style.transform = `translateX(${i * 100}%)`;
    document.querySelectorAll('.view').forEach(x => x.classList.toggle('on', x.id === v));
    $('#views').scrollTop = 0;
    $('#title').textContent = TITLES[v] || $('#title').dataset.base;
    if (v === 'v-well') renderWeek();
    if (v === 'v-alerts') { seenAlerts = alertsAll().length; updateBadge(); }
    if (v === 'v-talk') { markMsgsSeen(); renderTalk(); }
  }

  /* ---------- Datos de hoy ---------- */
  function today() {
    const d0 = new Date(); d0.setHours(0, 0, 0, 0);
    const ev = S().eventos.filter(e => e.ts >= d0.getTime());
    const min = Math.round(ev.filter(e => e.tipo === 'charla').reduce((a, e) => a + (e.segundos || 0), 0) / 60);
    const moods = ev.filter(e => e.tipo === 'animo').map(e => e.valor);
    const mood = moods.length ? moods.reduce((a, b) => a + b, 0) / moods.length : null;
    const med = ev.filter(e => e.tipo === 'medicacion');
    const games = ev.filter(e => e.tipo === 'juego');
    const acts = ev.filter(e => e.tipo === 'actividad' || e.tipo === 'juego' || e.tipo === 'rutina');
    const alerts = ev.filter(e => e.tipo === 'alerta');
    return { ev, min, mood, med, games, acts, alerts };
  }
  const moodTxt = (m) => m == null ? '—' : m >= 4 ? 'Alegre' : m >= 3 ? 'Estable' : m >= 2.3 ? 'Algo bajo' : 'Bajo';
  const moodEmoji = (m) => m == null ? '🙂' : m >= 4 ? '😊' : m >= 3 ? '🙂' : m >= 2.3 ? '😐' : '😔';
  const ACT_IC = { tiempo: '⛅', chiste: '😄', cuento: '📖', música: '🎵', receta: '🍳', respiración: '🌬️', gimnasia: '🤸', agenda: '🗓️', curiosidad: '💡', refrán: '🗣️' };

  function renderHome() {
    const t = today(), s = S(), name = s.perfil.mayor;
    const open = t.alerts.filter(a => a.estado !== 'resuelta');
    const urg = open.some(a => a.nivel === 'urgente');
    const warn = !urg && (open.length > 0 || (t.mood != null && t.mood < 2.6));
    const card = $('#heroCard');
    card.classList.toggle('bad', urg); card.classList.toggle('warn', warn);
    $('#stLabel').textContent = urg ? 'Ha pedido ayuda' : open.length ? 'Alerta en revisión' : (t.mood != null && t.mood < 2.6) ? 'Algo baja de ánimo' : 'Está bien';
    $('#stBig').textContent = t.min ? `${name} ha charlado ${t.min} min hoy` : `${name} aún no ha charlado hoy`;
    $('#moodFace').textContent = urg ? '🆘' : moodEmoji(t.mood);
    $('#stUpd').textContent = t.ev.length ? 'Última actividad · ' + VA.fmt.hora(t.ev[t.ev.length - 1].ts) : 'Sin actividad todavía';
    $('#whoRing').style.setProperty('--p', Math.min(100, Math.round((t.mood || 3.5) / 5 * 100)));
    $('#whoRing span').textContent = name[0];

    // Anillos de bienestar
    const meds = s.recordatorios.filter(r => r.tipo === 'med').length || 1;
    const R = [
      { k: 'Charla', v: t.min, goal: 30, u: 'min', c: '#ff7a5c', sub: 'objetivo 30 min' },
      { k: 'Medicación', v: Math.min(t.med.length, meds), goal: meds, u: `/${meds}`, c: '#8fb39a', sub: 'tomas confirmadas' },
      { k: 'Actividad', v: t.acts.length, goal: 3, u: '', c: '#6b8cd6', sub: 'juegos, música, ejercicio…' }
    ];
    const rad = [52, 40, 28];
    $('#rings').innerHTML = R.map((r, i) => { const C = 2 * Math.PI * rad[i], p = Math.min(1, r.v / r.goal); return `<circle cx="60" cy="60" r="${rad[i]}" stroke="${r.c}" stroke-opacity=".15" stroke-width="10"/><circle cx="60" cy="60" r="${rad[i]}" stroke="${r.c}" stroke-width="10" stroke-dasharray="${C}" stroke-dashoffset="${C}" data-off="${C * (1 - p)}"/>`; }).join('');
    requestAnimationFrame(() => requestAnimationFrame(() => $('#rings').querySelectorAll('[data-off]').forEach(c => c.style.strokeDashoffset = c.dataset.off)));
    $('#ringsLeg').innerHTML = R.map(r => `<li><i style="background:${r.c}"></i>${r.k}<b>${r.v}${r.u === 'min' ? ' min' : r.u}</b><small>${r.sub}</small></li>`).join('');

    // Actividad (solo indicadores)
    const items = t.ev.filter(e => !['charla', 'config', 'update', 'mensaje-leido'].includes(e.tipo)).slice(-14).reverse();
    const firstCharla = t.ev.find(e => e.tipo === 'charla');
    const rows = items.map(e => {
      const m = {
        animo: ['💬', `Ánimo detectado: ${moodTxt(e.valor).toLowerCase()}`],
        medicacion: ['💊', 'Ha confirmado la medicación'],
        juego: ['🧩', `${e.juego === 'refranes' ? 'Refranes' : e.juego === 'adivinanzas' ? 'Adivinanzas' : 'Juego de memoria'}: ${e.aciertos}/3`],
        alerta: [e.nivel === 'urgente' ? '🆘' : e.nivel === 'info' ? 'ℹ️' : '⚠️', e.nivel === 'urgente' ? 'Ha pedido ayuda por voz' : e.motivo],
        nota: ['✅', 'Ha indicado que está bien'],
        actividad: [ACT_IC[e.actividad] || (String(e.actividad).startsWith('juego') ? '🧩' : '✨'), `Actividad: ${e.actividad}`],
        sintoma: ['🩹', `Ha comentado una molestia (${e.zona})`],
        llamada: ['📞', `Ha llamado a ${e.a}`],
        mensaje: e.para === name ? ['✉️', `Mensaje de ${e.de} enviado`] : ['🎙️', 'Te ha enviado un mensaje de voz'],
        rutina: ['🌙', 'Rutina de buenas noches']
      }[e.tipo] || ['•', e.tipo];
      return `<li data-id="${e.id}"><span class="ic">${m[0]}</span>${esc(m[1])}<time>${VA.fmt.hora(e.ts)}</time></li>`;
    });
    if (firstCharla) rows.push(`<li><span class="ic">☀️</span>Primera charla del día<time>${VA.fmt.hora(firstCharla.ts)}</time></li>`);
    $('#feed').innerHTML = rows.join('') || `<li class="empty">Sin actividad todavía hoy. Abre la app de ${esc(name)} para probar.</li>`;
  }

  /* ---------- Llamadas entrantes desde el altavoz ---------- */
  let ringing = null;
  function checkIncoming() {
    const c = S().eventos.filter(e => e.tipo === 'llamada' && e.estado === 'sonando' && Date.now() - e.ts < 25000 && e.a === user).pop();
    ringing = c || null;
    $('#incoming').hidden = !c;
    if (c) { $('#incT').textContent = `${S().perfil.mayor} quiere hablar contigo`; $('#incS').textContent = `Te ha llamado por voz a las ${VA.fmt.hora(c.ts)}`; }
  }
  function answer(estado) {
    if (!ringing) return;
    VA.updateEvent(ringing.id, { estado, respondidaPor: user, respondidaTs: Date.now() });
    $('#callscreen').hidden = true; $('#incoming').hidden = true;
    toast(estado === 'aceptada' ? `📞 En llamada con ${S().perfil.mayor}` : '⏳ Le hemos dicho que la llamas en 10 minutos');
    ringing = null; stopRing();
  }
  $('#incOk').addEventListener('click', () => answer('aceptada'));
  $('#incLater').addEventListener('click', () => answer('luego'));
  $('#csOk').addEventListener('click', () => answer('aceptada'));
  $('#csLater').addEventListener('click', () => answer('luego'));
  let ringTimer = null;
  function ring() {
    stopRing();
    const play = () => { try { const ctx = new (window.AudioContext || window.webkitAudioContext)(); [0, .4].forEach(t => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = 660; o.type = 'sine'; o.connect(g); g.connect(ctx.destination); g.gain.setValueAtTime(.12, ctx.currentTime + t); g.gain.exponentialRampToValueAtTime(.001, ctx.currentTime + t + .35); o.start(ctx.currentTime + t); o.stop(ctx.currentTime + t + .36); }); } catch (e) { } };
    play(); ringTimer = setInterval(play, 2200);
    setTimeout(stopRing, 24000);
  }
  function stopRing() { clearInterval(ringTimer); }

  /* ---------- Semana / bienestar ---------- */
  let chMood, chMin, chAct;
  function weekData() {
    const w = VA.semanaSimulada(0), prev = VA.semanaSimulada(1);
    const idx = (new Date().getDay() + 6) % 7; // lunes = 0
    const t = today();
    const days = w.map((d, i) => i > idx ? { dia: d.dia, animo: null, minutos: null, medicacion: null, juegos: null } : Object.assign({}, d));
    if (t.ev.length) days[idx] = { dia: w[idx].dia, animo: t.mood ?? w[idx].animo, minutos: Math.max(t.min, 0), medicacion: t.med.length ? 1 : 0, juegos: t.games.length };
    const day = 86400000, now = Date.now();
    S().eventos.filter(e => e.tipo === 'animo' && String(e.fuente).startsWith('simulado')).forEach(e => { const back = Math.round((now - e.ts) / day); const k = idx - back; if (k >= 0) days[k].animo = e.valor; });
    return { days, prev, idx };
  }
  function renderWeek() {
    const { days, prev, idx } = weekData();
    const valid = days.filter(d => d.animo != null);
    const avg = valid.reduce((a, d) => a + d.animo, 0) / (valid.length || 1);
    const avgPrev = prev.reduce((a, d) => a + d.animo, 0) / prev.length;
    const minTot = valid.reduce((a, d) => a + d.minutos, 0);
    const medPct = Math.round(valid.reduce((a, d) => a + d.medicacion, 0) / (valid.length || 1) * 100);
    const monday = new Date(); monday.setDate(monday.getDate() - idx);
    $('#weekRange').textContent = 'Semana del ' + monday.toLocaleDateString('es-ES', { day: 'numeric', month: 'long' });
    const diff = avg - avgPrev;
    $('#weekTrend').textContent = Math.abs(diff) < 0.15 ? 'Ánimo similar a la semana pasada.' : diff > 0 ? `Ánimo mejor que la semana pasada (+${VA.fmt.n(diff, 1)}).` : `Ánimo algo más bajo que la semana pasada (${VA.fmt.n(diff, 1)}). Quizá le haga ilusión una llamada.`;
    $('#moodAvg').textContent = VA.fmt.n(avg, 1) + '/5';
    $('#minTot').textContent = minTot + ' min';
    $('#wMed').textContent = medPct + ' %';
    $('#wGames').textContent = valid.reduce((a, d) => a + d.juegos, 0) + ' juegos';
    renderHeat();
    renderCharts();
  }
  function renderCharts() {
    if (!window.Chart || $('#app').hidden || !$('#v-well').classList.contains('on')) return;
    const { days, prev, idx } = weekData();
    const dark = phone.classList.contains('dark');
    const tick = dark ? '#9aa3bb' : '#6b7287', grid = dark ? 'rgba(255,255,255,.06)' : 'rgba(19,33,63,.06)';
    const labels = days.map(d => d.dia);
    const base = { responsive: true, animation: { duration: 900, easing: 'easeOutQuart' }, plugins: { legend: { display: false } }, scales: { x: { grid: { display: false }, ticks: { color: tick } }, y: { grid: { color: grid }, ticks: { color: tick } } } };
    [chMood, chMin, chAct].forEach(c => c && c.destroy());
    const ctx = $('#chMood').getContext('2d'); const gr = ctx.createLinearGradient(0, 0, 0, 170); gr.addColorStop(0, 'rgba(255,122,92,.35)'); gr.addColorStop(1, 'rgba(255,122,92,0)');
    chMood = new Chart($('#chMood'), {
      type: 'line',
      data: { labels, datasets: [
        { data: days.map(d => d.animo), borderColor: '#ff7a5c', backgroundColor: gr, fill: true, tension: .42, pointRadius: 5, pointBackgroundColor: '#ff7a5c', pointBorderColor: '#fff', pointBorderWidth: 2, borderWidth: 3 },
        { data: prev.map(d => d.animo), borderColor: tick, borderDash: [4, 4], pointRadius: 0, tension: .4, borderWidth: 1.5 }
      ] },
      options: Object.assign({}, base, { scales: { x: base.scales.x, y: { min: 1, max: 5, ticks: { stepSize: 1, color: tick, callback: v => ['', '😔', '😐', '🙂', '😊', '😄'][v] }, grid: { color: grid } } } })
    });
    chMin = new Chart($('#chMin'), { type: 'bar', data: { labels, datasets: [{ data: days.map(d => d.minutos), backgroundColor: days.map((d, i) => i === idx ? '#ff7a5c' : '#8fb39a'), borderRadius: 10, borderSkipped: false }] }, options: base });
    const act = monthActs();
    chAct = new Chart($('#chAct'), { type: 'doughnut', data: { labels: Object.keys(act), datasets: [{ data: Object.values(act), backgroundColor: ['#ff7a5c', '#8fb39a', '#2b4277', '#f2b33d', '#6b8cd6', '#c58bd6', '#4fb3a9'], borderWidth: 0, hoverOffset: 8 }] }, options: { cutout: '62%', plugins: { legend: { position: 'right', labels: { color: tick, boxWidth: 10, font: { size: 11 } } } } } });
  }
  function monthActs() {
    // base simulada del mes + actividades reales de la demo
    const a = { 'Charla': 38, 'Juegos': 14, 'Música': 9, 'Cuentos': 6, 'Ejercicio': 8, 'Recetas': 4, 'Otros': 5 };
    const map = { música: 'Música', cuento: 'Cuentos', gimnasia: 'Ejercicio', respiración: 'Ejercicio', receta: 'Recetas' };
    S().eventos.forEach(e => { if (e.tipo === 'juego') a['Juegos']++; else if (e.tipo === 'actividad') a[map[e.actividad] || 'Otros']++; else if (e.tipo === 'charla') a['Charla'] += .2; });
    Object.keys(a).forEach(k => a[k] = Math.round(a[k]));
    return a;
  }
  function renderHeat() {
    // patrón simulado y estable (mañanas y tardes) + actividad real de hoy
    let seed = 11; const r = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
    const dias = ['L', 'M', 'X', 'J', 'V', 'S', 'D'], idx = (new Date().getDay() + 6) % 7;
    const real = Array(24).fill(0); today().ev.forEach(e => { if (e.tipo === 'charla') real[new Date(e.ts).getHours()] += 1; });
    let html = '';
    dias.forEach((d, di) => {
      html += `<span>${d}</span>`;
      for (let h = 0; h < 24; h++) {
        let v = 0;
        if (h >= 8 && h <= 22) v = (h >= 9 && h <= 11 ? .75 : h >= 17 && h <= 20 ? .65 : .25) * (0.45 + r() * .8);
        if (di > idx) v = 0;
        if (di === idx) v = Math.max(h > new Date().getHours() ? 0 : v * .6, Math.min(1, real[h] / 4));
        html += `<i style="background:rgba(255,122,92,${v ? (.12 + v * .85).toFixed(2) : .05})" title="${d} ${h}:00"></i>`;
      }
    });
    $('#heat').innerHTML = html;
  }

  /* ---------- Hablar: mensajes, temas y llamadas ---------- */
  function renderTalk() {
    const s = S(), name = s.perfil.mayor;
    $('#chatName').textContent = name;
    const ms = (s.mensajes || []).filter(m => m.para === name || m.de === name).slice(-30);
    $('#chat').innerHTML = ms.map(m => {
      const mine = m.de !== name;
      const st = mine ? (m.leido ? `✓✓ Escuchado ${VA.fmt.hora(m.leido)}` : '✓ Enviado') : VA.fmt.hora(m.ts);
      return `<div class="bubble ${mine ? 'me' : 'her'}">${mine && m.de !== user ? `<b style="font-size:.72rem">${esc(m.de)}</b><br>` : ''}${esc(m.texto)}<small>${st}</small></div>`;
    }).join('') || '<p class="small-note" style="text-align:center">Aún no hay mensajes. Escribe uno y VozAmiga se lo leerá.</p>';
    $('#chat').scrollTop = 1e6;
    $('#topics').innerHTML = (s.temas || []).map((t, i) => `<li>${esc(t)}<button data-t="${i}" aria-label="Quitar">✕</button></li>`).join('') || '<li>Sin temas</li>';
    $('#topics').querySelectorAll('[data-t]').forEach(b => b.addEventListener('click', () => { VA.store.update(s => s.temas.splice(+b.dataset.t, 1)); VA.emit('config', { cambio: 'temas' }); renderTalk(); }));
    const calls = s.eventos.filter(e => e.tipo === 'llamada').slice(-6).reverse();
    const stTxt = { sonando: 'sonando…', aceptada: '✓ atendida', luego: '⏳ en 10 min', perdida: '✕ perdida' };
    $('#calls').innerHTML = calls.map(c => `<li><span>📞 ${esc(name)} → ${esc(c.a)} · ${VA.fmt.hora(c.ts)}</span><span class="st">${stTxt[c.estado] || c.estado}</span></li>`).join('') || '<li>Sin llamadas todavía. Di «llama a Laura» en la app de Carmen.</li>';
  }
  function send(texto) {
    texto = texto.trim(); if (!texto) return;
    const m = { id: 'm' + Date.now(), ts: Date.now(), de: user, para: S().perfil.mayor, texto, leido: false };
    VA.store.update(s => { s.mensajes.push(m); });
    VA.emit('mensaje', { ref: m.id, de: user, para: m.para });
    renderTalk();
    toast(`✉️ Enviado. VozAmiga se lo leerá a ${m.para} en voz alta.`);
  }
  $('#composer').addEventListener('submit', e => { e.preventDefault(); send($('#msgIn').value); $('#msgIn').value = ''; });
  $('#chips').querySelectorAll('button').forEach(b => b.addEventListener('click', () => send(b.textContent)));
  $('#addTopic').addEventListener('submit', e => { e.preventDefault(); const v = $('#topicIn').value.trim(); if (!v) return; VA.store.update(s => { (s.temas = s.temas || []).push(v); }); VA.emit('config', { cambio: 'temas' }); $('#topicIn').value = ''; renderTalk(); });
  const msgKey = 'va.fam.msgseen';
  function unreadFromHer() { const name = S().perfil.mayor; const seen = +(sessionStorage.getItem(msgKey) || 0); return (S().mensajes || []).filter(m => m.de === name && m.ts > seen).length; }
  function markMsgsSeen() { sessionStorage.setItem(msgKey, Date.now()); updateBadge(); }

  /* ---------- Alertas ---------- */
  function alertsAll() {
    const day = 86400000, now = Date.now();
    const sim = [
      { id: 'h1', ts: now - 12 * day, tipo: 'alerta', nivel: 'deteccion', motivo: 'Ánimo bajo sostenido 3 días', estado: 'resuelta', sim: true },
      { id: 'h2', ts: now - 26 * day, tipo: 'alerta', nivel: 'info', motivo: 'No confirmó la medicación de la noche', estado: 'resuelta', sim: true }
    ];
    return S().eventos.filter(e => e.tipo === 'alerta').concat(sim).sort((a, b) => b.ts - a.ts);
  }
  let seenAlerts = +(sessionStorage.getItem('va.seen') || 0);
  function updateBadge() {
    sessionStorage.setItem('va.seen', seenAlerts);
    const n = alertsAll().length - seenAlerts;
    $('#badge').hidden = n <= 0; $('#badge').textContent = n;
    const m = unreadFromHer(); $('#badgeMsg').hidden = !m; $('#badgeMsg').textContent = m;
  }
  function renderAlerts() {
    const list = alertsAll();
    const step = (on, txt) => `<span class="${on ? 'done' : ''}">${txt}</span>`;
    $('#alerts').innerHTML = list.map(a => {
      const rev = ['revisada', 'resuelta'].includes(a.estado), res = a.estado === 'resuelta';
      const steps = a.nivel === 'urgente'
        ? step(true, 'Detectada') + step(true, 'Aviso inmediato') + step(rev, 'Equipo') + step(res, 'Resuelta')
        : step(true, 'Detectada') + step(rev || a.nivel === 'info', 'Revisada') + step(rev || a.nivel === 'info', 'Te avisamos') + step(res, 'Resuelta');
      const title = a.nivel === 'urgente' ? '🆘 Ha pedido ayuda' : a.nivel === 'deteccion' ? '⚠️ Detección temprana' : 'ℹ️ Aviso';
      const when = new Date(a.ts).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }) + ' · ' + VA.fmt.hora(a.ts);
      return `<li class="${a.nivel}"><div class="a-h">${title}<time>${when}</time></div><p>${esc(a.motivo)}${a.sim ? ' · (historial simulado)' : ''}</p><div class="steps">${steps}</div>${!res && !a.sim ? `<button class="act" data-res="${a.id}">Ya he hablado con ella, todo bien</button>` : ''}</li>`;
    }).join('');
    $('#alerts').querySelectorAll('[data-res]').forEach(b => b.addEventListener('click', () => VA.updateEvent(b.dataset.res, { estado: 'resuelta', resueltaPor: user, resueltaTs: Date.now() })));
    updateBadge();
  }

  /* ---------- Cuidados ---------- */
  function renderCare() {
    const s = S();
    const hoy = VA.dayKey(0);
    const ag = (s.agenda || []).filter(a => a.dia >= hoy).sort((a, b) => (a.dia + a.hora).localeCompare(b.dia + b.hora));
    $('#agenda').innerHTML = ag.map(a => { const d = new Date(a.dia + 'T12:00'); return `<li class="${a.dia === hoy ? 'today' : ''}"><div class="d">${d.toLocaleDateString('es-ES', { weekday: 'short' })}<b>${d.getDate()}</b></div><span>${esc(a.texto)}<br><small style="color:var(--mut)">${esc(a.hora)}</small></span><button data-ag="${a.id}" aria-label="Quitar">✕</button></li>`; }).join('') || '<li>Sin planes. ¡Añade alguno!</li>';
    $('#agenda').querySelectorAll('[data-ag]').forEach(b => b.addEventListener('click', () => { VA.store.update(s => { s.agenda = s.agenda.filter(a => a.id !== b.dataset.ag); }); VA.emit('config', { cambio: 'agenda' }); renderCare(); }));
    $('#rems').innerHTML = s.recordatorios.map(r => `<li>${r.tipo === 'med' ? '💊' : '🩺'} <span>${esc(r.texto.charAt(0).toUpperCase() + r.texto.slice(1))}</span><b>${esc(r.hora)}</b><button data-del="${r.id}" aria-label="Eliminar">✕</button></li>`).join('');
    $('#rems').querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', () => { VA.store.update(s => { s.recordatorios = s.recordatorios.filter(r => r.id !== b.dataset.del); }); VA.emit('config', { cambio: 'recordatorio eliminado' }); renderCare(); }));
    const now = new Date(); now.setHours(0, 0, 0, 0);
    $('#bdays').innerHTML = (s.cumples || []).map(c => { const [m, d] = c.fecha.split('-').map(Number); const dt = new Date(now.getFullYear(), m - 1, d); if (dt < now) dt.setFullYear(dt.getFullYear() + 1); return { c, dt, n: Math.round((dt - now) / 864e5) }; }).sort((a, b) => a.n - b.n)
      .map(({ c, dt, n }) => `<li>🎂 ${esc(c.nombre)} <small style="color:var(--mut)">(${esc(c.relacion)})</small><b>${n === 0 ? '¡hoy!' : dt.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }) + ' · ' + n + ' d'}</b></li>`).join('');
    $('#fams').innerHTML = s.familiares.map((f, i) => `<li><span class="av" style="width:34px;height:34px;border-radius:50%;display:grid;place-items:center;color:#fff;flex:none;background:${COLORS[i % 3]}">${esc(f.nombre[0])}</span><span><b>${esc(f.nombre)}</b> · ${esc(f.relacion)}</span><button class="sw ${f.avisos ? 'on' : ''}" data-f="${i}" aria-label="Avisos para ${esc(f.nombre)}"></button></li>`).join('');
    $('#fams').querySelectorAll('[data-f]').forEach(b => b.addEventListener('click', () => { VA.store.update(s => { s.familiares[b.dataset.f].avisos = !s.familiares[b.dataset.f].avisos; }); VA.emit('config', { cambio: 'avisos familiares' }); renderCare(); }));
  }
  $('#agDay').value = VA.dayKey(1);
  $('#addAg').addEventListener('submit', e => {
    e.preventDefault();
    const texto = $('#agText').value.trim(); if (!texto) return;
    VA.store.update(s => { (s.agenda = s.agenda || []).push({ id: 'a' + Date.now(), dia: $('#agDay').value, hora: $('#agHour').value, texto: texto.charAt(0).toLowerCase() + texto.slice(1) }); });
    VA.emit('config', { cambio: 'agenda' }); $('#agText').value = ''; renderCare(); toast('🗓️ Añadido. VozAmiga se lo recordará a ' + S().perfil.mayor + '.');
  });
  $('#addRem').addEventListener('submit', (e) => {
    e.preventDefault();
    const tipo = $('#remType').value, texto = $('#remText').value.trim(), hora = $('#remHour').value;
    if (!texto) return;
    VA.store.update(s => { s.recordatorios.push({ id: 'r' + Date.now(), tipo, texto: texto.charAt(0).toLowerCase() + texto.slice(1), hora }); });
    VA.emit('config', { cambio: 'recordatorio añadido' });
    $('#remText').value = ''; renderCare();
  });
  $('#wipe').addEventListener('click', () => {
    if (confirm('Se borrarán todos los datos de la demostración (derecho de supresión, RGPD). ¿Continuar?')) { VA.store.reset(); renderAll(); }
  });

  /* ---------- Informe mensual (imprimir / guardar como PDF) ---------- */
  function report() {
    const s = S(), name = s.perfil.mayor, { days } = weekData();
    const valid = days.filter(d => d.animo != null);
    const avg = valid.reduce((a, d) => a + d.animo, 0) / (valid.length || 1);
    const act = monthActs();
    const al = alertsAll();
    const mes = new Date().toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });
    const chartImg = chMood ? chMood.toBase64Image() : '';
    $('#report').innerHTML = `
      <p style="font-family:monospace;letter-spacing:.1em;color:#d6553a">VOZAMIGA · INFORME DE BIENESTAR</p>
      <h1>${esc(name)} · ${mes}</h1>
      <p>Preparado para ${esc(user)} el ${VA.fmt.fecha(Date.now())}. Solo indicadores: este informe no contiene conversaciones.</p>
      <div class="k"><div><b>${VA.fmt.n(avg, 1)}/5</b>ánimo medio</div><div><b>${valid.reduce((a, d) => a + d.minutos, 0)} min</b>charla esta semana</div><div><b>${Math.round(valid.reduce((a, d) => a + d.medicacion, 0) / (valid.length || 1) * 100)} %</b>medicación</div><div><b>${al.length}</b>alertas del mes</div></div>
      <h2>Evolución del ánimo</h2>${chartImg ? `<img src="${chartImg}" alt="Gráfico de ánimo">` : ''}
      <h2>Actividades del mes</h2><table>${Object.entries(act).map(([k, v]) => `<tr><td>${k}</td><td>${v} sesiones</td></tr>`).join('')}</table>
      <h2>Alertas</h2><table><tr><th>Fecha</th><th>Tipo</th><th>Motivo</th><th>Estado</th></tr>${al.map(a => `<tr><td>${new Date(a.ts).toLocaleDateString('es-ES')}</td><td>${a.nivel}</td><td>${esc(a.motivo)}</td><td>${esc(a.estado)}</td></tr>`).join('')}</table>
      <h2>Recomendaciones</h2><ul><li>${avg < 3 ? 'El ánimo ha estado algo bajo: una visita o una llamada larga le vendrá bien.' : 'El ánimo es estable: mantened las llamadas habituales.'}</li><li>Próximos planes: ${(s.agenda || []).slice(0, 3).map(a => esc(a.texto)).join(', ') || '—'}.</li></ul>
      <p class="foot">Datos de demostración (historial simulado). VozAmiga · Siempre al otro lado.</p>`;
    setTimeout(() => window.print(), 150);
  }
  $('#reportBtn').addEventListener('click', report);
  $('#qaReport').addEventListener('click', () => { go('v-well'); setTimeout(report, 1100); });

  /* ---------- Avisos y alerta en directo ---------- */
  function toast(txt) { const t = $('#toast'); t.textContent = txt; t.hidden = false; clearTimeout(t._t); t._t = setTimeout(() => t.hidden = true, 3200); }
  function beep() {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      [0, .25, .5].forEach(t => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = 880; o.connect(g); g.connect(ctx.destination); g.gain.setValueAtTime(.15, ctx.currentTime + t); g.gain.exponentialRampToValueAtTime(.001, ctx.currentTime + t + .2); o.start(ctx.currentTime + t); o.stop(ctx.currentTime + t + .22); });
    } catch (e) { }
    if (navigator.vibrate && navigator.userActivation && navigator.userActivation.hasBeenActive) navigator.vibrate([200, 100, 200]);
  }
  let liveId = null;
  function showLive(ev) {
    liveId = ev.id;
    const urg = ev.nivel === 'urgente';
    $('.live-in').classList.toggle('det', !urg);
    $('#liveT').textContent = urg ? `${S().perfil.mayor} ha pedido ayuda` : ev.nivel === 'info' ? `Aviso de ${S().perfil.mayor}` : 'Detección temprana en revisión';
    $('#liveP').textContent = urg ? `A las ${VA.fmt.hora(ev.ts)} ha dicho «ayuda». Nuestro equipo de bienestar ya está avisado.` : ev.nivel === 'info' ? `${ev.motivo}. Te lo ha pedido ella. Quizá quieras llamarla.` : `${ev.motivo}. Nuestro equipo de bienestar lo está revisando y te llamará si hace falta.`;
    $('#liveCall').hidden = ev.nivel === 'deteccion';
    $('#live').hidden = false;
    beep();
  }
  $('#liveOk').addEventListener('click', () => {
    $('#live').hidden = true;
    const a = S().eventos.find(e => e.id === liveId);
    if (a && a.nivel !== 'deteccion') VA.updateEvent(liveId, { estado: 'resuelta', resueltaPor: user, resueltaTs: Date.now() });
  });

  /* ---------- Render y tiempo real ---------- */
  function renderAll() {
    if ($('#app').hidden) return;
    renderHome(); renderAlerts(); renderCare(); renderTalk();
    if ($('#v-well').classList.contains('on')) renderWeek();
  }
  VA.on(ev => {
    if ($('#app').hidden) return;
    if (ev.tipo === 'reset') { renderAll(); return; }
    if (ev.tipo === 'alerta') showLive(ev);
    if (ev.tipo === 'llamada' && ev.a === user) { ringing = ev; $('#csName').textContent = S().perfil.mayor; $('#callscreen').hidden = false; ring(); setTimeout(() => { if (ringing && ringing.id === ev.id) $('#callscreen').hidden = true; checkIncoming(); }, 25000); }
    if (ev.tipo === 'mensaje' && ev.de === S().perfil.mayor) { toast(`🎙️ ${ev.de} te ha enviado un mensaje de voz`); beep(); }
    if (ev.tipo === 'update' && ev.ref === 'llamada' && ev.estado !== 'sonando') { $('#callscreen').hidden = true; stopRing(); }
    if (ev.tipo === 'mensaje-leido') toast(`✓✓ ${S().perfil.mayor} ha escuchado tu mensaje`);
    renderAll(); checkIncoming();
    if ($('#v-talk').classList.contains('on')) markMsgsSeen();
    const li = document.querySelector(`#feed li[data-id="${ev.id}"]`); if (li) li.classList.add('new');
  });
  setInterval(() => { if (!$('#app').hidden) { renderHome(); checkIncoming(); } }, 30000);

  renderWho();
  if (user) enter();
})();
