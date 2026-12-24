const { chromium } = require("playwright-core");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const outputDir = path.resolve("../outputs");
const htmlPath = path.join(outputDir, "AeroForge-Pro.html");
const previewPath = path.join(outputDir, "readme-gallery.tmp.html");
const screenshotDir = path.resolve("../screenshots");
const packs = process.env.AEROFORGE_TEST_PACKS;
const errors = [];

const server = http.createServer((req, res) => {
  const prefix = "/AeroForge-Models/";
  const url = (req.url || "").split("?", 1)[0];
  const uid = url.startsWith(prefix) && url.endsWith(".js")
    ? url.slice(prefix.length, -3)
    : "";
  if (packs && /^[A-Za-z0-9_-]{24,40}$/.test(uid)) {
    const model = path.join(packs, uid + ".js");
    if (fs.existsSync(model)) {
      res.setHeader("Content-Type", "text/javascript; charset=utf-8");
      return fs.createReadStream(model).pipe(res);
    }
  }
  res.writeHead(404).end();
});

async function main() {
  if (!fs.existsSync(htmlPath)) throw Error("Build web/outputs/AeroForge-Pro.html first.");
  fs.mkdirSync(screenshotDir, { recursive: true });
  let browser;
  try {
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    fs.writeFileSync(
      previewPath,
      '<base href="http://127.0.0.1:' + server.address().port + '/">' +
        fs.readFileSync(htmlPath, "utf8"),
    );
    browser = await chromium.launch({
      channel: "chrome",
      headless: true,
      args: ["--enable-unsafe-swiftshader"],
    });
    const page = await browser.newPage({
      viewport: { width: 1600, height: 960 },
      deviceScaleFactor: 1,
    });
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(pathToFileURL(previewPath).href, { timeout: 80000 });
    await page.waitForSelector("#loading", { state: "hidden", timeout: 90000 });

    const shot = async (name, delay = 650) => {
      await page.waitForTimeout(delay);
      await page.screenshot({
        path: path.join(screenshotDir, name),
        quality: 89,
      });
    };
    const waitForCar = async (name) => {
      await page.waitForSelector("#loading", { state: "hidden", timeout: 90000 });
      await page.waitForFunction(
        (expected) => document.querySelector("#title")?.textContent.includes(expected),
        name,
        { timeout: 15000 },
      );
      await page.waitForTimeout(900);
    };

    await page.locator('[data-act="showroom"]').first().click();
    await page.fill("#q", "BMW M4 Competition");
    const choice = page.locator('[data-act^="select:"]').filter({
      hasText: "BMW M4 Competition",
    }).first();
    await choice.waitFor();
    await choice.click();
    await page.locator('[data-act="load"]:visible').click();
    await waitForCar("M4 Competition");
    await shot("readme-bmw-studio.jpg");

    await page.locator('[data-act="wheel:2"]').click();
    for (const part of ["split", "wing", "diff", "skirt", "canards", "exhaust"])
      await page.locator('[data-act="toggle:' + part + '"]').click();
    await page.locator('[data-act="lighting"]').first().click();
    await page.locator('[data-act="angle:Side"]').click();
    const paint = page.locator("#pick");
    await paint.evaluate((input) => {
      input.value = "#e52438";
      input.dispatchEvent(new Event("change", { bubbles: true }));
    });
    await page.waitForSelector("#loading", { state: "hidden", timeout: 15000 });
    await shot("readme-bmw-custom-build.jpg", 2500);

    await page.locator('[data-act="engine"]').first().click();
    await shot("readme-bmw-engine-bay.jpg", 1100);

    await page.locator('#nav [data-act="aero"]').click();
    await shot("readme-bmw-aero-streamlines.jpg", 850);
    await page.locator('[data-act="overlay:Pressure"]').click();
    await shot("readme-bmw-aero-pressure.jpg", 850);
    await page.locator('[data-act="studio"]').first().click();

    await page.locator('#nav [data-act="showroom"]').click();
    await page.fill("#q", "BMW M4");
    await page.waitForTimeout(250);
    await shot("readme-bmw-showroom.jpg");
    await page.locator('#modal [data-act="close"]').click();

    await page.locator('[data-act="ai"]').first().click();
    await page.fill("#prompt", "How do the wheels fit this BMW when I rotate it?");
    await page.locator('[data-act="generate"]').click();
    await page.waitForFunction(() =>
      document.querySelector(".aiReply")?.textContent.includes("measured radius"),
    );
    await shot("readme-bmw-local-assistant.jpg");

    const [chooser] = await Promise.all([
      page.waitForEvent("filechooser"),
      page.locator('[data-act="refPart"]').click(),
    ]);
    const rimSvg =
      '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256"><rect width="256" height="256" fill="#f8f8f8"/><circle cx="128" cy="128" r="94" fill="#17191d"/><circle cx="128" cy="128" r="80" fill="#27292d" stroke="#d9aa5b" stroke-width="7"/><g fill="#f0c56f" stroke="#ffe3aa" stroke-width="2">' +
      Array.from({ length: 10 }, (_, i) => `<path transform="rotate(${i * 36} 128 128)" d="M119 117 113 59 128 50 143 59 137 117Z"/>`).join("") +
      '</g><circle cx="128" cy="128" r="32" fill="#191b1e" stroke="#d9aa5b" stroke-width="7"/><circle cx="128" cy="128" r="11" fill="#f0c56f"/></svg>';
    const rimPng = await page.evaluate(async (svg) => {
      const image = new Image();
      image.src = "data:image/svg+xml;base64," + btoa(svg);
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 256;
      canvas.getContext("2d").drawImage(image, 0, 0);
      return canvas.toDataURL("image/png").split(",")[1];
    }, rimSvg);
    await chooser.setFiles({
      name: "bmw-custom-rim-reference.png",
      mimeType: "image/png",
      buffer: Buffer.from(rimPng, "base64"),
    });
    await page.waitForFunction(() => document.querySelector("#refChoice")?.value === "Wheels");
    await page.locator('[data-act="generate"]').click();
    await page.waitForFunction(() => {
      const saved = JSON.parse(localStorage.getItem("af2.current") || "null");
      return saved?.rimImage?.startsWith("data:image/png;base64,");
    });
    await page.locator('[data-act="custom"]').click();
    await page.locator(".rimPhotoThumb").waitFor({ timeout: 15000 });
    await shot("readme-bmw-photo-rim.jpg", 950);

    await page.locator('#nav [data-act="tracks"]').click();
    await page.locator('[data-act="raceCamera"]').waitFor();
    await shot("readme-bmw-track-timing.jpg", 700);
    await page.locator('[data-act="raceCamera"]').click();
    await page.locator("#raceCanvas").waitFor();
    await page.locator("#pace").selectOption({ label: "10×" });
    await page.locator('[data-act="run"]').click();
    await page.waitForTimeout(2500);
    await page.locator('[data-act="holdRace"]').click();
    await shot("readme-bmw-track-3d.jpg", 500);

    await page.locator('#modal [data-act="close"]').click();
    await page.locator('[data-act="save"]').first().click();
    await page.locator("#saveas").fill("BMW M4 · AeroForge Track Build");
    await page.locator('[data-act="commit"]').click();
    await page.locator('#nav [data-act="garage"]').click();
    await page.locator("#modal").waitFor({ state: "visible" });
    await shot("readme-bmw-garage.jpg");
    await page.locator('#modal [data-act="close"]').click();

    await page.locator('#nav [data-act="studio"]').click();
    await page.locator('[data-act="custom"]').first().click();
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(3000);
    await shot("readme-bmw-mobile.jpg", 500);

    if (errors.length) throw Error(errors.join("\n"));
    console.log("Captured BMW studio, custom build, engine, aero, showroom, local AI, rim photo, track map, 3D track, garage and mobile screenshots.");
    console.log("Screenshots:", screenshotDir);
  } finally {
    await browser?.close();
    await new Promise((resolve) => server.close(resolve));
    if (fs.existsSync(previewPath)) fs.unlinkSync(previewPath);
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
