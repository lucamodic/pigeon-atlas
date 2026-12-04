# Pigeon Atlas

Archivo privado de avistamientos de palomas. Next.js App Router, React, TypeScript, Leaflet, OpenStreetMap, Supabase y PWA. No necesita una API key de Google Maps. El nombre y la estética de cuaderno de campo son decisiones de diseño, fáciles de cambiar.

## 1. Crear la base de datos

1. Creá un proyecto en [Supabase](https://supabase.com/dashboard).
2. En SQL Editor, creá una consulta y ejecutá **todo** `supabase/schema.sql` una vez. Es idempotente.
3. Copiá la URL del proyecto y la clave de servidor `service_role` (legacy) o `sb_secret_...` desde Settings → API Keys. No uses la clave anon/publishable. Nunca la pongas en el navegador ni en una variable `NEXT_PUBLIC_`.

La migración crea las tablas de avistamientos e intentos de login, un índice cronológico, RLS sin permisos para usuarios públicos, y una función de rate limiting persistente. No necesitás configurar Supabase Auth.

## 2. Local

Requiere Node 22+ y npm. Desde la carpeta del proyecto:

```bash
npm install
cp .env.example .env.local
```

En PowerShell reemplazá el segundo comando por `Copy-Item .env.example .env.local`.

Completá las cinco variables en `.env.local`:

| Variable | Valor |
|---|---|
| `APP_USERNAME` | Tu usuario privado |
| `APP_PASSWORD` | Contraseña larga, única |
| `SESSION_SECRET` | Secreto aleatorio de al menos 32 caracteres |
| `SUPABASE_URL` | URL del proyecto |
| `SUPABASE_SERVICE_ROLE_KEY` | Clave secreta de servidor |

Generá el secreto con:

```bash
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
npm run dev
```

Abrí http://localhost:3000. El GPS requiere un contexto seguro (localhost o HTTPS); acceder por IP local HTTP desde el teléfono puede no funcionar. Probá la PWA instalada con un deploy HTTPS o con `npm run build && npm start` en localhost. El service worker no se registra en desarrollo.

## 3. GitHub + Vercel

Creá un repositorio vacío y preferentemente privado en GitHub. Ejecutá en esta carpeta (no incluyas `.env.local`):

```bash
git init
git add .
git commit -m "Initial Pigeon Atlas"
git branch -M main
git remote add origin https://github.com/TU_USUARIO/TU_REPO.git
git push -u origin main
```

En Vercel: Add New → Project → importá el repo → preset Next.js → Node 22.x o posterior → agregá las cinco variables de entorno a Production (y Preview si querés usarlo allí) → Deploy. No necesitás GitHub Actions. Las actualizaciones del repo pueden desplegarse automáticamente. Usá una base distinta para previews si no querés que compartan los datos reales.

`npm install` genera `package-lock.json`; commitealo al repo para reproducibilidad. El ZIP no contiene dependencias instaladas ni lockfile porque el entorno de creación no pudo acceder al registry npm. Revisá el resultado de `npm run typecheck` y `npm run build` antes del deploy; también `npm audit` y actualizá parches compatibles.

## 4. Instalación PWA

- Android: menú de Chrome → Instalar aplicación / Agregar a pantalla principal, o botón Instalar app.
- iOS: Safari → Compartir → Agregar a inicio (abrir como app web si aparece).
- Desktop: Chrome/Edge → ícono de instalación o menú del navegador.

La imagen original que proporcionaste es parte del ícono (192, 512, maskable y Apple touch) y de la pantalla de login. El manifest usa display standalone y el service worker proporciona una pantalla de fallback sin conexión.

## Uso

- Ingresá una vez por navegador/perfil. En móvil, el navegador y una PWA instalada pueden usar almacenes de cookies diferentes; si pasa, ingresá una vez más dentro de la PWA.
- Al iniciar se abre el formulario y se solicita una ubicación GPS actual. También reaparece al volver después de un minuto fuera si no había formulario abierto.
- Elegí cantidad y nota opcional. Guardar requiere una ubicación reciente, conexión y confirmación del servidor. La app indica precisión en metros; si es baja, actualizá el GPS. La geolocalización del navegador puede no ser exacta y no es una prueba contra falsificación de coordenadas.
- Los puntos se agrupan al alejar el zoom; los grupos muestran registros y los pines individuales muestran cantidad de palomas.
- Filtrá por Hoy / 7 días, buscá por nota, fecha o coordenadas, editá cantidad o nota, o eliminá un registro. El menú permite exportar todo el historial en JSON.
- Si un guardado falla, el formulario conserva el intento en memoria con un UUID idempotente. Reintentá sin cerrarlo para evitar duplicados. El registro sólo se confirma cuando Supabase responde. No existe una cola offline persistente; el mapa y los guardados requieren internet. Si cerrás después de un error ambiguo, actualizá el historial antes de volver a registrar.

## Seguridad y privacidad

- Sesión HMAC en cookie HttpOnly, Secure en producción, SameSite=Strict, de 365 días. No se guarda la contraseña en localStorage. Cambiar usuario, contraseña o secreto invalida las sesiones anteriores. Cerrar sesión borra la cookie de ese dispositivo; no revoca una copia robada de la cookie. El navegador puede borrar cookies antes del plazo.
- Login limitado a 10 intentos por ventana de 15 minutos por IP reenviada por Vercel (en local se comparte una ventana). No se guardan IPs sin hash. Los endpoints de datos verifican la sesión y los de escritura comprueban el origen. La clave Supabase sólo se usa del lado del servidor. No hay separación por usuario: es un archivo de uso personal de una única cuenta.
- No se cachean respuestas privadas ni tiles en el service worker. Los registros viven en Supabase. Se solicitan los tiles visibles a OpenStreetMap; su servidor recibe datos normales de conexión y la zona del mapa consultada, no se le envían tus notas ni los registros como datos de aplicación.
- Atribución OpenStreetMap en el mapa. Para uso personal ligero se utiliza su servidor de tiles estándar sujeto a [su política](https://operations.osmfoundation.org/policies/tiles/). No es un servicio con SLA; para una app pública de tráfico alto, contratá un proveedor de mapas o alojá tiles propios. No se descargan tiles offline.

## Estructura

```text
app/                  Páginas, metadata PWA y rutas API
components/           Interfaz responsive, formulario y mapa
lib/                  Sesión, validación, cliente Supabase y tipos
public/               Íconos, service worker y fallback offline
supabase/schema.sql   Migración SQL
tests/                Pruebas de sesión y validación
```

```bash
npm test
npm run typecheck
npm run build
```

Los tests de Node no necesitan Supabase. Para comprobar el flujo real: ejecutar la migración, configurar entorno, iniciar sesión, permitir GPS, guardar un punto, recargar, editar y borrar, comprobar que una ventana sin sesión no pueda leer `/api/sightings`, y probar instalación en el teléfono. La instalación de dependencias y las pruebas de integración requieren internet y credenciales reales.
