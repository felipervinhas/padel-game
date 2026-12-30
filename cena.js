// Desenha a quadra, os jogadores e a bola. Só lê o estado do jogo, nunca muda.
function criarCena(canvas) {
  const T = THREE, { W, L, SL } = Padel;
  const ren = new T.WebGLRenderer({ canvas, antialias: true });
  const small = Math.min(screen.width, screen.height) < 600;
  let ratio = Math.min(devicePixelRatio || 1, 1.5);
  ren.setPixelRatio(ratio);
  // A sombra da quadra é calculada uma vez só; jogadores e bola têm sombra desenhada.
  ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFShadowMap; ren.shadowMap.autoUpdate = false;
  ren.outputEncoding = T.sRGBEncoding;
  const sc = new T.Scene(), cam = new T.PerspectiveCamera(42, 1, 0.1, 220);
  sc.fog = new T.Fog(0xcdeaf0, 45, 130);

  const lin = c => new T.Color(c).convertSRGBToLinear();
  const mat = (c, o) => new T.MeshLambertMaterial(Object.assign({ color: lin(c) }, o));
  const add = (geo, m, x, y, z, par, sh) => {
    const o = new T.Mesh(geo, m); o.position.set(x, y, z);
    if (sh !== 0) o.castShadow = true;
    o.receiveShadow = true; (par || sc).add(o); return o;
  };
  const box = (w, h, d) => new T.BoxGeometry(w, h, d);
  const tex = (w, h, fn) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h);
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; return t;
  };

  // Junta todas as peças paradas de um grupo numa malha só (muito mais leve para a placa de vídeo).
  // Cores viram cor por vértice; 'moves' são os grupos que se mexem e ficam de fora.
  const flat = [0, 2].map(side => new T.MeshLambertMaterial({ vertexColors: true, side }));
  function merge(rootObj, pick, material, moves) {
    const pos = [], nor = [], col = [], uv = [], gone = [];
    rootObj.updateWorldMatrix(true, true);
    const inv = rootObj.matrixWorld.clone().invert(), m = new T.Matrix4(), nm = new T.Matrix3(), v = new T.Vector3();
    (function walk(o) {
      if (o !== rootObj && moves && moves.has(o)) return;
      if (o.isMesh && !o.isInstancedMesh && !o.userData.keep && pick(o)) {
        const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry, a = g.attributes, c = o.material.color;
        m.multiplyMatrices(inv, o.matrixWorld); nm.getNormalMatrix(m);
        for (let i = 0; i < a.position.count; i++) {
          v.fromBufferAttribute(a.position, i).applyMatrix4(m); pos.push(v.x, v.y, v.z);
          v.fromBufferAttribute(a.normal, i).applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z);
          col.push(c.r, c.g, c.b); uv.push(a.uv.getX(i), a.uv.getY(i));
        }
        gone.push(o);
      }
      o.children.forEach(walk);
    })(rootObj);
    gone.forEach(o => o.parent.remove(o));
    if (!pos.length) return null;
    const g = new T.BufferGeometry(), F = T.Float32BufferAttribute;
    g.setAttribute('position', new F(pos, 3)); g.setAttribute('normal', new F(nor, 3)); g.setAttribute('color', new F(col, 3)); g.setAttribute('uv', new F(uv, 2));
    const out = new T.Mesh(g, material); out.userData.keep = true; rootObj.add(out); return out;
  }
  const plain = side => o => o.material.isMeshLambertMaterial && !o.material.map && o.material.side === side;

  // Céu, luz e chão
  sc.background = tex(4, 256, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#3fa9d8'); g.addColorStop(0.55, '#a5dcea'); g.addColorStop(1, '#ffe9cf');
    x.fillStyle = g; x.fillRect(0, 0, w, h);
  });
  sc.add(new T.HemisphereLight(0xe6f6ff, 0xe09a78, 0.85));
  const sun = new T.DirectionalLight(0xfff0d6, 1.15);
  sun.position.set(-11, 19, 8); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, near: 1, far: 50 });
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
  sc.add(sun);
  add(new T.PlaneGeometry(260, 260), mat(0xe58a5f), 0, -0.06, 0, null, 0).rotation.x = -Math.PI / 2;
  add(box(17, 0.05, 27), mat(0xd9653d), 0, -0.035, 0, null, 0);

  // Piso azul com areia e linhas
  const turf = tex(512, 1024, (x, w, h) => {
    x.fillStyle = '#1b56cf'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 26000; i++) { x.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,.055)' : 'rgba(4,20,90,.1)'; x.fillRect(Math.random() * w, Math.random() * h, 1.6, 3); }
    const m = w / 10; x.fillStyle = '#fff';
    const s = SL * m, t = 3.2;
    x.fillRect(0, h / 2 - s - t / 2, w, t); x.fillRect(0, h / 2 + s - t / 2, w, t);
    x.fillRect(w / 2 - t / 2, h / 2 - s - m * 0.2, t, s * 2 + m * 0.4);
  });
  const floor = add(new T.PlaneGeometry(10, 20), new T.MeshLambertMaterial({ map: turf }), 0, 0, 0, null, 0);
  floor.rotation.x = -Math.PI / 2;

  // Vidros, grades e postes
  const glass = new T.MeshBasicMaterial({ color: 0xdff6ff, transparent: true, opacity: 0.17, side: T.DoubleSide, depthWrite: false });
  const meshTex = tex(32, 32, x => { x.strokeStyle = '#fff'; x.lineWidth = 3; x.strokeRect(0, 0, 32, 32); });
  meshTex.wrapS = meshTex.wrapT = T.RepeatWrapping;
  const steel = mat(0x17306e);
  const wire = new T.MeshBasicMaterial({ map: meshTex, color: 0x17306e, transparent: true, opacity: 0.42, side: T.DoubleSide, depthWrite: false });
  const fence = (w, h, x, y, z, ry) => {
    const geo = new T.PlaneGeometry(w, h), u = geo.attributes.uv;
    for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * w * 8, u.getY(i) * h * 8);
    const o = add(geo, wire, x, y, z, null, 0);
    o.rotation.y = ry; o.receiveShadow = false;
  };
  const pane = (w, h, x, y, z, ry) => {
    const o = add(new T.PlaneGeometry(w, h), glass, x, y, z, null, 0);
    o.rotation.y = ry; o.receiveShadow = false;
  };
  const post = (x, z, h) => add(box(0.08, h, 0.08), steel, x, h / 2, z);
  const rail = (w, x, y, z, side) => add(side ? box(0.05, 0.05, w) : box(w, 0.05, 0.05), steel, x, y, z);
  for (const s of [-1, 1]) {
    if (s < 0) for (let i = 0; i < 5; i++) pane(1.98, 3, -4 + i * 2, 1.5, s * L, 0);
    if (s < 0) fence(10, 1, 0, 3.5, s * L, 0);
    for (let i = 0; i <= 5; i++) if (s < 0 || i % 5 === 0) post(-5 + i * 2, s * (L + 0.05), 4);
    if (s < 0) { rail(10, 0, 4, s * L); rail(10, 0, 3, s * L); }
    for (const q of [-1, 1]) {
      const x = q * W, r = Math.PI / 2;
      pane(1.98, 3, x, 1.5, s * 9, r); pane(1.98, 2, x, 1, s * 7, r);
      fence(2, 1, x, 3.5, s * 9, r); fence(2, 1, x, 2.5, s * 7, r); fence(5.2, 3, x, 1.5, s * 3.4, r);
      post(x + q * 0.05, s * 8, 4); post(x + q * 0.05, s * 6, 3); post(x + q * 0.05, s * 3.4, 3); post(x + q * 0.05, s * 0.8, 3);
      rail(2, x, 4, s * 9, 1); rail(7.2, x, 3, s * 4.4, 1); rail(2, x, 2, s * 7, 1);
    }
  }
  // Rede
  const netT = meshTex.clone(); netT.needsUpdate = true; netT.repeat.set(170, 15);
  add(new T.PlaneGeometry(10, 0.84), new T.MeshBasicMaterial({ map: netT, color: 0x0b1c4d, transparent: true, opacity: 0.75, side: T.DoubleSide }), 0, 0.44, 0, null, 0);
  add(box(10, 0.07, 0.03), mat(0xffffff), 0, 0.88, 0); add(box(0.05, 0.86, 0.03), mat(0xffffff), 0, 0.43, 0);
  for (const q of [-1, 1]) add(new T.CylinderGeometry(0.05, 0.05, 1, 10), steel, q * 5, 0.5, 0);

  // Clube em volta: arquibancada, sebe, casas, palmeiras, refletores
  const white = mat(0xfff6ea), roof = mat(0xc9502e), leaf = mat(0x3f8f4f), leaf2 = mat(0x2f7443), trunk = mat(0xa9744a);
  for (let i = 0; i < 4; i++) add(box(16, 0.55, 1.1), white, 0, 0.27 + i * 0.55, -13.6 - i * 1.1);
  const fans = [], fg = new T.CylinderGeometry(0.17, 0.23, 0.6, 8), hg = new T.SphereGeometry(0.15, 10, 8);
  const shirts = [0xffd23f, 0xffffff, 0xe8643c, 0x1746b8, 0x23a6a0, 0xf29bb2], skins = [0xf0c39d, 0xc98d62, 0x8a5a3c, 0xe0aa80];
  const N = 76, bodies = new T.InstancedMesh(fg, mat(0xffffff), N), heads = new T.InstancedMesh(hg, mat(0xffffff), N), col = new T.Color();
  for (let i = 0; i < N; i++) {
    const r = i % 4;
    fans.push({ x: -7.5 + (Math.floor(i / 4) / 18) * 15 + (Math.random() - 0.5) * 0.3, y: 0.85 + r * 0.55, z: -13.5 - r * 1.1, p: Math.random() * 6 });
    bodies.setColorAt(i, col.copy(lin(shirts[(i * 7 + r) % 6]))); heads.setColorAt(i, col.copy(lin(skins[(i * 5) % 4])));
  }
  sc.add(bodies, heads);
  add(box(60, 2.2, 1.6), leaf2, 0, 1.1, -21); 
  for (const q of [-1, 1]) add(box(1.4, 1.5, 44), leaf2, q * 13.5, 0.75, -2);
  for (const [x, w, h] of [[-19, 9, 5.5], [-8, 7, 4.2], [9, 10, 5], [21, 8, 6.4]]) {
    add(box(w, h, 6), white, x, h / 2, -28);
    add(box(w + 0.8, 0.5, 6.8), roof, x, h + 0.2, -28);
    for (let i = 0; i < 3; i++) add(box(1, 1.5, 0.1), mat(0x2a78b8), x + (i - 1) * w * 0.29, h - 1.6, -24.95, null, 0);
  }
  const palm = (x, z, h) => {
    const g = new T.Group(); g.position.set(x, 0, z); sc.add(g);
    for (let i = 0; i < 5; i++) { const s = add(new T.CylinderGeometry(0.17 - i * 0.015, 0.2 - i * 0.015, h / 5 + 0.05, 8), trunk, Math.sin(i * 0.4) * 0.35, h / 10 + i * h / 5, 0, g); s.rotation.z = -0.07; }
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * Math.PI * 2, f = new T.Group(); f.position.set(0.35, h, 0); f.rotation.y = a; g.add(f);
      const geo = new T.PlaneGeometry(2.7, 0.62, 6, 2), p = geo.attributes.position;
      for (let k = 0; k < p.count; k++) { const u = (p.getX(k) + 1.35) / 2.7, v = p.getY(k); p.setXYZ(k, u * 2.5, 0.55 * u - 1.75 * u * u - Math.abs(v) * 0.5, v * (1.15 - u * 0.95)); }
      geo.computeVertexNormals();
      add(geo, new T.MeshLambertMaterial({ color: lin(i % 2 ? 0x5cb868 : 0x3f9854), side: T.DoubleSide }), 0, 0, 0, f);
    }
  };
  palm(-10.5, -12, 7); palm(10.8, -14, 8.2); palm(-15, -23, 9.5); palm(15.5, -22, 8); palm(1.5, -23, 9); palm(-10.4, -1, 6.2); palm(10.6, 1.5, 6.6);
  for (const x of [-6.4, 6.4]) for (const z of [-7, 7]) {
    add(new T.CylinderGeometry(0.07, 0.1, 7, 8), steel, x, 3.5, z);
    add(box(0.3, 0.45, 1.3), mat(0xffffff), x - Math.sign(x) * 0.15, 7, z).rotation.z = Math.sign(x) * 0.4;
  }

  merge(sc, o => o.material === wire, wire); merge(sc, o => o.material === glass, glass);
  for (const [i, side] of [0, 2].entries()) { const o = merge(sc, plain(side), flat[i]); o.castShadow = o.receiveShadow = true; o.matrixAutoUpdate = false; }
  ren.shadowMap.needsUpdate = true;

  // ---------- Jogadores ----------
  const looks = [
    { shirt: 0xffffff, short: 0x1b9e96, skin: 0xd79b72, hair: 0x3a2418, cap: 0xe4f222, rk: 0xe8643c },
    { shirt: 0xffffff, short: 0x1b9e96, skin: 0x8f5d3f, hair: 0x1c120d, rk: 0x1b9e96 },
    { shirt: 0xd93a5e, short: 0x3a1f4a, skin: 0xf0c39d, hair: 0x9c4a1f, pony: 1, rk: 0xffd23f },
    { shirt: 0xd93a5e, short: 0x3a1f4a, skin: 0xc98d62, hair: 0x20150f, beard: 1, rk: 0x3a1f4a }
  ];
  const limb = (r1, r2, h, m) => {
    const g = new T.Group(), c = new T.Mesh(new T.CylinderGeometry(r1, r2, h, 10), m); c.position.y = -h / 2; c.castShadow = true;
    const s = new T.Mesh(new T.SphereGeometry(r1, 10, 8), m); s.castShadow = true; g.add(c, s); return g;
  };
  // Sombra dos jogadores: silhueta esticada para longe do sol
  const shadeGeo = new T.PlaneGeometry(0.9, 1.5); shadeGeo.translate(0, 0.62, 0);
  const shadeMat = new T.MeshBasicMaterial({ transparent: true, opacity: 0.42, depthWrite: false, map: tex(96, 160, (x, w, h) => {
    x.fillStyle = '#04123f'; x.shadowColor = '#04123f'; x.shadowBlur = 5;
    const e = (a, b, c, d, t) => { x.beginPath(); x.ellipse(a, b, c, d, t || 0, 0, 7); x.fill(); };
    e(48, 24, 10, 12); e(48, 62, 17, 30); e(40, 114, 8, 34, 0.12); e(56, 114, 8, 34, -0.12); e(68, 56, 6, 20, -0.5); e(28, 56, 6, 20, 0.5); e(82, 38, 9, 11, 0.4);
  }) });
  function person(k) {
    const root = new T.Group(), body = new T.Group(); sc.add(root); root.add(body);
    const sh = mat(k.shirt), st = mat(k.short), sk = mat(k.skin), hr = mat(k.hair), sho = mat(0xffffff);
    const hips = add(new T.CylinderGeometry(0.19, 0.22, 0.24, 14), st, 0, 0.92, 0, body); hips.scale.z = 0.78;
    const chest = add(new T.CylinderGeometry(0.24, 0.18, 0.5, 14), sh, 0, 1.26, 0, body); chest.scale.z = 0.68;
    const top = add(new T.SphereGeometry(0.24, 14, 8, 0, 6.3, 0, 1.57), sh, 0, 1.5, 0, body); top.scale.set(1, 0.42, 0.68);
    add(new T.CylinderGeometry(0.06, 0.07, 0.14, 10), sk, 0, 1.62, 0, body);
    const head = new T.Group(); head.position.y = 1.8; body.add(head);
    add(new T.SphereGeometry(0.155, 18, 14), sk, 0, 0, 0, head).scale.y = 1.14;
    add(new T.SphereGeometry(0.168, 18, 12, 0, 6.3, 0, 1.45), hr, 0, 0.035, 0.02, head).rotation.x = 0.35;
    if (k.cap) { add(new T.SphereGeometry(0.178, 18, 10, 0, 6.3, 0, 1.3), mat(k.cap), 0, 0.045, 0, head); add(box(0.24, 0.025, 0.17), mat(k.cap), 0, 0.08, -0.22, head); }
    if (k.pony) { const p = add(new T.SphereGeometry(0.075, 10, 8), hr, 0, -0.03, 0.22, head); p.scale.y = 2; }
    if (k.beard) add(new T.SphereGeometry(0.13, 12, 8), hr, 0, -0.075, -0.045, head).scale.y = 0.8;
    for (const q of [-1, 1]) add(new T.SphereGeometry(0.018, 6, 6), mat(0x1a1a1a), q * 0.055, 0.02, -0.15, head, 0);
    const legs = [-1, 1].map(q => {
      const hip = limb(0.1, 0.085, 0.42, sk); hip.position.set(q * 0.11, 0.86, 0); body.add(hip);
      const cuff = new T.Mesh(new T.CylinderGeometry(0.12, 0.125, 0.24, 12), st); cuff.position.y = -0.1; cuff.castShadow = true; hip.add(cuff);
      const knee = limb(0.08, 0.055, 0.38, sk); knee.position.y = -0.42; hip.add(knee);
      add(box(0.11, 0.09, 0.27), sho, 0, -0.4, -0.05, knee);
      return { hip, knee };
    });
    const arm = q => {
      const a = limb(0.07, 0.055, 0.29, sk); a.position.set(q * 0.27, 1.5, 0); body.add(a);
      const sl = new T.Mesh(new T.CylinderGeometry(0.09, 0.085, 0.17, 10), sh); sl.position.y = -0.06; sl.castShadow = true; a.add(sl);
      const f = limb(0.055, 0.042, 0.27, sk); f.position.y = -0.29; a.add(f); return { a, f };
    };
    const la = arm(-1), ra = arm(1);
    const rk = new T.Group(); rk.position.y = -0.27; ra.f.add(rk);
    add(new T.CylinderGeometry(0.02, 0.022, 0.16, 8), mat(0x222222), 0, -0.05, 0, rk);
    const face = add(new T.CylinderGeometry(0.135, 0.135, 0.04, 22), mat(k.rk), 0, -0.27, 0, rk); face.rotation.x = Math.PI / 2; face.scale.z = 1.15;
    const holes = tex(64, 64, (x) => { x.clearRect(0, 0, 64, 64); x.fillStyle = 'rgba(0,0,0,.5)'; for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) { x.beginPath(); x.arc(16 + i * 8, 16 + j * 8, 2, 0, 7); x.fill(); } });
    for (const q of [-1, 1]) { const h = add(new T.CircleGeometry(0.13, 18), new T.MeshBasicMaterial({ map: holes, transparent: true }), 0, -0.27, q * 0.022, rk, 0); if (q < 0) h.rotation.y = Math.PI; }
    const parts = [body, head, la.a, la.f, ra.a, ra.f, ...legs.flatMap(l => [l.hip, l.knee])], moves = new Set(parts);
    root.updateMatrixWorld(true);
    parts.forEach(q => merge(q, plain(0), flat[0], moves));
    const shade = new T.Mesh(shadeGeo, shadeMat); shade.rotation.set(-Math.PI / 2, 0, Math.atan2(8, 11) - Math.PI / 2); shade.position.y = 0.012; sc.add(shade);
    return { root, body, head, legs, la, ra, shade, ph: 0, prep: 0, yaw: 0 };
  }
  const ppl = looks.map(person);
  // Atletas realistas: enquanto não chegam (ou se a internet falhar) ficam os bonecos simples
  let atletas = null, falhou = false, progresso = 0;
  Atletas.carregar('modelos/', ['voce', 'nico', 'lia', 'teo'], p => { progresso = p; })
    .then(d => { atletas = [['voce', 'm', 0xe8643c, 0], ['nico', 'm', 0x12958d, 1], ['lia', 'f', 0xf2c230, 0], ['teo', 'm', 0x3b2148, 2]].map(a => Atletas.criar(sc, d, ...a)); })
    .catch(e => { falhou = true; console.warn('Atletas não carregaram', e); });
  const olho = new T.Vector3(), mao = new T.Vector3(), alvo = ppl.map(() => new T.Vector3()), giro = [Math.PI, Math.PI, 0, 0];
  const lado = (p, x, sx) => (x - sx) * (p.team ? 1 : -1) > 0;    // true = lado esquerdo dele (backhand)
  // Escolhe o golpe e o instante dele: u < 0 é preparação, 0 é o contato, u > 0 é a terminação
  function golpe(g, p, i) {
    const s = p.swing, since = s ? g.t - s.t : 9;
    if (s && since < 0.62) {
      const e = lado(p, s.x, p.x), hi = s.y > 1.75, tipo = s.type === 'serve' ? 'serve' : hi ? 'over' : s.type === 'lob' ? (e ? 'lobB' : 'lobF') : s.type === 'drive' ? (e ? 'back' : 'fore') : e ? 'backV' : 'foreV';
      return { tipo, u: since, bola: alvo[i].set(s.x, s.y, s.z) };
    }
    if (g.phase === 'serve' && p.id === g.server) {
      const u = g.toServe ? g.t - g.toServe.t : p.human ? (g.charging ? -0.7 + Math.min(1, g.charge * 1.6) * 0.4 : -9) : g.phaseT - g.aiServeAt;
      return { tipo: 'serve', u: Math.min(u, 0), bola: alvo[i].set(g.ball.x, 0.9, g.ball.z) };
    }
    const l = p.plan;
    if (g.phase !== 'rally' || !l || g.rally.last === p.team) return null;
    let u = Math.min(0, g.t - l.t); if (p.human && !p.arm) u = Math.min(u, -0.34);
    const e = lado(p, l.x, l.sx), tipo = l.y > 1.75 ? 'over' : l.b === 0 ? (e ? 'backV' : 'foreV') : e ? 'back' : 'fore';
    return { tipo, u, bola: alvo[i].set(l.x, l.y, l.z) };
  }
  function desenhaAtletas(g, dt) {
    const B = g.ball;
    g.players.forEach((p, i) => {
      const base = p.team ? 0 : Math.PI, gp = golpe(g, p, i), at = Math.atan2(B.x - p.x, B.z - p.z);
      let dif = at - base; dif = Math.atan2(Math.sin(dif), Math.cos(dif));
      const serving = (g.phase === 'ready' || g.phase === 'serve') && p.id === g.server;
      const want = base + (serving ? 0 : Math.max(-0.45, Math.min(0.45, dif * 0.5)) * (gp && Math.abs(gp.u) < 0.35 ? 0.3 : 1));
      giro[i] = ease(giro[i], want, 7, dt);
      const pulo = gp && gp.tipo === 'over' && gp.bola.y > 2.2 ? (gp.bola.y - 2.2) * Math.exp(-((gp.u / 0.17) ** 2)) : 0;
      const quica = serving && !g.toServe && !g.charging;
      atletas[i].update({
        x: p.x, z: p.z, vx: p.vx, vz: p.vz, yaw: giro[i], dt, golpe: gp, pulo, atento: g.phase === 'rally' || g.phase === 'serve',
        olhar: olho.set(B.x, B.y, B.z), festa: (g.phase === 'dead' || g.phase === 'over') && g.fest === p.team && g.phaseT > 0.45,
        maoEsq: serving && (quica || g.charging) ? mao.set(B.x, Math.max(0.8, B.y) + (quica ? 0.06 : -0.04), B.z) : null
      });
    });
  }

  const ring = (r1, r2, c, o) => { const m = new T.Mesh(new T.RingGeometry(r1, r2, 40), new T.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false })); m.rotation.x = -Math.PI / 2; sc.add(m); return m; };
  const me = ring(0.42, 0.5, 0xffffff, 0.9), power = ring(0.52, 0.64, 0xe4f222, 0.95), land = ring(0.2, 0.3, 0xe4f222, 0.9);
  me.position.y = power.position.y = 0.02; land.position.y = 0.025;
  const ball = add(new T.SphereGeometry(0.075, 16, 12), new T.MeshLambertMaterial({ color: 0xe4f222, emissive: 0x8a9400 }), 0, 1, 0);
  const blob = new T.Mesh(new T.CircleGeometry(0.11, 20), new T.MeshBasicMaterial({ color: 0x05123c, transparent: true, opacity: 0.55, depthWrite: false })); blob.rotation.x = -Math.PI / 2; blob.position.y = 0.022; sc.add(blob);
  const TR = 16, trail = [], tg = new T.SphereGeometry(0.06, 8, 6);
  for (let i = 0; i < TR; i++) { const t = new T.Mesh(tg, new T.MeshBasicMaterial({ color: 0xf6ffa0, transparent: true, opacity: 0.4 * (1 - i / TR), depthWrite: false })); t.scale.setScalar(1 - i / TR * 0.8); sc.add(t); trail.push(t); }
  const puffs = [];
  for (let i = 0; i < 10; i++) { const p = ring(0.1, 0.14, 0xffffff, 0); p.life = 0; puffs.push(p); }
  let pi = 0;
  function puff(x, y, z, wall) {
    const p = puffs[pi++ % puffs.length]; p.position.set(x, y, z); p.life = 1;
    p.rotation.set(wall ? 0 : -Math.PI / 2, wall === 'x' ? Math.PI / 2 : 0, 0);
  }

  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let seated = false, camX = 0, cheer = 0, hist = [], portrait = false, w0 = 0, h0 = 0;
  function size() {
    const w = innerWidth, h = innerHeight; if (w === w0 && h === h0 || !w || !h) return;
    w0 = w; h0 = h; ren.setSize(w, h, false); cam.aspect = w / h; portrait = w / h < 0.95; cam.updateProjectionMatrix();
  }
  // Se a máquina não acompanha, baixa a resolução aos poucos até ficar fluido.
  let lastT = 0, slowSum = 0, slowN = 0;
  function adapt() {
    const t = performance.now(), d = t - lastT; lastT = t;
    if (d > 300) { slowSum = slowN = 0; return; }
    slowSum += d;
    if (++slowN < 30) return;
    const avg = slowSum / slowN; slowSum = slowN = 0;
    if (avg > 21 && ratio > 0.6) { ratio = Math.max(0.6, ratio * (avg > 40 ? 0.7 : 0.85)); ren.setPixelRatio(ratio); w0 = 0; }
  }
  const mtx = new T.Matrix4(), ease = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

  function draw(g, dt, menu, now) {
    adapt(); size();
    const B = g.ball, live = g.phase === 'rally';
    const simples = !atletas && (falhou || !menu);
    ppl.forEach(o => { o.root.visible = o.shade.visible = simples; });
    if (atletas) desenhaAtletas(g, dt);
    else if (simples) g.players.forEach((p, i) => {
      const o = ppl[i], away = p.team ? Math.PI : 0, sp = Math.hypot(p.vx, p.vz);
      o.root.position.set(p.x, 0, p.z); o.shade.position.x = p.x; o.shade.position.z = p.z;
      const lx = p.team ? -p.vx : p.vx;
      o.yaw = ease(o.yaw, -lx * 0.13, 8, dt); o.root.rotation.y = away + o.yaw;
      o.ph += dt * (3 + sp * 2.6);
      const amp = Math.min(1, sp / 3.5), s = Math.sin(o.ph), c = Math.cos(o.ph);
      const crouch = live ? 0.16 : 0.04;
      o.legs.forEach((l, k) => { const q = k ? 1 : -1; l.hip.rotation.x = q * s * 0.85 * amp + crouch * 1.4; l.hip.rotation.z = q * 0.1; l.knee.rotation.x = -crouch * 2.6 - Math.max(0, -q * c) * 1.1 * amp; });
      o.body.position.y = -crouch * 0.24 + Math.abs(c) * 0.05 * amp + (sp < 0.4 ? Math.sin(now * 5 + i) * 0.008 : 0);
      o.body.rotation.x = -0.1 * crouch * 6 * 0.6 - 0.1 * amp;
      // Braço da raquete: prepara quando a bola é dele, solta no golpe
      const rx = (B.x - p.x) * (p.team ? -1 : 1);
      const near = live && (p.arm || (p.plan && p.plan.t - g.t < 0.45));
      o.prep = ease(o.prep, near ? 1 : 0, 12, dt);
      const hi = near && ((p.plan && p.plan.y > 1.75) || (p.arm && B.y > 1.9 && live));
      let ax = 0.75, ay = 0, az = 0.25, fx = 1.0, tw = 0;
      const back = rx < -0.1;
      if (hi) { ax = 0.75 + o.prep * 1.9; fx = 1 + o.prep * 0.7; tw = -0.35 * o.prep; }
      else if (o.prep > 0.02) { ax = 0.75 + 0.1 * o.prep; az = 0.25 + (back ? -0.95 : 0.75) * o.prep; tw = (back ? 0.75 : -0.75) * o.prep; fx = 1 - 0.4 * o.prep; }
      const sw = p.swing, st = sw ? (g.t - sw.t) / 0.34 : 9;
      if (st < 1) {
        const k = Math.sin(Math.min(1, st * 1.15) * Math.PI / 2), f = 1 - Math.max(0, st - 0.6) / 0.4;
        if (sw.type === 'smash' || sw.type === 'bandeja') { ax = 2.9 - k * 2.2; fx = 0.3; tw = 0.45 * k * f; az = 0.1; }
        else if (sw.type === 'lob') { ax = 0.6 + k * 1.9; fx = 0.5; az = 0.2; tw = (sw.right ? 0.4 : -0.4) * k * f; }
        else { const q = sw.right ? 1 : -1; tw = q * (-0.6 + k * 1.4) * f; ax = 1.15 + k * 0.35; az = q > 0 ? 0.8 - k * 1.1 : -0.7 + k * 1.3; fx = 0.35; }
      }
      const kk = st < 1 ? 45 : 16;
      o.ra.a.rotation.x = ease(o.ra.a.rotation.x, ax, kk, dt); o.ra.a.rotation.z = ease(o.ra.a.rotation.z, az, kk, dt);
      o.ra.f.rotation.x = ease(o.ra.f.rotation.x, fx, kk, dt); o.body.rotation.y = ease(o.body.rotation.y, tw, kk, dt);
      o.la.a.rotation.x = 0.55 + s * 0.4 * amp + (hi ? 1.7 * o.prep : 0); o.la.a.rotation.z = -0.25; o.la.f.rotation.x = 1.1 - (hi ? o.prep : 0);
      o.head.rotation.y = Math.max(-0.9, Math.min(0.9, -Math.atan2(rx, Math.abs(B.z - p.z) + 0.8))) - o.body.rotation.y * 0.7;
      o.head.rotation.x = Math.max(-0.3, Math.min(0.6, (B.y - 1.8) * 0.12));
    });
    const h = g.players[0];
    me.visible = !!h.human; me.position.x = h.x; me.position.z = h.z;
    const mine = h.human && live && h.plan && g.rally.last !== 0;
    me.material.color.setHex(mine ? 0xe4f222 : 0xffffff);
    const ch = h.arm ? Math.min(1, 0.3 + (g.t - h.arm.t0) * 1.1) : 0;
    power.visible = ch > 0; power.position.x = h.x; power.position.z = h.z; power.scale.setScalar(0.85 + ch * 0.4);
    land.visible = live && !!g.landing && g.rally.bounces === 0;
    if (land.visible) { land.position.x = g.landing.x; land.position.z = g.landing.z; land.scale.setScalar(1 + 0.18 * Math.sin(now * 12)); land.material.color.setHex(g.landing.z > 0 ? 0xe4f222 : 0xffffff); }

    ball.position.set(B.x, B.y + 0.03, B.z); blob.position.x = B.x; blob.position.z = B.z;
    blob.scale.setScalar(1 + B.y * 0.12); blob.material.opacity = 0.6 / (1 + B.y * 0.25);
    hist.unshift([B.x, B.y + 0.03, B.z]); if (hist.length > TR * 2) hist.pop();
    const fast = live && Math.hypot(B.vx, B.vy, B.vz) > 7;
    trail.forEach((t, i) => { const q = hist[Math.min(hist.length - 1, i + 1)]; t.visible = fast; t.position.set(q[0], q[1], q[2]); });
    if (g.phase === 'ready') hist = [];
    puffs.forEach(p => { p.life = Math.max(0, p.life - dt * 3); p.visible = p.life > 0; p.scale.setScalar(1 + (1 - p.life) * 3); p.material.opacity = p.life * 0.8; });

    cheer = Math.max(0, cheer - dt * 0.7);
    if (cheer > 0 || !seated) { seated = cheer === 0; for (let i = 0; i < N; i++) {
      const f = fans[i], y = f.y + (still.matches ? 0 : Math.abs(Math.sin(now * 9 + f.p)) * 0.3 * cheer);
      mtx.makeTranslation(f.x, y, f.z); bodies.setMatrixAt(i, mtx);
      mtx.makeTranslation(f.x, y + 0.42, f.z); heads.setMatrixAt(i, mtx);
    }
    bodies.instanceMatrix.needsUpdate = heads.instanceMatrix.needsUpdate = true; }

    // Câmera
    if (menu) {
      const a = still.matches ? 0 : Math.sin(now * 0.15);
      cam.fov = portrait ? 58 : 46; cam.position.set(2.6 + a * 1.2, 2.7, 9.6);
      cam.lookAt(portrait ? 0.4 : -2.4, 0.9, -1);
    } else {
      camX = ease(camX, h.x * 0.32 + B.x * 0.12, 3.5, dt);
      // distância calculada para a largura da quadra caber na tela
      const as = cam.aspect;
      if (portrait) { cam.fov = 50; const d = 6.1 / (Math.tan(25 * Math.PI / 180) * as); cam.position.set(camX * 0.3, 5.5 + d * 0.55, 7 + d * 0.84); cam.lookAt(camX * 0.25, 0, 2.2); }
      else { cam.fov = 40; const d = Math.max(9.2, 6.1 / (Math.tan(20 * Math.PI / 180) * as)); cam.position.set(camX, 2.7 + d * 0.46, 8.2 + d * 0.93); cam.lookAt(camX * 0.6, 0.35, 1); }
    }
    cam.updateProjectionMatrix();
    ren.render(sc, cam);
  }
  return { draw, puff, carga: () => atletas || falhou ? 1 : progresso * 0.99, info: () => ({ calls: ren.info.render.calls, tris: ren.info.render.triangles, ratio }), cheer: v => { cheer = v; } };
}
