# GymBro

App personal de calorías, macros, planes de comida y registro de gimnasio. Calcula tu gasto real con tu peso y lo que comés (estilo MacroFactor), arma planes de comida y rutinas de gym, y lee tu rutina desde Google Sheets.

```
gymbro/
├── frontend/        → la app (HTML, CSS y JS, sin build). Se publica en GitHub Pages.
│   ├── index.html      → toda la app
│   ├── js/config.js    → URL del backend (lo único que tenés que cambiar)
│   ├── manifest.webmanifest → nombre e ícono al agregarla a la pantalla de inicio
│   └── icons/          → el vikingo en todos los tamaños
├── backend/         → API en Node.js + Express + PostgreSQL. Se publica en Render.
│   ├── src/server.js   → rutas de la API
│   ├── src/db.js       → conexión y creación de tablas
│   ├── src/auth.js     → tokens de sesión (JWT)
│   ├── src/sheets.js   → lee planillas de Google Sheets compartidas con link
│   └── .env.example
└── .github/workflows/pages.yml → publica el frontend solo cada vez que subís cambios
```

La app guarda todo en el celular y funciona sin internet. Si creás una cuenta, además sube una copia al servidor: así la usás en el celu y en la compu, y no perdés nada si cambiás de teléfono. Cada día se guarda por separado y, si lo tocaste en dos dispositivos, gana la versión más nueva.

La carga con IA (foto del plato, foto de etiqueta y texto) está desactivada en esta versión: aparece en gris con una cadena, como "Próximamente".

## Cómo funciona el backend

| Método | Ruta | Qué hace |
|---|---|---|
| GET | `/health` | Responde `{ok:true}` para saber si el servidor está vivo |
| POST | `/api/auth/register` | Crea una cuenta (`email`, `password`) y devuelve un token |
| POST | `/api/auth/login` | Inicia sesión y devuelve un token |
| GET | `/api/me` | Devuelve el email del usuario logueado |
| GET | `/api/docs` | Devuelve todos los datos del usuario (perfil y días) |
| PUT | `/api/docs/:id` | Guarda un documento (`profile` o `d-AAAA-MM-DD`) |
| DELETE | `/api/docs/:id` | Borra un documento |
| GET | `/api/sheet/:id?gid=` | Lee una planilla de Google Sheets compartida como "Cualquier persona con el vínculo" |

Todas las rutas `/api/` salvo las de `auth` necesitan el header `Authorization: Bearer <token>`. Las contraseñas se guardan encriptadas con bcrypt. Las tablas (`gb_users` y `gb_docs`) se crean solas la primera vez que arranca el servidor; llevan el prefijo `gb_` para que puedas usar **la misma base de Neon que la app de gastos** sin mezclar nada.

---

## Paso 1 — Subir el código a GitHub

1. En github.com tocá **New repository**, ponele `gymbro`, dejalo **público** (GitHub Pages gratis lo necesita) y crealo **vacío** (sin README).
2. Subí el contenido de esta carpeta (incluida `.github`). Desde la terminal, dentro de la carpeta:
   ```bash
   git init
   git add .
   git commit -m "Primera versión"
   git branch -M main
   git remote add origin https://github.com/TU_USUARIO/gymbro.git
   git push -u origin main
   ```

## Paso 2 — Base de datos (Neon)

Podés reutilizar la base de la app de gastos: copiá el mismo **connection string** (`postgres://...`) que usaste ahí. Si preferís separarlas, creá otro proyecto en https://neon.tech y copiá su connection string.

## Paso 3 — Publicar el backend (Render, gratis)

**Forma rápida (con el blueprint `render.yaml`):** abrí https://render.com/deploy?repo=https://github.com/Pallas1997/gymbro, pegá el connection string de Neon en `DATABASE_URL` y tocá **Apply**. Render crea el servicio `gymbro-api`, inventa solo el `JWT_SECRET` y ya deja puesto `FRONTEND_ORIGIN`.

**Forma manual:**

1. En https://render.com tocá **New → Web Service** y elegí el repo `gymbro`.
2. Completá:
   - **Root Directory:** `backend`
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Instance Type:** Free
3. En **Environment Variables** agregá:
   - `DATABASE_URL` → el connection string de Neon
   - `JWT_SECRET` → una frase larga e inventada, **distinta** a la de gastos
   - `FRONTEND_ORIGIN` → `https://TU_USUARIO.github.io`
4. Creá el servicio. Vas a tener una URL tipo `https://gymbro-api-niuz.onrender.com`. Probala agregando `/health` al final: tiene que responder `{"ok":true}`.

> El plan gratis de Render "duerme" el servidor después de 15 minutos sin uso; la primera llamada tarda unos 50 segundos en despertarlo. La app no se traba: sigue funcionando con los datos del celular y sincroniza cuando el servidor responde.

## Paso 4 — Conectar el frontend y publicarlo (GitHub Pages)

1. En el repo abrí `frontend/js/config.js` y poné la URL de Render:
   ```js
   window.API_URL = 'https://gymbro-api-niuz.onrender.com';
   ```
2. En el repo andá a **Settings → Pages** y en **Source** elegí **GitHub Actions**.
3. Cada vez que subas cambios a `main`, el workflow publica la carpeta `frontend/`. La app queda en `https://TU_USUARIO.github.io/gymbro/`.

## Paso 5 — Instalarla en el celular

1. Abrí `https://TU_USUARIO.github.io/gymbro/` en **Safari** (iPhone) o **Chrome** (Android).
2. iPhone: **Compartir → Agregar a inicio**. Android: menú **⋮ → Agregar a la pantalla principal**.
3. Queda con el ícono del vikingo y se abre a pantalla completa, como una app.
4. En **Ajustes → Mi cuenta** creá tu cuenta para tener la copia en el servidor.

## Importar tu rutina de Google Sheets

1. En Google Sheets tocá **Compartir → Acceso general → Cualquier persona con el vínculo → Lector**.
2. Copiá el link y pegalo en **Gym → Rutinas → Importar** (tenés que haber iniciado sesión).
3. Si la planilla tiene varias pestañas, abrí la pestaña que querés antes de copiar el link: el link incluye `#gid=...` y se importa esa.

La app entiende planillas con bloques "DIA 1", "SESION 2", etc., y una fila de títulos con **Ejercicio** y **Reps** o **Series** (también lee Peso, Video/Referencia, Músculo/Grupo y Descanso). Acepta repeticiones como `4 x 10`, `3 vueltas x 40 seg`, o series y repeticiones en columnas separadas (`3` y `8-10`).

## Traer los datos de la versión de Claude

Si ya cargaste cosas en la versión que vive en Claude: ahí tocá **Ajustes → Copiar mis datos (JSON)**, y en GymBro pegalo en **Ajustes → Traer datos de otra copia → Importar datos**.

## Probarlo en tu computadora

```bash
cd backend
cp .env.example .env    # completá DATABASE_URL y JWT_SECRET
npm install
npm run dev             # API en http://localhost:3000
```

En otra terminal, serví el frontend (por ejemplo con la extensión Live Server de VS Code en el puerto 5500, o `npx serve frontend -l 5500`) y en `frontend/js/config.js` poné temporalmente `window.API_URL = 'http://localhost:3000';`.

## Fuentes de los datos

- Los alimentos marcados **ArgenFoods** vienen de la Tabla de composición de alimentos de la Universidad Nacional de Luján. El resto son valores aproximados.
- El gasto inicial usa la fórmula de Mifflin-St Jeor; después se ajusta con tus datos (promedio de calorías cargadas y cambio de la tendencia de peso, a 7.700 kcal por kilo). Los días con menos de 800 kcal cargadas no se cuentan porque probablemente quedaron incompletos.
- Las calorías de deportes son estimaciones por intensidad típica.

Es una app de uso personal y general: no reemplaza a un nutricionista ni a un profesor de educación física.
