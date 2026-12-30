// Converte os atletas (FBX) em arquivos leves: ../modelos/<nome>.json e ../modelos/animacoes.json
// - ossos do rosto viram parte da cabeça; dedos são fechados em volta do cabo e viram parte da mão
// - malha em metros, de pé, com os pés em y = 0 e olhando para +z
import fs from 'fs';
import { THREE, load } from './base.mjs';
const O = '../originais/', OUT = '../modelos/';
console.warn = () => {};
const KEEP = ['Bip01', 'Pelvis', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head',
  ...['L', 'R'].flatMap(s => ['Thigh', 'Calf', 'Foot', 'Toe0', 'Clavicle', 'UpperArm', 'Forearm', 'Hand'].map(b => s + '_' + b))]
  .map(n => n === 'Bip01' ? n : 'Bip01_' + n);
const b64 = a => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64');
const CURL = { L: 0.5, R: 1.25 };   // quanto cada mão fecha

function athlete(file, name) {
  const g = load(O + file + '.fbx'); g.updateMatrixWorld(true);
  let mesh; g.traverse(o => { if (o.isSkinnedMesh) mesh = o; });
  const bones = mesh.skeleton.bones, byName = {}; g.traverse(o => { if (o.isBone) byName[o.name] = o; });
  // Posição de descanso antes de fechar os dedos
  const rest = KEEP.map(n => byName[n].matrixWorld.clone());
  const V = () => new THREE.Vector3(), wp = n => V().setFromMatrixPosition(byName[n].matrixWorld);
  for (const s of ['L', 'R']) {
    const h = wp(`Bip01_${s}_Hand`), f = wp(`Bip01_${s}_Finger2`).sub(h).normalize();
    const across = wp(`Bip01_${s}_Finger1`).sub(wp(`Bip01_${s}_Finger4`)).normalize();
    for (let i = 0; i <= 4; i++) for (const [k, j] of ['', '1', '2'].entries()) {
      const b = byName[`Bip01_${s}_Finger${i}${j}`]; if (!b) continue;
      const amt = CURL[s] * (i === 0 ? 0.45 : 1) * (k ? 1 : 0.8);
      const axis = across.clone(); if (i === 0) axis.copy(f).multiplyScalar(-1);
      const q = new THREE.Quaternion().setFromAxisAngle(axis, (s === 'L' ? 1 : -1) * amt * (i === 0 ? 1 : 1));
      const pq = b.parent.getWorldQuaternion(new THREE.Quaternion()), wq = b.getWorldQuaternion(new THREE.Quaternion());
      b.quaternion.copy(pq.invert().multiply(q.multiply(wq))); g.updateMatrixWorld(true);
    }
  }
  const target = bones.map(b => { let o = b; while (!KEEP.includes(o.name)) o = o.parent; return KEEP.indexOf(o.name); });
  const G = mesh.geometry, A = G.attributes, N = A.position.count, v = V(), n = V();
  const nm = new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld);
  const order = mesh.material.map((m, i) => i).filter(i => G.groups.some(x => x.materialIndex === i));
  const map = new Map(), P = [], NO = [], U = [], SI = [], SW = [], idx = [], groups = [];
  for (const mi of order) {
    const start = idx.length;
    for (const gr of G.groups.filter(x => x.materialIndex === mi)) for (let i = gr.start; i < gr.start + gr.count; i++) {
      v.fromBufferAttribute(A.position, i); mesh.boneTransform(i, v); v.applyMatrix4(mesh.matrixWorld).multiplyScalar(0.01);
      n.fromBufferAttribute(A.normal, i).applyMatrix3(nm).normalize();
      const w = {}; for (let k = 0; k < 4; k++) { const ww = A.skinWeight.array[i * 4 + k]; if (ww > 0) { const t = target[A.skinIndex.array[i * 4 + k]]; w[t] = (w[t] || 0) + ww; } }
      let e = Object.entries(w).sort((a, b) => b[1] - a[1]).slice(0, 4); const sum = e.reduce((a, x) => a + x[1], 0);
      while (e.length < 4) e.push([0, 0]);
      const u = A.uv.getX(i), t = A.uv.getY(i);
      const key = [v.x.toFixed(4), v.y.toFixed(4), v.z.toFixed(4), n.x.toFixed(2), n.y.toFixed(2), n.z.toFixed(2), u.toFixed(4), t.toFixed(4)].join();
      let id = map.get(key);
      if (id === undefined) {
        id = map.size; map.set(key, id); P.push(v.x, v.y, v.z); NO.push(n.x * 127, n.y * 127, n.z * 127, 0); U.push(u, t);
        let left = 255; e.forEach(([b, ww], k) => { const q = k === 3 ? left : Math.min(left, Math.round(ww / sum * 255)); left -= q; SI.push(+b); SW.push(q); });
        SW[SW.length - 4] += SW[SW.length - 1] && e[3][1] === 0 ? SW[SW.length - 1] : 0; if (e[3][1] === 0) SW[SW.length - 1] = 0;
      }
      idx.push(id);
    }
    groups.push({ mat: ['corpo', 'rosto', 'cabelo'][['body', 'head', 'opacity'].findIndex(k => mesh.material[mi].name.includes(k))], start, count: idx.length - start });
  }
  const parent = KEEP.map(n => { let o = byName[n].parent; return o ? KEEP.indexOf(o.name) : -1; });
  const pos = [], quat = [];
  rest.forEach((m, i) => {
    const l = parent[i] < 0 ? m : rest[parent[i]].clone().invert().multiply(m), p = V(), q = new THREE.Quaternion(), s = V(); l.decompose(p, q, s);
    pos.push(...p.multiplyScalar(0.01).toArray().map(x => +x.toFixed(5))); quat.push(...q.toArray().map(x => +x.toFixed(6)));
  });
  const uvr = [Math.min(...U), Math.max(...U)];
  const out = { bones: KEEP.map(n => n.replace('Bip01_', '')), parent, pos, quat, groups, verts: map.size,
    position: b64(new Float32Array(P)), normal: b64(new Int8Array(NO)), uv: b64(new Float32Array(U)), skinIndex: b64(new Uint8Array(SI)), skinWeight: b64(new Uint8Array(SW)), index: b64(new Uint16Array(idx)) };
  fs.writeFileSync(OUT + name + '.json', JSON.stringify(out));
  console.log(name, 'verts', map.size, 'tris', idx.length / 3, 'groups', groups.map(x => x.mat + ':' + x.count / 3).join(' '), 'uv', uvr, (fs.statSync(OUT + name + '.json').size / 1024).toFixed(0) + 'KB', 'altura', Math.max(...P.filter((_, i) => i % 3 === 1)).toFixed(2));
  return { pos, quat, parent };
}
const rests = { m: athlete('Sports_Male_04', 'voce'), nico: athlete('Sports_Male_03', 'nico'), f: athlete('Sports_Female_02', 'lia'), teo: athlete('Sports_Male_02', 'teo') };

// Animações: rotação dos ossos principais e posição do quadril, a 30 ou 15 quadros por segundo
const anims = {};
for (const [k, file, step] of [['corre', 'run_neutral', 1], ['espera', 'idle_breathe_01', 3]]) for (const s of ['m', 'f']) {
  const g = load(`${O}${s}_${file}.max.fbx`), c = g.animations[0], dt = 1 / 30, n = Math.round(c.duration / dt), fr = Math.min(75, Math.floor(n / step) + 1);
  const mix = new THREE.AnimationMixer(g); const act = mix.clipAction(c); act.setLoop(THREE.LoopOnce); act.clampWhenFinished = true; act.play();
  const by = {}; g.traverse(o => { if (o.isBone) by[o.name] = o; });
  const Q = [], P = [];
  for (let f = 0; f < fr; f++) {
    mix.setTime(Math.min(c.duration - 1e-4, f * step * dt)); 
    KEEP.forEach(b => { const o = by[b], q = o ? o.quaternion : { x: 0, y: 0, z: 0, w: 1 }; Q.push(...[q.x, q.y, q.z, q.w].map(x => Math.round(x * 32767))); });
    P.push(...by.Bip01.position.toArray().map(x => +(x * 0.01).toFixed(4)));
  }
  const miss = KEEP.filter(b => !by[b]);
  anims[k + '_' + s] = { fps: 30 / step, frames: fr, dur: +((fr - 1) * step / 30).toFixed(3), q: b64(new Int16Array(Q)), p: P };
  const col = i => P.filter((_, j) => j % 3 === i), rg = a => [Math.min(...a).toFixed(2), Math.max(...a).toFixed(2)];
  console.log(k + '_' + s, fr, 'quadros', 'x', rg(col(0)), 'y', rg(col(1)), 'z', rg(col(2)), 'faltam', miss.join());
}
fs.writeFileSync(OUT + 'animacoes.json', JSON.stringify(anims)); console.log('animacoes', (fs.statSync(OUT + 'animacoes.json').size / 1024).toFixed(0) + 'KB');
