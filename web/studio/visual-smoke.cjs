const { chromium } = require("playwright-core");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const outputDir = path.resolve("../outputs");
const htmlPath = path.join(outputDir, "AeroForge-Pro.html");
const previewPath = path.join(outputDir, "visual-smoke.tmp.html");
const screenshotDir = path.resolve("../screenshots");
const packs = process.env.AEROFORGE_TEST_PACKS;
const errors = [];
const server = http.createServer((req, res) => {
  const prefix = "/AeroForge-Models/";
  const file = (req.url || "").startsWith(prefix)
    ? (req.url || "").slice(prefix.length, -3)
    : "";
  if (packs && req.url?.startsWith(prefix) && req.url.endsWith(".js") &&
      /^[A-Za-z0-9_-]{24,40}$/.test(file)) {
    const model = path.join(packs, file + ".js");
    if (fs.existsSync(model)) return fs.createReadStream(model).pipe(res);
  }
  res.writeHead(404).end();
});

(async () => {
  fs.mkdirSync(screenshotDir, { recursive: true });
  const html = fs.readFileSync(htmlPath, "utf8");
  let browser;
  try {
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    fs.writeFileSync(
      previewPath,
      '<base href="http://127.0.0.1:' +
        server.address().port +
        '/">' +
        html,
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

    await page.locator('[data-act="showroom"]').first().click();
    await page.fill("#q", "McLaren 675LT");
    const choice = page.locator('[data-act^="select:"]').filter({
      hasText: "McLaren 675LT",
    }).first();
    await choice.waitFor();
    await choice.click();
    await page.locator('[data-act="load"]:visible').click();
    await page.waitForSelector("#loading", { state: "hidden", timeout: 90000 });
    await page.waitForTimeout(900);
    const selected = await page.locator("#title").innerText();
    if (!selected.includes("675LT")) throw Error("675LT did not load: " + selected);
    await page.screenshot({
      path: path.join(screenshotDir, "studio-mclaren-stock.jpg"),
      quality: 90,
    });

    await page.locator('[data-act="wheel:2"]').click();
    for (const part of ["split", "wing", "diff", "skirt", "canards", "exhaust"])
      await page.locator('[data-act="toggle:' + part + '"]').click();
    await page.locator('[data-act="lighting"]').first().click();
    await page.locator('[data-act="angle:Side"]').click();
    await page.waitForTimeout(650);
    await page.screenshot({
      path: path.join(screenshotDir, "studio-mclaren-customized.jpg"),
      quality: 90,
    });

    const paint = page.locator("#pick");
    await paint.evaluate((input) => {
      input.value = "#ff2233";
      input.dispatchEvent(new Event("change", { bubbles: true }));
    });
    await page.waitForTimeout(450);
    await page.screenshot({
      path: path.join(screenshotDir, "studio-mclaren-red.jpg"),
      quality: 90,
    });
    const before = await page.evaluate(() =>
      JSON.parse(localStorage.getItem("af2.current") || "null")?.paint,
    );
    await page.locator('[data-act="engine"]').first().click();
    await page.waitForTimeout(1400);
    const after = await page.evaluate(() =>
      JSON.parse(localStorage.getItem("af2.current") || "null")?.paint,
    );
    if (before !== "#ff2233" || after !== before)
      throw Error("Engine bay changed the selected body paint.");
    await page.screenshot({
      path: path.join(screenshotDir, "studio-engine-bay.jpg"),
      quality: 90,
    });

    await page.locator('[data-act="ai"]').first().click();
    await page.locator("#prompt").waitFor();
    if (await page.getByText("Connect Cloud AI", { exact: false }).count())
      throw Error("Cloud AI controls are still visible in the creator.");
    await page.fill("#prompt", "How do rims fit on this car?");
    await page.locator('[data-act="generate"]').click();
    await page.waitForFunction(() =>
      document.querySelector(".aiReply")?.textContent.includes("measured radius"),
    );
    const [chooser] = await Promise.all([
      page.waitForEvent("filechooser"),
      page.locator('[data-act="refPart"]').click(),
    ]);
    const rimSvg =
      '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256"><rect width="256" height="256" fill="#f8f8f8"/><circle cx="128" cy="128" r="90" fill="#16171b"/><circle cx="128" cy="128" r="72" fill="none" stroke="#c99b50" stroke-width="8"/><g stroke="#e6b966" stroke-width="10">' +
      Array.from({ length: 10 }, (_, i) => `<path transform="rotate(${i * 36} 128 128)" d="M128 123V60"/>`).join("") +
      '</g><circle cx="128" cy="128" r="24" fill="#c99b50"/></svg>';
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
      name: "custom-alloy-rim.png",
      mimeType: "image/png",
      buffer: Buffer.from(rimPng, "base64"),
    });
    await page.waitForFunction(
      () => document.querySelector("#refChoice")?.value === "Wheels",
    );
    await page.locator('[data-act="generate"]').click();
    await page.waitForFunction(() => {
      const saved = JSON.parse(localStorage.getItem("af2.current") || "null");
      return saved?.rimImage?.startsWith("data:image/png;base64,");
    });
    await page.locator('[data-act="custom"]').click();
    await page.waitForSelector(".rimPhotoThumb", { timeout: 15000 });
    await page.screenshot({
      path: path.join(screenshotDir, "studio-local-rim-photo.jpg"),
      quality: 90,
    });

    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(350);
    await page.screenshot({
      path: path.join(screenshotDir, "studio-mobile.jpg"),
      quality: 88,
    });
    if (errors.length) throw Error(errors.join("\n"));
    console.log("PASS 675LT, side view, paint, engine bay, local photo rim, mobile viewport");
    console.log("Screenshots", screenshotDir);
  } finally {
    await browser?.close();
    await new Promise((resolve) => server.close(resolve));
    if (fs.existsSync(previewPath)) fs.unlinkSync(previewPath);
  }
})().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
