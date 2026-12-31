// Animais (modelos Quaternius, CC0) e o peão montado. Frente = +z.
const Bichos = (() => {
  const T = THREE, bin = (s, C) => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return new C(a.buffer); };
  const lin = c => new T.Color(c).convertSRGBToLinear(), V = (x, y, z) => new T.Vector3(x, y, z), Q = () => new T.Quaternion();
  // patas: cor das extremidades. cabeca: escurece cabeça e pescoço. lista: lista de burro e zebruras. ruano: pelos claros.
  // calcado: altura do branco nas patas [diant. esq., diant. dir., tras. esq., tras. dir.]. frente: largura da frente aberta. mancha: 1 = tobiano, 2 = oveiro. cola: cor da cola, se for outra
  const PELAGEM = {
    Gateado: { Main: '#b08a55', claro: '#cdb083', Hair: '#1b1410', Muzzle: '#4a4644', Hooves: '#3a322c', patas: '#2a2019', altura: 1.55, lista: '#33231a', frente: 0.05, calcado: [0, 0, 0.55, 0] },
    Mouro: { Main: '#626363', claro: '#7d7d7c', Hair: '#17171a', Muzzle: '#1d1d1f', Hooves: '#4a443e', patas: '#1b1b1e', altura: 1.5, cabeca: '#232326', ruano: '#a19f9c', calcado: [0.5, 0.42, 0, 0] },
    Tobiano: { Main: '#2a1d1b', claro: '#33241f', Hair: '#1b1311', Muzzle: '#2b2322', Hooves: '#b09a80', mancha: 1, cola: '#d8d2c8', calcado: [1.7, 1.7, 1.9, 1.9] },
    Colorado: { Main: '#8a4318', claro: '#a65c28', Hair: '#120c0a', Muzzle: '#2a1a14', Hooves: '#5a4a3c', patas: '#15100e', altura: 1.6, frente: 0.03, calcado: [0.62, 0, 0.7, 0] },
    Zaino: { Main: '#3a1b12', claro: '#4d2718', Hair: '#1c0e0a', Muzzle: '#1c1210', Hooves: '#3a302a', patas: '#160d0b', altura: 1.3, frente: 0.11, calcado: [0, 0, 0.4, 0.4] },
    Oveiro: { Main: '#4a2b22', claro: '#5a372b', Hair: '#3a2019', Muzzle: '#b08a7c', Hooves: '#a89078', mancha: 2, frente: 0.2, calcado: [1.2, 1.2, 1.25, 1.1] }
  };
  const BOI = { Main: '#7a3a1c', Main_Light: '#8f4d2a', Hooves: '#2b2420', Muzzle: '#c89a86', Horns: '#e6dcbc', Eye_White: '#2a1810' };
  function animal(d, escala, cores, sx = 1, sy = 1) {
    const root = new T.Group(), dentro = new T.Group(); dentro.scale.set(escala * sx, escala * sy, escala); root.add(dentro);
    const O = d.ossos.map(([n, p, t, r, s]) => { const b = new T.Bone(); b.name = n; b.position.fromArray(t); b.quaternion.fromArray(r); b.scale.fromArray(s); return b; });
    d.ossos.forEach((o, i) => (o[1] < 0 ? dentro : O[o[1]]).add(O[i])); O.forEach((b, i) => { b.name = 'o' + i; });
    const g = new T.BufferGeometry(), pos = bin(d.pos, Float32Array), mat = bin(d.mat, Uint8Array), cor = new Float32Array(pos.length);
    g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(bin(d.nor, Int8Array), 4, true)); g.setAttribute('color', new T.BufferAttribute(cor, 3));
    g.setAttribute('skinIndex', new T.BufferAttribute(bin(d.si, Uint8Array), 4)); g.setAttribute('skinWeight', new T.BufferAttribute(bin(d.sw, Uint8Array), 4, true)); g.setIndex(new T.BufferAttribute(bin(d.idx, Uint16Array), 1));
    const inv = bin(d.inv, Float32Array), sk = new T.Skeleton(d.pele.map(i => O[i]), d.pele.map((_, i) => new T.Matrix4().fromArray(inv, i * 16)));
    // A pelagem é calculada ponto a ponto no próprio corpo, para as marcas ficarem nítidas
    const zona = new Float32Array(mat.length); for (let i = 0; i < mat.length; i++) { const n = d.cores[mat[i]][0]; zona[i] = /^Main/.test(n) ? 1 : n === 'Hair' ? 2 : n === 'Muzzle' ? 3 : 0; } g.setAttribute('zona', new T.BufferAttribute(zona, 1));
    const U = { uPatas: { value: new T.Vector4() }, uCab: { value: new T.Vector4() }, uLista: { value: new T.Vector4() }, uRuano: { value: new T.Vector4() }, uClaro: { value: new T.Vector4() }, uCola: { value: new T.Vector4() }, uCal: { value: new T.Vector4() }, uAlt: { value: 1.5 }, uFrente: { value: 0 }, uMancha: { value: 0 } };
    const pele = new T.MeshPhongMaterial({ vertexColors: true, skinning: true, specular: 0x2a2622, shininess: 24 });
    pele.onBeforeCompile = s => {
      Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float zona; varying float vZ; varying vec3 vP; varying vec3 vNo;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvZ = zona; vP = position; vNo = normal;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying float vZ; varying vec3 vP; varying vec3 vNo; uniform vec4 uPatas, uCab, uLista, uRuano, uClaro, uCola, uCal; uniform float uAlt, uFrente, uMancha;
        float h3(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
        float ru3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec2 e = vec2(0., 1.); return mix(mix(mix(h3(i), h3(i + e.yxx), f.x), mix(h3(i + e.xyx), h3(i + e.yyx), f.x), f.y), mix(mix(h3(i + e.xxy), h3(i + e.yxy), f.x), mix(h3(i + e.xyy), h3(i + e.yyy), f.x), f.y), f.z); }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
        {
          vec3 c = diffuseColor.rgb, br = vec3(.80, .76, .70); float n = ru3(vP * 7.), fino = ru3(vP * vec3(60., 26., 60.));
          if (vZ > .5 && vZ < 1.5) {
            c = mix(c, uClaro.rgb, uClaro.a * smoothstep(.2, -.8, vNo.y) * .75);
            c = mix(c, uRuano.rgb, uRuano.a * (.2 + .22 * smoothstep(.2, .9, ru3(vP * vec3(120., 45., 120.))) + .12 * n));
            float cab = max(smoothstep(2.35, 3.0, vP.z + (vP.y - 3.6) * .3), 0.); c = mix(c, uCab.rgb, uCab.a * cab * .92);
            float corpo = smoothstep(1.9, 2.1, vP.y);
            c = mix(c, uLista.rgb, uLista.a * .85 * smoothstep(.075, .045, abs(vP.x)) * smoothstep(.55, .8, vNo.y) * step(vP.z, 1.5) * corpo);
            c = mix(c, uPatas.rgb, uPatas.a * smoothstep(uAlt + .12, uAlt - .5, vP.y + (n - .5) * .35));
            c = mix(c, uLista.rgb, uLista.a * .5 * smoothstep(.5, .9, sin(vP.y * 26. + n * 4.)) * smoothstep(1.1, 1.35, vP.y) * smoothstep(1.9, 1.6, vP.y));
            c *= .93 + .14 * fino * (.6 + n * .6);
          }
          if (vZ > .5 && vZ != 2.) {
            float alt = vP.z > 0. ? (vP.x > 0. ? uCal.x : uCal.y) : (vP.x > 0. ? uCal.z : uCal.w);
            if (vZ < 1.5 && alt > 0.) c = mix(c, br, smoothstep(.05, -.05, vP.y - alt - (n - .5) * .5));
            if (uFrente > 0. && vP.z > 2.55) c = mix(c, br, smoothstep(.03, -.02, abs(vP.x + (n - .5) * .05) - uFrente * (.7 + .5 * n)) * smoothstep(.0, .25, vNo.y) * smoothstep(4.62, 4.5, vP.y));
          }
          if (uMancha > .5 && uMancha < 1.5 && vZ < 1.5 && vZ > .5 && vP.z < 2.35) {
            float m = ru3(vP * vec3(.9, 1.15, 1.25) + vec3(3.7, 1.3, 8.2)) + .22 * ru3(vP * 4.) + .05 * n; float paleta = exp(-pow((vP.z - .95 - (vP.y - 2.6) * .25) / .42, 2.)), anca = smoothstep(-1.15, -1.75, vP.z);
            c = mix(c, br, smoothstep(.66, .70, m * .62 + paleta * .42 + anca * .42));
          }
          if (uMancha > 1.5 && vZ < 1.5 && vZ > .5) { float m = ru3(vP * 3.2) * .55 + ru3(vP * 9.) * .35 + fino * .14; c = mix(c, br * .93, smoothstep(.5, .6, m) * .85); }
          if (uCola.a > .5 && vZ > 1.5 && vZ < 2.5 && vP.z < 0.) c = uCola.rgb;
          if (vZ > 1.5 && vZ < 2.5) c *= .72 + .6 * ru3(vec3(vP.x * 38., vP.y * 3., vP.z * (vP.z < 0. ? 3. : 38.)));
          diffuseColor.rgb = c;
        }`);
    };
    const m = new T.SkinnedMesh(g, pele); dentro.add(m); m.bind(sk, new T.Matrix4()); m.frustumCulled = false; m.castShadow = m.receiveShadow = true;
    m.customDepthMaterial = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, skinning: true });
    function pinta(c) {
      const L = d.cores.map(([n, f]) => c[n] ? lin(c[n]) : /^Main/.test(n) && c.claro ? lin(c.Main) : new T.Color(...f)); for (let i = 0; i < mat.length; i++) { const q = L[mat[i]]; cor[i * 3] = q.r; cor[i * 3 + 1] = q.g; cor[i * 3 + 2] = q.b; } g.attributes.color.needsUpdate = true;
      const v = (u, x) => { const q = lin(x || '#000'); u.value.set(q.r, q.g, q.b, x ? 1 : 0); }; v(U.uPatas, c.patas); v(U.uCab, c.cabeca); v(U.uLista, c.lista); v(U.uRuano, c.ruano); v(U.uClaro, c.claro); v(U.uCola, c.cola);
      U.uCal.value.fromArray(c.calcado || [0, 0, 0, 0]); U.uAlt.value = c.altura || 1.5; U.uFrente.value = c.frente || 0; U.uMancha.value = c.mancha || 0; pelos.forEach(o => o.material.color.copy(lin(c.crina || c.Hair || '#000')));
    }
    const pelos = []; pinta(cores);
    const mix = new T.AnimationMixer(dentro), A = {};
    for (const k in d.anim) {
      const tr = d.anim[k].map(([i, p, t, v]) => { t = bin(t, Float32Array); v = bin(v, Float32Array); return p === 'r' ? new T.QuaternionKeyframeTrack(`o${i}.quaternion`, t, v) : new T.VectorKeyframeTrack(`o${i}.${p === 's' ? 'scale' : 'position'}`, t, v); });
      A[k] = mix.clipAction(new T.AnimationClip(k, -1, tr)); A[k].play(); A[k].setEffectiveWeight(0);
    }
    const osso = n => O[d.ossos.findIndex(o => o[0] === n)];
    // Topete e mecha da cernelha: tufos de fios presos ao osso, com a cor da crina
    function tufo(b, base, dir, n, comp, larg) {
      const M = new T.MeshPhongMaterial({ side: T.DoubleSide, specular: 0x222222, shininess: 18 }), gr = new T.Group();
      for (let i = 0; i < n; i++) { const u = n > 1 ? i / (n - 1) - 0.5 : 0, k = comp * (0.75 + 0.35 * Math.abs(Math.sin(i * 5.3))), c = new T.CatmullRomCurve3([base(u), base(u).add(dir(u).multiplyScalar(k * 0.5)).add(V(0, k * 0.12, 0)), base(u).add(dir(u).multiplyScalar(k)).add(V(0, -k * 0.1, 0))]), g = new T.TubeGeometry(c, 7, larg, 5), p = g.attributes.position; for (let r = 0; r <= 7; r++) { const o = c.getPointAt(r / 7), f = 1 - 0.85 * (r / 7) ** 1.6; for (let q = 0; q <= 5; q++) { const z = r * 6 + q; p.setXYZ(z, o.x + (p.getX(z) - o.x) * f, o.y + (p.getY(z) - o.y) * f, o.z + (p.getZ(z) - o.z) * f); } } const e = new T.Mesh(g, M); e.castShadow = true; gr.add(e); }
      root.add(gr); gr.updateMatrixWorld(true); b.attach(gr); pelos.push(gr.children[0]); return gr;
    }
    return { root, mix, A, osso, pinta, malha: m, tufo, mat, cores: d.cores };
  }

  // ---------- Peão ----------
  function peao({ D, corpo, rosto }) {
    const root = new T.Group(), bones = D.bones.map((n, i) => { const b = new T.Bone(); b.position.fromArray(D.pos, i * 3); b.quaternion.fromArray(D.quat, i * 4); return b; }), B = {};
    D.parent.forEach((p, i) => { (p < 0 ? root : bones[p]).add(bones[i]); B[D.bones[i]] = bones[i]; }); root.updateMatrixWorld(true);
    const g = new T.BufferGeometry(), at = (n, C, s, nm) => g.setAttribute(n, new T.BufferAttribute(bin(D[n], C), s, nm));
    at('position', Float32Array, 3); at('normal', Int8Array, 4, true); at('uv', Float32Array, 2); at('skinIndex', Uint8Array, 4); at('skinWeight', Uint8Array, 4, true); g.setIndex(new T.BufferAttribute(bin(D.index, Uint16Array), 1));
    D.groups.forEach((q, i) => g.addGroup(q.start, q.count, i));
    const m = new T.SkinnedMesh(g, D.groups.map(q => new T.MeshPhongMaterial({ map: q.mat === 'corpo' ? corpo : rosto, skinning: true, specular: 0x0c0c0c, shininess: 10 }))); root.add(m); m.bind(new T.Skeleton(bones), new T.Matrix4()); m.frustumCulled = false; m.castShadow = m.receiveShadow = true;
    m.customDepthMaterial = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, skinning: true });
    const wp = b => V().setFromMatrixPosition(b.matrixWorld), wq = b => Q().setFromRotationMatrix(b.matrixWorld);
    // roupa: peças presas aos ossos na posição de descanso, já no lugar certo em relação ao corpo
    const mat = (c, o) => new T.MeshPhongMaterial(Object.assign({ color: lin(c), specular: 0x111111, shininess: 12, side: T.DoubleSide }, o));
    const veste = (osso, geo, mt, p, dir) => { const o = new T.Mesh(geo, mt); o.position.copy(p); if (dir) o.quaternion.setFromUnitVectors(V(0, 1, 0), dir.clone().normalize()); o.castShadow = true; o.updateMatrixWorld(true); osso.attach(o); return o; };
    const bomb = mat('#705c42'), bota = mat('#2c1c14', { shininess: 40, specular: 0x333333 }), feltro = mat('#2a211b');
    for (const s of ['L', 'R']) {
      const a = wp(B[s + '_Thigh']), b = wp(B[s + '_Calf']), c = wp(B[s + '_Foot']), ab = b.clone().sub(a), bc = c.clone().sub(b);
      veste(B[s + '_Thigh'], new T.CylinderGeometry(0.105, 0.1, ab.length() * 0.92, 14), bomb, a.clone().addScaledVector(ab, 0.56), ab.clone().negate());
      veste(B[s + '_Thigh'], new T.SphereGeometry(0.1, 14, 10), bomb, b);
      veste(B[s + '_Calf'], new T.CylinderGeometry(0.1, 0.092, bc.length() * 0.42, 14), bomb, b.clone().addScaledVector(bc, 0.2), bc.clone().negate());
      veste(B[s + '_Calf'], new T.SphereGeometry(0.092, 14, 8), bomb, b.clone().addScaledVector(bc, 0.4)).scale.y = 0.5;
      veste(B[s + '_Calf'], new T.CylinderGeometry(0.072, 0.055, bc.length() * 0.58, 14), bota, b.clone().addScaledVector(bc, 0.7), bc.clone().negate());
    }
    for (const s of ['L', 'R']) {      // pé da bota, por cima do tênis do atleta
      const c = wp(B[s + '_Foot']), t = wp(B[s + '_Toe0']), y = t.y - 0.0; const o = veste(B[s + '_Foot'], new T.SphereGeometry(1, 18, 12), bota, new T.Vector3((c.x + t.x) / 2, 0.042, (c.z + t.z) / 2 + 0.035)); o.scale.set(0.053, 0.056, 0.155);
      const k = veste(B[s + '_Foot'], new T.CylinderGeometry(0.058, 0.062, 0.12, 14), bota, c.clone()); k.scale.z = 1.15;
    }
    const h = wp(B.Head), aba = new T.LatheGeometry([[0, 0.125], [0.05, 0.13], [0.085, 0.118], [0.098, 0.09], [0.106, 0.01], [0.112, 0], [0.17, -0.006], [0.215, 0.012], [0.217, 0.018], [0.17, 0.002], [0.112, 0.008]].map(p => new T.Vector2(...p)), 32);
    { const p = aba.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), y = p.getY(i); if (Math.hypot(x, z) > 0.15) p.setY(i, y + Math.abs(x) * 0.13 - Math.abs(z) * 0.09); if (y > 0.1 && Math.abs(x) < 0.03) p.setY(i, y - 0.022); p.setZ(i, z * 1.13); } aba.computeVertexNormals(); }
    const chap = veste(B.Head, aba, feltro, h.clone().add(V(0, 0.155, 0.022))), fita = veste(B.Head, new T.CylinderGeometry(0.108, 0.111, 0.025, 28, 1, true), mat('#8c1f1f'), h.clone().add(V(0, 0.175, 0.022))); fita.scale.z = 1.13;
    const nk = wp(B.Neck); const lenco = mat('#b3202a'); veste(B.Spine2, new T.TorusGeometry(0.078, 0.022, 8, 24), lenco, nk.clone().add(V(0, 0.02, 0.012)), V(0, 0.35, 1)); 
    { const s = new T.Shape(); s.moveTo(-0.1, 0); s.lineTo(0.1, 0); s.lineTo(0, -0.15); const o = veste(B.Spine2, new T.ShapeGeometry(s), lenco, nk.clone().add(V(0, 0.0, 0.112))); o.rotation.x += 0.05; }
    veste(B.Spine, new T.CylinderGeometry(0.172, 0.178, 0.085, 24, 1, true), mat('#3a2415', { shininess: 45, specular: 0x444444 }), wp(B.Spine).add(V(0, 0.04, 0.0))).scale.z = 0.78;
    // descanso, para as poses partirem sempre dele
    const base = bones.map(b => b.quaternion.clone()), quadril = B.Bip01.position.clone(), f0 = wp(B.R_Hand).sub(wp(B.R_Forearm)).normalize();
    const setW = (b, q) => { b.quaternion.copy(wq(b.parent).invert().multiply(q)); b.updateWorldMatrix(false, true); };
    const gira = (b, eixo, a) => setW(b, Q().setFromAxisAngle(eixo, a).multiply(wq(b)));
    const aponta = (b, filho, alvo) => { const p = wp(b), v = wp(filho).sub(p).normalize(); setW(b, Q().setFromUnitVectors(v, alvo.clone().sub(p).normalize()).multiply(wq(b))); };
    function membro(a, b, c, alvo, polo) {
      const pa = wp(a), l1 = b.position.length(), l2 = c.position.length(), dir = alvo.clone().sub(pa), d = Math.max(0.08, Math.min((l1 + l2) * 0.998, dir.length())); dir.normalize();
      const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), y = Math.sqrt(Math.max(0, l1 * l1 - x * x)), pp = polo.clone().addScaledVector(dir, -polo.dot(dir)).normalize();
      aponta(a, b, pa.clone().addScaledVector(dir, x).addScaledVector(pp, y)); aponta(b, c, pa.clone().addScaledVector(dir, d));
    }
    // sela: ponto do assento no mundo; e = { frente, lado, incl (tronco para a frente), estribos [E, D], redea, laco, olhar }
    function monta(sela, e) {
      bones.forEach((b, i) => b.quaternion.copy(base[i])); root.position.set(0, 0, 0); root.quaternion.setFromUnitVectors(V(0, 0, 1), e.frente); root.updateMatrixWorld(true);
      B.Bip01.position.copy(quadril); root.position.copy(sela).sub(wp(B.Bip01)).add(V(0, 0.09, 0)); root.updateMatrixWorld(true);
      const X = e.lado, Y = V(0, 1, 0);      // X = esquerda dele
      gira(B.Bip01, X, e.incl * 0.35); gira(B.Spine1, X, e.incl * 0.4); gira(B.Spine2, X, e.incl * 0.35); gira(B.Spine2, Y, e.torce || 0); gira(B.Neck, X, -e.incl * 0.7);
      ['L', 'R'].forEach((s, i) => { const k = i ? -1 : 1; membro(B[s + '_Thigh'], B[s + '_Calf'], B[s + '_Foot'], e.estribos[i], V().copy(e.frente).multiplyScalar(1).addScaledVector(X, k * 0.75).addScaledVector(Y, 0.35)); });
      membro(B.L_UpperArm, B.L_Forearm, B.L_Hand, e.redea, V().copy(X).multiplyScalar(0.7).addScaledVector(Y, -1).addScaledVector(e.frente, -0.5));
      if (e.up) gira(B.R_Clavicle, e.frente, -0.35 * e.up);
      membro(B.R_UpperArm, B.R_Forearm, B.R_Hand, e.laco, V().copy(X).multiplyScalar(-1).addScaledVector(Y, 0.1).addScaledVector(e.frente, -0.35));
      return { maoE: wp(B.L_Hand), maoD: wp(B.R_Hand).add(wp(B.R_Hand).sub(wp(B.R_Forearm)).normalize().multiplyScalar(0.08)) };
    }
    return { root, monta, B, lenco: c => lenco.color.copy(lin(c)) };
  }
  return { animal, peao, PELAGEM, BOI, lin };
})();
