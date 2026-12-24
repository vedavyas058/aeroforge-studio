# AeroForge Pro

Design, customize, and inspect cars in a browser based 3D studio.

[Open the live studio](https://aeroforge-studio.vercel.app/) · [GitHub repository](https://github.com/vedavyas058/aeroforge-studio) · [Render service](https://aeroforge-studio.onrender.com/)

The public studio has no application username or password. The Vercel site serves the interface and routes API requests to the Render service.

## BMW M4 screenshots

These screenshots document the BMW M4 Competition in the 3D studio, from paint and wheel fitting through Aero Lab and the Forge Circuit track camera.

| 3D studio | Custom build |
| --- | --- |
| ![BMW M4 Competition in the 3D studio](web/screenshots/readme-bmw-studio.jpg) | ![Red BMW body with black trim, fitted bronze mesh wheels, and aero parts](web/screenshots/readme-bmw-custom-build.jpg) |

| Engine bay | Showroom |
| --- | --- |
| ![BMW M4 engine bay and component controls](web/screenshots/readme-bmw-engine-bay.jpg) | ![BMW M4 models in the 3D showroom](web/screenshots/readme-bmw-showroom.jpg) |

| Local AI Creator | Rim photo fitting |
| --- | --- |
| ![Local AI Creator answering a question about BMW wheel fit](web/screenshots/readme-bmw-local-assistant.jpg) | ![Uploaded rim design fitted to the BMW M4 wheels](web/screenshots/readme-bmw-photo-rim.jpg) |

| Aero Lab streamlines | Aero Lab pressure view |
| --- | --- |
| ![BMW M4 with 3D airflow streamlines](web/screenshots/readme-bmw-aero-streamlines.jpg) | ![BMW M4 aerodynamic pressure visualization](web/screenshots/readme-bmw-aero-pressure.jpg) |

| Track timing and telemetry | BMW on the 3D track |
| --- | --- |
| ![Forge Circuit timing, lap estimate, and speed graph](web/screenshots/readme-bmw-track-timing.jpg) | ![BMW M4 running in the 3D Forge Circuit camera](web/screenshots/readme-bmw-track-3d.jpg) |

| Garage build | Mobile studio |
| --- | --- |
| ![Saved BMW M4 track build in the Garage](web/screenshots/readme-bmw-garage.jpg) | ![Responsive BMW studio on a mobile viewport](web/screenshots/readme-bmw-mobile.jpg) |

## Features

- Browse a catalog of 364 car models. Fifteen bundled 3D models, including the Porsche 911 GT3 RS reveal finale, are served with the app; other supported models load on demand through the model proxy.
- Orbit, zoom, and inspect cars in the 3D viewer.
- Auto-play a cinematic 3D showroom reveal on page load, with a camera orbit, moving studio lights, customization feature cues, and a Porsche 911 GT3 RS finale. The reveal respects reduced-motion settings, can be skipped, and returns to the interactive studio when it ends.
- Change the BMW M4 body shell paint while preserving its glass, lights, grille, and dark trim.
- Customize wheel designs, ride height, and exterior aero parts. Wheel overlays are measured to the tire and stay centered at every viewing angle.
- Add a rim photo from the prompt corner. The browser analyzes it locally and fits the resulting wheel face to each wheel.
- Open the engine bay without losing the selected body paint.
- Use the local prompt designer for car edits and answers about the active setup. It works without an API key or cloud connection.
- Inspect the engine bay and use the Aero Lab's 3D streamlines and pressure views.
- Save builds to the Garage, compare estimates, and run the BMW on a 3D track with timing and telemetry.
- Browse the Showroom and Garage on desktop or mobile.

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

Open [http://localhost:8080](http://localhost:8080). The local designer and photo analysis work without credentials.

## Deployment

The GitHub repository is connected to Vercel and Render. Vercel uses `web` as its project root and `web/vercel.json` to install the pinned studio dependencies, rebuild the standalone app from source, and run `web/prepare.cjs`. Render runs the same build sequence in the free Node service described in `render.yaml`. Pushes to `main` deploy through the connected services.

Vercel proxies model and API requests to `https://aeroforge-studio.onrender.com`. Render uses `AEROFORGE_ORIGIN` to authorize requests forwarded from the Vercel site. Update the destinations in `web/vercel.json` if the Render service URL changes.

The AI Creator uses the local prompt designer and does not require a cloud AI connection. Never add provider keys, passwords, or other credentials to this repository.

## Tests and model assets

The unit checks cover prompt handling, performance calculations, and the airflow solver:

```sh
cd web/studio
npm test
```

The 364 model audit and browser smoke check are available as `npm run test:models` and `npm run test:visual`. They use the local car pack wrappers from the original source library; set `AEROFORGE_TEST_PACKS` to that `AeroForge-Models` folder before running them. The visual check also needs Chrome installed. Regenerate the BMW README gallery with `npm run readme:gallery` using the same model-pack environment variable.

See [`web/studio/models.txt`](web/studio/models.txt), [`web/studio/attribution.md`](web/studio/attribution.md), and [`web/studio/notices.txt`](web/studio/notices.txt) for model and package attributions. Model terms vary; check the listed license before redistributing or reusing an individual asset.
