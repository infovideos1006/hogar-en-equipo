# Hogar en equipo

App familiar para repartir las tareas de la casa. Cada integrante tiene su rol (adulto, adolescente o niño/a supervisado), recibe avisos en el celular y marca sus tareas al terminarlas.

- **App web instalable**: funciona en Android y iPhone con su propio ícono, sin Play Store.
- **Firebase (plan gratis Spark)**: guarda los datos y maneja el acceso. No pide tarjeta.
- **GitHub Pages**: aloja la app gratis.
- **GitHub Actions**: cada 10 minutos revisa las tareas y manda los recordatorios.

## Qué hace

- Crear el hogar y unirse con un código de 6 caracteres (no hace falta cuenta ni contraseña).
- Tareas con responsable, día, hora, repetición (una vez, diario, lunes a viernes, semanal) y esfuerzo (1 a 3 puntos).
- Recordatorio por tarea: a la hora exacta, o 15, 30 o 60 minutos antes.
- Resumen cada mañana con las tareas del día de cada uno (la hora se elige en Ajustes).
- Cuentas supervisadas: cuando un niño marca su tarea, queda «Por aprobar» y les llega un aviso a los adultos.
- Integrantes sin celular: sus avisos les llegan a los adultos.
- Reparto de la semana, puntos, calendario semanal e invitación por WhatsApp.

---

## Configuración (una sola vez)

### 1. Firebase

1. Entra a <https://console.firebase.google.com> y crea el proyecto (puedes desactivar Analytics).
2. **Compilación → Authentication → Comenzar → Método de acceso** → activa **Anónimo**.
3. **Compilación → Firestore Database → Crear base de datos** → `southamerica-east1` → modo de producción.
4. En Firestore, pestaña **Reglas**: borra lo que haya, pega todo el contenido del archivo [`firestore.rules`](firestore.rules) y toca **Publicar**.
5. ⚙️ **Configuración del proyecto → General → Tus apps → `</>` (Web)**: registra la app y copia los datos de `firebaseConfig` en [`firebase-config.js`](firebase-config.js).
6. ⚙️ **Configuración del proyecto → Cloud Messaging → Certificados web push → Generar par de claves**: copia la clave en `VAPID_KEY` dentro de `firebase-config.js`.

> Los datos de `firebase-config.js` son públicos. Ahí no va ninguna contraseña.

### 2. Publicar la app (GitHub Pages)

En el repositorio de GitHub: **Settings → Pages → Build and deployment → Source: Deploy from a branch → Branch: `main` / `(root)` → Save**.

En uno o dos minutos la app queda en `https://TU-USUARIO.github.io/hogar-en-equipo/`.

### 3. Clave para enviar los recordatorios (privada)

Esta clave **es secreta**: no la compartas con nadie ni la subas como archivo.

1. Firebase → ⚙️ **Configuración del proyecto → Cuentas de servicio → Generar nueva clave privada**. Se descarga un archivo `.json`.
2. Ábrelo con el Bloc de notas y copia **todo** su contenido.
3. GitHub → tu repositorio → **Settings → Secrets and variables → Actions → New repository secret**.
   - Name: `FIREBASE_SERVICE_ACCOUNT`
   - Secret: pega el contenido del `.json`
   - **Add secret**
4. Borra el archivo `.json` de tu computadora.

### 4. Activar los recordatorios

1. GitHub → pestaña **Actions**. Si aparece un botón para habilitar los workflows, tócalo.
2. Elige **Recordatorios → Run workflow** para probar. Si termina en verde ✅, ya está funcionando y se ejecutará solo cada 10 minutos.

> GitHub puede retrasar unos minutos las tareas programadas, por eso un aviso puede llegar algo tarde. El workflow **Mantener activo** hace un pequeño cambio cada semana, porque GitHub apaga las tareas programadas de un repositorio que pasa 60 días sin cambios.

---

## Instalar en cada celular

**Android (Chrome)**: abre el link → menú **⋮** → **Instalar app** (o «Agregar a pantalla principal»). Abre la app y toca **Activar avisos**.

**iPhone (Safari, iOS 16.4 o más nuevo)**: abre el link en **Safari** → **Compartir** → **Agregar a inicio**. Abre la app **desde el ícono** y toca **Activar avisos**. En iPhone los avisos solo funcionan si la app está agregada a la pantalla de inicio.

Luego:
- Quien crea el hogar comparte el código (pestaña **Familia → Enviar por WhatsApp**).
- Cada familiar toca **Tengo un código**, lo escribe y elige su nombre.

---

## Para desarrolladores

```
npm install
npm test                                   # pruebas de la lógica de recordatorios
FIREBASE_SERVICE_ACCOUNT="$(cat clave.json)" node scripts/recordatorios.mjs --prueba   # muestra qué enviaría, sin enviar
```

Datos en Firestore:

| Ruta | Contenido |
|---|---|
| `households/{hid}` | nombre, dueño, código, ajustes del resumen |
| `households/{hid}/members/{id}` | nombre, rol, color, `uid` del celular vinculado |
| `households/{hid}/tasks/{id}` | tarea, responsable, fecha, hora, repetición, puntos, `done` por fecha, `avisos` enviados |
| `households/{hid}/devices/{id}` | token de notificaciones de cada celular |
| `users/{uid}` | a qué hogar pertenece cada celular |
| `codes/{código}` | código de invitación → hogar |
