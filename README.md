# Reel Studio

[Español](#español) · [English](#english) · [Changelog](CHANGELOG.md) · [Release guide](RELEASING.md)

![Plan semanal con tres ideas de cocina y su estado de grabación · Weekly plan with three cooking ideas and their filming status](docs/screenshots/weekly-plan.png)

| Guion · Script prompt | Portada · Cover editor |
| :---: | :---: |
| [![De una idea a un prompt de guion · Turn a Reel idea into a script prompt](docs/screenshots/script-prompt.png)](docs/screenshots/script-prompt.png) | [![Vista previa de una portada con título y stickers · Cover preview with a title and stickers](docs/screenshots/cover-editor.png)](docs/screenshots/cover-editor.png) |

## Español

Investiga Reels, guarda tus ideas, planifica la semana y diseña portadas de 1080 × 1920. El estudio funciona en tu navegador con un servidor local. Puedes empezar sin cuenta ni claves de API.

### Instalar con Claude Code o Codex

Copia este mensaje en un agente que tenga acceso a la terminal de tu computadora.

> Instala y ejecuta este proyecto en mi computadora https://github.com/odaiclet/reel-studio. Lee el README, comprueba Git y Node.js, clona el repositorio si aún no lo tengo y usa la carpeta existente si ya está instalado. Ejecuta npm run check y luego npm start. Comprueba que la página abre y dime la dirección local. Conserva mis cambios y mi archivo .env. No pidas ni configures claves de API.

### Instalación manual

Instala [Git](https://git-scm.com/downloads) y [Node.js](https://nodejs.org/) con npm. Usa Node 24 o una versión compatible desde 22.13. Abre Terminal en macOS o Linux, o PowerShell en Windows.

```sh
git clone https://github.com/odaiclet/reel-studio.git
cd reel-studio
npm run check
npm start
```

Abre [http://127.0.0.1:4173](http://127.0.0.1:4173) y deja la terminal abierta. No hace falta ejecutar `npm install`. Si aparece un aviso de que falta `.env`, puedes ignorarlo. Elige **Español** en el menú superior. Para cerrar el servidor, pulsa **Ctrl+C**. Para volver, abre la carpeta del proyecto en la terminal y ejecuta `npm start`.

### Tu primera semana

1. En **Explorar → Perfil del estudio**, escribe tu nombre, nicho y tono. El nombre aparece en la cabecera y los tres campos se incluyen en los prompts que copies o exportes.
2. Busca temas en Instagram o Google. Guarda enlaces de Reels, tus observaciones y tu propio enfoque. Si introduces vistas, comentarios y me gusta, el estudio calcula las interacciones por vista.
3. En **Plan semanal**, crea un borrador. El estudio prioriza los Reels que mejor encajan en cada categoría y completa los espacios libres con ideas de ejemplo. Ajusta una idea, elige el idioma del guion, copia el prompt en tu IA y exporta el plan en Markdown.
4. En **Portadas**, configura tu marca y logo, sube una foto, mueve los títulos y stickers y descarga el PNG. Puedes importar una foto editada sin usar una API.

### Actualizar sin perder tu trabajo

Consulta los [cambios](CHANGELOG.md). Exporta tus planes y descarga las portadas y fotos importantes. Detén el servidor con **Ctrl+C** y ejecuta en la misma carpeta lo siguiente.

```sh
git status --short
git pull --ff-only
npm run check
npm start
```

Si el primer comando muestra cambios, guárdalos en una rama o haz una copia antes de continuar. Si algún comando falla, detente y revisa el mensaje. No fuerces la actualización. Recarga la página en el mismo perfil del navegador y con la misma dirección y puerto. Los datos se guardan en el navegador de esa dirección. Borrarlos elimina los borradores. Las exportaciones son copias de consulta y no restauran todo el estudio.

### Opcional y privado

Copia `.env.example` a `.env` solo si aún no existe. Edita el archivo local y reinicia el servidor. Nunca compartas las claves en un chat ni las subas a GitHub.

- **Meta** usa `META_IG_USER_ID` y `META_ACCESS_TOKEN` de tu cuenta profesional con los permisos de [Meta](https://developers.facebook.com/docs/graph-api/reference/shadow-ig-user/). Las consultas de creadores y hashtags dependen de tu acceso.
- **Edición de fotos** usa `OPENAI_API_KEY`. Al generar una edición, se envían la foto y las instrucciones a [OpenAI](https://developers.openai.com/api/reference/resources/images/methods/edit). Puede tener coste. Ajusta `OPENAI_IMAGE_MODEL` según tu acceso.
- Si el puerto está ocupado, cierra la otra instancia o añade `PORT=4174` a `.env`. Abre la dirección que indica la terminal. El nuevo puerto tendrá su propio espacio de datos.

## English

Research Reels, save ideas, plan a week, and design 1080 × 1920 covers. The app runs in your browser using a local server. No account or API key is needed to get started.

### Install with Claude Code or Codex

Paste this into an agent with terminal access on your computer.

> Install and run this on my computer https://github.com/odaiclet/reel-studio. Read the README, check Git and Node.js, clone the repo if needed, and reuse my existing folder if already installed. Run npm run check and then npm start. Verify the page opens and give me the local URL. Preserve local changes and my .env file. Skip all optional API keys.

### Manual installation

Install [Git](https://git-scm.com/downloads) and [Node.js](https://nodejs.org/) with npm. Use Node 24 or a compatible version from 22.13 onward. Open Terminal on macOS or Linux, or PowerShell on Windows.

```sh
git clone https://github.com/odaiclet/reel-studio.git
cd reel-studio
npm run check
npm start
```

Open [http://127.0.0.1:4173](http://127.0.0.1:4173) and keep the terminal open. There is no dependency installation step. A missing `.env` notice is harmless. Switch languages in the header. Stop with **Ctrl+C**. Next time, open a terminal in the project folder and run `npm start`.

### Your first week

1. In **Discover → Studio profile**, enter your name, niche, and writing voice. Your name appears in the header. All three fields are included in copied and exported prompts.
2. Search Instagram or Google. Save Reel links, record your observations, and add your own angle. Enter views, likes, and comments to calculate interactions per view.
3. In **Weekly plan**, build a draft. Each slot favors matching saved Reels with an original angle, ranked by fit and then interactions per view. Starter ideas fill gaps. Refine an idea, choose the spoken language, copy the script prompt into your AI, and export your plan as Markdown.
4. In **Thumbnails**, set your brand name and logo, upload a background, drag titles and stickers, preview the profile crop, and download a PNG. You can also import a photo edited elsewhere without an API.

### Updating safely

Read the [changelog](CHANGELOG.md). Export your plans and download important covers and photos. Stop the server with **Ctrl+C** and run these commands in the same project folder.

```sh
git status --short
git pull --ff-only
npm run check
npm start
```

If the first command shows edits, save them on a branch or back them up before continuing. Stop if any command fails. Avoid forcing an update. Reload using the same browser profile, address, and port. Your browser stores the workspace for that address. Clearing site data removes drafts. Exports are reference copies and cannot restore the entire workspace.

### Optional integrations and privacy

Copy `.env.example` to `.env` only if it does not exist. Edit it locally and restart. Never paste secrets into chats or commit them to GitHub.

- **Meta** uses `META_IG_USER_ID` and `META_ACCESS_TOKEN` for your professional account with the required [Meta permissions](https://developers.facebook.com/docs/graph-api/reference/shadow-ig-user/). Creator and hashtag results depend on your access.
- **Photo editor** uses `OPENAI_API_KEY`. Generating an edit sends the selected photo and instructions to [OpenAI](https://developers.openai.com/api/reference/resources/images/methods/edit) and may incur charges. Set `OPENAI_IMAGE_MODEL` to a model available to your account.
- If the port is busy, stop the other instance or add `PORT=4174` to `.env`. Open the URL printed in the terminal. A different port has separate browser storage.

## Estructura del proyecto · Project structure

| Carpeta · Folder | Español | English |
| --- | --- | --- |
| [client](client/) | Entrada de la app, navegación y estilos globales | App entry point, navigation and global styles |
| [discovery](client/discovery/) | Búsqueda y seguimiento de creadores | Search and creator watchlist |
| [library](client/library/) | Reels guardados y métricas | Saved Reels and metrics |
| [planner](client/planner/) | Plan semanal, prompts y exportación | Weekly plans, prompts and export |
| [thumbnails](client/thumbnails/) | Portadas, capas y almacenamiento | Cover design, layers and storage |
| [photo-editor](client/photo-editor/) | Edición de fotos | Photo editing |
| [shared](client/shared/) | Traducciones y componentes comunes | Translations and shared UI |
| [server](server/) | Servidor local e integraciones con Meta y OpenAI | Local server and Meta and OpenAI integrations |
| [test](test/) | Pruebas con `npm run check` | Checks run by `npm run check` |

---

Created by [Odaiclet](https://www.instagram.com/odaiclet/) · [Caveat license](client/fonts/caveat-OFL.txt) · [DynaPuff license](client/fonts/dynapuff-OFL.txt)
