const es = require("esbuild"),
  assert = require("assert");
for (let f of ["physics", "creator"])
  es.buildSync({
    entryPoints: [f + ".js"],
    bundle: true,
    platform: "node",
    outfile: "tmp/" + f + ".cjs",
  });
let { calc, lap, start, base, tracks, shapes } = require("./tmp/physics.cjs"),
  { create, db, make } = require("./tmp/creator.cjs");
for (let input of [
  "Create a mid-engine sports car with a twin-turbo V8, carbon body, big rear wing and 600 hp.",
  "a powerful red v12 supercar with black wheels and carbon body",
  "A 750hp blue electric sedan with low drag",
  "A 350 hp rear wheel drive drift build",
  "Make this car the fastest on the sports track under a 12 lakh budget.",
  "An SUV for wet roads",
  "a Mahindra Thar with 700hp, lowered",
  "Porsche 911 GT3 RS",
  "make a hot pink convertible",
  "Give me a black BMW M4 Competition with 500 hp and gold wheels",
]) {
  let { c, goal, budget } = create(input, start, false),
    p = calc(c);
  console.log(
    input,
    goal,
    c.type,
    c.name,
    p.hp,
    c.paint,
    c.wheel,
    p.cost,
    budget,
  );
}
for (let row of db) {
  let c = make(row);
  assert(c.h > 1 && c.w > 1.5 && c.l > 3.7);
  assert(Number.isFinite(calc(c).top));
}
let p = calc(start),
  p2 = calc(start, 100);
assert.strictEqual(p2.drag * 4, p.drag);
assert.strictEqual(p2.down * 4, p.down);
assert(calc({ ...start, wing: false }).cd < p.cd);
for (let type of Object.keys(shapes))
  for (let track of Object.keys(tracks)) {
    let l = lap(base(type), track);
    assert(l.road.every((r) => Number.isFinite(r.t) && Number.isFinite(r.v)));
    assert(Math.abs(l.sectors.reduce((n, v) => n + v, 0) - l.t) < 1e-6);
  }
console.log("PASS");
for (let [input, limit] of [
  [
    "Make this car the fastest on the sports track under a 12 lakh budget.",
    1200000 / 85,
  ],
  ["under ₹50,000 on track", 50000 / 85],
  ["$2k track car", 2000],
  ["track under $12,000", 12000],
  ["under 15k rupees", 15000 / 85],
  ["budget 0", 0],
]) {
  for (let edit of [true, false]) {
    let { c, budget } = create(input, start, edit);
    assert(Math.abs(limit - budget) < 0.00001, input);
    assert(calc(c).cost <= limit, input);
  }
}
console.log("Budget checks passed");
let batteryTest = create(
  "Electric low drag 90 kWh sedan 70% regen",
  start,
  false,
).c;
assert.equal(batteryTest.battery, 90);
assert.equal(batteryTest.regen, 70);
const standard = calc({ ...batteryTest, battery: 75 }),
  longRange = calc(batteryTest);
assert(
  longRange.rangeKm > standard.rangeKm && longRange.weight > standard.weight,
);
assert.equal(
  calc(create("700 hp supercharged V8 coupe", start, false).c).hp,
  700,
);
console.log("Powertrain checks passed");

assert.equal(
  create("Add this spoiler at an angle of 15 degrees", start, true).c.angle,
  15,
);
let swapTest = create(
  "Fit a 4.2 L V8 with twin turbo and race exhaust",
  { ...start, wing: false },
  true,
).c;
assert.equal(swapTest.motor, "V8");
assert.equal(swapTest.litres, 4.2);
assert(!swapTest.wing && swapTest.exhaust && swapTest.twin);
es.buildSync({
  entryPoints: ["powertrain.js"],
  bundle: true,
  platform: "node",
  outfile: "tmp/powertrain.cjs",
});
let { splits } = require("./tmp/powertrain.cjs");
assert(Math.abs(splits(start, 0, 100).time - calc(start).s100) < 0.03);
assert(splits(start, 1, 60).time < splits(start, 0, 60).time);
assert(!splits(start, 0, 900));
console.log("Swap, aero and acceleration checks passed");

es.buildSync({
  entryPoints: ["copilot.js"],
  bundle: true,
  platform: "node",
  outfile: "tmp/copilot.cjs",
});
const {
  autoText,
  readIntent,
  instructions,
  interpret,
} = require("./tmp/copilot.cjs");
for (const [s, expected] of [
  ["add spolier ", "Add a spoiler "],
  ["quad exost", "Quad exhaust"],
  ["twin tubro", "Twin turbo"],
  ["4.0l v8", "4.0 L V8"],
  ["agresive", "Aggressive"],
  ["engne", "Engine"],
  ["whels", "Wheels"],
]) {
  const fixed = autoText(s, s.length, true);
  assert.equal(fixed.value, expected);
  assert.equal(fixed.caret, expected.length);
}
assert.equal(autoText("small", 2, true), null);
assert.equal(
  readIntent("create an old style supercar", start, true).change,
  false,
);
assert.equal(
  instructions(interpret("remove spoiler and diffuser but fit twin turbo"))
    .diff,
  -1,
);
assert.equal(
  instructions("remove spoiler and diffuser but fit twin turbo").twin,
  1,
);
const narrow = calc({
    ...start,
    angle: 12,
    wingProfile: { chord: 0.2, span: 0.8 },
  }),
  wide = calc({ ...start, angle: 12, wingProfile: { chord: 0.36, span: 1 } });
assert(wide.down > narrow.down && wide.drag > narrow.drag);
console.log(
  "Live spelling, design intent, multi-part editing and wing checks passed",
);
