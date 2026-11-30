// Despacho de Dirección Financiera · cfo.js · P158e V0.2.3 (30/11/2026 · V0.2.3: «Cerrar sesión» que borra la copia local; los contratos ya no se guardan en el dispositivo;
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
  const abiertos = () => { const hoy = ymd(); return S.asuntos.filter((x) => x.estado === 'pendiente' && (!x.pospuesto_hasta || x.pospuesto_hasta <= hoy) && x.tipo !== 'idea'); };
  const CAT = { contrato: 'Contrato', legal: 'Legal', fiscal: 'Fiscal', proveedor: 'Proveedor', cierre: 'Cierre', banco: 'Banco', seguros: 'Seguros', rrhh: 'RRHH', otros: 'Otros' };
  function etiqueta(x) {
    if (x.tipo === 'seguimiento') return { t: 'Espero respuesta' + (x.persona ? '' : ''), cls: 'espera' };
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
    let filas = ev.map((e) => '<div class="row"><span class="num" style="font-weight:600;width:52px">' + (e.todo_el_dia ? 'Todo el día' : esc(hora(e.inicio))) + '</span><span style="flex:1">' + esc(e.titulo) + (e.ubicacion ? '<span class="sub">' + esc(e.ubicacion) + '</span>' : '') + '</span></div>').join('');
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
    return '<section class="sec" aria-label="Tus números"><span class="lab ac">Tus números · qué hacer con ellos</span>' + q1 + q2 + q3 + q4 + '</section>';
  }
  function filaAsunto(x) {
    const e = etiqueta(x);
    const meta = [x.persona ? esc(x.persona) : '', x.tipo === 'seguimiento' && x.created_at ? diasDesde(x.created_at) + ' días' : ''].filter(Boolean).join(' · ');
    return '<button type="button" class="row" data-asunto="' + esc(x.id) + '"><span><span class="chip ' + e.cls + '">' + esc(e.t) + '</span><span style="display:block">' + esc(x.titulo) + '</span>' + (meta ? '<span class="sub">' + meta + '</span>' : '') + '</span><span style="font-size:13px;font-weight:600;color:var(--accent)">' + plazoTxt(x.fecha_limite) + '</span></button>';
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
    for (const e of S.agenda) if (e.dia > hoy && e.dia <= fin15) it.push({ f: e.dia, h: e.todo_el_dia ? '' : hora(e.inicio), t: e.titulo, k: 'agenda' });
    for (const x of abiertos()) if (x.fecha_limite && x.fecha_limite > hoy && x.fecha_limite <= fin15) it.push({ f: x.fecha_limite, h: '', t: 'Vence: ' + x.titulo, k: 'plazo' });
    for (const k of S.contratos || []) { const av = avisoContrato(k); if (av && av >= hoy && av <= fin15 && k.estado !== 'finalizado') it.push({ f: av, h: '', t: 'Preaviso: ' + (k.contrato || 'contrato') + (k.contraparte ? ' · ' + k.contraparte : ''), k: 'plazo' }); }
    const fm = finDeMes(hoy); if (fm > hoy && fm <= fin15) it.push({ f: fm, h: '', t: 'Cierre del mes', k: 'plazo' });
    it.sort((a, b) => a.f.localeCompare(b.f) || a.h.localeCompare(b.h));
    const filas = it.slice(0, 14).map((x) => '<div class="row"><span style="font-size:13px;font-weight:600;width:74px;color:' + (x.k === 'plazo' ? 'var(--accent)' : 'var(--muted)') + '">' + esc(diaCorto(x.f)) + (x.h ? '<span class="sub">' + esc(x.h) + '</span>' : '') + '</span><span style="flex:1">' + esc(x.t) + '</span></div>').join('');
    return '<section class="sec" aria-label="Lo que viene"><header><span class="lab">Lo que viene</span><span class="lab">próximos 15 días</span></header><div class="card lista">' + (filas || '<div class="row muted">Nada en los próximos 15 días.</div>') + '</div></section>';
  }
  const finDeMes = (s) => { const d = new Date(s.slice(0, 8) + '01T12:00:00Z'); d.setUTCMonth(d.getUTCMonth() + 1); d.setUTCDate(0); return d.toISOString().slice(0, 10); };

  function vHoy() { return cabecera() + tuDia() + preguntas() + diaADia() + loQueViene(); }

  function vFinanzas() {
    const f = fin();
    const cab = '<div style="display:flex;flex-direction:column;gap:2px"><h1>Finanzas</h1><span class="lab">GolfManager · ventas registradas, no contabilidad' + (f ? ' · ' + esc(f.deHoy ? 'hoy ' + hora(f.generado) : 'del ' + dm(f.fecha)) : '') + '</span></div>';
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
      + '<div class="row lab" style="font-size:11px">Tus tareas de cierre</div>' + (tareasCierre.map(filaAsunto).join('') || '<div class="row muted" style="font-size:13px">Ninguna marcada como «cierre».</div>') + '</div></section>';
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
        return '<button type="button" class="row" data-contrato="' + esc(k.id) + '"><span>' + esc(k.contrato) + (k.contraparte ? ' · ' + esc(k.contraparte) : '') + '<span class="sub">' + esc(sub) + '</span></span>' + pill + '</button>';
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
      + (nv.nuevas_hoy ? '<div class="row sub">Nuevas hoy: ' + esc(nv.nuevas_hoy) + '</div>' : '') + '</div></section>';
    const fu = Array.isArray(nv.fuentes_sin_conectar) ? nv.fuentes_sin_conectar : [];
    const fuentes = '<section class="sec"><header><span class="lab">De dónde salen las cifras</span>' + (nv.cobertura != null ? '<span class="lab">cobertura ' + nv.cobertura + ' %</span>' : '') + '</header><div class="card lista">'
      + '<div class="row"><span>GolfManager · ventas, cobros, saldos</span>' + (f ? '<span class="pill ' + (f.deHoy ? 'ok' : 'flag') + '">' + esc(f.deHoy ? 'hoy ' + hora(f.generado) : dm(f.fecha)) + '</span>' : '<span class="pill gris">sin dato</span>') + '</div>'
      + fu.map((x) => '<div class="row"><span>' + esc(x.bloque) + '<span class="sub">' + esc(corta(x.contenido || '', 120)) + '</span></span><span class="pill ' + (/conectad|ok/i.test(x.estado) && !/sin|no /i.test(x.estado) ? 'ok' : 'crit') + '">' + esc(corta(x.estado || '', 40)) + '</span></div>').join('') + '</div></section>';
    return cab + cierre + '<section class="sec"><header><span class="lab">Contratos · vencimientos y preavisos</span><span class="lab">' + (S.contratos ? S.contratos.length : '') + '</span></header>' + contratos + '</section>' + legal + noVes + resto + fuentes
      + '<button type="button" class="mas" id="btnSalir">Cerrar sesión en este dispositivo</button>';
  }

  function vCentro() {
    const p = S.club.parte_dia, b = S.club.buzon_equipo, est = S.club._estado;
    const pd = (p && p.datos) || {}; const neg = pd.negocio || {}; const campo = pd.campo || null; const nv = S.negocio || {};
    const u = nv.unidades || {}; const hoyU = u.hoy || {}; const d7 = u.d7 || {}; const vh = u.ventas_hoy || null;
    const cuando = nv.generado ? hora(nv.generado) : null;
    const cab = '<div style="display:flex;flex-direction:column;gap:2px"><h1>El centro hoy</h1><span class="lab">escaparate del club' + (cuando ? ' · GolfManager ' + esc(cuando) : '') + '</span></div>';
    const sem = campo && campo.semaforo ? String(campo.semaforo) : null;
    const color = /VERDE/i.test(sem || '') ? 'var(--ok)' : /ROJO/i.test(sem || '') ? 'var(--crit)' : 'var(--gold)';
    const campoH = '<section class="card" aria-label="Campo" style="display:flex;gap:16px;align-items:center"><div role="img" aria-label="Campo ' + esc(campo && campo.puntos != null ? campo.puntos : 'no disponible') + '" style="width:84px;height:84px;border-radius:50%;border:8px solid ' + color + ';display:flex;flex-direction:column;align-items:center;justify-content:center;flex:none"><b style="font:500 24px/1 Newsreader,serif">' + (campo && campo.puntos != null ? esc(campo.puntos) : '—') + '</b><span style="font-size:11px;font-weight:600">' + esc(sem ? sem.charAt(0) + sem.slice(1).toLowerCase() : 'sin dato') + '</span></div><div style="display:flex;flex-direction:column;gap:4px;font-size:14px"><span class="lab">Campo' + (campo && campo.tendencia ? ' · ' + esc(campo.tendencia) : '') + '</span><span>' + esc((campo && (campo.buggies || campo.resumen)) || 'Sin parte del campo.') + '</span></div></section>';
    const reservas = (k) => hoyU[k] && Number.isFinite(hoyU[k].reservas) ? hoyU[k].reservas : null;
    const act = '<section class="sec"><span class="lab">Hoy en el centro</span><div class="card grid2">'
      + '<div class="k"><span>Ventas registradas</span><b>' + E(vh && vh.total) + '</b><span>en vivo' + (vh && vh.fecha ? ' · ' + esc(dm(vh.fecha)) : '') + '</span></div>'
      + '<div class="k"><span>Jugadores de golf</span><b>' + (reservas('Golf') != null ? reservas('Golf') : (neg.jugadores_hoy != null ? neg.jugadores_hoy : '—')) + '</b><span>reservas de hoy</span></div>'
      + '<div class="k"><span>Ocupación</span><b>' + (neg.ocupacion_hoy != null ? String(neg.ocupacion_hoy).replace('.', ',') + ' %' : '—') + '</b><span>' + esc(pd.informe_hora ? 'informe ' + pd.informe_hora : 'informe de la mañana') + '</span></div>'
      + '<div class="k"><span>Escuela · Fitting</span><b>' + (reservas('Escuela') ?? '—') + ' · ' + (reservas('Fitting') ?? '—') + '</b><span>clases · sesiones</span></div></div></section>';
    const prox = '<section class="sec"><span class="lab">Próximos 7 días</span><div class="card lista"><div class="row"><span>Reservas de golf</span><b class="num">' + (d7.Golf && Number.isFinite(d7.Golf.reservas) ? d7.Golf.reservas : '—') + '</b></div><div class="row"><span>Reservado (importe)</span><b class="num">' + E(neg.reservado_7d) + '</b></div></div></section>';
    const bd = (b && b.datos) || null;
    const buzon = '<section class="sec"><span class="lab">Buzón del equipo · solo recuentos</span><div class="card lista">' + (bd ? '<div class="row"><span>Clientes esperando respuesta</span><b class="num">' + (bd.pendientes ?? '—') + '</b></div>' + (bd.mas_antiguo_dias != null ? '<div class="row muted"><span>El más antiguo</span><span>' + bd.mas_antiguo_dias + ' días</span></div>' : '') + Object.entries(bd.por_bandeja || {}).map(([k, v]) => '<div class="row"><span>' + esc(k) + '</span><span class="num">' + esc(v.pendientes) + '</span></div>').join('') : '<div class="row">' + ND + '</div>') + '</div></section>';
    const fr = est && est.datos && est.datos.frescura ? est.datos.frescura : null;
    const viejo = fr && Object.entries(fr).filter(([k, v]) => k !== 'finanzas_cfo' && v && v.caducado).map(([k]) => k);
    const pie = viejo && viejo.length ? '<div class="aviso">Datos atrasados: ' + esc(viejo.join(', ')) + '.</div>' : '';
    return cab + campoH + act + prox + buzon + pie;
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
      + (x.enlace && /^https:\/\//.test(x.enlace) ? '<a href="' + esc(x.enlace) + '" target="_blank" rel="noopener">Abrir el correo</a>' : '')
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
      + '<label>Notas<textarea id="kN" maxlength="2000">' + esc(v.notas || '') + '</textarea></label>'
      + '<p class="estado" role="status"></p><div class="botones"><button type="button" class="btn sec2" id="kX">Cerrar</button><button type="button" class="btn" id="kG">Guardar</button></div>');
    $('#kX').onclick = cerrar;
    $('#kG').onclick = async () => {
      const contrato = $('#kC').value.trim(); if (!contrato) { estado('Pon el nombre del contrato.', true); return; }
      const num = (s) => s === '' ? null : Number(s);
      const fila = { contrato, contraparte: $('#kP').value.trim() || null, vencimiento: $('#kV').value || null, preaviso_dias: num($('#kA').value), importe_anual: num($('#kI').value), estado: $('#kE').value, renovacion_automatica: $('#kR').checked, notas: $('#kN').value.trim() || null, updated_at: new Date().toISOString() };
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
