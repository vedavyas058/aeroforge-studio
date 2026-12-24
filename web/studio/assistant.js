import { paints, parts } from "./physics";
export const recipes = [
  [
    [
      "Street",
      "Gloss deep blue with silver wheels, lower by 18 mm, front splitter and side skirts",
    ],
    [
      "Stealth",
      "Matte black with black wheels, widebody, tinted glass and rear diffuser",
    ],
    [
      "Circuit",
      "Track setup with bronze wheels, rear wing at 12 degrees, front splitter and canards",
    ],
    [
      "Rally",
      "Rally build with white paint, red stripes, raise by 35 mm and off-road tires",
    ],
  ],
  [
    [
      "Retro GT",
      "Classic aggressive long hood muscle coupe with a 5.0 L V8, red paint, white twin stripes and bronze wheels",
    ],
    [
      "Hypercar",
      "Low violet mid-engine hypercar, wedge nose, narrow glass, wide arches and an 850 hp V10",
    ],
    [
      "Rally",
      "Compact blue rally hatchback with white wheels and a large rear spoiler",
    ],
    [
      "Tourer",
      "Long silver electric fastback sedan with a panoramic canopy and low drag",
    ],
  ],
];
const colors = Object.fromEntries(
  Object.entries(paints).map(([k, v]) => [
    k.split(" ").at(-1).toLowerCase(),
    v,
  ]),
);
Object.assign(colors, {
  cream: "#f4e7be",
  purple: "#773cbb",
  violet: "#8547d9",
  turquoise: "#21c7c9",
  copper: "#ba683c",
  burgundy: "#781b35",
  champagne: "#e6c99c",
  brown: "#703b2c",
  graphite: "#454954",
  pearl: "#faf5e7",
  charcoal: "#282b31",
});
export function expand(s) {
  return s
    .replace(
      /\b(?:make (?:it|this car) (?:look )?(?:cool(?:er)?|better|sporty|sportier|beautiful|nice)|improve (?:the )?(?:design|look))\b/g,
      "redesign this car with flared arches, lower by 18 mm, front splitter and side skirts",
    )
    .replace(
      /\b(?:batmobile style|dark edition|blackout|black out|stealth mode|murdered out)\b/g,
      "matte black with black wheels and tinted windows",
    )
    .replace(
      /\b(?:make (?:it|this car) (?:more )?(?:fast|faster)|more power|increase (?:the )?(?:power|horsepower))\b/g,
      "improve acceleration with an ECU tune and air intake",
    )
    .replace(
      /\b(?:body[ -]?kit|aero kit)\b/g,
      "front splitter, side skirts and rear diffuser",
    )
    .replace(
      /\b(?:wider stance|broader|widen it|wider body|wide body)\b/g,
      "widebody",
    )
    .replace(/\b(?:alloys?|mags)\b/g, "wheels")
    .replace(/\b(?:spoilers|rear fins?)\b/g, "rear wing")
    .replace(
      /\b(?:more aggressive|meaner|sportier|beast mode)\b/g,
      "aggressive flared arches with a splitter",
    )
    .replace(/\b(?:drop it|slam it|lower it more)\b/g, "lower it")
    .replace(/\b(?:make it|go) lower\b/g, "lower it")
    .replace(/\b(?:spoiler|wing) (?:of |at |to )?(\d+)°/g, "wing at $1 degrees")
    .replace(/\b(?:deeper|darker) blue\b/g, "navy")
    .replace(
      /\b(?:metallic|candy|deep|bright|racing) (red|blue|yellow|green|white|black|orange|silver|gold)\b/g,
      "$1",
    );
}
export function details(x, prev, s, edit) {
  const names = new RegExp(
    "\\b(" + Object.keys(colors).join("|") + ")\\b|#[a-f0-9]{6}\\b",
    "gi",
  );
  let body = false,
    accent = false;
  for (const m of s.matchAll(names)) {
    const color = colors[m[0]] || m[0],
      after = s.slice(m.index + m[0].length),
      before = s.slice(0, m.index);
    if (
      /^\s+(?:(?:mesh|five.spoke|alloy|sport)\s+)?(?:rims?|wheels?)\b/.test(
        after,
      ) ||
      /\b(?:rims?|wheels?) (?:in |to |are )?$/.test(before)
    ) {
      x.rimColor = color;
      x.wheel = /bronze|gold/.test(m[0]) ? 2 : /black/.test(m[0]) ? 3 : 1;
      accent = true;
    } else if (
      /^\s+(?:(?:twin|racing|dual) )?stripes?\b/.test(after) ||
      /stripes? (?:in |to )?$/.test(before)
    ) {
      x.stripeColor = color;
      accent = true;
    } else if (!/keep (?:the )?$/.test(before)) {
      x.paint = color;
      body = true;
    }
  }
  if (
    (accent && !body && edit) ||
    /keep (?:my |the )?(?:original |body )?(?:colou?r|paint)/.test(s)
  ) {
    x.paint = prev.paint;
    body = false;
  }
  if (body) x.customPaint = true;
  if (/\bstripes?\b/.test(s))
    x.stripe =
      !/(?:no|without|remove|delete) (?:the |twin |racing |both )*stripes?/.test(
        s,
      );
  if (
    /\b(?:tint(?:ed)?|dark|smoked) (?:the )?(?:windows?|glass|windscreen)/.test(
      s,
    )
  )
    x.tint = true;
  if (/remove (?:the )?tint|clear (?:windows|glass)/.test(s)) x.tint = false;
  if (/(?:stock|original|factory) (?:rims|wheels)/.test(s)) {
    x.wheel = 0;
    x.rimColor = null;
  }
  if (/(?:stock|original|factory) (?:height|ride height)/.test(s)) x.height = 0;
  if (/(?:rain|wet) (?:tires|tyres)/.test(s)) x.tyre = "Rain";
  if (/off.road (?:tires|tyres)/.test(s)) x.tyre = "Off-road";
  if (/slicks?/.test(s)) x.tyre = "Slick";
  if (/no wing|remove (?:the )?(?:rear )?(?:wing|spoiler)/.test(s))
    x.wing = false;
}
export function diffSummary(c, p) {
  let out = [];
  for (let [k, v] of Object.entries({
    paint: "Paint",
    stripe: "Stripes",
    matte: "Satin",
    tint: "Window tint",
    wheel: "Wheels",
    height: "Height",
    tyre: "Tires",
    motor: "Engine",
    drive: "Drive",
    litres: "Displacement",
    hp: "Power",
    w: "Width",
    h: "Roof",
    angle: "Wing angle",
    tailpipes: "Pipes",
    rimColor: "Rim color",
    stripeColor: "Stripe color",
    ...Object.fromEntries(Object.entries(parts).map(([k, t]) => [k, t[0]])),
  })) {
    if ((c[k] ?? false) === (p[k] ?? false)) continue;
    let val = c[k];
    out.push(
      typeof val === "boolean"
        ? (val ? "+ " : "− ") + v
        : v +
            " " +
            (k === "wheel"
              ? ["Stock", "Five spoke", "Mesh", "Six spoke"][val]
              : k === "hp"
                ? Math.round(val) + " hp base"
                : k === "litres"
                  ? val + " L"
                  : k === "height"
                    ? val + " mm"
                    : k === "w" || k === "h"
                      ? val.toFixed(2) + " m"
                      : (val ?? "stock")),
    );
  }
  if (JSON.stringify(c.genes) !== JSON.stringify(p.genes))
    out.unshift("Reshaped body");
  return out;
}
