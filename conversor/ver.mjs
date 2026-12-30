import { THREE, load } from './base.mjs';
const O = '../originais/';
for (const n of ['Sports_Male_04', 'Sports_Male_02', 'Sports_Male_03', 'Sports_Female_02']) {
  const g = load(O + n + '.fbx'); g.updateMatrixWorld(true);
  console.log('==', n, 'scale', g.scale.toArray(), 'anims', g.animations.length);
  g.traverse(o => { if (o.isMesh) { o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox; const m = [].concat(o.material); console.log(o.type, o.name, 'verts', o.geometry.attributes.position.count, 'idx', !!o.geometry.index, Object.keys(o.geometry.attributes), 'groups', JSON.stringify(o.geometry.groups), m.map(x => x.name), b.min.toArray().map(v => +v.toFixed(1)), b.max.toArray().map(v => +v.toFixed(1)), 'bones', o.skeleton && o.skeleton.bones.length, 'pos', o.position.toArray(), 'rot', o.rotation.toArray().slice(0, 3)); } });
  if (n === 'Sports_Male_04') { const v = new THREE.Vector3(); const p = (o, d) => { if (o.isBone || o.type === 'Group') console.log(' '.repeat(d) + o.type[0], o.name, o.getWorldPosition(v).toArray().map(x => +x.toFixed(1)).join(',')); o.children.forEach(c => p(c, d + 1)); }; p(g, 0); }
}
for (const n of ['m_run_neutral', 'm_idle_neutral_01', 'f_run_neutral', 'm_run_start', 'm_cheer_01']) {
  const g = load(O + n + '.max.fbx');
  console.log('==', n, g.animations.map(a => [a.name, a.duration.toFixed(2), a.tracks.length, a.tracks.slice(0, 5).map(t => t.name + ':' + t.times.length)]));
  let c = 0; g.traverse(o => { if (o.isMesh) c++; }); console.log('meshes', c, 'filhos', g.children.map(x => x.type + ':' + x.name));
}
