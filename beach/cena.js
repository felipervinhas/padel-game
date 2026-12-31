// Desenha a quadra, os jogadores e a bola. Só lê o estado do jogo, nunca muda.
function criarCena(canvas) {
  const T = THREE, { W, L, REDE } = Beach;
  const ren = new T.WebGLRenderer({ canvas, antialias: true });
  const small = Math.min(screen.width, screen.height) < 600;
  let ratio = Math.min(devicePixelRatio || 1, 1.5);
  ren.setPixelRatio(ratio);
  // A sombra da quadra é calculada uma vez só; jogadores e bola têm sombra desenhada.
  ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFShadowMap; ren.shadowMap.autoUpdate = false;
  ren.outputEncoding = T.sRGBEncoding;
  const sc = new T.Scene(), cam = new T.PerspectiveCamera(42, 1, 0.1, 260);
  sc.fog = new T.Fog(0xcfe9f2, 60, 190);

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

  // Céu com nuvens suaves, pintado numa esfera em volta de tudo
  const rnd = (a, b) => a + Math.random() * (b - a);
  const ceu = new T.Mesh(new T.SphereGeometry(170, 32, 16), new T.MeshBasicMaterial({ side: T.BackSide, fog: false, depthWrite: false, map: tex(1024, 512, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h * 0.52);
    g.addColorStop(0, '#1f86d6'); g.addColorStop(0.6, '#7cc3ea'); g.addColorStop(1, '#dff2f6');
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) {
      const cx = rnd(0, w), cy = h * rnd(0.26, 0.46), n = rnd(10, 24), a = rnd(0.05, 0.13);
      for (let k = 0; k < n; k++) for (const o of [-w, 0, w]) {
        const r = rnd(8, 24), px = cx + o + rnd(-70, 70), py = cy + rnd(-6, 6), c = x.createRadialGradient(px, py, 0, px, py, r);
        c.addColorStop(0, `rgba(255,255,255,${a})`); c.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = c; x.fillRect(px - r, py - r, r * 2, r * 2);
      }
    }
  }) }));
  ceu.renderOrder = -2; ceu.userData.keep = true; sc.add(ceu);
  sc.add(new T.HemisphereLight(0xe3f0ff, 0x8d9484, 0.85));
  const sun = new T.DirectionalLight(0xfff0dc, 1.15);
  sun.position.set(-11, 19, 8); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, near: 1, far: 50 });
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
  sc.add(sun);

  // Areia: marcas de pés, ondulações e grãos
  const areia = tex(1024, 1024, (x, w, h) => {
    x.fillStyle = '#e6cd9a'; x.fillRect(0, 0, w, h);
    const volta = (px, py, r, f) => { for (const a of [-w, 0, w]) for (const b of [-h, 0, h]) if (px + a > -r && px + a < w + r && py + b > -r && py + b < h + r) f(px + a, py + b); };
    for (let i = 0; i < 240; i++) { const r = rnd(20, 90), claro = i % 2; volta(rnd(0, w), rnd(0, h), r, (px, py) => { const c = x.createRadialGradient(px, py, 0, px, py, r); c.addColorStop(0, claro ? 'rgba(255,244,212,.3)' : 'rgba(150,112,58,.16)'); c.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = c; x.fillRect(px - r, py - r, r * 2, r * 2); }); }
    for (let i = 0; i < 420; i++) { const t = rnd(0, 6.28), q = rnd(5, 10); volta(rnd(0, w), rnd(0, h), 24, (px, py) => { x.fillStyle = 'rgba(132,96,48,.2)'; x.beginPath(); x.ellipse(px, py, q, q * 0.5, t, 0, 7); x.fill(); x.fillStyle = 'rgba(255,246,220,.28)'; x.beginPath(); x.ellipse(px + 2, py + 3, q, q * 0.42, t, 0, 7); x.fill(); }); }
    for (let i = 0; i < 60000; i++) { x.fillStyle = Math.random() < 0.5 ? 'rgba(255,250,232,.2)' : 'rgba(112,80,38,.16)'; x.fillRect(Math.random() * w, Math.random() * h, 1.2, 1.2); }
  });
  areia.wrapS = areia.wrapT = T.RepeatWrapping; areia.anisotropy = 8;
  const chao = (w, d, y, z, rep, cor) => { const t = areia.clone(); t.needsUpdate = true; t.repeat.set(w / rep, d / rep); const o = add(new T.PlaneGeometry(w, d), new T.MeshLambertMaterial({ map: t, color: cor }), 0, y, z, null, 0); o.rotation.x = -Math.PI / 2; return o; };
  chao(200, 116, -0.05, 32, 9, 0xe2d6bf); chao(26, 32, -0.02, 0, 9, 0xece1cc);

  // Mar no fundo, com ondas que se mexem devagar, e a espuma na beira
  const mar = tex(512, 512, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#1579b0'); g.addColorStop(0.7, '#1f9cc0'); g.addColorStop(1, '#5fcbd0'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 420; i++) { const y = Math.pow(Math.random(), 0.7) * h, l = rnd(12, 60) * (0.4 + y / h); x.strokeStyle = `rgba(255,255,255,${rnd(0.06, 0.26)})`; x.lineWidth = 0.6 + 1.8 * y / h; const px = rnd(0, w); for (const o of [-w, 0, w]) { x.beginPath(); x.moveTo(px + o, y); x.quadraticCurveTo(px + o + l / 2, y - 3, px + o + l, y); x.stroke(); } }
  });
  mar.wrapS = T.RepeatWrapping; mar.repeat.x = 9;
  const agua = add(new T.PlaneGeometry(360, 130), new T.MeshBasicMaterial({ map: mar }), 0, -0.04, -88, null, 0); agua.rotation.x = -Math.PI / 2; agua.userData.keep = true;
  const espumaT = tex(512, 64, (x, w, h) => { for (let i = 0; i < 700; i++) { const px = rnd(0, w), py = h * 0.5 + Math.sin(px / w * 6.283 * 3) * 9 + rnd(-13, 13); x.fillStyle = `rgba(255,255,255,${rnd(0.15, 0.6)})`; for (const o of [-w, 0, w]) { x.beginPath(); x.arc(px + o, py, rnd(1, 5), 0, 7); x.fill(); } } });
  espumaT.wrapS = T.RepeatWrapping; espumaT.repeat.x = 8;
  const espuma = add(new T.PlaneGeometry(200, 3), new T.MeshBasicMaterial({ map: espumaT, transparent: true, depthWrite: false }), 0, -0.01, -23.4, null, 0); espuma.rotation.x = -Math.PI / 2; espuma.userData.keep = true;
  // Morros ao longe, na ponta da praia
  const morro = new T.Mesh(new T.PlaneGeometry(90, 15), new T.MeshBasicMaterial({ transparent: true, fog: false, depthWrite: false, map: tex(1024, 170, (x, w, h) => {
    for (const [cor, alt, f] of [['#8fb7c4', 0.8, 1], ['#5f9488', 0.55, 1.7]]) { x.fillStyle = cor; x.beginPath(); x.moveTo(0, h); for (let i = 0; i <= 80; i++) { const t = i / 80; x.lineTo(t * w, h - h * alt * Math.pow(Math.sin(Math.PI * t), 0.8) * (0.62 + 0.38 * Math.abs(Math.sin(t * 7 * f)))); } x.fill(); }
  }) })); morro.position.set(-62, 6.6, -125); morro.renderOrder = -1; morro.userData.keep = true; sc.add(morro);

  // Coqueiros, guarda-sóis e cadeiras em volta
  const tronco = mat(0x8b6b48), folha = mat(0x3f8a3c, { side: T.DoubleSide }), folha2 = mat(0x5aa648, { side: T.DoubleSide }), branco = mat(0xffffff);
  const palma = (() => { const g = new T.PlaneGeometry(0.62, 2.6, 2, 6), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = (p.getY(i) + 1.3) / 2.6, l = p.getX(i) * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.12)); p.setXYZ(i, l, 0.55 * Math.sin(t * 2.4) - t * t * 1.15 - Math.abs(l) * 0.5, t * 2.5); } g.computeVertexNormals(); return g; })();
  function coqueiro(x, z, h, incl) {
    const o = new T.Group(); o.position.set(x, 0, z); sc.add(o); let px = 0;
    for (let i = 0; i < 7; i++) { const t = i / 7, c = add(new T.CylinderGeometry(0.13 - t * 0.05, 0.16 - t * 0.05, h / 7 + 0.05, 8), tronco, px, h * (t + 0.5 / 7), 0, o); c.rotation.z = -incl * (0.4 + t); px += incl * (0.4 + t) * h / 7; }
    for (let i = 0; i < 11; i++) { const f = add(palma, i % 2 ? folha : folha2, px, h, 0, o); f.rotation.y = i / 11 * 6.283 + rnd(-0.2, 0.2); f.rotation.order = 'YXZ'; f.rotation.x = rnd(-0.1, 0.25); f.scale.setScalar(rnd(0.9, 1.2)); }
    for (let i = 0; i < 4; i++) add(new T.SphereGeometry(0.12, 8, 6), tronco, px + Math.cos(i * 1.6) * 0.18, h - 0.16, Math.sin(i * 1.6) * 0.18, o);
  }
  for (const [x, z, h, i] of [[-11, -9, 6.2, 0.1], [-13.5, -2, 7.2, -0.08], [-12, 6, 5.6, 0.14], [12, -10.5, 6.8, -0.12], [14, -3.5, 5.8, 0.06], [12.5, 5, 7, -0.1], [-17, -13, 6.4, 0.05], [18, -14, 7.4, -0.06]]) coqueiro(x, z, h, i);
  function guardaSol(x, z, c1) {
    const o = new T.Group(); o.position.set(x, 0, z); o.rotation.z = rnd(-0.08, 0.08); sc.add(o); add(new T.CylinderGeometry(0.03, 0.03, 2.3, 6), branco, 0, 1.15, 0, o);
    for (let i = 0; i < 8; i++) { const g = new T.ConeGeometry(1.35, 0.55, 3, 1, true, i / 8 * 6.283, 6.283 / 8); add(g, i % 2 ? mat(c1, { side: T.DoubleSide }) : mat(0xffffff, { side: T.DoubleSide }), 0, 2.3, 0, o); }
    for (const q of [-0.75, 0.75]) { const a = add(box(0.55, 0.05, 1.1), mat(c1), q, 0.3, 0.3, o); a.rotation.x = -0.08; const b = add(box(0.55, 0.05, 0.75), mat(c1), q, 0.58, -0.45, o); b.rotation.x = 1.0; for (const k of [-0.2, 0.7]) add(box(0.5, 0.3, 0.04), branco, q, 0.15, k, o); }
  }
  for (const [x, z, c] of [[-8.6, -5.5, 0xe8542c], [-9, 1.5, 0x1b9e96], [9, -6.5, 0xf2b01e], [8.8, 0.8, 0xe8542c], [-6, -14.5, 0xf2b01e], [1, -16, 0x1b9e96], [7, -15, 0xd93a5e]]) guardaSol(x, z, c);

  // Fitas da quadra, com um leve relevo na areia
  const fita = mat(0x1557c0), linha = (w, d, x, z) => add(box(w, 0.02, d), fita, x, 0.012, z);
  for (const q of [-1, 1]) { linha(W * 2 + 0.06, 0.06, 0, q * L); linha(0.06, L * 2, q * W, 0); }

  const meshTex = tex(32, 32, x => { x.strokeStyle = '#fff'; x.lineWidth = 3; x.strokeRect(0, 0, 32, 32); });
  meshTex.wrapS = meshTex.wrapT = T.RepeatWrapping;
  // Rede alta: 1,70 m, com faixas em cima e embaixo, e as bandeirinhas que mostram o vento
  const NW = W + 0.5, netT = meshTex.clone(); netT.needsUpdate = true; netT.repeat.set(110, 11);
  add(new T.PlaneGeometry(NW * 2, 0.86), new T.MeshBasicMaterial({ map: netT, color: 0x12202c, transparent: true, opacity: 0.7, side: T.DoubleSide }), 0, REDE - 0.45, 0, null, 0);
  const faixa = mat(0xff7a1a); add(box(NW * 2, 0.08, 0.02), faixa, 0, REDE - 0.04, 0); add(box(NW * 2, 0.05, 0.02), faixa, 0, REDE - 0.9, 0);
  const bandeiras = [];
  for (const q of [-1, 1]) {
    add(new T.CylinderGeometry(0.05, 0.05, 2.6, 10), mat(0xf2f4f5), q * (NW + 0.05), 1.3, 0);
    const b = new T.Group(); b.position.set(q * (NW + 0.05), 2.45, 0); sc.add(b); const pano = new T.Mesh(new T.PlaneGeometry(0.62, 0.3, 8, 1), new T.MeshLambertMaterial({ color: lin(0xe8542c), side: T.DoubleSide })); pano.geometry.translate(0.33, 0, 0); b.add(pano); bandeiras.push({ b, pano, base: pano.geometry.attributes.position.array.slice() });
  }
  function venta(v, now) {
    const f = v ? v.f : 0; mar.offset.x = now * 0.004; mar.offset.y = Math.sin(now * 0.25) * 0.012; espuma.position.z = -23.4 + Math.sin(now * 0.45) * 0.55;
    for (const o of bandeiras) { o.b.rotation.y = f ? Math.atan2(-v.z, v.x) : 0.4; o.b.rotation.z = f ? -0.5 / (1 + f * 1.6) : -1.35; const p = o.pano.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const x = o.base[i * 3]; p.setZ(i, Math.sin(x * 9 - now * (4 + f * 5)) * 0.07 * x * Math.min(1, f + 0.15)); } p.needsUpdate = true; }
  }

  const soltos = new Set(bandeiras.map(o => o.b));
  { const o = merge(sc, plain(0), flat[0], soltos); o.castShadow = o.receiveShadow = true; o.matrixAutoUpdate = false; const d = merge(sc, plain(2), flat[1], soltos); if (d) { d.castShadow = true; d.matrixAutoUpdate = false; } }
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
  Atletas.carregar('../modelos/', ['voce', 'nico', 'lia', 'teo'], p => { progresso = p; })
    .then(d => { atletas = [['voce', 'm', 0xe8643c, 0], ['nico', 'm', 0x12958d, 1], ['lia', 'f', 0xf2c230, 0], ['teo', 'm', 0x3b2148, 2]].map(a => Atletas.criar(sc, d, ...a)); })
    .catch(e => { falhou = true; console.warn('Atletas não carregaram', e); });
  const olho = new T.Vector3(), mao = new T.Vector3(), alvo = ppl.map(() => new T.Vector3()), giro = [Math.PI, Math.PI, 0, 0];
  const esquerda = (p, x, sx) => (x - sx) * (p.team ? 1 : -1) > 0;    // true = lado esquerdo dele (backhand)
  // Escolhe o golpe e o instante dele: u < 0 é preparação, 0 é o contato, u > 0 é a terminação
  function golpe(g, p, i) {
    const s = p.swing, since = s ? g.t - s.t : 9;
    if (s && since < 0.62) {
      const e = esquerda(p, s.x, p.x), hi = s.y > 1.75, tipo = s.type === 'serve' ? 'over' : hi ? 'over' : s.type === 'lob' ? (e ? 'lobB' : 'lobF') : s.type === 'drive' ? (e ? 'back' : 'fore') : e ? 'backV' : 'foreV';
      return { tipo, u: since, bola: alvo[i].set(s.x, s.y, s.z) };
    }
    if (g.phase === 'serve' && p.id === g.server) {
      const u = g.toServe ? g.t - g.toServe.t : -9;
      return { tipo: 'over', u: Math.min(u, 0), bola: alvo[i].set(g.ball.x, 2.55, g.ball.z) };
    }
    const l = p.plan;
    if (g.phase !== 'rally' || !l || g.rally.last === p.team || (p.human && !p.arm && l.sua === false)) return null;
    let u = Math.min(0, g.t - l.t); if (p.human && !p.arm) u = Math.min(u, -0.34);
    const e = esquerda(p, l.x, l.sx), tipo = l.y > 1.75 ? 'over' : l.b === 0 ? (e ? 'backV' : 'foreV') : e ? 'back' : 'fore';
    return { tipo, u, bola: alvo[i].set(l.x, l.y, l.z) };
  }
  function desenhaAtletas(g, dt) {
    const B = g.ball;
    g.players.forEach((p, i) => {
      const base = p.team ? 0 : Math.PI, gp = golpe(g, p, i), at = Math.atan2(B.x - p.x, B.z - p.z);
      let dif = at - base; dif = Math.atan2(Math.sin(dif), Math.cos(dif));
      const serving = (g.phase === 'ready' || g.phase === 'serve') && p.id === g.server;
      const festa = (g.phase === 'dead' || g.phase === 'over') && g.fest === p.team && g.phaseT > 0.45, perto = festa && antes.endsWith('festa');
      const want = base + (serving || perto ? 0 : Math.max(-0.45, Math.min(0.45, dif * 0.5)) * (gp && Math.abs(gp.u) < 0.35 ? 0.3 : 1));
      giro[i] = ease(giro[i], want, 7, dt);
      const pulo = gp && gp.tipo === 'over' && gp.bola.y > 2.2 ? (gp.bola.y - 2.2) * Math.exp(-((gp.u / 0.17) ** 2)) : 0;
      const segura = serving && (!g.toServe || g.toServe.t - g.t > 0.3);
      atletas[g.atletas ? g.atletas[i] : i].update({      // online, cada pessoa fica com o mesmo atleta nos dois aparelhos
       
        x: p.x, z: p.z, vx: p.vx, vz: p.vz, yaw: giro[i], dt, golpe: gp, pulo, atento: g.phase === 'rally' || g.phase === 'serve',
        olhar: perto ? olho.copy(cam.position) : olho.set(B.x, B.y, B.z), festa,
        maoEsq: segura ? mao.set(B.x, Math.min(1.7, B.y) - 0.04, B.z) : null
      });
    });
  }

  const ring = (r1, r2, c, o) => { const m = new T.Mesh(new T.RingGeometry(r1, r2, 40), new T.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false })); m.rotation.x = -Math.PI / 2; sc.add(m); return m; };
  const me = ring(0.42, 0.5, 0xffffff, 0.9), power = ring(0.52, 0.64, 0xff7a1a, 0.95), land = ring(0.24, 0.36, 0xff5a00, 0.95);
  me.position.y = power.position.y = 0.02; land.position.y = 0.025;
  const ball = add(new T.SphereGeometry(0.075, 16, 12), new T.MeshLambertMaterial({ color: 0xff5a00, emissive: 0x5a1600 }), 0, 1, 0);
  const blob = new T.Mesh(new T.CircleGeometry(0.11, 20), new T.MeshBasicMaterial({ color: 0x4a3010, transparent: true, opacity: 0.55, depthWrite: false })); blob.rotation.x = -Math.PI / 2; blob.position.y = 0.022; sc.add(blob);
  const TR = 16, trail = [], tg = new T.SphereGeometry(0.06, 8, 6);
  for (let i = 0; i < TR; i++) { const t = new T.Mesh(tg, new T.MeshBasicMaterial({ color: 0xffb066, transparent: true, opacity: 0.4 * (1 - i / TR), depthWrite: false })); t.scale.setScalar(1 - i / TR * 0.8); sc.add(t); trail.push(t); }
  const puffs = [];
  for (let i = 0; i < 10; i++) { const p = ring(0.1, 0.14, 0xffffff, 0); p.life = 0; puffs.push(p); }
  let pi = 0;
  function puff(x, y, z, wall) {
    const p = puffs[pi++ % puffs.length]; p.position.set(x, y, z); p.life = 1;
    p.rotation.set(wall ? 0 : -Math.PI / 2, wall === 'x' ? Math.PI / 2 : 0, 0);
  }

  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let camX = 0, hist = [], portrait = false, w0 = 0, h0 = 0;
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
  const ease = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

  // ---------- Câmeras ----------
  const VISTAS = ['Dinâmica', 'TV', 'Jogador', 'Canto', 'Lateral', 'De cima'], DIN = 0, TV = 1, JOG = 2, CANTO = 3, LADO = 4, CIMA = 5;
  const tan = f => Math.tan(f * Math.PI / 360);
  const alvoP = new T.Vector3(), alvoL = new T.Vector3(), deP = new T.Vector3(), deL = new T.Vector3(), olhaP = new T.Vector3();
  let vista = 0, antes = '', passo = 1, deF = 42, foco = 0, jx = 0, jz = 12, jy = 1;
  const lado = () => vista === LADO || (vista === CIMA && !portrait);     // quadra deitada na tela
  // Câmera dinâmica: fica do lado da sua dupla e muda distância, altura e zoom conforme a jogada
  const din = { x: 0, y: 4, z: 14, lx: 0, ly: 1, lz: 0, f: 46, novo: true }, alvoD = {};
  let tranco = 0;
  function dinamica(g, dt, now) {
    const h = g.players[0], n = g.players[1], B = g.ball, a = alvoD, pe = portrait;
    if ((g.phase === 'dead' || g.phase === 'over') && g.fest >= 0 && g.phaseT > 0.5) {
      // fim da partida: corta para quem ganhou, de frente
      const p = g.players[g.rally && g.rally.last === g.fest ? g.rally.lastPlayer : g.fest ? 2 : 0], s = p.team ? 1 : -1, d = pe ? 4.6 : 3.5, gira = still.matches ? 0 : (g.phaseT - 0.5) * 0.12;
      alvoP.set(Math.max(-4.6, Math.min(4.6, p.x + (p.x > 0 ? -1 : 1) * (0.9 + gira))), 1.45, p.z + s * (d - gira)); alvoL.set(p.x, pe ? 1.3 : 1.7, p.z);
      din.novo = true; return ['festa', 40];
    }
    const alto = Math.max(0, Math.min(4, B.y - 2.2)), saque = g.phase === 'ready' || g.phase === 'serve';
    if (saque && g.server === 0) {       // seu saque: baixa, por cima do ombro
      a.x = h.x * 1.4; a.y = pe ? 3.3 : 2.9; a.z = h.z + (pe ? 5 : 3.9); a.lx = 0; a.ly = 1.2; a.lz = h.z - 9; a.f = pe ? 62 : 48;
    } else {
      // o ponto mais recuado da jogada manda na distância: perto na rede, longe no fundo
      const fundo = Math.max(h.z, n.z * 0.85, B.z > 0 ? B.z * 0.95 : 0), rede = 1 - Math.min(1, Math.max(0, (fundo - 3) / 4.5));
      a.x = pe ? h.x * 0.8 + B.x * 0.06 : h.x * 0.5 + B.x * 0.18 + n.x * 0.08; a.y = (pe ? 4.7 : 4.1) - rede * 0.6 + alto * 0.55; a.z = fundo + (pe ? 6.8 : 6.2) + alto * 0.55;
      a.lx = pe ? h.x * 0.62 + B.x * 0.2 : h.x * 0.24 + B.x * 0.34; a.ly = 0.5 + alto * 0.5; a.lz = fundo - 7.5; a.f = (pe ? 62 : 48) - rede * 4;
    }
    a.x = Math.max(-4.5, Math.min(4.5, a.x));
    if (Math.abs(h.x) > 4.75) { a.x = Math.sign(h.x) * 4.5; a.lx = h.x * 1.12; }      // saiu da quadra: a câmera vira para acompanhar
    for (const k of ['x', 'y', 'z', 'lx', 'ly', 'lz', 'f']) din[k] = din.novo ? a[k] : ease(din[k], a[k], k === 'z' || k === 'y' ? 2.6 : 3.4, dt);
    din.novo = false; tranco = Math.max(0, tranco - dt * 3.2);
    const t = still.matches ? 0 : tranco * tranco * 0.09;
    alvoP.set(din.x + Math.sin(now * 71) * t, din.y + Math.sin(now * 93) * t, din.z); alvoL.set(din.lx, din.ly, din.lz);
    return ['jogo', din.f - tranco * 3];
  }
  function camera(g, dt, menu, now) {
    const h = g.players[0], B = g.ball, as = cam.aspect; let fov, cena = '';
    camX = ease(camX, h.x * 0.32 + B.x * 0.12, 3.5, dt);
    foco = ease(foco, Math.max(-5, Math.min(5, h.z * 0.4 + B.z * 0.6)), 3, dt);
    jx = ease(jx, h.x, 5, dt); jz = ease(jz, Math.min(14.5, Math.max(h.z + (portrait ? 5.6 : 4.4), B.z + 2.8)), 4, dt); jy = ease(jy, Math.max(0, Math.min(3, B.y - 2)), 3, dt);
    if (menu) {
      const a = still.matches ? 0 : Math.sin(now * 0.15);
      fov = portrait ? 58 : 46; alvoP.set(2.8 + a * 1.2, 2.5, 10.4); alvoL.set(portrait ? 0.4 : -2.2, 1.35, -1);
    } else if (vista === DIN) {
      [cena, fov] = dinamica(g, dt, now);
    } else if (vista === JOG) {        // atrás de você
      fov = portrait ? 64 : 50; alvoP.set(jx * 0.9, portrait ? 3.5 : 2.75, jz); alvoL.set(jx * 0.55 + B.x * 0.15, 0.75 + jy * 0.45, jz - 9);
    } else if (vista === CANTO) {      // canto da quadra
      fov = 40; const d = Math.max(16.5, 8.2 / (tan(fov) * as));
      alvoP.set(d * 0.5 + camX * 0.5, 0.6 + d * 0.36, d * 0.76); alvoL.set(-0.5 + camX * 0.6, 0.2, 0.4);
    } else if (vista === LADO) {       // de lado, como nas transmissões
      fov = 34; const d = portrait ? 5.4 / (tan(fov) * as) : Math.max(10.5, 8.9 / (tan(fov) * as)), z = portrait ? foco : foco * 0.32;
      alvoP.set(5 + d * 0.92, 1.2 + d * 0.33, z); alvoL.set(0, portrait ? 0.6 : 2, z);
    } else if (vista === CIMA) {       // de cima
      fov = 34; const d = portrait ? Math.max(12.9 / tan(fov), 5.8 / (tan(fov) * as)) : Math.max(6.2 / tan(fov), 10.8 / (tan(fov) * as));
      portrait ? alvoP.set(0, d, d * 0.17) : alvoP.set(d * 0.17, d, 0); alvoL.set(0, 0, 0);
    } else if (portrait) {
      fov = 50; const d = 6.1 / (tan(fov) * as); alvoP.set(camX * 0.3, 5.5 + d * 0.55, 7 + d * 0.84); alvoL.set(camX * 0.25, 0, 2.2);
    } else {
      fov = 40; const d = Math.max(9.2, 6.1 / (tan(fov) * as)); alvoP.set(camX, 2.7 + d * 0.46, 8.2 + d * 0.93); alvoL.set(camX * 0.6, 0.35, 1);
    }
    // troca de câmera: um movimento curto em vez de um corte
    const qual = menu ? 'menu' : vista + (portrait ? 'p' : '') + cena;
    if (menu || vista !== DIN) din.novo = true;
    if (qual !== antes) { passo = !antes || antes === 'menu' || menu || still.matches || cena === 'festa' || antes.endsWith('festa') ? 1 : 0; antes = qual; deP.copy(cam.position); deL.copy(olhaP); deF = cam.fov; }
    passo = Math.min(1, passo + dt / 0.55); const k = passo * passo * (3 - 2 * passo);
    cam.position.lerpVectors(deP, alvoP, k); olhaP.lerpVectors(deL, alvoL, k); cam.fov = deF + (fov - deF) * k; cam.lookAt(olhaP);
    // no celular em pé, sobe a imagem para os botões não cobrirem a quadra
    if (portrait && !menu && vista !== TV && cena !== 'festa') cam.setViewOffset(w0, h0, 0, h0 * (vista === CIMA ? 0.035 : 0.1), w0, h0); else cam.clearViewOffset();
    cam.updateProjectionMatrix();
  }

  // Onde a cabeça de um jogador aparece na tela, para o balão de fala. ppm = quantos pixels tem um metro ali
  const cab = new T.Vector3();
  function cabeca(p) {
    cab.set(p.x, 1.95, p.z).project(cam); const atras = cab.z > 1, x = (cab.x + 1) / 2 * w0, y = (1 - cab.y) / 2 * h0;
    cab.set(p.x, 0.95, p.z).project(cam);
    return { x, y, ppm: Math.abs((1 - cab.y) / 2 * h0 - y), atras };
  }

  function draw(g, dt, menu, now) {
    adapt(); size(); venta(g.vento, now);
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
    const mine = h.human && live && h.plan && h.plan.sua !== false && g.rally.last !== 0;
    me.material.color.setHex(mine ? 0xff7a1a : 0xffffff);
    const ch = h.arm ? 0.3 + Math.min(1, h.arm.c / Beach.CERTA[1]) * 0.7 : 0;
    power.visible = ch > 0; power.position.x = h.x; power.position.z = h.z; power.scale.setScalar(0.85 + ch * 0.4);
    const cai = live && (g.rally.bounces === 0 ? g.landing : g.queda);      // depois do quique, mostra onde ela cai fora da quadra
    land.visible = !!cai;
    if (cai) { land.position.x = cai.x; land.position.z = cai.z; land.scale.setScalar(1 + 0.18 * Math.sin(now * 12)); land.material.color.setHex(cai.z > 0 ? 0xff4d00 : 0x1557c0); }

    ball.position.set(B.x, B.y + 0.03, B.z); blob.position.x = B.x; blob.position.z = B.z;
    blob.scale.setScalar(1 + B.y * 0.12); blob.material.opacity = 0.6 / (1 + B.y * 0.25);
    hist.unshift([B.x, B.y + 0.03, B.z]); if (hist.length > TR * 2) hist.pop();
    const fast = live && Math.hypot(B.vx, B.vy, B.vz) > 7;
    trail.forEach((t, i) => { const q = hist[Math.min(hist.length - 1, i + 1)]; t.visible = fast; t.position.set(q[0], q[1], q[2]); });
    if (g.phase === 'ready') hist = [];
    puffs.forEach(p => { p.life = Math.max(0, p.life - dt * 3); p.visible = p.life > 0; p.scale.setScalar(1 + (1 - p.life) * 3); p.material.opacity = p.life * 0.8; });

    camera(g, dt, menu, now);
    ren.render(sc, cam);
  }
  return { draw, puff, carga: () => atletas || falhou ? 1 : progresso * 0.99, info: () => ({ calls: ren.info.render.calls, tris: ren.info.render.triangles, ratio }), vistas: VISTAS, vista: v => { vista = v; }, lado, cabeca, tranco: v => { tranco = v; } };
}
