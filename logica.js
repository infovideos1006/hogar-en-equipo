// Lógica compartida entre la app (navegador) y el script de recordatorios (Node).
export const pad = n => String(n).padStart(2, '0');
export const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
export const parse = s => { const [a, b, c] = String(s).split('-').map(Number); return new Date(a, (b || 1) - 1, c || 1); };
export const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
export const monday = d => addDays(d, -((d.getDay() + 6) % 7));
export const today = () => ymd(new Date());
export const nuevoId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

// ¿La tarea toca el día d (YYYY-MM-DD)?
export function occurs(t, d) {
  if (!t || !t.date || d < t.date) return false;
  const w = parse(d).getDay();
  if (t.repeat === 'daily') return true;
  if (t.repeat === 'weekdays') return w > 0 && w < 6;
  if (t.repeat === 'weekly') return w === parse(t.date).getDay();
  return d === t.date;
}
// Estado del día: null (pendiente), 'rev' (por aprobar) u 'ok' (hecha)
export const stOf = (t, d) => (t.done && t.done[d] ? t.done[d].s : null);

// "14:30" -> 870 minutos
export function minutos(hhmm) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm || '');
  return m ? (+m[1]) * 60 + (+m[2]) : null;
}

// Fecha y minuto actuales en una zona horaria (por defecto Lima)
export function ahoraEn(tz = 'America/Lima', fecha = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  }).formatToParts(fecha).map(x => [x.type, x.value]));
  return { fecha: `${p.year}-${p.month}-${p.day}`, min: (+p.hour % 24) * 60 + (+p.minute) };
}

// ¿Toca mandar el recordatorio de esta tarea ahora?
// Ventana: desde (hora - anticipación) hasta 30 min después de la hora, para tolerar retrasos.
export function tocaRecordar(t, fecha, min) {
  if (!occurs(t, fecha) || stOf(t, fecha)) return false;
  if (t.remind === '' || t.remind == null) return false;
  const h = minutos(t.time);
  if (h == null) return false;
  if (t.avisos && t.avisos[fecha]) return false;
  const desde = h - (+t.remind || 0);
  return min >= desde && min <= h + 30;
}

// Quita claves de fechas con más de `dias` de antigüedad
export function podar(mapa, fecha, dias = 60) {
  const lim = ymd(addDays(parse(fecha), -dias));
  const o = {};
  for (const k in (mapa || {})) if (k >= lim) o[k] = mapa[k];
  return o;
}
