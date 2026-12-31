// Desenha a cancha, o cavalo, o boi e o laço. Só lê o estado do jogo, nunca muda.
function criarCena(canvas) {
  const T = THREE, V = (x, y, z) => new T.Vector3(x, y, z), lin = Bichos.lin, ren = new T.WebGLRenderer({ canvas, antialias: true });
  let ratio = Math.min(devicePixelRatio || 1, 1.5); ren.setPixelRatio(ratio); ren.outputEncoding = T.sRGBEncoding; ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFShadowMap;
  const sc = new T.Scene(), cam = new T.PerspectiveCamera(42, 1, 0.1, 400); sc.fog = new T.Fog(0xffffff, 55, 210); sc.fog.color.copy(lin('#a5b98c')); sc.add(cam);
  sc.add(new T.HemisphereLight(0xe6f0fa, 0x8a7a55, 0.75)); const sol = new T.DirectionalLight(0xffe3b8, 1.15); sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); Object.assign(sol.shadow.camera, { left: -9, right: 9, top: 12, bottom: -8, near: 1, far: 45 }); sol.shadow.bias = -0.0008; sol.shadow.normalBias = 0.02; sc.add(sol, sol.target);
  const tex = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; return t; };
  const rnd = (a, b) => a + Math.random() * (b - a), mundo = new T.Group(); sc.add(mundo);
  // céu de fim de tarde e coxilhas
  mundo.add(new T.Mesh(new T.SphereGeometry(300, 24, 16), new T.MeshBasicMaterial({ side: T.BackSide, fog: false, depthWrite: false, map: tex(1024, 512, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h * 0.5); g.addColorStop(0, '#4f8cc0'); g.addColorStop(0.65, '#a9cbd9'); g.addColorStop(1, '#f1e3c4'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 34; i++) { const cx = rnd(0, w), cy = h * rnd(0.28, 0.45); for (let k = 0; k < 14; k++) { const px = cx + rnd(-60, 60), py = cy + rnd(-4, 4), r = rnd(6, 18), c = px < r || px > w - r ? 0 : x.createRadialGradient(px, py, 0, px, py, r); if (!c) continue; c.addColorStop(0, 'rgba(255,250,240,.13)'); c.addColorStop(1, 'rgba(255,250,240,0)'); x.fillStyle = c; x.fillRect(px - r, py - r, 2 * r, 2 * r); } }
    [['#a9bda3', 0.488, 9], ['#8aa67a', 0.496, 6], ['#6f9159', 0.503, 4]].forEach(([c, b, a], q) => { x.fillStyle = c; x.beginPath(); x.moveTo(0, h); for (let i = 0; i <= 128; i++) { const u = i / 128 * 6.2832; x.lineTo(i * w / 128, h * b - a * (Math.sin(u * (2 + q) + q) + 0.5 * Math.sin(u * (5 + q * 2)))); } x.lineTo(w, h); x.fill(); });
  }) })));
  const chao = (w, x, y, map, rx, rz) => { map.repeat.set(rx, rz); const m = new T.Mesh(new T.PlaneGeometry(w, 400), new T.MeshLambertMaterial({ map })); m.rotation.x = -Math.PI / 2; m.position.set(x, y, 0); m.receiveShadow = true; mundo.add(m); return map; };
  const pasto = chao(400, 0, -0.03, tex(512, 512, (x, w, h) => { x.fillStyle = '#7d9150'; x.fillRect(0, 0, w, h); for (let i = 0; i < 26000; i++) { x.fillStyle = ['#6b8142', '#8ca05b', '#a3aa66', '#5f7539'][i % 4]; x.fillRect(rnd(0, w), rnd(0, h), 1.5, rnd(2, 6)); } }), 100, 100);
  const terra = chao(12, 0, 0, tex(512, 512, (x, w, h) => { x.fillStyle = '#a9845a'; x.fillRect(0, 0, w, h); for (let i = 0; i < 16000; i++) { x.fillStyle = ['rgba(90,60,35,.25)', 'rgba(225,195,150,.25)', 'rgba(110,125,65,.35)'][i % 3]; x.fillRect(rnd(0, w), rnd(0, h), 2, 2); } for (let i = 0; i < 260; i++) { x.fillStyle = 'rgba(70,45,25,.22)'; x.beginPath(); x.ellipse(rnd(0, w), rnd(0, h), rnd(4, 8), rnd(3, 6), rnd(0, 3), 0, 7); x.fill(); } }), 3, 100);
  // cercas de madeira e árvores, que se repetem conforme se avança
  const mad = new T.MeshLambertMaterial({ color: lin('#e9e4d8') }), postes = new T.InstancedMesh(new T.BoxGeometry(0.13, 1.5, 0.13), mad, 140), M = new T.Matrix4(); postes.castShadow = true; mundo.add(postes); postes.frustumCulled = false;
  for (const q of [-1, 1]) for (const y of [0.45, 0.88, 1.31]) { const t = new T.Mesh(new T.BoxGeometry(0.05, 0.13, 400), mad); t.position.set(q * 5.65, y, 0); t.castShadow = true; mundo.add(t); }
  const copa = new T.MeshLambertMaterial({ color: lin('#4f6e38') }), tronco = new T.MeshLambertMaterial({ color: lin('#5b4633') }), arv = Array.from({ length: 22 }, (_, i) => { const g = new T.Group(), h = rnd(3, 5); const a = new T.Mesh(new T.CylinderGeometry(0.12, 0.2, h, 7), tronco); a.position.y = h / 2; g.add(a); for (let k = 0; k < 5; k++) { const c = new T.Mesh(new T.IcosahedronGeometry(rnd(0.9, 1.7), 1), copa); c.position.set(rnd(-1.3, 1.3), h + rnd(-0.4, 1.3), rnd(-1.3, 1.3)); c.scale.y = 0.7; g.add(c); } g.userData = { x: (i % 2 ? 1 : -1) * rnd(13, 45), z: i * 12 }; mundo.add(g); return g; });


  // ---------- A cancha: tudo que fica parado no chão anda junto neste grupo ----------
  const pista = new T.Group(); mundo.add(pista); const M3 = (c, o) => new T.MeshLambertMaterial(Object.assign({ color: lin(c) }, o));
  const bx = (w, h, d, m, x, y, z, sh) => { const o = new T.Mesh(new T.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = !!sh; o.receiveShadow = true; pista.add(o); return o; };
  const cal = new T.MeshBasicMaterial({ color: lin('#f3efe4') }), linha = (z, e) => { const o = new T.Mesh(new T.PlaneGeometry(11, e), cal); o.rotation.x = -Math.PI / 2; o.position.set(0, 0.012, z); pista.add(o); }; linha(0, 0.18); linha(Laco.LIMITE, 0.4); const curta = new T.Mesh(new T.PlaneGeometry(11, 0.4), new T.MeshBasicMaterial({ color: lin('#e2f41f') })); curta.rotation.x = -Math.PI / 2; curta.position.y = 0.014; pista.add(curta);
  const bandeira = ['#1f7a3d', '#c0272d', '#f2c230'], pano = bandeira.map(c => M3(c, { side: T.DoubleSide }));
  // brete de onde sai o boi
  const tabua = M3('#8a5f3a'), pau = M3('#5a3d26'); for (const q of [-1.75, 0.55]) { for (const y of [0.35, 0.8, 1.25, 1.7]) bx(0.07, 0.24, 3.6, tabua, q, y, 6, true); for (const z of [4.3, 6, 7.7]) bx(0.16, 2.1, 0.16, pau, q, 1.05, z, true); }
  const porteira = new T.Group(); porteira.position.set(-1.75, 0, 7.75); pista.add(porteira); for (const y of [0.4, 0.85, 1.3, 1.7]) { const o = new T.Mesh(new T.BoxGeometry(2.3, 0.2, 0.06), tabua); o.position.set(1.15, y, 0); o.castShadow = true; porteira.add(o); }
  // pórtico no limite, com as cores do Rio Grande
  const faixa = (txt, w) => tex(1024, 128, (x, W, h) => { x.fillStyle = '#1f7a3d'; x.fillRect(0, 0, W, h); x.fillStyle = '#c0272d'; x.fillRect(W / 3, 0, W / 3, h); x.fillStyle = '#f2c230'; x.fillRect(W * 2 / 3, 0, W / 3, h); x.fillStyle = 'rgba(30,16,8,.82)'; x.fillRect(W * 0.14, 14, W * 0.72, h - 28); x.fillStyle = '#fff'; x.font = 'italic 800 82px "Saira Condensed","Arial Narrow",Arial,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, W / 2, h * 0.53); });
  const letreiro = (txt, z) => { const map = faixa(txt), m = new T.MeshLambertMaterial({ map, side: T.DoubleSide }); if (document.fonts && document.fonts.load) document.fonts.load('italic 800 82px "Saira Condensed"').then(() => { map.image = faixa(txt).image; map.needsUpdate = true; }).catch(() => {}); for (const f of [0, 1]) { const o = new T.Mesh(new T.PlaneGeometry(11.4, 1.3), m); o.material = new T.MeshLambertMaterial({ map }); o.position.set(0, 5, z + (f ? 0.02 : -0.02)); o.rotation.y = f ? 0 : Math.PI; pista.add(o); } for (const q of [-5.8, 5.8]) bx(0.2, 5.7, 0.2, pau, q, 2.85, z, true); }; letreiro('LIMITE 100 METROS', Laco.LIMITE);
  letreiro('LAÇOSET', -14);
  // bandeirinhas ao longo da cerca, com a distância marcada
  const tri = new T.Shape(); tri.moveTo(0, 0); tri.lineTo(0.34, 0); tri.lineTo(0.17, -0.42); const triG = new T.ShapeGeometry(tri);
  pano.forEach((m, c) => { const n = 96, I = new T.InstancedMesh(triG, m, n * 2), X4 = new T.Matrix4(), ry = new T.Matrix4().makeRotationY(Math.PI / 2); I.frustumCulled = false; for (let i = 0; i < n; i++) for (const q of [0, 1]) { X4.copy(ry).setPosition(q ? 5.72 : -5.72, 2.25 - 0.16 * Math.abs(Math.sin((i * 3 + c) * 0.4 / 3.2 * Math.PI)), (i * 3 + c) * 0.4 + 0.4); I.setMatrixAt(i * 2 + q, X4); } pista.add(I); });
  for (let z = 0; z <= 120; z += 6) for (const q of [-5.75, 5.75]) bx(0.07, 2.35, 0.07, mad, q, 1.17, z);
  for (let z = 20; z < 100; z += 20) { const m = tex(128, 128, (x, w, h) => { x.fillStyle = '#2a190e'; x.fillRect(0, 0, w, h); x.fillStyle = '#e2f41f'; x.font = '800 92px "Saira Condensed","Arial Narrow",Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(z, w / 2, h * 0.55); }); for (const q of [-1, 1]) { const o = new T.Mesh(new T.PlaneGeometry(0.8, 0.8), new T.MeshLambertMaterial({ map: m })); o.position.set(q * 5.55, 1.75, z); o.rotation.y = Math.PI - q * -0.7; pista.add(o); } }
  // arquibancada com o público, dos dois lados
  const gente = [], camisas = ['#d8d2c4', '#b23a2e', '#2f5c8f', '#3f6e45', '#c79a3a', '#7a4a6a', '#ececec', '#4a3a30'];
  for (const q of [-1, 1]) for (const z0 of [22, 62]) { for (let f = 0; f < 4; f++) { bx(1.1, 0.5 * (f + 1), 22, M3('#8c7355'), q * (8.4 + f * 1.1), 0.25 * (f + 1), z0 + 11); for (let i = 0; i < 26; i++) if (Math.random() < 0.8) gente.push([q * (8.4 + f * 1.1), 0.5 * (f + 1), z0 + 0.6 + i * 0.84 + rnd(-0.15, 0.15)]); } bx(5.4, 0.14, 23, M3('#7b3224'), q * 10.2, 5.1, z0 + 11, true); for (const z of [z0 + 0.4, z0 + 21.6]) bx(0.18, 5, 0.18, pau, q * 12.5, 2.5, z); for (const z of [z0 + 0.4, z0 + 21.6]) bx(0.14, 5, 0.14, pau, q * 7.7, 2.5, z); }
  const muitos = (geo, y, cor) => { const I = new T.InstancedMesh(geo, M3('#ffffff'), gente.length), X4 = new T.Matrix4(); I.frustumCulled = false; gente.forEach(([x, h, z], i) => { X4.setPosition(x, h + y, z); I.setMatrixAt(i, X4); I.setColorAt(i, lin(cor(i))); }); pista.add(I); return I; };
  const corpos = muitos(new T.CylinderGeometry(0.17, 0.23, 0.62, 7), 0.42, i => camisas[(i * 7 + (i >> 3)) % 8]), cabs = muitos(new T.SphereGeometry(0.125, 8, 6), 0.88, i => ['#c98f68', '#a56b47', '#e0b08a'][i % 3]), chaps = muitos(new T.CylinderGeometry(0.1, 0.24, 0.13, 9), 1.0, i => ['#2a211b', '#6b4a2c', '#d9c7a0', '#3b2a20'][(i * 5) % 4]), publico = [[corpos, 0.42], [cabs, 0.88], [chaps, 1.0]];

  // ---------- Poeira ----------
  const fumaca = tex(64, 64, (x, w) => { const g = x.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, 'rgba(205,170,125,.75)'); g.addColorStop(1, 'rgba(205,170,125,0)'); x.fillStyle = g; x.fillRect(0, 0, w, w); }), po = Array.from({ length: 34 }, () => { const o = new T.Sprite(new T.SpriteMaterial({ map: fumaca, transparent: true, depthWrite: false, opacity: 0 })); o.visible = false; o.userData = { life: 0 }; sc.add(o); return o; }); let pi = 0, pt = 0;
  const poeira = (x, z, f) => { const o = po[pi++ % po.length]; o.position.set(x + rnd(-0.25, 0.25), 0.1, z + rnd(-0.3, 0.3)); o.userData.life = 1; o.userData.f = f; };

  // ---------- Bichos e peão: chegam depois ----------
  let pronto = null, falhou = false, feito = 0; const BASE = '../modelos/', j = f => fetch(BASE + f).then(r => { if (!r.ok) throw new Error(f); return r.json(); }).then(d => { feito++; return d; });
  const img = f => new Promise((ok, no) => new T.TextureLoader().load(BASE + f, t => { t.encoding = T.sRGBEncoding; t.anisotropy = 4; feito++; ok(t); }, undefined, no));
  Promise.all([j('cavalo.json'), j('boi.json'), j('teo.json'), img('peao_corpo.jpg'), img('teo_rosto.jpg')]).then(d => { pronto = monta(d); }).catch(e => { falhou = true; console.warn('Modelos não carregaram', e); });
  function monta([dc, db, D, corpo, rosto]) {
  const C = Bichos.animal(dc, 0.44, Bichos.PELAGEM.Gateado, 1.08, 0.915), O = Bichos.animal(db, 0.31, Bichos.BOI), P = Bichos.peao({ D, corpo, rosto }); sc.add(C.root, O.root, P.root);
  // Arreio preso no lombo: acha a altura das costas na posição parada
  C.A.Idle.setEffectiveWeight(1); C.mix.setTime(0); C.root.updateMatrixWorld(true); C.malha.skeleton.update();
  const at = C.malha.geometry.attributes.position, v = V(), perto = z0 => { let y = 0; for (let i = 0; i < at.count; i++) { v.fromBufferAttribute(at, i); C.malha.boneTransform(i, v); v.divideScalar(255).applyMatrix4(C.malha.matrixWorld); if (Math.abs(v.x) < 0.1 && Math.abs(v.z - z0) < 0.12) y = Math.max(y, v.y); } return y; };
  const ZS = 0.07, lombo = perto(ZS), sela = new T.Group(); sela.position.set(0, lombo, ZS); C.root.add(sela);
  const couro = (c, s) => new T.MeshPhongMaterial({ color: lin(c), shininess: s || 25, specular: 0x222222, side: T.DoubleSide }), poe = (g, m, x, y, z, rx, ry, rz) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx || 0, ry || 0, rz || 0); o.castShadow = o.receiveShadow = true; sela.add(o); return o; };
  const arco = (r, l, a) => { const g = new T.CylinderGeometry(r, r, l, 28, 1, true, Math.PI / 2 - a, a * 2); g.rotateX(-Math.PI / 2); g.rotateZ(Math.PI / 2 - Math.PI / 2); return g; };
  const manta = (raio, comp, ang, cor, alt) => { const pts = 26, g = new T.PlaneGeometry(1, comp, pts, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = p.getX(i) * 2 * ang, z = p.getY(i); p.setXYZ(i, Math.sin(a) * raio, (Math.cos(a) - 1) * raio * 1.18 + alt, z); } g.computeVertexNormals(); return poe(g, cor, 0, 0, 0); };
  manta(0.345, 0.74, 1.3, couro('#c9b48c', 4), 0.028); manta(0.355, 0.6, 1.15, couro('#6b3a1e'), 0.045); manta(0.29, 0.5, 0.95, couro('#e8dcc4', 2), 0.085);
  for (const z of [-0.23, 0.23]) poe(new T.CylinderGeometry(0.05, 0.05, 0.28, 12), couro('#5a2f18', 40), 0, 0.1, z, 0, 0, Math.PI / 2);
  poe(new T.TorusGeometry(0.335, 0.022, 6, 36), couro('#4a2814'), 0, -0.335, 0.05).scale.set(1.04, 0.9, 1.6);
  const estr = [1, -1].map(q => { const o = poe(new T.TorusGeometry(0.075, 0.012, 6, 18), couro('#b9b2a4', 80), q * 0.4, -0.72, 0.16, 0, 0, 0); return o; });
  sela.updateMatrixWorld(true); C.osso('Torso2').attach(sela); C.A.Idle.setEffectiveWeight(0);

  // Cordas: tubos finos refeitos a cada quadro
  // couro trançado: risquinhos em diagonal ao longo da corda
  const tranca = tex(64, 64, (x, w, h) => { x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.strokeStyle = 'rgba(110,72,34,.5)'; x.lineWidth = 9; for (let i = -1; i < 3; i++) { x.beginPath(); x.moveTo(i * 32, 0); x.lineTo(i * 32 + 32, 64); x.stroke(); } }); tranca.repeat.set(70, 1);
  const corda = (cor, r, n) => { const m = new T.Mesh(new T.BufferGeometry(), new T.MeshPhongMaterial({ color: lin(cor), shininess: 15, map: r > 0.0115 && n > 20 && n !== 24 ? tranca : null })); m.castShadow = true; m.frustumCulled = false; sc.add(m); return (pts, fecha) => { m.geometry.dispose(); m.geometry = new T.TubeGeometry(new T.CatmullRomCurve3(pts, !!fecha), n, r, 5, !!fecha); }; };
  const armada = corda('#d8c08c', 0.013, 96), chicote = corda('#d8c08c', 0.012, 26), rodilhas = corda('#d8c08c', 0.012, 70), redE = corda('#3a2012', 0.009, 14), redD = corda('#3a2012', 0.009, 14), cab = corda('#3a2012', 0.012, 24), tento = [corda('#4a2814', 0.012, 6), corda('#4a2814', 0.012, 6)];
  const pega = b => V().setFromMatrixPosition(b.matrixWorld), eixo = (o, x, y, z) => V(x, y, z).applyQuaternion(new T.Quaternion().setFromRotationMatrix(o.matrixWorld)).normalize();
  // focinho, topete e mecha da cernelha
  C.A.Idle.setEffectiveWeight(1); C.mix.setTime(0); C.root.updateMatrixWorld(true); const cabeca = C.osso('Head'), hb = pega(cabeca), ponto = (x, y, z) => { const o = new T.Object3D(); o.position.copy(hb).add(V(x, y, z)); C.root.add(o); o.updateMatrixWorld(true); cabeca.attach(o); return o; };
  const boca = [ponto(0.085, -0.22, 0.34), ponto(-0.085, -0.22, 0.34)], focinho = Array.from({ length: 8 }, (_, i) => { const a = i / 8 * 6.2832; return ponto(Math.cos(a) * 0.082, -0.205 + Math.sin(a) * 0.088, 0.3 + Math.sin(a) * 0.07); }); { const nk = pega(C.osso('Neck1')), topo = z => { let y = 0; for (let i = 0; i < at.count; i++) { v.fromBufferAttribute(at, i); C.malha.boneTransform(i, v); v.divideScalar(255).applyMatrix4(C.malha.matrixWorld); if (Math.abs(v.x) < 0.09 && Math.abs(v.z - z) < 0.05) y = Math.max(y, v.y); } return y; };
    const yt = topo(hb.z + 0.03); C.tufo(cabeca, u => V(u * 0.07, yt - 0.03, hb.z + 0.04), u => V(u * 0.5, -0.62, 0.78), 11, 0.25, 0.016);
    const zc = 0.42, yc = topo(zc); C.tufo(C.osso('Neck1'), u => V(0.03 + u * 0.03, yc - 0.012, zc + u * 0.2), u => V(0.72, -0.78, -0.25 + u * 0.35), 18, 0.27, 0.017); }
  C.A.Idle.setEffectiveWeight(0);

  // Corda de verdade: pontos ligados entre si, com peso, inércia, resistência do ar e vento.
  // presos(i) diz onde a mão segura; guia(i) é a forma que o giro da mão tenta manter
  function fisica(n, fecha) {
    const p = Array.from({ length: n }, () => V()), a = p.map(() => V()), d = V(); let novo = true, sobra = 0, t = 0;
    return { p, arrasta: 0, passo(dt, comp, presos, guia, rijo, vento, chao, cabeca) {
      const seg = comp / (fecha ? n : n - 1), H = 1 / 120; if (novo) { novo = false; p.forEach((q, i) => { q.copy(guia(i)); a[i].copy(q); }); }
      sobra = Math.min(0.06, sobra + dt);
      while (sobra >= H) {
        sobra -= H; t += H; const cai = !rijo;
        p.forEach((q, i) => {
          if (presos(i)) return; const vx = (q.x - a[i].x) / H, vy = (q.y - a[i].y) / H, vz = (q.z - a[i].z) / H, g = guia(i), u = i / n * 6.2832;
          // rajadas que correm pela corda
          const r1 = Math.sin(t * 7.1 + u * 2) + Math.sin(t * 11.3 - u * 3 + 1), r2 = Math.sin(t * 5.3 + u * 3 + 2) + Math.sin(t * 13.7 - u * 2), ar = 0.9;
          const ax = ar * (vento.x + r2 * vento.f - vx) + rijo * (g.x - q.x), ay = -9.8 + ar * (r1 * vento.f * 1.3 - vy) + rijo * (g.y - q.y), az = ar * (vento.z + r1 * vento.f - vz) + rijo * (g.z - q.z);
          a[i].copy(q); q.x += vx * H + ax * H * H; q.y += vy * H + ay * H * H; q.z += vz * H + az * H * H; if (q.y < chao + 0.02) { q.y = Math.max(q.y, chao); if (cai) { a[i].x = q.x; a[i].z = q.z; q.z -= (this.arrasta || 0) * H * 0.35; } }
        });
        for (let k = 0; k < 14; k++) {
          for (let i = 0; i < (fecha ? n : n - 1); i++) { const j = (i + 1) % n, A = p[i], B = p[j]; d.subVectors(B, A); const l = d.length() || 1e-6, e = (l - seg) / l, pa = presos(i), pb = presos(j); if (e < 0 && !fecha) continue; A.addScaledVector(d, pa ? 0 : pb ? e : e / 2); B.addScaledVector(d, pb ? 0 : pa ? -e : -e / 2); }
          for (let i = 0; i < n; i++) { const m = presos(i); if (m) p[i].copy(m); else if (cabeca) { d.subVectors(p[i], cabeca); const l = d.length(); if (l < 0.27) p[i].addScaledVector(d, 0.27 / l - 1); } }
        }
        p.forEach((q, i) => { if (presos(i)) a[i].copy(q); });
      }
      p.forEach((q, i) => { if (q.y < chao) { q.y = chao; } });
    } };
  }
  // aspas do boi: o ponto do meio e a ponta de cada uma, presos na cabeça dele
  const aspas = (() => {
    O.A.Idle.setEffectiveWeight(1); O.mix.setTime(0); O.root.updateMatrixWorld(true); O.malha.skeleton.update(); const k = O.cores.findIndex(c => c[0] === 'Horns'), q = O.malha.geometry.attributes.position, soma = V(), n = [0], u = V(); let base = V(), nb = 0;
    for (let i = 0; i < q.count; i++) if (O.mat[i] === k) { u.fromBufferAttribute(q, i); O.malha.boneTransform(i, u); u.divideScalar(255).applyMatrix4(O.malha.matrixWorld); soma.add(u); n[0]++; if (Math.abs(u.x) < 0.2) { base.add(u); nb++; } }
    const o = new T.Object3D(); o.position.copy(nb ? base.divideScalar(nb) : soma.divideScalar(n[0] || 1)); O.root.add(o); o.updateMatrixWorld(true); O.osso('Head').attach(o); O.A.Idle.setEffectiveWeight(0); return o;
  })();
  const NA = 34, NC = 20, laco = fisica(NA, true), ponta = fisica(NC, false); let om = 0, gt = 0, arma = 0, aberto = 0.4, solta = 0, compP = 1, pelo = '', len = '', passada = 0;
  const pesos = { cav: { Gallop: 0, Idle: 1, Walk: 0 }, boi: { Gallop: 0, Idle: 1, Walk: 0 } };
  const anima = (a, w, v, dt) => { const q = v > 4 ? 'Gallop' : v > 0.35 ? 'Walk' : 'Idle'; for (const n in w) { w[n] += ((n === q ? 1 : 0) - w[n]) * (1 - Math.exp(-7 * dt)); a.A[n].setEffectiveWeight(w[n]); } a.mix.update(dt * (q === 'Gallop' ? Math.max(0.75, Math.min(1.25, v / 10)) : q === 'Walk' ? Math.max(0.6, v / 1.7) : 1)); };
  // devolve onde estão as aspas e a cabeça do laçador, para a câmera
  function quadro(g, op, dt, now) {
    const h = g.cav, b = g.boi; if (op.pelo !== pelo) { pelo = op.pelo; C.pinta(Bichos.PELAGEM[pelo] || Bichos.PELAGEM.Gateado); } if (op.lenco !== len) { len = op.lenco; P.lenco(len); }
    anima(C, pesos.cav, h.v, dt); anima(O, pesos.boi, b.v, dt); const gal = pesos.cav.Gallop, yaw = Math.max(-0.28, Math.min(0.28, Math.atan2(h.vx, Math.max(5, h.v))));
    C.root.position.set(h.x, 0, 0); C.root.rotation.set(0, yaw, -yaw * 0.22); O.root.position.set(b.x, 0, b.z - h.z); O.root.rotation.y = Math.max(-0.35, Math.min(0.35, Math.atan2(b.vx, Math.max(5, b.v))));
    for (const [n, a] of [['Neck1', -0.16], ['Neck2', -0.02], ['Neck3', 0.14], ['Head', 0.26]]) { const o = C.osso(n); C.root.updateMatrixWorld(true); const q = new T.Quaternion().setFromRotationMatrix(o.parent.matrixWorld), e = V(Math.cos(yaw), 0, -Math.sin(yaw)).applyQuaternion(q.invert()); o.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(e, a)); }
    C.root.updateMatrixWorld(true); O.root.updateMatrixWorld(true);
    const eY = V(0, 1, 0), L = (x, y, z) => V(x, y, z).applyAxisAngle(eY, yaw), s = pega(sela), F = L(0, 0, 1), X = L(1, 0, 0), jogou = !!g.voo, uv = jogou ? (g.t - g.voo.t0) / g.voo.T : 0, girando = g.arma && !jogou;
    arma += ((girando ? 1 : 0) - arma) * (1 - Math.exp(-(girando ? 9 : 6) * dt)); aberto += ((jogou ? 0.8 : girando ? 0.62 + 0.2 * g.c : 0.36) - aberto) * (1 - Math.exp(-6 * dt));
    om += (((op.giro === 'Horário' ? 1 : -1) * (girando ? 8.6 : 0)) - om) * (1 - Math.exp(-5 * dt)); gt += om * dt;
    // mão do laço: descansa na perna, gira por cima da cabeça, acompanha o arremesso e depois segura a corda
    const alto = L(-0.2 + Math.cos(gt) * 0.13, 1.13, 0.06 + Math.sin(gt) * 0.13), baixo = L(-0.36, 0.36, 0.2), solto = L(-0.1, 1.0, 0.5), segura = L(-0.1, 0.38, 0.45);
    const mao = s.clone().add(jogou ? (uv < 0.35 ? alto.lerp(solto, Math.max(0, uv / 0.35)) : solto.lerp(segura, Math.min(1, (uv - 0.35) * 0.9))) : baixo.lerp(alto, arma));
    const est = [1, -1].map(q => s.clone().add(L(q * 0.37, -0.53, 0.12)));
    const r = P.monta(s.clone().add(L(0, 0.03, -0.03)), { frente: F, lado: X, incl: 0.1 + gal * 0.28 + (jogou && uv < 0.6 ? 0.12 : 0), estribos: est, redea: s.clone().add(L(0.05, 0.27, 0.42)), laco: mao, up: jogou ? 0.5 : arma });
    estr.forEach((o, i) => { const q = i ? -1 : 1; o.visible = false; tento[i]([s.clone().add(L(q * 0.29, -0.12, 0.08)), est[i].clone().add(L(0, 0.06, 0.02)), est[i].clone().add(L(q * 0.02, -0.1, 0.09))]); });
    const forte = { 'Sem vento': -0.35, Brisa: 1, Minuano: 3 }[op.vento] || 0, brisa = Math.sin(now * 0.7) * 0.5 + Math.sin(now * 1.9) * 0.3 + 1, vento = { x: -forte * brisa * 1.6, z: -h.v * 0.55, f: 1.2 + forte * 1.7 + gal * 2.6 };
    const ch = pega(aspas), R = aberto; let guia, rijo, preso, comp = 6.2832 * R, chao = 0.03;
    if (!jogou) {
      solta = 0; const cx = Math.cos(gt), cz = Math.sin(gt), sn = Math.sign(om) || 1;
      guia = i => { const t = i / NA * 6.2832, a = gt + Math.PI + t, giro = V(r.maoD.x + cx * R + Math.cos(a) * R, r.maoD.y + 0.1 * (1 - Math.cos(t)) + 0.05 * Math.sin(t) * sn, r.maoD.z + cz * R + Math.sin(a) * R); return arma > 0.98 ? giro : L(Math.sin(t) * R * 0.55, -(1 - Math.cos(t)) * R, 0).add(r.maoD).lerp(giro, arma); };
      rijo = 12 + 42 * arma; preso = i => (i ? null : r.maoD);
    } else {
      const v = g.voo, u = Math.min(1, uv), pega2 = g.res && g.res.boa, destino = V(v.x, ch.y + 0.05, v.z - h.z), de = s.clone().add(L(-0.2, 1.25, 0.5)); if (pega2 || (!g.res && uv >= 1)) destino.copy(ch);
      const c = de.lerp(destino, u); c.y += Math.sin(u * Math.PI) * 0.55; solta += dt;
      if (!g.res) { const inc = -0.25 - 0.35 * u; guia = i => { const t = i / NA * 6.2832 + gt; return V(c.x + Math.sin(t) * R * 0.92, c.y + Math.cos(t) * R * Math.sin(-inc) * -0.9, c.z - Math.cos(t) * R * Math.cos(inc)); }; rijo = 170; preso = () => null; }
      else if (pega2) { const k = Math.min(1, g.faseT / 0.38), rr = R + (0.17 - R) * k * k * (3 - 2 * k); comp = 6.2832 * rr; guia = i => { const t = i / NA * 6.2832; return V(ch.x + Math.sin(t) * rr * 1.25, ch.y - 0.02, ch.z - Math.cos(t) * rr * 0.8); }; rijo = 260; preso = k > 0.5 ? guia : () => null; }
      else { guia = i => laco.p[i]; rijo = 0; preso = () => null; vento.f = 0.4; laco.arrasta = h.v; }
    }
    laco.passo(dt, comp, preso, guia, rijo, vento, chao, jogou ? null : s.clone().add(L(0, 0.86, 0.1))); armada(laco.p, true);
    const nó = laco.p[0], dn = r.maoD.distanceTo(nó); compP += ((jogou ? (g.res && g.res.boa ? dn * 1.01 : Math.max(dn * 1.06, 1)) : r.maoD.distanceTo(r.maoE) + 0.42) - compP) * (jogou ? 1 : 1 - Math.exp(-8 * dt));
    const fimC = jogou ? nó : r.maoE; ponta.passo(dt, compP, i => (i === 0 ? r.maoD : i === NC - 1 ? fimC : null), i => r.maoD.clone().lerp(fimC, i / (NC - 1)).add(V(jogou ? 0 : -0.16 * Math.sin(i / (NC - 1) * Math.PI), 0, jogou ? 0 : 0.05)), jogou ? 40 : 14, vento, chao); chicote(ponta.p);
    const voltas = jogou ? 22 : 44, rod = []; for (let i = 0; i < voltas; i++) { const a = i / 11 * 6.2832, pend = (1 - Math.cos(a)) * 0.5, bal = Math.sin(now * 5.2 + i * 0.14) * (0.012 + gal * 0.03) - h.v * 0.004; rod.push(r.maoE.clone().add(L(0.05 + (i / 44 - 0.5) * 0.07 + Math.cos(a) * 0.02, -0.13 + Math.cos(a) * 0.14, 0.02 + Math.sin(a) * 0.1 + pend * bal))); } rodilhas(rod);
    [redE, redD].forEach((f, i) => { const o = pega(boca[i]), m = o.clone().lerp(r.maoE, 0.5).add(L(i ? -0.25 : 0.2, -0.06, 0)); f([o, m, r.maoE]); }); cab(focinho.map(pega), true);
    // poeira e batida dos cascos
    pt -= dt; if (pt < 0) { pt = 0.045; if (h.v > 4) poeira(h.x, -0.7, h.v); if (b.v > 4 && b.z - h.z < 40) poeira(b.x, b.z - h.z - 0.7, b.v); }
    return { ch, s };
  }
  return { quadro };
  }

  // ---------- Câmeras ----------
  const VISTAS = ['Atrás', 'De lado', 'Do peão', 'Do alto'], calmo = matchMedia('(prefers-reduced-motion: reduce)'); let vista = 0, w0 = 0, h0 = 0, novo = true, antes = ''; const pos = V(), olh = V(), ap = V(), al = V(); let lastT = 0, soma = 0, n = 0;
  function tamanho() {
    const w = innerWidth, h = innerHeight; if (w !== w0 || h !== h0) { w0 = w; h0 = h; ren.setSize(w, h, false); cam.aspect = w / h; }
    const t = performance.now(), d = t - lastT; lastT = t; if (d > 300) { soma = n = 0; return; } soma += d; if (++n < 30) return; const m = soma / n; soma = n = 0; if (m > 21 && ratio > 0.6) { ratio = Math.max(0.6, ratio * 0.85); ren.setPixelRatio(ratio); w0 = 0; }
  }
  function draw(g, op, dt, menu, now) {
    tamanho(); const h = g.cav, b = g.boi, pe = h0 > w0, z = h.z, bz = b.z - h.z;
    pasto.offset.y = (z / 4) % 1; terra.offset.y = (z / 4) % 1; pista.position.z = -z; curta.position.z = g.limite; curta.visible = g.limite < Laco.LIMITE; for (let i = 0; i < 140; i++) { M.setPosition((i % 2 ? 1 : -1) * 5.72, 0.75, ((i >> 1) - 20) * 3 - ((z % 3) + 3) % 3); postes.setMatrixAt(i, M); } postes.instanceMatrix.needsUpdate = true;
    for (const a of arv) a.position.set(a.userData.x + Math.sign(a.userData.x) * 6, 0, ((a.userData.z - z) % 264 + 264) % 264 - 70);
    porteira.rotation.y += ((g.fase === 'brete' ? 0 : -1.9) - porteira.rotation.y) * (1 - Math.exp(-9 * dt));
    if (g.fase === 'boa' && !calmo.matches && publico[0]) { const X4 = new T.Matrix4(); publico.forEach(([I, y]) => { for (let i = 0; i < gente.length; i++) { const q = gente[i]; X4.setPosition(q[0], q[1] + y + Math.max(0, Math.sin(now * 9 + i * 1.7)) * 0.22, q[2]); I.setMatrixAt(i, X4); } I.instanceMatrix.needsUpdate = true; }); }
    let q = null; if (pronto) q = pronto.quadro(g, op, dt, now);
    po.forEach(o => { const u = o.userData; if (u.life <= 0) { o.visible = false; return; } u.life -= dt * 1.5; o.visible = u.life > 0; o.position.z -= h.v * dt; o.position.y += dt * 0.5; o.scale.setScalar(0.4 + (1 - u.life) * 1.5); o.material.opacity = Math.max(0, u.life) * 0.42; });
    // câmera
    let fov = pe ? 56 : 42, qual = 'v' + vista; const cx = (h.x + b.x) / 2, fecho = g.fase === 'boa' && g.faseT > 0.15;
    if (menu) { const a = calmo.matches ? 0.5 : 0.5 + Math.sin(now * 0.12) * 0.35; qual = 'menu'; ap.set(h.x - 5 - a, 1.9, pe ? 5.6 : 5); al.set(h.x, pe ? 0.7 : 1.35, pe ? 0.9 : 0.1); fov = pe ? 50 : 42; }
    else if (fecho) { qual = 'boa'; const q = cx > 0 ? -1 : 1, gira = calmo.matches ? 0 : g.faseT * 0.22; ap.set(Math.max(-5.1, Math.min(5.1, b.x + q * ((pe ? 1.3 : 3.4) + Math.min(0.8, gira)))), 1.95, bz + (pe ? 5.4 : 3.9)); al.set(cx, pe ? 0.95 : 1.1, bz * 0.4); fov = pe ? 58 : 46; }
    else if (vista === 1) { const m = Math.min(4.5, bz * 0.5); ap.set(-7.5, pe ? 4.7 : 4.3, m - 0.6); al.set(cx, pe ? 0.6 : 0.9, m); fov = pe ? 78 : 52; }
    else if (vista === 2) { ap.set(h.x + 0.02, 2.5, 0.42); al.set(h.x * 0.45 + b.x * 0.55, 1.0, Math.max(7, bz)); fov = pe ? 74 : 60; }
    else if (vista === 3) { ap.set(cx * 0.6, pe ? 11.5 : 9.5, -4.6); al.set(cx * 0.8, 0, Math.min(6, bz * 0.6)); }
    else { ap.set(h.x * 0.72 + b.x * 0.1 + (pe ? 1.0 : 1.4), pe ? 3.5 : 3.0, pe ? -6.6 : -5.6); al.set(h.x * 0.35 + b.x * 0.5, pe ? 0.75 : 1.05, Math.min(9, Math.max(4.6, bz * 0.8))); }
    const corta = qual !== antes && (menu || antes === 'menu' || qual === 'boa' || antes === 'boa'); if (qual !== antes) antes = qual; if (g !== jogoAtual) { jogoAtual = g; novo = true; }
    const k = novo || corta ? 1 : 1 - Math.exp(-5 * dt); novo = false; pos.lerp(ap, k); olh.lerp(al, k); cam.position.copy(pos); cam.lookAt(olh); cam.fov += (fov - cam.fov) * (k === 1 ? 1 : k); if (pe && !menu && !fecho) cam.setViewOffset(w0, h0, 0, h0 * 0.07, w0, h0); else cam.clearViewOffset(); cam.updateProjectionMatrix();
    sol.position.set(h.x - 7, 10, -3); sol.target.position.set(h.x, 0, 3); ren.render(sc, cam);
  }
  let jogoAtual = null;
  return { draw, carga: () => (pronto || falhou ? 1 : feito / 5 * 0.95), falhou: () => falhou, vistas: VISTAS, vista: v => { vista = v; }, info: () => ({ calls: ren.info.render.calls, tris: ren.info.render.triangles, ratio }) };
}
