// Despacho · configuración de Judith (P150-app V0.1.1 · 28/11/2026).
// No lleva secretos: la clave publicable de Supabase es pública por diseño; los datos los protege la regla «solo el titular» del kit.
window.DESPACHO_CONFIG = {
  titular_email: 'judith.capsir@cngolf.es',
  titular_nombre: 'Judith',
  titular_nombre_completo: 'Judith Capsir',

  supabase_url: 'https://ojgqqcxwerqgerxxabyk.supabase.co',
  supabase_key: 'sb_publishable_y7n3brjtRjcPqiaF9X-2kQ_gM4hvPrR',

  club: 'escaparate',
  patron_reservas: '',
  ocultar: ['#hClub', '#dTurnos', '#edFwd'],
  reenvio: [],
  ordenar_url: '',

  // Colores del panel «Despacho de Judith». Contraste texto/fondo ≥ 4,5:1.
  tema: {
    nombre_app: 'Despacho',
    solo_claro: true,
    color_barra: '#fbf3f5',
    claro: {
      '--bg': '#fbf3f5', '--paper': '#fffbfc', '--rise': '#f5e6eb',
      '--ink': '#2b1a21', '--muted': '#74525f', '--line': '#ecd6de',
      '--accent': '#a8406a', '--accent-2': '#a8406a', '--accent-soft': '#f8e1e9',
      '--on-accent': '#fffbfc', '--btn': '#a8406a',
      '--flag': '#8f5418', '--flag-soft': '#f9ecdc',
      '--crit': '#b1283c', '--crit-soft': '#fbe2e5', '--crit-line': '#d4909d',
      '--ok': '#35704f', '--dock': 'rgba(251,243,245,.88)'
    }
  },
};
