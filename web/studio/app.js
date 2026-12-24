import { recipes, expand, details, diffSummary } from "./assistant";
import { convertModel } from "./connect";
import {
  measure,
  partIndex,
  orderParts,
  localPartEdits,
  cleanEdit,
  applyEdits,
} from "./mesh-parts";
import { sampleLap } from "./course";
const angles = ["Chase", "Quarter", "Side", "Front", "Rear view", "Hood"];
import {
  networkRows,
  capabilities,
  request,
  referencesFor,
  loadGeneration,
  pullVariant,
} from "./connect";
import { pinSession, previewDirection } from "./fleet";
import { intent, interpret, readIntent, autoText, refine } from "./copilot";
import { raceView } from "./race";
let trackView = null;
import { readPhoto, fromImage, correctText, choices } from "./vision";
let imageBrief = null,
  refBusy = false;
import {
  engineSpec,
  parseEngine,
  description,
  motors,
  swap,
  enhance,
  splits,
  componentList,
} from "./powertrain";
import {
  shapes,
  paints,
  base,
  start,
  rims,
  parts,
  tracks,
  calc,
  lap,
  time,
  clamp,
  round,
} from "./physics";
import { db, brands, norm, create, make } from "./creator";
import * as scene from "./scene";
import {
  rimOptions,
  asset,
  ready,
  files,
  specs,
  tuneSpec,
  decode,
} from "./fleet";
import { traits, evolve, forged } from "./genesis";
import { startFlow } from "./tunnel";
import thumbs from "./thumbs.json";
import icons from "./icons.json";
import credits from "./notices.txt";
import artworkCredits from "./models.txt";
const $ = (id) => document.getElementById(id),
  put = (id, html) => ($(id).innerHTML = html),
  esc = (x) =>
    String(x)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;");
const ic = (name, size = 18) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name] || ""}</svg>`;
const btn = (act, title, icon = "", cls = "", hint = "", attr = "") =>
  `<button type="button" data-act="${esc(act)}" class="${cls}" ${hint ? 'title="' + esc(hint) + '" aria-label="' + esc(hint) + '"' : ""} ${attr}>${icon ? ic(icon) : ""}${title}</button>`;
const icon = (act, i, h, off = false) =>
  btn(act, "", i, "icon", h, off ? "disabled" : "");
const read = (k, d) => {
  try {
    return JSON.parse(localStorage.getItem("af2." + k)) ?? d;
  } catch {
    return d;
  }
};
function save(k, v) {
  try {
    localStorage.setItem("af2." + k, JSON.stringify(v));
    return true;
  } catch {
    toast("Browser storage unavailable. Export your build instead.");
    return false;
  }
}
import { catalog, byId } from "./collection";
const first = tuneSpec(make(["Mahindra", "Thar", "SUV"]));
const rowIndex = new Map(db.map(([b, n], i) => [b + " " + n, i]));
const titleOf = (x) => x.brand + " " + x.name;
const driveLabel = (x) =>
  ["thar", "roxx"].includes(asset(x)) && x.drive === "AWD" ? "4WD" : x.drive;
const belongs = (x) => x && rowIndex.has(titleOf(x)) && x.brand !== "AeroForge";
function migrate(x) {
  if (!belongs(x) || x.meshID || x.studioVersion === 3) return x;
  let row = db[rowIndex.get(titleOf(x))],
    stock = vehicle(row, x.trim || "Sport");
  if (!asset(stock)) return null;
  if (
    ["thar", "roxx", "xuv"].includes(asset(stock)) ||
    byId.has(asset(stock))
  ) {
    let old = make(row, x.trim || "Sport");
    for (let k of [
      ...Object.keys(parts),
      "paint",
      "wheel",
      "angle",
      "height",
      "tyre",
      "motor",
      "litres",
      "hp",
      "drive",
      "genes",
      "brief",
      "reform",
    ]) {
      if (x[k] !== undefined && x[k] !== old[k]) stock[k] = x[k];
    }
    return stock;
  }
  return { ...x, cover: false, studioVersion: 3 };
}
let picking = false,
  aiStatus = "",
  aiMode = "Local",
  aiLast = "";
let compose = false,
  spellingTimer,
  lastCorrection = null;
let meshSelection = 0,
  shapeFirst = true;
let onlyModels = true,
  unavailableAtStartup = null;
let c = read("current", first),
  baseline = read("base", first),
  saved = read("garage", []),
  records = read("times", []),
  imperial = read("miles", false),
  sound = read("sound", false);
let initial = c.transient ? first : migrate(c);
if (!initial) unavailableAtStartup = rowIndex.get(titleOf(c));
c = initial || first;
baseline = initial ? migrate(baseline) || c : first;
let touring = false;
let panel = "custom",
  view = "Car",
  overlay = "",
  speed = 200,
  yaw = 0,
  engine = 0,
  track = "Forge Circuit",
  past = [],
  future = [],
  showPhoto = !!c.cover,
  prompt = "",
  editing = true,
  result = null,
  runID = 0,
  notice,
  selected = 0,
  selectedTrim = "Sport",
  filterBrand = "",
  query = "",
  limit = 72,
  filterType = "",
  ghost = null;
const modal = $("modal"),
  money = (v) => "$" + round(v).toLocaleString("en-US"),
  mph = (v) => round(v * (imperial ? 0.621371 : 1)),
  unit = () => (imperial ? "mph" : "km/h");
function toast(s) {
  $("toast").textContent = s;
  $("toast").className = "show";
  clearTimeout(notice);
  notice = setTimeout(() => ($("toast").className = ""), 2900);
}
function dialog(title, html, wide = false) {
  stopTunnel();
  quiet();
  stopRun();
  modal.className = wide ? "wide" : "";
  modal.innerHTML = `<div class="dtop between"><h2>${title}</h2>${icon("close", "X", "Close")}</div><div class="dbody stack">${html}</div>`;
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
}
modal.addEventListener("close", stopRun);
modal.addEventListener("click", (e) => {
  if (
    (e.target === modal && e.clientX < modal.getBoundingClientRect().left) ||
    (e.target === modal && e.clientX > modal.getBoundingClientRect().right)
  )
    modal.close();
});
const line = (t, r = "") => `<div class="line"><span>${t}</span>${r}</div>`,
  block = (html) => `<section class="block">${html}</section>`;
const sel = (id, opts, val) =>
  `<select id="${id}" aria-label="${id}">${opts.map((o) => `<option ${o === val ? "selected" : ""}>${esc(o)}</option>`).join("")}</select>`;
const seg = (a, list, val) =>
  `<div class="seg">${list.map((o) => btn(a + ":" + o, o, "", o == val ? "active" : "")).join("")}</div>`;
const toggle = (k, t, on = c[k], extra = "") =>
  btn(
    "toggle:" + k,
    `<span>${t}</span>${extra}<i></i>`,
    "",
    "toggle " + (on ? "on" : ""),
    "",
    `role="switch" aria-checked="${!!on}"`,
  );
const range = (k, label, min, max, value, u = "", step = 1) =>
  `<label class="range"><div class="between">${label}<output id="val${k}">${value}${u}</output></div><input data-range="${k}" type="range" aria-label="${label}" min="${min}" max="${max}" step="${step}" value="${value}" data-u="${u}" style="--pct:${((value - min) / (max - min)) * 100}%"></label>`;
const mini = (rows) =>
  `<div class="mini">${rows.map(([n, v]) => `<div><small>${n}</small><div class="num">${v}</div></div>`).join("")}</div>`;
const table = (rows) =>
  `<table>${rows.map((r, i) => "<tr>" + r.map((x) => (i ? "<td>" + x + "</td>" : "<th>" + x + "</th>")).join("") + "</tr>").join("")}</table>`;
const item = (act, name, sub, i = "ChevronRight", cls = "") =>
  btn(
    act,
    `<span><b>${esc(name)}</b><small>${esc(sub)}</small></span>${ic("ChevronRight", 16)}`,
    i,
    "item " + cls,
  );
const attr = `<a href="https://vehiclesdb.com" target="_blank" rel="noopener">Vehicle data by VehiclesDB</a> · ${btn("credits", "Credits", "", "text")}`;
function rim(i) {
  let count = [10, 5, 9, 6][i],
    hex = ["#5b5d65", "#e2e5ea", "#cf9851", "#8e939d"][i];
  let path = [
    "M-2 0 -7 -20 -17 -38 -13 -39 0 -19 13 -39 17 -38 6 -18 2 0Z",
    "M-5 2 -10 -39 -4 -42 10 -42 5 0Z",
    "M-3 0 -5 -23 -14 -40 -9 -41 1 -24 9 -41 13 -39 4 -21 3 0Z",
    "M-4 1 -11 -40 -5 -41 1 -19 7 -40 12 -39 6 1Z",
  ][i];
  return `<svg viewBox="-51 -51 102 102"><defs><linearGradient id="w${i}" x2=".8" y2="1"><stop stop-color="white"/><stop offset=".29" stop-color="${hex}"/><stop offset=".61" stop-color="#25252a"/><stop offset=".93" stop-color="${hex}"/></linearGradient><radialGradient id="r${i}"><stop stop-color="#111"/><stop offset=".82" stop-color="#323338"/><stop offset="1" stop-color="#070707"/></radialGradient></defs><circle r="49" fill="url(#r${i})" stroke="#49494b"/><circle r="42" fill="#090a0b" stroke="url(#w${i})" stroke-width="4"/><circle r="36" stroke="${hex}" opacity=".6" stroke-width="1.8"/><circle r="28" stroke="#343438" stroke-width="9"/><circle r="29" stroke="black" stroke-width="3" stroke-dasharray="1 4"/>${Array.from({ length: count }, (_, j) => `<path d="${path}" transform="rotate(${(j * 360) / count})" fill="url(#w${i})" stroke="${hex}" stroke-width=".7"/>`).join("")}<circle r="10" fill="#191a1c" stroke="${hex}"/><circle r="6" stroke="${hex}" stroke-width="2" stroke-dasharray="3 4"/><circle r="3" fill="${hex}"/></svg>`;
}
const snap = () => ({ c: { ...c }, baseline: { ...baseline } });
function remember() {
  past.push(snap());
  if (past.length > 60) past.shift();
  future = [];
}
function restore(a, b) {
  if (!a.length) return;
  b.push(snap());
  ({ c, baseline } = a.pop());
  showPhoto = false;
  result = null;
  setPanel("custom");
}
function edit(patch, geo = true) {
  remember();
  if (
    c.shapeOnly &&
    [
      "wheel",
      "wing",
      "skirt",
      "split",
      "diff",
      "exhaust",
      "canards",
      "openTop",
      "vents",
      "carbon",
    ].some((k) => k in patch)
  )
    patch = { ...patch, shapeOnly: false };
  c = { ...c, ...patch };
  if (patch.paint && Number.isInteger(c.paintIndex))
    c.panelPaint = { ...c.panelPaint, [c.paintIndex]: patch.paint };
  if (
    [
      "wing",
      "angle",
      "skirt",
      "split",
      "diff",
      "openTop",
      "w",
      "h",
      "l",
      "height",
      "genes",
      "turn",
    ].some((k) => k in patch)
  )
    delete c.area;
  if (geo) {
    c.cover = false;
    showPhoto = false;
  }
  render();
}
function loadCar(x, orig = x) {
  meshSelection = 0;
  if (belongs(x) && !x.meshID && read("slot." + titleOf(x), null))
    x = { ...x, ...read("slot." + titleOf(x), null) };
  if (belongs(x)) {
    let origSame = x === orig;
    let resolved = migrate(x);
    if (!resolved || !asset(resolved)) {
      selected = rowIndex.get(titleOf(x));
      selectedTrim = "Sport";
      choose();
      return;
    }
    x = resolved;
    orig = origSame ? x : migrate(orig) || x;
  }
  remember();
  c = { ...x };
  aiStatus = "";
  aiLast = "";
  prompt = "";
  editing = true;
  imageBrief = null;
  baseline = { ...orig };
  showPhoto = false;
  result = null;
  modal.close();
  setPanel("custom");
  scrollTo(0, 0);
}
function setPanel(next) {
  picking = false;
  document.body.classList.remove("picking");
  panel = next;
  view = next == "engine" ? "Engine" : "Car";
  overlay = next == "aero" ? "Streamlines" : "";
  if (overlay || view == "Engine") showPhoto = false;
  render(true);
  $("panel").scrollTop = 0;
  if (next === "ai" && $("prompt")) {
    if (matchMedia("(max-width:860px)").matches)
      $("tabs").scrollIntoView({ block: "start" });
    else $("prompt").focus({ preventScroll: true });
  }
}
function stats() {
  let p = calc(c, speed, yaw);
  let rows = overlay
    ? [
        ["Wind", "Drag coeff.", p.cd.toFixed(3), "Cd"],
        ["ArrowDownToLine", "Downforce", round(p.down), "N"],
        ["MoveLeft", "Drag force", round(p.drag), "N"],
        ["Gauge", "Front load", round(p.front), "N"],
        ["Gauge", "Rear load", round(p.down - p.front), "N"],
      ]
    : [
        ["Zap", "Power", p.hp, "hp"],
        ["Gauge", "Torque", p.torque, "Nm"],
        [
          "Timer",
          imperial ? "0–62 mph" : "0–100 km/h",
          p.s100?.toFixed(1) || "—",
          "s",
        ],
        ["Gauge", "Top speed", mph(p.top), unit()],
        ["Wind", "Drag coeff.", p.cd.toFixed(3), "Cd"],
      ];
  put(
    "metrics",
    rows
      .map(
        ([i, t, v, u]) =>
          `<div class="stat" ${!overlay && (i == "Gauge" || i == "Timer") ? 'data-act="sprint" style="cursor:pointer"' : ""} title="Estimated ${t}"><div class="row">${ic(i, 17)}${t}</div><div class="num">${v} <small>${u}</small></div></div>`,
      )
      .join(""),
  );
}
function stage(reset) {
  $("cover").hidden = !showPhoto;
  $("car").hidden = showPhoto;
  if (showPhoto) scene.hide();
  else {
    try {
      scene.show($("car"), c, view, overlay, speed, yaw, reset);
    } catch (e) {
      console.error(e);
      toast("3D needs WebGL 2. Enable graphics acceleration and reopen.");
    }
  }
  put(
    "epins",
    view == "Engine"
      ? components()
          .map(([t], i) =>
            btn(
              "part:" + i,
              `<b>${i + 1}</b><span>${esc(t)}</span>`,
              "",
              "pin named " + (engine == i ? "chosen" : ""),
              t,
              `id="pin${i}"`,
            ),
          )
          .join("")
      : touring && !showPhoto && !overlay
        ? exteriorSpots()
            .map(([label, point], i) =>
              btn(
                "featureInfo:" + i,
                i + 1,
                "",
                "pin learn",
                label,
                'data-anchor="' + point.join(",") + '"',
              ),
            )
            .join("")
        : "",
  );
  put(
    "markers",
    [
      [31, 45, "performance", "Powertrain"],
      [56, 65, "wheels", "Wheels"],
      [85, 24, "aero", "Rear wing"],
    ]
      .map(([x, y, a, t]) =>
        btn(a, ic("Plus", 16), "", "pin", t, `style="left:${x}%;top:${y}%"`),
      )
      .join(""),
  );
  sceneControls();
  let tools =
    icon("undo", "Undo2", "Undo", !past.length) +
    icon("redo", "Redo2", "Redo", !future.length) +
    icon(
      "focus",
      document.body.className ? "Minimize" : "Maximize",
      "Expand viewport",
    );
  put("tools", tools);
  put(
    "bar",
    overlay
      ? btn("studio", "Studio", "ArrowLeft") +
          ["Streamlines", "Pressure", "Wake"]
            .map((t) =>
              btn("overlay:" + t, t, "", overlay == t ? "active" : ""),
            )
            .join("")
      : btn(
          "3d",
          !showPhoto && c.cover && view != "Engine"
            ? "Photo"
            : !showPhoto && view == "Car"
              ? "Reset view"
              : "3D View",
          !showPhoto && c.cover && view != "Engine"
            ? "Image"
            : !showPhoto && view == "Car"
              ? "RotateCcw"
              : "Box",
          !showPhoto && view == "Car" ? "active" : "",
        ) +
          btn(
            "engine",
            c.motor == "Electric" ? "Motor bay" : "Engine bay",
            "Cpu",
            view == "Engine" ? "active" : "",
          ) +
          btn("aero", c.wing ? "Wing airflow" : "Airflow", "Wind") +
          '<div class="divider"></div>' +
          icon("capture", "Camera", "Save image"),
  );
  put(
    "legend",
    overlay
      ? overlay == "Pressure"
        ? "Blue · Low pressure　 /　 Red · High pressure"
        : "Illustrative flow　 ·　 Drag to orbit"
      : showPhoto
        ? ""
        : "Drag to orbit　 ·　 Scroll to zoom　 ·　 Double-click to reset",
  );
}
function render(reset = false) {
  if (!c.transient) {
    save("current", c);
    save("base", baseline.transient ? c : baseline);
  }
  put(
    "nav",
    [
      ["studio", "Studio", "Box"],
      ["showroom", "Showroom", "CarFront"],
      ["aero", "Aero Lab", "Wind"],
      ["tracks", "Tracks", "Flag"],
      ["garage", "Garage", "Warehouse"],
    ]
      .map(([a, t, i]) =>
        btn(a, t, i, (overlay ? "aero" : "studio") === a ? "active" : ""),
      )
      .join(""),
  );
  put(
    "actions",
    btn("ai", "AI Creator", "Sparkles", "aiCorner", "Open AI Creator") +
      icon("labmenu", "Grid2X2", "More tools") +
      icon("settings", "Settings", "Settings") +
      btn("save", "Save build", "Save", "primary"),
  );
  put(
    "title",
    `<div class="make">${esc(c.brand)}</div>${btn("showroom", "<span>" + esc(c.name) + "</span>" + ic("ChevronDown", 29), "", "", "Change car", 'id="model"')}<div class="spec">${esc(description(c))}<i></i>${driveLabel(c)}<i></i>${c.motor == "Electric" ? "Single speed" : c.brand == "Porsche" ? "7-speed PDK" : c.type}</div>`,
  );
  stage(reset);
  stats();
  renderPanel();
}
function renderPanel() {
  let active = panel == "ai",
    p = calc(c, speed, yaw);
  put(
    "tabs",
    ["custom", "ai"].includes(panel)
      ? btn(
          "custom",
          "Customize",
          "SlidersHorizontal",
          !active ? "active" : "",
        ) + btn("ai", "AI Creator", "Sparkles", active ? "active" : "")
      : btn("custom", "Customize", "ChevronLeft") +
          btn(
            panel,
            { aero: "Aero Lab", engine: "Engine bay", performance: "Tuning" }[
              panel
            ],
            { aero: "Wind", engine: "Cpu", performance: "Gauge" }[panel],
            "active",
          ),
  );
  let html = "",
    bottom = btn("tracks", "Test on track", "Flag", "primary");
  if (panel == "custom") {
    let colors = Object.entries(paints).slice(0, 7),
      current = colors.find((a) => a[1] == c.paint);
    html =
      (c.meshID
        ? block(meshActions())
        : c.original && c.genes
          ? block(shapeToggle())
          : "") +
      block(
        line(
          "Body paint",
          "<small>" + esc(current?.[0] || c.paint.toUpperCase()) + "</small>",
        ) +
          '<div class="colors">' +
          colors
            .map(([t, h]) =>
              btn(
                "paint:" + h,
                "",
                "",
                "paint " + (c.paint == h ? "on" : ""),
                t,
                'style="--color:' + h + '"',
              ),
            )
            .join("") +
          `<label class="paint custom ${current ? "" : "on"}">${ic("Pipette", 20)}<input type="color" id="pick" aria-label="Custom paint" value="${c.paint}"></label></div>` +
          finishTools(),
      ) +
      block(
        line(
          asset(c) ? "Wheel design" : "Wheels",
          "<small>" + (rimOptions(c) || rims)[c.wheel] + "</small>",
        ) +
          '<div class="rims" id="rims">' +
          (rimOptions(c) || rims)
            .map((x, i) =>
              btn("wheel:" + i, rim(i), "", i == c.wheel ? "on" : "", x),
            )
            .join("") +
          "</div>" +
          (asset(c)
            ? '<small id="wheelNotice"></small>' +
              btn("fitWheels", "Adjust wheel fit", "Sliders", "text")
            : ""),
      ) +
      block(
        line(
          "Exterior parts",
          btn("aero", "Aero Lab " + ic("ArrowUpRight", 14), "", "text"),
        ) +
          [
            "split",
            "wing",
            "diff",
            "skirt",
            "canards",
            ...(c.motor === "Electric" ? [] : ["exhaust"]),
          ]
            .map((k) =>
              toggle(
                k,
                asset(c) && k === "wing"
                  ? asset(c) === "f599"
                    ? "Custom rear wing"
                    : "Auxiliary wing"
                  : parts[k][0],
              ),
            )
            .join(""),
      ) +
      block(range("height", "Ride height", -50, 80, c.height, " mm")) +
      block(
        btn(
          "performance",
          "Performance tuning" + ic("ChevronRight", 16),
          "Gauge",
          "outline full",
        ),
      );
  } else if (panel == "aero") {
    html =
      block(
        line("Wind tunnel", "<small>Estimated</small>") +
          '<div class="stack">' +
          range(
            "speed",
            "Wind speed",
            mph(60),
            mph(300),
            mph(speed),
            " " + unit(),
          ) +
          range("yaw", "Crosswind angle", -30, 30, yaw, "°") +
          "</div>",
      ) +
      block(
        btn("solve", "Run 2D flow solver", "Waves", "primary full") +
          '<br><br><div id="aeronum">' +
          aeroNumbers() +
          "</div>",
      ) +
      block(
        line("Aero setup") +
          ["split", "wing", "diff", "skirt", "flat", "vents"]
            .map((k) =>
              toggle(
                k,
                asset(c) && k === "wing"
                  ? asset(c) === "f599"
                    ? "Custom rear wing"
                    : "Auxiliary wing"
                  : parts[k][0],
              ),
            )
            .join("") +
          (c.wing
            ? "<br><br>" + range("angle", "Wing angle", 0, 22, c.angle, "°")
            : ""),
      ) +
      block(
        btn("optimize", "Find fastest wing angle", "Gauge", "outline full"),
      ) +
      block(
        "<p>Forces use air density of 1.225 kg/m³. Coefficients and flow visuals are illustrative. Negative downforce indicates lift.</p>",
      );
    bottom = btn(
      "compare",
      "Compare with baseline",
      "ChartNoAxesCombined",
      "primary",
    );
  } else if (panel == "performance") {
    html =
      block(
        line("Performance", "<small>" + money(p.cost) + " in parts</small>") +
          mini([
            ["Power", p.hp],
            ["Mass", p.weight + " kg"],
            ["Grip", p.grip.toFixed(2)],
          ]) +
          "<br>" +
          btn("compare", "Compare & dyno", "Activity", "outline full"),
      ) +
      block(
        '<div class="stack"><label>Power unit' +
          sel(
            "motor",
            [
              ...new Set([
                c.motor,
                "Inline-4",
                "Inline-6",
                "Flat-6",
                "V6",
                "V8",
                "V10",
                "V12",
                "Electric",
                "Hybrid",
              ]),
            ],
            c.motor,
          ) +
          "</label>" +
          range("hp", "Base power", 45, 2400, round(c.hp), " hp") +
          (p.capacity
            ? range(
                "battery",
                "Battery",
                c.motor == "Hybrid" ? 5 : 25,
                c.motor == "Hybrid" ? 55 : 150,
                p.capacity,
                " kWh",
              ) +
              range("regen", "Regeneration", 0, 100, c.regen ?? 35, "%") +
              "<small>Estimated electric range · " +
              (imperial
                ? round(p.rangeKm * 0.62137) + " mi"
                : p.rangeKm + " km") +
              "<br>" +
              p.usePer100.toFixed(1) +
              " kWh/100 km at a steady " +
              (imperial ? "62 mph" : "100 km/h") +
              " · 92% usable energy</small>"
            : "") +
          sel("drive", ["RWD", "AWD", "FWD"], c.drive) +
          sel(
            "tyre",
            ["Street", "Sport", "Slick", "Rain", "Off-road"],
            c.tyre,
          ) +
          "</div>",
      ) +
      block(
        line("Body dimensions") +
          '<div class="stack">' +
          range("l", "Length", 3.65, 5.8, Number(c.l.toFixed(2)), " m", 0.01) +
          range("w", "Width", 1.56, 2.27, Number(c.w.toFixed(2)), " m", 0.01) +
          range("h", "Height", 1.12, 2.2, Number(c.h.toFixed(2)), " m", 0.01) +
          (!asset(c) && c.h <= 1.6 ? toggle("openTop", "Open roof") : "") +
          "</div>",
      ) +
      block(
        line("Parts catalog") +
          Object.keys(parts)
            .slice(4)
            .filter(
              (k) =>
                c.motor != "Electric" ||
                ![
                  "twin",
                  "turbo",
                  "intake",
                  "cool",
                  "exhaust",
                  "clutch",
                  "supercharger",
                  "headers",
                  "injectors",
                  "pump",
                  "nitro",
                ].includes(k),
            )
            .map((k) =>
              toggle(
                k,
                parts[k][0],
                c[k],
                "<small>" + money(parts[k][1]) + "</small>",
              ),
            )
            .join(""),
      ) +
      block(
        '<div class="stack">' +
          range("tc", "Traction control", 0, 5, c.tc) +
          range("pressure", "Tyre pressure", 18, 45, c.pressure, " psi") +
          range("stiff", "Spring stiffness", 0, 100, c.stiff, "%") +
          range("camber", "Negative camber", 0, 5, c.camber, "°", 0.5) +
          (c.drive == "AWD"
            ? range("splitAWD", "Front torque share", 10, 90, c.splitAWD, "%")
            : "") +
          "</div><br>" +
          toggle("abs", "ABS") +
          toggle("esc", "Stability control") +
          toggle("launch", "Launch control"),
      ) +
      block(p.warnings.map((w) => '<p class="tip">' + w + "</p>").join(""));
  } else if (panel == "engine") {
    if (!components()[engine]) engine = 0;
    let [name, desc, k] = components()[engine];
    html =
      block(
        line("Component index", "<small>" + c.pos + " layout</small>") +
          '<div class="stack">' +
          components()
            .map(([t], i) =>
              btn(
                "part:" + i,
                i + 1 + "　" + t,
                "",
                "item " + (i == engine ? "active" : ""),
              ),
            )
            .join("") +
          "</div>",
      ) +
      block(
        '<div class="stack">' +
          line(name, "<small>" + (c[k] ? "Modified" : "Base") + "</small>") +
          "<p>" +
          desc +
          "</p>" +
          (k
            ? toggle(
                k,
                parts[k][0],
                c[k],
                "<small>" + money(parts[k][1]) + "</small>",
              )
            : "") +
          p.warnings.map((w) => '<p class="tip">' + w + "</p>").join("") +
          "</div>",
      );
    bottom = btn("enhance", "Enhance with AI", "Sparkles", "primary");
  } else {
    html = block(
      '<div class="stack assistant">' +
        seg(
          "intent",
          ["Create a car", "Tune current"],
          editing ? "Tune current" : "Create a car",
        ) +
        (aiStatus
          ? '<div class="aiReply" role="status">' +
            esc(aiStatus) +
            (aiLast
              ? '<div class="row">' +
                btn("reuseBrief", "Edit prompt", "RefreshCw", "text") +
                (result ? btn("undoBrief", "Undo", "Undo2", "text") : "") +
                "</div>"
              : "") +
            "</div>"
          : "") +
        "<h3>" +
        (editing ? "Customize " + esc(c.name) : "Design Project One") +
        "</h3>" +
        (!editing
          ? shapeToggle(true)
          : c.meshID
            ? meshActions()
            : c.original && c.genes
              ? shapeToggle()
              : "") +
        '<textarea id="prompt" maxlength="900" rows="3" spellcheck="true" placeholder="' +
        (editing
          ? "Try a 4.0 L V8, twin turbo, quad exhaust and a rear wing…"
          : "A long, low 1970s coupe with flared arches and a deep blue finish…") +
        '">' +
        esc(prompt) +
        "</textarea>" +
        cloudControls() +
        liveTools() +
        '<div class="recipeBar">' +
        recipes[editing ? 0 : 1]
          .map(([name], i) => btn("recipe:" + i, name))
          .join("") +
        "</div>" +
        creatorTools() +
        "</div>" +
        partDictionary(),
    );
    let examples = editing
      ? [
          "Make it faster on the track under $12,000",
          "Add a turbo, intercooler and race exhaust",
          "Lower it and fit gold wheels",
        ]
      : [
          "Violet 600 hp mid-engine wedge hypercar, narrow jet canopy, LED strip and big wing",
          "Retro blue AWD rally hatchback with flared arches and white stripes",
          "Silver electric sedan with low drag",
        ];
    html += result
      ? block(
          line(result.goal + " build") +
            reportHTML() +
            (c.brief ? "<p>" + esc(c.brief) + "</p>" : "") +
            btn(
              "aero",
              c.wing ? "See wing airflow" : "Check aerodynamics",
              "Wind",
              "outline full",
            ) +
            '<div class="stack">' +
            mini([
              ["Power", p.hp + " hp"],
              ["Drag", p.cd.toFixed(3)],
              ["0–100", (p.s100?.toFixed(1) || "—") + " s"],
            ]) +
            "<p>" +
            esc(c.type + " · " + c.motor + " · " + c.drive + " · " + c.tyre) +
            "<br>" +
            fitted(c) +
            "<br>" +
            money(p.cost) +
            " estimated parts" +
            (Number.isFinite(result.budget)
              ? " · " + money(result.budget) + " limit"
              : "") +
            "</p>" +
            p.warnings.map((w) => '<p class="tip">' + w + "</p>").join("") +
            btn(
              "compare",
              "Before & after",
              "ChartNoAxesCombined",
              "outline full",
            ) +
            "</div>",
        )
      : block(
          line("Try a prompt") +
            '<div class="stack">' +
            examples
              .map((t, i) => btn("example:" + i, esc(t), "MoveUpRight", "item"))
              .join("") +
            "</div>",
        );
    html += btn("export", "Export build", "Download", "outline full");
    bottom = btn(
      "generate",
      intent(interpret(prompt.trim()), editing, imageBrief)
        ? "Apply tune"
        : "Generate car",
      "Sparkles",
      "primary full",
    );
  }
  if (panel == "ai" && c.genes && !asset(c))
    html += block(
      '<div class="grid">' +
        btn("alternatives", "Variations", "Dna", "outline") +
        btn("sculpt", "Sculpt", "Sliders", "outline") +
        "</div>",
    );
  if (panel == "engine")
    html =
      block(engineTools()) +
      block(btn("systems", "Systems & X-ray", "ScanLine", "outline full")) +
      html;
  if (panel == "performance")
    html =
      block(btn("dynamics", "Driving dynamics", "Sliders", "outline full")) +
      html;
  put("panel", html);
  put("bottom", bottom);
}
function fitted(x) {
  return (
    Object.keys(parts)
      .filter((k) => x[k])
      .map((k) => parts[k][0])
      .join(", ") || "Standard parts"
  );
}
function wingReport() {
  if (!c.wing) return "";
  let p = calc(c, speed, yaw),
    q = calc({ ...c, wing: false, area: null }, speed, yaw);
  const delta = (x) => (x >= 0 ? "+" : "") + round(x) + " N";
  return (
    '<div class="wingReport"><b>Rear wing · ' +
    c.angle +
    "°</b><span>" +
    ((c.wingProfile?.span || 0.995) * c.w).toFixed(2) +
    " m span</span><small>Amber above and at the tips · Teal below</small><small>Estimated change at " +
    mph(speed) +
    " " +
    unit() +
    "</small><strong>" +
    delta(p.down - q.down) +
    " load　 " +
    delta(p.drag - q.drag) +
    " drag</strong></div>"
  );
}
function aeroNumbers() {
  let p = calc(c, speed, yaw);
  return (
    wingReport() +
    mini([
      ["Drag · N", round(p.drag)],
      ["Load · N", round(p.down)],
      ["Cᴅ", p.cd.toFixed(3)],
    ]) +
    `<br><p>Front ${round(p.front)} N　·　Rear ${round(p.down - p.front)} N<br>Downforce coefficient ${p.cl.toFixed(3)}　·　${p.area.toFixed(2)} m²</p>`
  );
}
function components() {
  return componentList(c);
}
function showroom() {
  dialog(
    "Showroom",
    `<div class="grid resp"><input id="q" type="search" placeholder="Search ${brands.length} makes and ${db.length.toLocaleString("en-US")} models" value="${esc(query)}" aria-label="Search cars"><div class="grid">${sel("brand", ["All makes", ...brands], filterBrand || "All makes")}${sel("type", ["All bodies", ...Object.keys(shapes)], filterType || "All bodies")}</div></div><div class="btnrow">${btn("filter3d", onlyModels ? "Ready in 3D ✓" : "Ready in 3D", "Box", onlyModels ? "primary" : "outline")}${btn("network", "Online models", "Globe", "outline")}${btn("attach", "Import GLB / URL", "Link", "outline")}${btn("featured", "Gallery", "Grid2X2", "outline")}${btn("photoMatch", "Photo match", "Camera", "outline")}<small id="count"></small>${btn("manual", "Add custom car", "Plus", "text")}</div><div id="list"></div><small>3D cars use artist models. Other entries open a model search. Performance and trims are estimates.<br>${attr} · <a href="https://cars-base.ru" target="_blank" rel="noopener">Cars Base</a></small>`,
    true,
  );
  list();
  $("q").focus();
}
function list() {
  let q = norm(query),
    clean = db
      .map((row, i) => i)
      .filter(
        (i) =>
          (!onlyModels || !!modelFor(db[i])) &&
          (!filterBrand || db[i][0] == filterBrand) &&
          (!filterType || db[i][2] == filterType) &&
          (!q ||
            db[i][3].includes(q) ||
            norm(db[i][0]).includes(q) ||
            norm(db[i][1]).includes(q)),
      );
  if (q) clean.sort((a, b) => Number(db[b][3] == q) - Number(db[a][3] == q));
  if (!filterBrand && !query && !filterType) {
    let arr = [...Object.keys(specs)]
      .map((t) => rowIndex.get(t))
      .filter((i) => i >= 0);
    clean = [...new Set([...arr, ...clean])];
  }
  put(
    "count",
    clean.length.toLocaleString("en-US") +
      (onlyModels
        ? " available · Turn off Ready in 3D for all names"
        : " model entries"),
  );
  put(
    "list",
    clean.length
      ? clean
          .slice(0, limit)
          .map((i) =>
            thumbs[db[i][0] + " " + db[i][1]]
              ? carCard(db[i][0] + " " + db[i][1], i, "select")
              : item(
                  "select:" + i,
                  db[i][0] + " " + db[i][1],
                  db[i][2] +
                    (modelFor(db[i])
                      ? " · 3D model"
                      : referencesFor(db[i][0] + " " + db[i][1]).assets.length
                        ? " · Import online"
                        : referencesFor(db[i][0] + " " + db[i][1]).previews
                              .length
                          ? " · Online 3D"
                          : " · Find model"),
                  modelFor(db[i]) ? "Box" : "CarFront",
                ),
          )
          .join("") +
          (clean.length > limit
            ? btn("more", "Load more", "Plus", "outline")
            : "")
      : onlyModels
        ? "<p>No installed model matches. Look for a downloadable version or select a name to attach your own file.</p>" +
          btn("network", "Check online models", "Globe", "primary") +
          btn("filter3d", "Search all names", "Search", "outline")
        : "<p>No matches. Add a custom car or clear the filters.</p>",
  );
}
function choose() {
  let row = db[selected],
    x = vehicle(row, selectedTrim),
    p = calc(x);
  let name = titleOf(x),
    entry = catalog[name];
  if (!asset(x)) {
    dialog(
      esc(name),
      '<div id="selectedCatalog"><p>There’s no matching 3D file in this collection yet. Your studio car stays in place.</p></div><div class="grid">' +
        btn("showroom", "Back", "ChevronLeft", "outline") +
        btn("attach", "Import GLB / URL", "Upload", "primary") +
        "</div>" +
        line("Matching public 3D viewers") +
        '<div id="onlineRows">Checking make and model…</div>' +
        btn("online", "Search more references", "Globe", "outline"),
    );
    $("onlineRows").insertAdjacentHTML("beforebegin", remoteOptions(x));
    onlineModels(x, name, true);
    return;
  }
  dialog(
    esc(x.brand + " " + x.name),
    `${thumbs[name] ? `<img class="specShot" src="${thumbs[name]}" alt="${esc(name)}">` : ""}<small>${esc(x.type)} · ${esc(description(x))} · ${driveLabel(x)} · Estimated setup</small>${seg("variant", ["Base", "Sport", "Track"], selectedTrim)}${mini(
      [
        ["Power", p.hp + " hp"],
        ["Mass", p.weight + " kg"],
        ["Drag", p.cd.toFixed(3)],
      ],
    )}${table([
      ["Trim", "Power", "0–100", "Top speed"],
      ...["Base", "Sport", "Track"].map((t) => {
        let a = calc(vehicle(row, t));
        return [
          t,
          a.hp + " hp",
          (a.s100?.toFixed(1) || "—") + " s",
          mph(a.top) + " " + unit(),
        ];
      }),
    ])}${btn("trimCompare", "Compare in 3D", "Layers", "outline")}${referenceOptions(x)}<div class="grid">${btn("showroom", "Back", "ChevronLeft", "outline")}${btn("load", "Open in studio", "Box", "primary")}</div>`,
  );
}
function cloudControls() {
  return (
    '<div class="cloudRow">' +
    (capabilities.ai
      ? sel("aiMode", ["Local", "Cloud AI", "Cloud + web"], aiMode)
      : "<small>Local assistant</small>") +
    btn(
      "cloud",
      capabilities.ai ? "Settings" : "Connect Cloud AI",
      "Sparkles",
      "outline",
    ) +
    "</div>" +
    (capabilities.ai
      ? "<small>Cloud modes send your prompt, car settings, a preview, mesh labels and any reference photo to OpenAI. Local mode keeps them here.</small>"
      : "")
  );
}
function cloudDialog() {
  const hint = capabilities.setup
    ? "<p>Use your OpenAI API key for this local server session. Closing the server clears the key. API usage may incur charges.</p>" +
      (capabilities.session
        ? ""
        : '<label>API key<input type="password" id="cloudToken" autocomplete="off" spellcheck="false" placeholder="sk-…"></label>') +
      '<button id="cloudSave" type="button" class="primary">' +
      (capabilities.session ? "Disconnect session" : "Verify and connect") +
      '</button><small role="status" id="cloudNote"></small>'
    : capabilities.ai
      ? "<p>The server provides the key. Choose Local at any time to keep new prompts in this browser.</p>"
      : location.protocol === "file:"
        ? "<p>Open Start-AeroForge.cmd and choose Garage → Connect Cloud AI. A standalone HTML file cannot use a private server key.</p>"
        : "<p>Configure OPENAI_API_KEY on the private server and restart it. Keep the key out of the website and Git.</p>";
  dialog(
    "Cloud AI",
    '<div class="fitStats"><b>' +
      (capabilities.ai
        ? "Key configured · " + esc(capabilities.model)
        : "Local mode") +
      "</b><small>OpenAI · Optional web research</small></div>" +
      hint +
      "<p>Cloud modes send a small image of the current car, selected reference, names of relevant meshes and your design brief. The source GLB or BLEND stays on your device. Choose Cloud + web for online research.</p>" +
      btn("openAssistant", "Open AI Creator", "Sparkles", "outline"),
  );
  const button = $("cloudSave"),
    field = $("cloudToken"),
    note = $("cloudNote");
  if (!button) return;
  if (field)
    field.onkeydown = (e) => {
      if (e.key === "Enter") button.click();
    };
  button.onclick = async () => {
    button.disabled = true;
    note.textContent = "Checking connection…";
    try {
      const data = field ? { key: field.value.trim() } : { disconnect: true };
      if (field) field.value = "";
      Object.assign(capabilities, await request("cloud-key", data));
      aiMode = capabilities.ai ? "Cloud AI" : "Local";
      if (button.isConnected && modal.open) {
        modal.close();
        setPanel("ai");
        toast(capabilities.ai ? "Cloud AI connected" : "Session key cleared");
      }
    } catch (e) {
      note.textContent = e.message;
      button.disabled = false;
    }
  };
}
function studioPreview() {
  const source = $("car");
  if (!source?.width || !source.height || source.hidden || !$("loading").hidden)
    return;
  const canvas = document.createElement("canvas");
  const ratio = Math.min(1, 640 / source.width, 480 / source.height);
  canvas.width = source.width * ratio;
  canvas.height = source.height * ratio;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#282932";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.84);
}
function shapeToggle(creating = false) {
  const shape = creating ? shapeFirst : c.shapeOnly;
  return (
    '<div class="formChoice">' +
    seg(
      creating ? "shapeChoice" : "shapeView",
      ["Shape first", "Full car"],
      shape ? "Shape first" : "Full car",
    ) +
    "<small>" +
    (shape
      ? "Start with the silhouette. Add details when the proportions feel right."
      : "Detailed wheels, trim, lighting and selected equipment.") +
    "</small></div>"
  );
}
function meshActions() {
  return (
    '<div class="meshActions">' +
    btn("meshes", "Edit meshes", "Layers", "outline") +
    btn(
      "pickMesh",
      picking === "mesh" ? "Cancel pick" : "Pick part",
      "MousePointer2",
      "outline",
    ) +
    "</div>"
  );
}
function meshDialog(id = 0) {
  const list = partIndex(scene.getGroup());
  if (!list.length || !$("loading").hidden) {
    toast("Wait for the imported geometry to load.");
    return;
  }
  const fields = [
    ["scale", "Size", 1],
    ["sx", "Length", 1],
    ["sy", "Height", 1],
    ["sz", "Width", 1],
    ["x", "Rear · mm", 0],
    ["y", "Up · mm", 0],
    ["z", "Side · mm", 0],
    ["pitch", "Pitch · °", 0],
    ["yaw", "Yaw · °", 0],
    ["roll", "Roll · °", 0],
  ];
  dialog(
    "Mesh workshop",
    '<input id="meshSearch" type="search" placeholder="Find a name or #number" aria-label="Find mesh"><select id="meshList" aria-label="Model meshes"></select><div class="stack" id="meshForm"></div><small>' +
      list.length +
      " meshes · Each edit affects the selected geometry. Joined surfaces move together. Negative offsets reverse direction.</small>",
  );
  const selector = $("meshList");
  function refresh() {
    const item = list.find((v) => v.id === +selector.value);
    if (!item) {
      put("meshForm", "<p>No matching part</p>");
      return;
    }
    meshSelection = item.id;
    const d = c.meshEdits?.[item.id] || {};
    put(
      "meshForm",
      '<div class="meshProps"><label>Paint <input id="partPaint" type="color" value="' +
        (d.color || c.paint) +
        '"></label><label><input type="checkbox" id="partTint" ' +
        (d.color ? "checked" : "") +
        '> Override paint</label><label><input type="checkbox" id="partHide" ' +
        (d.hidden ? "checked" : "") +
        '> Hide</label></div><div class="meshGrid">' +
        fields
          .map(
            ([k, label, v]) =>
              "<label>" +
              label +
              '<input type="number" step="' +
              (v ? 0.05 : 1) +
              '" id="part_' +
              k +
              '" value="' +
              (d[k] ?? v) +
              '"></label>',
          )
          .join("") +
        '</div><div class="meshActions"><button type="button" id="clearPart" class="outline">Reset part</button><button type="button" id="applyPart" class="primary">Apply edits</button></div><button id="askPart" type="button" class="outline">Ask AI about mesh #' +
        item.id +
        "</button>",
    );
    $("meshForm").insertAdjacentHTML(
      "afterbegin",
      '<input id="meshAlias" maxlength="48" aria-label="Part nickname" placeholder="Name this part for AI, e.g. rear spoiler" value="' +
        esc(d.alias || "") +
        '">',
    );
    $("partPaint").oninput = () => {
      $("partTint").checked = true;
    };
    function commit(reset) {
      const patch = {
        id: item.id,
        reset,
        hidden: $("partHide").checked,
        alias: $("meshAlias").value,
      };
      for (const [k, , v] of fields)
        patch[k] = $("part_" + k).valueAsNumber || v;
      if ($("partTint").checked) patch.color = $("partPaint").value;
      const next = { meshEdits: { ...c.meshEdits } };
      delete next.meshEdits[item.id];
      applyEdits(next, [patch], list);
      modal.close();
      edit({ meshEdits: next.meshEdits, area: null });
      toast("Updated mesh #" + item.id);
    }
    $("applyPart").onclick = () => commit(false);
    $("clearPart").onclick = () => commit(true);
    $("askPart").onclick = () => {
      modal.close();
      editing = true;
      prompt = "Mesh #" + item.id + " ";
      aiStatus = "Try “paint it red”, “raise 25 mm” or “scale to 115%”.";
      aiLast = "";
      result = null;
      setPanel("ai");
      $("prompt").focus();
      $("prompt").setSelectionRange(prompt.length, prompt.length);
      refreshPlan();
    };
  }
  function filter() {
    const q = $("meshSearch").value.trim().toLowerCase();
    const selected = list.filter((v) =>
      ("#" + v.id + " " + v.name).toLowerCase().includes(q),
    );
    selector.innerHTML = selected
      .map(
        (v) =>
          '<option value="' +
          v.id +
          '" ' +
          (v.id === id ? "selected" : "") +
          ">#" +
          v.id +
          " · " +
          esc(v.name) +
          (c.meshEdits?.[v.id]?.hidden ? " · hidden" : "") +
          "</option>",
      )
      .join("");
    selector.disabled = !selected.length;
    refresh();
  }
  $("meshSearch").oninput = filter;
  selector.onchange = refresh;
  filter();
}

function garage() {
  dialog(
    "Garage",
    '<div class="importHero"><small>3D WORKSHOP</small><strong>Bring your car into the studio</strong><p>Fit its scale and direction, then edit the body or individual meshes.</p>' +
      btn("garageMesh", "Import GLB or BLEND", "Box", "primary full") +
      "</div>" +
      btn("save", "Save current build", "Save", "outline") +
      btn("export", "Export current build", "Download", "outline") +
      btn(
        "cloud",
        capabilities.ai ? "Cloud AI settings" : "Connect Cloud AI",
        "Sparkles",
        "outline",
      ) +
      btn("import", "Import a JSON build", "Plus", "outline") +
      '<input type="file" id="importFile" accept=".json" hidden><p hidden id="invalid" class="tip"></p>' +
      line(
        "Saved on this device",
        "<small>" +
          saved.length +
          (saved.length === 1 ? " build" : " builds") +
          "</small>",
      ) +
      (saved.length
        ? saved
            .map(
              ({ title, car: x }, i) =>
                `<div class="row">${btn("saved:" + i, `<span class="paint" style="--color:${x.paint};width:30px"></span><span><b>${esc(title)}</b><small>${esc(x.brand + " " + x.name)} · ${calc(x).hp} hp</small></span>`, "", "item")}${icon("delete:" + i, "Trash2", "Delete saved build")}</div>`,
            )
            .join("")
        : "<p>Save a design here to reopen and tune it later.</p>") +
      btn("records", "Track records", "Trophy", "outline") +
      btn("default", "Load 911 GT3 RS", "RotateCcw", "outline"),
  );
}
function saveDialog() {
  dialog(
    "Save build",
    `<label>Build name<input id="saveas" value="${esc(c.name)}" maxlength="60"></label><p>Saved in this browser, including the baseline for comparisons.</p>${btn("commit", "Save to garage", "Save", "primary")}`,
  );
  $("saveas").select();
}
function chart(lines, max = 0, marker = false) {
  let peak = max || Math.max(1, ...lines.flat()),
    d = lines
      .map(
        (vs, i) =>
          `<polyline fill="none" stroke="${["#838da1", "#ff3b49", "#4fbaff"][i]}" stroke-width="2.6" stroke-linejoin="round" points="${vs.map((v, j) => 10 + (580 * j) / (vs.length - 1) + "," + (143 - (130 * v) / peak)).join(" ")}"/>`,
      )
      .join("");
  return `<div id="chart"><svg viewBox="0 0 600 156">${[15, 47, 79, 111, 143].map((y) => `<path d="M10 ${y}h580" stroke="#262932"/>`).join("")}${d}${marker ? '<path id="cursor" d="M10 6v142" stroke="#fff" />' : ""}</svg></div>`;
}
function compare() {
  let a = calc(baseline, speed, yaw),
    b = calc(c, speed, yaw),
    A = lap(baseline, track),
    B = lap(c, track);
  let dyno = (x) =>
    Array.from({ length: 51 }, (_, i) => {
      let f = i / 50;
      return (
        x.hp *
        (f < 0.85 ? Math.sin((f / 0.85) * 1.57) : 1 - (f - 0.85) ** 2 * 6)
      );
    });
  dialog(
    "Build comparison",
    `<p>${esc(baseline.name)} → ${esc(c.name)} · ${track} · Wind at ${mph(speed)} ${unit()}</p>` +
      table([
        ["Estimate", "Baseline", "Current"],
        ["Power", a.hp + " hp", b.hp + " hp"],
        ["Torque", a.torque + " Nm", b.torque + " Nm"],
        ["Mass", a.weight + " kg", b.weight + " kg"],
        [
          "0–100 km/h",
          (a.s100?.toFixed(2) || "—") + " s",
          (b.s100?.toFixed(2) || "—") + " s",
        ],
        ["Top speed", mph(a.top) + " " + unit(), mph(b.top) + " " + unit()],
        ["Drag coefficient", a.cd.toFixed(3), b.cd.toFixed(3)],
        ["Downforce", round(a.down) + " N", round(b.down) + " N"],
        ["Lap", time(A.t), time(B.t)],
        ["Parts", money(a.cost), money(b.cost)],
      ]) +
      line("Illustrative dyno", "<small>Power vs RPM</small>") +
      chart([dyno(a), dyno(b)]) +
      '<small>Grey · Baseline　 <span class="red">Red · Current</span>　 /　0–8,000 RPM</small>' +
      btn("tracks", "Test on track", "Flag", "primary"),
  );
}
function download(name, blob) {
  let url = URL.createObjectURL(blob),
    a = document.createElement("a");
  a.download = "AeroForge-" + name;
  a.href = url;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
function sheet() {
  let p = calc(c);
  dialog(
    "AeroForge · Build sheet",
    `<h2>${esc(c.brand + " " + c.name)}</h2><p>${c.type} · ${esc(c.motor)} · ${c.drive} · ${c.tyre} tyres<br>${(rimOptions(c) || rims)[c.wheel]} · ${c.paint} · Ride offset ${c.height} mm</p>` +
      mini([
        ["Power", p.hp + " hp"],
        ["Weight", p.weight + " kg"],
        ["0–100 km/h", (p.s100?.toFixed(2) || "—") + " s"],
      ]) +
      table([
        ["Installed equipment", "USD"],
        ...Object.entries(parts)
          .filter(([k]) => c[k])
          .map(([, v]) => [v[0], money(v[1])]),
        [
          "Wheels and tyres",
          money(
            [0, 1100, 1750, 2300][c.wheel] + (c.tyre == "Street" ? 0 : 950),
          ),
        ],
        ["Total", money(p.cost)],
      ]) +
      `<p>Estimated Cd ${p.cd.toFixed(3)} · ${round(p.down)} N downforce at 200 km/h<br>${track} · ${time(lap(c, track).t)} · Concept estimates only<br>${attr}</p>` +
      btn("print", "Print / Save PDF", "Printer", "primary"),
  );
}
let replay = 0,
  audio,
  osc,
  gain;
function stopRun(keepView = false) {
  if (keepView !== true && trackView) {
    trackView.close();
    trackView = null;
  }
  runID++;
  cancelAnimationFrame(replay);
  if (osc) {
    osc.stop();
    osc = null;
  }
}
function trackDialog() {
  let a = lap(ghost || baseline, track),
    b = lap(c, track),
    w = lap({ ...c, wing: !c.wing }, track);
  dialog(
    "Test on track",
    `<div class="row">${sel("course", Object.keys(tracks), track)}${icon("sound", sound ? "Volume2" : "VolumeX", "Toggle engine sound")}${icon("records", "Trophy", "Records")}</div>
 <div class="grid">${btn("raceCamera", "3D track camera", "Camera", "primary full")}${btn("sprint", "Speed calculator", "Timer", "outline full")}</div>
 <div class="grid resp"><div class="stack"><div class="trackmap"><svg viewBox="0 0 408 253"><defs><pattern id="mesh" width="18" height="18" patternUnits="userSpaceOnUse"><path d="M18 0H0V18" stroke="#202631" fill="none"/></pattern></defs><rect width="408" height="253" fill="url(#mesh)"/><path id="route" d="${b.route.path}" stroke="#444955" stroke-width="12" fill="none" stroke-linecap="round"/><use href="#route" style="stroke:#f33"/><circle id="ghost" fill="#bfcbdc" r="8"/><circle id="dot" fill="#ff3046" stroke="white" stroke-width="2" r="6"/></svg></div>
 ${line("Speed vs distance", '<small>Ghost · <span class="red">Current</span></small>')}${chart(
   [a, b].map((l) => l.road.map((r) => r.v)),
   0,
   true,
 )}
 <p>${esc(c.name)} vs ${esc((ghost || baseline).name)} · ${(b.d / 1000).toFixed(2)} km<br>Estimated standing start · ${b.route.turns} turns · ${b.route.closed ? "Circuit" : "Point to point"}</p></div>
 <div class="stack">${mini([
   ["Lap time", '<span id="clock">0:00.000</span>'],
   [unit(), '<span id="velocity">0</span>'],
   ["Gear", '<span id="gear">1</span>'],
 ])}
 <div id="telem" class="sub">Ready for a simulated run</div>${btn("telemetry", "Inspect telemetry & grip", "Activity", "outline")}
 ${table([["Sector", "Ghost", "Current", "Delta"], ...[0, 1, 2].map((i) => ["S" + (i + 1), a.sectors[i].toFixed(3), b.sectors[i].toFixed(3), delta(b.sectors[i] - a.sectors[i])]), ["Lap", time(a.t), time(b.t), delta(b.t - a.t)]])}
 <p>Wing ${c.wing ? "off" : "on"}　${time(w.t)}　${delta(w.t - b.t)} s<br>Quarter mile　${b.p.quarter?.toFixed(3) || "—"} s　·　0–200 km/h　${b.p.s200?.toFixed(2) || "—"} s</p>
 ${btn("run", "Run simulation", "Play", "primary full", "", 'id="run"')}<small id="runstatus">Accelerated replay · Saves completed runs locally</small></div></div>`,
    true,
  );
  function delta(d) {
    return (d > 0 ? "+" : "") + d.toFixed(3);
  }
  paintRun(a, b, 0);
}
function paintRun(a, b, t) {
  for (let [l, k] of [
    [a, "ghost"],
    [b, "dot"],
  ]) {
    let r = sampleLap(l, t),
      d = r.d / l.d,
      v = r.v * 3.6,
      pt = l.route.map(r.d);
    $(k)?.setAttribute("cx", pt.x);
    $(k)?.setAttribute("cy", pt.y);
    if (k == "dot") {
      $("clock").textContent = time(Math.min(t, b.t));
      $("velocity").textContent = mph(v);
      $("cursor")?.setAttribute("transform", `translate(${d * 580} 0)`);
      let gear =
          c.motor == "Electric" ? 1 : Math.min(7, 1 + Math.floor(v / 52)),
        rpm = round(970 + Math.max(0, v - 52 * (gear - 1)) * 102);
      $("gear").textContent = gear;
      trackView?.draw(r, gear);
      if ($("scrub")) {
        $("scrub").value = t;
        $("bend").textContent = r.turn
          ? "T" +
            r.turn +
            " · " +
            (r.k > 0 ? "RIGHT" : "LEFT") +
            " " +
            round(r.r) +
            " m"
          : "STRAIGHT";
        $("loadBar").style.width = Math.min(100, 100 * r.usage) + "%";
        $("loadBar").style.background = r.braking
          ? "#ff344b"
          : r.usage > 0.93
            ? "#ffc04c"
            : "#54e8ce";
      }
      $("telem").textContent =
        (r.braking ? "Braking" : r.turn ? "Cornering" : "Driving") +
        " · " +
        rpm +
        " RPM · " +
        ((Math.abs(r.k) * r.v * r.v) / 9.81).toFixed(2) +
        " g · " +
        round(r.usage * 100) +
        "% grip used · " +
        round(l.p.down * (v / 200) ** 2) +
        " N aero";
      if (osc)
        osc.frequency.setTargetAtTime(
          c.motor == "Electric"
            ? rpm / 9
            : (rpm * Math.max(3, engineSpec(c).cyl)) / (c.exhaust ? 155 : 120),
          audio.currentTime,
          0.04,
        );
    }
  }
}
function run(resume = false) {
  stopRun(true);
  let id = runID,
    a = lap(ghost || baseline, track),
    b = lap(c, track),
    startT = performance.now(),
    elapsed = resume ? Number($("scrub")?.value) || 0 : 0;
  if (sound && window.AudioContext) {
    audio ??= new AudioContext();
    audio.resume();
    osc = audio.createOscillator();
    gain = audio.createGain();
    gain.gain.value = 0.028;
    osc.type = c.motor == "Electric" ? "sine" : "triangle";
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start();
  }
  $("run").textContent = "Restart run";
  if ($("pauseRace")) {
    $("pauseRace").disabled = false;
    $("pauseRace").textContent = "Pause";
  }
  $("runstatus").textContent = "Simulating…";
  function tick(now) {
    if (id !== runID) return;
    elapsed +=
      (Math.max(0, now - startT) / 1000) *
      ($("pace") ? parseFloat($("pace").value) : b.t / 10.5);
    startT = now;
    let t = Math.min(b.t, elapsed);
    paintRun(a, b, t);
    if (t < b.t) replay = requestAnimationFrame(tick);
    else {
      stopRun(true);
      let r = { track, t: b.t, car: c, date: new Date().toLocaleDateString() };
      records = [r, ...records].slice(0, 100);
      if (c.endurance) {
        c = {
          ...c,
          wear: Math.min(
            100,
            (c.wear || 0) + (b.d / 900) * (c.tyre == "Slick" ? 1.4 : 1),
          ),
        };
        save("current", c);
        stats();
      }
      let ok = save("times", records);
      $("run").textContent = "Run again";
      if ($("pauseRace")) {
        $("pauseRace").disabled = true;
        $("pauseRace").textContent = "Pause";
      }
      $("runstatus").textContent =
        (ok ? "Saved · " : "") +
        "Best on this course " +
        time(
          Math.min(...records.filter((x) => x.track == track).map((x) => x.t)),
        );
    }
  }
  replay = requestAnimationFrame(tick);
}
function optimize() {
  let current = lap(c, track);
  let trials = ["off", 0, 3, 5, 8, 10, 12, 14, 16, 18, 20, 22, c.angle]
    .map((angle) => ({
      angle,
      r: lap(
        { ...c, wing: angle != "off", angle: angle == "off" ? 0 : angle },
        track,
      ),
    }))
    .sort((a, b) => a.r.t - b.r.t);
  let best = trials[0],
    label = (x) => (x == "off" ? "Removed" : x + "°");
  dialog(
    "Wing test",
    sel("wcourse", Object.keys(tracks), track) +
      mini([
        ["Fastest", label(best.angle)],
        ["Lap", time(best.r.t)],
        ["Gain", (current.t - best.r.t).toFixed(3) + " s"],
      ]) +
      table([
        ["Wing", "Drag coeff.", "Lap time"],
        ...trials
          .filter((r, i) => i < 4)
          .map(({ angle, r }) => [label(angle), r.p.cd.toFixed(3), time(r.t)]),
      ]) +
      "<p>Estimated results for the same car and track. A steeper wing adds downforce through bends and drag on straights.</p>" +
      btn(
        "applyWing:" + best.angle,
        "Apply fastest setting",
        "Check",
        "primary",
      ),
  );
  $("wcourse").onchange = (e) => {
    track = e.target.value;
    optimize();
  };
}
async function importCar(file) {
  function parse(x) {
    if (
      !x ||
      !Object.hasOwn(shapes, x.type) ||
      !/^#[a-f0-9]{6}$/i.test(x.paint)
    )
      throw Error();
    let y = base(x.type);
    for (let k of ["name", "brand", "motor", "trim"]) {
      if (typeof x[k] != "string" || x[k].length > 80) throw Error();
      y[k] = x[k];
    }
    for (let [k, options] of Object.entries({
      drive: ["FWD", "AWD", "RWD"],
      tyre: ["Rain", "Slick", "Sport", "Street", "Off-road"],
      pos: ["Front", "Mid", "Rear"],
      wheel: [0, 1, 2, 3],
    })) {
      if (!options.includes(x[k])) throw Error();
      y[k] = x[k];
    }
    for (let [k, [a, b]] of Object.entries({
      hp: [20, 2400],
      kg: [480, 3500],
      w: [1, 2.5],
      l: [2, 8],
      h: [0.75, 3.5],
      height: [-50, 80],
      angle: [0, 22],
      tc: [0, 5],
      pressure: [18, 45],
      stiff: [0, 100],
      splitAWD: [10, 90],
      camber: [0, 5],
      seed: [-1, 1],
      cl: [-0.2, 0.5],
      cd: [0.2, 0.6],
    })) {
      if (!Number.isFinite(x[k]) || x[k] < a || x[k] > b) throw Error();
      y[k] = x[k];
    }
    y.paint = x.paint;
    if (x.studioVersion === 3) y.studioVersion = 3;
    for (let k of [
      ...Object.keys(parts),
      "openTop",
      "esc",
      "abs",
      "launch",
      "endurance",
    ])
      y[k] = !!x[k];
    if (
      Array.isArray(x.genes) &&
      x.genes.length == 12 &&
      x.genes.every((a) => typeof a == "number" && a >= 0 && a <= 1)
    )
      y.genes = x.genes;
    for (let k of ["stripeColor", "rimColor"])
      if (/^#[a-f0-9]{6}$/i.test(x[k])) y[k] = x[k];
    if (Number.isInteger(x.paintIndex) && x.paintIndex >= 0)
      y.paintIndex = x.paintIndex;
    if (x.panelPaint && typeof x.panelPaint === "object")
      y.panelPaint = Object.fromEntries(
        Object.entries(x.panelPaint)
          .filter(([k, v]) => /^\d+$/.test(k) && /^#[a-f0-9]{6}$/i.test(v))
          .slice(0, 200),
      );
    for (const k of ["frontDX", "rearDX", "hubDY", "offsetZ", "wheelSize"])
      if (Number.isFinite(x[k])) y[k] = clamp(x[k], -100, 140);
    for (let k of [
      "matte",
      "stripe",
      "original",
      "canards",
      "livery",
      "customPaint",
      "fullWrap",
      "tint",
    ])
      y[k] = !!x[k];
    if (typeof x.brief == "string") y.brief = x.brief.slice(0, 900);
    if (typeof x.designText == "string")
      y.designText = x.designText.slice(0, 500);
    for (let k of ["classic", "reform", "shapeOnly"]) y[k] = !!x[k];
    if (
      typeof x.meshID === "string" &&
      /^local-[a-f\d-]{36}$/i.test(x.meshID) &&
      !x.transient
    ) {
      y.meshID = x.meshID;
      y.sourceWidth = Number.isFinite(x.sourceWidth)
        ? clamp(x.sourceWidth, 0.1, 5)
        : y.w;
      y.sourceHeight = Number.isFinite(x.sourceHeight)
        ? clamp(x.sourceHeight, 0.1, 5)
        : y.h;
      y.meshEdits = Object.fromEntries(
        Object.entries(x.meshEdits || {})
          .filter(([id]) => /^\d{1,6}$/.test(id))
          .map(([id, v]) => [id, cleanEdit(v)]),
      );
      y.modelSource = String(x.modelSource || "Garage import").slice(0, 420);
    }
    if (!y.genes) y.reform = false;
    if (x.tailpipes == 4 || x.tailpipes == 2) y.tailpipes = x.tailpipes;
    let w = x.wingProfile;
    if (
      w &&
      /^#[0-9a-f]{6}$/i.test(w.color) &&
      Array.isArray(w.curve) &&
      w.curve.length === 7 &&
      w.curve.every((t) => Number.isFinite(t) && t >= 0 && t <= 1) &&
      [w.span, w.chord, w.rise].every(Number.isFinite)
    )
      y.wingProfile = {
        color: w.color,
        curve: w.curve,
        span: clamp(w.span, 0.72, 1.14),
        chord: clamp(w.chord, 0.15, 0.51),
        rise: clamp(w.rise, 0.1, 0.6),
      };
    if (Number.isFinite(x.area) && x.area > 0 && x.area < 12) y.area = x.area;
    if (Number.isFinite(x.turn)) y.turn = x.turn % 4;
    if (typeof x.paintSlot == "string") y.paintSlot = x.paintSlot.slice(0, 256);
    if (Number.isFinite(x.litres)) y.litres = clamp(x.litres, 0, 10);
    if (Number.isFinite(x.battery))
      y.battery = clamp(
        x.battery,
        x.motor == "Hybrid" ? 5 : 25,
        x.motor == "Hybrid" ? 55 : 150,
      );
    for (let k of [
      "toe",
      "damp",
      "finalDrive",
      "regen",
      "bias",
      "wear",
      "rake",
    ])
      if (Number.isFinite(x[k])) y[k] = clamp(x[k], -100, 100);
    return y;
  }
  try {
    if (file.size > 1000000) throw Error();
    let obj = JSON.parse(await file.text());
    for (const v of [obj.c, obj.baseline])
      if (
        v?.meshID &&
        (!/^local-[a-f\d-]{36}$/i.test(v.meshID) || !(await files(v.meshID)))
      ) {
        $("invalid").hidden = false;
        $("invalid").textContent =
          "This build needs its original model in this browser. Import the exported GLB or BLEND in Garage instead.";
        return;
      }
    loadCar(parse(obj.c), parse(obj.baseline));
    toast("Imported concept build");
  } catch {
    if ($("invalid")) {
      $("invalid").hidden = false;
      $("invalid").textContent =
        "Choose a valid AeroForge build exported as JSON.";
    }
  }
}
function settings() {
  dialog(
    "Settings",
    toggle("miles", "Show speeds in mph", imperial) +
      toggle("audio", "Engine sound during replay", sound) +
      btn(
        "compare",
        "Compare with baseline",
        "ChartNoAxesCombined",
        "outline",
      ) +
      btn("export", "Export & build sheet", "Download", "outline") +
      btn("reset", "Reset to baseline", "RotateCcw", "outline") +
      `<p>AeroForge runs locally. Named cars require an artist model or a GLB attachment. Original concepts use the design generator. All service views are schematics.</p><p>Specifications, costs and predicted laps are illustrative. 3D airflow uses estimated coefficients and stylized paths. The independent flow solver computes a scaled 2D field. No manufacturer validation.</p><small>${attr}</small>`,
  );
}

function full() {
  document.body.classList.toggle("focus");
  stage(false);
}
document.addEventListener("click", async (e) => {
  let el = e.target.closest("[data-act]");
  if (!el) return;
  let [act, k] = el.dataset.act.split(":");
  if (await onlineAction(act, k)) return;
  if (await extraAction(act, k, el)) return;
  switch (act) {
    case "garageMesh":
      attach(null);
      break;
    case "cloud":
      cloudDialog();
      break;
    case "openAssistant":
      modal.close();
      setPanel("ai");
      break;
    case "meshes":
      meshDialog(meshSelection);
      break;
    case "pickMesh":
      picking = picking === "mesh" ? false : "mesh";
      document.body.classList.toggle("picking", !!picking);
      if (picking) toast("Click the part on the car to edit its mesh");
      renderPanel();
      break;
    case "shapeChoice":
      shapeFirst = k === "Shape first";
      renderPanel();
      break;
    case "shapeView":
      edit({ shapeOnly: k === "Shape first" });
      break;
    case "studio":
      showPhoto = false;
      setPanel("custom");
      scrollTo(0, 0);
      break;
    case "custom":
    case "ai":
    case "engine":
    case "aero":
    case "performance":
      if (act == "engine") engine = 0;
      setPanel(act);
      break;
    case "wheels":
      setPanel("custom");
      $("rims").scrollIntoView({ block: "center" });
      $("rims").animate([{ opacity: 0.3 }, { opacity: 1 }], { duration: 650 });
      break;
    case "3d":
      showPhoto = !!c.cover && !showPhoto && view != "Engine";
      setPanel("custom");
      break;
    case "overlay":
      overlay = k;
      stage(true);
      break;
    case "part":
      engine = Number(k);
      renderPanel();
      $("panel").scrollTop = 0;
      document
        .querySelectorAll("#epins button")
        .forEach((b, i) => b.classList.toggle("chosen", i === engine));
      break;
    case "focus":
      full();
      break;
    case "pickPanel":
      picking = !picking;
      document.body.classList.toggle("picking", picking);
      if (picking) {
        $("stage").scrollIntoView({ block: "center" });
        toast("Click a painted panel on the car. Esc cancels.");
      }
      renderPanel();
      break;
    case "autoPaint":
      edit({
        paintIndex: null,
        paintSlot: null,
        fullWrap: false,
        panelPaint: {},
      });
      break;
    case "setFit": {
      const patch = {};
      for (let k of ["wheelSize", "hubDY", "frontDX", "rearDX", "offsetZ"])
        patch[k] = +$("fit" + k).value;
      modal.close();
      edit({ ...patch, wheel: c.wheel || 1 });
      break;
    }
    case "fitWheels":
      dialog(
        "Wheel alignment",
        "<p>Fine-tune the covers on this mesh. Offsets are thousandths of car length. Positive horizontal values move the wheel toward the rear.</p>" +
          [
            ["wheelSize", "Diameter", 60, 125, 100],
            ["hubDY", "Center height", -30, 30, 0],
            ["frontDX", "Front wheel position", -48, 48, 0],
            ["rearDX", "Rear wheel position", -48, 48, 0],
            ["offsetZ", "Outward offset", -18, 25, 0],
          ]
            .map(([k, label, a, b, d]) =>
              slider(
                "fit" + k,
                label,
                a,
                b,
                c[k] ?? d,
                k == "wheelSize" ? "%" : "‰",
              ),
            )
            .join("") +
          btn("setFit", "Apply alignment", "Check", "primary"),
      );
      break;
    case "paint":
      edit({ paint: k, customPaint: true });
      break;
    case "wheel":
      edit({ wheel: +k, rimColor: null });
      break;
    case "toggle":
      if (k == "miles") {
        imperial = !imperial;
        save("miles", imperial);
        settings();
        render();
        break;
      }
      if (k == "audio") {
        sound = !sound;
        save("sound", sound);
        settings();
        break;
      }
      edit(
        {
          [k]: !c[k],
          ...(k == "supercharger"
            ? { turbo: false, twin: false }
            : k == "twin"
              ? { turbo: false, supercharger: false }
              : k == "turbo"
                ? { twin: false, supercharger: false }
                : {}),
        },
        ![
          "tc",
          "esc",
          "abs",
          "launch",
          "ecu",
          "lsd",
          "clutch",
          "intake",
          "nitro",
        ].includes(k),
      );
      break;
    case "close":
      modal.close();
      break;
    case "settings":
      settings();
      break;
    case "credits":
      dialog("Sources & licenses", "<pre>" + esc(credits) + "</pre>", true);
      break;
    case "undo":
      restore(past, future);
      break;
    case "redo":
      restore(future, past);
      break;
    case "reset":
      loadCar(baseline);
      break;
    case "default":
      loadCar(vehicle(db[rowIndex.get("Porsche 911 GT3 RS")], "Sport"));
      break;
    case "filter3d":
      onlyModels = !onlyModels;
      limit = 72;
      showroom();
      break;
    case "showroom":
      showroom();
      break;
    case "more": {
      let scroll = $("list").scrollTop;
      limit += 72;
      list();
      $("list").scrollTop = scroll;
      break;
    }
    case "select":
      selected = Number(k);
      selectedTrim = "Sport";
      choose();
      break;
    case "variant":
      selectedTrim = k;
      choose();
      break;
    case "load":
      loadCar(vehicle(db[selected], selectedTrim));
      break;
    case "manual":
      dialog(
        "Add a custom car",
        '<label>Original design<input id="modelName" maxlength="48" placeholder="Project One"></label>' +
          sel("shape", Object.keys(shapes), "Coupe") +
          btn("manualLoad", "Open in studio", "Box", "primary"),
      );
      break;
    case "manualLoad":
      loadCar({
        ...make([
          "AeroForge",
          $("modelName").value.trim() || "Project One",
          $("shape").value,
        ]),
        original: true,
      });
      break;
    case "recipe":
      prompt = recipes[editing ? 0 : 1][Number(k)][1];
      $("prompt").value = prompt;
      refreshPlan();
      $("prompt").focus();
      break;
    case "reuseBrief":
      prompt = aiLast;
      $("prompt").value = prompt;
      refreshPlan();
      $("prompt").focus();
      break;
    case "undoBrief":
      if (past.length) {
        restore(past, future);
        aiStatus = "Last edit undone";
        prompt = aiLast;
        setPanel("ai");
      }
      break;
    case "intent":
      aiStatus = "";
      lastCorrection = null;
      clearTimeout(spellingTimer);
      editing = k == "Tune current";
      result = null;
      renderPanel();
      break;
    case "example":
      prompt = el.textContent.trim();
      $("prompt").value = prompt;
      refreshPlan();
      $("prompt").focus();
      break;
    case "generate":
      try {
        await planBrief();
      } catch (error) {
        console.error(error);
        aiStatus =
          "Couldn’t build that edit. Try a preset or a shorter prompt.";
        renderPanel();
      }
      break;
    case "save":
      if (c.transient) {
        toast("This image-derived model is available for this session only.");
        break;
      }
      saveDialog();
      break;
    case "commit":
      let title = $("saveas").value.trim() || c.name;
      saved.unshift({ car: c, base: baseline, title });
      modal.close();
      if (save("garage", saved)) toast("Saved to Garage");
      break;
    case "garage":
      garage();
      break;
    case "saved":
      loadCar(saved[k].car, saved[k].base);
      break;
    case "delete":
      dialog(
        "Delete this build?",
        "<p>" +
          esc(saved[k].title) +
          "</p>" +
          btn("remove:" + k, "Delete build", "Trash2", "primary") +
          btn("garage", "Cancel", "", "outline"),
      );
      break;
    case "remove":
      saved.splice(+k, 1);
      save("garage", saved);
      garage();
      break;
    case "compare":
      compare();
      break;
    case "import":
      $("importFile").click();
      break;
    case "optimize":
      optimize();
      break;
    case "applyWing":
      edit({ wing: k != "off", angle: k == "off" ? c.angle : Number(k) });
      modal.close();
      toast("Wing setting applied");
      break;
    case "tracks":
      ghost = null;
      trackDialog();
      break;
    case "sound":
      sound = !sound;
      save("sound", sound);
      trackDialog();
      break;
    case "run":
      run();
      break;
    case "records":
      dialog(
        "Track records",
        records.length
          ? "<p>Fastest times first. Select a record to race its ghost with your current build.</p>" +
              records
                .map((r, i) => ({ ...r, i }))
                .sort((a, b) => a.t - b.t)
                .map((r) =>
                  item(
                    "ghost:" + r.i,
                    time(r.t) + " · " + r.track,
                    r.car.name + " · " + r.date,
                    "Trophy",
                  ),
                )
                .join("")
          : "<p>Complete a run to save your first record.</p>" +
              btn("tracks", "Choose track", "Flag", "primary"),
      );
      break;
    case "ghost":
      ghost = records[k].car;
      track = records[k].track;
      trackDialog();
      break;
    case "capture":
      if (showPhoto) {
        let a = document.createElement("a");
        a.download = "911-studio.png";
        a.href = $("photo").src;
        a.click();
      } else $("car").toBlob((b) => download("studio.png", b));
      break;
    case "export":
      dialog(
        "Export build",
        btn("sheet", "Build sheet / PDF", "Printer", "outline") +
          (c.transient
            ? ""
            : btn("glb", "3D model · GLB", "Box", "outline") +
              btn("blend", "Blender scene · BLEND", "Box", "outline") +
              "<small>" +
              (capabilities.blender
                ? "Blender ready on this PC · Static mesh and materials"
                : "BLEND uses the local launcher and installed Blender.") +
              "</small>") +
          btn("json", "Build data · JSON", "Download", "outline") +
          (asset(c) && !c.meshID
            ? "<p>GLB exports the studio mesh with artist credits. BMW M5, M8 and Toyota Supra artwork is for noncommercial use only. See Credits for individual terms.</p>"
            : "<p>GLB exports static geometry. Save JSON to keep editing in AeroForge. Attached artwork requires the original file.</p>"),
      );
      break;
    case "sheet":
      sheet();
      break;
    case "print":
      window.print();
      break;
    case "json":
      download(
        "build.json",
        new Blob([JSON.stringify(snap(), null, 2)], {
          type: "application/json",
        }),
      );
      break;
    case "blend":
    case "glb":
      if (c.transient) {
        toast("This viewer model is for the current session only.");
        break;
      }
      if (act === "blend" && !capabilities.blender) {
        dialog(
          "Blender export",
          "<p>Open Start-AeroForge.cmd on a PC with Blender installed. You can also open a GLB in Blender using File → Import → glTF 2.0.</p>" +
            btn("export", "Back to export", "ChevronLeft", "outline"),
        );
        break;
      }
      const build = c;
      modal.close();
      showPhoto = false;
      setPanel("custom");
      dialog(
        "Exporting " + (act === "blend" ? "Blender scene" : "GLB"),
        '<p id="conversionStatus">Collecting visible surfaces…</p>',
      );
      const progress = $("conversionStatus");
      try {
        while (!$("loading").hidden)
          await new Promise((r) => setTimeout(r, 40));
        if (c !== build || !progress.isConnected || !modal.open) break;
        let m = await scene.model(
          c.modelSource || (asset(c) && !c.meshID ? artworkCredits : ""),
        );
        if (act === "blend") {
          progress.textContent =
            "Packing geometry and textures in Blender on this PC…";
          m = await convertModel(m, true);
        }
        if (!progress.isConnected || !modal.open) break;
        modal.close();
        download(
          act === "blend" ? "concept.blend" : "concept.glb",
          new Blob([m], {
            type:
              act === "blend"
                ? "application/octet-stream"
                : "model/gltf-binary",
          }),
        );
        toast("3D model exported");
      } catch (e) {
        console.error(e);
        progress.textContent =
          e.message || "3D export unavailable. Try a browser with WebGL 2.";
      }
      break;
  }
});
let rangeKey = "",
  drawReq;
document.addEventListener("input", (e) => {
  let x = e.target,
    k = x.dataset.range;
  if (x.id == "prompt") {
    prompt = x.value;
    clearTimeout(spellingTimer);
    lastCorrection = null;
    if (e.isComposing || compose) return;
    if (
      !e.inputType?.startsWith("delete") &&
      !e.inputType?.startsWith("history")
    ) {
      autocorrect(x, false);
      spellingTimer = setTimeout(() => {
        if (x.isConnected && !compose && document.activeElement === x) {
          autocorrect(x, true);
          refreshPlan();
        }
      }, 450);
    }
    refreshPlan();
    return;
  }
  if (x.id == "q") {
    query = x.value;
    limit = 72;
    list();
    return;
  }
  if (!k) return;
  if (k !== rangeKey && !["speed", "yaw"].includes(k)) {
    remember();
    rangeKey = k;
  }
  $("val" + k).textContent = x.value + x.dataset.u;
  x.style.setProperty(
    "--pct",
    (100 * (+x.value - x.min)) / (x.max - x.min) + "%",
  );
  if (k == "speed") speed = +x.value * (imperial ? 1.609344 : 1);
  else if (k == "yaw") yaw = +x.value;
  else {
    c = { ...c, [k]: +x.value };
    if (["h", "w", "l", "height", "angle"].includes(k)) delete c.area;
  }
  if (["angle", "height", "camber", "h", "w", "l"].includes(k)) {
    showPhoto = false;
    c.cover = false;
  }
  if ($("aeronum")) put("aeronum", aeroNumbers());
  stats();
  cancelAnimationFrame(drawReq);
  drawReq = requestAnimationFrame(() => {
    if (k == "speed" || k == "yaw") scene.air(speed, yaw);
    else if (["angle", "height", "camber", "h", "w", "l"].includes(k))
      stage(false);
  });
});
document.addEventListener("change", (e) => {
  let x = e.target,
    k = x.id;
  if (x.dataset.range) {
    rangeKey = "";
    render();
    return;
  }
  if (k == "brand" || k == "type") {
    filterBrand = $("brand").selectedIndex ? $("brand").value : "";
    filterType = $("type").selectedIndex ? $("type").value : "";
    limit = 72;
    list();
  }
  if (k == "refFile" && x.files[0]) scanDesign(x.files[0]);
  if (k == "refChoice" && imageBrief) {
    imageBrief.label = x.value;
    imageBrief.lock = true;
    renderPanel();
  }
  if (k === "aiMode") aiMode = x.value;
  if (k == "pick") edit({ paint: x.value, customPaint: true });
  if (k === "rimColor") edit({ rimColor: x.value, wheel: c.wheel || 1 });
  if (k === "stripeColor") edit({ stripeColor: x.value, stripe: true });
  if (k == "course") {
    track = x.value;
    ghost = null;
    trackDialog();
  }
  if (k == "importFile" && x.files.length) importCar(x.files[0]);
  if (["drive", "tyre", "motor"].includes(k)) {
    let patch = k == "motor" ? swap(c, x.value) : { [k]: x.value };
    if (k == "motor") patch.battery = undefined;
    if (x.value == "Electric")
      for (let key of [
        "twin",
        "turbo",
        "exhaust",
        "cool",
        "intake",
        "clutch",
        "supercharger",
        "headers",
        "injectors",
        "pump",
        "nitro",
      ])
        patch[key] = false;
    edit(patch);
  }
});
document.addEventListener("keydown", (e) => {
  if (modal.open) {
    if (e.key == "Enter" && $("saveas"))
      modal.querySelector("[data-act=commit]").click();
    return;
  }
  if (e.key == "Escape" && picking) {
    picking = false;
    document.body.classList.remove("picking");
    renderPanel();
    return;
  }
  if (e.key == "Escape" && document.body.classList.contains("focus")) full();
  if (
    e.key === "Enter" &&
    e.target.id === "prompt" &&
    !e.shiftKey &&
    !e.isComposing
  ) {
    e.preventDefault();
    document.querySelector("[data-act=generate]")?.click();
  }
  if (
    e.key == "z" &&
    e.ctrlKey &&
    !["TEXTAREA", "INPUT"].includes(e.target.tagName)
  ) {
    e.preventDefault();
    restore(past, future);
  }
});
let points = new Map(),
  viewport = $("viewport");
viewport.onpointerdown = (e) => {
  if (e.target.closest("button")) return;
  viewport.setPointerCapture(e.pointerId);
  points.set(e.pointerId, [e.clientX, e.clientY]);
};
viewport.onpointermove = (e) => {
  let a = points.get(e.pointerId);
  if (!a) return;
  let x = e.clientX,
    y = e.clientY,
    dx = x - a[0],
    dy = y - a[1];
  if (Math.abs(dx) + Math.abs(dy) < 1) return;
  if (showPhoto) {
    showPhoto = false;
    stage(true);
  }
  let b = [...points.entries()].find(([id]) => id !== e.pointerId)?.[1];
  if (b)
    scene.drag(
      0,
      0,
      Math.hypot(x - b[0], y - b[1]) /
        Math.max(1, Math.hypot(a[0] - b[0], a[1] - b[1])),
    );
  else scene.drag(dx, dy);
  points.set(e.pointerId, [x, y]);
};
viewport.onlostpointercapture =
  viewport.onpointercancel =
  viewport.onpointerup =
    (e) => points.delete(e.pointerId);
viewport.addEventListener(
  "wheel",
  (e) => {
    if (showPhoto) return;
    e.preventDefault();
    scene.drag(0, 0, Math.exp(-e.deltaY * 0.001));
  },
  { passive: false },
);
viewport.ondblclick = () => stage(true);
render(true);
if (unavailableAtStartup != null)
  queueMicrotask(() => {
    selected = unavailableAtStartup;
    choose();
  });

function modelFor([b, n]) {
  return read("slot." + b + " " + n, "") || specs[b + " " + n]?.[0];
}
function vehicle(row, trim) {
  let x = tuneSpec(make(row, trim)),
    link = read("slot." + row[0] + " " + row[1], null);
  return link ? { ...x, ...link, cover: false } : x;
}
function sceneControls() {
  let lbl =
    view == "Engine"
      ? "Live service view"
      : c.cover && showPhoto
        ? "Illustration"
        : c.meshID
          ? "My mesh"
          : asset(c)
            ? "3D mesh"
            : c.original
              ? "Generated design"
              : "Design study";
  put(
    "sceneTools",
    btn(
      "reference",
      lbl + " " + ic("ChevronDown", 13),
      "Box",
      "sourceTag",
      "3D model sources",
    ) +
      icon("lighting", "Sun", "Lighting & camera") +
      icon("rotate", "Rotate3d", "Auto rotate") +
      (!overlay && view == "Car"
        ? btn(
            "tour",
            "",
            "ScanEye",
            "icon " + (touring ? "lit" : ""),
            touring ? "Hide feature guide" : "Explore features",
          )
        : ""),
  );
}
function referenceOptions(x) {
  if (x.modelSource)
    return (
      "<p>" +
      esc(x.modelSource) +
      "</p>" +
      btn("online", "More models", "Globe", "outline") +
      btn("attach", "Import GLB / URL", "Link", "outline")
    );
  let e = byId.get(asset(x));
  let text = e
    ? `<p class="sourceCard"><a href="https://sketchfab.com/models/${e.uid}" target="_blank" rel="noopener">${esc(e.title)} ↗</a><br>${esc(e.artist)} · <a href="https://creativecommons.org/licenses/${e.lic}/4.0/" target="_blank" rel="noopener">CC ${e.lic.toUpperCase()} 4.0</a> · ${e.local ? "Local 3D" : "Online 3D"}</p>`
    : "<small>" +
      (x.meshID
        ? "Your attached model."
        : asset(x)
          ? "Artist model · Factory accuracy and trim are unverified."
          : "Original design. Attach a GLB to use your own mesh.") +
      "</small>";
  return (
    text +
    '<div class="grid">' +
    btn("online", "Online models", "Globe", "outline") +
    btn("attach", "Import GLB / URL", "Upload", "outline") +
    "</div>"
  );
}
function sourceTarget() {
  return modal.open && modal.querySelector('[data-act="load"],#selectedCatalog')
    ? vehicle(db[selected], selectedTrim)
    : c;
}
function references() {
  let label = esc(c.brand + " " + c.name);
  dialog(
    "3D models",
    line(label) +
      referenceOptions(c) +
      btn("featured", "Included models", "Library", "soft") +
      (asset(c)
        ? "<label>Paint material" +
          sel(
            "paintMaterial",
            ["Auto", ...scene.materialNames()],
            c.paintSlot || "Auto",
          ) +
          "</label>" +
          btn("flip", "Reverse vehicle direction", "Rotate3d", "outline") +
          (c.meshID ? btn("detach", "Unlink my model", "Box", "outline") : "")
        : "") +
      "<p>GLB attachments stay in this browser. Public references open in the Sketchfab viewer and cannot be edited in the studio.</p>" +
      btn("credits", "Model authors & licenses", "Link", "text"),
  );
}
function featured() {
  let rows = Object.keys(specs)
    .map((s) => db.findIndex((r) => r[0] + " " + r[1] == s))
    .filter((i) => i >= 0);
  dialog(
    "3D gallery · " + rows.length,
    '<p>Choose a car to open it in the studio. Some models are for noncommercial use only. Check the model credits before sharing.</p><div class="mini">' +
      rows.map((i) => carCard(db[i][0] + " " + db[i][1], i)).join("") +
      "</div>" +
      btn("showroom", "Browse full showroom", "CarFront", "outline"),
    true,
  );
}
let remotePreview = null,
  remoteChoice,
  networkSelection = [],
  networkGenerations = [];
function networkDirectory() {
  dialog(
    "Online models",
    '<input type="search" id="networkQ" placeholder="Search the online collection" value="' +
      esc(query) +
      '"><small>440 GLB choices for 199 cars · Preview a file and choose Use this model to fit it. Viewer-only listings cannot be imported. Availability varies by source.</small><div id="netList"></div>' +
      btn("showroom", "Back to showroom", "ChevronLeft", "outline"),
    true,
  );
  const input = $("networkQ");
  input.oninput = () => {
    const q = norm(input.value),
      matches = networkRows
        .filter((n) => norm(n).includes(q))
        .sort(
          (a, b) =>
            Number(!!referencesFor(b).assets.length) -
            Number(!!referencesFor(a).assets.length),
        );
    put(
      "netList",
      matches
        .map((name) => {
          const { assets, previews } = referencesFor(name);
          return item(
            "networkCar:" + rowIndex.get(name),
            name,
            assets.length ? assets.length + " import options" : "3D viewer",
            "Globe",
          );
        })
        .join("") ||
        "<p>No indexed result. Select the vehicle in Showroom to search live.</p>" +
          btn("fullSearch", "Search all names", "Search", "outline"),
    );
  };
  input.oninput();
  input.focus();
}
function remoteOptions(x) {
  const name = titleOf(x),
    { assets, previews } = referencesFor(name);
  return (
    btn("linkRemote", "Import a GLB file or link", "Link", "outline full") +
    (assets.length
      ? line("Online GLB · preview before fitting") +
        assets
          .map((e, i) =>
            item(
              "inspectRemote:" + i,
              e.title,
              esc(e.artist) +
                " · " +
                (e.bytes / 1e6).toFixed(1) +
                " MB · CC " +
                e.lic.toUpperCase(),
              "Box",
            ),
          )
          .join("")
      : "") +
    (previews.length
      ? line("Artist viewers") +
        previews
          .map((e, i) =>
            item(
              "artistView:" + i,
              e.name,
              e.author + " · View only",
              "Rotate3d",
            ),
          )
          .join("")
      : "") +
    (capabilities.cars
      ? btn(
          "generations",
          "Find CarImages generations",
          "Globe",
          "outline full",
        )
      : "")
  );
}
async function checkRemote(x, entry, gen = false) {
  const stamp = Symbol();
  remoteChoice = stamp;
  dialog(
    esc(entry.title),
    '<div id="remoteStage">Loading and checking the 3D file…</div>' +
      btn(
        entry.garage ? "garage" : "refback",
        entry.garage ? "Back to Garage" : "Back to results",
        "ChevronLeft",
        "outline",
      ),
  );
  const stage = $("remoteStage");
  try {
    let assetData = entry.direct
      ? entry.data
      : gen
        ? await loadGeneration(x, entry.id)
        : await pullVariant(entry);
    if (!stage.isConnected || stamp !== remoteChoice) return;
    if (entry.direct && assetData.root.uid) {
      const known = referencesFor(titleOf(x)).assets.find(
        (r) => r.uid === assetData.root.uid,
      );
      if (known) entry = known;
    }
    const temp = {
      ...x,
      cover: false,
      meshID: "preview",
      turn: previewDirection(assetData.root),
      reform: false,
      original: false,
      paintSlot: null,
    };
    let preview = scene.renderAlternative(temp, assetData.root);
    remotePreview = { ...assetData, car: temp, entry, gen };
    stage.innerHTML =
      '<img class="specShot" src="' +
      preview +
      '" alt="3D file preview"><p>' +
      esc(titleOf(x)) +
      " · The nose should point left for the track. Check the wheels and body before fitting.</p><p>" +
      (entry.direct
        ? "Your GLB · " + esc(entry.title)
        : gen
          ? "CarImages · Image-derived model. Session only."
          : esc(entry.artist) +
            ' · <a target="_blank" rel="noopener" href="https://sketchfab.com/models/' +
            entry.uid +
            '">Source</a> · <a target="_blank" rel="noopener" href="https://creativecommons.org/licenses/' +
            entry.lic +
            '/4.0/">CC ' +
            entry.lic.toUpperCase() +
            " 4.0</a>") +
      "</p>" +
      (entry.direct
        ? '<div class="fitStats"><b>' +
          [x.l, x.w, x.h].map((n) => n.toFixed(2)).join(" × ") +
          " m</b><small>Length × width × height · " +
          esc(x.type) +
          "</small></div>"
        : "") +
      btn("useRemote", "Use this model", "Box", "primary full") +
      btn("flipRemote", "Reverse direction", "Rotate3d", "outline full");
  } catch (e) {
    if (stage.isConnected)
      stage.textContent =
        "Could not open this file. The source may be offline or use an unsupported format. Try another result.";
  }
}
async function onlineAction(a, k) {
  if (a === "stockRetry")
    loadCar(vehicle(db[rowIndex.get(titleOf(pendingRef))], "Sport"));
  else if (a === "linkRemote") attach(pendingRef);
  else if (a === "fullSearch") {
    query = $("networkQ").value;
    filterBrand = filterType = "";
    onlyModels = false;
    showroom();
  } else if (a === "network") networkDirectory();
  else if (a === "networkCar") onlineModels(vehicle(db[k], "Sport"));
  else if (a === "artistView") {
    let m = referencesFor(titleOf(pendingRef)).previews[k];
    embedded({ ...m, user: { displayName: m.author } });
  } else if (a === "inspectRemote")
    await checkRemote(pendingRef, referencesFor(titleOf(pendingRef)).assets[k]);
  else if (a === "generations") {
    const x = pendingRef;
    dialog(
      "CarImages",
      '<div id="generationChoice">Looking for an exact make and model…</div>' +
        btn("refback", "Return to results", "ChevronLeft", "outline"),
    );
    let target = $("generationChoice");
    try {
      let list = await request("generations", { brand: x.brand, name: x.name });
      if (!target.isConnected) return true;
      networkGenerations = list;
      target.innerHTML =
        list
          .map((e, i) =>
            item(
              "ciGeneration:" + i,
              e.title,
              titleOf(x) + " · Image-derived 3D",
              "Globe",
            ),
          )
          .join("") || "No exact match available.";
    } catch {
      target.textContent =
        "No verified result for this name. Try a public model or a GLB.";
    }
  } else if (a === "ciGeneration")
    await checkRemote(pendingRef, networkGenerations[k], true);
  else if (a === "flipRemote" && remotePreview) {
    const v = remotePreview;
    v.car.turn = (v.car.turn + 2) % 4;
    $("remoteStage").querySelector("img").src = scene.renderAlternative(
      v.car,
      v.root,
    );
  } else if (a === "useRemote") {
    let record = remotePreview;
    if (!record) return true;
    let { entry, car, buf, root, gen } = record,
      meshID = "local-" + crypto.randomUUID();
    let patch = {
      meshID,
      meshEdits: {},
      turn: car.turn || 0,
      panelPaint: {},
      paintIndex: null,
      customPaint: false,
      sourceWidth: car.w,
      sourceHeight: car.h,
      cover: false,
      remoteLicense: entry.direct
        ? "User import"
        : gen
          ? "CarImages"
          : entry.lic,
      originID: gen || entry.direct ? "" : entry.uid,
      modelSource: entry.direct
        ? "Imported model · " + entry.title
        : gen
          ? "CarImages · " + entry.title
          : entry.title +
            " by " +
            entry.artist +
            " · CC " +
            entry.lic.toUpperCase() +
            " 4.0 · https://sketchfab.com/models/" +
            entry.uid,
    };
    if (gen) {
      pinSession(meshID, root);
      patch.transient = true;
    } else
      try {
        await files(meshID, buf);
        if (belongs(car))
          save("slot." + titleOf(car), {
            ...patch,
            l: car.l,
            w: car.w,
            h: car.h,
          });
      } catch {
        pinSession(meshID, root);
        patch.transient = true;
        toast(
          "Browser storage unavailable. This model is open for this session.",
        );
      }
    remotePreview = null;
    const imported = { ...car, ...patch };
    loadCar(imported);
    if (entry.garage && !patch.transient) {
      saved.unshift({ car: imported, base: imported, title: car.name });
      if (save("garage", saved)) toast("Imported and saved to Garage");
    }
  } else return false;
  return true;
}
async function planBrief() {
  let box = $("prompt"),
    search = $("aiMode")?.value || "Local";
  if (!box || refBusy) {
    if (refBusy) toast("Finishing photo analysis…");
    return;
  }
  clearTimeout(spellingTimer);
  if (
    !imageBrief &&
    /^(?:help|how (?:do|can|should|to)|what (?:can|is|should|are)|suggest|recommend|explain|show me how|why)\b/i.test(
      box.value.trim(),
    )
  ) {
    const q = box.value.toLowerCase(),
      p = calc(c);
    aiStatus = /wheel|rim|color|colour|paint/.test(q)
      ? "Try “Red body with bronze wheels and black stripes”. For a single surface use Customize → Pick panel."
      : /engine|power|turbo/.test(q)
        ? description(c) +
          " · " +
          p.hp +
          " hp. " +
          (c.motor === "Electric"
            ? "For turbos, start with a combustion swap. "
            : "") +
          "Try “Swap in a 4.0 L V8 with twin turbos and an intercooler”."
        : /drag|wing|aero|speed|track|fast/.test(q)
          ? "Your current Cd is " +
            p.cd.toFixed(3) +
            ". " +
            (c.wing
              ? "For speed, try “Remove the wing and add a flat floor”."
              : "For cornering, try “Add a rear wing at 10 degrees and a splitter”.") +
            " Compare both in Tracks."
          : "Choose Tune current to keep " +
            c.name +
            " or Create a car for a new Project One. Pick a style below, edit the text and press Enter. Try “Matte blue, silver wheels and lower by 20 mm”.";
    aiLast = "";
    prompt = "";
    result = null;
    renderPanel();
    $("panel").scrollTop = 0;
    return;
  }
  if (
    (!box.value.trim() && !imageBrief) ||
    search === "Local" ||
    !capabilities.ai
  ) {
    buildBrief();
    return;
  }
  const button = document.querySelector('[data-act="generate"]');
  let prev = button.innerHTML,
    brief = box.value,
    current = c;
  button.disabled = true;
  button.textContent =
    search === "Cloud AI" ? "Planning your edits…" : "Researching the design…";
  try {
    const tuning = intent(interpret(brief), editing, imageBrief);
    let info = await request("design", {
      prompt:
        brief.trim() ||
        "Apply the matching design or part from the reference photo.",
      preview: tuning ? studioPreview() : undefined,
      reference: imageBrief?.reference,
      meshes:
        tuning && c.meshID
          ? orderParts(partIndex(scene.getGroup()), brief, meshSelection)
          : [],
      web: search === "Cloud + web",
      state: {
        type: c.type,
        dimensions: [c.l, c.w, c.h],
        selectedMesh: meshSelection || undefined,
        motor: c.motor,
        hp: c.hp,
        drive: c.drive,
        tyre: c.tyre,
        paint: c.paint,
        parts: fitted(c),
      },
      edit: tuning,
      car: tuning ? titleOf(c) : "Project One",
    });
    if (!box.isConnected || box.value !== brief || c !== current) return;
    if (
      !Array.isArray(info.genes) ||
      !info.genes.every(Number.isFinite) ||
      info.genes.length !== 12
    )
      throw Error();
    buildBrief(info);
  } catch (e) {
    if (box.isConnected && box.value === brief && c === current) {
      try {
        buildBrief();
        aiStatus = "Cloud AI unavailable · Applied with the local designer.";
        renderPanel();
        $("panel").scrollTop = 0;
        toast("Cloud AI unavailable · Local design applied");
      } catch {
        aiStatus =
          (e.message || "Cloud AI unavailable.") +
          " Your car is unchanged. Retry or choose Local.";
        aiLast = "";
        prompt = brief;
        renderPanel();
        $("panel").scrollTop = 0;
      }
    }
  } finally {
    if (button.isConnected) {
      button.disabled = false;
      button.innerHTML = prev;
    }
  }
}
function reportHTML() {
  const research = result?.research;
  if (!research) return "";
  return (
    '<div class="sourceCard"><p>' +
    esc(research.note) +
    "</p>" +
    research.sources
      .filter((r) => /^https:\/\//.test(r.url))
      .map(
        (r) =>
          '<a href="' +
          esc(r.url) +
          '" target="_blank" rel="noopener noreferrer">' +
          esc(r.title) +
          " ↗</a>",
      )
      .join("<br>") +
    "</div>"
  );
}

let pendingRef,
  onlineRows = [];
async function onlineModels(x, q = x.brand + " " + x.name, matchOnly = false) {
  if (!matchOnly) {
    let matched = db.find((r) => r[3] === norm(q));
    if (matched && norm(titleOf(x)) !== norm(q)) x = vehicle(matched, "Sport");
  }
  pendingRef = x;
  remotePreview = null;
  if (!matchOnly)
    dialog(
      "Online models",
      `<div class="row"><input aria-label="Find reference" id="qref" value="${esc(q)}">${btn("refSearch", "Search", "Search", "primary")}</div><p>Check the artist, generation and trim before fitting. Sketchfab viewers are for visual comparison.</p>${remoteOptions(x)}${line("Live viewer search")}<div id="onlineRows">Looking for models…</div><a href="https://sketchfab.com/search?type=models&q=${encodeURIComponent(q)}" target="_blank" rel="noopener">Open search on Sketchfab ↗</a>`,
      true,
    );
  let list = $("onlineRows");
  try {
    let url =
      "https://api.sketchfab.com/v3/search?type=models&count=18&q=" +
      encodeURIComponent(q);
    let res = await fetch(url, { signal: AbortSignal.timeout(14000) });
    if (!res.ok) throw Error();
    let data = await res.json();
    if (!list.isConnected) return;
    onlineRows = data.results.filter(
      (m) =>
        /^[a-zA-Z0-9]{8,40}$/.test(m.uid) &&
        !m.isRestricted &&
        !m.isAgeRestricted &&
        (!matchOnly || matchesCatalog(m.name, x)),
    );
    list.innerHTML = onlineRows.length
      ? '<div class="grid resp">' +
        onlineRows
          .map((m, i) =>
            item(
              "embed:" + i,
              m.name,
              m.user.displayName + " · Sketchfab",
              "Box",
            ),
          )
          .join("") +
        "</div>"
      : "No references found. Try a shorter name.";
  } catch {
    list.textContent =
      "Live search unavailable. Use the direct link or attach your own GLB.";
  }
}
function embedded(m) {
  dialog(
    esc(m.name),
    `<iframe title="Interactive 3D model" width="100%" height="450" src="https://sketchfab.com/models/${m.uid}/embed?autostart=1" allow="fullscreen; xr-spatial-tracking" allowfullscreen></iframe><p>By ${esc(m.user.displayName)} · <a href="https://sketchfab.com/models/${m.uid}" target="_blank" rel="noopener">View on Sketchfab</a></p>${btn("refback", "Back to results", "ArrowLeft", "outline")}`,
    true,
  );
}
function attach(x) {
  const standalone = !x;
  if (standalone)
    x = {
      ...base("Coupe"),
      brand: "Garage",
      name: "Imported car",
      studioVersion: 3,
    };
  pendingRef = x;
  dialog(
    "Import 3D model",
    `<p>${standalone ? "Create a new Garage build" : "Fit to <b>" + esc(titleOf(x)) + "</b>"} from a self-contained model up to 120 MB. Use a single car without scenery.</p>
  <label>From your device<input type="file" id="newMesh" accept=".glb,.blend"></label>
  <small>${capabilities.blender ? "Blender ready on this PC. Open trusted files only, with packed textures. Visible meshes in the active scene will be imported." : "For BLEND, run Start-AeroForge.cmd with Blender installed. GLB works directly."}</small>
  ${standalone ? "<label>Vehicle class " + sel("importClass", ["Auto", ...Object.keys(shapes)], "Auto") + "</label>" : ""}
  <label>Length in meters<input id="mlen" min="2" max="8" placeholder="Auto fit to vehicle class" value="${standalone ? "" : x.l.toFixed(2)}" type="number" step=".01"></label>
  <details><summary>Import from a GLB link</summary>
  <label>From the web<input type="url" id="glbLink" placeholder="https://…/car.glb" autocomplete="off"></label>
  <small>Direct HTTPS links, GitHub and Hugging Face files work when the host allows browser downloads. For a viewer page, download the authorized GLB first.</small>
  <button type="button" class="primary" id="fetchGLB">Preview online GLB</button></details>
  <p id="uploadMsg" role="status">Preview before fitting. The studio centers the model, preserves proportions and aligns the wheels with the ground.</p>`,
  );
  let out = $("uploadMsg"),
    button = $("fetchGLB"),
    input = $("newMesh");
  async function preview(file) {
    if (button.disabled) return;
    button.disabled = input.disabled = true;
    try {
      const requested = +$("mlen").value,
        category = $("importClass")?.value,
        max = 120 * 1024 * 1024;
      let title, buf;
      if (file) {
        if (file.size > max) throw Error("This file exceeds 120 MB.");
        title = file.name;
        buf = await file.arrayBuffer();
        if (/\.blend$/i.test(title)) {
          out.textContent = "Converting visible meshes locally with Blender…";
          buf = await convertModel(buf);
        }
      } else {
        const url = new URL($("glbLink").value.trim());
        if (url.protocol !== "https:" || url.username || url.password)
          throw Error("Paste a public HTTPS link to a GLB.");
        if (url.hostname === "github.com" && url.pathname.includes("/blob/")) {
          url.hostname = "raw.githubusercontent.com";
          url.pathname = url.pathname.replace("/blob/", "/");
        }
        if (url.hostname === "huggingface.co")
          url.pathname = url.pathname.replace("/blob/", "/resolve/");
        title =
          url.hostname + " / " + (url.pathname.split("/").pop() || "model.glb");
        out.textContent = "Connecting to " + url.hostname + "…";
        const response = await fetch(url, {
          credentials: "omit",
          referrerPolicy: "no-referrer",
          signal: AbortSignal.timeout(90000),
        });
        if (
          !response.ok ||
          !response.body ||
          response.headers.get("content-type")?.includes("text/html")
        )
          throw Error("Use a direct GLB link or select a downloaded file.");
        const reader = response.body.getReader(),
          chunks = [];
        let size = 0;
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          size += value.byteLength;
          if (size > max || !out.isConnected) {
            await reader.cancel();
            throw Error("Maximum size is 120 MB.");
          }
          out.textContent = "Downloading · " + (size / 1e6).toFixed(1) + " MB";
          chunks.push(value);
        }
        buf = await new Blob(chunks).arrayBuffer();
      }
      out.textContent = "Checking geometry…";
      let root = await decode(buf);
      const proportion = measure(root, 1);
      let type = standalone
        ? category !== "Auto"
          ? category
          : proportion.h > 0.375
            ? "SUV"
            : proportion.h > 0.315
              ? "Sedan"
              : proportion.h < 0.265
                ? "Supercar"
                : "Coupe"
        : x.type;
      let spec = standalone
        ? {
            ...base(type),
            brand: "Garage",
            name:
              title
                .split("/")
                .at(-1)
                .replace(/\.(glb|blend)$/i, "")
                .trim()
                .slice(0, 65) || "Imported car",
            studioVersion: 3,
          }
        : x;
      const l = clamp(requested || spec.l, 2, 8),
        dims = measure(root, l);
      if (dims.w < 0.65 || dims.w > 3.6 || dims.h < 0.5 || dims.h > 4)
        throw Error(
          "Unusual vehicle proportions. Check length, remove scenery and export an upright car.",
        );
      if (out.isConnected && modal.open)
        await checkRemote(
          {
            ...spec,
            ...dims,
            sourceWidth: dims.w,
            sourceHeight: dims.h,
            meshEdits: {},
            panelPaint: {},
            paintIndex: null,
            customPaint: false,
          },
          { direct: true, garage: standalone, title, data: { buf, root } },
        );
    } catch (err) {
      out.textContent =
        err instanceof TypeError
          ? "Check the HTTPS link. If the host blocks direct access, download the GLB and choose it above."
          : err.message;
    } finally {
      button.disabled = input.disabled = false;
      input.value = "";
    }
  }
  input.onchange = () => {
    if (input.files[0]) preview(input.files[0]);
  };
  button.onclick = () => preview();
  $("glbLink").onkeydown = (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      preview();
    }
  };
}
window.addEventListener("mesherror", (e) => {
  const failed = c,
    prev = past.at(-1);
  if (
    failed.meshID &&
    read("slot." + titleOf(failed), null)?.meshID === failed.meshID
  )
    save("slot." + titleOf(failed), null);
  if (prev?.c && asset(prev.c) !== asset(failed)) {
    past.pop();
    c = prev.c;
    baseline = prev.baseline;
  } else if (asset(failed) !== asset(first)) {
    c = { ...first };
    baseline = { ...first };
  } else {
    toast(e.detail);
    return;
  }
  render(true);
  pendingRef = failed;
  dialog(
    "Model unavailable",
    "<p>" +
      esc(titleOf(failed)) +
      " · " +
      esc(e.detail) +
      "</p><p>Keep AeroForge-Models beside AeroForge-Pro.html and open Start-AeroForge.cmd. You can also try a different version below.</p>" +
      (failed.meshID && specs[titleOf(failed)]
        ? btn("stockRetry", "Use included model", "Box", "primary")
        : "") +
      btn("refback", "Find online versions", "Globe", "primary") +
      btn("linkRemote", "Import file or link", "Link", "outline"),
  );
});
function matchesCatalog(name, x) {
  if (
    /\b(?:wheel|interior|engine|chassis|rims?|motor|bodykit|lights?|part|logo|badge|door|seat|low[ -]?poly|toy|lego|cartoon|wreck|damaged|tuned|modified)\b/i.test(
      name,
    )
  )
    return false;
  let key = norm(name).replace(/^(?:free|19\d\d|20\d\d)/, ""),
    requested = norm(titleOf(x));
  if (
    !key.startsWith(requested) ||
    !/^(?:$|(?:19|20)\d\d$|3dmodel|car$|free|download)/.test(
      key.slice(requested.length),
    )
  )
    return false;
  return !db.some(
    (r) => r[3].length > requested.length && key.startsWith(r[3]),
  );
}
function lightingUI() {
  dialog(
    "Lighting & camera",
    line("Environment") +
      '<div class="btnrow">' +
      ["Studio", "Day", "Sunset", "Night", "Rain"]
        .map((k) => btn("light:" + k, k, "", "outline"))
        .join("") +
      "</div>" +
      line("Camera") +
      '<div class="btnrow">' +
      ["Hero", "Side", "Front", "Rear", "Top"]
        .map((k) => btn("angle:" + k, k, "", "outline"))
        .join("") +
      "</div>" +
      line("Render resolution") +
      seg("quality", ["1×", "1.5×", "2×"], read("res", "1.5×")) +
      btn(
        "finish",
        c.matte ? "Use gloss finish" : "Use satin finish",
        "Palette",
        "outline",
      ) +
      btn("capture", "Save viewport", "Camera", "primary"),
  );
}
function light(k) {
  $("stage").dataset.light = k;
  scene.setLight(k);
  save("light", k);
}
async function extraAction(a, k, el) {
  if (await studioAction(a, k, el)) return true;
  if (a === "alternatives" || a === "trimCompare") {
    await designGallery(a === "trimCompare");
  } else if (a === "chooseDesign") {
    modal.close();
    let x = alternatives[k];
    if (x === c) return true;
    if (x.genes) {
      edit(x);
      toast("Design applied");
    } else loadCar(x);
  } else if (a === "tour") {
    touring = !touring;
    showPhoto = false;
    stage(false);
    toast(touring ? "Choose a numbered feature" : "Feature guide hidden");
  } else if (a === "featureInfo") exploreFeature(+k);
  else if (a === "tourLink") {
    modal.close();
    touring = false;
    stage(false);
    if (k === "aero") setPanel("aero");
    else await extraAction(k, "", el);
  } else if (a === "mutate") {
    edit({
      variant: (c.variant || 0) + 1,
      area: null,
      genes: evolve(c, c.designText || "", (c.variant || 0) + 1, c.genes),
    });
  } else if (a === "sculpt") sculptControls();
  else if (a === "solve") tunnel();
  else if (a === "pauseFlow")
    el.textContent = tunnelEngine.pause() ? "Resume" : "Pause";
  else if (a === "traces")
    el.textContent = tunnelEngine.traces() ? "Tracers on" : "Tracers off";
  else if (a === "useArea") {
    modal.close();
    edit({ area: +el.dataset.m });
    toast("Projected area applied");
  } else if (a === "field") {
    let i = ["Velocity", "Pressure", "Vorticity"].indexOf(k);
    tunnelEngine.mode(i);
    el.parentElement
      .querySelectorAll("button")
      .forEach((b) => b.classList.toggle("active", b == el));
    put(
      "flowkey",
      [
        "Blue · Slower　 /　 Yellow to red · Faster",
        "Blue · Lower pressure　 /　 Red · Higher pressure",
        "Cyan · Clockwise　 /　 Red · Counterclockwise",
      ][i],
    );
  } else if (a === "reference") references();
  else if (a === "featured") featured();
  else if (a === "featuredCar") loadCar(vehicle(db[k], "Sport"));
  else if (a === "online") onlineModels(sourceTarget());
  else if (a === "refSearch") onlineModels(pendingRef, $("qref").value);
  else if (a === "refback") onlineModels(pendingRef);
  else if (a === "embed") embedded(onlineRows[k]);
  else if (a === "attach") attach(sourceTarget());
  else if (a === "detach") {
    save("slot." + c.brand + " " + c.name, null);
    modal.close();
    if (specs[titleOf(c)])
      loadCar(vehicle(db[rowIndex.get(titleOf(c))], c.trim));
    else if (belongs(c)) {
      loadCar(first);
      toast("Model unlinked. Your original GLB is still in the browser.");
    } else edit({ original: true, meshID: null });
  } else if (a === "lighting") lightingUI();
  else if (a === "light") {
    light(k);
    modal.close();
  } else if (a === "quality") {
    save("res", k);
    scene.quality(parseFloat(k));
    modal.close();
  } else if (a === "angle") {
    modal.close();
    if (view != "Car" || showPhoto) {
      showPhoto = false;
      setPanel("custom");
    }
    scene.camera(k);
  } else if (a === "rotate") {
    if (showPhoto) {
      showPhoto = false;
      stage(true);
    }
    el.classList.toggle("lit", scene.turn());
  } else if (a === "finish") {
    modal.close();
    edit({ matte: !c.matte });
  } else if (a === "flip") {
    modal.close();
    edit({
      turn: ((c.turn ?? specs[c.brand + " " + c.name]?.[9] ?? 0) + 2) % 4,
    });
  } else if (a === "labmenu") labmenu();
  else return workshopAction(a, k, el);
  return true;
}
document.addEventListener("change", (e) => {
  if (e.target.id == "paintMaterial") {
    modal.close();
    edit({
      paintIndex: null,
      paintSlot: e.target.selectedIndex ? e.target.value : null,
    });
  }
});
light(read("light", "Studio"));
scene.quality(parseFloat(read("res", "1.5×")));

let tunnelEngine;
function stopTunnel() {
  tunnelEngine?.stop();
  tunnelEngine = null;
}
modal.addEventListener("close", stopTunnel);
function tunnel() {
  if (!$("loading").hidden) {
    toast("Wait for the vehicle mesh to load.");
    return;
  }
  let W = 260,
    H = 92,
    span = c.l * 2.84,
    U = 0.039 + (speed / 300) * 0.034;
  let mask = scene.projection(W, H, span, false, 0, c.l * 0.33);
  let front = scene.projection(360, 230, 4.3, true, 0),
    area = front.reduce((n, v) => n + v, 0) * (4.3 / 360) ** 2;
  let p = calc({ ...c, area }, speed, 0);
  dialog(
    "Flow solver",
    `<div class="between"><div><h3>${esc(c.brand + " " + c.name)}</h3><small>2D side projection · ${mph(speed)} ${unit()} · 0° yaw · ${W} × ${H} cells</small></div><div class="row">${btn("traces", "Tracers", "", "outline")}${btn("pauseFlow", "Pause", "", "outline")}</div></div>${seg("field", ["Velocity", "Pressure", "Vorticity"], "Velocity")}<div><canvas id="fluid" style="width:100%;border-radius:10px"></canvas><div class="between"><small id="flowkey">Blue · Slower　 /　 Yellow to red · Faster</small><small id="steps">Initializing…</small></div></div>${mini(
      [
        ["Projected front", area.toFixed(2) + " m²"],
        ["Peak flow", '<span id="peak">—</span>'],
        ["Wake deficit", '<span id="deficit">—</span>'],
      ],
    )}<p>At ${mph(speed)} ${unit()} the projected area gives an estimated ${round(p.drag)} N of drag using Cd ${p.cd.toFixed(3)}. Apply this area to update the performance model.</p><small>Live D2Q9 lattice Boltzmann simulation using a solid silhouette, simplified boundaries and scaled viscosity. Interpret relative patterns after startup. Drag and load estimates use separate coefficients. This is not full-scale 3D CFD.</small>${btn("useArea", "Apply measured projection", "Check", "primary", "", 'data-m="' + area + '"')}`,
    true,
  );
  tunnelEngine = startFlow($("fluid"), {
    mask,
    W,
    H,
    span,
    U,
    speed,
    onTick: (step, peak, wake) => {
      if (!$("steps")) return;
      put("steps", step + " steps");
      put("peak", mph(peak) + " " + unit());
      put("deficit", wake + "%");
    },
  });
}

const catalogKeys = Object.keys(thumbs);
function carCard(name, index, action = "featuredCar") {
  if (!thumbs[name]) return item(action + ":" + index, name, "3D model", "Box");
  return btn(
    action + ":" + index,
    `<img src="${thumbs[name]}" loading="lazy" alt=""><div class="between"><b>${esc(name)}</b>${ic("ArrowUpRight", 16)}</div>`,
    "",
    "modelCard",
  );
}
function labmenu() {
  let day = Math.floor(Date.now() / 86400000),
    course = Object.keys(tracks)[day % 7],
    leader = records
      .filter((t) => t.track == course)
      .sort((a, b) => a.t - b.t)[0];
  dialog(
    "Workshop",
    `<div class="grid resp"><div class="stack">${line("Daily challenge", "<small>Local best</small>")}${item("daily:" + course, course, leader ? time(leader.t) + " · " + leader.car.name : "Set a first time on this course", "Trophy")}${line("Featured builds")}<div class="grid">${[
      day % catalogKeys.length,
      (day + 5) % catalogKeys.length,
    ]
      .map((i) =>
        carCard(
          catalogKeys[i],
          db.findIndex((r) => r[0] + " " + r[1] == catalogKeys[i]),
        ),
      )
      .join(
        "",
      )}</div>${btn("featured", "All included models", "Library", "outline")}</div><div class="grid">${[
      ["sculpt", "Body sculpt", "Shape & stance", "Dna"],
      ["systems", "Systems", "X-ray & parts", "ScanLine"],
      ["dynamics", "Dynamics", "Setup & assists", "Sliders"],
      ["soundlab", "Sound lab", "Rev & mix", "AudioLines"],
      ["photoMatch", "Photo match", "Identify a car", "ScanEye"],
      ["space", "AR & VR", "Scale preview", "Box"],
      ["exchange", "Open garage", "Share & fork", "Globe"],
      ["records", "Records", "Ghost runs", "Flag"],
      ["lighting", "Camera", "Scene & lights", "Sun"],
      ["plugins", "Extensions", "Import packs", "Layers"],
    ]
      .map((x) => item(...x))
      .join("")}</div></div>`,
    true,
  );
}
function slider(key, label, min, max, val, unit = "", step = 1) {
  return `<label class="range"><div class="between">${label}<output>${val}${unit}</output></div><input type="range" id="${key}" min="${min}" max="${max}" value="${val}" step="${step}" data-live="${unit}" style="--pct:${((val - min) / (max - min)) * 100}%"></label>`;
}
document.addEventListener("input", (e) => {
  let x = e.target;
  if (x.dataset.live == null) return;
  x.previousElementSibling.querySelector("output").textContent =
    x.value + x.dataset.live;
  x.style.setProperty(
    "--pct",
    (100 * (+x.value - x.min)) / (x.max - x.min) + "%",
  );
});
function sculptControls() {
  let g =
    c.genes ||
    (asset(c)
      ? [0.48, 0.5, 0.228, 0.44, 0.5, 0.26, 0.5, 0.55, 0.5, 0.5, 0.5, 0.5]
      : evolve(c));
  const visible = asset(c) ? [0, 2, 3, 4, 5, 7, 11] : traits.map((_, i) => i);
  const names = asset(c) ? { 2: "Roof drop", 11: "Tail height" } : {};
  dialog(
    "Body sculpt",
    `<p>${asset(c) ? "Adjust the proportions of the current 3D model. Use Undo to restore the previous shape." : "Change the silhouette of the design. These twelve curves control its surface geometry."}</p><div class="grid" style="gap:14px 30px">${visible.map((i) => slider("g" + i, names[i] || traits[i], 0, 100, round(g[i] * 100), "%")).join("")}</div><div class="btnrow">${["stripe", "canards", "openTop", "matte"].map((k, i) => (asset(c) && k === "openTop" ? "" : `<label class="check"><input type="checkbox" id="option${k}" ${c[k] ? "checked" : ""}>${["Twin stripes", "Canards", "Open roof", "Satin paint"][i]}</label>`)).join("")}</div>${btn("applyShape", "Build new surface", "Dna", "primary")}`,
    true,
  );
}
let currentSound;
function quiet() {
  if (currentSound) {
    currentSound.close().catch(() => {});
    currentSound = null;
  }
}
modal.addEventListener("close", quiet);
function soundLab() {
  dialog(
    "Sound lab",
    `<p>Preview synthesized engine tones. Adjust RPM and intake, exhaust and turbo layers while the sound plays.</p>${sel("voice", ["Inline-4", "Flat-6", "V6", "V8", "V10", "V12", "Electric"], c.motor)}${slider("rev", "Engine speed", 850, 8600, 2900, " rpm", 50)}${slider("ind", "Intake", 0, 100, c.intake ? 80 : 35, "%")}${slider("ex", "Exhaust", 0, 100, c.exhaust ? 78 : 44, "%")}${slider("whistle", "Turbo", 0, 100, c.turbo || c.twin ? 56 : 0, "%")}${btn("listen", "Play preview", "Volume2", "primary")}${btn("applyTone", "Fit selected engine & sound parts", "Check", "outline")}<small>Above 50% fits sport intake or race exhaust. Turbo above 0% adds boost with cooling.</small>`,
  );
}
function playSound(el) {
  if (currentSound) {
    quiet();
    el.textContent = "Play preview";
    return;
  }
  let ctx = (currentSound = new AudioContext()),
    out = ctx.createGain();
  out.gain.value = 0.042;
  out.connect(ctx.destination);
  let nodes = ["triangle", "sawtooth", "sine", "sine"].map((t) => {
    let o = ctx.createOscillator(),
      g = ctx.createGain();
    o.type = t;
    o.connect(g);
    g.connect(out);
    o.start();
    return [o, g];
  });
  function update() {
    let v = $("voice").value,
      z = v == "Electric",
      rpm = +$("rev").value,
      f = (rpm * (Number(v.match(/\d+/)?.[0]) || 5)) / 120;
    for (let [i, [o, g]] of nodes.entries()) {
      o.frequency.setTargetAtTime(
        [f * 0.5, f, f * 2.01, z ? rpm * 0.31 : 1080 + rpm * 0.23][i],
        ctx.currentTime,
        0.06,
      );
      g.gain.setTargetAtTime(
        (z
          ? [0, 0, 0.34, 0.21]
          : [
              +$("ex").value / 100,
              0.28,
              +$("ind").value / 125,
              +$("whistle").value / 480,
            ])[i],
        ctx.currentTime,
        0.02,
      );
    }
  }
  update();
  modal.querySelectorAll("input,select").forEach((x) => (x.oninput = update));
  el.textContent = "Stop preview";
}
const presets = {
  Comfort: [12, 32, 33, 25, 3, "Street"],
  Sport: [-14, 64, 32, 57, 2, "Sport"],
  Track: [-30, 88, 30, 82, 1, "Slick"],
  Rain: [0, 47, 32, 46, 5, "Rain"],
  Sand: [66, 28, 24, 29, 3, "Off-road"],
  Drift: [-17, 70, 35, 67, 0, "Sport"],
};
function dynamics() {
  dialog(
    "Driving dynamics",
    `<div class="btnrow">${Object.keys(presets)
      .map((k) => btn("preset:" + k, k, "", "outline"))
      .join(
        "",
      )}</div><div class="grid resp" style="gap:18px 26px">${slider("damp", "Damping", 0, 100, c.damp ?? 50, "%")}${slider("toe", "Toe", -1, 1, c.toe ?? 0, "°", 0.1)}${slider("bias", "Front brake bias", 40, 80, c.bias ?? 62, "%")}${slider("finalDrive", "Final drive", 2, 5, c.finalDrive ?? 3.4, "", 0.1)}${slider("rake", "Rear rake", -20, 45, c.rake ?? 0, " mm")}${slider("regen", "Regeneration", 0, 100, c.regen ?? 35, "%")}</div>${line("Endurance", "<small>Wear " + round(c.wear || 0) + "%</small>")}<p>Wear accumulates with repeated endurance runs. It reduces grip and power. Regeneration only affects electric or hybrid braking.</p><div class="btnrow"><label class="check"><input type="checkbox" id="wearMode" ${c.endurance ? "checked" : ""}>Enable wear</label>${btn("service", "Service car", "RotateCcw", "outline")}</div>${btn("applyDyn", "Apply settings", "Check", "primary")}`,
    true,
  );
}
const componentData = [
  [
    "Intake",
    "Air filter",
    "Catches dust before it reaches the compressor.",
    "intake",
  ],
  [
    "Intake",
    "Intake manifold",
    "Divides incoming air among cylinders.",
    "intake",
  ],
  [
    "Intake",
    "Throttle body",
    "Meters airflow in response to the accelerator.",
    "ecu",
  ],
  [
    "Intake",
    "Turbocharger",
    "Uses exhaust energy to compress intake air.",
    "turbo",
  ],
  [
    "Intake",
    "Wastegate",
    "Bypasses the turbine to control boost pressure.",
    "turbo",
  ],
  [
    "Intake",
    "Blow-off valve",
    "Relieves pressure as the throttle closes.",
    "turbo",
  ],
  [
    "Intake",
    "Supercharger",
    "A mechanically driven compressor adds boost.",
    "supercharger",
  ],
  ["Fuel", "Fuel pump", "Supplies fuel under pressure to the rail.", "pump"],
  [
    "Fuel",
    "Fuel rail",
    "Distributes high-pressure fuel to the injectors.",
    "injectors",
  ],
  [
    "Fuel",
    "Injectors",
    "Metered pulses deliver fuel into each cylinder.",
    "injectors",
  ],
  [
    "Fuel",
    "Nitrous system",
    "Adds oxidizer, requiring additional fuel flow.",
    "nitro",
  ],
  [
    "Fuel",
    "ECU & sensors",
    "Monitors load, pressure, temperature and knock to schedule combustion.",
    "ecu",
  ],
  [
    "Cooling",
    "Radiator",
    "Dissipates engine heat into ambient air.",
    "radiator",
  ],
  [
    "Cooling",
    "Intercooler",
    "Cools compressed air before it enters the engine.",
    "cool",
  ],
  [
    "Cooling",
    "Oil cooler",
    "Maintains oil viscosity during sustained high load.",
    "oil",
  ],
  [
    "Exhaust",
    "Cylinder head",
    "Contains valve ports and seals the combustion chamber.",
    "headers",
  ],
  [
    "Exhaust",
    "Headers",
    "Carry exhaust gas away from the cylinder head.",
    "headers",
  ],
  [
    "Exhaust",
    "Catalytic converter",
    "Helps convert exhaust pollutants. Emissions compliance depends on the vehicle and jurisdiction.",
  ],
  ["Exhaust", "Silencer", "Attenuates exhaust pressure waves.", "exhaust"],
  [
    "Drive",
    "Pistons & block",
    "Transfer combustion force into the connecting rods.",
  ],
  ["Drive", "Crankshaft", "Converts piston movement into rotating torque."],
  ["Drive", "Clutch", "Couples engine torque to the gearbox.", "clutch"],
  [
    "Drive",
    "Gearbox",
    "Trades wheel speed for torque through gear ratios.",
    "lsd",
  ],
  [
    "Drive",
    "Brake booster",
    "Amplifies pedal force to operate the service brakes.",
    "brake",
  ],
  ["Drive", "Strut brace", "Links suspension towers to reduce flex.", "brace"],
  [
    "Drive",
    "Belts & alternator",
    "Drive auxiliary equipment and charge the battery.",
  ],
  [
    "Electric",
    "Traction battery",
    "Stores energy for propulsion and regeneration.",
  ],
  [
    "Electric",
    "Inverter",
    "Converts DC into variable-frequency AC for the motor.",
    "ecu",
  ],
  [
    "Electric",
    "Drive motor",
    "Generates propulsion and can recover energy when slowing.",
  ],
  [
    "Electric",
    "Battery chiller",
    "Removes heat from the traction pack.",
    "radiator",
  ],
  [
    "Electric",
    "Low-voltage battery",
    "Powers controls and auxiliary electronics.",
  ],
];
function systems(
  path = c.motor == "Electric" ? "Electric" : "Intake",
  selected = 0,
) {
  let data = componentData.filter((r) => r[0] == path),
    [, name, desc, k] = data[selected],
    p = calc(c),
    other = calc({ ...c, [k]: !c[k] }),
    v = k ? parts[k] : null;
  let color = ["#38bdf8", "#fcb245", "#4ce1bc", "#ff4b57", "#ccc", "#a99aff"][
    ["Intake", "Fuel", "Cooling", "Exhaust", "Drive", "Electric"].indexOf(path)
  ];
  dialog(
    "Systems & X-ray",
    `<div class="btnrow">${["Intake", "Fuel", "Cooling", "Exhaust", "Drive", "Electric"].map((a) => btn("sys:" + a, a, "", a == path ? "primary" : "outline")).join("")}</div><div class="grid resp"><div class="xray"><svg viewBox="0 0 320 260"><g fill="#172331" stroke="#688095" stroke-width="1.6"><rect x="45" y="8" width="230" height="245" rx="62"/><path d="M55 75H265L247 208H73Z"/><rect x="98" y="75" width="124" height="118" rx="14" fill="#263544"/><path d="M113 90h94m-94 17h94m-94 17h94m-94 17h94m-94 17h94m-94 17h94"/><rect x="36" y="91" width="33" height="89" rx="8"/><rect x="251" y="91" width="33" height="89" rx="8"/></g><path d="M72 212V61H154V122H227V186H143V223" stroke="${color}" fill="none" stroke-width="4" stroke-dasharray="7 7" class="pulses"/>${data
      .map((d, i) => {
        let [x, y] = [
          [72, 212],
          [72, 61],
          [154, 61],
          [154, 122],
          [227, 122],
          [227, 186],
          [143, 186],
        ][i];
        return `<g data-act="node:${i}" transform="translate(${x} ${y})" style="cursor:pointer"><circle r="13" fill="${selected == i ? color : "#172331"}" stroke="${color}"/><text y="4" text-anchor="middle" fill="${selected == i ? "black" : "white"}">${i + 1}</text></g>`;
      })
      .join(
        "",
      )}</svg><small>Illustrative system layout · Select a numbered part</small></div><div class="stack"><div class="btnrow">${data.map((d, i) => btn("node:" + i, i + 1 + " " + d[1], "", i == selected ? "soft" : "text")).join("")}</div><h3>${name}</h3><p>${desc}</p>${
      v
        ? mini([
            ["Cost", money(v[1])],
            ["Mass", v[2] + " kg"],
            ["Δ power", (c[k] ? p.hp - other.hp : other.hp - p.hp) + " hp"],
          ]) +
          (c.motor == "Electric" && path != "Electric" && path != "Drive"
            ? "<small>Learning only for this powertrain</small>"
            : btn(
                "fit:" + k,
                c[k] ? "Remove " + v[0] : "Fit " + v[0],
                "",
                "outline",
              ))
        : ""
    }${p.warnings.map((w) => '<p class="tip">' + w + "</p>").join("")}</div></div>`,
    true,
  );
  modal
    .querySelectorAll('[data-act^="node:"]')
    .forEach(
      (el) => (el.onclick = () => systems(path, +el.dataset.act.split(":")[1])),
    );
}

function photoMatch() {
  dialog(
    "Photo match",
    `<p>Choose a photo of a single car. Image matching ranks the included 3D cars only. A top result is a suggestion, especially when the actual car is outside this set.</p><input type="file" id="photoFile" accept="image/jpeg,image/png,image/webp"><img hidden id="matchPhoto" alt="Selected car" style="width:100%;max-height:205px;object-fit:contain"><div id="matches"></div><small>Local mode compares appearance to rendered thumbnails. Neural mode downloads Transformers.js and the CLIP model on demand and processes the photo in this browser. Network access and additional memory are required.</small>${btn("clip", "Run neural match", "ScanEye", "primary")}`,
  );
  $("photoFile").onchange = async (e) => {
    let f = e.target.files[0];
    if (!f) return;
    if (f.size > 18e6) {
      put("matches", "Use an image smaller than 18 MB.");
      return;
    }
    let out = $("matchPhoto");
    out.src = URL.createObjectURL(f);
    out.hidden = false;
    try {
      await out.decode();
      let raw = visualFeatures(out);
      let scores = await Promise.all(
        catalogKeys.map(async (name) => {
          let im = new Image();
          im.src = thumbs[name];
          await im.decode();
          let f = visualFeatures(im);
          return [name, f.reduce((sum, v, i) => sum - Math.abs(v - raw[i]), 0)];
        }),
      );
      showMatches(
        scores.sort((a, b) => b[1] - a[1]),
        "Appearance suggestions",
      );
    } catch {
      if ($("matches"))
        put("matches", "Unable to read that photo. Try JPEG or PNG.");
    }
  };
}
function visualFeatures(im) {
  let a = document.createElement("canvas");
  a.width = 64;
  a.height = 32;
  let z = a.getContext("2d");
  z.fillStyle = "#282930";
  z.fillRect(0, 0, 64, 32);
  z.drawImage(im, 0, 0, 64, 32);
  let f = z.getImageData(0, 0, 64, 32).data,
    d = new Float32Array(64);
  for (let j = 7; j < 27; j++)
    for (let i = 6; i < 58; i++) {
      let idx = (j * 64 + i) * 4,
        [r, g, b] = f.slice(idx, idx + 3),
        sum = r + g + b + 1;
      d[Math.min(31, (r >> 6) * 8 + (g >> 6) * 2 + (b >> 7))]++;
      d[32 + Math.floor(j / 8) * 8 + Math.floor(i / 8)] += sum / 765;
    }
  return d;
}
function showMatches(rows, heading) {
  put(
    "matches",
    line(heading) +
      '<div class="grid">' +
      rows
        .slice(0, 4)
        .map(([name]) =>
          carCard(
            name,
            db.findIndex((r) => r[0] + " " + r[1] == name),
          ),
        )
        .join("") +
      "</div>",
  );
}
let clipPromise;
async function neuralPhoto() {
  let photo = $("matchPhoto"),
    panel = $("matches");
  if (photo.hidden) {
    panel.textContent = "Choose a photo first.";
    return;
  }
  try {
    panel.textContent = "Loading neural image matching…";
    const lib = await import(
      "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.5.2"
    );
    lib.env.allowLocalModels = false;
    lib.env.backends.onnx.wasm.numThreads = 1;
    clipPromise ??= lib.pipeline(
      "zero-shot-image-classification",
      "Xenova/clip-vit-base-patch32",
      {
        dtype: "q8",
        device: "wasm",
        progress_callback: (d) => {
          if (d.status == "progress")
            panel.textContent =
              "Downloading " + d.file + " · " + round(d.progress) + "%";
        },
      },
    );
    const fn = await clipPromise;
    panel.textContent = "Comparing vehicle classes…";
    let data = await fn(await lib.RawImage.fromURL(photo.src), catalogKeys);
    if (panel.isConnected)
      showMatches(
        data.map((x) => [x.label, x.score]),
        "CLIP suggestions",
      );
  } catch (e) {
    clipPromise = null;
    panel.textContent =
      "Neural weights or runtime could not load. Select a photo again for offline appearance matching.";
  }
}
function exchange() {
  let shared = read("shared", []);
  dialog(
    "Open garage",
    `<p>Fork a featured design to edit your own copy. Keep a collection here on this device, or send an exported JSON file to another builder. No public upload.</p><div class="grid">${btn("publishLocal", "Pin build", "Plus", "primary")}${btn("json", "Export JSON", "Download", "outline")}</div>${btn("garage", "Import from Garage", "Upload", "outline")}${shared.map((x, i) => item("fork:" + i, x.c.name, x.c.brand + " · " + calc(x.c).hp + " hp", "Layers")).join("")}${line("Featured concepts")}${briefs.map(([n, s], i) => item("brief:" + i, n, s, "Dna")).join("")}`,
  );
}
const briefs = [
  ["Monsoon", "Blue AWD rally hatchback with bronze wheels and rain tyres"],
  [
    "Solstice",
    "Copper retro V8 roadster with a long hood and round headlights",
  ],
  ["Ion", "Electric white prototype with a narrow canopy and low drag"],
];
function plugins() {
  dialog(
    "Model packs",
    `<p>Register one or more self-contained GLB models in the local showroom. Name each file using the make and model, for example <b>Ford GT40.glb</b>. Only exact catalog name matches are attached. External resources and executable plugins are excluded.</p><input type="file" multiple accept=".glb" id="pack"><div id="report" class="stack"></div>${btn("showroom", "View showroom", "CarFront", "outline")}`,
  );
  $("pack").onchange = async (e) => {
    let box = $("report");
    for (let f of e.target.files) {
      let r = db.find((row) => row[3] === norm(f.name.replace(/\.glb$/i, "")));
      let status = document.createElement("p");
      box.append(status);
      status.textContent = f.name + " · Reading";
      if (!r || f.size > 120e6) {
        status.textContent = f.name + " · Unmatched or too large";
        continue;
      }
      try {
        let b = await f.arrayBuffer();
        await decode(b);
        let meshID = "local-" + crypto.randomUUID();
        await files(meshID, b);
        save("slot." + r[0] + " " + r[1], { meshID, cover: false });
        status.textContent = f.name + " · Attached";
      } catch (err) {
        status.textContent = f.name + " · " + err.message;
      }
    }
  };
}
function spatial() {
  dialog(
    "Spatial preview",
    `<p>View a 1∶10 tabletop model in AR or inspect the vehicle at full scale in VR. Use a compatible headset or AR device and a browser that supports WebXR. Select or tap to exit.</p><p id="xrstate">Checking this device…</p><div class="grid">${btn("xr:immersive-ar", "Tabletop AR", "Box", "outline", "", "disabled")}${btn("xr:immersive-vr", "Explore VR", "Eye", "outline", "", "disabled")}</div>${btn("glb", "Export GLB instead", "Download", "primary")}`,
  );
  let label = $("xrstate");
  Promise.all(
    ["immersive-ar", "immersive-vr"].map(async (kind) => {
      try {
        let ok = await navigator.xr?.isSessionSupported(kind);
        if (ok && label.isConnected)
          modal.querySelector('[data-act="xr:' + kind + '"]').disabled = false;
        return !!ok;
      } catch {
        return false;
      }
    }),
  ).then(
    (a) =>
      (label.textContent = a.some(Boolean)
        ? "Select an available mode."
        : "WebXR is unavailable here. Export a GLB for an external viewer."),
  );
}
async function workshopAction(a, k, el) {
  if (a === "systems") systems();
  else if (a === "fit") {
    let patch = { [k]: !c[k] };
    if (["turbo", "twin", "supercharger"].includes(k))
      for (let q of ["twin", "supercharger", "turbo"])
        if (q !== k) patch[q] = false;
    edit(patch);
    modal.close();
    toast(parts[k][0] + (c[k] ? " installed" : " removed"));
  } else if (a === "sys") systems(k);
  else if (a === "photoMatch") photoMatch();
  else if (a === "clip") neuralPhoto();
  else if (a === "applyShape") {
    let patch = {
      original: !asset(c),
      reform: !!asset(c),
      area: null,
      cover: false,
      meshID: c.meshID,
      brand: c.brand,
      name: c.name,
      genes: traits.map((_, i) =>
        $("g" + i) ? +$("g" + i).value / 100 : (c.genes?.[i] ?? 0.5),
      ),
    };
    for (let key of ["stripe", "canards", "openTop", "matte"])
      if ($("option" + key)) patch[key] = $("option" + key).checked;
    modal.close();
    edit(patch);
    setPanel("custom");
  } else if (a === "daily") {
    track = k;
    ghost = null;
    trackDialog();
  } else if (a === "space") spatial();
  else if (a === "xr") {
    try {
      await scene.xr(k);
      modal.close();
    } catch (e) {
      $("xrstate").textContent = "Session unavailable. " + e.message;
    }
  } else if (a === "exchange") exchange();
  else if (a === "publishLocal") {
    save("shared", [snap(), ...read("shared", [])].slice(0, 30));
    exchange();
  } else if (a === "brief") {
    let [name, s] = briefs[k],
      x = forged(create(s, c, false).c, s, Number(k));
    loadCar({ ...x, name });
  } else if (a === "fork") {
    let x = read("shared", [])[k];
    loadCar({ ...x.c }, x.c);
    toast("Independent copy opened");
  } else if (a === "plugins") plugins();
  else if (a === "dynamics") dynamics();
  else if (a === "service") {
    edit({ wear: 0 }, false);
    dynamics();
  } else if (a === "applyDyn") {
    let patch = { endurance: $("wearMode").checked };
    for (let key of ["toe", "damp", "finalDrive", "regen", "bias", "rake"])
      patch[key] = +$(key).value;
    edit(patch, false);
    modal.close();
  } else if (a === "preset") {
    let [height, stiff, pressure, damp, tc, tyre] = presets[k];
    modal.close();
    edit({
      height,
      stiff,
      pressure,
      damp,
      tc,
      tyre,
      drive: k == "Drift" ? "RWD" : c.drive,
      esc: k != "Drift",
    });
    toast(k + " setup fitted");
  } else if (a === "soundlab") soundLab();
  else if (a === "listen") playSound(el);
  else if (a === "applyTone") {
    let motor = $("voice").value,
      ev = motor == "Electric",
      turbo = !ev && +$("whistle").value > 0;
    modal.close();
    edit({
      motor,
      turbo,
      twin: false,
      supercharger: false,
      cool: turbo,
      intake: !ev && +$("ind").value > 50,
      exhaust: !ev && +$("ex").value > 50,
    });
  } else if (a === "telemetry") telemetry();
  else if (a === "csv") telemetryCSV();
  else return false;
  return true;
}
function telemetryCSV() {
  let r = lap(c, track);
  let data = r.road.map((a) =>
    [
      a.d.toFixed(2),
      a.t.toFixed(4),
      (a.v * 3.6).toFixed(2),
      +!!a.braking,
      (a.r ? (a.v * a.v) / a.r / 9.81 : 0).toFixed(3),
      round(r.p.down * ((a.v * 3.6) / 200) ** 2),
      a.turn,
      a.k > 0 ? "right" : a.k < 0 ? "left" : "straight",
      a.ax.toFixed(3),
      a.usage.toFixed(3),
    ].join(","),
  );
  download(
    "telemetry.csv",
    new Blob(
      [
        [
          "distance_m,time_s,speed_kmh,braking,lateral_g,downforce_N,turn,direction,accel_m_s2,grip_used",
          ...data,
        ].join("\n"),
      ],
      { type: "text/csv" },
    ),
  );
}
function telemetry() {
  let r = lap(c, track);
  dialog(
    "Telemetry replay",
    `<p>${track} · Drag along the lap to inspect the load at each wheel.</p>${chart([r.road.map((q) => q.v)], 0, true)}${slider("distance", "Distance", 0, round(r.d), round(r.d * 0.25), " m")}<div id="readings" class="stack"></div><div class="grid">${btn("tracks", "Back to tracks", "Flag", "outline")}${btn("csv", "Download CSV", "Download", "primary")}</div>`,
    true,
  );
  function inspect() {
    let d = +$("distance").value,
      x = r.road.find((q) => q.d >= d) || r.road.at(-1),
      lat = x.r ? (x.v * x.v) / x.r / 9.81 : 0,
      throttle = round(100 * x.throttle),
      gear =
        c.motor == "Electric"
          ? 1
          : Math.min(7, 1 + Math.floor((x.v * 3.6) / 52));
    $("cursor")?.setAttribute(
      "transform",
      "translate(" + (580 * d) / r.d + " 0)",
    );
    let down = r.p.down * ((x.v * 3.6) / 200) ** 2,
      use = x.usage;
    put(
      "readings",
      mini([
        ["Speed", mph(x.v * 3.6) + " " + unit()],
        [
          "Throttle / brake",
          throttle + "% / " + (x.braking ? round(-100 * x.long) : 0) + "%",
        ],
        ["Lateral load", lat.toFixed(2) + " g"],
        ["Gear", gear],
        ["Downforce", round(down) + " N"],
        ["Time", time(x.t)],
      ]) +
        '<div class="between">' +
        ["FL", "FR", "RL", "RR"]
          .map((w, i) => {
            const split = x.braking
              ? (c.bias || 62) / 100
              : c.drive === "FWD"
                ? 1
                : c.drive === "RWD"
                  ? 0
                  : (c.splitAWD ?? 50) / 100;
            const share = i < 2 ? split : 1 - split,
              normal = i < 2 ? x.front : 1 - x.front;
            const side =
              1 +
              (i % 2 ? -1 : 1) *
                clamp(((x.lat / 9.81) * c.h * 0.35) / c.w, -0.55, 0.55);
            const u = round(
              100 *
                Math.hypot(
                  Math.sqrt(Math.max(0, use * use - x.long * x.long)),
                  (x.long * share) / (normal * side),
                ),
            );
            return `<div class="grip" style="--v:${Math.min(100, u)}%;--g:${u > 96 ? "#ef3246" : u > 80 ? "orange" : "#24d5a3"}"><span>${w}<br>${u}%</span></div>`;
          })
          .join("") +
        "</div><small>Estimated tire demand includes lateral load and weight transfer. Above 100% indicates possible slip. The CSV contains the underlying samples.</small>",
    );
  }
  $("distance").oninput = inspect;
  inspect();
}

function exteriorSpots() {
  return [
    [
      "Headlamps",
      [-0.44, 0.39, 0.325],
      "The lens and reflector shape the light beam. Flush surfaces can reduce the disturbance created by a lamp housing.",
      "lighting",
      "Change lighting",
    ],
    [
      "Driver assistance",
      [-0.154, 0.87, 0.025],
      "A forward camera often sits high behind the windscreen. Other systems put radar in the grille. Their fields of view depend on the installation.",
      "dynamics",
      "Driving aids",
    ],
    [
      "Infotainment",
      [-0.079, 0.57, 0.15],
      "The central display collects navigation and media controls. A performance display can also show speed, gear and load from the vehicle network.",
      "telemetry",
      "View telemetry",
    ],
    [
      "Restraints",
      [0.064, 0.6, 0.39],
      "Airbags supplement seat belts. Front, side and curtain airbags occupy different areas of the cabin. Their locations vary between models.",
      "systems",
      "Explore systems",
    ],
    [
      "Luggage space",
      [0.374, 0.54, 0.12],
      "Cabin position, rear suspension and the roofline affect the luggage compartment. Mid-engine designs can shift storage into the nose.",
      "sculpt",
      "Shape the body",
    ],
    [
      "Wheel and tyre",
      [-0.295, 0.24, 0.47],
      "Tyre pressure, compound and vertical load change how much grip is available for cornering and braking. Compare setups under the same track conditions.",
      "dynamics",
      "Tune the chassis",
    ],
    [
      "Rear wake",
      [0.475, 0.28, 0.405],
      "Air separates at the tail. A broad low-pressure wake can increase drag. Try changing the rear profile and compare the velocity deficit downstream.",
      "aero",
      "Open Aero Lab",
    ],
  ];
}
function exploreFeature(i) {
  let [label, , info, action, cta] = exteriorSpots()[i];
  dialog(
    label,
    "<small>Vehicle guide · " +
      esc(c.brand + " " + c.name) +
      "</small><p>" +
      info +
      "</p><small>Example locations for learning. Equipment varies by vehicle and trim.</small>" +
      btn("tourLink:" + action, cta, "ArrowUpRight", "primary") +
      btn("close", "Return to car", "ArrowLeft", "outline"),
  );
}
let alternatives = [];
async function designGallery(trim = false) {
  let options, labels;
  if (trim) {
    labels = ["Base", "Sport", "Track"];
    options = labels.map((t) => vehicle(db[selected], t));
  } else {
    labels = ["Current design", "Longtail", "Sprint", "Heritage"];
    let seed = (c.variant || 0) + Math.floor(Math.random() * 9e4);
    options = [
      c,
      ...[
        "streamlined narrow longtail low drag smooth",
        "angular wedge sharp cab forward short tail wide LED strip",
        "retro round headlights long hood short tail flared",
      ].map((s, i) => {
        let variant = seed + i,
          genes = evolve(c, s, variant, c.genes);
        return {
          ...c,
          genes,
          variant,
          reform: !!asset(c),
          designText: s,
          area: null,
        };
      }),
    ];
  }
  alternatives = options;
  let title = trim ? "Compare variants" : "Design alternatives";
  dialog(
    title,
    `<p>${trim ? "Concept trim packages on a common body. Select one to open it in the studio." : "Choose a new body shape with the same powertrain and paint. Drag estimates use the same speed for each design."}</p><div class="choices ${trim ? "trims" : ""}" id="gridCompare"></div>${trim ? btn("variant:" + selectedTrim, "Back to details", "ArrowLeft", "outline") : btn("alternatives", "Generate another set", "RefreshCw", "outline")}`,
    true,
  );
  let box = $("gridCompare");
  for (let i = 0; i < options.length; i++) {
    let car = options[i],
      p = calc(car, speed, 0);
    box.insertAdjacentHTML(
      "beforeend",
      btn(
        "chooseDesign:" + i,
        `<div class="compareArt" id="art${i}">Rendering…</div><div class="between"><b>${labels[i]}</b>${ic("ArrowUpRight", 16)}</div><div class="compareSpec">${trim ? p.hp + " hp · " + mph(p.top) + " " + unit() : p.cd.toFixed(3) + " Cd · " + Math.round(p.drag) + " N drag"} · ${time(lap(car, track).t)}</div>`,
        "",
        "modelCard",
      ),
    );
  }
  box.insertAdjacentHTML(
    "afterend",
    "<small>Estimated laps · " +
      esc(track) +
      " · Drag at " +
      mph(speed) +
      " " +
      unit() +
      "</small>",
  );
  for (let i = 0; i < options.length; i++) {
    await new Promise((resolve) => requestAnimationFrame(resolve));
    let car = options[i],
      src;
    try {
      if (asset(car)) src = await ready(asset(car));
      if (!box.isConnected || !modal.open) return;
      let image = scene.renderAlternative(car, src);
      $("art" + i).innerHTML =
        '<img alt="' + labels[i] + '" src="' + image + '">';
    } catch (e) {
      if (box.isConnected) $("art" + i).textContent = "3D preview unavailable";
    }
  }
}

function engineTools() {
  let e = engineSpec(c),
    [name, descriptionText, k] = components()[engine] || components()[0],
    p = calc(c);
  return `<div class="stack">${line("Engine workshop", "<small>" + e.rpm + " rpm</small>")}<div class="motorTop"><strong>${description(c)}</strong><span>${p.hp} hp</span></div>
 <div class="grid">${sel("swapKind", Object.keys(motors), e.kind)}<label class="sizeInput"><input type="number" id="litres" min=".6" max="10" step=".1" aria-label="Engine displacement in litres" value="${e.l.toFixed(1)}" ${e.l ? "" : "disabled"}>L</label></div>
 ${btn("swap", "Swap engine", "RefreshCw", "outline full")}
 ${
   e.cyl
     ? '<div class="quickparts">' +
       [
         ["turbo", "Turbo"],
         ["twin", "Twin turbo"],
         ["exhaust", "Exhaust"],
       ]
         .map(([k, t]) => btn("quick:" + k, t, "", c[k] ? "active" : ""))
         .join("") +
       "</div>"
     : ""
 }
 ${line(esc(name), "<small>" + (k && c[k] ? "Upgraded" : "Inspect") + "</small>")}<p>${descriptionText}</p>
 ${k ? toggle(k, parts[k][0], c[k], "<small>" + money(parts[k][1]) + "</small>") : ""}
 ${btn("swapPrompt", "Describe an engine swap", "Sparkles", "text")}
 <small>Illustrative front service bay · ${c.pos} powertrain layout</small></div>`;
}
document.addEventListener("change", (e) => {
  if (e.target.id == "swapKind") {
    let l = motors[e.target.value][0];
    $("litres").value = l.toFixed(1);
    $("litres").disabled = !l;
  }
});
function engineRecommendation() {
  let r = enhance(c, components()[engine]?.[2]),
    p = calc(c),
    patch = r.patch;
  dialog(
    "AI engine upgrade",
    `<p>${esc(c.name)} · ${description(c)}</p>${mini([
      ["Power", p.hp + " → " + r.p.hp + " hp"],
      ["Torque", r.p.torque + " Nm"],
      ["Parts", money(r.p.cost)],
    ])}<p>${
      Object.keys(patch)
        .filter((k) => patch[k] && !c[k])
        .map((k) => parts[k][0])
        .join(" · ") || "Recommended upgrades already installed."
    }</p><small>Ranked for power per tonne with cost and reliability penalties. Test the setup on your selected course.</small>${r.p.warnings.map((w) => '<p class="tip">' + w + "</p>").join("")}${btn("installTune", "Apply upgrades", "Check", "primary")}${btn("swapPrompt", "Tune with a prompt", "Sparkles", "outline")}`,
  );
}
async function studioAction(a, k, el) {
  if (a == "swap") {
    let kind = $("swapKind").value;
    engine = 0;
    edit(swap(c, kind, $("litres").value));
    toast(description(c) + " fitted");
  } else if (a == "quick") {
    let b = { [k]: !c[k] };
    if (k != "exhaust" && b[k])
      Object.assign(b, {
        [k == "turbo" ? "twin" : "turbo"]: false,
        supercharger: false,
        cool: true,
        clutch: true,
      });
    edit(b);
  } else if (a == "enhance") engineRecommendation();
  else if (a == "installTune") {
    modal.close();
    edit(enhance(c, components()[engine]?.[2]).patch);
    toast("Engine package installed");
  } else if (a == "swapPrompt") {
    modal.close();
    editing = true;
    prompt = "";
    setPanel("ai");
    $("prompt").placeholder =
      "Swap in a 5.0 L V8, twin turbos and race exhaust";
    $("prompt").focus();
  } else if (a == "sprint") speedDialog();
  else if (a == "raceCamera") await raceDialog();
  else if (a === "holdRace") {
    if (el.textContent === "Pause") {
      stopRun(true);
      el.textContent = "Resume";
      $("runstatus").textContent = "Paused";
    } else run(+$("scrub").value < +$("scrub").max);
  } else if (a == "raceAngle") {
    trackView?.camera(angles.indexOf(k));
    el.parentElement
      .querySelectorAll("button")
      .forEach((o) => o.classList.toggle("active", o === el));
  } else if (a == "raceAir") el.classList.toggle("active", !!trackView?.air());
  else if (a == "neuralPart") await neuralPart();
  else if (a == "refPart") {
    $("refFile").click();
  } else if (a == "clearRef") {
    imageBrief = null;
    renderPanel();
  } else if (a == "briefPart") {
    prompt = (prompt.trim() + " " + k).trim();
    $("prompt").value = prompt;
    refreshPlan();
    $("prompt").focus();
  } else return false;
  return true;
}

function liveTools() {
  return '<div id="intentCard" aria-live="polite">' + planHTML() + "</div>";
}
function planHTML() {
  let { change, notes } = readIntent(
    expand(interpret(prompt)),
    c,
    editing,
    imageBrief,
  );
  return (
    '<div class="draftTitle">' +
    ic(change ? "Sliders" : "Sparkles", 14) +
    "<b>" +
    esc(change ? "Editing " + c.name : "New · Project One") +
    "</b></div>" +
    (notes.length
      ? '<div class="tokens">' +
        notes.map((t) => "<span>" + esc(t) + "</span>").join("") +
        "</div>"
      : "")
  );
}
function refreshPlan() {
  if (!$("intentCard")) return;
  put("intentCard", planHTML());

  let target = document.querySelector('[data-act="generate"]');
  if (target)
    target.innerHTML =
      ic("Sparkles") +
      (intent(interpret(prompt.trim()), editing, imageBrief)
        ? "Apply tune"
        : "Generate car");
}
function autocorrect(x, final) {
  if (x.selectionStart !== x.selectionEnd) return;
  let out = autoText(x.value, x.selectionStart, final);
  if (!out) return;
  lastCorrection = { text: x.value, at: x.selectionStart };
  let top = x.scrollTop;
  x.value = prompt = out.value;
  x.setSelectionRange(out.caret, out.caret);
  x.scrollTop = top;
}
function undoCorrection() {
  let target = $("prompt");
  if (!target || !lastCorrection) return;
  clearTimeout(spellingTimer);
  target.value = prompt = lastCorrection.text;
  target.focus();
  target.setSelectionRange(lastCorrection.at, lastCorrection.at);
  lastCorrection = null;
  refreshPlan();
}
document.addEventListener("compositionstart", (e) => {
  if (e.target.id === "prompt") {
    compose = true;
    clearTimeout(spellingTimer);
  }
});
document.addEventListener("compositionend", (e) => {
  if (e.target.id === "prompt") {
    compose = false;
    prompt = e.target.value;
    autocorrect(e.target, false);
    refreshPlan();
  }
});
document.addEventListener("keydown", (e) => {
  if (
    e.target.id === "prompt" &&
    lastCorrection &&
    (e.ctrlKey || e.metaKey) &&
    e.key.toLowerCase() === "z"
  ) {
    e.preventDefault();
    undoCorrection();
  }
});
function creatorTools() {
  let b = imageBrief;
  return `<div class="between"><input type="file" id="refFile" accept="image/*" hidden>${btn("refPart", b ? "Replace image" : "Add image", "Image", "outline")}<small>Live spelling · Ctrl+Z to undo</small></div>${b ? `<div class="referenceBlock"><div class="row"><img src="${b.preview}" alt="Detected image outline"><div class="stack">${sel("refChoice", choices, b.label)}<small><i style="background:${b.color}"></i> ${b.color} · ${b.ratio.toFixed(2)}∶1</small></div>${icon("clearRef", "X", "Remove photo")}</div><small id="readout">Check the suggested part. Describe changes above. For an engine, include layout and litres.</small>${btn("neuralPart", "Scan with CLIP · Online download", "ScanEye", "text")}</div>` : "<small>Upload a part to fit it to this car, or use a body photo to guide an original shape.</small>"}`;
}
function partDictionary() {
  let all = {
    Body: [
      "long hood",
      "flared arches",
      "old style",
      "aggressive",
      "narrow canopy",
      "low roof",
      "round headlights",
      "short tail",
      "twin stripes",
      "open roof",
    ],
    Powertrain: [
      ...Object.keys(motors),
      "5.0 L",
      "600 hp",
      "AWD",
      "RWD",
      "FWD",
    ],
    Components: Object.values(parts).map((x) => x[0]),
    "Running gear": [
      "slick tyres",
      "rain tyres",
      "bronze wheels",
      "lower by 20 mm",
      "28 psi",
      "track suspension",
      "drift mode",
      "low drag",
    ],
  };
  return `<details class="dictionary"><summary>Browse parts & body terms</summary>${Object.entries(
    all,
  )
    .map(
      ([k, list]) =>
        line(k) +
        '<div class="wordbank">' +
        list.map((s) => btn("briefPart:" + s, s)).join("") +
        "</div>",
    )
    .join("")}</details>`;
}
async function scanDesign(file) {
  refBusy = true;
  toast("Scanning photo…");
  try {
    let b = await readPhoto(file);
    b.original = await new Promise((ok, fail) => {
      let r = new FileReader();
      r.onload = () => ok(r.result);
      r.onerror = fail;
      r.readAsDataURL(file);
    });
    imageBrief = b;
    editing = b.label !== "Car body" || editing;
    renderPanel();
    toast("Photo scanned · " + b.label);
  } catch (e) {
    toast(e.message);
  } finally {
    refBusy = false;
  }
}
async function neuralPart() {
  let b = imageBrief,
    p = $("readout");
  try {
    p.textContent = "Loading vision weights…";
    let lib = await import(
      "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.5.2"
    );
    lib.env.allowLocalModels = false;
    lib.env.backends.onnx.wasm.numThreads = 1;
    clipPromise ??= lib.pipeline(
      "zero-shot-image-classification",
      "Xenova/clip-vit-base-patch32",
      {
        dtype: "q8",
        device: "wasm",
        progress_callback: (e) => {
          if (e.status == "progress")
            p.textContent =
              "Downloading " + e.file + " · " + Math.round(e.progress) + "%";
        },
      },
    );
    let classifier = await clipPromise,
      labels = [
        "a car rear spoiler or racing wing",
        "an entire car body",
        "a sample of car paint",
        "an alloy wheel with a tyre",
        "a car exhaust pipe",
        "a turbocharger",
        "a car engine",
        "a front bumper splitter",
        "a rear bumper diffuser",
      ];
    let out = await classifier(await lib.RawImage.fromURL(b.original), labels);
    if (imageBrief !== b || !p.isConnected) return;
    b.label = choices[labels.indexOf(out[0].label)] || b.label;
    renderPanel();
    $("readout").textContent =
      "Neural suggestion · " + b.label + ". Check before fitting.";
  } catch {
    clipPromise = null;
    p.textContent =
      "Neural download unavailable. Review the local scan or select a part.";
  }
}
function buildBrief(research = null) {
  if (refBusy) {
    toast("Finishing photo analysis…");
    return;
  }
  let b = imageBrief;
  if (b && !b.lock && choices.includes(research?.referencePart))
    b.label = research.referencePart;
  let corrected = correctText($("prompt").value),
    s = expand(interpret(corrected));
  if (research?.commands) s = expand(interpret(research.commands)) + "; " + s;
  if (/^(?:undo|undo that|go back|revert)[.! ]*$/.test(s) && past.length) {
    restore(past, future);
    prompt = "";
    aiStatus = "Last change undone";
    setPanel("ai");
    return;
  }
  if (!s && !b) {
    $("prompt").focus();
    toast("Type an edit, pick a preset or add an image.");
    return;
  }
  if (b && !b.lock) {
    let candidates = [
      [/spoiler|rear wing/, "Rear wing"],
      [/exhaust|muffler/, "Exhaust"],
      [/wheel|rim/, "Wheels"],
      [/turbo/, "Turbo"],
      [/splitter/, "Splitter"],
      [/diffuser/, "Diffuser"],
    ];
    let choice = candidates.find(([r]) => r.test(s));
    if (
      (choice && b.label != "Car body") ||
      (choice && /this|attach|fit|photo|picture|image/.test(s))
    )
      b.label = choice[1];
  }
  if (b?.label === "Engine" && !parseEngine(c, s) && !parseEngine(c, b.name)) {
    toast("Include an engine layout or displacement, such as 3.5 L V6.");
    $("prompt").focus();
    return;
  }
  if (b?.label === "Engine" && !parseEngine(c, s)) s += " " + b.name;
  let change = intent(interpret(corrected), editing, b);
  const meshes = change && c.meshID ? partIndex(scene.getGroup()) : [];
  const named = meshes.length
    ? localPartEdits(corrected, meshes, c.meshEdits)
    : [];
  const operations = research?.edits?.length ? research.edits : named;
  const targeted =
    change &&
    c.meshID &&
    /(?:\b(?:part|mesh|object)\s*#?\d+\b|#\d{1,5}\b)/i.test(corrected);
  if (targeted && !operations.length) {
    aiStatus =
      "No matching edit. Select a mesh and try “Mesh #1 paint red” or “Mesh #1 raise 20 mm”.";
    aiLast = "";
    prompt = corrected;
    renderPanel();
    $("panel").scrollTop = 0;
    return;
  }
  const onlyMeshes =
    operations.length &&
    (research?.partOnly ||
      (!research?.edits?.length && !b) ||
      (!research?.commands && targeted));
  if (operations.length)
    s = onlyMeshes ? "" : expand(interpret(research?.commands || ""));
  clearTimeout(spellingTimer);
  lastCorrection = null;
  let style =
      /old[ -]?(style|school)|retro|classic|vintage|muscle|1960|1970/.test(s),
    angry = /aggressive|angry|brutal|mean|muscular/.test(s);
  let redesign =
    angry ||
    style ||
    /redesign|rebody|change (the |my |its )?(car |car.s )?(look|body|shape|design|style)|different (shape|look)|body shape|styling|canopy|wedge|retro|classic|stealth|angular|long hood|cab.forward|longtail|boxy|stripe|round (head)?light|flared|widebody|low roof|short tail|fastback|modern/.test(
      s,
    ) ||
    b?.label == "Car body";
  let previous = c;
  const nextResult = create(s, c, !!change, vehicle);
  let x = nextResult.c,
    variant = Math.floor(100000 * Math.random()),
    text = s + (research ? " " + research.style : "");
  if (
    redesign &&
    !style &&
    !angry &&
    !/canopy|wedge|retro|stealth|angular|long hood|cab.forward|longtail|boxy|stripe|round light|flared|widebody|short tail/.test(
      s,
    )
  )
    text += " sharp wide cab forward narrow canopy short tail";
  if (!change || redesign) {
    if (change && asset(c)) {
      x = {
        ...x,
        genes: evolve(c, text, variant, c.genes),
        reform: true,
        designText: text,
        variant,
        area: null,
      };
    } else {
      if (!change) {
        x.brand = "AeroForge";
        x.name = "Project One";
        x.meshID = null;
      }
      x = forged(x, text, variant, !!change);
      if (!change) x.name = "Project One";
    }
    if (style) {
      x.classic = true;
      x.genes[10] = 0.01;
      x.genes[0] = 0.791;
      x.genes[2] = 0.384;
      x.genes[3] = 0.24;
      x.genes[11] = 0.895;
      x.genes[9] = 0.866;
    }
    if (/modern|futuristic/.test(s)) x.classic = false;
    if (angry) {
      x.genes[5] = 1;
      x.genes[6] = 0.89;
      x.vents = true;
      x.split = true;
      x.skirt = true;
      x.height = Math.min(-18, x.height);
    }
    if (/low roof|chop top/.test(s)) x.h = Math.max(1.105, x.h - 0.1);
  }
  if (b) {
    if (
      b.label === "Rear wing" &&
      !/body (paint|color|colour)|paint (the )?car/.test(s)
    )
      x.paint = previous.paint;
    x = fromImage(x, b, s);
  }
  if (/quad exhaust|four pipes/.test(s)) x.tailpipes = 4;
  if (/dual exhaust|twin pipes/.test(s)) x.tailpipes = 2;
  if (!change && /muscle|vintage v8|pony car/.test(s) && !parseEngine(x, s))
    Object.assign(x, swap(x, "V8", 5.0));
  if (c.motor === "Electric" && x.motor === "Electric") {
    x.exhaust = false;
    x.turbo = false;
    x.twin = false;
  }
  x.area = null;
  refine(x, previous, s, change);
  details(x, previous, s, change);
  if (change && x.paint !== previous.paint && Number.isInteger(x.paintIndex))
    x.panelPaint = { ...x.panelPaint, [x.paintIndex]: x.paint };
  if (change && x.meshID) {
    x.sourceWidth ??= previous.w;
    x.sourceHeight ??= previous.h;
  }
  if (research) {
    if (x.genes && (!change || redesign))
      x.genes = x.genes.map((v, i) =>
        clamp(0.45 * v + 0.55 * research.genes[i], 0, 1),
      );
    if (
      !change &&
      research.paint &&
      /^#[0-9a-f]{6}$/i.test(research.paint) &&
      !/blue|red|yellow|orange|black|white|grey|pink|silver|green|bronze|gold|purple|violet|#/.test(
        s,
      )
    )
      x.paint = research.paint;
    nextResult.research = research;
  }
  if (onlyMeshes) x = { ...previous };
  if (!change) {
    meshSelection = 0;
    delete x.meshEdits;
    delete x.transient;
    delete x.modelSource;
    x.shapeOnly = shapeFirst;
  }
  if (x.original && x.genes) {
    if (
      /\b(?:full car|complete car|add details|finish the car|fully detailed|with components|add wheels|spoiler|rear wing|splitter|diffuser|wheels|rims|exhaust|headlights|canards|side skirts)\b/.test(
        s,
      ) ||
      (b && b.label !== "Car body" && b.label !== "Paint")
    )
      x.shapeOnly = false;
    if (
      /(?:shape|body|silhouette|shell) only|only (?:the )?(?:body|shape|silhouette)|no (?:components|parts)|without (?:components|parts)/.test(
        s,
      )
    )
      x.shapeOnly = true;
  }
  const meshCount = applyEdits(x, operations, meshes);
  if (meshCount) x.area = null;
  const edits = diffSummary(x, previous);
  if (meshCount)
    edits.unshift(
      meshCount === 1
        ? "Mesh #" + operations[0].id + " updated"
        : meshCount + " meshes updated",
    );
  if (change && !!x.shapeOnly !== !!previous.shapeOnly)
    edits.unshift(x.shapeOnly ? "Shape first" : "Full car");
  if (
    change &&
    !b &&
    !edits.length &&
    !Object.keys(x).some(
      (k) =>
        ![
          "area",
          "cover",
          "brief",
          "sourceWidth",
          "sourceHeight",
          "customPaint",
        ].includes(k) &&
        JSON.stringify(x[k] ?? false) !== JSON.stringify(previous[k] ?? false),
    )
  ) {
    aiStatus =
      x.motor === "Electric" && /exhaust|turbo/.test(s)
        ? "This car is electric. Swap to a combustion engine first."
        : "No new changes detected. Try a preset, a paint color or a specific part.";
    aiLast = corrected;
    result = null;
    renderPanel();
    $("panel").scrollTop = 0;
    return;
  }
  remember();
  result = nextResult;
  aiLast = corrected;
  aiStatus = change
    ? (edits.slice(0, 6).join(" · ") || "Build settings updated") +
      (edits.length > 6 ? " · +" + (edits.length - 6) + " more" : "")
    : "Project One · " +
      x.type +
      (x.shapeOnly ? " · Shape first" : " · Full car");
  if (research) aiStatus = "Cloud AI · " + aiStatus;
  if (change && !edits.length && b == null)
    aiStatus = "No visible change. Try naming a part or choose a style below.";
  x.brief = corrected || "Photo · " + b?.label;
  c = x;
  result.c = x;
  baseline = change
    ? previous
    : { ...base(c.type), original: true, brand: "AeroForge" };
  if (!change) baseline.name = c.type + " template";
  showPhoto = false;
  editing = true;
  prompt = "";
  imageBrief = null;
  render(!change);
  if (b?.label === "Rear wing" || b?.label === "Exhaust") scene.camera("Rear");
  scrollTo(0, 0);
  $("panel").scrollTop = 0;
  toast(
    b
      ? b.label + " reference applied"
      : change
        ? "Current build updated"
        : "Project One created",
  );
}

function speedDialog() {
  const p = calc(c),
    car = ghost || baseline;
  let factor = imperial ? 1.609344 : 1;
  function row(lo, hi) {
    let a = splits(car, lo * factor, hi * factor),
      b = splits(c, lo * factor, hi * factor);
    return [
      lo + "–" + hi + " " + unit(),
      a ? a.time.toFixed(2) + " s" : "—",
      b ? b.time.toFixed(2) + " s" : "—",
      a && b
        ? (b.time > a.time ? "+" : "") + (b.time - a.time).toFixed(2) + " s"
        : "—",
    ];
  }
  dialog(
    "Speed calculator",
    `${line(esc(c.name), "<small>" + description(c) + "</small>")}${mini([
      ["Top speed", mph(p.top) + " " + unit()],
      ["0–60 mph", (splits(c, 0, 96.56064)?.time.toFixed(2) || "—") + " s"],
      ["¼ mile", (p.quarter?.toFixed(2) || "—") + " s"],
    ])}
 <div class="grid"><label>From · ${unit()}<input type="number" id="vmin" min="0" max="650" step="1" value="1"></label><label>To · ${unit()}<input type="number" id="vmax" min="1" max="650" step="1" value="60"></label></div>
 <div id="customTime" class="customTime"></div>
 ${table([["Split", "Baseline", "Current", "Change"], row(0, 60), row(1, 60), row(0, 100), row(60, 100), row(100, 200), row(0, 200)])}
 <small>Estimated dry straight-line acceleration. A dash means the requested speed was unreachable in the 90-second window. Use Settings for mph or km/h.</small>
 ${btn("tracks", "Back to track", "Flag", "primary")}`,
  );
  function compute() {
    let u = +$("vmin").value,
      v = +$("vmax").value,
      t = splits(c, u * factor, v * factor),
      s = splits(car, u * factor, v * factor);
    $("customTime").textContent = t
      ? u +
        " → " +
        v +
        " " +
        unit() +
        "    ·    " +
        t.time.toFixed(3) +
        " s" +
        (s
          ? "    ·    " +
            (s.time > t.time ? "−" : "+") +
            Math.abs(s.time - t.time).toFixed(3) +
            " s vs baseline"
          : "")
      : u >= v || u < 0
        ? "Enter a higher end speed."
        : "Speed outside the simulated range.";
  }
  $("vmin").oninput = $("vmax").oninput = compute;
  compute();
}
async function raceDialog() {
  if (view === "Engine" || overlay || showPhoto) {
    showPhoto = false;
    setPanel("custom");
  }
  while (!$("loading").hidden) await new Promise((r) => setTimeout(r, 40));
  const sim = lap(c, track),
    other = lap(ghost || baseline, track);
  dialog(
    "Track camera",
    `<div class="between"><div><h3>${esc(c.name)} · ${esc(track)}</h3><small>${description(c)} · ${calc(c).hp} hp · ${calc(c).cd.toFixed(3)} Cd</small></div>${btn("raceAir", "Airflow", "Wind", "outline")}</div>
 <div class="trackWindow"><canvas id="raceCanvas"></canvas><div class="turnTag"><b id="bend">GRID</b><div><i id="loadBar"></i></div></div><svg class="lapMini" viewBox="0 0 408 253"><path d="${sim.route.path}" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round"/><circle id="dot" r="14" fill="#ff193b" stroke="white" stroke-width="4"/></svg><div class="racehud"><strong id="velocity">0</strong> ${unit()} <b id="gear">1</b></div><div id="clock">0:00.000</div></div>
 <div class="between"><small id="telem">Waiting on the grid</small></div>
 <div class="replayControls">${seg("raceAngle", angles, "Chase")}${sel("pace", ["1×", "3×", "6×", "10×"], "3×")}</div>
 <div class="replayControls">${btn("run", "Run simulation", "Play", "primary", "", 'id="run"')}${btn("holdRace", "Pause", "", "outline", "", 'id="pauseRace"')}<input id="scrub" aria-label="Seek through lap" type="range" value="0" min="0" max="${sim.t}" step=".01"></div>
 <small id="runstatus">Drag to any bend · ${sim.route.turns} turns · ${(sim.d / 1000).toFixed(2)} km · Estimated grip</small><div class="grid">${btn("tracks", "Timing & records", "Flag", "outline")}${btn("sprint", "Speed calculator", "Timer", "outline")}</div>`,
    true,
  );
  try {
    trackView = raceView(
      $("raceCanvas"),
      scene.getGroup(),
      scene.studioMap(),
      c,
      track,
      sim,
    );
    $("pauseRace").disabled = true;
    $("scrub").oninput = () => {
      stopRun(true);
      $("pauseRace").disabled = false;
      $("pauseRace").textContent = "Resume";
      $("runstatus").textContent = "Paused · Drag to inspect a corner";
      paintRun(other, sim, +$("scrub").value);
    };
    paintRun(other, sim, 0);
  } catch (e) {
    console.error(e);
    trackDialog();
    toast("Track camera needs graphics acceleration.");
  }
}

function finishTools() {
  const option = (k, t) => btn("toggle:" + k, t, "", c[k] ? "active" : "");
  return (
    '<div class="finishTools">' +
    btn("sculpt", "Shape", "Sliders") +
    option("matte", "Satin") +
    option("stripe", "Stripes") +
    (asset(c)
      ? btn(
          "pickPanel",
          picking
            ? "Cancel"
            : Number.isInteger(c.paintIndex)
              ? "Panel " + (c.paintIndex + 1)
              : "Pick panel",
          "Pipette",
          picking ? "active" : "",
        ) +
        option("fullWrap", "Wrap") +
        btn("autoPaint", "Auto", "RefreshCw")
      : "") +
    "</div>" +
    (asset(c)
      ? '<div class="swatchRow"><label>Rims <input type="color" id="rimColor" value="' +
        (c.rimColor || ["#373b42", "#d3d7dd", "#dd9b4b", "#818b9b"][c.wheel]) +
        '"></label><label>Stripes <input type="color" id="stripeColor" value="' +
        (c.stripeColor || "#f6f8ff") +
        '"></label></div>'
      : "")
  );
}
viewport.addEventListener("click", (e) => {
  if (!picking || e.target.closest("button")) return;
  const isMesh = picking === "mesh";
  const index = scene.pickFinish(e.clientX, e.clientY, isMesh);
  if (index === null) {
    toast("Click a body surface");
    return;
  }
  picking = false;
  document.body.classList.remove("picking");
  if (isMesh) {
    renderPanel();
    meshDialog(index);
    return;
  }
  edit({
    paintIndex: index,
    paintSlot: null,
    customPaint: true,
    paint: c.panelPaint?.[index] || c.paint,
  });
  toast("Selected material " + (index + 1) + " · Choose a color");
  if (matchMedia("(max-width:860px)").matches) $("tabs").scrollIntoView();
});
