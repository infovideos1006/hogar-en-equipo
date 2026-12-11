import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js';
import { getAuth, onAuthStateChanged, signInAnonymously } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
import { getFirestore, initializeFirestore, persistentLocalCache, persistentMultipleTabManager, doc, collection, getDoc, getDocs, setDoc, updateDoc, deleteDoc, onSnapshot, deleteField, query, where } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';
import { getMessaging, getToken, onMessage, isSupported } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-messaging.js';
import { ymd, parse, addDays, monday, occurs, stOf, today, nuevoId } from './logica.js';

const CFG = self.FIREBASE_CONFIG || {};
const VAPID = self.VAPID_KEY || '';
const CONFIGURADO = !!CFG.apiKey && !String(CFG.apiKey).includes('PEGA');

/* ---------- utilidades ---------- */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const DIAS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'], DIASL = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const COLORS = ['#0e7c66', '#e4572e', '#3867d6', '#8e44ad', '#e1952a', '#d6336c', '#4d7c0f', '#0891b2'];
const ROLES = { adulto: 'Adulto', teen: 'Adolescente', nino: 'Niño/a supervisado' };
const REP = { none: 'Una vez', daily: 'Todos los días', weekdays: 'Lunes a viernes', weekly: 'Cada semana' };
const AVISO = { '': 'Sin recordatorio', '0': 'A la hora exacta', '15': '15 min antes', '30': '30 min antes', '60': '1 hora antes' };
const S_ = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
const CATS = {
  limpieza: { n: 'Limpieza', i: '<path d="M12 3l1.8 4.6L18 9l-4.2 1.4L12 15l-1.8-4.6L6 9l4.2-1.4z"/><path d="M18 15l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/>' },
  cocina: { n: 'Cocina', i: '<path d="M4 10h16v3a6 6 0 0 1-6 6h-4a6 6 0 0 1-6-6z"/><path d="M2 10h2M20 10h2M9 6c0-1 1-1 1-2M14 6c0-1 1-1 1-2"/>' },
  mascota: { n: 'Mascota', i: '<circle cx="6" cy="10" r="1.8"/><circle cx="10" cy="6" r="1.8"/><circle cx="14" cy="6" r="1.8"/><circle cx="18" cy="10" r="1.8"/><path d="M8 17c0-3 2-5 4-5s4 2 4 5c0 2-2 2-4 2s-4 0-4-2z"/>' },
  compras: { n: 'Compras y pagos', i: '<path d="M5 8h14l-1 12H6z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>' },
  estudio: { n: 'Estudio', i: '<path d="M4 5h6a2 2 0 0 1 2 2v12a2 2 0 0 0-2-2H4zM20 5h-6a2 2 0 0 0-2 2v12a2 2 0 0 1 2-2h6z"/>' },
  otros: { n: 'Otros', i: '<circle cx="6" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="18" cy="12" r="1.5"/>' }
};
const ico = k => S_((CATS[k] || CATS.otros).i);
const catN = k => (CATS[k] || CATS.otros).n;
const CHECK = S_('<path d="M5 12.5l4.5 4.5L19 7.5"/>');
const SHIELD = S_('<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>');
const BELL = S_('<path d="M6 9a6 6 0 0 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9z"/><path d="M10 20a2 2 0 0 0 4 0"/>');
const SUG = [{ t: 'Lavar los platos', c: 'cocina' }, { t: 'Sacar la basura', c: 'limpieza' }, { t: 'Tender las camas', c: 'limpieza' }, { t: 'Barrer la sala', c: 'limpieza' }, { t: 'Preparar el almuerzo', c: 'cocina' }, { t: 'Dar de comer a la mascota', c: 'mascota' }, { t: 'Hacer las compras del mercado', c: 'compras' }, { t: 'Pagar luz y agua', c: 'compras' }, { t: 'Ordenar el cuarto', c: 'limpieza' }, { t: 'Hacer la tarea del colegio', c: 'estudio' }];
const fmtT = t => { const m = /^(\d{1,2}):(\d{2})$/.exec(t || ''); if (!m) return ''; let h = +m[1]; const ap = h < 12 ? 'a. m.' : 'p. m.'; h = h % 12 || 12; return h + ':' + m[2] + ' ' + ap; };
const esIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const instalada = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const ls = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { } } };

/* ---------- estado ---------- */
const S = { phase: 'boot', user: null, prof: null, home: null, members: [], tasks: [], got: {}, me: null, tab: 'hoy', filter: 'pend', day: today(), reg: null, installEvt: null, err: '' };
let fb, auth, db, unsubs = [];
const mem = id => S.members.find(m => m.id === id);
const col = m => m ? COLORS[(Math.abs(+m.color) || 0) % COLORS.length] : '#9aa5a3';
const isAdult = id => mem(id)?.role === 'adulto';
const av = (m, s) => `<span class="av" style="--c:${col(m)};width:${s}px;height:${s}px;font-size:${Math.round(s * .45)}px" aria-hidden="true">${esc((m?.name || '?').trim().charAt(0).toUpperCase())}</span>`;
const H = () => S.prof.hid;
const ref = (...p) => doc(db, 'households', H(), ...p);
const cref = (...p) => collection(db, 'households', H(), ...p);

function toast(msg) { const e = document.createElement('div'); e.className = 'toast'; e.textContent = msg; document.body.appendChild(e); setTimeout(() => e.remove(), 2800); }
async function safe(p, msg = 'No se pudo guardar. Revisa tu conexión.') { try { return await p; } catch (e) { console.error(e); toast(msg); return null; } }

/* ---------- arranque ---------- */
async function boot() {
  if (!CONFIGURADO) { S.phase = 'setup'; return render(); }
  fb = initializeApp(CFG);
  auth = getAuth(fb);
  try { db = initializeFirestore(fb, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) }); }
  catch (e) { db = getFirestore(fb); }
  if ('serviceWorker' in navigator) { try { S.reg = await navigator.serviceWorker.register('./firebase-messaging-sw.js'); } catch (e) { console.warn(e); } }
  onAuthStateChanged(auth, async u => {
    S.user = u;
    if (!u) { S.phase = 'welcome'; return render(); }
    await cargarPerfil();
  });
  // Con la app abierta en pantalla, el navegador no muestra el aviso solo: lo mostramos nosotros.
  try {
    if (await isSupported()) onMessage(getMessaging(fb), p => {
      const n = p.notification || p.data || {};
      toast([n.title, n.body].filter(Boolean).join(': '));
      try { if (S.reg && permiso() === 'granted') S.reg.showNotification(n.title || 'Hogar en equipo', { body: n.body || '', icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: n.title || 'hogar', renotify: true }); } catch (e) { }
    });
  } catch (e) { }
}
addEventListener('beforeinstallprompt', e => { e.preventDefault(); S.installEvt = e; if (S.phase === 'app') render(); });
addEventListener('appinstalled', () => { S.installEvt = null; toast('¡App instalada!'); });

async function cargarPerfil() {
  S.phase = 'boot'; render();
  let p = null;
  try { const s = await getDoc(doc(db, 'users', S.user.uid)); p = s.exists() ? s.data() : null; }
  catch (e) { console.error(e); }
  if (!p || !p.hid) { S.prof = null; S.phase = 'start'; return render(); }
  S.prof = p; escuchar();
}

function escuchar() {
  unsubs.forEach(f => f()); unsubs = [];
  S.got = { home: 0, members: 0, tasks: 0 }; S.tab = 'hoy'; S.home = null; S.members = []; S.tasks = []; S.phase = 'app'; render();
  const fallo = e => {
    console.error(e);
    if (e.code === 'permission-denied') { salirLocal('Ya no tienes acceso a este hogar.'); }
  };
  unsubs.push(onSnapshot(doc(db, 'households', H()), s => {
    if (!s.exists()) { if (!s.metadata.fromCache) salirLocal('Este hogar fue borrado.'); return; }
    S.home = s.data(); S.got.home = 1; despues();
  }, fallo));
  unsubs.push(onSnapshot(cref('members'), s => { S.members = s.docs.map(d => ({ ...d.data(), id: d.id })); S.got.members = 1; despues(); }, fallo));
  unsubs.push(onSnapshot(cref('tasks'), s => { S.tasks = s.docs.map(d => ({ ...d.data(), id: d.id })); S.got.tasks = 1; despues(); }, fallo));
}
function listo() { return S.got.home && S.got.members && S.got.tasks; }
function despues() {
  const me = S.members.find(m => m.uid === S.user.uid);
  const antes = S.me;
  S.me = me ? me.id : null;
  if (listo() && !me && S.phase === 'app') S.phase = 'pick';
  if (me && S.phase === 'pick') S.phase = 'app';
  render();
  if (me && antes !== S.me) refrescarAvisos();
}
async function salirLocal(msg) {
  unsubs.forEach(f => f()); unsubs = [];
  try { await deleteDoc(doc(db, 'users', S.user.uid)); } catch (e) { }
  S.prof = null; S.home = null; S.members = []; S.tasks = []; S.me = null; S.phase = 'start';
  if (msg) toast(msg);
  render();
}

/* ---------- hogar: crear, unirse, elegir perfil ---------- */
const ALFA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
async function nuevoCodigo() {
  for (let i = 0; i < 8; i++) {
    const c = Array.from(crypto.getRandomValues(new Uint8Array(6)), b => ALFA[b % ALFA.length]).join('');
    const s = await getDoc(doc(db, 'codes', c));
    if (!s.exists()) return c;
  }
  throw new Error('sin código');
}
async function crearHogar(nombre, yo, rol) {
  const uid = S.user.uid;
  const hid = doc(collection(db, 'households')).id;
  const code = await nuevoCodigo();
  await setDoc(doc(db, 'households', hid), { name: nombre, owner: uid, code, created: Date.now(), resumen: true, resumenHora: 7 });
  await setDoc(doc(db, 'codes', code), { hid });
  await setDoc(doc(db, 'users', uid), { hid, code });
  S.prof = { hid, code };
  await setDoc(ref('members', nuevoId()), { name: yo, role: rol, color: 0, uid });
  escuchar();
}
async function unirme(code) {
  const s = await getDoc(doc(db, 'codes', code));
  if (!s.exists()) throw new Error('codigo');
  const hid = s.data().hid;
  await setDoc(doc(db, 'users', S.user.uid), { hid, code });
  S.prof = { hid, code };
  escuchar();
}
async function serYo(mid) {
  const uid = S.user.uid;
  for (const m of S.members) if (m.uid === uid && m.id !== mid) await updateDoc(ref('members', m.id), { uid: deleteField() });
  await updateDoc(ref('members', mid), { uid });
}

/* ---------- notificaciones ---------- */
async function sha(t) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)); return Array.from(new Uint8Array(b), x => x.toString(16).padStart(2, '0')).join('').slice(0, 40); }
const permiso = () => ('Notification' in window) ? Notification.permission : 'no';
async function guardarToken() {
  if (!S.reg || !VAPID || !S.me) return false;
  if (!(await isSupported())) return false;
  const token = await getToken(getMessaging(fb), { vapidKey: VAPID, serviceWorkerRegistration: S.reg });
  if (!token) return false;
  await setDoc(ref('devices', await sha(token)), { token, uid: S.user.uid, memberId: S.me, ua: navigator.userAgent.slice(0, 120), updated: Date.now() });
  ls.set('hogar.avisos', '1');
  return true;
}
async function refrescarAvisos() { if (permiso() === 'granted') { try { await guardarToken(); } catch (e) { console.warn(e); } } }
async function activarAvisos() {
  if (esIOS && !instalada()) return guiaInstalar();
  if (!('Notification' in window)) return toast('Este navegador no permite notificaciones. Prueba con Chrome o instalando la app.');
  const p = await Notification.requestPermission();
  if (p !== 'granted') { toast('Permiso denegado. Puedes activarlo en los ajustes del navegador.'); return render(); }
  try { if (await guardarToken()) toast('¡Listo! Te avisaremos de tus tareas.'); else toast('Este navegador no soporta avisos.'); }
  catch (e) { console.error(e); toast('No se pudieron activar los avisos. Intenta de nuevo.'); }
  render();
}

/* ---------- vistas ---------- */
const HERO = `<svg class="fridge" viewBox="0 0 320 150" role="img" aria-label="Cuadro de tareas con imanes de colores"><rect x="10" y="6" width="300" height="138" rx="18" fill="rgba(255,255,255,.12)"/><rect x="28" y="20" width="264" height="110" rx="10" fill="#fffdf8"/>
${[['Lavar platos', '#e4572e', 1], ['Sacar basura', '#3867d6', 1], ['Dar de comer al perro', '#e1952a', 0]].map((r, i) => `<g transform="translate(44 ${38 + i * 32})"><circle cx="10" cy="0" r="11" fill="${r[1]}"/><circle cx="7" cy="-3" r="3" fill="#fff" opacity=".45"/><text x="30" y="5" font-family="Nunito" font-weight="800" font-size="14" fill="#1d2a2b">${r[0]}</text><rect x="208" y="-10" width="20" height="20" rx="6" fill="none" stroke="#0e6b5b" stroke-width="2.5"/>${r[2] ? '<path d="M212 0l4 4 8-9" stroke="#0e6b5b" stroke-width="3" fill="none" stroke-linecap="round"/>' : ''}</g>`).join('')}</svg>`;

function render() {
  const app = $('#app');
  const f = { boot: vCargando, setup: vSetup, welcome: vBienvenida, start: vInicio, create: vCrear, join: vUnirse, pick: vElegir, app: vApp }[S.phase] || vCargando;
  app.innerHTML = f();
  if (S.phase === 'join') $('#j-c')?.focus();
}
const vCargando = () => `<div style="padding:38vh 24px 0;text-align:center;color:var(--mut);font-weight:800">Abriendo el hogar…</div>`;
const vSetup = () => `<div class="ob"><div class="card"><h3>Falta conectar Firebase</h3><p class="sub">Abre el archivo <b>firebase-config.js</b> y pega los datos de tu proyecto de Firebase (lo explica la guía).</p></div></div>`;
const vBienvenida = () => `<div class="ob"><section class="hero"><small style="font-weight:800;opacity:.85">Hogar en equipo</small><h1>Las tareas de la casa, repartidas entre todos</h1><p>Cada uno sabe qué le toca, recibe un aviso en su celular y lo marca al terminar.</p>${HERO}</section>
 <div class="steps"><div><b>1</b>Un adulto crea el hogar y comparte el código</div><div><b>2</b>Cada familiar se une desde su celular</div><div><b>3</b>Reparten tareas y reciben recordatorios</div></div>
 <button class="btn" data-act="entrar">Empezar</button><p class="hint">No necesitas crear cuenta ni contraseña.</p>${S.err ? `<p class="err">${esc(S.err)}</p>` : ''}</div>`;
const vInicio = () => `<div class="ob"><h1 style="font-size:30px;font-weight:900">¿Cómo quieres empezar?</h1>
 <div class="big"><button data-act="go" data-v="create">${S_('<path d="M4 11l8-7 8 7v9H4z"/><path d="M12 11v6M9 14h6"/>')}<div><b>Crear un hogar nuevo</b><span>Si eres el primero de tu familia en usar la app.</span></div></button>
 <button data-act="go" data-v="join">${S_('<rect x="4" y="9" width="16" height="11" rx="2"/><path d="M8 9V6a4 4 0 0 1 8 0v3"/>')}<div><b>Tengo un código</b><span>Si alguien de tu familia ya creó el hogar y te pasó su código.</span></div></button></div></div>`;
const vCrear = () => `<div class="ob"><div class="sh-h"><button class="x" data-act="go" data-v="start" aria-label="Volver">‹</button><h2>Crear el hogar</h2></div>
 <form id="f-crear"><label class="lab" for="c-h">Nombre del hogar</label><input id="c-h" required maxlength="40" placeholder="Ej. Familia Guerra">
 <label class="lab" for="c-y">Tu nombre o apodo</label><input id="c-y" required maxlength="24" placeholder="Ej. Carlos, Mamá">
 <div class="lab">Tú eres</div><div class="pills" data-group="rol">${Object.entries(ROLES).map(([k, v]) => `<button type="button" class="pill ${k === 'adulto' ? 'on' : ''}" data-v="${k}">${v}</button>`).join('')}</div>
 <button class="btn" style="margin-top:24px">Crear hogar</button>${S.err ? `<p class="err">${esc(S.err)}</p>` : ''}</form></div>`;
const vUnirse = () => `<div class="ob"><div class="sh-h"><button class="x" data-act="go" data-v="start" aria-label="Volver">‹</button><h2>Unirme a mi familia</h2></div>
 <form id="f-unir"><label class="lab" for="j-c">Código del hogar</label><input id="j-c" class="code-in" required maxlength="6" autocomplete="off" autocapitalize="characters" placeholder="ABC123">
 <p class="hint" style="text-align:left">Lo encuentra quien creó el hogar en la pestaña Familia.</p>
 <button class="btn" style="margin-top:20px">Unirme</button>${S.err ? `<p class="err">${esc(S.err)}</p>` : ''}</form></div>`;
const vElegir = () => {
  if (!listo()) return vCargando();
  return `<div class="ob"><h1 style="font-size:28px;font-weight:900">¿Quién eres en ${esc(S.home?.name || 'el hogar')}?</h1><p class="sub">Elige tu nombre para recibir tus tareas y avisos en este celular.</p>
 <div class="card" style="margin:14px 0">${S.members.map(m => `<button class="mrow" data-act="soy" data-id="${esc(m.id)}">${av(m, 44)}<span class="n"><b>${esc(m.name)}</b><span>${esc(ROLES[m.role] || '')}${m.uid && m.uid !== S.user.uid ? ' · ya está en otro celular' : ''}</span></span></button>`).join('') || '<p class="sub">Aún no hay integrantes.</p>'}</div>
 <form id="f-nuevo" class="card" style="margin:0"><h3>No estoy en la lista</h3><label class="lab" for="n-n">Tu nombre o apodo</label><input id="n-n" required maxlength="24" placeholder="Ej. Mateo">
 <div class="lab">Tú eres</div><div class="pills" data-group="rol">${Object.entries(ROLES).map(([k, v]) => `<button type="button" class="pill ${k === 'adulto' ? 'on' : ''}" data-v="${k}">${v}</button>`).join('')}</div>
 <button class="btn" style="margin-top:16px;width:100%">Agregarme</button></form>
 <button class="btn ghost" style="margin-top:16px" data-act="salir">Salir de este hogar</button></div>`;
};

function vApp() {
  if (!listo()) return vCargando();
  const me = mem(S.me); const d = new Date();
  const views = { hoy: vHoy, semana: vSemana, familia: vFamilia, ajustes: vAjustes };
  return `<header class="top"><div class="t"><small>${esc(S.home.name)} · ${DIASL[d.getDay()]} ${d.getDate()} de ${MESES[d.getMonth()]}</small><h1>${me ? 'Hola, ' + esc(me.name) : '¡Hola!'}</h1></div>${av(me, 44)}</header>
 ${(views[S.tab] || vHoy)()}
 ${S.tab === 'hoy' || S.tab === 'semana' ? `<button class="fab" data-act="new">${S_('<path d="M12 5v14M5 12h14"/>')}Tarea</button>` : ''}
 <nav class="nb"><div>${[['hoy', 'Hoy', '<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>'], ['semana', 'Semana', '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>'], ['familia', 'Familia', '<circle cx="9" cy="8" r="3.2"/><circle cx="17" cy="9.5" r="2.5"/><path d="M3 20c0-3.5 2.7-6 6-6s6 2.5 6 6M15 14.5c3 0 6 1.8 6 5.5"/>'], ['ajustes', 'Ajustes', '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>']].map(([k, n, p]) => `<button class="${S.tab === k ? 'on' : ''}" data-act="tab" data-v="${k}" aria-current="${S.tab === k ? 'page' : 'false'}">${S_(p)}${n}</button>`).join('')}</div></nav>`;
}

function avisosBanner() {
  const p = permiso();
  if (p === 'granted' && ls.get('hogar.avisos')) return '';
  if (ls.get('hogar.noBanner') === today()) return '';
  if (esIOS && !instalada()) return `<div class="banner"><b>Instala la app para recibir avisos</b><p>En iPhone: toca <b>Compartir</b> (el cuadrado con flecha) → <b>Agregar a inicio</b>. Luego ábrela desde el ícono.</p><div class="row"><button class="btn ghost sm" data-act="nobanner">Ahora no</button></div></div>`;
  if (p === 'denied') return `<div class="banner w"><b>Los avisos están bloqueados</b><p>Actívalos en los ajustes del navegador (permisos del sitio → Notificaciones) para recibir recordatorios.</p><div class="row"><button class="btn ghost sm" data-act="nobanner">Entendido</button></div></div>`;
  if (p === 'no') return '';
  return `<div class="banner"><b>Activa los recordatorios</b><p>Te avisaremos en el celular antes de cada tarea y cada mañana con lo que te toca.</p><div class="row"><button class="btn sm" data-act="avisos">${BELL}Activar avisos</button>${S.installEvt ? '<button class="btn ghost sm" data-act="instalar">Instalar app</button>' : ''}<button class="btn ghost sm" data-act="nobanner">Ahora no</button></div></div>`;
}

function weekStats() {
  const mon = monday(new Date()); const days = [...Array(7)].map((_, i) => ymd(addDays(mon, i))); const st = {};
  for (const m of S.members) st[m.id] = { n: 0, ok: 0, pts: 0 };
  for (const t of S.tasks) { const s = st[t.who]; if (!s) continue; for (const d of days) if (occurs(t, d)) { s.n++; if (stOf(t, d) === 'ok') { s.ok++; s.pts += Math.min(3, Math.max(1, +t.pts || 1)); } } }
  return st;
}
function equidad() {
  const st = weekStats(); const total = S.members.reduce((a, m) => a + st[m.id].n, 0);
  if (!total) return `<section class="card"><h3>Reparto de la semana</h3><div class="bar"></div><p class="sub">Cuando asignes tareas, aquí verás si el trabajo está bien repartido entre todos.</p></section>`;
  const top = S.members.map(m => ({ m, s: st[m.id] })).sort((a, b) => b.s.n - a.s.n); const heavy = S.members.length > 1 && top[0].s.n / total > .5;
  const idle = S.members.filter(m => !st[m.id].n);
  return `<section class="card"><h3>Reparto de la semana</h3>
 <div class="bar" role="img" aria-label="Proporción de tareas por integrante">${top.filter(x => x.s.n).map(x => `<i style="--c:${col(x.m)};width:${x.s.n / total * 100}%"></i>`).join('')}</div>
 <div class="legend">${top.map(x => `<div class="lg">${av(x.m, 26)}<b>${esc(x.m.name)}</b><span>${x.s.ok} de ${x.s.n} hechas · ${Math.round(x.s.n / total * 100)}%</span></div>`).join('')}</div>
 <p class="note ${heavy || idle.length ? 'w' : ''}">${heavy ? esc(top[0].m.name) + ' tiene más de la mitad de las tareas. ¿Repartimos mejor?' : idle.length ? esc(idle.map(m => m.name).join(', ')) + (idle.length > 1 ? ' aún no tienen' : ' aún no tiene') + ' tareas esta semana.' : 'Buen reparto: nadie carga con todo.'}</p></section>`;
}
function card({ t, d, late }) {
  const st = stOf(t, d); const m = mem(t.who); const appr = st === 'rev' && isAdult(S.me);
  return `<article class="task ${st || ''}" style="--c:${col(m)}">
 <button class="chk" data-act="tog" data-id="${esc(t.id)}" data-d="${esc(d)}" aria-label="${st ? 'Desmarcar' : 'Marcar como hecha'}: ${esc(t.title)}">${CHECK}</button>
 <button class="tb" data-act="edit" data-id="${esc(t.id)}"><b>${esc(t.title)}</b><span class="meta">${ico(t.cat)}${esc(catN(t.cat))}${t.time ? ' · ' + fmtT(t.time) : ''}${t.time && t.remind !== '' && t.remind != null ? ' ' + BELL.replace('<svg', '<svg aria-label="con aviso"') : ''}${REP[t.repeat] && t.repeat !== 'none' ? ' · ' + REP[t.repeat] : ''}${late ? ' <em class="late">Atrasada ' + esc(parse(d).getDate() + '/' + (parse(d).getMonth() + 1)) + '</em>' : ''}${st === 'rev' ? ' <em class="rev">Por aprobar</em>' : ''}${m ? '' : ' · Sin asignar'}</span></button>
 ${appr ? `<button class="btn sm" data-act="ok" data-id="${esc(t.id)}" data-d="${esc(d)}">Aprobar</button>` : ''}${av(m, 36)}</article>`;
}
const sortT = (a, b) => (b.late - a.late) || String(a.t.time || '99').localeCompare(String(b.t.time || '99')) || String(a.t.title).localeCompare(String(b.t.title));

function vHoy() {
  const d = today(); const items = [];
  for (const t of S.tasks) { if (occurs(t, d)) items.push({ t, d, late: false }); else if ((t.repeat || 'none') === 'none' && t.date < d && !stOf(t, t.date)) items.push({ t, d: t.date, late: true }); }
  items.sort(sortT);
  const F = { pend: x => stOf(x.t, x.d) !== 'ok', mias: x => x.t.who === S.me, todas: () => true, hechas: x => stOf(x.t, x.d) === 'ok' };
  const N = { pend: 'Pendientes', mias: 'Mis tareas', todas: 'Todas', hechas: 'Hechas' };
  const shown = items.filter(F[S.filter] || F.pend);
  const rev = items.filter(x => stOf(x.t, x.d) === 'rev').length;
  let body;
  if (!S.tasks.length) body = `<div class="empty"><h3>Aún no hay tareas</h3><p>Toca una idea para crearla en segundos, o arma la tuya con el botón Tarea.</p><div class="chips">${SUG.slice(0, 6).map((s, i) => `<button class="chip" data-act="sug" data-i="${i}">+ ${esc(s.t)}</button>`).join('')}</div></div>`;
  else if (!shown.length) body = `<div class="empty"><h3>${S.filter === 'pend' ? '¡Todo listo por hoy!' : S.filter === 'hechas' ? 'Todavía nada hecho hoy' : 'Nada por aquí'}</h3><p>${S.filter === 'pend' ? 'No quedan tareas pendientes para hoy.' : S.filter === 'mias' ? 'No tienes tareas para hoy.' : 'Marca una tarea con el círculo cuando la termines.'}</p></div>`;
  else body = `<div class="list">${shown.map(card).join('')}</div>`;
  return `${avisosBanner()}${equidad()}${rev && isAdult(S.me) ? `<div class="banner w"><b>${rev === 1 ? 'Hay 1 tarea' : 'Hay ' + rev + ' tareas'} esperando tu aprobación</b></div>` : ''}
 <div class="tabs" role="tablist">${Object.keys(N).map(k => `<button role="tab" aria-selected="${S.filter === k}" class="${S.filter === k ? 'on' : ''}" data-act="filter" data-v="${k}">${N[k]} (${items.filter(F[k]).length})</button>`).join('')}</div>${body}`;
}

function vSemana() {
  const sel = parse(S.day); const mon = monday(sel); const days = [...Array(7)].map((_, i) => addDays(mon, i)); const t0 = today(); const sun = days[6];
  const lbl = mon.getMonth() === sun.getMonth() ? `${mon.getDate()} al ${sun.getDate()} de ${MESES[sun.getMonth()]}` : `${mon.getDate()} ${MESES[mon.getMonth()].slice(0, 3)} al ${sun.getDate()} ${MESES[sun.getMonth()].slice(0, 3)}`;
  const items = S.tasks.filter(t => occurs(t, S.day)).map(t => ({ t, d: S.day, late: false })).sort(sortT);
  const nom = DIASL[sel.getDay()];
  return `<div class="sec"><h2>Semana del ${lbl}</h2><button class="ib" data-act="wk" data-v="-7" aria-label="Semana anterior">‹</button><button class="ib" data-act="wk" data-v="7" aria-label="Semana siguiente">›</button></div>
 <div class="strip">${days.map(x => {
    const k = ymd(x); const who = [...new Set(S.tasks.filter(t => occurs(t, k)).map(t => t.who))].slice(0, 4);
    return `<button class="${k === S.day ? 'on' : ''} ${k === t0 ? 'td' : ''}" data-act="day" data-v="${k}" aria-label="${DIASL[x.getDay()]} ${x.getDate()}"><small>${DIAS[x.getDay()]}</small><b>${x.getDate()}</b><span class="dots">${who.map(w => `<i style="--c:${col(mem(w))}"></i>`).join('')}</span></button>`;
  }).join('')}</div>
 <div class="sec" style="padding-top:12px"><h2 style="font-size:17px">${S.day === t0 ? 'Hoy' : nom[0].toUpperCase() + nom.slice(1) + ' ' + sel.getDate()}</h2>${S.day !== t0 ? '<button class="btn ghost sm" data-act="day" data-v="' + t0 + '">Ir a hoy</button>' : ''}</div>
 ${items.length ? `<div class="list">${items.map(card).join('')}</div>` : `<div class="empty"><h3>Día libre</h3><p>No hay nada programado. Cada integrante aparece con su color en los puntitos de arriba.</p><button class="btn" data-act="new">Programar algo</button></div>`}`;
}

function vFamilia() {
  const st = weekStats(); const ms = [...S.members].sort((a, b) => st[b.id].pts - st[a.id].pts); const star = ms[0] && st[ms[0].id].pts > 0 ? ms[0] : null;
  const url = location.href.split('#')[0];
  const msg = `Únete a nuestro hogar en la app Hogar en equipo: ${url}\nCódigo: ${S.home.code}`;
  return `<div class="sec"><h2>Familia</h2><button class="btn sm" data-act="addm">+ Integrante</button></div>
 <section class="card"><h3>Invita a tu familia</h3><p class="sub">Cada uno abre el link en su celular, toca «Tengo un código» y escribe:</p><div class="code">${esc(S.home.code)}</div>
 <div class="row" style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn wa sm" href="https://wa.me/?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener">Enviar por WhatsApp</a><button class="btn ghost sm" data-act="copiar">Copiar invitación</button></div></section>
 ${star ? `<section class="card" style="display:flex;align-items:center;gap:14px;background:var(--soft);border-color:transparent">${av(star, 56)}<div><h3>${esc(star.name)} va a la cabeza</h3><p class="sub">${st[star.id].pts} ${st[star.id].pts === 1 ? 'punto' : 'puntos'} esta semana. Los puntos suben según el esfuerzo de cada tarea hecha.</p></div></section>` : ''}
 <section class="card">${ms.map(m => `<button class="mrow" data-act="editm" data-id="${esc(m.id)}">${av(m, 46)}<span class="n"><b>${esc(m.name)}</b><span class="badge ${m.role === 'nino' ? 'k' : ''}">${m.role === 'nino' ? SHIELD : ''}${esc(ROLES[m.role] || 'Integrante')}</span><span>${st[m.id].ok} de ${st[m.id].n} tareas esta semana${m.id === S.me ? ' · tú' : m.uid ? ' · tiene la app' : ' · sin celular'}</span></span><span class="pts">${st[m.id].pts}<small> pts</small></span></button>`).join('')}</section>
 <p class="hint" style="padding:0 18px">Un integrante «sin celular» (por ejemplo, un niño pequeño) también puede tener tareas: sus avisos les llegan a los adultos.</p>`;
}

function vAjustes() {
  const me = mem(S.me); const dueno = S.home.owner === S.user.uid; const p = permiso();
  const est = p === 'granted' && ls.get('hogar.avisos') ? 'Activados en este celular' : p === 'denied' ? 'Bloqueados en el navegador' : p === 'no' ? (esIOS && !instalada() ? 'Instala la app primero' : 'No disponibles aquí') : 'Desactivados';
  return `<div class="sec"><h2>Ajustes</h2></div>
 <section class="card"><h3>Recordatorios</h3>
 <div class="set"><span>${BELL.replace('<svg', '<svg width="20" height="20" style="vertical-align:-4px;margin-right:6px"')}${est}</span>${p === 'granted' && ls.get('hogar.avisos') ? '' : '<button class="btn sm" data-act="avisos">Activar</button>'}</div>
 <div class="set"><span>Resumen cada mañana</span><select id="rs-h" aria-label="Hora del resumen diario"><option value="">No enviar</option>${[5, 6, 7, 8, 9].map(h => `<option value="${h}" ${S.home.resumen !== false && +S.home.resumenHora === h ? 'selected' : ''}>${h}:00 a. m.</option>`).join('')}</select></div>
 ${S.installEvt ? '<div class="set"><span>Tener la app en la pantalla de inicio</span><button class="btn sm" data-act="instalar">Instalar</button></div>' : ''}
 <p class="hint">Los avisos pueden llegar con unos minutos de diferencia.</p></section>
 <section class="card"><h3>Nombre del hogar</h3><form id="hn" style="display:flex;gap:8px;margin-top:10px"><input id="hn-i" maxlength="40" value="${esc(S.home.name)}" aria-label="Nombre del hogar"><button class="btn">Guardar</button></form></section>
 <section class="card"><h3>Este celular es de</h3><div style="display:flex;align-items:center;gap:12px;margin-top:10px">${av(me, 44)}<b style="flex:1;font-size:17px">${me ? esc(me.name) : 'Nadie elegido'}</b><button class="btn ghost sm" data-act="cambiar">Cambiar</button></div></section>
 <section class="card"><h3>Guía rápida</h3>
 <details><summary>¿Cómo creo una tarea?</summary><p>En Hoy o Semana toca el botón naranja «Tarea». Escribe qué hay que hacer o elige una idea, quién lo hace, el día, la hora y si se repite.</p></details>
 <details><summary>¿Cuándo llegan los avisos?</summary><p>Si la tarea tiene hora, llega un aviso al responsable según lo que elijas (a la hora, 15, 30 o 60 minutos antes). Además, cada mañana cada uno recibe el resumen de lo que le toca.</p></details>
 <details><summary>¿Cómo funciona la cuenta supervisada?</summary><p>Cuando un niño o niña marca su tarea, queda «Por aprobar» y les llega un aviso a los adultos. Un adulto toca «Aprobar» y recién ahí suma puntos.</p></details>
 <details><summary>¿Qué significa el reparto de la semana?</summary><p>La barra muestra qué porcentaje de las tareas tiene cada integrante. Si alguien carga con más de la mitad, la app te avisa.</p></details>
 <details><summary>Cambié de celular</summary><p>Abre la app en el nuevo celular, toca «Tengo un código», escribe el código del hogar y elige tu nombre.</p></details></section>
 <section class="card"><h3>Código del hogar</h3><p class="sub">Si el código llegó a alguien que no debía, cámbialo. Los que ya están unidos no se ven afectados.</p><div class="code">${esc(S.home.code)}</div><button class="btn ghost sm" data-act="nuevocod">Generar otro código</button></section>
 <section class="card"><h3>Salir</h3><p class="sub">${dueno ? 'Como creaste el hogar, también puedes borrarlo por completo para todos.' : 'Este celular dejará de ver las tareas del hogar.'}</p>
 <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><button class="btn ghost sm" data-act="salir">Salir del hogar</button>${dueno ? '<button class="btn ghost danger sm" data-act="borrar">Borrar hogar</button>' : ''}</div></section>`;
}

function guiaInstalar() {
  openSheet(`<div class="sh-h"><h2>Instalar en el celular</h2><button class="x" data-act="close" aria-label="Cerrar">×</button></div>
 <div class="steps"><div><b>1</b>${esIOS ? 'En Safari, toca Compartir (el cuadrado con flecha hacia arriba)' : 'En Chrome, toca el menú ⋮ de arriba a la derecha'}</div><div><b>2</b>${esIOS ? 'Elige «Agregar a inicio»' : 'Elige «Instalar app» o «Agregar a pantalla principal»'}</div><div><b>3</b>Abre la app desde el nuevo ícono y activa los avisos</div></div>
 <button class="btn" style="width:100%" data-act="close">Entendido</button>`);
}

/* ---------- hojas ---------- */
function openSheet(html, mount) { const s = $('#sheet'); s.innerHTML = `<div class="scrim" data-act="close"></div><div class="panel" role="dialog" aria-modal="true">${html}</div>`; s.hidden = false; mount && mount(s.querySelector('.panel')); }
function closeSheet() { const s = $('#sheet'); s.hidden = true; s.innerHTML = ''; }
const pick = (p, g) => p.querySelector(`.pills[data-group="${g}"] .pill.on`)?.dataset.v;

function taskSheet(t, pre) {
  const e = t ? { ...t } : { id: nuevoId(), title: pre?.t || '', cat: pre?.c || 'limpieza', who: S.me || (S.members[0]?.id || ''), date: S.tab === 'semana' ? S.day : today(), time: '', repeat: 'none', pts: 1, remind: '15', done: {} };
  const rem = e.remind == null ? '15' : String(e.remind);
  openSheet(`<form id="tf"><div class="sh-h"><h2>${t ? 'Editar tarea' : 'Nueva tarea'}</h2><button type="button" class="x" data-act="close" aria-label="Cerrar">×</button></div>
 <label class="lab" for="f-t">¿Qué hay que hacer?</label><input id="f-t" required maxlength="80" placeholder="Ej. Lavar los platos del almuerzo" value="${esc(e.title)}">
 ${t ? '' : `<div class="chips">${SUG.map((s, i) => `<button type="button" class="chip" data-sg="${i}">${esc(s.t)}</button>`).join('')}</div>`}
 <div class="lab">Categoría</div><div class="pills" data-group="cat">${Object.keys(CATS).map(k => `<button type="button" class="pill ${k === e.cat ? 'on' : ''}" data-v="${k}">${ico(k)}${CATS[k].n}</button>`).join('')}</div>
 <div class="lab">¿Quién lo hace?</div><div class="pills" data-group="who">${S.members.map(m => `<button type="button" class="pill who ${m.id === e.who ? 'on' : ''}" data-v="${esc(m.id)}">${av(m, 32)}${esc(m.name)}</button>`).join('')}</div>
 <div class="row2"><div><label class="lab" for="f-d">${e.repeat === 'none' ? 'Día' : 'Desde'}</label><input type="date" id="f-d" required value="${esc(e.date)}"></div><div><label class="lab" for="f-h">Hora</label><input type="time" id="f-h" value="${esc(e.time)}"></div></div>
 <div class="row2"><div><label class="lab" for="f-r">¿Se repite?</label><select id="f-r">${Object.entries(REP).map(([k, v]) => `<option value="${k}" ${k === e.repeat ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
 <div><label class="lab" for="f-a">Recordatorio</label><select id="f-a" ${e.time ? '' : 'disabled'}>${Object.entries(AVISO).map(([k, v]) => `<option value="${k}" ${k === rem ? 'selected' : ''}>${v}</option>`).join('')}</select></div></div>
 <p class="hint" id="f-ah">${e.time ? '' : 'Pon una hora para elegir cuándo avisar. Sin hora, la tarea sale en el resumen de la mañana.'}</p>
 <div class="lab">Esfuerzo (puntos)</div><div class="pills" data-group="pts">${[[1, 'Fácil'], [2, 'Normal'], [3, 'Pesada']].map(([p, n]) => `<button type="button" class="pill ${p === (+e.pts || 1) ? 'on' : ''}" data-v="${p}">${p} · ${n}</button>`).join('')}</div>
 <div class="sh-f">${t ? '<button type="button" class="btn ghost danger" id="f-x">Eliminar</button>' : ''}<button class="btn" type="submit">${t ? 'Guardar cambios' : 'Guardar tarea'}</button></div></form>`, p => {
    p.querySelectorAll('[data-sg]').forEach(b => b.onclick = () => { const s = SUG[+b.dataset.sg]; p.querySelector('#f-t').value = s.t; p.querySelectorAll('[data-group="cat"] .pill').forEach(x => x.classList.toggle('on', x.dataset.v === s.c)); });
    p.querySelector('#f-r').onchange = ev => { p.querySelector('label[for="f-d"]').textContent = ev.target.value === 'none' ? 'Día' : 'Desde'; };
    p.querySelector('#f-h').oninput = ev => { const has = !!ev.target.value; p.querySelector('#f-a').disabled = !has; p.querySelector('#f-ah').textContent = has ? '' : 'Pon una hora para elegir cuándo avisar. Sin hora, la tarea sale en el resumen de la mañana.'; };
    const x = p.querySelector('#f-x'); if (x) x.onclick = () => { if (x.dataset.sure) { safe(deleteDoc(ref('tasks', e.id))); closeSheet(); toast('Tarea eliminada'); } else { x.dataset.sure = 1; x.textContent = '¿Seguro? Toca otra vez'; } };
    if (!t) setTimeout(() => p.querySelector('#f-t').focus(), 60);
    p.querySelector('#tf').onsubmit = ev => {
      ev.preventDefault(); const title = p.querySelector('#f-t').value.trim(); if (!title) return;
      const who = pick(p, 'who'); if (!who) { toast('Elige quién lo hace'); return; }
      const time = p.querySelector('#f-h').value || '';
      const data = { title, cat: pick(p, 'cat') || 'otros', who, date: p.querySelector('#f-d').value || today(), time, repeat: p.querySelector('#f-r').value, pts: +(pick(p, 'pts') || 1), remind: time ? p.querySelector('#f-a').value : '', updated: Date.now() };
      if (t) { if (t.time !== time || t.date !== data.date || t.repeat !== data.repeat) data.avisos = {}; safe(updateDoc(ref('tasks', e.id), data)); }
      else safe(setDoc(ref('tasks', e.id), { ...data, done: {}, avisos: {}, created: Date.now(), by: S.me || '' }));
      closeSheet(); toast(t ? 'Cambios guardados' : 'Tarea creada para ' + (mem(who)?.name || ''));
    };
  });
}

function memberSheet(m) {
  const e = m ? { ...m } : { id: nuevoId(), name: '', role: 'adulto', color: S.members.length % COLORS.length };
  openSheet(`<form id="mf"><div class="sh-h"><h2>${m ? 'Editar integrante' : 'Nuevo integrante'}</h2><button type="button" class="x" data-act="close" aria-label="Cerrar">×</button></div>
 <label class="lab" for="m-n">Nombre o apodo</label><input id="m-n" required maxlength="24" placeholder="Ej. Papá, Sofía" value="${esc(e.name)}">
 <div class="lab">Rol</div><div class="pills" data-group="role">${Object.entries(ROLES).map(([k, v]) => `<button type="button" class="pill ${k === e.role ? 'on' : ''}" data-v="${k}">${k === 'nino' ? SHIELD : ''}${v}</button>`).join('')}</div>
 <p class="hint">Niño/a supervisado: sus tareas quedan «Por aprobar» hasta que un adulto las revise.</p>
 <div class="lab">Color</div><div class="pills" data-group="color">${COLORS.map((c, i) => `<button type="button" class="pill sw ${i === (+e.color || 0) ? 'on' : ''}" style="--c:${c}" data-v="${i}" aria-label="Color ${i + 1}"></button>`).join('')}</div>
 ${!m ? '<p class="hint">Si esta persona tiene celular, después mándale el código del hogar para que se una y elija su nombre.</p>' : ''}
 <div class="sh-f">${m && m.id !== S.me ? '<button type="button" class="btn ghost danger" id="m-x">Quitar</button>' : ''}<button class="btn" type="submit">Guardar</button></div></form>`, p => {
    const x = p.querySelector('#m-x');
    if (x) x.onclick = () => { if (x.dataset.sure) { safe(deleteDoc(ref('members', e.id))); closeSheet(); toast('Integrante quitado'); } else { x.dataset.sure = 1; x.textContent = '¿Seguro? Sus tareas quedan sin asignar'; } };
    p.querySelector('#mf').onsubmit = ev => {
      ev.preventDefault(); const name = p.querySelector('#m-n').value.trim(); if (!name) return;
      const data = { name, role: pick(p, 'role') || 'adulto', color: +(pick(p, 'color') || 0) };
      if (m) safe(updateDoc(ref('members', e.id), data)); else safe(setDoc(ref('members', e.id), data));
      closeSheet(); toast(m ? 'Guardado' : name + ' se unió al hogar');
    };
  });
}

function confirmSheet(titulo, texto, boton, accion) {
  openSheet(`<div class="sh-h"><h2>${titulo}</h2><button class="x" data-act="close" aria-label="Cerrar">×</button></div><p>${texto}</p>
 <div class="sh-f"><button class="btn ghost" data-act="close">Cancelar</button><button class="btn" style="background:var(--acc)" id="cf-ok">${boton}</button></div>`, p => { p.querySelector('#cf-ok').onclick = () => { closeSheet(); accion(); }; });
}

/* ---------- acciones ---------- */
async function toggle(id, d) {
  const t = S.tasks.find(x => x.id === id); if (!t) return;
  if (stOf(t, d)) { await safe(updateDoc(ref('tasks', id), { ['done.' + d]: deleteField() })); return; }
  const kid = mem(t.who)?.role === 'nino' && !isAdult(S.me);
  await safe(updateDoc(ref('tasks', id), { ['done.' + d]: { s: kid ? 'rev' : 'ok', by: S.me || '', at: Date.now() } }));
  toast(kid ? 'Enviada para aprobación de un adulto' : '¡Bien hecho! +' + (+t.pts || 1) + ' pts para ' + (mem(t.who)?.name || ''));
}
async function aprobar(id, d) {
  const t = S.tasks.find(x => x.id === id); if (!t || !t.done?.[d]) return;
  await safe(updateDoc(ref('tasks', id), { ['done.' + d + '.s']: 'ok', ['done.' + d + '.ok']: S.me || '' }));
  toast('Aprobada · +' + (+t.pts || 1) + ' pts para ' + (mem(t.who)?.name || ''));
}
async function salirHogar() {
  const uid = S.user.uid;
  try {
    for (const m of S.members) if (m.uid === uid) await updateDoc(ref('members', m.id), { uid: deleteField() });
    const ds = await getDocs(query(cref('devices'), where('uid', '==', uid)));
    for (const d of ds.docs) await deleteDoc(d.ref);
  } catch (e) { console.warn(e); }
  salirLocal('Saliste del hogar.');
}
async function borrarHogar() {
  try {
    for (const c of ['tasks', 'members', 'devices']) { const ds = await getDocs(cref(c)); for (const d of ds.docs) await deleteDoc(d.ref); }
    await deleteDoc(doc(db, 'codes', S.home.code)).catch(() => { });
    unsubs.forEach(f => f()); unsubs = [];
    await deleteDoc(doc(db, 'households', H()));
  } catch (e) { console.error(e); toast('No se pudo borrar todo. Intenta de nuevo.'); return; }
  salirLocal('Hogar borrado.');
}
async function nuevoCod() {
  try {
    const viejo = S.home.code; const c = await nuevoCodigo();
    await setDoc(doc(db, 'codes', c), { hid: H() });
    await updateDoc(doc(db, 'households', H()), { code: c });
    await deleteDoc(doc(db, 'codes', viejo)).catch(() => { });
    toast('Nuevo código: ' + c);
  } catch (e) { console.error(e); toast('No se pudo cambiar el código.'); }
}

document.addEventListener('click', async e => {
  const pl = e.target.closest('.pills[data-group] .pill');
  if (pl) pl.parentElement.querySelectorAll('.pill').forEach(x => x.classList.toggle('on', x === pl));
  const b = e.target.closest('[data-act]'); if (!b) return; const a = b.dataset.act, v = b.dataset.v;
  if (a === 'close') return closeSheet();
  if (a === 'entrar') { b.disabled = true; S.err = ''; try { await signInAnonymously(auth); } catch (x) { console.error(x); S.err = 'No se pudo entrar. Revisa tu internet o que el acceso anónimo esté activado en Firebase.'; render(); } return; }
  if (a === 'go') { S.err = ''; S.phase = v; return render(); }
  if (a === 'soy') { const m = mem(b.dataset.id); if (!m) return; const go = () => safe(serYo(m.id)); if (m.uid && m.uid !== S.user.uid) return confirmSheet('¿Eres ' + esc(m.name) + '?', 'Este perfil ya está en otro celular. Si cambiaste de celular, continúa: el anterior dejará de recibir sus avisos.', 'Sí, soy yo', go); return go(); }
  if (a === 'tab') { S.tab = v; render(); return scrollTo(0, 0); }
  if (a === 'filter') { S.filter = v; return render(); }
  if (a === 'day') { S.day = v; return render(); }
  if (a === 'wk') { S.day = ymd(addDays(parse(S.day), +v)); return render(); }
  if (a === 'new') return taskSheet();
  if (a === 'sug') return taskSheet(null, SUG[+b.dataset.i]);
  if (a === 'edit') { const t = S.tasks.find(x => x.id === b.dataset.id); if (t) taskSheet(t); return; }
  if (a === 'tog') return toggle(b.dataset.id, b.dataset.d);
  if (a === 'ok') return aprobar(b.dataset.id, b.dataset.d);
  if (a === 'addm') return memberSheet();
  if (a === 'editm') { const m = mem(b.dataset.id); if (m) memberSheet(m); return; }
  if (a === 'avisos') return activarAvisos();
  if (a === 'nobanner') { ls.set('hogar.noBanner', today()); return render(); }
  if (a === 'instalar') { if (S.installEvt) { S.installEvt.prompt(); S.installEvt = null; render(); } else guiaInstalar(); return; }
  if (a === 'copiar') { const msg = `Únete a nuestro hogar en la app Hogar en equipo: ${location.href.split('#')[0]}\nCódigo: ${S.home.code}`; try { await navigator.clipboard.writeText(msg); toast('Invitación copiada'); } catch (x) { toast('Código: ' + S.home.code); } return; }
  if (a === 'cambiar') { S.phase = 'pick'; return render(); }
  if (a === 'salir') return confirmSheet('¿Salir del hogar?', 'Este celular dejará de ver las tareas y de recibir avisos. Podrás volver con el código.', 'Salir', salirHogar);
  if (a === 'borrar') return confirmSheet('¿Borrar el hogar?', `Se eliminarán ${S.members.length} integrantes y ${S.tasks.length} tareas para toda la familia. No se puede deshacer.`, 'Sí, borrar todo', borrarHogar);
  if (a === 'nuevocod') return nuevoCod();
});
document.addEventListener('submit', async e => {
  e.preventDefault();
  const f = e.target; const btn = f.querySelector('button:not([type=button])');
  if (f.id === 'hn') { const n = $('#hn-i').value.trim(); if (n) { await safe(updateDoc(doc(db, 'households', H()), { name: n })); toast('Nombre guardado'); } return; }
  if (f.id === 'f-crear') {
    const h = $('#c-h').value.trim(), y = $('#c-y').value.trim(); if (!h || !y) return;
    btn.disabled = true; btn.textContent = 'Creando…';
    try { await crearHogar(h, y, pick(f, 'rol') || 'adulto'); } catch (x) { console.error(x); S.err = 'No se pudo crear el hogar. Revisa tu conexión.'; render(); }
    return;
  }
  if (f.id === 'f-unir') {
    const c = $('#j-c').value.trim().toUpperCase().replace(/[^A-Z0-9]/g, ''); if (c.length !== 6) { S.err = 'El código tiene 6 letras o números.'; return render(); }
    btn.disabled = true; btn.textContent = 'Buscando…';
    try { await unirme(c); } catch (x) { console.error(x); S.err = x.message === 'codigo' ? 'No encontramos ese código. Revísalo con quien te lo pasó.' : 'No se pudo unir. Revisa tu conexión.'; render(); }
    return;
  }
  if (f.id === 'f-nuevo') {
    const n = $('#n-n').value.trim(); if (!n) return; btn.disabled = true;
    const id = nuevoId(); const used = new Set(S.members.map(m => +m.color));
    const color = [...COLORS.keys()].find(i => !used.has(i)) ?? S.members.length % COLORS.length;
    for (const m of S.members) if (m.uid === S.user.uid) await safe(updateDoc(ref('members', m.id), { uid: deleteField() }));
    await safe(setDoc(ref('members', id), { name: n, role: pick(f, 'rol') || 'adulto', color, uid: S.user.uid }));
    return;
  }
});
document.addEventListener('change', e => {
  if (e.target.id === 'rs-h') { const v = e.target.value; safe(updateDoc(doc(db, 'households', H()), v ? { resumen: true, resumenHora: +v } : { resumen: false })); toast(v ? 'Resumen a las ' + v + ':00 a. m.' : 'Resumen desactivado'); }
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#sheet').hidden) closeSheet(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && S.phase === 'app') { if (S.day < today() && S.tab === 'hoy') S.day = today(); render(); } });

boot();
