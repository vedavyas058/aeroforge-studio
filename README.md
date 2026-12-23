# AeroForge Pro 6 · Private deployment

The prepared repository is **AeroForge-Deploy**. The compressed studio embeds 14 cars and loads 350 additional model packs. Render serves the studio and API behind a password. Vercel forwards the application routes to Render. The repository contains no live credentials. The website remains unpublished until you connect the providers.

## Before publishing

Keep this repository private and review **models.txt**, **attribution.md** and **notices.txt**. Individual assets have their own terms, including noncommercial restrictions. Confirm permission before distributing artwork. Review provider costs and bandwidth before starting. The application can run locally using **Start-AeroForge.cmd** from the adjacent outputs folder.

## GitHub

Create an empty private repository and push only the contents of **AeroForge-Deploy** with Git or GitHub Desktop. Put **render.yaml**, **package.json** and **AeroForge-server.cjs** at the repository root. Keep the gzip files intact. The GitHub workflow validates Node syntax and all compressed assets. It does not publish the app.

## Render

Connect the private repository using [Render Blueprints](https://render.com/docs/blueprint-spec). Review the new web service and its free plan before creating it. Automatic deploys are off. Enter a unique **AEROFORGE_PASSWORD** and the private **OPENAI_API_KEY** in Render’s secret prompts. Never put keys in Git or a Vercel variable. The login is **studio**. The health path is **/healthz**. Confirm the Render URL asks for the password and loads the studio.

## Vercel

1. Import the same private repository on Vercel. Set the project root to **web** and use the Other framework preset. Keep the Node service on Render.
2. Set **AEROFORGE_RENDER_URL** in Vercel to the exact HTTPS root address of the Render service, ending in .onrender.com. Do not include credentials, a subpath or a query string. The [Vercel configuration](https://vercel.com/docs/project-configuration/vercel-ts) validates this value and builds [external rewrites](https://vercel.com/docs/rewrites) for the application and production API routes.
3. Once you know the production Vercel address, set **AEROFORGE_ORIGIN** on Render to its exact HTTPS origin without a trailing slash. Restart the service. The server uses this setting to validate browser POST requests forwarded by Vercel.
4. Open the Vercel address, sign in and test a car outside the embedded set. Check **AI Creator → Cloud AI** with a short edit. A live OpenAI request can incur charges. Verify the browser can reach **/api/status** while signed in. It should show the cloud capability and no key value.

## What stays on the computer

The hosted studio accepts GLB. Run the Windows launcher with Blender installed to convert trusted BLEND files locally. The hosted service blocks the key-entry and Blender routes. Garage storage belongs to the browser and web address. Export modified GLBs before changing devices or moving between the local, Render and Vercel addresses.

Cloud modes send the brief, settings, relevant mesh labels, a reduced car preview and any reduced reference photo to OpenAI. Local design mode works without an API key. The studio applies supported edits to procedural geometry or the selected meshes. An imported single mesh needs separation in Blender to independently edit its components.
