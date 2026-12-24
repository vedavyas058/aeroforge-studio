// D2Q9, single relaxation time, halfway bounce-back. Independent of the coefficient-based lap estimates.
function solver() {
  let W,
    H,
    N,
    a,
    b,
    solid,
    step = 0,
    ux,
    uy,
    rho,
    paused = false,
    U,
    omega;
  const dx = [0, 1, 0, -1, 0, 1, -1, -1, 1],
    dy = [0, 0, 1, 0, -1, 1, 1, -1, -1],
    opp = [0, 3, 4, 1, 2, 7, 8, 5, 6],
    wt = [4 / 9, 1 / 9, 1 / 9, 1 / 9, 1 / 9, 1 / 36, 1 / 36, 1 / 36, 1 / 36];
  function set(i, v, f) {
    for (let d = 0; d < 9; d++) {
      let s = dx[d] * v;
      f[i + d * N] = wt[d] * (1 + 3 * s + 4.5 * s * s - 1.5 * v * v);
    }
  }
  function advance() {
    let u = U * Math.min(1, (step + 1) / 190);
    for (let i = W; i < N - W; i++) {
      if (solid[i]) continue;
      let x = i % W;
      if (x == 0 || i < 2 * W || i >= N - 2 * W) {
        set(i, u, a);
      }
      if (x == W - 1)
        for (let d = 0; d < 9; d++) a[i + d * N] = a[i - 1 + d * N];
      let n = a[i],
        e = a[i + N],
        t = a[i + 2 * N],
        w = a[i + 3 * N],
        k = a[i + 4 * N],
        ne = a[i + 5 * N],
        nw = a[i + 6 * N],
        sw = a[i + 7 * N],
        se = a[i + 8 * N];
      let r = n + e + t + w + k + ne + nw + sw + se;
      let vx = (e + ne + se - w - nw - sw) / r,
        vy = (t + ne + nw - k - sw - se) / r;
      ux[i] = vx;
      uy[i] = vy;
      rho[i] = r;
      let c = 1 - 1.5 * (vx * vx + vy * vy);
      for (let d = 0; d < 9; d++) {
        let at = i + d * N,
          dest = i + dx[d] + dy[d] * W,
          v = dx[d] * vx + dy[d] * vy,
          out =
            a[at] * (1 - omega) + omega * r * wt[d] * (c + 3 * v + 4.5 * v * v);
        if (solid[dest]) b[i + N * opp[d]] = out;
        else b[dest + d * N] = out;
      }
    }
    for (let x = 0; x < W; x++) {
      set(x, u, b);
      set(N - W + x, u, b);
    }
    let p = b;
    b = a;
    a = p;
    step++;
  }
  function frame() {
    if (!paused) {
      for (let j = 0; j < 22; j++) advance();
      postMessage({ step, ux, uy, rho, U });
    }
    setTimeout(frame, paused ? 65 : 5);
  }
  onmessage = ({ data: d }) => {
    if ("pause" in d) {
      paused = d.pause;
      return;
    }
    W = d.W;
    H = d.H;
    solid = d.mask;
    U = d.U;
    omega = 1 / (0.5 + 3 * 0.039);
    N = W * H;
    a = new Float32Array(N * 9);
    b = new Float32Array(N * 9);
    ux = new Float32Array(N);
    uy = new Float32Array(N);
    rho = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      set(i, 0, a);
      rho[i] = 1;
    }
    frame();
  };
}
const gradients = [
  [
    [6, 12, 30],
    [17, 53, 126],
    [18, 144, 219],
    [31, 217, 192],
    [249, 229, 94],
    [253, 108, 42],
    [246, 32, 72],
  ],
  [
    [20, 67, 214],
    [31, 174, 228],
    [12, 21, 46],
    [253, 130, 50],
    [255, 35, 61],
  ],
  [
    [6, 72, 170],
    [15, 225, 234],
    [9, 12, 26],
    [244, 86, 37],
    [235, 27, 82],
  ],
];
function cmap(g) {
  return Array.from({ length: 256 }, (_, i) => {
    let z = (i / 255) * (g.length - 1),
      k = Math.min(g.length - 2, Math.floor(z));
    return g[k].map((x, j) => Math.round(x + (z - k) * (g[k + 1][j] - x)));
  });
}
export function startFlow(canvas, { mask, W, H, span, U, speed, onTick }) {
  let workerURL = URL.createObjectURL(
      new Blob(["(" + solver.toString() + ")()"], { type: "text/javascript" }),
    ),
    worker = new Worker(workerURL);
  URL.revokeObjectURL(workerURL);
  let map = gradients.map(cmap),
    ctx = canvas.getContext("2d"),
    buffer = document.createElement("canvas"),
    draw = buffer.getContext("2d"),
    mode = 0,
    paused = false,
    particle = true;
  buffer.width = W;
  buffer.height = H;
  canvas.width = W * 5;
  canvas.height = H * 5;
  let img = draw.createImageData(W, H),
    particles = Array.from({ length: 1250 }, () => [
      Math.random() * W,
      Math.random() * H,
    ]),
    last = null;
  function paint(data) {
    let { ux, uy, rho, step } = data,
      q = img.data,
      peak = 0,
      wake = 0,
      count = 0;
    for (let i = 0; i < W * H; i++) {
      let x = i % W,
        y = Math.floor(i / W),
        j = (x + (H - 1 - y) * W) * 4;
      let v = Math.hypot(ux[i], uy[i]) / U;
      if (v > peak) peak = v;
      if (x > W * 0.69 && x < W * 0.8 && y < H * 0.33) {
        wake += 1 - ux[i] / U;
        count++;
      }
      let f =
        mode == 0
          ? v * 0.47
          : mode == 1
            ? 0.5 + ((rho[i] - 1) / U / U) * 0.128
            : 0.5 +
              ((uy[i + 1] - uy[i - 1] - (ux[i + W] - ux[i - W])) / U) * 0.83;
      let color = map[mode][
        Math.max(0, Math.min(255, Math.floor(255 * f)))
      ] || [0, 0, 0];
      if (mask[i])
        color =
          !mask[i + 1] || !mask[i - 1] || !mask[i + W] || !mask[i - W]
            ? [177, 215, 241]
            : [13, 17, 27];
      q[j] = color[0];
      q[j + 1] = color[1];
      q[j + 2] = color[2];
      q[j + 3] = 255;
    }
    draw.putImageData(img, 0, 0);
    ctx.drawImage(buffer, 0, 0, canvas.width, canvas.height);
    if (mode === 1 && particle) {
      // Integrate pressure-view streamlines through the computed local velocity field.
      ctx.strokeStyle = "#eefbff8a";
      ctx.lineWidth = 1.18;
      ctx.beginPath();
      for (let sy = 2; sy < H - 2; sy += 4) {
        let x = 1,
          y = sy;
        ctx.moveTo(5 * x, (H - y) * 5);
        for (let j = 0; j < 480; j++) {
          let i = Math.floor(x) + Math.floor(y) * W;
          if (x <= 0 || x >= W - 1 || y <= 1 || y >= H - 1 || mask[i]) break;
          let vx = ux[i],
            vy = uy[i],
            n = Math.hypot(vx, vy);
          if (n < 0.0005) break;
          x += (vx / n) * 0.8;
          y += (vy / n) * 0.8;
          ctx.lineTo(x * 5, (H - y) * 5);
        }
      }
      ctx.stroke();
    }
    if (particle) {
      ctx.strokeStyle = "#ffffffa0";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let p of particles) {
        let [x, y] = p,
          i = Math.floor(x) + Math.floor(y) * W;
        if (
          x < 0 ||
          y <= 1 ||
          x >= W - 2 ||
          y >= H - 2 ||
          mask[i] ||
          Math.random() < 0.008
        ) {
          p[0] = Math.random() * W;
          p[1] = 2 + Math.random() * (H - 4);
          continue;
        }
        ctx.moveTo(x * 5, (H - y) * 5);
        p[0] += ux[i] * 22;
        p[1] += uy[i] * 22;
        ctx.lineTo(p[0] * 5, (H - p[1]) * 5);
      }
      ctx.stroke();
    }
    onTick(step, Math.round(peak * speed), Math.round((wake / count) * 100));
  }
  worker.onmessage = (e) => {
    last = e.data;
    paint(last);
  };
  worker.postMessage({ mask, W, H, U });
  return {
    mode(k) {
      mode = k;
      if (last) paint(last);
    },
    pause() {
      paused = !paused;
      worker.postMessage({ pause: paused });
      return paused;
    },
    traces() {
      particle = !particle;
      if (last) paint(last);
      return particle;
    },
    stop() {
      worker.terminate();
    },
  };
}
