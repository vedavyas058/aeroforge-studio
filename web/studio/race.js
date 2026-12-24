import { runningGear } from "./wheels";
import { sampleLap } from "./course";
import * as T from "three";
const pi = Math.PI;
// A stationary vehicle and scrolling scenery in vehicle coordinates keep the same mesh for every view.
export function raceView(canvas, source, env, c, course, lap) {
  const wet = /Wet/.test(course),
    sand = /Desert/.test(course),
    loose = sand || /Gravel/.test(course),
    scene = new T.Scene(),
    cam = new T.PerspectiveCamera(29, 2.32, 0.08, 200);
  const r = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: "high-performance",
  });
  r.setSize(1392, 600, false);
  r.shadowMap.enabled = true;
  r.shadowMap.type = T.PCFSoftShadowMap;
  r.toneMapping = T.ACESFilmicToneMapping;
  r.toneMappingExposure = 1.13;
  scene.environment = env;
  scene.environmentIntensity = wet ? 0.82 : 1.08;
  scene.fog = new T.FogExp2(
    wet ? 0xa1b8c8 : sand ? 0xffdaa7 : 0xd7cbd0,
    wet ? 0.023 : 0.012,
  );
  let vehicle = new T.Group(),
    model = source.clone();
  vehicle.add(model);
  scene.add(vehicle);
  const light = new T.DirectionalLight(wet ? 0xc6efff : 0xffdeb5, 2.47);
  light.position.set(-5, 7, 4);
  light.castShadow = true;
  light.shadow.mapSize.set(1024, 1024);
  Object.assign(light.shadow.camera, {
    left: -4.4,
    right: 4.4,
    top: 4.4,
    bottom: -4.4,
    near: 0.4,
    far: 20,
  });
  light.shadow.normalBias = 0.012;
  light.shadow.bias = -0.0004;
  const receiver = new T.Mesh(
    new T.PlaneGeometry(11, 8),
    new T.ShadowMaterial({ opacity: wet ? 0.24 : 0.41, depthWrite: false }),
  );
  receiver.rotation.x = -pi / 2;
  receiver.position.y = -0.004;
  receiver.receiveShadow = true;
  scene.add(receiver);
  const rimLight = new T.DirectionalLight(0xffd49e, 2.2);
  rimLight.position.set(4, 2, -5);
  scene.add(rimLight);
  const key = new T.DirectionalLight(0xd7eaff, 1.22);
  key.position.set(-6, 1, -3);
  scene.add(key);
  scene.add(light, new T.HemisphereLight(0xddddff, 0x6b4c42, 1.06));
  let fill = new T.DirectionalLight(0xc1d9ff, 1.55);
  fill.position.set(5, 3, 5);
  scene.add(fill);
  const sky = new T.Mesh(
    new T.SphereGeometry(188, 32, 32),
    new T.ShaderMaterial({
      side: T.BackSide,
      uniforms: { wet: { value: +wet } },
      vertexShader:
        "varying vec3 p; void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `varying vec3 p;uniform float wet;
      float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
      void main(){
      vec3 n=normalize(p);
      float sun=max(0.,dot(n,normalize(vec3(.96,.155,.33))));
      vec3 sky=mix(vec3(.95,.79,.64),vec3(.18,.40,.69),smoothstep(.0,.5,n.y));
      vec2 uv=n.xz*2.1/max(.04,n.y+.06);
      float f=noise(uv)*.55+noise(uv*2.34)*.28+noise(uv*5.)*.14+noise(uv*12.)*.07;
      sky=mix(sky,vec3(1.,.92,.87),smoothstep(.48,.86,f)*smoothstep(.0,.13,n.y)*.82);
      sky+=vec3(1.,.68,.32)*(.45*pow(sun,38.)+.72*pow(sun,2000.));
      gl_FragColor=vec4(mix(sky,vec3(.45,.53,.62)+.22*f,wet*.84),1.);}`,
    }),
  );
  scene.add(sky);
  let roadMat = new T.ShaderMaterial({
    uniforms: {
      halfCar: { value: new T.Vector2(c.l * 0.51, c.w * 0.52) },
      d: { value: 0 },
      sand: { value: +sand },
      wet: { value: +wet },
    },
    vertexShader:
      "varying vec3 wp;void main(){wp=vec3(uv.x,0.,uv.y);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: `varying vec3 wp;uniform float d;uniform vec2 halfCar;uniform float sand;uniform float wet;
 float hash(vec2 p){vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
 void main(){float x=wp.x-d;float z=abs(wp.z);float dist=length(wp);float speckle=.5+(hash(floor(vec2(x*73.,z*128.)))-.5)*(1.-smoothstep(4.,25.,dist));float fog=smoothstep(12.,72.,dist);
 vec3 color=mix(vec3(.216,.221,.24),vec3(.76,.586,.405),sand);
 color+=.012*sin(z*3.+.018*x)+.008*cos(z*44.+x*.14)+.108*(speckle-.5); color-=.043*exp(-pow(abs(z-.89)*2.4,2.));color+=.014*(hash(floor(vec2(x*2.,z*3.)))-.5);
 if(z>5.98)color=mix(vec3(.34,.31,.27),vec3(.73,.59,.4),sand)+speckle*.062;
 if(z>5.08&&z<5.93)color=mix(vec3(.78,.12,.144),vec3(.82,.82,.83),step(.5,fract(x/5.)));
 if(z>4.79&&z<4.92)color=vec3(.89);
 if(z>2.84&&z<2.95&&fract(x*.069)<.49)color=vec3(.79); if(abs(x)<1.2&&z<4.79)color=mix(vec3(.12),vec3(.85),mod(floor(x*2.5)+floor(wp.z*2.5),2.));
 color+=wet*vec3(.156,.225,.25)*max(0.,sin(z*14.+speckle));
 vec2 q=abs(wp.xz)/halfCar;
 color*=.98-.82*exp(-.62*(pow(q.x,6.)+pow(q.y,6.)));
 color*=1.-.73*exp(-pow(abs(q.x-.59)*6.,2.)-pow(abs(q.y-.84)*5.,2.));
 gl_FragColor=vec4(mix(color,vec3(.8,.76,.73),fog),1.);}`,
  });
  const strips = [];
  function strip(width, height, offset, material, vertical = 0) {
    const geo = new T.BufferGeometry(),
      pos = new T.BufferAttribute(new Float32Array(201 * 6), 3),
      uv = [],
      idx = [];
    for (let i = 0; i <= 200; i++) {
      uv.push(100 - i, offset - width, 100 - i, offset + width);
      if (i) {
        let j = i * 2;
        idx.push(j - 2, j - 1, j, j, j - 1, j + 1);
      }
    }
    geo.setAttribute("position", pos);
    geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    material.side = T.DoubleSide;
    let mesh = new T.Mesh(geo, material);
    mesh.frustumCulled = false;
    scene.add(mesh);
    strips.push({ pos, width, height, offset, vertical });
  }
  strip(7.35, -0.008, 0, roadMat);
  for (let side of [-1, 1]) {
    strip(
      0,
      0.37,
      side * 7.18,
      new T.MeshBasicMaterial({ color: 0x31343e }),
      0.39,
    );
    strip(
      0.19,
      0.765,
      side * 7.18,
      new T.MeshBasicMaterial({ color: 0x929ba8 }),
    );
    for (let j = 0; j < 3; j++)
      strip(
        0,
        0.19 + j * 0.21,
        side * 7.13,
        new T.MeshBasicMaterial({ color: 0x848895 }),
        0.048,
      );
  }
  const floor = new T.Mesh(
    new T.PlaneGeometry(260, 260),
    new T.MeshBasicMaterial({ color: sand ? 0xb99662 : 0x555942 }),
  );
  floor.rotation.x = -pi / 2;
  floor.position.y = -0.06;
  scene.add(floor);
  let scenery = [],
    trees = [pine(42), pine(72), pine(149), pine(938)];
  function cube(color, x, y, z, l, h, w, period = 0) {
    let o = new T.Mesh(
      new T.BoxGeometry(l, h, w),
      new T.MeshStandardMaterial({ color, roughness: 0.65 }),
    );
    o.position.set(x, y, z);
    scene.add(o);
    if (period) scenery.push({ o, x, period });
    return o;
  }
  const signs = [0, 1].map((i) => {
    const a = document.createElement("canvas");
    a.width = 768;
    a.height = 160;
    const ctx = a.getContext("2d");
    ctx.fillStyle = i ? "#c5102b" : "#131923";
    ctx.fillRect(0, 0, 768, 160);
    ctx.fillStyle = "#fff";
    ctx.font = "italic 900 85px Arial";
    ctx.fillText("AEROFORGE", 132, 111);
    ctx.fillStyle = i ? "#fff" : "#ff2541";
    for (let j = 0; j < 3; j++) {
      ctx.beginPath();
      const x = j * 29 + 19;
      ctx.moveTo(x, 115);
      ctx.lineTo(x + 33, 46);
      ctx.lineTo(x + 53, 46);
      ctx.lineTo(x + 20, 115);
      ctx.fill();
    }
    const t = new T.CanvasTexture(a);
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  });
  for (let d of [-1, 1]) {
    for (let j = 0; j < 16; j++) {
      let x = j * 8 - 64;
      cube(0x434852, x, 1.392, d * 7.23, 0.098, 2.78, 0.118, 128);
      const sign = cube(0xffffff, x, 1.23, d * 7.14, 4.35, 0.91, 0.14, 128);
      sign.material.map = signs[j % 2];
      if (j % 3 === 0) {
        let pole = cube(0x333c47, x, 3.135, d * 7.69, 0.145, 6.27, 0.145, 128);
        cube(0x7c8494, x, 6.21, d * 6.74, 0.13, 0.095, 1.96, 128);
        cube(0xffe8a2, x, 6.07, d * 5.93, 0.48, 0.108, 0.72, 128);
      }
    }
    for (let i = 0; i < 29; i++) {
      let height = 1.75 + 5.1 * Math.abs(Math.sin(i * 2.443));
      if (/City|Highway/.test(course))
        cube(
          0x596575,
          i * 4 - 58,
          height * 0.9,
          d * 18,
          3.88,
          height * 1.8,
          5,
          116,
        );
      else {
        if (!sand)
          for (let k = 0; k < 2; k++) {
            let h = height + 2.2 + 4 * k;
            let m = new T.Mesh(
              new T.PlaneGeometry(h * 0.76, h),
              new T.MeshBasicMaterial({
                map: trees[(k + i) % 4],
                side: T.DoubleSide,
                alphaTest: 0.34,
                color: k ? 0x868f9b : 0xd2c6b0,
              }),
            );
            m.position.set(
              i * 4 - 58 + k * 1.79,
              h * 0.5 - 0.44,
              d * (11 + 7 * k + (i % 5)),
            );
            m.rotation.y = d * (((1.79 * i) % 1.04) - 0.52);
            scene.add(m);
            scenery.push({ o: m, x: m.position.x, period: 116 });
          }
      }
    }
  }
  terrain(scene, sand);
  const gearRig = runningGear(model, vehicle, c, lap);
  vehicle.traverse((o) => {
    if (o.isMesh && !o.material?.transparent) o.castShadow = true;
  });
  const box = new T.Box3().setFromObject(model, true);
  const H = Math.max(1, box.max.y),
    W = box.max.z - box.min.z,
    L = box.max.x - box.min.x;
  for (let entry of scenery) {
    entry.side = entry.o.position.z;
    entry.yaw = entry.o.rotation.y;
  }
  const route = lap.route;
  function roadFrame(distance) {
    const here = route.at(distance),
      cs = Math.cos(here.angle),
      sn = Math.sin(here.angle);
    return function local(u) {
      let pt = route.at(distance + u),
        x = pt.x - here.x,
        y = pt.y - here.y,
        yaw = here.angle - pt.angle;
      return {
        x: -x * cs - y * sn,
        z: x * sn - y * cs,
        yaw,
        s: Math.sin(yaw),
        c: Math.cos(yaw),
      };
    };
  }
  let count = 900,
    positions = new Float32Array(count * 3),
    colors = new Float32Array(count * 3),
    particles = new T.BufferGeometry();
  particles.setAttribute("position", new T.BufferAttribute(positions, 3));
  particles.setAttribute("color", new T.BufferAttribute(colors, 3));
  const points = new T.Points(
    particles,
    new T.PointsMaterial({
      size: loose ? 0.093 : wet ? 0.055 : 0.036,
      sizeAttenuation: true,
      transparent: true,
      vertexColors: true,
      depthWrite: false,
      opacity: loose ? 0.56 : 0.78,
      blending: T.AdditiveBlending,
    }),
  );
  points.frustumCulled = false;
  scene.add(points);
  let trail = new T.Group();
  scene.add(trail);
  for (let n = 0; n < 16; n++) {
    let path = [];
    for (let j = 0; j < 105; j++) {
      let x = -6 + j * 0.129,
        k = n % 8,
        q = (x / c.l) * 2,
        roof = Math.exp(-Math.pow(Math.abs(q) * 1.18, 3.4)),
        wing = c.wing ? 0.264 * Math.exp(-(((q - 0.85) * 5) ** 2)) : 0;
      path.push(
        new T.Vector3(
          x,
          0.32 + k * 0.129 + (c.h * 0.93 * roof + wing) * (1 - 0.071 * k),
          (n < 8 ? -1 : 1) * (k < 4 ? 1.18 : 0.64),
        ),
      );
    }
    let lane = new T.Line(
      new T.BufferGeometry().setFromPoints(path),
      new T.LineBasicMaterial({
        color: 0x6fe7ff,
        transparent: true,
        opacity: 0.56,
      }),
    );
    trail.add(lane);
  }
  let view = 0,
    air = false,
    frame = sampleLap(lap, 0),
    currentGear = 1;
  function draw(state, gear) {
    frame = state;
    currentGear = gear;
    const { v, braking: brake, d: travel, t: clock, k } = state,
      local = roadFrame(travel);
    const bend = (v * v * k) / 9.81;
    gearRig.update(state);
    roadMat.uniforms.d.value = travel;
    for (let i = 0; i <= 200; i++) {
      const p = local(i - 100);
      for (const { pos, width, height, offset, vertical } of strips) {
        pos.setXYZ(
          i * 2,
          p.x + p.s * (offset - width),
          height - vertical,
          p.z + p.c * (offset - width),
        );
        pos.setXYZ(
          i * 2 + 1,
          p.x + p.s * (offset + width),
          height + vertical,
          p.z + p.c * (offset + width),
        );
      }
    }
    for (let { pos } of strips) pos.needsUpdate = true;
    for (let { o, x, period, side, yaw } of scenery) {
      let u = -(
          ((((x + travel + period / 2) % period) + period) % period) -
          period / 2
        ),
        p = local(u);
      o.position.x = p.x + p.s * side;
      o.position.z = p.z + p.c * side;
      o.rotation.y = yaw + p.yaw;
    }
    model.rotation.x = bend * 0.016;
    model.rotation.z = -state.ax * 0.0015;
    let ahead = local(Math.min(22, 10 + v * 0.23));
    if (view === 0) {
      cam.fov = 43 + Math.min(6, v * 0.085);
      cam.position.set(3.5 + c.l * 0.69, c.h + 1.44, -ahead.z * 0.043);
      cam.lookAt(-4, c.h * 0.47, ahead.z * 0.23);
    } else if (view === 3) {
      // Trackside telephoto view, centred on the nose with a small corner-following offset.
      cam.fov = 28;
      const dist = L * 0.5 + Math.max(H * 2.86, W * 1.62, 3.35);
      cam.position.set(
        -dist,
        Math.max(1.07, H * 0.78) + v * 0.001,
        dist * 0.19 + Math.sin(clock * 0.55) * 0.21,
      );
      cam.lookAt(-L * 0.19, H * 0.49, 0);
    } else if (view === 5) {
      cam.fov = 63 + Math.min(6, v * 0.1);
      cam.position.set(-L * 0.172, H * 1.055, 0);
      cam.lookAt(-13, H * 0.05, ahead.z * 0.49);
    } else if (view === 4) {
      cam.fov = 62;
      cam.position.set(c.l * 0.51, c.h * 0.79, 0);
      const behind = local(-11);
      cam.lookAt(behind.x, 0.58, behind.z * 0.7);
    } else {
      let angle = [0, 0.7, 1.55, 2.55][view],
        dist = 1.13 * c.l + 1.09;
      cam.fov = 32;
      cam.position.set(
        Math.cos(angle) * dist,
        1.55 + 0.0031 * v,
        Math.sin(angle) * dist,
      );
      cam.lookAt(-0.03, c.h * 0.505, 0);
    }
    cam.updateProjectionMatrix();
    let a = Math.min(1, v * 0.059);
    for (let i = 0; i < count; i++) {
      let k = 3 * i,
        side = i % 2 ? -1 : 1,
        b = (i * 0.7548776) % 1,
        u = (clock * (0.65 + v * 0.028) + i * 0.123467) % 1,
        q = (i * 0.64579) % 1;
      let plume = i < 500,
        spark =
          c.exhaust &&
          c.motor != "Electric" &&
          i < 96 &&
          (brake || Math.sin(clock * 8 + gear) > 0.39);
      let x = plume
        ? c.l * (spark ? 0.485 : 0.29) + u * (spark ? 0.76 : 7.24)
        : -7 + u * 14;
      let height = plume
        ? 0.065 +
          (spark
            ? 0.14 + q * u * 0.21
            : u * u * (loose ? 1.67 : wet ? 0.91 : 0.52) * q)
        : b * 2.47;
      positions[k] = x;
      positions[k + 1] = height;
      positions[k + 2] =
        side *
        (plume ? (spark ? 0.61 + 0.19 * b : 0.84 + 0.77 * u * b) : 1.6 + 3 * q);
      let alpha =
        a *
        (1 - u) *
        (spark
          ? 1.4
          : wet
            ? 0.74
            : loose
              ? 0.64
              : plume
                ? 0.065 + Math.abs(state.slip) * 2
                : 0.47);
      colors[k] = alpha * (spark ? 1.6 : wet ? 0.55 : loose ? 1 : 0.47);
      colors[k + 1] = alpha * (spark ? 0.44 : 0.77);
      colors[k + 2] = alpha * (spark ? 0.082 : loose ? 0.34 : 1);
    }
    particles.attributes.position.needsUpdate =
      particles.attributes.color.needsUpdate = true;
    trail.visible = air;
    trail.children.forEach((o, i) =>
      o.geometry.setDrawRange(Math.floor(clock * 83 + i * 11) % 96, 13),
    );
    r.render(scene, cam);
  }
  draw(frame, currentGear);
  return {
    draw,
    camera(k) {
      view = k;
      draw(frame, currentGear);
    },
    air() {
      air = !air;
      trail.visible = air;
      r.render(scene, cam);
      return air;
    },
    close() {
      scene.remove(vehicle);
      gearRig.dispose();
      light.shadow.dispose();
      signs.forEach((t) => t.dispose());
      trees.forEach((t) => t.dispose());
      scene.traverse((o) => {
        o.geometry?.dispose();
        o.material?.dispose();
      });
      r.dispose();
      r.forceContextLoss();
    },
  };
}

// Procedural tree cards with individual boughs and lit needle clusters.
function pine(seed) {
  let canvas = document.createElement("canvas");
  canvas.width = 320;
  canvas.height = 544;
  let g = canvas.getContext("2d"),
    rand = () =>
      ((seed = (Math.imul(seed, 1664525) + 1013904223) | 0) >>> 0) / 4294967296;
  g.strokeStyle = "#2e2b2a";
  g.beginPath();
  g.moveTo(158, 19);
  g.lineTo(160, 544);
  g.lineWidth = 8;
  g.stroke();
  for (let i = 0; i < 550; i++) {
    let j = rand(),
      y = j * 424 + 13,
      s = rand() > 0.5 ? 1 : -1,
      d = (1 - Math.pow(rand(), 2)) * (10 + j * 136),
      z = 9 + rand() * 38;
    g.strokeStyle = [
      "#172021",
      "#1c2622",
      "#2b3225",
      "#182423",
      "#364332",
      "#44442e",
      "#151e1d",
    ][Math.floor(rand() * 7)];
    g.lineWidth = 1 + j * 3;
    g.beginPath();
    g.moveTo(159, y);
    g.quadraticCurveTo(161 + s * d * 0.6, y + z * 1.4, 160 + s * d, y + z);
    g.stroke();
    for (let k = 0; k < 32; k++) {
      let t = rand(),
        x = 160 + s * d * t,
        v = y + z * (2.54 * t - 1.54 * t * t) + rand() * 6;
      if (k % 5 === 0)
        g.fillStyle =
          t > 0.64 && s < 0
            ? ["#4d5942", "#526043", "#897a50", "#5c674b"][
                Math.floor(rand() * 4)
              ]
            : ["#17211f", "#2c3829", "#253022", "#172420"][
                Math.floor(rand() * 4)
              ];
      g.beginPath();
      g.moveTo(x, v);
      g.lineTo(x + s * (1 + rand() * 13), v - 9 + rand() * 28);
      g.lineTo(x - s * 2, v + 7);
      g.fill();
    }
  }
  let t = new T.CanvasTexture(canvas);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}
function terrain(scene, sand) {
  for (let d = 0; d < 3; d++) {
    let coords = [],
      inds = [],
      cols = [],
      n = 746;
    for (let j = 0; j <= n; j++) {
      let t = (j / n) * Math.PI * 2,
        r = 128 + d * 16;
      let y =
        4 +
        d * 3 +
        (Math.sin(7 * t + d) * 2 +
          Math.cos(15 * t - d) * 1.6 +
          Math.sin(51 * t + d) * 0.43 +
          Math.sin(131 * t) * 0.27 +
          Math.cos(t * 231) * 0.18);
      for (let p = 0; p < 3; p++) {
        let rad = r - (2 - p) * 5;
        coords.push(Math.cos(t) * rad, y * (p * 1.05) - 1, Math.sin(t) * rad);
        let color = new T.Color(sand ? 0xbe8353 : 0x688099).multiplyScalar(
          0.62 + d * 0.22 + p * 0.22 + 0.08 * Math.cos(j * 0.08),
        );
        cols.push(color.r, color.g, color.b);
        let k = j * 3 + p;
        if (j * p) inds.push(k - 4, k - 1, k, k - 4, k, k - 3);
      }
    }
    let geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(coords, 3));
    geo.setAttribute("color", new T.Float32BufferAttribute(cols, 3));
    geo.setIndex(inds);
    geo.computeVertexNormals();
    scene.add(
      new T.Mesh(
        geo,
        new T.MeshBasicMaterial({
          side: T.DoubleSide,
          vertexColors: true,
          fog: false,
        }),
      ),
    );
  }
}
