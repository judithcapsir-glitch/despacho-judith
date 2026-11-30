// Despacho de Dirección Financiera · cfo.js · P164 V0.3.1 (30/11/2026 · V0.3.1: en Hoy, tres bloques extra como en el Despacho de Dirección:
//   Lo mío · Delegado (al equipo del CNG) · Espero respuesta (de fuera); «Tu día a día» se queda como está)
// V0.3.0 (30/11/2026 · V0.3.0: enlace al origen —correo, calendario o documento— en Hoy, Finanzas
//   y Gestión; Centro desglosado: ventas de hoy por familia, alquileres, hoy · ya dadas · quedan, próximos 7 días por unidad y buzón con porcentajes)
// V0.2.3 P158e (30/11/2026 · V0.2.3: «Cerrar sesión» que borra la copia local; los contratos ya no se guardan en el dispositivo;
//   la copia local caduca a las 72 h; otra cuenta en el dispositivo se desconecta y borra la copia; aviso en «Dictar»; «Tu día» y «Tus números» abiertos de inicio)
// V0.2.2 (30/11/2026, Judith): todas las secciones plegables, plegadas por defecto; recuerda cuáles abre la titular
// V0.2.1 (28/11/2026): escudo del CNG en el color de la titular, también en el icono
// App propia de la directora financiera del CNG. Cuatro pestañas: Hoy · Finanzas · Gestión · Centro (+ nota rápida por voz).
// «Hoy» responde, por este orden: tu día → ¿cómo estamos de caja? → ¿qué nos deben? → ¿qué tengo que decidir? → ¿qué no estoy viendo?
// → tu día a día (contratos, legal, plazos, me piden, espero respuesta) → lo que viene (15 días).
// Fuentes, todas en SU Supabase y con la regla «solo el titular»: club_escaparate (finanzas_cfo, parte_dia, buzon_equipo, _estado),
// negocio_vivo, asuntos, agenda, contratos, libreta. Lo que no llega se escribe «no disponible»; nunca se pone 0 ni se estima.
(function () {
  'use strict';
  const CFG = (window.DESPACHO_CONFIG && typeof window.DESPACHO_CONFIG === 'object') ? window.DESPACHO_CONFIG : {};
  const EMAIL = String(CFG.titular_email || '').toLowerCase();
  const NOMBRE = CFG.titular_nombre || '';
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const TZ = 'Europe/Madrid';
  const ymd = (d) => new Intl.DateTimeFormat('sv-SE', { timeZone: TZ }).format(d || new Date());
  const masDias = (s, n) => { const d = new Date(s + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const dm = (s) => s ? String(s).slice(8, 10) + '/' + String(s).slice(5, 7) : '';
  const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
  const diaCorto = (s) => DIAS[new Date(s + 'T12:00:00Z').getUTCDay()] + ' ' + dm(s);
  const hora = (iso) => iso ? new Intl.DateTimeFormat('es-ES', { timeZone: TZ, hour: '2-digit', minute: '2-digit' }).format(new Date(iso)) : '';
  const eur = (n) => (typeof n !== 'number' || !isFinite(n)) ? null : new Intl.NumberFormat('es-ES', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2, useGrouping: 'always' }).format(n).replace('-', '−') + ' €';
  const E = (n) => eur(n) || '<span class="nd">no disponible</span>';
  const ND = '<span class="nd">no disponible</span>';
  const corta = (s, n) => { s = String(s || ''); if (s.length <= n) return s; const c = s.slice(0, n); const i = c.lastIndexOf(' '); return (i > n * 0.6 ? c.slice(0, i) : c).replace(/[\s,;:·(]+$/, '') + '…'; };
  const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  // V0.3.0 · enlace al origen de cada dato. Solo https. Un Gmail «u/N» se abre siempre en la cuenta de la titular (authuser),
  // y si el asunto trae el hilo en extra.thread_id sin enlace, se construye. Sin origen conocido no se pinta nada.
  const GM = 'https://mail.google.com/mail/?authuser=' + encodeURIComponent(EMAIL);
  function enlaceDe(x) {
    if (!x) return null;
    let u = typeof x.enlace === 'string' ? x.enlace.trim() : '';
    const ex = x.extra && typeof x.extra === 'object' ? x.extra : {};
    const tid = String(ex.thread_id || ex.threadId || '');
    if (!/^https:\/\/[^\s"'<>]+$/i.test(u)) u = /^[0-9a-f]{10,24}$/i.test(tid) ? GM + '#all/' + tid : '';
    if (!u) return null;
    const m = /^https:\/\/mail\.google\.com\/mail\/u\/\d+\/?(#.+)$/i.exec(u); if (m) u = GM + m[1];
    const tipo = /^https:\/\/mail\.google\.com\//i.test(u) ? 'Correo' : /^https:\/\/(calendar\.google\.com|www\.google\.com\/calendar)/i.test(u) ? 'Calendario'
      : /^https:\/\/(docs|drive)\.google\.com\//i.test(u) ? 'Documento' : 'Abrir';
    return { u, tipo };
  }
  const irA = (l, txt) => l ? '<a class="ir" href="' + esc(l.u) + '" target="_blank" rel="noopener">' + esc(txt || l.tipo) + ' ↗</a>' : '';
  // El CFO Cockpit de un día en el correo de la titular: el asunto es «CFO Cockpit · dd/mm/aa · …».
  function enlaceCfo(dia) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dia || '')) return null;
    return { u: GM + '#search/' + encodeURIComponent('subject:(CFO Cockpit ' + dia.slice(8, 10) + '/' + dia.slice(5, 7) + '/' + dia.slice(2, 4) + ')'), tipo: 'Correo' };
  }
  const fuenteCfo = (f) => f ? '<div class="fuente"><span>Sale del CFO Cockpit del ' + esc(dm(f.d.dia || f.fecha)) + '</span>' + irA(enlaceCfo(f.d.dia || f.fecha), 'Ver el correo') + '</div>' : '';

  if (!window.supabase || !CFG.supabase_url || !CFG.supabase_key || !EMAIL) {
    document.body.innerHTML = '<p style="padding:24px">Falta config.js (correo del titular y proyecto de Supabase).</p>';
    return;
  }
  const sb = window.supabase.createClient(CFG.supabase_url, CFG.supabase_key, { auth: { persistSession: true, autoRefreshToken: true } });
  const S = { vista: 'Hoy', asuntos: [], agenda: [], contratos: null, contratosError: null, club: {}, negocio: null, libreta: [], cargado: false, errores: [] };
  try { const v = localStorage.getItem('cfo.vista'); if (/^(Hoy|Finanzas|Gestion|Centro)$/.test(v || '')) S.vista = v; } catch (e) {}

  // ---------- acceso ----------
  const lgStatus = (m, err) => { const s = $('#lgStatus'); s.textContent = m || ''; s.classList.toggle('err', !!err); };
  $('#lgEmail').value = CFG.titular_email || '';
  $('#lgIn').addEventListener('click', async () => {
    const email = $('#lgEmail').value.trim(), password = $('#lgPass').value;
    if (!email || !password) { lgStatus('Escribe tu correo y tu contraseña.', true); return; }
    lgStatus('Entrando…');
    const { error } = await sb.auth.signInWithPassword({ email, password });
    if (error) lgStatus(/confirm/i.test(error.message) ? 'Antes tienes que confirmar el correo de alta.' : 'No se pudo entrar: revisa el correo y la contraseña.', true);
  });
  $('#lgPass').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('#lgIn').click(); });

  // ---------- datos ----------
  let sesionGen = 0; // V0.2.3: sube al cerrar sesión; una carga que siga en curso se descarta
  async function cargar() {
    const hoy = ymd(); const g = sesionGen;
    const q = await Promise.all([
      sb.from('asuntos').select('*').eq('estado', 'pendiente').order('fecha_limite', { ascending: true, nullsFirst: false }).limit(500),
      sb.from('agenda').select('*').gte('dia', hoy).lte('dia', masDias(hoy, 15)).order('inicio', { ascending: true }).limit(500),
      sb.from('club_escaparate').select('id,generado,recibido,datos'),
      sb.from('negocio_vivo').select('datos').eq('id', 'reservas').maybeSingle(),
      sb.from('contratos').select('*').order('vencimiento', { ascending: true, nullsFirst: false }).limit(500),
      sb.from('libreta').select('id,texto,at,estado').order('at', { ascending: false }).limit(5),
    ]);
    if (g !== sesionGen) return;
    S.errores = [];
    const [a, ag, c, n, k, l] = q;
    if (a.error) S.errores.push('asuntos'); else S.asuntos = a.data || [];
    if (ag.error) S.errores.push('agenda'); else S.agenda = ag.data || [];
    if (c.error) S.errores.push('escaparate'); else { S.club = {}; for (const r of c.data || []) S.club[r.id] = r; }
    if (!n.error) S.negocio = (n.data && n.data.datos) || null;
    if (k.error) { S.contratos = null; S.contratosError = k.error.message || 'no disponible'; } else { S.contratos = k.data || []; S.contratosError = null; }
    if (!l.error) S.libreta = l.data || [];
    S.cargado = true; S.cargadoAt = new Date().toISOString();
    // V0.2.3: los contratos (importes, contrapartes) no se guardan en el dispositivo; solo se ven con conexión.
    try { localStorage.setItem('cfo.snap', JSON.stringify({ at: S.cargadoAt, asuntos: S.asuntos, agenda: S.agenda, club: S.club, negocio: S.negocio })); } catch (e) {}
    pintar();
  }
  const SNAP_MAX_MS = 72 * 3600e3;
  function borrarCopia() { try { localStorage.removeItem('cfo.snap'); } catch (e) {} }
  function vaciarDatos() { sesionGen++; Object.assign(S, { asuntos: [], agenda: [], contratos: null, contratosError: null, club: {}, negocio: null, libreta: [], cargado: false, errores: [], snapAt: null }); }
  function snapCargar() {
    try {
      const j = JSON.parse(localStorage.getItem('cfo.snap') || 'null'); if (!j) return false;
      if (!j.at || !(Date.now() - Date.parse(j.at) < SNAP_MAX_MS)) { borrarCopia(); return false; } // V0.2.3: caduca a las 72 h
      Object.assign(S, { asuntos: j.asuntos || [], agenda: j.agenda || [], club: j.club || {}, negocio: j.negocio || null, contratos: null, snapAt: j.at }); return true;
    } catch (e) { return false; }
  }

  // Finanzas del día (del 22 vía escaparate): devuelve { d, fecha, deHoy }
  function fin() {
    const r = S.club.finanzas_cfo; if (!r || !r.datos) return null;
    const fecha = r.generado ? ymd(new Date(r.generado)) : null;
    return { d: r.datos, fecha, deHoy: fecha === ymd(), generado: r.generado };
  }
  // V0.3.1 · Delegado = seguimiento dirigido a alguien del CNG (dominio @cngolf.es o @centronacionalgolf.com en «para»);
  // cualquier otro seguimiento (asesor, banco, organismo o sin destinatario) es «Espero respuesta». Regla fija, sin IA.
  const INTERNO = /@(cngolf\.es|centronacionalgolf\.com)\s*>?\s*$/i;
  const esDelegado = (x) => x.tipo === 'seguimiento' && INTERNO.test(String(x.para || (x.extra && typeof x.extra === 'object' && x.extra.para) || '').trim());
  const abiertos = () => { const hoy = ymd(); return S.asuntos.filter((x) => x.estado === 'pendiente' && (!x.pospuesto_hasta || x.pospuesto_hasta <= hoy) && x.tipo !== 'idea'); };
  const CAT = { contrato: 'Contrato', legal: 'Legal', fiscal: 'Fiscal', proveedor: 'Proveedor', cierre: 'Cierre', banco: 'Banco', seguros: 'Seguros', rrhh: 'RRHH', otros: 'Otros' };
  function etiqueta(x) {
    if (x.tipo === 'seguimiento') return { t: esDelegado(x) ? 'Delegado' : 'Espero respuesta', cls: 'espera' };
    const c = CAT[x.categoria] || null;
    if (x.tipo === 'vencimiento' || x.fecha_limite) return { t: 'Plazo' + (c ? ' · ' + c : ''), cls: '' };
    if (x.persona) return { t: 'Me piden' + (c ? ' · ' + c : ''), cls: '' };
    return { t: c || 'Tarea', cls: '' };
  }
  function plazoTxt(f) {
    if (!f) return '';
    const hoy = ymd(); if (f < hoy) return '<span class="neg">venció ' + esc(dm(f)) + '</span>';
    if (f === hoy) return '<b class="neg">hoy</b>'; if (f === masDias(hoy, 1)) return 'mañana';
    return esc(diaCorto(f));
  }
  const diasDesde = (iso) => iso ? Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 86400e3)) : null;

  // ---------- vistas ----------
  function saludo() {
    const h = Number(new Intl.DateTimeFormat('es-ES', { timeZone: TZ, hour: 'numeric', hour12: false }).format(new Date()));
    return (h < 14 ? 'Buenos días' : h < 21 ? 'Buenas tardes' : 'Buenas noches') + (NOMBRE ? ', ' + NOMBRE : '');
  }
  function cabecera() {
    const f = fin();
    const fecha = new Intl.DateTimeFormat('es-ES', { timeZone: TZ, weekday: 'short', day: 'numeric', month: 'short' }).format(new Date());
    const cif = f ? (f.deHoy ? 'cifras de las ' + hora(f.generado) : 'cifras del ' + dm(f.fecha) + ' · hoy aún no han llegado') : 'cifras financieras no disponibles';
    return '<div style="display:flex;justify-content:space-between;align-items:center;gap:12px"><div style="display:flex;flex-direction:column;gap:2px"><h1>' + esc(saludo()) + '</h1><span class="lab">' + esc(fecha) + ' · ' + esc(cif) + '</span></div><div class="escudo" role="img" aria-label="Centro Nacional de Golf" style="width:42px;height:46px"></div></div>';
  }
  function tuDia() {
    const hoy = ymd(); const ev = S.agenda.filter((e) => e.dia === hoy || (e.dia < hoy && e.dia_fin && e.dia_fin >= hoy));
    ev.sort((a, b) => (a.todo_el_dia ? 0 : 1) - (b.todo_el_dia ? 0 : 1) || String(a.inicio || '').localeCompare(String(b.inicio || '')));
    let filas = ev.map((e) => '<div class="row conenl"><span class="num" style="font-weight:600;width:52px">' + (e.todo_el_dia ? 'Todo el día' : esc(hora(e.inicio))) + '</span><span style="flex:1">' + esc(e.titulo) + (e.ubicacion ? '<span class="sub">' + esc(e.ubicacion) + '</span>' : '') + '</span>' + irA(enlaceDe(e)) + '</div>').join('');
    const fins = ev.filter((e) => !e.todo_el_dia && e.fin).map((e) => e.fin).sort();
    const ult = fins[fins.length - 1];
    if (ev.length && ult && Date.parse(ult) > Date.now()) filas += '<div class="row muted" style="font-size:13px">Libre a partir de las ' + esc(hora(ult)) + '</div>';
    if (!ev.length) filas = '<div class="row muted">' + (S.errores.includes('agenda') ? 'Agenda no disponible.' : 'Sin reuniones hoy en tu calendario.') + '</div>';
    return '<section class="sec" aria-label="Tu día"><header><span class="lab ac">Tu día</span><span class="lab">' + (ev.length ? ev.length + (ev.length === 1 ? ' reunión' : ' reuniones') : '') + '</span></header><div class="card lista fuerte">' + filas + '</div></section>';
  }
  function preguntas() {
    const f = fin();
    const enlace = (v, html) => '<button type="button" class="card q" data-ir="' + v + '">' + html + '</button>';
    if (!f) return '<section class="sec" aria-label="Tus números"><span class="lab ac">Tus números · qué hacer con ellos</span><div class="card"><p style="margin:0">Las cifras financieras del día no están disponibles todavía.</p><p class="sub">Llegan cada mañana tras el CFO Cockpit (hacia las 09:25).</p></div></section>';
    const d = f.d; const c = d.caja || {}; const nd = d.nos_deben || {}; const fp = nd.facturado_pendiente || {};
    const viejo = f.deHoy ? '' : '<span class="pill flag">del ' + esc(dm(f.fecha)) + '</span>';
    // 1 · caja
    const comp = c.comparacion ? (/((?:[−+-])?\d+ % frente al [^(]+)/.exec(c.comparacion) || [])[1] : null; // V0.2.3: conserva el «+»
    const q1 = enlace('Finanzas', '<h2>1 · ¿Cómo estamos de caja? ' + viejo + '</h2><div class="fila"><span class="muted" style="font-size:13px">Cobrado neto ayer</span><b class="big">' + E(c.cobrado_ayer) + '</b></div>'
      + '<span style="font-size:13px">' + (comp ? '<span class="' + (/^[−-]/.test(comp) ? 'neg' : '') + '">' + esc(comp.trim()) + '</span> · ' : '') + '7 días: <b class="num">' + E(c.cobrado_7d) + '</b> · mes: <b class="num">' + E(c.cobrado_mes) + '</b></span>'
      + '<span class="sub">Caja en bancos: ' + (c.caja_bancos != null ? '<b>' + E(c.caja_bancos) + '</b>' : 'no disponible hasta conectar Business Central') + '.</span>');
    // 2 · nos deben
    const pu = Array.isArray(fp.por_unidad) ? fp.por_unidad.slice().sort((a, b) => (b.importe || 0) - (a.importe || 0)) : [];
    const sf = Array.isArray(nd.sin_facturar_uso_pasado) ? nd.sin_facturar_uso_pasado : [];
    const q2 = enlace('Finanzas', '<h2>2 · ¿Qué nos deben?</h2><div class="fila"><span class="muted" style="font-size:13px">Por cobrar</span><b class="big" style="color:var(--accent-2)">' + E(nd.total) + '</b></div>'
      + (pu[0] ? '<span style="font-size:13px">Lo más grande: ' + esc(pu[0].unidad) + ' <b class="num">' + E(pu[0].importe) + '</b> desde el ' + esc(pu[0].desde) + (fp.antiguedad_max_dias != null ? ' · lo más antiguo, ' + fp.antiguedad_max_dias + ' días' : '') + '.</span>' : '')
      + (sf.length ? '<span class="sub">Vendido con uso pasado y sin facturar: ' + sf.map((x) => esc(x.unidad) + ' ' + (eur(x.importe) || '')).join(' · ') + '.</span>' : ''));
    // 3 · decidir
    const cr = Array.isArray((d.decidir || {}).criterios) ? d.decidir.criterios : [];
    const urg = abiertos().filter((x) => x.prioridad === 'urgente');
    const filas3 = cr.slice(0, 3).map((x) => '<div class="row"><span>' + esc(x.tema) + '</span>' + (x.importe_citado != null ? '<b class="num">' + E(x.importe_citado) + '</b>' : '') + '</div>').join('')
      + urg.slice(0, 2).map((x) => '<div class="row"><span>' + esc(x.titulo) + '</span><span class="pill crit">urgente</span></div>').join('');
    const q3 = enlace('Gestion', '<h2>3 · ¿Qué tengo que decidir?</h2>' + (filas3 || '<span class="muted">Nada pendiente de decisión.</span>')
      + (cr.length > 3 ? '<span class="sub">y ' + (cr.length - 3) + ' criterios más pendientes de Finanzas · antes del cierre</span>' : ''));
    // 4 · no veo
    const nv = d.no_ves || {};
    const seg = (Array.isArray(nv.seguimiento) ? nv.seguimiento : []).filter((s) => /sin explicar|No consta|Ya no aparece|no la arrastra/i.test(s.hoy || ''));
    const sinCon = (Array.isArray(nv.fuentes_sin_conectar) ? nv.fuentes_sin_conectar : []).filter((x) => !/^conectad/i.test(x.estado || ''));
    let f4 = '';
    if (nv.diferencia_bono_fitting != null) f4 += '<div class="row"><span>Bono Fitting: diferencia sin explicar</span><b class="num neg">' + E(nv.diferencia_bono_fitting) + '</b></div>';
    f4 += seg.slice(0, 3).map((s) => '<div class="row"><span>' + esc(s.alerta) + '<span class="sub">' + esc(corta(s.hoy || '', 110)) + '</span></span></div>').join('');
    f4 += '<div class="row"><span>Contabilidad, caja y presupuesto' + (sinCon.length ? ' sin conectar' : '') + '</span>' + (nv.cobertura != null ? '<span class="pill gris">cobertura ' + nv.cobertura + ' %</span>' : '') + '</div>';
    const q4 = enlace('Gestion', '<h2>4 · ¿Qué no estoy viendo?</h2>' + f4);
    return '<section class="sec" aria-label="Tus números"><span class="lab ac">Tus números · qué hacer con ellos</span>' + q1 + q2 + q3 + q4 + fuenteCfo(f) + '</section>';
  }
  function filaAsunto(x) {
    const e = etiqueta(x); const l = enlaceDe(x);
    const meta = [x.persona ? esc(x.persona) : '', x.tipo === 'seguimiento' && x.created_at ? diasDesde(x.created_at) + ' días' : ''].filter(Boolean).join(' · ');
    const cuerpo = '<span><span class="chip ' + e.cls + '">' + esc(e.t) + '</span><span style="display:block">' + esc(x.titulo) + '</span>' + (meta ? '<span class="sub">' + meta + '</span>' : '') + '</span><span style="font-size:13px;font-weight:600;color:var(--accent)">' + plazoTxt(x.fecha_limite) + '</span>';
    if (!l) return '<button type="button" class="row" data-asunto="' + esc(x.id) + '">' + cuerpo + '</button>';
    return '<div class="row conenl"><button type="button" class="rbtn" data-asunto="' + esc(x.id) + '">' + cuerpo + '</button>' + irA(l) + '</div>';
  }
  const PRIO = { urgente: 0, alta: 1, normal: 2, baja: 3 };
  const orden = (a, b) => (a.fecha_limite || '9999').localeCompare(b.fecha_limite || '9999') || (PRIO[a.prioridad] ?? 2) - (PRIO[b.prioridad] ?? 2);
  function diaADia() {
    const xs = abiertos().slice().sort(orden);
    const lista = xs.slice(0, 8).map(filaAsunto).join('') || '<div class="row muted">' + (S.errores.includes('asuntos') ? 'Asuntos no disponibles.' : 'Nada abierto.') + '</div>';
    return '<section class="sec" aria-label="Tu día a día"><header><span class="lab">Tu día a día · más allá de los números</span><span class="lab">' + xs.length + ' abiertos</span></header><div class="card lista">' + lista + '</div>'
      + (xs.length > 8 ? '<button type="button" class="mas" data-ir="Gestion">Todo en Gestión</button>' : '') + '</section>';
  }
  function avisoContrato(k) { return k.vencimiento && Number.isFinite(+k.preaviso_dias) ? masDias(k.vencimiento, -Number(k.preaviso_dias)) : null; }
  function loQueViene() {
    const hoy = ymd(), fin15 = masDias(hoy, 15); const it = [];
    for (const e of S.agenda) if (e.dia > hoy && e.dia <= fin15) it.push({ f: e.dia, h: e.todo_el_dia ? '' : hora(e.inicio), t: e.titulo, k: 'agenda', l: enlaceDe(e) });
    for (const x of abiertos()) if (x.fecha_limite && x.fecha_limite > hoy && x.fecha_limite <= fin15) it.push({ f: x.fecha_limite, h: '', t: 'Vence: ' + x.titulo, k: 'plazo', l: enlaceDe(x), a: x.id });
    for (const k of S.contratos || []) { const av = avisoContrato(k); if (av && av >= hoy && av <= fin15 && k.estado !== 'finalizado') it.push({ f: av, h: '', t: 'Preaviso: ' + (k.contrato || 'contrato') + (k.contraparte ? ' · ' + k.contraparte : ''), k: 'plazo', l: enlaceDe(k) }); }
    const fm = finDeMes(hoy); if (fm > hoy && fm <= fin15) it.push({ f: fm, h: '', t: 'Cierre del mes', k: 'plazo', l: null });
    it.sort((a, b) => a.f.localeCompare(b.f) || a.h.localeCompare(b.h));
    const filas = it.slice(0, 14).map((x) => '<div class="row conenl"><span style="font-size:13px;font-weight:600;width:74px;flex:none;color:' + (x.k === 'plazo' ? 'var(--accent)' : 'var(--muted)') + '">' + esc(diaCorto(x.f)) + (x.h ? '<span class="sub">' + esc(x.h) + '</span>' : '') + '</span><span style="flex:1">' + esc(x.t) + '</span>' + irA(x.l) + '</div>').join('');
    return '<section class="sec" aria-label="Lo que viene"><header><span class="lab">Lo que viene</span><span class="lab">próximos 15 días</span></header><div class="card lista">' + (filas || '<div class="row muted">Nada en los próximos 15 días.</div>') + '</div></section>';
  }
  const finDeMes = (s) => { const d = new Date(s.slice(0, 8) + '01T12:00:00Z'); d.setUTCMonth(d.getUTCMonth() + 1); d.setUTCDate(0); return d.toISOString().slice(0, 10); };

  // V0.3.1 · bloque de trabajo: lo vencido y lo de hoy arriba (orden por plazo y prioridad), 5 a la vista y el resto en Gestión.
  function bloque(titulo, xs, vacio) {
    const hoy = ymd(); const venc = xs.filter((x) => x.fecha_limite && x.fecha_limite < hoy).length; const deHoy = xs.filter((x) => x.fecha_limite === hoy).length;
    const der = xs.length ? xs.length + (venc ? ' · ' + venc + (venc === 1 ? ' vencido' : ' vencidos') : '') + (deHoy ? ' · ' + deHoy + ' hoy' : '') : '';
    const lista = xs.slice(0, 5).map(filaAsunto).join('') || '<div class="row muted">' + esc(vacio) + '</div>';
    return '<section class="sec" aria-label="' + esc(titulo) + '"><header><span class="lab">' + esc(titulo) + '</span><span class="lab' + (venc ? ' neg' : '') + '">' + esc(der) + '</span></header><div class="card lista">' + lista + '</div>'
      + (xs.length > 5 ? '<button type="button" class="mas" data-ir="Gestion">Ver los ' + xs.length + ' en Gestión</button>' : '') + '</section>';
  }
  function trabajo() {
    const xs = abiertos().slice().sort(orden);
    const seg = xs.filter((x) => x.tipo === 'seguimiento');
    return bloque('Lo mío', xs.filter((x) => x.tipo !== 'seguimiento'), 'Nada tuyo pendiente.')
      + bloque('Delegado', seg.filter(esDelegado), 'Nada delegado ahora.')
      + bloque('Espero respuesta', seg.filter((x) => !esDelegado(x)), 'No esperas respuesta de nadie.');
  }
  function vHoy() { return cabecera() + tuDia() + preguntas() + trabajo() + diaADia() + loQueViene(); }

  function vFinanzas() {
    const f = fin();
    const cab = '<div style="display:flex;flex-direction:column;gap:2px"><h1>Finanzas</h1><span class="lab">GolfManager · ventas registradas, no contabilidad' + (f ? ' · ' + esc(f.deHoy ? 'hoy ' + hora(f.generado) : 'del ' + dm(f.fecha)) : '') + '</span>' + fuenteCfo(f) + '</div>';
    if (!f) return cab + '<div class="card">Las cifras financieras no están disponibles todavía. Llegan cada mañana tras el CFO Cockpit.</div>';
    const d = f.d; const c = d.caja || {}; const nd = d.nos_deben || {}; const fp = nd.facturado_pendiente || {}; const ing = d.ingresos || {}; const de = (d.deuda_clientes || {}).bono_fitting;
    const saber = Array.isArray(d.saber) && d.saber.length ? '<section class="sec"><span class="lab">Lo que tienes que saber</span><div class="card lista">' + d.saber.slice(0, 4).map((s) => '<div class="row">' + esc(s) + '</div>').join('') + '</div></section>' : '';
    const pd = c.por_dia && typeof c.por_dia === 'object' ? Object.keys(c.por_dia).sort().slice(-7) : [];
    const mx = Math.max(1, ...pd.map((k) => Math.abs(+c.por_dia[k] || 0)));
    const barras = pd.length ? '<div class="barras" role="img" aria-label="Cobrado neto por día">' + pd.map((k) => '<div><i style="height:' + Math.max(2, Math.round(Math.abs(+c.por_dia[k] || 0) / mx * 96)) + 'px" title="' + esc(eur(+c.por_dia[k])) + '"></i>' + esc(k.slice(8, 10)) + '</div>').join('') + '</div>' : '';
    const met = Array.isArray(c.metodos) ? c.metodos.map((m) => '<div class="row"><span>' + esc(m.metodo) + (m.devuelto ? '<span class="sub">devuelto ' + esc(eur(m.devuelto)) + '</span>' : '') + '</span><b class="num">' + E(m.neto) + '</b></div>').join('') : '';
    const teso = '<section class="sec"><span class="lab">Tesorería · cobrado neto 7 días</span><div class="card" style="display:flex;flex-direction:column;gap:12px"><div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px"><span class="big">' + E(c.cobrado_7d) + '</span>' + (c.devuelto_7d && c.devuelto_7d.importe != null ? '<span class="sub">devuelto ' + esc(eur(c.devuelto_7d.importe)) + (c.devuelto_7d.cuantas != null ? ' (' + c.devuelto_7d.cuantas + ')' : '') + '</span>' : '') + '</div>' + barras + '<div>' + met + '</div><div class="aviso">Caja en bancos y previsión: ' + (c.caja_bancos != null ? E(c.caja_bancos) : 'no disponible · llegan al conectar Business Central') + '.</div></div></section>';
    const pu = Array.isArray(fp.por_unidad) ? fp.por_unidad : [];
    const sf = Array.isArray(nd.sin_facturar_uso_pasado) ? nd.sin_facturar_uso_pasado : [];
    const cobrar = '<section class="sec"><header><span class="lab">Por cobrar</span>' + (fp.antiguedad_max_dias != null ? '<span class="lab">más antigua · ' + fp.antiguedad_max_dias + ' días</span>' : '') + '</header><div class="card lista">'
      + '<div class="row"><span class="big" style="color:var(--accent-2)">' + E(nd.total) + '</span></div>'
      + '<div class="row lab" style="font-size:11px">Facturado sin cobrar · ' + (eur(fp.importe) || 'no disponible') + (fp.lineas != null ? ' · ' + fp.lineas + ' líneas' : '') + '</div>'
      + pu.map((x) => '<div class="row"><span>' + esc(x.unidad) + (x.desde ? ' · desde ' + esc(x.desde) : '') + '</span><b class="num">' + E(x.importe) + '</b></div>').join('')
      + (sf.length ? '<div class="row lab" style="font-size:11px">Vendido con uso pasado, sin facturar</div>' + sf.map((x) => '<div class="row"><span>' + esc(x.unidad) + '</span><b class="num">' + E(x.importe) + '</b></div>').join('') : '') + '</div></section>';
    const u = Array.isArray(ing.por_unidad_mes) ? ing.por_unidad_mes : [];
    const top = u.slice(0, 5), resto = u.slice(5);
    const sum = (xs, k) => xs.every((x) => typeof x[k] === 'number') ? xs.reduce((s, x) => s + x[k], 0) : null;
    const ingresos = '<section class="sec"><span class="lab">Ingresos · mes en curso</span><div class="card" style="display:flex;flex-direction:column;gap:6px"><div class="grid2"><div class="k"><span>Venta registrada</span><b>' + E(ing.venta_mes) + '</b></div><div class="k"><span>Facturado</span><b>' + E(ing.facturado_mes) + '</b></div><div class="k"><span>Venta de ayer</span><b>' + E(ing.venta_ayer) + '</b></div><div class="k"><span>Devengado ayer sin IVA</span><b>' + E(ing.devengo_ayer_sin_iva) + '</b></div></div>'
      + '<div class="row lab" style="font-size:11px;justify-content:space-between"><span>Unidad</span><span>venta · facturado</span></div>'
      + top.map((x) => '<div class="row"><span>' + esc(x.unidad) + '</span><span class="num">' + (eur(x.venta) || '—') + ' · ' + (eur(x.facturado) || '—') + '</span></div>').join('')
      + (resto.length ? '<div class="row"><span>Resto (' + resto.length + ' unidades)</span><span class="num">' + (eur(sum(resto, 'venta')) || '—') + ' · ' + (eur(sum(resto, 'facturado')) || '—') + '</span></div>' : '')
      + (ing.reservado_7d ? '<span class="sub" style="padding-top:6px">Reservado los próximos 7 días: <b>' + E(ing.reservado_7d.importe) + '</b>' + (ing.reservado_7d.reservas != null ? ' (' + ing.reservado_7d.reservas + ' reservas)' : '') + '.</span>' : '') + '</div></section>';
    const deuda = '<section class="sec"><span class="lab">Deuda con clientes · saldos vivos</span><div class="card lista">'
      + (de ? '<div class="row"><span>Bono Fitting' + (de.bonos != null ? ' · ' + de.bonos + ' bonos' : '') + '</span><b class="num">' + E(de.importe) + '</b></div>'
        + (de.hasta_30_dias != null ? '<div class="row muted"><span>· hasta 30 días</span><span class="num">' + E(de.hasta_30_dias) + '</span></div>' : '')
        + (de.de_31_a_90_dias != null ? '<div class="row muted"><span>· de 31 a 90 días</span><span class="num">' + E(de.de_31_a_90_dias) + '</span></div>' : '')
        + (de.mas_de_90_dias ? '<div class="row muted"><span>· más de 90 días</span><span class="num">' + E(de.mas_de_90_dias) + '</span></div>' : '')
        + (de.movimiento ? '<div class="row sub">' + esc(de.movimiento) + '</div>' : '') : '<div class="row"><span>Bono Fitting</span>' + ND + '</div>')
      + '<div class="row"><span>Monedero de la App CNG</span>' + ND + '</div></div></section>';
    return cab + saber + teso + cobrar + ingresos + deuda;
  }

  function vGestion() {
    const f = fin(); const d = f ? f.d : {};
    const hoy = ymd(); const fm = finDeMes(hoy); const faltan = Math.round((Date.parse(fm) - Date.parse(hoy)) / 86400e3);
    const mes = new Intl.DateTimeFormat('es-ES', { timeZone: TZ, month: 'long' }).format(new Date());
    const cab = '<div style="display:flex;flex-direction:column;gap:2px"><h1>Gestión</h1><span class="lab">cierre · contratos · legal · lo que no ves</span></div>';
    const cr = Array.isArray((d.decidir || {}).criterios) ? d.decidir.criterios : [];
    const tareasCierre = abiertos().filter((x) => x.categoria === 'cierre').sort(orden);
    const cierre = '<section class="sec"><header><span class="lab ac">Cierre de ' + esc(mes) + ' · ' + esc(diaCorto(fm)) + '</span><span class="lab">' + (faltan === 0 ? 'hoy' : 'faltan ' + faltan + (faltan === 1 ? ' día' : ' días')) + '</span></header><div class="card lista">'
      + (cr.length ? '<div class="row lab" style="font-size:11px">' + cr.length + ' criterios que decide Finanzas</div>' + cr.map((x) => '<div class="row"><span>' + esc(x.n) + ' · ' + esc(x.tema) + '<span class="sub">' + esc(corta(x.texto || '', 160)) + '</span></span>' + (x.importe_citado != null ? '<b class="num">' + E(x.importe_citado) + '</b>' : '') + '</div>').join('') : '<div class="row muted">Criterios: ' + (f ? 'ninguno pendiente' : 'no disponibles') + '.</div>')
      + ((d.decidir || {}).ajustes_migracion ? '<div class="row"><span>Ajustes de la migración<span class="sub">' + esc(corta(d.decidir.ajustes_migracion, 220)) + '</span></span></div>' : '')
      + '<div class="row lab" style="font-size:11px">Tus tareas de cierre</div>' + (tareasCierre.map(filaAsunto).join('') || '<div class="row muted" style="font-size:13px">Ninguna marcada como «cierre».</div>') + '</div>' + fuenteCfo(f) + '</section>';
    let contratos;
    if (S.contratos === null) contratos = '<div class="card">' + (!S.cargado && S.snapAt ? 'Sin conexión: los contratos no se guardan en el dispositivo; se ven al volver la conexión.' : 'Registro de contratos no disponible' + (S.contratosError ? ' (falta la tabla «contratos» en tu base)' : '') + '.') + '</div>';
    else {
      const ks = S.contratos.filter((k) => k.estado !== 'finalizado').map((k) => ({ k, av: avisoContrato(k) })).sort((a, b) => (a.av || a.k.vencimiento || '9999').localeCompare(b.av || b.k.vencimiento || '9999'));
      contratos = '<div class="card lista">' + (ks.map(({ k, av }) => {
        let pill = '<span class="pill gris">vigente</span>';
        if (k.estado === 'en_negociacion') pill = '<span class="pill">en curso</span>';
        else if (k.vencimiento && k.vencimiento < hoy) pill = '<span class="pill crit">vencido</span>';
        else if (av && av <= masDias(hoy, 15)) pill = '<span class="pill crit">avisar ya</span>';
        else if (k.vencimiento && k.vencimiento <= masDias(hoy, 90)) pill = '<span class="pill flag">revisar</span>';
        const sub = [k.vencimiento ? 'vence ' + dm(k.vencimiento) : 'sin vencimiento', Number.isFinite(+k.preaviso_dias) && k.preaviso_dias != null ? 'preaviso ' + k.preaviso_dias + ' días' : '', k.renovacion_automatica ? 'renovación automática' : '', eur(+k.importe_anual) ? eur(+k.importe_anual) + '/año' : ''].filter(Boolean).join(' · ');
        const cuerpoK = '<span>' + esc(k.contrato) + (k.contraparte ? ' · ' + esc(k.contraparte) : '') + '<span class="sub">' + esc(sub) + '</span></span>' + pill;
        const lk = enlaceDe(k);
        return lk ? '<div class="row conenl"><button type="button" class="rbtn" data-contrato="' + esc(k.id) + '">' + cuerpoK + '</button>' + irA(lk) + '</div>'
          : '<button type="button" class="row" data-contrato="' + esc(k.id) + '">' + cuerpoK + '</button>';
      }).join('') || '<div class="row muted">Aún no hay contratos registrados.</div>') + '</div><button type="button" class="mas" id="nuevoContrato">Añadir contrato</button>';
    }
    const legales = abiertos().filter((x) => x.categoria === 'legal' || x.categoria === 'fiscal').sort(orden);
    const legal = '<section class="sec"><span class="lab">Legal, fiscal y requerimientos</span><div class="card lista">' + (legales.map(filaAsunto).join('') || '<div class="row muted" style="font-size:13px">Nada abierto marcado como legal o fiscal.</div>') + '</div></section>';
    const otros = abiertos().filter((x) => !['cierre', 'legal', 'fiscal'].includes(x.categoria)).sort(orden);
    const resto = '<section class="sec"><header><span class="lab">Todo lo abierto</span><span class="lab">' + otros.length + '</span></header><div class="card lista">' + (otros.map(filaAsunto).join('') || '<div class="row muted">Nada.</div>') + '</div></section>';
    const nv = d.no_ves || {};
    const seg = Array.isArray(nv.seguimiento) ? nv.seguimiento : [];
    const alertas = Array.isArray(d.alertas) ? d.alertas : [];
    const noVes = '<section class="sec"><span class="lab">Lo que no ves · alertas y su seguimiento</span><div class="card lista">'
      + (alertas.map((a) => '<div class="row"><span>' + esc(a.familia) + '<span class="sub">' + esc(corta(a.texto || '', 200)) + '</span></span><span class="pill ' + (/alto/i.test(a.nivel) ? 'crit' : /medio/i.test(a.nivel) ? 'flag' : 'gris') + '">' + esc(a.nivel) + '</span></div>').join('') || '<div class="row muted">Alertas ' + (f ? 'sin novedades' : 'no disponibles') + '.</div>')
      + (seg.length ? '<div class="row lab" style="font-size:11px">Desde el informe de ayer</div>' + seg.map((s) => '<div class="row"><span>' + esc(s.alerta) + '<span class="sub">' + esc(s.hoy) + '</span></span></div>').join('') : '')
      + (nv.nuevas_hoy ? '<div class="row sub">Nuevas hoy: ' + esc(nv.nuevas_hoy) + '</div>' : '') + '</div>' + fuenteCfo(f) + '</section>';
    const fu = Array.isArray(nv.fuentes_sin_conectar) ? nv.fuentes_sin_conectar : [];
    const fuentes = '<section class="sec"><header><span class="lab">De dónde salen las cifras</span>' + (nv.cobertura != null ? '<span class="lab">cobertura ' + nv.cobertura + ' %</span>' : '') + '</header><div class="card lista">'
      + '<div class="row"><span>GolfManager · ventas, cobros, saldos' + (f ? '<span class="sub">vía el CFO Cockpit del ' + esc(dm(f.d.dia || f.fecha)) + ' ' + irA(enlaceCfo(f.d.dia || f.fecha), 'Ver el correo') + '</span>' : '') + '</span>' + (f ? '<span class="pill ' + (f.deHoy ? 'ok' : 'flag') + '">' + esc(f.deHoy ? 'hoy ' + hora(f.generado) : dm(f.fecha)) + '</span>' : '<span class="pill gris">sin dato</span>') + '</div>'
      + fu.map((x) => '<div class="row"><span>' + esc(x.bloque) + '<span class="sub">' + esc(corta(x.contenido || '', 120)) + '</span></span><span class="pill ' + (/conectad|ok/i.test(x.estado) && !/sin|no /i.test(x.estado) ? 'ok' : 'crit') + '">' + esc(corta(x.estado || '', 40)) + '</span></div>').join('') + '</div></section>';
    return cab + cierre + '<section class="sec"><header><span class="lab">Contratos · vencimientos y preavisos</span><span class="lab">' + (S.contratos ? S.contratos.length : '') + '</span></header>' + contratos + '</section>' + legal + noVes + resto + fuentes
      + '<button type="button" class="mas" id="btnSalir">Cerrar sesión en este dispositivo</button>';
  }

  function vCentro() {
    // V0.3.0 · como el Despacho de Dirección: ventas de hoy por familia, alquileres, hoy · ya dadas · quedan, 7 días por unidad y buzón con %.
    // Todo sale del escaparate del club (GolfManager vía D4 y la revisión del buzón del equipo). Sin dato = «—», nunca 0 inventado.
    const hoy = ymd();
    const p = S.club.parte_dia, b = S.club.buzon_equipo, est = S.club._estado;
    const pd = (p && p.datos) || {}; const neg = pd.fecha === hoy ? (pd.negocio || {}) : {}; const campo = pd.campo || null;
    const nv = S.negocio || {}; const deHoy = nv.fecha === hoy; const u = deHoy ? (nv.unidades || {}) : {};
    const hb = u.hoy || {}, hh = u.hoy_hechas || {}, mn = u.manana || {}, d7 = u.d7 || {};
    const vh = u.ventas_hoy && u.ventas_hoy.fecha === hoy ? u.ventas_hoy : null;
    const alq = u.alquileres && u.alquileres.hoy ? u.alquileres : null;
    const fN = (n) => typeof n === 'number' && isFinite(n) ? new Intl.NumberFormat('es-ES', { useGrouping: 'always' }).format(n) : '—';
    const pc = (a, t) => typeof a === 'number' && typeof t === 'number' && t > 0 ? Math.round(a / t * 100) : null;
    const val = (blq, a, c) => blq[a] && typeof blq[a][c] === 'number' ? blq[a][c] : (u.completo ? 0 : null);
    const cab = '<div style="display:flex;flex-direction:column;gap:2px"><h1>El centro hoy</h1><span class="lab">escaparate del club' + (nv.generado ? ' · GolfManager ' + esc(deHoy ? hora(nv.generado) : dm(nv.fecha) + ' ' + hora(nv.generado)) : '') + '</span></div>'
      + (nv.fecha && !deHoy ? '<div class="aviso">Aún no hay lectura de hoy de GolfManager: lo último es del ' + esc(dm(nv.fecha)) + ' y no se muestra como de hoy.</div>' : '');
    // campo
    const sem = campo && campo.semaforo ? String(campo.semaforo) : null;
    const color = /VERDE/i.test(sem || '') ? 'var(--ok)' : /ROJO/i.test(sem || '') ? 'var(--crit)' : 'var(--gold)';
    const campoH = '<section class="card" aria-label="Campo" style="display:flex;gap:16px;align-items:center"><div role="img" aria-label="Campo ' + esc(campo && campo.puntos != null ? campo.puntos : 'no disponible') + '" style="width:84px;height:84px;border-radius:50%;border:8px solid ' + color + ';display:flex;flex-direction:column;align-items:center;justify-content:center;flex:none"><b style="font:500 24px/1 Newsreader,serif">' + (campo && campo.puntos != null ? esc(campo.puntos) : '—') + '</b><span style="font-size:11px;font-weight:600">' + esc(sem ? sem.charAt(0) + sem.slice(1).toLowerCase() : 'sin dato') + '</span></div><div style="display:flex;flex-direction:column;gap:4px;font-size:14px"><span class="lab">Campo' + (campo && campo.tendencia ? ' · ' + esc(campo.tendencia) : '') + '</span><span>' + esc((campo && (campo.buggies || campo.resumen)) || 'Sin parte del campo.') + '</span></div></section>';
    // hoy: cifras clave
    const golfK = Object.keys(hb).concat(Object.keys(d7), Object.keys(mn)).find((a) => /golf|campo|green/i.test(a) && !/gourmet/i.test(a)) || 'Golf';
    const ALQ = [['buggies', 'Buggies'], ['carros_electricos', 'Carros eléctricos'], ['carros_manuales', 'Carros manuales'], ['sets_palos', 'Sets de palos'], ['palos_sueltos', 'Palos sueltos']];
    const alqT = (x) => x ? ALQ.reduce((s, [k]) => s + (typeof x[k] === 'number' ? x[k] : 0), 0) : null;
    const tot = vh && typeof vh.total === 'number' ? vh.total : null; const antic = vh && typeof vh.anticipada === 'number' ? vh.anticipada : null;
    const jg = val(hb, golfK, 'reservas'), jgH = hh[golfK] && typeof hh[golfK].reservas === 'number' ? hh[golfK].reservas : null;
    const kc = (et, v, sub) => '<div class="k"><span>' + esc(et) + '</span><b>' + v + '</b><span>' + sub + '</span></div>';
    const cifras = '<div class="card grid2">'
      + kc('Ventas registradas', E(tot), tot === null ? 'no disponible' : antic > 0 ? esc(eur(tot - antic)) + ' para hoy · ' + esc(eur(antic)) + ' para otros días' : 'con IVA · en vivo')
      + kc('Jugadores de golf', fN(jg), jg === null ? 'no disponible' : jgH !== null ? esc(fN(jgH)) + ' ya han salido' : 'reservas de hoy')
      + kc('Ocupación del campo', neg.ocupacion_hoy != null ? esc(String(neg.ocupacion_hoy).replace('.', ',')) + ' %' : '—', pd.informe_hora && pd.fecha === hoy ? 'informe de las ' + esc(pd.informe_hora) : 'informe de la mañana')
      + kc('Alquileres', fN(alq ? alqT(alq.hoy) : null), alq ? (typeof alq.importe === 'number' ? esc(eur(alq.importe)) + ' · ' : '') + 'buggies, carros y palos' : 'no disponible')
      + '</div>';
    // ventas de hoy por familia
    const nomF = (s) => { const t = String(s); return /^[A-ZÁÉÍÓÚÑÜ0-9 .&-]+$/.test(t) ? t.charAt(0) + t.slice(1).toLowerCase() : t; };
    const fam = vh && vh.por_familia && typeof vh.por_familia === 'object' ? Object.entries(vh.por_familia).filter(([, v]) => typeof v === 'number' && v !== 0).sort((a, c) => c[1] - a[1]) : [];
    const famMax = Math.max(1, ...fam.map(([, v]) => Math.abs(v)));
    const ventas = vh ? '<section class="sec"><header><span class="lab">Ventas de hoy por familia</span><span class="lab">' + esc(fN(fam.length)) + '</span></header><div class="card lista">'
      + fam.map(([k, v]) => '<div class="row" style="flex-direction:column;gap:0"><div style="display:flex;justify-content:space-between;gap:8px;width:100%"><span>' + esc(nomF(k)) + '</span><span class="num"><b>' + esc(eur(v)) + '</b>' + (pc(v, tot) !== null ? ' · ' + pc(v, tot) + ' %' : '') + '</span></div><div class="barra"><i style="width:' + Math.max(2, Math.round(Math.abs(v) / famMax * 100)) + '%"></i></div></div>').join('')
      + (fam.length ? '' : '<div class="row muted">Sin ventas por familia en esta lectura.</div>')
      + '</div><div class="aviso">Ventas registradas en GolfManager, con IVA, sin borradores ni recargas (no es contabilidad)'
      + (typeof vh.borradores === 'number' && vh.borradores > 0 ? '. Borradores sin cerrar: <b>' + esc(eur(vh.borradores)) + '</b>' : '')
      + (typeof vh.recargas === 'number' && vh.recargas > 0 ? '. Recargas: ' + esc(eur(vh.recargas)) : '')
      + (vh.lineas != null ? '. ' + esc(fN(vh.lineas)) + ' líneas' : '') + (vh.completo === false ? '. <b>Lectura incompleta</b>' : '') + '.</div></section>'
      : '<section class="sec"><span class="lab">Ventas de hoy por familia</span><div class="card">' + ND + '</div></section>';
    // hoy · ya dadas · quedan
    const tr = (et, t, h) => '<tr><td>' + esc(et) + '</td><td>' + fN(t) + '</td><td>' + fN(h) + '</td><td>' + (typeof t === 'number' && typeof h === 'number' ? fN(Math.max(0, t - h)) : '—') + '</td></tr>';
    const FIL = [[golfK, 'reservas', 'Jugadores de golf'], ['Escuela', 'reservas', 'Clases'], ['Escuela', 'personas', 'Alumnos'], ['Fitting', 'reservas', 'Sesiones de fitting'], ['Gourmet Experience', 'reservas', 'Bahías de Gourmet'], ['Gourmet Experience', 'personas', 'Personas en Gourmet']];
    const fijos = new Set([golfK, 'Escuela', 'Fitting', 'Gourmet Experience']);
    const hecho = (a, c) => hh[a] && typeof hh[a][c] === 'number' ? hh[a][c] : (u.completo ? 0 : null);
    const filasHoy = FIL.filter(([a, c]) => hb[a] && hb[a][c] > 0).map(([a, c, et]) => tr(et, hb[a][c], hecho(a, c))).join('')
      + Object.keys(hb).filter((a) => !fijos.has(a) && hb[a] && hb[a].reservas > 0).map((a) => tr(a, hb[a].reservas, hecho(a, 'reservas'))).join('');
    const filasAlq = alq ? ALQ.filter(([k]) => alq.hoy[k] > 0).map(([k, et]) => tr(et, alq.hoy[k], alq.hoy_hechas && typeof alq.hoy_hechas[k] === 'number' ? alq.hoy_hechas[k] : 0)).join('') : '';
    const dia = deHoy ? '<section class="sec"><header><span class="lab">Hoy en el centro · ya dadas y quedan</span><span class="lab">' + (nv.generado ? esc(hora(nv.generado)) : '') + '</span></header><div class="card">'
      + (filasHoy || filasAlq ? '<table class="tabla"><thead><tr><th></th><th>Hoy</th><th>Ya dadas</th><th>Quedan</th></tr></thead><tbody>' + filasHoy
        + (filasAlq ? '<tr class="sep"><td colspan="4">Alquileres' + (alq && typeof alq.importe === 'number' ? ' · ' + esc(eur(alq.importe)) : '') + '</td></tr>' + filasAlq : '') + '</tbody></table>'
        : '<p class="muted" style="margin:0">Hoy no hay salidas, clases ni sesiones reservadas.</p>')
      + (u.completo === false ? '<p class="sub">Lectura incompleta de GolfManager.</p>' : '') + '</div></section>' : '';
    // próximos 7 días por unidad (mañana · 7 días) con la comparación de mañana frente al mismo día de la semana pasada
    const cmpM = nv.comparativa && nv.comparativa.manana && nv.comparativa.manana.unidades ? nv.comparativa.manana : null;
    const flecha = (a, n) => {
      const sp = cmpM && cmpM.unidades[a] && typeof cmpM.unidades[a].semana_pasada === 'number' ? cmpM.unidades[a].semana_pasada : null;
      if (sp === null || typeof n !== 'number') return '';
      const dl = n - sp; return '<span class="cmp ' + (dl > 0 ? 'up' : dl < 0 ? 'dn' : '') + '">' + (dl > 0 ? '▲ +' + dl : dl < 0 ? '▼ ' + dl : '=') + ' vs ' + esc(dm(cmpM.fecha_ref)) + ' (' + sp + ')</span>';
    };
    const U7 = [[golfK, 'reservas', 'Golf · reservas'], ['Escuela', 'reservas', 'Escuela · clases'], ['Escuela', 'personas', 'Escuela · alumnos'], ['Fitting', 'reservas', 'Fitting · sesiones'], ['Gourmet Experience', 'reservas', 'Gourmet · bahías'], ['Gourmet Experience', 'personas', 'Gourmet · personas']];
    const otras7 = [...new Set(Object.keys(d7).concat(Object.keys(mn)))].filter((a) => !fijos.has(a)).map((a) => [a, 'reservas', a]);
    const tr7 = ([a, c, et]) => { const m = val(mn, a, c), s = val(d7, a, c); if (!m && !s) return ''; return '<tr><td>' + esc(et) + '</td><td>' + fN(m) + (c === 'reservas' ? flecha(a, m) : '') + '</td><td>' + fN(s) + '</td></tr>'; };
    const filas7 = U7.concat(otras7).map(tr7).join('')
      + (alq && alq.d7 ? '<tr><td>Alquileres</td><td>' + fN(alq.manana ? alqT(alq.manana) : null) + '</td><td>' + fN(alqT(alq.d7)) + '</td></tr>' : '');
    const fz = fin(); const r7 = fz && fz.d.ingresos && fz.d.ingresos.reservado_7d ? fz.d.ingresos.reservado_7d : null;
    const importe7 = r7 && typeof r7.importe === 'number' ? r7.importe : (typeof neg.reservado_7d === 'number' ? neg.reservado_7d : null);
    const prox = deHoy ? '<section class="sec"><header><span class="lab">Próximos 7 días · por unidad</span><span class="lab">reservas</span></header><div class="card">'
      + (filas7 ? '<table class="tabla"><thead><tr><th></th><th>Mañana</th><th>7 días</th></tr></thead><tbody>' + filas7 + '</tbody></table>' : '<p class="muted" style="margin:0">Sin reservas en los próximos 7 días.</p>')
      + '<div class="fila2"><span>Reservado (importe) en 7 días</span><b class="num">' + E(importe7) + '</b></div>'
      + (r7 && r7.reservas != null ? '<p class="sub" style="margin:0">' + esc(fN(r7.reservas)) + ' reservas · CFO Cockpit del ' + esc(dm(fz.d.dia || fz.fecha)) + '</p>' : '') + '</div></section>' : '';
    // buzón del equipo: hoy y 7 días, en cifras y %
    const bd = (b && b.datos) || null; const sm = bd && bd.semana && typeof bd.semana === 'object' ? bd.semana : null;
    const nomB = (k) => k === 'Sergio' ? 'Dirección' : k;
    let buzon;
    if (!bd) buzon = '<section class="sec"><span class="lab">Buzón del equipo</span><div class="card">' + ND + '</div></section>';
    else {
      const esp = typeof bd.pendientes === 'number' ? bd.pendientes : null, sinR = typeof bd.sin_respuesta === 'number' ? bd.sin_respuesta : null, res = typeof bd.resueltos_hoy === 'number' ? bd.resueltos_hoy : null;
      const atHoy = res !== null && esp !== null ? pc(res, res + esp) : null;
      const kb = '<div class="card grid2">'
        + kc('Clientes esperando', fN(esp), bd.mas_antiguo_dias != null ? 'el más antiguo, ' + esc(bd.mas_antiguo_dias) + (bd.mas_antiguo_dias === 1 ? ' día' : ' días') : 'ahora')
        + kc('Sin ninguna respuesta', fN(sinR), pc(sinR, esp) !== null ? pc(sinR, esp) + ' % de los que esperan' : '—')
        + kc('Resueltos hoy', fN(res), 'desde el informe de la mañana')
        + kc('Atendido hoy', atHoy !== null ? atHoy + ' %' : '—', res !== null && esp !== null ? esc(fN(res)) + ' de ' + esc(fN(res + esp)) : '—')
        + '</div>';
      const pb = Object.entries(bd.por_bandeja || {}).sort((a, c) => (c[1].pendientes || 0) - (a[1].pendientes || 0));
      const tablaHoy = pb.length ? '<div class="card"><table class="tabla"><thead><tr><th>Esperan ahora</th><th>Total</th><th>Sin resp.</th><th>Más antiguo</th></tr></thead><tbody>'
        + pb.map(([k, v]) => '<tr><td>' + esc(nomB(k)) + '</td><td>' + fN(v.pendientes) + '</td><td>' + fN(v.sin_respuesta) + '</td><td>' + (v.mas_antiguo_dias != null ? esc(v.mas_antiguo_dias) + ' d' : '—') + '</td></tr>').join('') + '</tbody></table></div>' : '';
      let semH = '';
      if (sm && typeof sm.pidieron_respuesta === 'number') {
        const ps = Object.entries(sm.por_bandeja || {}).map(([k, v]) => ({ k, at: typeof v.atendidos === 'number' ? v.atendidos : 0, es: typeof v.esperando === 'number' ? v.esperando : 0, ma: v.mas_antiguo_dias }))
          .filter((x) => x.at + x.es > 0).sort((a, c) => (c.at + c.es) - (a.at + a.es));
        semH = '<section class="sec"><header><span class="lab">Buzón del equipo · últimos ' + esc(sm.dias || 7) + ' días</span><span class="lab">' + esc(pc(sm.atendidos, sm.pidieron_respuesta) ?? '—') + ' % atendido</span></header><div class="card grid2">'
          + kc('Pidieron respuesta', fN(sm.pidieron_respuesta), 'hilos de clientes')
          + kc('Atendidos', fN(sm.atendidos), (pc(sm.atendidos, sm.pidieron_respuesta) ?? '—') + ' % · respondidos o cerrados')
          + '</div><div class="card lista">'
          + ps.map((x) => { const t = x.at + x.es, q = pc(x.at, t); return '<div class="row" style="flex-direction:column;gap:0"><div style="display:flex;justify-content:space-between;gap:8px;width:100%"><span>' + esc(nomB(x.k)) + '<span class="sub">' + esc(fN(t)) + (t === 1 ? ' pidió' : ' pidieron') + ' · ' + esc(fN(x.at)) + (x.at === 1 ? ' atendido' : ' atendidos') + (x.es ? ' · ' + esc(fN(x.es)) + (x.es === 1 ? ' espera' : ' esperan') : '') + '</span></span><b class="num">' + (q ?? '—') + ' %</b></div><div class="barra"><i style="width:' + Math.max(2, q || 0) + '%"></i></div></div>'; }).join('')
          + '</div></section>';
      }
      buzon = '<section class="sec"><header><span class="lab">Buzón del equipo · ahora</span><span class="lab">' + (b.generado ? 'comprobado ' + esc(ymd(new Date(b.generado)) === hoy ? hora(b.generado) : dm(ymd(new Date(b.generado))) + ' ' + hora(b.generado)) : '') + '</span></header>' + kb + tablaHoy
        + (sm ? '' : '<p class="sub" style="margin:0">El resumen de los últimos 7 días (cuántos pidieron respuesta y qué % se atendió) aparecerá aquí en cuanto el escaparate lo publique.</p>') + '</section>'
        + semH
        + '<p class="sub" style="margin:0">Cuenta los hilos de clientes que piden respuesta, no todo el correo que entra. «Atendido» = respondido o cerrado.</p>';
    }
    const fr = est && est.datos && est.datos.frescura ? est.datos.frescura : null;
    const viejo = fr && Object.entries(fr).filter(([k, v]) => k !== 'finanzas_cfo' && v && v.caducado).map(([k]) => k);
    const pie = viejo && viejo.length ? '<div class="aviso">Datos atrasados: ' + esc(viejo.join(', ')) + '.</div>' : '';
    return cab + campoH + '<section class="sec"><span class="lab">Hoy en el centro</span>' + cifras + '</section>' + ventas + dia + prox + buzon + pie;
  }
  function pintar() {
    const V = { Hoy: vHoy, Finanzas: vFinanzas, Gestion: vGestion, Centro: vCentro };
    for (const k of Object.keys(V)) { const el = $('#v' + k); el.hidden = k !== S.vista; if (k === S.vista) { el.innerHTML = '<div class="wrapv" style="display:flex;flex-direction:column;gap:22px">' + V[k]() + '</div>';  plegables(el, k); } }
    document.querySelectorAll('.tab').forEach((t) => t.setAttribute('aria-current', t.dataset.v === S.vista ? 'page' : 'false'));
    const ban = $('#banner');
    if (S.snapAt && !S.cargado) { ban.hidden = false; ban.textContent = 'Sin conexión: datos guardados de ' + new Intl.DateTimeFormat('es-ES', { timeZone: TZ, day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(S.snapAt)) + '.'; }
    else if (S.errores.length) { ban.hidden = false; ban.textContent = 'No se pudo cargar: ' + S.errores.join(', ') + '.'; }
    else ban.hidden = true;
  }
  // ---------- secciones plegables (V0.2.2) ----------
  // Cada sección se ve plegada: solo su título y su recuento. Un toque la abre o la cierra; la app recuerda cuáles has dejado abiertas.
  let abiertas = new Set();
  try { abiertas = new Set(JSON.parse(localStorage.getItem('cfo.abiertas') || '[]')); } catch (e) {}
  const guardarAbiertas = () => { try { localStorage.setItem('cfo.abiertas', JSON.stringify([...abiertas])); } catch (e) {} };
  // V0.2.3: «Tu día» y «Tus números» salen abiertos una vez; si después la titular los pliega, se respeta.
  try { if (!localStorage.getItem('cfo.abiertas.v023')) { abiertas.add('Hoy:Tu día'); abiertas.add('Hoy:Tus números'); guardarAbiertas(); localStorage.setItem('cfo.abiertas.v023', '1'); } } catch (e) {}
  const flecha = '<svg class="flecha" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
  function plegables(cont, vista) {
    const secs = [...cont.querySelectorAll('section.sec')];
    secs.forEach((s, i) => {
      let cab = s.firstElementChild;
      if (!cab) return;
      if (cab.tagName !== 'HEADER') { const h = document.createElement('header'); s.insertBefore(h, cab); h.appendChild(cab); h.appendChild(document.createElement('span')); cab = h; }
      const tit = cab.firstElementChild, der = cab.children[1];
      if (der && !der.textContent.trim()) {
        const n = s.querySelectorAll('.card.lista > .row:not(.muted), .card.lista > * > .row:not(.muted), .card.q').length;
        if (n) { der.className = 'lab'; der.textContent = String(n); }
      }
      const clave = vista + ':' + (tit ? tit.textContent.split(' · ')[0].trim() : String(i));
      const id = 'pl-' + vista + '-' + i;
      const cuerpo = document.createElement('div'); cuerpo.className = 'plcuerpo'; cuerpo.id = id;
      [...s.children].filter((x) => x !== cab).forEach((x) => cuerpo.appendChild(x));
      s.appendChild(cuerpo);
      cab.classList.add('plcab'); cab.setAttribute('role', 'button'); cab.tabIndex = 0;
      cab.setAttribute('aria-controls', id); cab.dataset.plegar = clave;
      cab.insertAdjacentHTML('beforeend', flecha);
      const abierta = abiertas.has(clave);
      s.classList.toggle('plegada', !abierta); cab.setAttribute('aria-expanded', abierta ? 'true' : 'false');
    });
    if (secs.length > 1) {
      const todas = secs.every((s) => !s.classList.contains('plegada'));
      const b = document.createElement('button'); b.type = 'button'; b.className = 'mas pltodo'; b.dataset.pltodo = todas ? 'cerrar' : 'abrir';
      b.textContent = todas ? 'Plegar todo' : 'Desplegar todo';
      secs[0].parentNode.insertBefore(b, secs[0]);
    }
  }
  function alternar(cab) {
    const s = cab.closest('section.sec'); const clave = cab.dataset.plegar;
    const abrirla = s.classList.contains('plegada');
    s.classList.toggle('plegada', !abrirla); cab.setAttribute('aria-expanded', abrirla ? 'true' : 'false');
    if (abrirla) abiertas.add(clave); else abiertas.delete(clave);
    guardarAbiertas();
    const cont = s.parentNode, b = cont.querySelector(':scope > .pltodo');
    if (b) { const todas = [...cont.querySelectorAll(':scope > section.sec')].every((x) => !x.classList.contains('plegada')); b.dataset.pltodo = todas ? 'cerrar' : 'abrir'; b.textContent = todas ? 'Plegar todo' : 'Desplegar todo'; }
  }
  function todas(b) {
    const abrirlas = b.dataset.pltodo === 'abrir';
    b.parentNode.querySelectorAll(':scope > section.sec > header.plcab').forEach((cab) => {
      if (cab.closest('section.sec').classList.contains('plegada') === abrirlas) alternar(cab);
    });
  }
  $('#appView').addEventListener('click', (e) => {
    const cab = e.target.closest('[data-plegar]'); if (cab) { alternar(cab); return; }
    const b = e.target.closest('[data-pltodo]'); if (b) todas(b);
  });
  $('#appView').addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const cab = e.target.closest('[data-plegar]'); if (cab && e.target === cab) { e.preventDefault(); alternar(cab); }
  });
  function ir(v) { S.vista = v; try { localStorage.setItem('cfo.vista', v); } catch (e) {} pintar(); window.scrollTo(0, 0); }
  document.querySelectorAll('.tab').forEach((t) => t.addEventListener('click', () => ir(t.dataset.v)));
  $('#appView').addEventListener('click', (e) => {
    const t = e.target.closest('[data-ir],[data-asunto],[data-contrato],#nuevoContrato'); if (!t) return;
    if (t.dataset.ir) ir(t.dataset.ir);
    else if (t.dataset.asunto) hojaAsunto(S.asuntos.find((x) => x.id === t.dataset.asunto));
    else if (t.dataset.contrato) hojaContrato((S.contratos || []).find((x) => x.id === t.dataset.contrato));
    else if (t.id === 'nuevoContrato') hojaContrato(null);
  });

  // ---------- hojas ----------
  const abrir = (html) => { $('#hoja').innerHTML = html; $('#velo').hidden = false; const f = $('#hoja').querySelector('textarea,input,button'); if (f) try { f.focus(); } catch (e) {} };
  const cerrar = () => { $('#velo').hidden = true; $('#hoja').innerHTML = ''; paraMic(); };
  $('#velo').addEventListener('click', (e) => { if (e.target === $('#velo')) cerrar(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#velo').hidden) cerrar(); });
  const estado = (m, err) => { const s = $('#hoja .estado'); if (s) { s.textContent = m || ''; s.classList.toggle('err', !!err); } };

  function hojaAsunto(x) {
    if (!x) return;
    const ops = Object.entries(CAT).map(([k, v]) => '<option value="' + k + '"' + (x.categoria === k ? ' selected' : '') + '>' + v + '</option>').join('');
    abrir('<h2>' + esc(x.titulo) + '</h2>' + (x.detalle ? '<p style="margin:0;font-size:14px;white-space:pre-line">' + esc(x.detalle) + '</p>' : '')
      + '<p class="sub">' + [x.persona ? 'Con: ' + esc(x.persona) : '', x.fecha_limite ? 'Plazo: ' + esc(dm(x.fecha_limite)) : '', x.tema ? esc(x.tema) : ''].filter(Boolean).join(' · ') + '</p>'
      + (() => { const l = enlaceDe(x); return l ? '<div>' + irA(l, l.tipo === 'Correo' ? 'Abrir el correo' : l.tipo === 'Calendario' ? 'Abrir en el calendario' : l.tipo === 'Documento' ? 'Abrir el documento' : 'Abrir el origen') + '</div>' : '<p class="sub" style="margin:0">Sin enlace al origen.</p>'; })()
      + '<label>Tipo de asunto<select id="hCat"><option value="">Sin clasificar</option>' + ops + '</select></label>'
      + '<p class="estado" role="status"></p><div class="botones"><button type="button" class="btn sec2" id="hCerrar">Cerrar</button><button type="button" class="btn sec2" id="hManana">Mañana</button><button type="button" class="btn" id="hHecho">Hecho</button></div>');
    $('#hCerrar').onclick = cerrar;
    $('#hCat').onchange = async (e) => { const v = e.target.value || null; const { error } = await sb.from('asuntos').update({ categoria: v, updated_at: new Date().toISOString() }).eq('id', x.id); if (error) estado('No se pudo guardar el tipo.', true); else { x.categoria = v; estado('Guardado.'); pintar(); } };
    $('#hHecho').onclick = async () => { estado('Guardando…'); const { error } = await sb.from('asuntos').update({ estado: 'hecho', hecho_at: new Date().toISOString(), updated_at: new Date().toISOString() }).eq('id', x.id); if (error) estado('No se pudo marcar como hecho.', true); else { S.asuntos = S.asuntos.filter((y) => y.id !== x.id); cerrar(); pintar(); } };
    $('#hManana').onclick = async () => { const m = masDias(ymd(), 1); const { error } = await sb.from('asuntos').update({ pospuesto_hasta: m, updated_at: new Date().toISOString() }).eq('id', x.id); if (error) estado('No se pudo aplazar.', true); else { x.pospuesto_hasta = m; cerrar(); pintar(); } };
  }

  function hojaContrato(k) {
    const v = k || { estado: 'vigente', renovacion_automatica: false };
    const est = [['vigente', 'Vigente'], ['en_negociacion', 'En negociación'], ['a_renovar', 'A renovar'], ['finalizado', 'Finalizado']].map(([a, b]) => '<option value="' + a + '"' + (v.estado === a ? ' selected' : '') + '>' + b + '</option>').join('');
    abrir('<h2>' + (k ? 'Contrato' : 'Nuevo contrato') + '</h2>'
      + '<label>Contrato<input id="kC" value="' + esc(v.contrato || '') + '" maxlength="120"></label>'
      + '<label>Contraparte<input id="kP" value="' + esc(v.contraparte || '') + '" maxlength="120"></label>'
      + '<div class="grid2"><label>Vence<input id="kV" type="date" value="' + esc(v.vencimiento || '') + '"></label><label>Preaviso (días)<input id="kA" type="number" min="0" max="730" value="' + esc(v.preaviso_dias ?? '') + '"></label>'
      + '<label>Importe anual (€)<input id="kI" type="number" step="0.01" min="0" value="' + esc(v.importe_anual ?? '') + '"></label><label>Estado<select id="kE">' + est + '</select></label></div>'
      + '<label style="flex-direction:row;align-items:center;gap:8px;color:var(--ink)"><input id="kR" type="checkbox" ' + (v.renovacion_automatica ? 'checked' : '') + ' style="width:20px;height:20px">Renovación automática</label>'
      + '<label>Enlace al documento o al correo (opcional)<input id="kL" type="url" inputmode="url" placeholder="https://…" value="' + esc(v.enlace || '') + '" maxlength="600"></label>'
      + (enlaceDe(v) ? '<div>' + irA(enlaceDe(v), enlaceDe(v).tipo === 'Documento' ? 'Abrir el documento' : enlaceDe(v).tipo === 'Correo' ? 'Abrir el correo' : 'Abrir el enlace') + '</div>' : '')
      + '<label>Notas<textarea id="kN" maxlength="2000">' + esc(v.notas || '') + '</textarea></label>'
      + '<p class="estado" role="status"></p><div class="botones"><button type="button" class="btn sec2" id="kX">Cerrar</button><button type="button" class="btn" id="kG">Guardar</button></div>');
    $('#kX').onclick = cerrar;
    $('#kG').onclick = async () => {
      const contrato = $('#kC').value.trim(); if (!contrato) { estado('Pon el nombre del contrato.', true); return; }
      const num = (s) => s === '' ? null : Number(s);
      const enl = $('#kL').value.trim(); if (enl && !/^https:\/\/[^\s"'<>]+$/i.test(enl)) { estado('El enlace debe empezar por https://', true); return; }
      const fila = { contrato, enlace: enl || null, contraparte: $('#kP').value.trim() || null, vencimiento: $('#kV').value || null, preaviso_dias: num($('#kA').value), importe_anual: num($('#kI').value), estado: $('#kE').value, renovacion_automatica: $('#kR').checked, notas: $('#kN').value.trim() || null, updated_at: new Date().toISOString() };
      estado('Guardando…');
      const r = k ? await sb.from('contratos').update(fila).eq('id', k.id).select().maybeSingle() : await sb.from('contratos').insert(fila).select().maybeSingle();
      if (r.error) { estado('No se pudo guardar el contrato.', true); return; }
      if (k) Object.assign(k, r.data || fila); else S.contratos = (S.contratos || []).concat([r.data]);
      cerrar(); pintar();
    };
  }

  // nota rápida (texto o voz) → Libreta; la ordena tu tarea programada
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  let rec = null;
  function paraMic() { if (rec) { try { rec.stop(); } catch (e) {} rec = null; } }
  $('#btnNota').addEventListener('click', () => {
    abrir('<h2>Nota rápida</h2><label>Lo que quieras anotar; tu asistente lo ordena después<textarea id="nT" maxlength="4000"></textarea></label>'
      + (SR ? '<p class="sub" style="margin:0">«Dictar» usa el reconocimiento de voz del navegador: en Chrome el audio se envía a Google. No dictes datos bancarios ni datos personales de otras personas.</p>' : '')
      + '<p class="estado" role="status"></p><div class="botones">'
      + (SR ? '<button type="button" class="btn sec2" id="nMic" aria-pressed="false">Dictar</button>' : '') + '<button type="button" class="btn sec2" id="nX">Cerrar</button><button type="button" class="btn" id="nG">Guardar</button></div>');
    $('#nX').onclick = cerrar;
    if (SR) $('#nMic').onclick = () => {
      if (rec) { paraMic(); $('#nMic').setAttribute('aria-pressed', 'false'); $('#nMic').textContent = 'Dictar'; return; }
      try { rec = new SR(); } catch (e) { estado('El dictado no está disponible: usa el micrófono del teclado.', true); return; }
      const base = $('#nT').value ? $('#nT').value.replace(/\s*$/, ' ') : '';
      rec.lang = 'es-ES'; rec.interimResults = true; rec.continuous = true;
      rec.onresult = (e) => { let t = ''; for (let i = 0; i < e.results.length; i++) t += e.results[i][0].transcript; $('#nT').value = base + t; };
      rec.onerror = () => { estado('El dictado no está permitido aquí: usa el micrófono del teclado.', true); };
      rec.onend = () => { rec = null; const b = $('#nMic'); if (b) { b.setAttribute('aria-pressed', 'false'); b.textContent = 'Dictar'; } };
      $('#nMic').setAttribute('aria-pressed', 'true'); $('#nMic').textContent = 'Parar';
      try { rec.start(); } catch (e) { rec = null; }
    };
    $('#nG').onclick = async () => {
      const texto = $('#nT').value.trim(); if (!texto) { estado('Escribe o dicta algo.', true); return; }
      paraMic(); estado('Guardando…');
      const { error } = await sb.from('libreta').insert({ texto, origen: 'app' });
      if (error) estado('No se pudo guardar: inténtalo de nuevo.', true); else { estado('Guardada en tu Libreta.'); setTimeout(cerrar, 700); }
    };
  });

  // ---------- arranque ----------
  async function mostrar(session) {
    const ok = !!(session && session.user && String(session.user.email || '').toLowerCase() === EMAIL);
    $('#loginView').hidden = ok; $('#appView').hidden = !ok; $('#dock').hidden = !ok;
    if (session && !ok) {
      lgStatus('Este acceso es solo para ' + (CFG.titular_nombre_completo || NOMBRE || 'el titular') + '.', true);
      borrarCopia(); vaciarDatos(); try { await sb.auth.signOut({ scope: 'local' }); } catch (e) {} // V0.2.3
    }
    if (!ok) return;
    if (!S.cargado && snapCargar()) pintar();
    await cargar();
  }
  sb.auth.onAuthStateChange((ev, session) => { if (ev === 'SIGNED_OUT') { borrarCopia(); vaciarDatos(); } mostrar(session); });
  // V0.2.3 · «Cerrar sesión»: solo este dispositivo (los demás siguen abiertos); borra la copia local y los datos en memoria.
  async function salir() {
    borrarCopia(); vaciarDatos(); cerrar();
    try { await sb.auth.signOut({ scope: 'local' }); } catch (e) {}
    $('#lgPass').value = ''; lgStatus('Sesión cerrada en este dispositivo.');
    ['vHoy', 'vFinanzas', 'vGestion', 'vCentro'].forEach((id) => { $('#' + id).innerHTML = ''; });
    mostrar(null);
  }
  $('#appView').addEventListener('click', (e) => { if (e.target.closest('#btnSalir')) salir(); });
  sb.auth.getSession().then(({ data }) => mostrar(data.session));
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && S.cargado) cargar(); });
  setInterval(() => { if (document.visibilityState === 'visible' && S.cargado) cargar(); }, 5 * 60e3);
  if ('serviceWorker' in navigator) window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => {}); });
})();
