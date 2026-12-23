# AeroForge Pro

[Open the studio on Vercel](https://aeroforge-studio.vercel.app) · [Open directly on Render](https://aeroforge-studio.onrender.com)

AeroForge Pro is a browser-based 3D car design studio. Start with an original silhouette, choose a car from the showroom or import your own model. Tune the build, inspect airflow and compare estimated track performance with the original setup.

Both links require the studio login. Use the same address each time to see your saved Garage builds.

ID : studio
password : DM TO MY MAIL : VEDAVYAS058@GMAIL.COM

 THIS IS ABOUT MY PRIVATE KEY IN OPENAI TO PROTECT


## Try a first build

1. Open **AI Creator → Create a car → Shape first** and enter “Design a silver 1970s coupe with a long hood, flared arches and a low roof.”
2. Switch **Project One** to **Full car**. Save it in **Garage** so you can return to the original design.
3. Choose **Tune current** and enter “Add a rear wing at 12 degrees and a front splitter.”
4. In **Aero Lab**, select **Pressure** and inspect **Wing airflow**. Keep the wind speed and yaw fixed when comparing designs.
5. Open **Tracks → Speed calculator** to compare acceleration and top speed. Run the same circuit with both builds to see how the changes affect estimated lap time.

## Features and main car components

| Area | What you can do |
| --- | --- |
| Showroom | Browse 364 included models. The studio embeds 14 cars and loads another 350 model packs on demand. |
| Body and finish | Adjust the roof, nose, canopy, fenders and tail. Change panel paint, stripes, wheels and ride height. |
| Engine bay | Open the hood and select labels on a teaching model. Explore engine swaps, displacement, turbochargers, intercoolers and exhaust upgrades. |
| Drivetrain and handling | Choose FWD, RWD or AWD. Adjust tire pressure, suspension stiffness, camber and traction control. |
| Aerodynamics | Fit a wing, splitter, side skirts or diffuser. View pressure colors and streamlines together, or inspect speed and vorticity in the 2D flow solver. |
| Track testing | Compare custom speed intervals, 0–60 mph, quarter-mile time and top speed. Follow a lap with multiple camera angles and export telemetry as CSV. |
| Garage | Import a GLB, check scale and orientation, then select a mesh to rename, move, rotate, resize, recolor or hide. Export a GLB, build JSON or printable build sheet. |

**Simulation limits.** The engine bay illustrates component locations. The 3D airflow paths and performance figures are estimates for comparing concepts. The separate 2D solver cannot validate a real vehicle’s aerodynamics.

## AI and imported models

**Local** handles supported prompts without an API key. **Cloud AI** interprets design briefs and reference photos when the server has an OpenAI key. **Cloud + web** adds online research. Cloud requests may incur charges.

For precise edits, use **Customize → Pick part**, name the selected mesh `rear vane`, and try “Paint rear vane blue.” Surfaces joined into one mesh move together. Separate them in Blender before importing if they need independent controls.

## Main software components

| Component | Responsibility |
| --- | --- |
| [Studio bundle](AeroForge-Pro.html.gz) | Contains the interface, 3D renderer, design tools and simulation code. |
| [Model library](AeroForge-Models/) and [online index](models-online.json) | Supply individual car assets and locate supported online copies. |
| [Node.js server](AeroForge-server.cjs) | Serves the compressed app, checks the studio password and handles cloud requests. |
| [Blender bridge](blender.cjs) and [conversion script](convert-model.py) | Convert trusted BLEND files to and from static GLB geometry on a local computer with Blender installed. |
| [Render Blueprint](render.yaml) and [Vercel routes](web/vercel.ts) | Define the backend service and forward studio requests to it. |

## Run locally

With Node.js 22 installed, run the following from the repository root.

```sh
npm start
```

Open [the local studio](http://127.0.0.1:8080/). Keep the compressed files intact. For BLEND conversion, install Blender locally and set `BLENDER_PATH` if automatic detection fails.

## Private deployment

The live app uses Render for the server and Vercel for routing. Keep credentials out of Git. The [example GitHub workflow](github-check.example.yml) is inactive.

## Render

Connect the private repository using [Render Blueprints](https://render.com/docs/blueprint-spec). Review the new web service and its free plan before creating it. The Blueprint defaults to manual deploys. Check the live service’s auto-deploy setting before pushing changes. Enter a unique **AEROFORGE_PASSWORD** and the private **OPENAI_API_KEY** in Render’s secret prompts. Never put keys in Git or a Vercel variable. The login is **studio**. The health path is **/healthz**. Confirm the Render URL asks for the password and loads the studio.

## Vercel

1. Import the same private repository on Vercel. Set the project root to **web** and use the Other framework preset. Keep the Node service on Render.
2. Set **AEROFORGE_RENDER_URL** in Vercel to the exact HTTPS root address of the Render service, ending in .onrender.com. Do not include credentials, a subpath or a query string. The [Vercel configuration](https://vercel.com/docs/project-configuration/vercel-ts) validates this value and builds [external rewrites](https://vercel.com/docs/rewrites) for the application and production API routes.
3. Once you know the production Vercel address, set **AEROFORGE_ORIGIN** on Render to its exact HTTPS origin without a trailing slash. Restart the service. The server uses this setting to validate browser POST requests forwarded by Vercel.
4. Open the Vercel address, sign in and test a car outside the embedded set. Check **AI Creator → Cloud AI** with a short edit. A live OpenAI request can incur charges. Verify the browser can reach **/api/status** while signed in. The ai field indicates whether a key is configured. The key itself stays on the server.

## What stays on the computer

The hosted studio accepts GLB. Run the Windows launcher with Blender installed to convert trusted BLEND files locally. The hosted service blocks the key-entry and Blender routes. Garage storage belongs to the browser and web address. Export modified GLBs before changing devices or moving between the local, Render and Vercel addresses.

Cloud modes send the brief, settings, relevant mesh labels, a reduced car preview and any reduced reference photo to OpenAI. Local design mode works without an API key. The studio applies supported edits to procedural geometry or the selected meshes. An imported single mesh needs separation in Blender to independently edit its components.


## Asset licenses

Keep the repository private. Review [model credits](models.txt), [attribution](attribution.md) and [third-party notices](notices.txt) before sharing artwork. Some models have noncommercial restrictions.
