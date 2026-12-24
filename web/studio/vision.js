import { clamp } from "./physics";
import { evolve } from "./genesis";
// Local visual descriptor. Sample the foreground silhouette and dominant paint from one image.
export async function readPhoto(file) {
  if (!file || !file.type.startsWith("image/") || file.size > 25000000)
    throw Error("Select a photo up to 25 MB.");
  let pic = await createImageBitmap(file),
    canvas = document.createElement("canvas"),
    W = 192,
    H = 144,
    ctx = canvas.getContext("2d", { willReadFrequently: true });
  canvas.width = W;
  canvas.height = H;
  ctx.drawImage(pic, 0, 0, W, H);
  const thumb = document.createElement("canvas"),
    factor = Math.min(1, 640 / Math.max(pic.width, pic.height));
  thumb.width = Math.max(1, Math.round(pic.width * factor));
  thumb.height = Math.max(1, Math.round(pic.height * factor));
  thumb.getContext("2d").drawImage(pic, 0, 0, thumb.width, thumb.height);
  const reference = thumb.toDataURL("image/jpeg", 0.88);
  let rgb = ctx.getImageData(0, 0, W, H).data;
  const pixel = (x, y) => 4 * (y * W + x);
  let border = [[], [], []];
  for (let x = 0; x < W; x++)
    for (let y of [0, 1, H - 2, H - 1])
      for (let k = 0; k < 3; k++) border[k].push(rgb[pixel(x, y) + k]);
  let bg = border.map((a) => a.sort((u, v) => u - v)[a.length >> 1]);
  let histogram = new Map(),
    columns = Array.from({ length: W }, () => []),
    dots = [],
    diff = [];
  for (let y = 1; y < H - 1; y++)
    for (let x = 1; x < W - 1; x++) {
      let p = pixel(x, y),
        [r, g, b, a] = rgb.subarray(p, p + 4),
        d = Math.hypot(r - bg[0], g - bg[1], b - bg[2]);
      if (a < 100) continue;
      diff.push(d);
    }
  diff.sort((a, b) => a - b);
  let threshold = clamp(
    (diff[Math.floor(0.6 * diff.length)] || 0) * 0.7,
    33,
    105,
  );
  for (let y = 1; y < H - 1; y++)
    for (let x = 1; x < W - 1; x++) {
      let p = pixel(x, y),
        [r, g, b, a] = rgb.subarray(p, p + 4),
        d = Math.hypot(r - bg[0], g - bg[1], b - bg[2]);
      if (a < 110 || (d < threshold && rgb[3] > 110)) continue;
      let sat = Math.max(r, g, b) - Math.min(r, g, b);
      let bin = (r >> 5) * 64 + (g >> 5) * 8 + (b >> 5),
        entry = histogram.get(bin) || [0, 0, 0, 0, 0];
      entry[0]++;
      entry[1] += r;
      entry[2] += g;
      entry[3] += b;
      entry[4] += 1 + sat * 0.05;
      histogram.set(bin, entry);
      columns[x].push(y);
      dots.push([x, y]);
    }
  if (dots.length < 44)
    throw Error("No clear outline found. Try a contrasting background.");
  let common = [...histogram.values()].sort((a, b) => b[4] - a[4])[0],
    color =
      "#" +
      common
        .slice(1, 4)
        .map((x) =>
          Math.round(x / common[0])
            .toString(16)
            .padStart(2, "0"),
        )
        .join("");
  function quant(a, q) {
    return a[Math.floor(q * (a.length - 1))];
  }
  let xs = dots.map((p) => p[0]).sort((a, b) => a - b),
    ys = dots.map((p) => p[1]),
    x0 = quant(xs, 0.01),
    x1 = quant(xs, 0.99),
    y0 = quant(ys, 0.01),
    y1 = quant(ys, 0.99),
    w = Math.max(1, x1 - x0),
    h = Math.max(1, y1 - y0),
    ratio = (w / H / (h / W)) * (pic.width / pic.height) * (H / W) ** 2;
  let outline = Array.from({ length: 13 }, (_, i) => {
    let a = [];
    for (
      let x = Math.max(x0, Math.round(x0 + (w * i) / 12) - 4);
      x <= Math.min(x1, Math.round(x0 + (w * i) / 12) + 4);
      x++
    )
      a.push(...columns[x]);
    return a.length
      ? clamp(
          1 -
            (quant(
              a.sort((a, b) => a - b),
              0.08,
            ) -
              y0) /
              h,
          0,
          1,
        )
      : 0.5;
  });
  let area = clamp(dots.length / (w * h), 0, 1),
    rise = outline[6] - (outline[1] + outline[11]) * 0.5;
  // Nearest prototype in aspect, silhouette occupancy and roof rise.
  let proto = [
    ["Rear wing", 4, 0.34, 0],
    ["Rear wing", 2.5, 0.29, 0.08],
    ["Car body", 2.42, 0.72, 0.44],
    ["Car body", 1.65, 0.78, 0.37],
    ["Wheels", 1, 0.8, 0.34],
    ["Exhaust", 2, 0.55, 0.02],
    ["Turbo", 1.14, 0.64, 0.06],
  ];
  const score = ([, r, a, v]) =>
    Math.log(Math.max(0.01, ratio) / r) ** 2 +
    (area - a) ** 2 * 2 +
    (rise - v) ** 2;
  let label = proto.sort((a, b) => score(a) - score(b))[0][0];
  let name = file.name.toLowerCase().replace(/[_-]/g, " ");
  if (/spoiler|wing|ducktail|spolier/.test(name)) label = "Rear wing";
  else if (/rim|wheel|alloy/.test(name)) label = "Wheels";
  else if (/exhaust|exost|muffler/.test(name)) label = "Exhaust";
  else if (/turbo|compressor/.test(name)) label = "Turbo";
  else if (/motor|engine|\bv(6|8|10|12)\b/.test(name)) label = "Engine";
  else if (/car|coupe|sedan/.test(name)) label = "Car body";
  // Build a small, local wheel-face image. Background removal follows only
  // border-connected pixels, so dark spokes remain even on a light backdrop.
  const background = new Uint8Array(W * H),
    queue = [],
    nearBackground = (x, y) => {
      let p = pixel(x, y);
      return (
        rgb[p + 3] < 100 ||
        Math.hypot(rgb[p] - bg[0], rgb[p + 1] - bg[1], rgb[p + 2] - bg[2]) <
          Math.max(24, threshold * 0.72)
      );
    };
  for (let x = 0; x < W; x++)
    for (let y of [0, H - 1]) {
      let i = y * W + x;
      if (!background[i] && nearBackground(x, y)) {
        background[i] = 1;
        queue.push(i);
      }
    }
  for (let y = 1; y < H - 1; y++)
    for (let x of [0, W - 1]) {
      let i = y * W + x;
      if (!background[i] && nearBackground(x, y)) {
        background[i] = 1;
        queue.push(i);
      }
    }
  for (let at = 0; at < queue.length; at++) {
    let i = queue[at], x = i % W, y = (i / W) | 0;
    for (let [nx, ny] of [
      [x - 1, y],
      [x + 1, y],
      [x, y - 1],
      [x, y + 1],
    ]) {
      if (nx < 0 || nx >= W || ny < 0 || ny >= H) continue;
      let ni = ny * W + nx;
      if (!background[ni] && nearBackground(nx, ny)) {
        background[ni] = 1;
        queue.push(ni);
      }
    }
  }
  const faceCanvas = document.createElement("canvas");
  faceCanvas.width = faceCanvas.height = 256;
  const faceCtx = faceCanvas.getContext("2d", { willReadFrequently: true });
  let side = Math.max(w, h) * 1.16,
    sx = (x0 + x1) / 2 - side / 2,
    sy = (y0 + y1) / 2 - side / 2;
  faceCtx.drawImage(canvas, sx, sy, side, side, 0, 0, 256, 256);
  let facePixels = faceCtx.getImageData(0, 0, 256, 256);
  for (let y = 0; y < 256; y++)
    for (let x = 0; x < 256; x++) {
      let ox = Math.floor(sx + ((x + 0.5) / 256) * side),
        oy = Math.floor(sy + ((y + 0.5) / 256) * side),
        p = 4 * (y * 256 + x);
      if (
        ox < 0 ||
        ox >= W ||
        oy < 0 ||
        oy >= H ||
        background[oy * W + ox]
      )
        facePixels.data[p + 3] = 0;
    }
  faceCtx.putImageData(facePixels, 0, 0);
  ctx.strokeStyle = "#fff9";
  ctx.lineWidth = 1;
  ctx.strokeRect(x0, y0, w, h);
  ctx.strokeStyle = "#fc3148";
  ctx.lineWidth = 2;
  ctx.beginPath();
  outline.forEach((y, i) => ctx.lineTo(x0 + (w * i) / 12, y0 + h * (1 - y)));
  ctx.stroke();
  pic.close();
  return {
    reference,
    preview: canvas.toDataURL(),
    label,
    ratio,
    area,
    rise,
    color,
    rimFace: faceCanvas.toDataURL("image/png"),
    outline,
    name: name.slice(0, 85),
  };
}
export const choices = [
  "Rear wing",
  "Car body",
  "Paint",
  "Wheels",
  "Exhaust",
  "Turbo",
  "Engine",
  "Splitter",
  "Diffuser",
];
export function fromImage(c, b, s) {
  let { label, outline, ratio, area, color } = b,
    gradient = outline[6] - (outline[2] + outline[10]) * 0.5,
    unit = (x) => clamp(x, 0, 1);
  if (label === "Rear wing") {
    c.wing = true;
    c.area = null;
    c.wingProfile = {
      span: clamp(0.72 + 0.047 * ratio, 0.76, 1.126),
      chord: clamp(0.205 + 0.18 * area, 0.2, 0.403),
      rise: clamp(0.17 + 0.38 * area, 0.18, 0.53),
      color: /black|carbon/i.test(s) ? "#171820" : color,
      curve: Array.from(
        { length: 7 },
        (_, i) =>
          Math.round(1000 * (outline[i] + outline[12 - i]) * 0.5) / 1000,
      ),
    };
    if (!/angle|degrees|°/.test(s))
      c.angle = Math.round(clamp(4 + area * 14 + gradient * 4, 2, 21));
    if (/bigger|large|wider|huge/i.test(s)) c.wingProfile.span = 1.12;
  } else if (label === "Wheels") {
    c.wheel = /gold|bronze/.test(s)
      ? 2
      : parseInt(color.slice(1, 3), 16) > parseInt(color.slice(5, 7), 16) + 25
        ? 2
        : area > 0.74
          ? 1
          : 3;
    c.rimImage = b.rimFace || null;
  }
  else if (label === "Exhaust") {
    c.exhaust = true;
    c.tailpipes = ratio > 1.56 ? 4 : 2;
  } else if (label === "Turbo") {
    c.twin = /twin|double/.test(s) || ratio > 1.7;
    c.turbo = !c.twin;
    c.cool = true;
    c.supercharger = false;
  } else if (label === "Paint") c.paint = color;
  else if (label === "Splitter") c.split = true;
  else if (label === "Diffuser") c.diff = true;
  else if (label === "Car body") {
    let g = c.genes ? [...c.genes] : evolve(c, s);
    let cabin = outline.indexOf(Math.max(...outline)) / 12;
    g[0] = unit(0.58 * g[0] + 0.42 * cabin);
    g[1] = unit(0.6 * g[1] + area * 0.4);
    g[4] = unit(g[4] * 0.55 + outline[1] * 0.45);
    g[11] = unit(0.46 * g[11] + 0.54 * outline[11]);
    g[2] = unit(g[2] * 0.62 + 0.38 * (1 - gradient));
    c.genes = g;
    c.area = null;
    if (
      !/red|green|silver|grey|black|blue|orange|yellow|white|violet|purple|#|keep.*paint/.test(
        s,
      )
    )
      c.paint = color;
    if (!/same height/.test(s))
      c.h = clamp(0.76 * c.h + (0.24 * c.l) / clamp(ratio, 2, 4.7), 1.08, 2.18);
  }
  return c;
}
const dictionary = {
  spoler: "spoiler",
  spiler: "spoiler",
  spoilr: "spoiler",
  spoylar: "spoiler",
  spolir: "spoiler",
  exhost: "exhaust",
  exhuast: "exhaust",
  exaust: "exhaust",
  exaost: "exhaust",
  exhast: "exhaust",
  exausts: "exhaust",
  exausth: "exhaust",
  exhauste: "exhaust",
  turo: "turbo",
  tubo: "turbo",
  tourbo: "turbo",
  trubos: "twin turbo",
  torbo: "turbo",
  turbbo: "turbo",
  enginr: "engine",
  engnie: "engine",
  enigne: "engine",
  engene: "engine",
  moter: "motor",
  diffruser: "diffuser",
  difusser: "diffuser",
  diffuzer: "diffuser",
  suspention: "suspension",
  aggresiv: "aggressive",
  agressivee: "aggressive",
  agresiv: "aggressive",
  agressiveely: "aggressively",
  litrs: "litres",
  ltrs: "litres",
  tyer: "tyre",
  wheeles: "wheels",
  styel: "style",
  gry: "grey",
  blak: "black",
  blck: "black",
  bleu: "blue",
  whte: "white",
  greeen: "green",
  purpel: "purple",
  mattee: "matte",
  matteblack: "matte black",
  orginal: "original",
  twintrubo: "twin turbo",
  dont: "don't",
  cant: "can't",
  shoud: "should",
  alos: "also",
  witout: "without",
  agrasive: "aggressive",
  stramlined: "streamlined",
  mahindara: "Mahindra",
  mahindar: "Mahindra",
  ferarri: "Ferrari",
  ferrarri: "Ferrari",
  porche: "Porsche",
  porshe: "Porsche",
  lamborgini: "Lamborghini",
  mercedez: "Mercedes",
  toyato: "Toyota",
  desgin: "design",
  desing: "design",
  agressiv: "aggressive",
  remvoe: "remove",
  chang: "change",
  chnage: "change",
  plase: "please",
  mak: "make",
  tuneing: "tuning",
  exost: "exhaust",
  exoust: "exhaust",
  exhust: "exhaust",
  exast: "exhaust",
  exhausts: "exhaust",
  brozne: "bronze",
  stlye: "style",
  spoliers: "spoilers",
  generat: "generate",
  spolier: "spoiler",
  spoyler: "spoiler",
  spoilor: "spoiler",
  engin: "engine",
  engien: "engine",
  engne: "engine",
  engain: "engine",
  tubro: "turbo",
  trubo: "turbo",
  turbos: "turbo",
  agressive: "aggressive",
  agresive: "aggressive",
  aggresive: "aggressive",
  difuser: "diffuser",
  bumber: "bumper",
  bonet: "bonnet",
  hoodd: "hood",
  aerodyanmic: "aerodynamic",
  aerodynemics: "aerodynamics",
  modifiy: "modify",
  tyers: "tyres",
  litters: "litres",
  whells: "wheels",
  weels: "wheels",
  whels: "wheels",
  breaks: "brakes",
  rimm: "rim",
  creat: "create",
  shap: "shape",
  colur: "colour",
  shuld: "should",
  wit: "with",
  plz: "please",
  giv: "give",
  hav: "have",
  maek: "make",
  dis: "this",
  nd: "and",
  u: "you",
  gime: "give me",
};

// One edit or adjacent transposition within the automotive vocabulary.
// Keep names, units and identifiers intact, and never choose an ambiguous correction.
const words =
  "accelerate acceleration aerodynamics aerodynamic aggressive adjustable alternator aluminium angular battery bonnet brakes bronze bumper calipers camber carbon chassis classic clutch coilovers colour compressor convertible coolant cooling cylinder cylinders diffuser displacement downforce electric engine exhaust exterior fastback fender front gearbox graphite headlights horsepower hybrid injectors intake intercooler interior metallic midnight mirrors nitrous original performance radiator racing remove replace retrofit silver spoiler sportscar splitter supercharger supercharged suspension titanium transmission turbocharger turbocharged wheels wheelbase windows windshield canards heritage lowered modern muscle orange paint power purple round sporty steering streamlined throttle tyres vehicle vintage wider yellow".split(
    " ",
  );
const known = new Set(
  words.concat(
    "already create tyres lights lower sport wheel silver extra faster vintage speed shift black track custom value white change make design sharp right shape speed super project engine without really boost fuel white installed little bigger rubber bonnet diesel horse power metallic street grille wheel glossy bright straight four three render start".split(
      " ",
    ),
  ),
);
const memo = new Map();
function one(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length === b.length)
    return (
      a.slice(i + 1) === b.slice(i + 1) ||
      (a[i] === b[i + 1] &&
        a[i + 1] === b[i] &&
        a.slice(i + 2) === b.slice(i + 2))
    );
  return (
    a.slice(i + Number(a.length > b.length)) ===
    b.slice(i + Number(b.length > a.length))
  );
}
export function spell(m) {
  let w = m.toLowerCase();
  if (Object.hasOwn(dictionary, w)) return dictionary[w];
  if (w.length < 5 || w.length > 16 || known.has(w) || m === m.toUpperCase())
    return m;
  if (!memo.has(w)) {
    let choices = words.filter(
      (t) => t.length >= 6 && t.length >= w.length - 1 && one(w, t),
    );
    if (memo.size > 1500) memo.clear();
    memo.set(w, choices.length === 1 ? choices[0] : "");
  }
  return memo.get(w) || m;
}
export function polish(text) {
  let s = text
    .replace(/(?<![#\w])([a-z]+)\b/gi, spell)
    .replace(/\b(\w+)\s+\1\b/gi, "$1")
    .replace(/\s+/g, " ")
    .replace(/\bv\s*[- ]?\s*(6|8|10|12)\b/gi, "V$1")
    .replace(
      /\b(put|add|fit) (turbo|spoiler|exhaust|wing|splitter|diffuser)\b/gi,
      (_, v, n) => v + " " + (/^e/i.test(n) ? "an " : "a ") + n,
    )
    .replace(/\bold[ -]style\b/gi, "old-school")
    .replace(/\ba (engine|exhaust|aggressive|old-school)\b/gi, "an $1")
    .replace(
      /\b(\d+(?:\.\d+)?)\s*(l|liter|litre)s?(?:\s*[- ]\s*)?(?=v\d)/gi,
      "$1 L ",
    )
    .replace(/\s+([,.])/g, "$1")
    .replace(/\band (exhaust|engine)\b/gi, "and an $1")
    .replace(
      /\b(put|add|install) an? (?:twin|double) turbo\b/gi,
      "$1 twin turbo",
    )
    .replace(/\ban (turbo|wing|spoiler|diffuser|splitter|car)\b/gi, "a $1")
    .replace(/\b(\d+)\s*hp\b/gi, "$1 hp")
    .replace(/\b(\d+(?:\.\d+)?)\s*(?:litres?|liters?|l)\b/gi, "$1 L")
    .replace(/\b(awd|rwd|fwd|ecu|suv)\b/gi, (m) => m.toUpperCase());
  return s ? s[0].toUpperCase() + s.slice(1) : "";
}
export function correctText(text) {
  let s = polish(text.trim());
  return s
    ? s[0].toUpperCase() + s.slice(1) + (/[.!?]$/.test(s) ? "" : ".")
    : "";
}
