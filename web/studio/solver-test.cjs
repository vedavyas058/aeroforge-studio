// Run the shipped worker code on a simplified car silhouette, independent of the GPU.
const fs = require("node:fs"),
  vm = require("node:vm"),
  assert = require("node:assert/strict");
let src = fs.readFileSync("tunnel.js", "utf8").split("const gradients")[0],
  next,
  result;
const ctx = {
  setTimeout: (f) => {
    next = f;
  },
  postMessage: (msg) => {
    result = msg;
  },
};
vm.runInNewContext(src + "\nsolver()", ctx);
const W = 260,
  H = 92,
  mask = new Uint8Array(W * H);
for (let x = 55; x < 147; x++)
  for (let y = 2; y < 13 + (x > 81 && x < 133 ? 14 : 0); y++)
    mask[x + W * y] = 1;
ctx.onmessage({ data: { W, H, mask, U: 0.073 } });
while (result.step < 4400) {
  next();
  if (result.step % 440 === 0) {
    let { ux, uy, rho } = result;
    for (let i = 0; i < rho.length; i++) {
      assert(Number.isFinite(ux[i] + uy[i] + rho[i]));
      assert(rho[i] > 0.7 && rho[i] < 1.3);
      assert(Math.hypot(ux[i], uy[i]) < 0.25);
      if (mask[i]) assert(Math.hypot(ux[i], uy[i]) === 0);
    }
  }
}
let at = result.step;
ctx.onmessage({ data: { pause: true } });
next();
assert.equal(result.step, at);
ctx.onmessage({ data: { pause: false } });
next();
assert(result.step > at);
console.log("Flow solver passed", at, "steps and pause/resume");
