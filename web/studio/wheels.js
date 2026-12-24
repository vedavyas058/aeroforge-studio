import * as T from "three";
// Only move isolated wheel islands in the race copy. Never cut a tyre out of the body.
export function runningGear(model, vehicle, c, lap) {
  const wheels = [],
    owned = [],
    meshes = [],
    p = new T.Vector3();
  model.updateMatrixWorld(true);
  model.traverse((o) => {
    if (o.name === "rollingWheel") {
      const center = o.getWorldPosition(new T.Vector3());
      wheels.push({ center, r: center.y, node: o });
    }
    if (
      o.isMesh &&
      !o.isSkinnedMesh &&
      !o.isInstancedMesh &&
      o.geometry.index &&
      o.geometry.attributes.position &&
      !o.geometry.morphAttributes.position
    )
      meshes.push(o);
  });
  if (!wheels.length) {
    // Infer axle positions from the contact patches of the four tyres.
    const bins = Array.from({ length: 4 }, () => []);
    for (let o of meshes) {
      const pos = o.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        p.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
        if (
          p.y < 0.075 &&
          Math.abs(p.z) > c.w * 0.23 &&
          Math.abs(p.x) > c.l * 0.13 &&
          Math.abs(p.x) < c.l * 0.46
        )
          bins[+(p.x > 0) * 2 + +(p.z < 0)].push(p.clone());
      }
    }
    for (let pts of bins) {
      if (pts.length < 6) continue;
      let b = new T.Box3().setFromPoints(pts),
        center = b.getCenter(new T.Vector3());
      if (b.max.x - b.min.x > 0.71 || b.max.z - b.min.z > 0.58) continue;
      const low = b.min.y,
        samples = [];
      for (let q of pts) {
        let y = q.y - low;
        if (y > 0.012) samples.push(((q.x - center.x) ** 2 + y * y) / (2 * y));
      }
      samples.sort((a, b) => a - b);
      const r = T.MathUtils.clamp(
        samples[Math.floor(samples.length * 0.62)] || c.w * 0.19,
        0.25,
        0.54,
      );
      center.y = low + r;
      let node = new T.Group();
      node.position.copy(center);
      vehicle.add(node);
      wheels.push({
        center,
        r,
        node,
        width: Math.max(0.19, (b.max.z - b.min.z) * 0.7),
      });
    }
    for (let o of meshes) {
      if (
        !wheels.length ||
        /caliper|calliper|spring|suspension/i.test(o.material?.name)
      )
        continue;
      let g = o.geometry,
        pos = g.attributes.position,
        idx = g.index.array;
      if (!g.boundingBox) g.computeBoundingBox();
      if (g.boundingBox.clone().applyMatrix4(o.matrixWorld).min.y > 1.1)
        continue;
      // Connected triangle components must fit inside one cylinder, including the tread.
      let labels = new Int8Array(pos.count),
        parent = new Int32Array(pos.count);
      for (let i = 0; i < pos.count; i++) {
        parent[i] = i;
        p.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
        if (p.y > 1.12 || Math.abs(p.z) < 0.22 * c.w) continue;
        for (let j = 0; j < wheels.length; j++) {
          let w = wheels[j],
            u = w.center;
          if (
            Math.abs(p.z - u.z) < w.width &&
            (p.x - u.x) ** 2 + (p.y - u.y) ** 2 < (w.r * 1.045) ** 2
          ) {
            labels[i] = j + 1;
            break;
          }
        }
      }
      function find(i) {
        while (parent[i] !== i) {
          parent[i] = parent[parent[i]];
          i = parent[i];
        }
        return i;
      }
      function join(a, b) {
        a = find(a);
        b = find(b);
        parent[b] = a;
        if (labels[a] !== labels[b]) labels[a] = 0;
      }
      for (let i = 0; i < idx.length; i += 3) {
        join(idx[i], idx[i + 1]);
        join(idx[i], idx[i + 2]);
      }
      let parts = Array.from({ length: wheels.length + 1 }, () => []);
      for (let i = 0; i < idx.length; i += 3)
        parts[labels[find(idx[i])]].push(idx[i], idx[i + 1], idx[i + 2]);
      if (parts[0].length === idx.length) continue;
      for (let i = 0; i < parts.length; i++) {
        if (!parts[i].length) continue;
        let geo = new T.BufferGeometry();
        for (let [name, attr] of Object.entries(g.attributes))
          geo.setAttribute(name, attr);
        geo.setIndex(parts[i]);
        owned.push(geo);
        if (!i) {
          o.geometry = geo;
          continue;
        }
        let w = wheels[i - 1],
          mesh = new T.Mesh(geo, o.material);
        mesh.matrixAutoUpdate = false;
        mesh.matrix
          .makeTranslation(-w.center.x, -w.center.y, -w.center.z)
          .multiply(o.matrixWorld);
        w.node.add(mesh);
      }
      if (!parts[0].length) o.visible = false;
    }
  }
  const axle = (front) =>
    wheels.find((w) => w.center.x < 0 === front)?.center.x ??
    (front ? -0.3 : 0.3) * c.l;
  const wb = axle(false) - axle(true);
  for (let w of wheels) {
    w.front = w.center.x < 0;
    w.driven = c.drive === "AWD" || (c.drive === "FWD") === w.front;
    w.dist = [0];
    for (let a of lap.road) {
      const factor = Math.hypot(1 + w.center.z * a.k, w.front ? wb * a.k : 0);
      w.dist.push(
        w.dist.at(-1) +
          a.ds * factor * (1 + (w.driven || a.braking ? a.slip : 0)),
      );
    }
  }
  return {
    update(frame) {
      for (let w of wheels) {
        let i = frame.index,
          a = lap.road[i],
          f = (frame.d - a.d) / (a.ds || 1);
        const angle = (w.dist[i] + (w.dist[i + 1] - w.dist[i]) * f) / w.r;
        w.node.rotation.order = "YXZ";
        w.node.rotation.y = w.front
          ? -Math.atan2(wb * frame.k, 1 + w.center.z * frame.k)
          : 0;
        w.node.rotation.z = angle % (Math.PI * 2);
      }
    },
    dispose() {
      owned.forEach((g) => g.dispose());
    },
  };
}
