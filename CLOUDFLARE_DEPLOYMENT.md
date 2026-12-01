# Despliegue Independiente en Cloudflare Pages — Alma y Lente Studio Pro

Esta guía documenta la arquitectura de IA en servidor, las variables de entorno necesarias y los límites de los servicios gratuitos para publicar **Alma y Lente Studio Pro** en **Cloudflare Pages** con **Cloudflare Pages Functions**, manteniendo la aplicación 100 % gratuita, sin suscripciones, sin créditos y sin marcas de agua.

---

## 1. Arquitectura de Servidor Segura

Todas las llamadas a Gemini se ejecutan únicamente en el servidor mediante **Cloudflare Pages Functions** (`/functions/api/gemini/*`), usando el SDK oficial `@google/genai` con `compatibility_flags = ["nodejs_compat"]` en `wrangler.toml`:

| Endpoint | Método | Función |
| :--- | :--- | :--- |
| `/api/gemini/health` | `GET` | Verifica si `GEMINI_API_KEY` está configurada en el servidor (sin exponerla). |
| `/api/gemini/photo-enhance` | `POST` | **Mejora automática de fotografías**: analiza exposición, contraste, balance de blancos y nitidez para devolver parámetros calibrados de `PhotoAdjustments`. |
| `/api/gemini/photo-analyze` | `POST` | **Análisis de imagen**: evalúa escena, iluminación, balance de color, composición, puntuación de exposición/nitidez y recomendaciones accionables. |
| `/api/gemini/photo-retouch` | `POST` | **Retoque inteligente**: detecta rostro/piel de forma real y calibra suavizado, brillo facial, separación de frecuencias, ojos/dientes y reducción de ruido sin perder textura natural. |
| `/api/gemini/translate` | `POST` | Traducción real de subtítulos en `VideoStudio` (`es`, `en`, `fr`, `pt`). |

### Seguridad verificada
- **Cero claves en el navegador**: nunca se usan variables `VITE_*` para secretos ni formularios para que el usuario ingrese API keys.
- **Service Worker (PWA)**: `vite.config.ts` excluye `/api/*` (`navigateFallbackDenylist: [/^\/api\//]` y estrategia `NetworkOnly`) para que el caché offline nunca intercepte las funciones de Cloudflare.
- **Sin simulaciones**: si `GEMINI_API_KEY` no está configurada o falla la cuota de Gemini, el servidor devuelve HTTP `503` / `429` / `502` real y la interfaz informa claramente sin inventar resultados falsos. Todas las herramientas manuales (Revelado, Frecuencias, Pinceles, Video 360p–8K 8D, Canon EOS R, Dibujo y Collages) siguen operando localmente al 100 %.

---

## 2. Variables de Entorno Necesarias

Configúralas en **Cloudflare Dashboard → Workers & Pages → tu proyecto → Settings → Environment variables** (tanto para **Production** como para **Preview**):

| Variable | Tipo recomendado | Obligatoria | Descripción |
| :--- | :--- | :--- | :--- |
| `GEMINI_API_KEY` | **Encrypt (Secret)** | Sí (para funciones IA) | Clave de Google AI Studio usada únicamente por las funciones del servidor (`context.env.GEMINI_API_KEY`). |
| `GEMINI_MODEL` | Plaintext | No | Modelo gratuito por defecto: `gemini-4-hydrogen` (también admite `gemini-3.1-flash-lite`). |

### Desarrollo local con Cloudflare (`wrangler`)
Crea un archivo `.dev.vars` en la raíz del proyecto (**no lo subas a Git**):
```ini
GEMINI_API_KEY=tu_clave_de_google_ai_studio
GEMINI_MODEL=gemini-4-hydrogen
```
Ejecuta:
```bash
npm run build
npx wrangler pages dev dist
```

---

## 3. Configuración de Build en Cloudflare Pages

- **Framework preset**: `Vite` (o `None`)
- **Build command**: `npm run build`
- **Build output directory**: `dist`
- **Root directory**: `/`
- **Functions directory**: `functions/` (detectada automáticamente por Cloudflare Pages)
- **Node.js compatibility**: declarada en `wrangler.toml` (`compatibility_flags = ["nodejs_compat"]`). Si configuras desde el panel web sin `wrangler.toml`, activa el flag `nodejs_compat` en *Settings → Functions → Compatibility flags*.

---

## 4. Límites de los Servicios Gratuitos

### Cloudflare Pages (Plan Free)
- **Peticiones a archivos estáticos / PWA**: **ilimitadas**.
- **Invocaciones a Pages Functions (`/api/gemini/*`)**: hasta **100,000 peticiones/día** compartidas en la cuenta.
- **Tiempo de CPU por invocación**: **10 ms** (la espera de respuesta de red hacia Gemini **no** consume estos 10 ms; además el cliente comprime las fotos a máx. 1024 px JPEG antes de enviarlas para mantener la latencia y la memoria bajas).
- **Compilaciones**: hasta **500 builds/mes**.
- **Tamaño máximo de archivo estático**: **25 MB** por archivo.

### Gemini API (Nivel Gratuito de Google AI Studio)
- El modelo **`gemini-4-hydrogen`** funciona en el **nivel gratuito** de Google AI Studio (análisis multimodal imagen + texto con salida JSON estructurada, sin tarjeta de crédito ni suscripción).
- Sujeto a los límites vigentes de **RPM** (peticiones por minuto), **TPM** (tokens por minuto) y **RPD** (peticiones por día) que Google AI Studio asigne a tu proyecto gratuito. Si se alcanza el límite temporal (`429 RESOURCE_EXHAUSTED`), la app muestra el aviso correspondiente y conserva todo el trabajo local intacto.
- Nota: los modelos de generación o edición directa de imagen píxel a píxel (`gemini-3.1-flash-lite-image`, `gemini-nano-banana-2.1`) requieren clave con facturación activa en Google Cloud. Por ello esta arquitectura gratuita utiliza visión multimodal JSON (`gemini-4-hydrogen`) combinada con el motor de renderizado Canvas no destructivo propio de **Alma y Lente Studio Pro**, garantizando exportación gratuita y sin marcas de agua.
