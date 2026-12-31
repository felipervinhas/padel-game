// Simulação do ping pong (tênis de mesa, simples): física da bola com efeito, regras, placar e o rival do computador.
// Não desenha nada, então roda igual no navegador e no Node.
// Eixos em metros: x = largura, y = altura, z = comprimento, rede em z = 0. Jogador 0 em z > 0 (perto da câmera), jogador 1 em z < 0.
(function (root) {
  const W = 0.7625, L = 1.37, MESA = 0.76, REDE = MESA + 0.1525, R = 0.02, TY = MESA + R, G = 9.81, DRAG = 0.12, DT = 1 / 120;
  const AX = 2, ZMIN = 1.52, AZ = 4.2, FX = 4.4, FZ = 7;      // até onde se anda, e as divisórias em volta
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, sgn = t => (t ? -1 : 1), netH = () => REDE;
  const CERTA = [0.69, 0.88], CORRE = 3, CARGA = 1.7, ALTA = 1.03;      // CERTA: a marca amarela. CORRE: velocidade da pessoa (m/s). CARGA: quanto a barra enche por segundo durante o ponto. ALTA: altura em que já dá para cortar
  // Força da pessoa: 0 = toque rápido, curto; 1 = fim da marca amarela, fundo; acima de 1 = passou da marca, e a bola foge da mesa
  const forca = c => (c <= CERTA[1] ? c / CERTA[1] : 1 + (c - CERTA[1]) / (1.12 - CERTA[1]));
  const CATS = [
    { id: 'sexta', nome: 'Sexta', speed: 1.05, react: 0.33, sd: 0.17, power: 0.1, brain: 0.15, miss: 0.4, canto: 0.35, mao: 0.05 },
    { id: 'quinta', nome: 'Quinta', speed: 1.2, react: 0.29, sd: 0.145, power: 0.28, brain: 0.35, miss: 0.33, canto: 0.42, mao: 0.058 },
    { id: 'quarta', nome: 'Quarta', speed: 1.4, react: 0.25, sd: 0.125, power: 0.45, brain: 0.55, miss: 0.27, canto: 0.5, mao: 0.067 },
    { id: 'terceira', nome: 'Terceira', speed: 1.6, react: 0.21, sd: 0.105, power: 0.62, brain: 0.74, miss: 0.21, canto: 0.56, mao: 0.076 },
    { id: 'segunda', nome: 'Segunda', speed: 1.85, react: 0.17, sd: 0.088, power: 0.8, brain: 0.9, miss: 0.16, canto: 0.61, mao: 0.085 },
    { id: 'primeira', nome: 'Primeira', speed: 2.1, react: 0.135, sd: 0.072, power: 1, brain: 1, miss: 0.115, canto: 0.65, mao: 0.093 }
  ];
  const catIndex = id => Math.max(0, CATS.findIndex(c => c.id === id));
  const LENGTHS = { rapida: 1, set: 2, completa: 3 };      // sets para vencer

  // ---------- Bola ----------
  // top = efeito: positivo (topspin) faz cair mais cedo e pular para a frente; negativo (cozinhada) faz flutuar e morrer no quique
  function stepBall(b, ev) {
    const pz = b.z, py = b.y, k = 1 - DRAG * Math.hypot(b.vx, b.vy, b.vz) * DT, top = b.top || 0;
    b.vx *= k; b.vz *= k; b.vy = b.vy * k - G * (1 + top) * DT;
    b.x += b.vx * DT; b.y += b.vy * DT; b.z += b.vz * DT;
    if (pz * b.z <= 0 && pz !== b.z && Math.abs(b.x) < W + 0.15) {
      const y = py + (b.y - py) * (pz / (pz - b.z)), h = REDE + R;
      if (y < h && y > MESA) {
        if (y > h - 0.03) { b.vz *= 0.6; b.vx *= 0.8; b.vy = Math.abs(b.vy) * 0.3 + 0.55; b.y = h + 0.005; b.top = 0; if (b.z === 0) b.z = 0.001 * Math.sign(b.vz); ev('cord'); }
        else { b.z = (Math.sign(pz) || 1) * 0.025; b.vz *= -0.12; b.vx *= 0.3; b.vy *= 0.4; b.top = 0; ev('net'); }
      }
    }
    if (b.y < TY && py >= TY - 1e-6 && b.vy < 0 && Math.abs(b.x) <= W + 0.01 && Math.abs(b.z) <= L + 0.01) {
      const f = clamp(0.92 + top * 0.16, 0.72, 1.06); b.y = TY; b.vy = -b.vy * 0.87; b.vx *= f; b.vz *= f; b.top = top * 0.45; ev('mesa');
    }
    if (b.y < R && b.vy < 0) { b.y = R; b.vy = -b.vy * 0.75; b.vx *= 0.8; b.vz *= 0.8; b.top = 0; if (b.vy < 0.3) b.vy = 0; ev('floor'); }
    if (Math.abs(b.x) > FX && b.x * b.vx > 0) { b.x = Math.sign(b.x) * FX; b.vx *= -0.3; ev('wall', 'lona'); }
    if (Math.abs(b.z) > FZ && b.z * b.vz > 0) { b.z = Math.sign(b.z) * FZ; b.vz *= -0.3; ev('wall', 'lona'); }
  }

  // Acha a velocidade que leva a bola de p até (tx, tz) na altura da mesa, passando por cima da rede com folga clear
  function solve(p, tx, tz, T, clear, top) {
    let v = null; const g = G * (1 + top);
    for (let tries = 0; tries < 24; tries++, T *= 1.06) {
      v = { x: (tx - p.x) / T, y: (TY - p.y + 0.5 * g * T * T) / T, z: (tz - p.z) / T }; let yNet = 9; const n = Math.max(1, Math.round(T / DT));
      for (let it = 0; it < 6; it++) {
        let x = p.x, y = p.y, z = p.z, vx = v.x, vy = v.y, vz = v.z; yNet = 9;
        for (let i = 0; i < n; i++) {
          const k = 1 - DRAG * Math.hypot(vx, vy, vz) * DT, oz = z, oy = y;
          vx *= k; vz *= k; vy = vy * k - g * DT; x += vx * DT; y += vy * DT; z += vz * DT;
          if (oz * z <= 0 && oz !== z) yNet = oy + (y - oy) * (oz / (oz - z));
        }
        v.x += (tx - x) / T; v.y += (TY - y) / T; v.z += (tz - z) / T;
      }
      if (yNet > REDE + R + clear) break;
    }
    return v;
  }
  // Saque: quica primeiro do lado de quem saca, passa a rede e quica do outro lado, o mais perto possível de (tx, tz)
  function solveSaque(p, tx, tz, vel, top) {
    const s = Math.sign(p.z); let melhor = null, nota = 1e9;
    for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) {
      const z1 = s * (0.3 + i * 0.11), vz = vel * (0.65 + j * 0.1), t = Math.abs(p.z - z1) / vz, g = G * (1 + top), dir = -s * vz, vx = (tx - p.x) / Math.abs(tz - p.z) * vz;
      const b = { x: p.x, y: p.y, z: p.z, vx, vy: (TY - p.y + 0.5 * g * t * t) / t, vz: dir, top }; let n = 0, fim = false, ok = false, yn = 9;
      for (let k = 0; k < 260 && !fim; k++) { const oz = b.z, oy = b.y; stepBall(b, e => { if (e === 'mesa') { n++; if (n === 1 && b.z * s < 0) fim = true; if (n === 2) { fim = true; ok = b.z * s < 0; } } else fim = true; }); if (oz * b.z <= 0 && oz !== b.z) yn = oy + (b.y - oy) * (oz / (oz - b.z)); }
      if (!ok) continue; const q = Math.abs(b.z - tz) + Math.abs(j - 3.5) * 0.02 + Math.max(0, REDE + R + 0.025 - yn) * 20 + Math.max(0, yn - REDE - 0.2);
      if (q < nota) { nota = q; melhor = { x: vx, y: (TY - p.y + 0.5 * g * t * t) / t, z: dir }; }
    }
    return melhor;
  }

  function anda(p, vx, vz) {      // também usada pelo jogo online, no aparelho de quem entrou
    const a = 1 - Math.exp(-14 * DT), s = sgn(p.team);
    p.vx += (vx - p.vx) * a; p.vz += (vz - p.vz) * a; p.x = clamp(p.x + p.vx * DT, -AX, AX); p.z = s * clamp((p.z + p.vz * DT) * s, ZMIN, AZ);
  }

  // ---------- Placar: set até 11, com 2 de vantagem; o saque troca a cada 2 pontos, e a cada 1 depois do 10 a 10 ----------
  const newMatch = cfg => ({ pts: [0, 0], games: [0, 0], sets: [0, 0], history: [], tb: false, tbStart: 0, turn: 0, toSets: LENGTHS[cfg.length] || 1, golden: false, winner: -1,
    stats: { winners: [0, 0], errors: [0, 0], points: [0, 0], aces: [0, 0], longest: 0 } });
  const server = m => { const t = m.pts[0] + m.pts[1]; return (m.turn + (m.pts[0] >= 10 && m.pts[1] >= 10 ? t : t >> 1)) % 2; };
  const pointLabels = m => m.pts.map(String);
  function addPoint(m, t) {
    m.pts[t]++; m.stats.points[t]++; if (m.pts[t] < 11 || m.pts[t] - m.pts[1 - t] < 2) return 'point';
    m.history.push(m.pts.slice()); m.pts = [0, 0]; m.games[t]++; m.sets[t]++; m.turn++;
    if (m.sets[t] >= m.toSets) { m.winner = t; return 'match'; } return 'set';
  }

  // ---------- Jogo ----------
  // cfg: {level, length, rival, assist, demo, online}
  function createGame(cfg, emit, savedMatch) {
    emit = emit || (() => {});
    const m = savedMatch || newMatch(cfg), lvl = CATS[catIndex(cfg.level)], duas = cfg.online === 'rival';
    const mk = (id, human) => ({ id, team: id, skill: lvl, human, x: 0, z: sgn(id) * 1.8, vx: 0, vz: 0, plan: null, swing: null, arm: null, pre: null, manual: 0, replan: 0, input: { x: 0, z: 0 }, ajuda: !!(id ? cfg.assist2 : cfg.assist), speed: human ? CORRE : lvl.speed });
    const g = { m, cfg, rival: cfg.rival === 'lia' ? 'lia' : 'teo', t: 0, phase: 'ready', phaseT: 0, second: false, ball: { x: 0, y: 1, z: 1.6, vx: 0, vy: 0, vz: 0, top: 0 }, players: [mk(0, !cfg.demo), mk(1, duas)],
      rally: null, input: null, charge: 0, charging: false, server: 0, serveSide: 1, path: [], landing: null, queda: null, shots: 0 };
    const P = g.players, B = g.ball; g.input = P[0].input;
    const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) * 1.15, setPhase = p => { g.phase = p; g.phaseT = 0; }, limpa = () => P.forEach(p => { p.plan = p.arm = p.pre = null; });
    const naMesa = (x, z) => Math.abs(x) <= W + 0.01 && Math.abs(z) <= L + 0.01;

    function startPoint() {
      g.server = server(m); limpa(); const s = P[g.server], r = P[1 - g.server];
      s.spot = { x: -0.25 * sgn(s.team), z: sgn(s.team) * 1.75 }; r.spot = { x: 0, z: sgn(r.team) * 1.95 };
      Object.assign(g, { rally: null, toServe: null, fest: -1, landing: null, path: [], charge: 0, charging: false, shots: 0, tipoSaque: 'drive', aiServeAt: 1 + Math.random() * 0.6 });
      B.vx = B.vy = B.vz = B.top = 0; setPhase('ready'); emit('newpoint', { server: g.server, second: false });
    }
    function endRally(winner, why, kind) {
      if (g.phase !== 'rally') return;
      m.stats.longest = Math.max(m.stats.longest, g.shots); if (why === 'Ace!') m.stats.aces[winner]++;
      m.stats[kind === 'winner' ? 'winners' : 'errors'][kind === 'winner' ? winner : 1 - winner]++;
      const res = addPoint(m, winner); g.result = res; g.landing = null; g.fest = res === 'match' ? winner : -1; limpa(); setPhase('dead');
      emit('point', { winner, why, kind, res, shots: g.shots, passou: !!g.rally.passou && why === 'Fora' });
    }
    const FIM = { serve: 'Ace!', smash: 'Cortada vencedora', efeito: 'Efeito vencedor' };
    function onBall(type, d) {
      emit('ball', { type, d }); if (g.phase !== 'rally') return;
      const r = g.rally, side = B.z > 0 ? 0 : 1, perde = why => endRally(1 - r.last, why, 'error');
      if (type === 'net') { r.net = true; return replan(0); }
      if (type === 'cord') { r.cord = true; return replan(0.06); }
      if (type !== 'mesa') return r.bounces ? endRally(r.last, FIM[r.lastType] || 'Bola vencedora', 'winner') : perde(r.net ? (r.serve ? 'Saque na rede' : 'Na rede') : r.serve ? 'Saque fora' : 'Fora');
      if (r.serve && !r.casa) { if (side === r.last) { r.casa = true; return; } return perde('O saque quica primeiro do seu lado'); }
      if (side === r.last) return perde(r.net ? (r.serve ? 'Saque na rede' : 'Na rede') : 'Não passou');
      if (r.bounces) return endRally(r.last, FIM[r.lastType] || 'Bola vencedora', 'winner');
      if (r.serve && r.cord) { g.result = 'let'; limpa(); setPhase('dead'); return emit('fault', { why: 'Let, repete o saque' }); }
      r.bounces = 1;
    }
    // Trajetória futura, até o segundo quique ou o chão
    function predict() {
      const b = Object.assign({}, B), out = [], r = g.rally; let n = r.bounces, casa = !r.serve || r.casa, stop = false, land = null;
      for (let i = 0; i < 420 && !stop; i++) {
        stepBall(b, t => {
          if (t === 'mesa') { if (!casa) { casa = true; return; } if ((b.z > 0 ? 0 : 1) === r.last) { stop = true; return; } n++; if (n === 1) land = { x: b.x, z: b.z }; else stop = true; }
          else if (t === 'floor' || t === 'wall') { stop = true; if (!n) land = { x: b.x, z: b.z, chao: true }; }
        });
        if (!stop) out.push({ t: g.t + (i + 1) * DT, x: b.x, y: b.y, z: b.z, b: n, s: Math.hypot(b.vx, b.vz) });
      }
      g.path = out; if (land) g.landing = { x: land.x, z: land.z }; g.cai = r.bounces > 0 || (!!land && !land.chao);
    }
    function evaluate(p, delay) {
      const d = sgn(p.team), corta = p.arm && p.arm.type === 'smash'; let best = null, late = null;
      for (const s of g.path) {
        if (!s.b || s.z * d < 0.55 || s.y < 0.45 || s.y > 1.8) continue;
        const bh = (p.x >= s.x) === (p.team === 0), gap = bh ? 0.36 : 0.46, sx = clamp(s.x + (p.x >= s.x ? gap : -gap), -AX + 0.1, AX - 0.1), sz = d * clamp(s.z * d + 0.42, ZMIN + 0.02, AZ - 0.1);
        if (Math.abs(sz - s.z) > 0.98) continue;
        const margin = s.t - g.t - delay - Math.max(0, Math.hypot(sx - p.x, sz - p.z) - (p.human ? 0.3 : 0.16)) / p.speed - 0.05, c = { t: s.t, x: s.x, y: s.y, z: s.z, sx, sz, b: s.b, margin };
        if (margin < 0) { if (!late || margin > late.margin) late = c; continue; }
        let q = -Math.abs(s.y - (corta ? 1.25 : 1.05)) * 2 + Math.min(margin, 0.35) * 0.8 - (s.t - g.t) * 0.7 - Math.max(0, Math.abs(s.z) - 2.4) * 0.4; c.q = q; if (!best || q > best.q) best = c;
      }
      return best || late;
    }
    function replan(extra) {
      if (g.phase !== 'rally') return; predict(); const p = P[1 - g.rally.last], delay = (extra === undefined ? p.skill.react + (g.rally.lastType === 'smash' ? 0.1 : 0) : 0) + (extra || 0); P[g.rally.last].plan = null;
      if (!g.cai) { p.plan = null; return; }      // vai para fora: ninguém avisa nem se mexe pela pessoa
      p.plan = evaluate(p, p.human ? 0 : delay); if (p.plan) p.plan.from = g.t + (p.human ? 0 : delay);
    }

    // ---------- Golpes ----------
    // f: força de 0 a 1 (passou da marca: até 2). veio: efeito da bola que chegou
    function strike(p, type, tx, fundo, f, sd, rede) {
      const d = -sgn(p.team), from = { x: B.x, y: B.y, z: B.z }, veio = g.rally.top0 || 0, fp = Math.min(1, f), alto = from.y > ALTA; let shot = type, tz, v, top, clear = 0.03;
      if (type === 'smash' && !alto) { shot = 'drive'; sd *= 1.9; }      // cortar bola baixa é arriscado
      if (shot === 'drive') { tz = fundo === undefined ? (f > 1 ? 1.24 + (f - 1) * 0.6 : lerp(0.55, 1.24, f)) : fundo; v = lerp(4.6, 10.5, type === 'smash' ? 1 : fp); top = 0.25 + 0.75 * fp; clear = lerp(0.2, 0.03, Math.sqrt(fp)); }      // bola fraca sobe mais
      else if (shot === 'lob') { shot = 'efeito'; tz = fundo === undefined ? (f > 1 ? 1.2 + (f - 1) * 0.5 : lerp(0.32, 1.2, f)) : fundo; v = lerp(3, 4.6, fp); top = -0.4; clear = 0.02 + Math.random() * 0.1; }
      else { tz = fundo === undefined ? (f > 1 ? 1.22 + (f - 1) * 0.7 : lerp(0.8, 1.22, f)) : fundo; v = lerp(9.5, 17, fp); top = 0.35; clear = 0.015; }
      tx = clamp(tx, -0.68, 0.68) + gauss() * sd; tz = d * Math.max(0.12, tz + gauss() * sd * 1.2);
      const s = solve(from, tx, tz, Math.hypot(tx - from.x, tz - from.z) / v, clear, top); B.vx = s.x; B.vz = s.z; B.vy = s.y + gauss() * sd * 0.6; B.top = top;
      if (rede) B.vy -= 0.9;
      // o efeito que chegou atrapalha a resposta errada: cozinhada puxa a bola fraca para a rede; topspin faz a cozinhada subir
      if (veio < -0.2 && shot === 'drive' && fp < 0.6) B.vy -= 0.75 * (0.6 - fp); if (veio > 0.6 && shot === 'efeito') B.vy += 0.3 * veio;
      p.swing = { t: g.t, type: shot, x: from.x, y: from.y, z: from.z, right: (from.x - p.x) * -d >= 0 }; p.arm = null; g.shots++; g.landing = null;
      g.rally = { last: p.team, lastPlayer: p.id, lastType: shot, bounces: 0, serve: false, top0: top, peso: p.human ? Math.max(0, fp - 0.45) * (shot === 'efeito' ? 0.05 : 0.12) : 0, passou: f > 1 };
      emit('hit', { id: p.id, type: shot, power: fp }); replan();
    }
    function aiShot(p) {
      const k = p.skill, o = P[1 - p.team], rnd = Math.random(), veio = g.rally.top0 || 0, stretch = Math.max(0, Math.hypot(B.x - p.x, B.z - p.z) - 0.72), pace = Math.hypot(B.vx, B.vz);
      const hard = 0.45 + stretch * 2.5 + pace * 0.07 + (B.y < 0.8 ? 0.6 : 0) + (veio < -0.2 ? 0.35 : 0) + g.shots * 0.05, erra = Math.random() < k.miss * hard + (g.rally.peso || 0), rede = erra && Math.random() < 0.45, sd = k.sd * (0.8 + stretch * 1.5) + (erra && !rede ? 0.55 : 0);
      let type = 'drive', f = clamp(k.power + (Math.random() - 0.5) * 0.4, 0.05, 1);
      if (B.y > ALTA && rnd < 0.15 + 0.6 * k.power) type = 'smash'; else if (veio < -0.2) { if (rnd < 0.55 - 0.25 * k.power) type = 'lob'; else f = Math.max(f, 0.62); } else if (rnd < 0.16) type = 'lob';
      let tx = 0, bv = -9; for (let i = 0; i < 5; i++) { const c = (Math.random() * 2 - 1) * k.canto, val = Math.abs(o.x + o.vx * 0.2 - c) * k.brain + Math.random() * 0.5 * (1 - k.brain) + 0.08 * Math.random(); if (val > bv) { bv = val; tx = c; } }
      strike(p, type, tx, type === 'lob' ? 0.4 + Math.random() * 0.65 : 0.75 + Math.random() * 0.4, f, sd, rede);
    }
    function humanShot(p) {
      const a = p.arm, i = p.input, stretch = Math.max(0, Math.hypot(B.x - p.x, B.z - p.z) - 0.75), f = forca(a.c);
      strike(p, a.type, i.x ? i.x * 0.62 : clamp(-B.x * 0.3, -0.2, 0.2), undefined, f, lvl.mao * (0.75 + 0.5 * Math.min(1, f)) + stretch * 0.16 + (a.late ? 0.03 : 0) + Math.max(0, g.shots - 14) * 0.003);
    }
    const bolaSaque = p => ({ x: p.x + 0.16 * sgn(p.team), z: p.z - sgn(p.team) * 0.32 });
    function doServe(p, tipo, aim, f, sd) {
      const d = -sgn(p.team), q = bolaSaque(p); B.x = q.x; B.z = q.z; B.y = 1.02; const ef = tipo === 'lob', fp = Math.min(1, f), top = ef ? -0.35 : 0.15 + 0.35 * fp;
      const tx = clamp(aim * 0.6, -0.66, 0.66) + gauss() * sd, tz = d * ((lerp(ef ? 0.3 : 0.5, 1.2, Math.min(1, f))) + gauss() * sd), s = solveSaque(B, tx, clamp(tz, -1.33, 1.33), lerp(ef ? 2.6 : 3.4, ef ? 4 : 6.6, fp), top);
      B.vx = s ? s.x : 0; B.vy = s ? s.y + gauss() * sd * 0.5 : 0; B.vz = s ? s.z : d * 4;
      if (Math.random() < (f - 1) * 2.6) for (let k = 0, fora = false; k < 40 && !fora; k++) {      // passou da marca: o saque voa comprido
        B.vz *= 1.04; B.vy += 0.09; const b = Object.assign({}, B, { top }); let fim = false; for (let i = 0; i < 300 && !fim; i++) stepBall(b, e => { if (e !== 'mesa') { fim = true; fora = e === 'floor' || e === 'wall'; } else if (b.z * d > 0) fim = true; });
      }
      B.top = top;
      p.swing = { t: g.t, type: 'serve', x: B.x, y: B.y, z: B.z, right: true }; g.shots = 1; g.rally = { last: p.team, lastPlayer: p.id, lastType: 'serve', bounces: 0, serve: true, casa: false, top0: top }; setPhase('rally');
      emit('hit', { id: p.id, type: 'serve', power: fp, efeito: ef }); replan();
    }

    // ---------- Comandos ----------
    const TOSS = 0.55;
    g.press = (type, id = 0) => {
      const p = P[id]; if (!p.human) return;
      if (g.phase === 'serve' && g.server === id) { if (g.toServe) return; g.charging = true; g.charge = 0; g.tipoSaque = type === 'lob' ? 'lob' : 'drive'; return; }
      if (g.phase === 'rally' && g.rally.last !== p.team) p.arm = { type, t0: g.t, held: true, c: 0 }; else if (g.phase === 'rally') p.pre = { type, t: g.t };
    };
    g.release = (id = 0, c0) => {
      const p = P[id]; if (p.pre && !p.pre.solto) p.pre.solto = g.t;
      if (g.charging && g.phase === 'serve' && g.server === id) { g.charging = false; if (c0 !== undefined) g.charge = c0; g.toServe = { t: g.t + TOSS, tipo: g.tipoSaque, f: forca(g.charge), sd: 0.045 }; }
      if (p.arm && p.arm.held) { p.arm.held = false; if (c0 !== undefined) p.arm.c = c0; }
    };
    g.cancela = (id = 0) => { const p = P[id]; p.arm = p.pre = null; if (g.server === id) { g.charging = false; g.charge = 0; } };

    // ---------- Movimento ----------
    function moveTo(p, x, z, k) { const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz), s = Math.min(p.speed * k, d * 9); anda(p, d > 0.01 ? dx / d * s : 0, d > 0.01 ? dz / d * s : 0); }
    function stepPlayer(p) {
      if (g.phase === 'ready' || g.phase === 'serve') return moveTo(p, p.spot.x, p.spot.z, 1); if (g.phase === 'dead' || g.phase === 'over') return anda(p, 0, 0);
      const i = p.input, n = Math.hypot(i.x, i.z), s = sgn(p.team);
      if (p.human) {
        if (n > 0.15 && !(p.ajuda && p.arm && p.plan)) { p.manual = g.t + 0.15; const k = p.speed * (p.arm && p.arm.held ? 0.8 : 1) / Math.max(1, n); return anda(p, i.x * k, i.z * k); }
        if (!p.ajuda || g.t < p.manual || (g.rally.last !== p.team && !g.cai)) return anda(p, 0, 0);
      }
      if (p.plan && g.t >= p.plan.from) return moveTo(p, p.plan.sx, p.plan.sz, 1); if (p.plan) return anda(p, p.vx * 0.9, p.vz * 0.9);
      moveTo(p, g.landing ? clamp(-g.landing.x * 0.25, -0.25, 0.25) : 0, s * 1.95, 0.85);
    }
    function tryHit(p) {
      if (g.phase !== 'rally' || g.rally.last === p.team || B.z * sgn(p.team) < 0.05 || (!g.rally.bounces && (g.rally.serve || naMesa(B.x, B.z)))) return;      // sobre a mesa, só depois do quique
      const dist = Math.hypot(B.x - p.x, B.z - p.z), pl = p.plan;
      if (p.human) {
        if (!p.arm) return; if (dist > 1.08 || B.y > 1.9 || B.y < 0.3) { p.arm.d = undefined; return; }
        if (g.path.length && g.t >= g.path[g.path.length - 1].t - 3 * DT) return humanShot(p);      // última chance
        if (pl && pl.margin >= 0 && g.t < pl.t - DT && Math.hypot(pl.x - p.x, pl.z - p.z) < 1.02) return;
        const hy = p.arm.type === 'smash' ? 1.22 : 1.05, d3 = Math.hypot(dist - 0.55, (B.y - hy) * 0.9), prev = p.arm.d; p.arm.d = d3; if (g.t - p.arm.t0 < 0.04) p.arm.late = true;
        if (d3 < 0.1 || (prev !== undefined && d3 > prev)) humanShot(p);
      } else if (pl && g.t >= pl.t - DT / 2) { if (dist < 0.9) aiShot(p); else if (g.t > pl.t + 0.05) { const e = evaluate(p, 0); p.plan = e ? Object.assign(e, { from: g.t }) : null; } }
    }

    g.step = () => {
      g.t += DT; g.phaseT += DT; const s = P[g.server];
      if (g.phase === 'ready' || g.phase === 'serve') {
        const q = bolaSaque(s), a = g.toServe ? clamp(1 - (g.toServe.t - g.t) / TOSS, 0, 1) : 0; B.x = q.x; B.z = q.z; B.y = 1.02 + 2 * a * (1 - a);
        if (g.phase === 'ready' && g.phaseT > 0.5 && (g.phaseT > 3 || P.every(p => Math.hypot(p.x - p.spot.x, p.z - p.spot.z) < 0.12))) { setPhase('serve'); emit('serve', { human: s.human }); }
      }
      if (g.phase === 'serve') {
        if (g.toServe) { const q = g.toServe; if (g.t >= q.t) { g.toServe = null; doServe(s, q.tipo, q.aim === undefined ? clamp(s.input.x, -1, 1) : q.aim, q.f, q.sd); } }      // a mira vale até a hora da batida
        else if (s.human) { if (g.charging) g.charge = Math.min(1.12, g.charge + DT * 0.95); }
        else if (g.phaseT > g.aiServeAt) { const k = s.skill; g.toServe = { t: g.t + TOSS, tipo: Math.random() < 0.25 + 0.2 * k.brain ? 'lob' : 'drive', aim: (Math.random() * 2 - 1) * (0.4 + 0.6 * k.brain), f: clamp(0.35 + k.power * 0.5 + (Math.random() - 0.5) * 0.3, 0.2, 0.92), sd: k.sd * 0.5 }; }
      }
      if (g.phase === 'rally') {
        for (const h of P) if (h.human && g.rally.last !== h.team) {
          const q = h.pre; if (q && !h.arm && (q.solto ? g.t - q.solto < 0.45 : g.t - q.t < 1)) h.arm = { type: q.type, t0: g.t, held: !q.solto, c: q.solto ? Math.min(1.12, (q.solto - q.t) * CARGA) : Math.min(1.12, (g.t - q.t) * CARGA) };
          h.pre = null; if (h.arm && h.arm.held) h.arm.c = Math.min(1.12, h.arm.c + DT * CARGA);
          if (g.t > h.replan && h.plan) { h.replan = g.t + 0.07; predict(); const e = g.cai ? evaluate(h, 0) : null; if (!g.cai) h.plan = null; else if (e && h.plan.t > g.t) { e.from = 0; h.plan = e; } }
        }
        for (const p of P) { tryHit(p); if (g.phase !== 'rally') break; }
      }
      P.forEach(stepPlayer);
      if (g.phase === 'rally' || g.phase === 'dead' || g.phase === 'over') stepBall(B, onBall);
      if (g.phase === 'dead' && g.phaseT > (g.result === 'let' ? 1 : g.result === 'match' ? 2.6 : g.result === 'set' ? 2 : 1.35)) { if (m.winner >= 0) { setPhase('over'); emit('over', { winner: m.winner }); } else startPoint(); }
    };
    startPoint(); return g;
  }
  root.Ping = { anda, CORRE, CARGA, ALTA, CATS, CERTA, catIndex, createGame, newMatch, addPoint, server, pointLabels, solve, solveSaque, stepBall, DT, W, L, MESA, REDE, FX, FZ, netH };
  if (typeof module !== 'undefined') module.exports = root.Ping;
})(typeof window !== 'undefined' ? window : globalThis);
