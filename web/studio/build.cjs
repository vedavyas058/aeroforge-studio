const fs = require("fs"),
  esbuild = require("esbuild"),
  lucide = require("lucide"),
  zlib = require("node:zlib"),
  read = (f) => fs.readFileSync(f, "utf8");
async function sourceModels() {
  const archive = require("node:path").resolve("../../AeroForge-Pro.html.gz");
  let gz;
  if (fs.existsSync(archive)) gz = fs.readFileSync(archive);
  else {
    const response = await fetch(
      "https://raw.githubusercontent.com/vedavyas058/aeroforge-studio/50c366412d2fa0c9a8dd2316cea753a0db44996d/AeroForge-Pro.html.gz",
    );
    if (!response.ok) throw Error("Base model archive: " + response.status);
    gz = Buffer.from(await response.arrayBuffer());
  }
  const digest = require("node:crypto")
    .createHash("sha256")
    .update(gz)
    .digest("hex");
  if (
    digest !== "c1b5186199887229442df0e9c0dd4fdfb1d007a868fd1e09aa6486d455767526"
  )
    throw Error("Unexpected base model archive");
  const raw = zlib.gunzipSync(gz),
    start = raw.indexOf("var TI={"),
    end = raw.indexOf("};function PH(w,A)", start);
  if (start < 0 || end < 0) throw Error("Base model table missing");
  const pack = {};
  let pos = start + "var TI={".length;
  while (pos < end) {
    const colon = raw.indexOf(':"', pos),
      key = raw.toString("ascii", pos, colon),
      stop = raw.indexOf('"', colon + 2);
    if (!/^[a-z0-9]+$/.test(key) || stop < 0 || stop > end)
      throw Error("Invalid base model table");
    pack[key] = raw.toString("ascii", colon + 2, stop);
    pos = stop + 2;
  }
  if (Object.keys(pack).length !== 15) throw Error("Incomplete base model table");
  return pack;
}
async function build() {
const pack = await sourceModels();
fs.writeFileSync("packed.json", JSON.stringify(pack));
if (fs.existsSync("thumbs.json.gz"))
  fs.writeFileSync("thumbs.json", zlib.gunzipSync(fs.readFileSync("thumbs.json.gz")));
const names =
  "PlusCircle Link ExternalLink Rotate3d ScanLine Globe Upload Layers Library Sun Moon CloudRain Sliders Camera Aperture Compass Dna Search RefreshCw Settings2 Scan Eye Radio FlaskConical Grid2X2 Palette ChevronsRight Waves AudioLines PlusSquare MousePointer2 Bot ScanEye Check Camera CarFront Car Cpu Wind Box Flag Warehouse Settings Save ArrowDownToLine MoveLeft ChevronLeft ChevronDown ChevronRight Image Undo2 Redo2 Minimize Maximize ArrowLeft Plus Zap Gauge Timer SlidersHorizontal Sparkles Pipette ArrowUpRight ChartNoAxesCombined Activity MoveUpRight Download X Trash2 Trophy RotateCcw Play Printer Volume2 VolumeX".split(
    " ",
  );
let icons = Object.fromEntries(
  names.map((n) => [
    n,
    lucide[n]
      .map(
        ([tag, attrs]) =>
          "<" +
          tag +
          " " +
          Object.entries(attrs)
            .map(([k, v]) => k + '="' + v + '"')
            .join(" ") +
          "/>",
      )
      .join(""),
  ]),
);
fs.writeFileSync("icons.json", JSON.stringify(icons));
fs.writeFileSync(
  "notices.txt",
  "Vehicle names from VehiclesDB 2026.12.2 · https://vehiclesdb.com · CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Passenger car records selected, deduplicated, grouped into concept classes and supplemented with local entries and names from Cars Base (https://github.com/blanzh/carsBase).\n\n" +
    read("models.txt") +
    "\n\n" +
    read("attribution.md") +
    ["three", "lucide", "@fontsource/inter", "@fontsource/space-grotesk"]
      .map(
        (x) =>
          "\n\n" +
          x +
          "\n\n" +
          read(
            (fs.existsSync("node_modules/" + x + "/LICENSE") ? "" : "../") +
              "node_modules/" +
              x +
              "/LICENSE",
          ),
      )
      .join("\n"),
);
let js = esbuild.buildSync({
  entryPoints: ["app.js"],
  bundle: true,
  write: false,
  minify: true,
  loader: { ".txt": "text" },
  target: "es2020",
}).outputFiles[0].text;
let css = read("ui.css");
for (let [font, name, w] of [
  ["space-grotesk", "Space", 700],
  ["inter", "Inter", 400],
  ["inter", "Inter", 500],
  ["inter", "Inter", 600],
])
  css +=
    "@font-face{font-family:" +
    name +
    ";font-weight:" +
    w +
    ";src:url(data:font/woff2;base64," +
    fs
      .readFileSync(
        (fs.existsSync("node_modules/@fontsource") ? "" : "../") +
          "node_modules/@fontsource/" +
          font +
          "/files/" +
          font +
          "-latin-" +
          w +
          "-normal.woff2",
      )
      .toString("base64") +
    ') format("woff2")}';
let html = read("index.html")
  .replace(
    "ARTWORK",
    "data:image/png;base64," + fs.readFileSync("studio.png").toString("base64"),
  )
  .replace("/*CSS*/", () => css)
  .replace("/*APP*/", () => js.replaceAll("</script", "<\\/script"));
fs.mkdirSync("../outputs", { recursive: true });
const output = "../outputs/AeroForge-Pro.html";
fs.writeFileSync(output, html);
fs.writeFileSync(output + ".gz", zlib.gzipSync(html));
console.log(html.length);
}
build().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
