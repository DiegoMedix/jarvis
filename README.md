# Jarvis personal

Asistente web en español con interfaz instalable, voz del navegador, historial y tareas locales. El endpoint de IA usa OpenAI Responses API y mantiene la clave en el servidor.

## Publicación en Vercel

1. Crea una cuenta o inicia sesión en Vercel.
2. Importa este proyecto desde un repositorio GitHub o despliega con Vercel CLI desde esta carpeta.
3. En Settings → Environment Variables, crea `OPENAI_API_KEY` con una clave de API de OpenAI y `OPENAI_MODEL` con `gpt-4.1-mini`.
4. Redeploya el proyecto después de añadir las variables.
5. Abre la URL HTTPS en Safari del iPhone → Compartir → Añadir a pantalla de inicio.

Las claves de API no se incluyen en el frontend ni deben guardarse en el repositorio.

## Desarrollo local

```sh
cp .env.example .env
# Añade tu clave a .env
npm install
npm run dev
```

La publicación aún necesita una cuenta de hosting y una clave API proporcionadas por el propietario.
