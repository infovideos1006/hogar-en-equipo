// Envía los recordatorios. GitHub Actions lo ejecuta cada 10 minutos.
// Necesita el secreto FIREBASE_SERVICE_ACCOUNT (la clave privada de Firebase en JSON).
import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { getMessaging } from 'firebase-admin/messaging';
import { occurs, stOf, ahoraEn, tocaRecordar, podar } from '../logica.js';

const TZ = process.env.TZ_HOGAR || 'America/Lima';
const APP_URL = process.env.APP_URL || '';
const PRUEBA = process.argv.includes('--prueba'); // muestra lo que enviaría, sin enviar

const fmtT = t => { const m = /^(\d{1,2}):(\d{2})$/.exec(t || ''); if (!m) return ''; let h = +m[1]; const ap = h < 12 ? 'a. m.' : 'p. m.'; h = h % 12 || 12; return `${h}:${m[2]} ${ap}`; };

export function planificar({ home, members, tasks, devices, fecha, min }) {
  const envios = [];          // { tokens, title, body }
  const cambios = [];         // { taskId, data } | { home: data }
  const porMiembro = id => devices.filter(d => d.memberId === id).map(d => d.token);
  const adultos = members.filter(m => m.role === 'adulto');
  const tokensAdultos = () => adultos.flatMap(m => porMiembro(m.id));
  const nombre = id => members.find(m => m.id === id)?.name || 'alguien';
  // A quién avisar por una tarea: al responsable; si no tiene celular, a los adultos.
  const destino = who => { const t = porMiembro(who); return t.length ? { tokens: t, para: '' } : { tokens: tokensAdultos(), para: nombre(who) }; };

  // 1) Recordatorios de tareas con hora
  for (const t of tasks) {
    if (!tocaRecordar(t, fecha, min)) continue;
    const { tokens, para } = destino(t.who);
    if (tokens.length) envios.push({ tokens, title: para ? `Recordatorio para ${para}` : 'Recordatorio de tarea', body: `${t.title}${t.time ? ' · ' + fmtT(t.time) : ''}` });
    cambios.push({ taskId: t.id, data: { avisos: { ...podar(t.avisos, fecha, 7), [fecha]: true } } });
  }

  // 2) Tareas de niños esperando aprobación
  for (const t of tasks) {
    const d = t.done || {};
    for (const f of Object.keys(d)) {
      if (d[f]?.s !== 'rev' || d[f]?.avisado) continue;
      const tokens = tokensAdultos();
      if (tokens.length) envios.push({ tokens, title: `${nombre(t.who)} terminó una tarea`, body: `«${t.title}». Entra para aprobarla.` });
      cambios.push({ taskId: t.id, data: { [`done.${f}.avisado`]: true } });
    }
  }

  // 3) Resumen de la mañana
  const hora = +home.resumenHora || 7;
  if (home.resumen !== false && min >= hora * 60 && min < 12 * 60 && home.ultimoResumen !== fecha) {
    for (const m of members) {
      const mias = tasks.filter(t => t.who === m.id && occurs(t, fecha) && !stOf(t, fecha))
        .sort((a, b) => String(a.time || '99').localeCompare(String(b.time || '99')));
      if (!mias.length) continue;
      const { tokens, para } = destino(m.id);
      if (!tokens.length) continue;
      const lista = mias.slice(0, 4).map(t => t.title + (t.time ? ` (${fmtT(t.time)})` : '')).join(', ') + (mias.length > 4 ? ` y ${mias.length - 4} más` : '');
      envios.push({ tokens, title: para ? `Hoy le toca a ${para}` : (mias.length === 1 ? 'Hoy tienes 1 tarea' : `Hoy tienes ${mias.length} tareas`), body: lista });
    }
    cambios.push({ home: { ultimoResumen: fecha } });
    // Limpieza diaria: borrar marcas de hace más de 60 días
    for (const t of tasks) {
      const d = t.done || {}; const viejas = Object.keys(d).filter(k => !(k in podar(d, fecha, 60)));
      if (viejas.length) cambios.push({ taskId: t.id, data: Object.fromEntries(viejas.map(k => [`done.${k}`, FieldValue.delete()])) });
    }
  }
  return { envios, cambios };
}

async function main() {
  if (!process.env.FIREBASE_SERVICE_ACCOUNT) { console.error('Falta el secreto FIREBASE_SERVICE_ACCOUNT.'); process.exit(1); }
  initializeApp({ credential: cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) });
  const db = getFirestore(); const fcm = getMessaging();
  const { fecha, min } = ahoraEn(TZ);
  console.log(`Hora del hogar: ${fecha} ${Math.floor(min / 60)}:${String(min % 60).padStart(2, '0')} (${TZ})`);

  const hogares = await db.collection('households').get();
  let total = 0;
  for (const h of hogares.docs) {
    const [ms, ts, ds] = await Promise.all(['members', 'tasks', 'devices'].map(c => h.ref.collection(c).get()));
    const members = ms.docs.map(d => ({ ...d.data(), id: d.id }));
    const tasks = ts.docs.map(d => ({ ...d.data(), id: d.id }));
    const devices = ds.docs.map(d => ({ ...d.data(), id: d.id, ref: d.ref }));
    const { envios, cambios } = planificar({ home: h.data(), members, tasks, devices, fecha, min });

    for (const e of envios) {
      const tokens = [...new Set(e.tokens)];
      console.log(`→ ${e.title}: ${e.body} (${tokens.length} celular/es)`);
      if (PRUEBA || !tokens.length) continue;
      const r = await fcm.sendEachForMulticast({
        tokens,
        notification: { title: e.title, body: e.body },
        webpush: {
          notification: { icon: APP_URL ? APP_URL + 'icons/icon-192.png' : undefined, badge: APP_URL ? APP_URL + 'icons/icon-192.png' : undefined, tag: e.title, renotify: true },
          fcmOptions: APP_URL ? { link: APP_URL } : undefined
        }
      });
      total += r.successCount;
      // Borrar celulares que ya no existen (app desinstalada, permiso quitado)
      for (const [i, res] of r.responses.entries()) {
        const code = res.error?.code || '';
        if (code.includes('registration-token-not-registered') || code.includes('invalid-registration-token') || code.includes('invalid-argument')) {
          const dev = devices.find(d => d.token === tokens[i]);
          if (dev) { await dev.ref.delete(); console.log('  celular dado de baja'); }
        }
      }
    }
    if (PRUEBA) continue;
    for (const c of cambios) {
      if (c.home) await h.ref.update(c.home);
      else await h.ref.collection('tasks').doc(c.taskId).update(c.data);
    }
  }
  console.log(`Listo: ${total} aviso(s) entregado(s).`);
}

if (import.meta.url === `file://${process.argv[1]}`) main().catch(e => { console.error(e); process.exit(1); });
