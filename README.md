# AeroForge Pro

Design, customize, and inspect cars in a browser based 3D studio.

[Open the live studio](https://aeroforge-studio.vercel.app/) · [GitHub repository](https://github.com/vedavyas058/aeroforge-studio) · [Render service](https://aeroforge-studio.onrender.com/)

The public studio has no application username or password. The Vercel site serves the interface and routes API requests to the Render service.

## Screenshots

| Studio | McLaren 675LT customization |
| --- | --- |
| ![AeroForge Pro studio with the McLaren 675LT](web/screenshots/studio-mclaren-stock.jpg) | ![McLaren 675LT with bronze wheels and aero parts](web/screenshots/studio-mclaren-customized.jpg) |

| Full body paint | Engine bay and mobile layout |
| --- | --- |
| ![Full body red paint on the McLaren](web/screenshots/studio-mclaren-red.jpg) | ![Engine bay view](web/screenshots/studio-engine-bay.jpg) |

## Features

- Browse a catalog of 364 car models. Fourteen bundled models are served with the app; other supported models load on demand through the model proxy.
- Orbit, zoom, and inspect cars in the 3D viewer.
- Customize body paint, wheel designs, ride height, and exterior aero parts.
- Open the engine bay without losing the selected body paint.
- Use the local prompt designer without an API key. If cloud design is unavailable, the studio applies the supported local prompt interpretation.
- Use optional Cloud AI for broader prompt interpretation when an OpenAI key is configured on the backend.
- Open the responsive interface on desktop and mobile.
- Explore the Garage, aerodynamic tools, and track estimates.

## Technology

- Three.js and WebGL for the 3D viewer and custom material shaders
- JavaScript, CSS, and HTML for the studio interface
- Node.js 22 for the API and model proxy
- Vercel Hobby for static hosting and API routing
- Render Free for the Node service
- Hugging Face Objaverse for on-demand GLB model retrieval

The Render free instance can sleep when idle, so its first request after inactivity can take longer while it wakes. The client retries the status check, and the model loader races validated sources to reduce avoidable waits.

## Run locally

Install Node.js 22, then build the standalone studio bundle:

```sh
cd web/studio
npm ci
npm run build
```

The build writes `web/outputs/AeroForge-Pro.html` and its compressed archive. From the repository root, start the server with the generated build enabled:

```sh
# PowerShell
$env:RENDER = "true"
npm start
```

Open [http://localhost:8080](http://localhost:8080). The local designer works without credentials. Cloud AI is optional and can incur provider charges if you configure an API key.

## Deployment

The GitHub repository is connected to Vercel and Render. Vercel uses `web` as its project root, installs the pinned studio dependencies, rebuilds the standalone app from source, and runs `web/prepare.cjs`. Render runs the same build sequence in the free Node service described in `render.yaml`. Pushes to `main` deploy through the connected services.

Vercel uses `web` as its project root. `AEROFORGE_RENDER_URL` is optional and can override the default HTTPS Render service origin. Render uses `AEROFORGE_ORIGIN` to authorize requests forwarded from the Vercel site. Keep these values in hosting settings when changing domains.

Cloud AI is disabled unless `OPENAI_API_KEY` is set as a private Render environment variable. Never add provider keys, passwords, or other credentials to this repository. The local prompt designer remains available without a key.

## Tests and model assets

The unit checks cover prompt handling, performance calculations, and the airflow solver:

```sh
cd web/studio
npm test
```

The 364 model audit and browser smoke check are available as `npm run test:models` and `npm run test:visual`. They use the local car pack wrappers from the original source library; set `AEROFORGE_TEST_PACKS` to that `AeroForge-Models` folder before running them. The visual check also needs Chrome installed.

See [`web/studio/models.txt`](web/studio/models.txt), [`web/studio/attribution.md`](web/studio/attribution.md), and [`web/studio/notices.txt`](web/studio/notices.txt) for model and package attributions. Model terms vary; check the listed license before redistributing or reusing an individual asset.
