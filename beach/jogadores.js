// Atletas realistas (Microsoft Rocketbox, licença MIT) animados em tempo real.
// Corrida e espera vêm prontas em modelos/animacoes.json.
// Os golpes são poses-chave (GOLPES): os braços e pernas são resolvidos para a mão levar a raquete até a bola.
// Eixos do corpo: x = esquerda dele, y = cima, z = frente. A mão da raquete é a direita (x negativo).
const Atletas = (() => {
  const T = THREE, V = (x, y, z) => new T.Vector3(x, y, z), Q = () => new T.Quaternion();
  const bin = (s, C) => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return new C(a.buffer); };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
  const REACH = 0.31;                 // do meio do cabo ao centro da raquete
  const TILT = 0.6, ST = Math.sin(TILT), CT = Math.cos(TILT);   // ângulo entre a raquete e a linha dos dedos

  // Cada pose: t (s, 0 = contato), h = cabo, d = para onde aponta a raquete, n = para onde olha a palma,
  // yaw/pitch = giro e inclinação do tronco, l = mão esquerda (sem l: segura a raquete), up = braço erguido
  const READY = { h: [-0.1, 1.03, 0.4], d: [0.45, 0.8, 0.3], n: [0.85, -0.3, -0.35], yaw: 0, pitch: 0.3, up: 0 };
  const G = {
    fore: { feet: [[0.26, 0.26], [-0.3, -0.16]], ball: [-0.78, 0.95, 0.3], keys: [
      { t: -0.42, h: [-0.46, 1.16, 0.0], d: [-0.35, 0.8, -0.5], n: [-0.8, 0, 0.6], yaw: -0.85, pitch: 0.2, l: [0.12, 1.2, 0.46] },
      { t: -0.13, h: [-0.6, 0.86, -0.14], d: [-0.6, -0.1, -0.8], n: [-0.75, 0.05, 0.6], yaw: -0.7, pitch: 0.26, l: [0.3, 1.12, 0.42] },
      { t: 0, h: [-0.49, 0.94, 0.2], d: [-0.94, 0.04, 0.33], n: [0.3, 0, 0.95], yaw: 0.0, pitch: 0.24, l: [0.36, 1.1, 0.2] },
      { t: 0.12, h: [-0.16, 1.18, 0.52], d: [-0.3, 0.45, 0.85], n: [0.95, 0, 0.3], yaw: 0.5, pitch: 0.18, l: [0.34, 1.1, 0.12] },
      { t: 0.28, h: [0.2, 1.4, 0.32], d: [0.55, 0.65, -0.5], n: [0.6, -0.6, -0.5], yaw: 0.75, pitch: 0.16, l: [0.3, 1.1, 0.1] }] },
    back: { feet: [[0.3, -0.16], [-0.2, 0.28]], ball: [0.6, 0.98, 0.42], keys: [
      { t: -0.42, h: [0.2, 1.14, 0.2], d: [0.45, 0.8, -0.4], n: [-0.6, 0.3, -0.7], yaw: 0.95, pitch: 0.24 },
      { t: -0.13, h: [0.3, 0.94, 0.14], d: [0.65, 0.05, -0.75], n: [-0.75, 0, -0.65], yaw: 1.05, pitch: 0.3 },
      { t: 0, h: [0.3, 0.97, 0.36], d: [0.95, 0.05, 0.25], n: [0.25, 0, -0.95], yaw: 0.7, pitch: 0.28, l: [0.42, 1.02, 0.0] },
      { t: 0.13, h: [-0.12, 1.16, 0.6], d: [0.1, 0.5, 0.85], n: [0.9, 0.1, -0.2], yaw: 0.2, pitch: 0.2, l: [0.46, 1.05, -0.12] },
      { t: 0.28, h: [-0.42, 1.36, 0.38], d: [-0.65, 0.7, 0.15], n: [0.3, 0, 0.95], yaw: -0.2, pitch: 0.16, l: [0.42, 1.05, 0.0] }] },
    foreV: { feet: [[0.22, 0.28], [-0.28, -0.08]], ball: [-0.72, 1.15, 0.36], keys: [
      { t: -0.32, h: [-0.38, 1.22, 0.2], d: [-0.4, 0.9, -0.05], n: [-0.35, 0, 0.95], yaw: -0.5, pitch: 0.24, l: [0.18, 1.2, 0.46] },
      { t: -0.1, h: [-0.46, 1.18, 0.14], d: [-0.6, 0.75, -0.15], n: [-0.3, 0.1, 0.95], yaw: -0.42, pitch: 0.26, l: [0.26, 1.16, 0.42] },
      { t: 0, h: [-0.47, 1.05, 0.33], d: [-0.8, 0.5, 0.15], n: [0.15, 0.1, 1], yaw: -0.1, pitch: 0.3, l: [0.3, 1.12, 0.34] },
      { t: 0.14, h: [-0.34, 1.0, 0.55], d: [-0.55, 0.5, 0.55], n: [0.6, 0.1, 0.8], yaw: 0.15, pitch: 0.3, l: [0.28, 1.1, 0.34] }] },
    backV: { feet: [[0.28, -0.1], [-0.18, 0.28]], ball: [0.52, 1.15, 0.45], keys: [
      { t: -0.32, h: [0.12, 1.2, 0.3], d: [0.45, 0.88, -0.05], n: [-0.2, 0.1, -0.95], yaw: 0.6, pitch: 0.24 },
      { t: -0.1, h: [0.2, 1.17, 0.25], d: [0.6, 0.75, -0.15], n: [-0.3, 0, -0.95], yaw: 0.72, pitch: 0.26 },
      { t: 0, h: [0.24, 1.04, 0.42], d: [0.8, 0.5, 0.15], n: [0.15, -0.1, -1], yaw: 0.6, pitch: 0.28, l: [0.42, 1.1, 0.1] },
      { t: 0.14, h: [0.06, 1.02, 0.6], d: [0.55, 0.55, 0.5], n: [0.6, -0.1, -0.75], yaw: 0.35, pitch: 0.28, l: [0.44, 1.1, 0.05] }] },
    over: { feet: [[0.2, 0.26], [-0.24, -0.22]], ball: [-0.32, 2.25, 0.34], keys: [
      { t: -0.45, h: [-0.44, 1.5, 0.02], d: [0.0, 0.9, -0.35], n: [0.2, 0.3, 0.9], yaw: -0.85, pitch: -0.02, l: [0.16, 1.82, 0.42], up: 0.4 },
      { t: -0.13, h: [-0.44, 1.66, -0.1], d: [0.25, -0.35, -0.9], n: [0.0, 0.85, -0.4], yaw: -0.6, pitch: -0.1, l: [0.26, 1.6, 0.42], up: 0.8 },
      { t: 0, h: [-0.3, 1.95, 0.24], d: [-0.05, 0.93, 0.32], n: [0.1, -0.3, 0.95], yaw: 0.05, pitch: 0.12, l: [0.26, 1.2, 0.3], up: 1 },
      { t: 0.11, h: [-0.12, 1.45, 0.6], d: [0.05, -0.2, 0.97], n: [0.3, -0.95, -0.2], yaw: 0.45, pitch: 0.42, l: [0.24, 1.1, 0.2], up: 0.3 },
      { t: 0.27, h: [0.2, 0.92, 0.42], d: [0.6, -0.75, -0.1], n: [0.7, 0.4, -0.6], yaw: 0.6, pitch: 0.42, l: [0.3, 1.1, 0.1], up: 0 }] },
    serve: { feet: [[0.18, 0.26], [-0.22, -0.2]], ball: [-0.3, 0.9, 0.45], keys: [
      { t: -0.42, h: [-0.5, 1.05, -0.2], d: [-0.35, 0.3, -0.9], n: [-0.8, 0.2, 0.4], yaw: -0.7, pitch: 0.24, l: [0.0, 1.0, 0.46] },
      { t: -0.13, h: [-0.5, 0.82, -0.12], d: [-0.4, -0.55, -0.75], n: [-0.5, 0.3, 0.8], yaw: -0.5, pitch: 0.3, l: [0.12, 1.02, 0.44] },
      { t: 0, h: [-0.12, 0.98, 0.32], d: [-0.66, -0.35, 0.5], n: [0.35, 0.2, 0.9], yaw: -0.02, pitch: 0.32, l: [0.28, 1.05, 0.26] },
      { t: 0.14, h: [-0.06, 1.3, 0.58], d: [-0.2, 0.7, 0.65], n: [0.8, 0.2, 0.3], yaw: 0.35, pitch: 0.16, l: [0.3, 1.05, 0.16] },
      { t: 0.3, h: [0.12, 1.48, 0.36], d: [0.5, 0.8, -0.1], n: [0.7, -0.4, -0.5], yaw: 0.55, pitch: 0.14, l: [0.3, 1.05, 0.1] }] }
  };
  const lift = (g, a, b) => Object.assign({}, g, { keys: g.keys.slice(0, 3).concat([Object.assign({}, g.keys[3], a), Object.assign({}, g.keys[4], b)]) });
  G.lobF = lift(G.fore, { h: [-0.34, 1.45, 0.5], d: [-0.25, 0.9, 0.35], n: [0.5, 0.4, 0.7] }, { h: [-0.18, 1.72, 0.34], d: [0.05, 0.97, 0.05], n: [0.8, 0.3, 0.4] });
  G.lobB = lift(G.back, { h: [0.06, 1.42, 0.56], d: [0.35, 0.85, 0.35], n: [0.4, -0.5, -0.7] }, { h: [-0.16, 1.62, 0.44], d: [0, 0.98, 0.1], n: [0.6, -0.3, -0.7] });

  // Curva suave que passa por todas as poses
  const F = k => k.h.concat(k.d, k.n, k.l || [k.h[0] + k.d[0] * 0.16, k.h[1] + k.d[1] * 0.16, k.h[2] + k.d[2] * 0.16], k.yaw, k.pitch, k.up || 0);
  const rv = F(READY);
  // Comemoração: raquete para o alto, braços abertos ou punho cerrado, cada atleta de um jeito
  const FESTA = [
    { h: [-0.34, 1.78, 0.14], d: [-0.1, 0.98, 0.12], n: [0.2, 0, 1], yaw: 0, pitch: -0.12, l: [0.34, 1.3, 0.3], up: 0.9 },
    { h: [-0.46, 1.72, 0.06], d: [-0.35, 0.93, 0], n: [0.2, 0, 1], yaw: 0, pitch: -0.16, l: [0.5, 1.78, 0.06], up: 0.8 },
    { h: [-0.3, 1.06, 0.3], d: [-0.3, 0.85, 0.4], n: [0.6, 0, 0.8], yaw: -0.25, pitch: 0.1, l: [0.26, 1.42, 0.34], up: 0 }].map(F);
  for (const g of Object.values(G)) {
    const end = g.keys[g.keys.length - 1].t + 0.3;
    g.k = [{ t: g.keys[0].t - 0.28, v: rv }, ...g.keys.map(k => ({ t: k.t, v: F(k) })), { t: end, v: rv }];
    g.t0 = g.k[0].t; g.t1 = end;
  }
  function sample(g, u, out) {
    const K = g.k; let i = 0;
    if (u <= K[0].t || u >= K[K.length - 1].t) { for (let j = 0; j < rv.length; j++) out[j] = rv[j]; return; }
    while (u > K[i + 1].t) i++;
    const a = K[Math.max(0, i - 1)], b = K[i], c = K[i + 1], d = K[Math.min(K.length - 1, i + 2)], h = c.t - b.t, s = (u - b.t) / h, s2 = s * s, s3 = s2 * s;
    for (let j = 0; j < out.length; j++) {
      const m0 = i ? (c.v[j] - a.v[j]) / (c.t - a.t) : 0, m1 = i + 2 < K.length ? (d.v[j] - b.v[j]) / (d.t - b.t) : 0;
      out[j] = (2 * s3 - 3 * s2 + 1) * b.v[j] + (s3 - 2 * s2 + s) * h * m0 + (3 * s2 - 2 * s3) * c.v[j] + (s3 - s2) * h * m1;
    }
  }

  // ---------- Carregar ----------
  function carregar(base, nomes, progresso) {
    const files = [...nomes.map(n => n + '.json'), 'animacoes.json'], tex = {}, dados = {};
    const imgs = nomes.flatMap(n => [n + '_corpo.jpg', n + '_rosto.jpg']);
    let done = 0; const total = files.length + imgs.length, tick = x => { progresso && progresso(++done / total); return x; };
    const tl = new T.TextureLoader();
    const img = f => new Promise((ok, no) => tl.load(base + f, t => { t.encoding = T.sRGBEncoding; t.anisotropy = 4; tex[f] = t; ok(tick()); }, undefined, no));
    return Promise.all([...files.map(f => fetch(base + f).then(r => { if (!r.ok) throw new Error(f); return r.json(); }).then(d => { dados[f.replace('.json', '')] = d; tick(); })), ...imgs.map(img)])
      .then(() => Promise.all(nomes.filter(n => dados[n].groups.some(g => g.mat === 'cabelo')).map(n => img(n + '_cabelo.png'))))
      .then(() => {
        for (const a of Object.values(dados.animacoes)) a.q = bin(a.q, Int16Array);
        return { dados, tex };
      });
  }

  // ---------- Raquete ----------
  function racket(cor) {
    const g = new T.Group(), s = new T.Shape();
    // contorno em gota: 26 cm de largura, cabo saindo da ponte
    s.moveTo(-0.022, 0.05); s.bezierCurveTo(-0.05, 0.12, -0.132, 0.15, -0.132, 0.26); s.bezierCurveTo(-0.132, 0.345, -0.07, 0.385, 0, 0.385);
    s.bezierCurveTo(0.07, 0.385, 0.132, 0.345, 0.132, 0.26); s.bezierCurveTo(0.132, 0.15, 0.05, 0.12, 0.022, 0.05); s.closePath();
    const hole = new T.Path(); hole.moveTo(0, 0.075); hole.lineTo(-0.034, 0.135); hole.quadraticCurveTo(0, 0.148, 0.034, 0.135); hole.closePath(); s.holes.push(hole);
    const lin = c => new T.Color(c).convertSRGBToLinear();
    const body = new T.Mesh(new T.ExtrudeGeometry(s, { depth: 0.026, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.004, bevelSegments: 1, curveSegments: 10 }), new T.MeshPhongMaterial({ color: lin(cor), specular: 0x333333, shininess: 40 }));
    body.position.z = -0.013;
    const grip = new T.Mesh(new T.CylinderGeometry(0.0165, 0.019, 0.17, 10), new T.MeshPhongMaterial({ color: 0x0a0a0c, specular: 0x111111 })); grip.position.y = -0.015;
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
    x.strokeStyle = 'rgba(255,255,255,.75)'; x.lineWidth = 5; x.beginPath(); x.arc(64, 64, 52, 0.5, 2.6); x.stroke(); x.beginPath(); x.arc(64, 64, 52, 3.6, 5.8); x.stroke();
    x.fillStyle = 'rgba(0,0,0,.8)'; for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) if (i * i + j * j < 12) { x.beginPath(); x.arc(64 + i * 12, 64 + j * 12, 3, 0, 7); x.fill(); }
    const tx = new T.CanvasTexture(c); tx.encoding = T.sRGBEncoding;
    const fm = new T.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false });
    for (const q of [-1, 1]) { const f = new T.Mesh(new T.CircleGeometry(0.11, 20), fm); f.position.set(0, 0.255, q * 0.0195); if (q < 0) f.rotation.y = Math.PI; g.add(f); }
    g.add(body, grip); g.solid = [body, grip]; return g;
  }

  // Sombra projetada no chão, na direção do sol da cena
  const SX = 11 / 19, SZ = -8 / 19;
  const PROJ = new T.Matrix4().set(1, SX, 0, 0, 0, 0, 0, 0.014, 0, SZ, 1, 0, 0, 0, 0, 1);
  const shadowMat = skinning => new T.MeshBasicMaterial({ color: 0x020a2a, transparent: true, opacity: 0.45, depthWrite: false, side: T.DoubleSide, skinning, stencilWrite: true, stencilFunc: T.EqualStencilFunc, stencilRef: 0, stencilZPass: T.IncrementStencilOp });
  const matSkin = shadowMat(true), matSolid = shadowMat(false);

  // ---------- Um atleta ----------
  function criar(cena, { dados, tex }, nome, sexo, corRaquete, jeito = 0) {
    const D = dados[nome], A = k => dados.animacoes[k + '_' + sexo], root = new T.Group(); cena.add(root);
    const bones = D.bones.map((n, i) => { const b = new T.Bone(); b.name = n; b.position.fromArray(D.pos, i * 3); b.quaternion.fromArray(D.quat, i * 4); return b; });
    D.parent.forEach((p, i) => (p < 0 ? root : bones[p]).add(bones[i]));
    root.updateMatrixWorld(true);
    const B = {}; bones.forEach(b => { B[b.name] = b; });
    const geo = new T.BufferGeometry(), at = (n, C, s, norm, src) => geo.setAttribute(n, new T.BufferAttribute(bin(D[src || n], C), s, norm));
    at('position', Float32Array, 3); at('normal', Int8Array, 4, true); at('uv', Float32Array, 2); at('skinIndex', Uint8Array, 4); at('skinWeight', Uint8Array, 4, true);
    // o three r128 espera normais com 3 componentes no mesmo atributo; 4 bytes alinhados também funcionam
    geo.setIndex(new T.BufferAttribute(bin(D.index, Uint16Array), 1));
    const mats = D.groups.map((g, i) => {
      geo.addGroup(g.start, g.count, i); const hair = g.mat === 'cabelo';
      return new T.MeshPhongMaterial({ map: tex[`${nome}_${g.mat}.${hair ? 'png' : 'jpg'}`], skinning: true, specular: 0x0c0c0c, shininess: 14, alphaTest: hair ? 0.4 : 0, side: hair ? T.DoubleSide : T.FrontSide });
    });
    const skel = new T.Skeleton(bones), mesh = new T.SkinnedMesh(geo, mats); root.add(mesh); mesh.bind(skel, new T.Matrix4()); mesh.frustumCulled = false; mesh.receiveShadow = true;
    const shade = new T.SkinnedMesh(geo, D.groups.map(() => matSkin)); shade.bindMode = 'detached'; shade.bind(skel, new T.Matrix4());
    shade.frustumCulled = false; shade.matrixAutoUpdate = false; shade.matrix.copy(PROJ); shade.renderOrder = 1; cena.add(shade);
    const rk = racket(corRaquete); cena.add(rk);
    const rkShade = rk.solid.map(m => { const s = new T.Mesh(m.geometry, matSolid); s.matrixAutoUpdate = false; s.frustumCulled = false; s.renderOrder = 1; cena.add(s); return s; });

    // Medidas na posição de descanso
    const wp = b => V().setFromMatrixPosition(b.matrixWorld), wq = (b, q) => (q || Q()).setFromRotationMatrix(b.matrixWorld);
    const basis = (x, y, z) => Q().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, z));
    const f0 = wp(B.R_Hand).sub(wp(B.R_Forearm)).normalize(), s0 = V(0, 0, 1).addScaledVector(f0, -f0.z).normalize(), p0 = s0.clone().cross(f0);
    const handFix = basis(f0, p0, s0).invert().multiply(wq(B.R_Hand)), handInv = handFix.clone().invert();   // mão real <-> eixos (dedos, palma, polegar)
    const headFwd = V(0, 0, 1).applyQuaternion(wq(B.Head).invert());
    const hip0 = D.pos[1], idleHip = A('espera').p[1], ankle = wp(B.L_Foot).y;

    // Ferramentas de osso
    const q1 = Q(), q2 = Q(), q3 = Q(), v1 = V(), v2 = V(), v3 = V(), v4 = V(), v5 = V(), UP = V(0, 1, 0);
    const setW = (b, q) => { b.quaternion.copy(wq(b.parent, q3).invert().multiply(q)); b.updateWorldMatrix(false, true); };
    const turn = (b, axis, ang) => { if (Math.abs(ang) > 1e-4) setW(b, q1.setFromAxisAngle(axis, ang).multiply(wq(b, q2))); };
    const aim = (b, child, to) => { v4.setFromMatrixPosition(b.matrixWorld); v5.setFromMatrixPosition(child.matrixWorld).sub(v4).normalize(); setW(b, q1.setFromUnitVectors(v5, v4.subVectors(to, v4).normalize()).multiply(wq(b, q2))); };
    function limb(a, b, c, target, pole) {
      const pa = v1.setFromMatrixPosition(a.matrixWorld), l1 = b.position.length(), l2 = c.position.length();
      const dir = v2.subVectors(target, pa), d = clamp(dir.length(), 0.08, (l1 + l2) * 0.999); dir.normalize();
      const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), y = Math.sqrt(Math.max(0, l1 * l1 - x * x));
      const pp = v3.copy(pole).addScaledVector(dir, -pole.dot(dir)).normalize();
      const elbow = V().copy(pa).addScaledVector(dir, x).addScaledVector(pp, y), end = V().copy(pa).addScaledVector(dir, d);
      aim(a, b, elbow); aim(b, c, end);
    }
    const st = { phase: Math.random(), run: 0, hipYaw: 0, cur: rv.slice(), out: rv.slice(), w: 0, feet: [[0.25, 0.03], [-0.25, -0.03]], cheer: 0, cheerT: 0, crouch: 0.1, look: V(0, 1, 5), lean: 0, off: V(), t: Math.random() * 3 };
    const ease = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
    const qa = Q(), qb = Q();
    const pose = (an, time, i, q) => {
      const f = clamp((time % an.dur + an.dur) % an.dur * an.fps, 0, an.frames - 1.001), k = Math.floor(f), o = k * D.bones.length * 4 + i * 4, o2 = o + D.bones.length * 4;
      q.set(an.q[o], an.q[o + 1], an.q[o + 2], an.q[o + 3]).normalize(); qb.set(an.q[o2], an.q[o2 + 1], an.q[o2 + 2], an.q[o2 + 3]).normalize(); q.slerp(qb, f - k); return k;
    };

    // e = {x, z, yaw, vx, vz, dt, golpe: {tipo, u, bola: Vector3 no mundo} | null, atento, olhar: Vector3, festa, pulo}
    function update(e) {
      const dt = Math.min(e.dt, 0.1), cy = Math.cos(e.yaw), sy = Math.sin(e.yaw);
      const fwd = e.vx * sy + e.vz * cy, side = e.vx * cy - e.vz * sy, sp = Math.hypot(fwd, side);   // side > 0 = esquerda dele
      st.t += dt; st.run = ease(st.run, smooth((sp - 0.35) / 1.5), 10, dt);
      let ang = Math.atan2(side, fwd), dir = 1;
      if (Math.abs(ang) > 1.85) { ang -= Math.sign(ang) * Math.PI; dir = -1; }
      st.hipYaw = ease(st.hipYaw, sp > 0.4 ? clamp(ang, -1.35, 1.35) : 0, 9, dt);
      const run = A('corre'), idle = A('espera');
      st.phase += dt * dir * Math.max(0.75, Math.min(1.75, sp / 3.05));
      st.cheer = ease(st.cheer, e.festa ? 1 : 0, 5, dt); if (e.festa) st.cheerT += dt; else if (st.cheer < 0.02) st.cheerT = 0;

      // 1. animações prontas misturadas
      root.position.set(e.x, (e.pulo || 0) + st.cheer * (1 - st.run) * 0.13 * Math.abs(Math.sin(st.cheerT * 6.5)), e.z); root.rotation.y = e.yaw;
      let k = 0;
      bones.forEach((b, i) => {
        pose(idle, st.t, i, b.quaternion);
        if (st.run > 0.005) { k = pose(run, st.phase, i, qa); b.quaternion.slerp(qa, st.run); }
      });
      const hy = (idle.p[1] + (run.p[k * 3 + 1] - idle.p[1]) * st.run) * hip0 / idleHip;
      B.Bip01.position.set(0, hy, 0);
      root.updateMatrixWorld(true);
      const X = V(cy, 0, -sy), Z = V(sy, 0, cy), W = (x, y, z) => V().copy(root.position).addScaledVector(X, x).addScaledVector(UP, y).addScaledVector(Z, z);
      turn(B.Bip01, UP, st.hipYaw * st.run);

      // 2. golpe: poses-chave, corrigidas para o ponto real da bola
      const g = e.golpe && G[e.golpe.tipo], u = g ? e.golpe.u : 0, on = g && u > g.t0 && u < g.t1;
      if (on) sample(g, u, st.out); else for (let j = 0; j < rv.length; j++) st.out[j] = e.festa ? FESTA[jeito][j] : rv[j];
      if (e.festa && !on) { const k = Math.sin(st.cheerT * 6.5 * 2) * 0.06; st.out[1] += k; st.out[10] += k * (jeito === 2 ? 2 : 1); }
      let ox = 0, oy = 0, oz = 0;
      if (on && e.golpe.bola) {
        const b = v1.copy(e.golpe.bola).sub(root.position), w = Math.exp(-((u / (u < 0 ? 0.16 : 0.1)) ** 2));
        ox = clamp(b.dot(X) - g.ball[0], -0.45, 0.45) * w; oy = clamp(b.y - g.ball[1], -0.75, 0.5) * w; oz = clamp(b.dot(Z) - g.ball[2], -0.35, 0.45) * w;
      }
      const kk = on ? 48 : 9, c = st.cur, busy = on ? 1 : 0;
      for (let j = 0; j < c.length; j++) c[j] = ease(c[j], st.out[j], kk, dt);
      st.off.set(ease(st.off.x, ox, 40, dt), ease(st.off.y, oy, 40, dt), ease(st.off.z, oz, 40, dt));
      st.w = ease(st.w, busy, 12, dt);
      const ready = (e.atento ? 1 : 0.25) * (1 - st.cheer * 0.6);
      st.lean = ease(st.lean, Math.max(ready, busy) , 8, dt);

      // 3. pernas: abre a base, dobra os joelhos e mantém os pés no chão
      const low = Math.max(0, -st.off.y), feet = on ? g.feet : [[0.25, 0.04], [-0.25, -0.04]];
      const drop = ease(st.crouch, (0.05 + 0.1 * st.lean) * (1 - 0.45 * st.run) + low * 0.32 + (on && u < -0.08 ? 0.04 : 0), 12, dt); st.crouch = drop;
      const sides = ['L', 'R'].map((s, i) => {
        const f = st.feet[i]; f[0] = ease(f[0], feet[i][0], 9, dt); f[1] = ease(f[1], feet[i][1], 9, dt);
        const p = wp(B[s + '_Foot']), q = wq(B[s + '_Foot']), stay = (1 - st.run) * Math.max(st.lean, 0.35);
        const wide = W(f[0], ankle, f[1]); p.lerp(wide, stay);
        return { s, p, q, stay };
      });
      const shiftX = clamp(st.off.x, -0.3, 0.3) * 0.45, shiftZ = st.off.z * 0.35;
      B.Bip01.position.set(0, hy - drop, 0); B.Bip01.updateWorldMatrix(false, true);
      if (Math.abs(shiftX) + Math.abs(shiftZ) > 0.002) { B.Bip01.position.add(V(shiftX, 0, shiftZ)); B.Bip01.updateWorldMatrix(false, true); }
      turn(B.Bip01, UP, c[12] * 0.3 * (1 - st.run)); 
      for (const o of sides) {
        const out = o.s === 'L' ? 0.28 : -0.28, kneeDir = V().copy(Z).applyAxisAngle(UP, st.hipYaw * st.run).addScaledVector(X, out * o.stay);
        limb(B[o.s + '_Thigh'], B[o.s + '_Calf'], B[o.s + '_Foot'], o.p, kneeDir);
        q1.setFromAxisAngle(UP, out * o.stay * 1.1); setW(B[o.s + '_Foot'], Q().copy(q1).multiply(o.q));
      }

      // 4. tronco e cabeça
      const twist = c[12] - st.hipYaw * st.run - c[12] * 0.3 * (1 - st.run), bend = c[13] * st.lean + low * 0.75;
      turn(B.Spine1, UP, twist * 0.45); turn(B.Spine2, UP, twist * 0.55);
      const bx = V().copy(X).applyAxisAngle(UP, c[12] * 0.4);
      turn(B.Spine1, bx, bend * 0.55); turn(B.Spine2, bx, bend * 0.45);
      turn(B.Spine1, Z, -st.off.x * 0.5);
      st.look.lerp(e.olhar, 1 - Math.exp(-14 * dt));
      const see = (b, lim, w) => {
        const f = v1.copy(headFwd).applyQuaternion(wq(B.Head, q1)), to = v2.copy(st.look).sub(v3.setFromMatrixPosition(B.Head.matrixWorld)).normalize();
        const a = f.angleTo(to); if (a < 0.01) return;
        const ax = v3.crossVectors(f, to).normalize().clone(); turn(b, ax, Math.min(a, lim) * w);
      };
      see(B.Neck, 0.9, 0.45); see(B.Head, 0.8, 0.8);

      // 5. braços: a mão direita leva a raquete; a esquerda apoia ou equilibra
      if (c[14] > 0.01) { turn(B.R_Clavicle, Z, -0.42 * c[14]); }
      const wl = st.w > 0.4 ? 1 : 1 - 0.85 * st.run;
      {
        const Dv = V(0, 0, 0).addScaledVector(X, c[3]).addScaledVector(UP, c[4]).addScaledVector(Z, c[5]).normalize();
        const P = V(0, 0, 0).addScaledVector(X, c[6]).addScaledVector(UP, c[7]).addScaledVector(Z, c[8]); P.addScaledVector(Dv, -P.dot(Dv)).normalize();
        const E = V().crossVectors(Dv, P), f = V().addScaledVector(Dv, ST).addScaledVector(E, -CT), s = V().addScaledVector(Dv, CT).addScaledVector(E, ST);
        const sway = st.run * (1 - st.w) * Math.sin(st.phase / run.dur * Math.PI * 2) * 0.05;
        const grip = W(c[0] + st.off.x + sway, c[1] + st.off.y - drop * (1 - st.w) * 0.6, c[2] + st.off.z), hand = grip.clone().addScaledVector(f, -0.085).addScaledVector(P, -0.03);
        const pole = V().addScaledVector(X, -0.75).addScaledVector(UP, -1 + c[14] * 0.9).addScaledVector(Z, -0.5 + c[14] * 0.2);
        limb(B.R_UpperArm, B.R_Forearm, B.R_Hand, hand, pole);
        setW(B.R_Hand, basis(f, P, s).multiply(handFix));
      }
      if (wl > 0.02) {
        const old = [B.L_UpperArm, B.L_Forearm].map(b => b.quaternion.clone());
        const m = e.maoEsq, tgt = m ? m.clone() : W(c[9] + st.off.x * (1 - st.w * 0.6), c[10] - drop * 0.6 + st.off.y * 0.3, c[11]);
        v1.setFromMatrixPosition(B.L_Hand.matrixWorld); limb(B.L_UpperArm, B.L_Forearm, B.L_Hand, tgt, V().addScaledVector(X, 0.7).addScaledVector(UP, -1).addScaledVector(Z, -0.4));
        [B.L_UpperArm, B.L_Forearm].forEach((b, i) => { if (wl < 0.99) b.quaternion.slerpQuaternions(old[i], b.quaternion.clone(), wl); }); if (wl < 0.99) B.L_UpperArm.updateWorldMatrix(false, true);
      }

      // 6. raquete presa à mão
      const hq = wq(B.R_Hand).multiply(handInv), f = V(1, 0, 0).applyQuaternion(hq), p = V(0, 1, 0).applyQuaternion(hq), s = V(0, 0, 1).applyQuaternion(hq);
      const Dv = V().addScaledVector(s, CT).addScaledVector(f, ST).normalize();
      rk.position.setFromMatrixPosition(B.R_Hand.matrixWorld).addScaledVector(f, 0.085).addScaledVector(p, 0.03);
      rk.quaternion.copy(basis(V().crossVectors(Dv, p), Dv, p)); rk.updateMatrixWorld(true);
      rkShade.forEach((m, i) => { m.matrix.multiplyMatrices(PROJ, rk.solid[i].matrixWorld); m.matrixWorldNeedsUpdate = true; });
    }
    const centro = () => V(0, REACH - 0.055, 0).applyMatrix4(rk.matrixWorld);
    return { root, update, centro, bones: B };
  }
  return { carregar, criar, G };
})();
