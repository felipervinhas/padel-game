// Simulação do tênis (simples): física da bola, regras, placar e o rival do computador.
// Não desenha nada, então roda igual no navegador e no Node.
// Eixos em metros: x = largura, y = altura, z = comprimento, rede em z = 0. Jogador 0 em z > 0 (perto da câmera), jogador 1 em z < 0.
(function (root) {
  const W = 4.115, L = 11.885, SL = 6.4, WD = 5.485, G = 9.81, R = 0.033, DRAG = 0.013, DT = 1 / 120;
  const FX = 9.5, FZ = 18.5, AX = 8.6, AZ = 17.2;      // lona em volta e até onde se pode correr
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, sgn = t => (t ? -1 : 1);
  const netH = x => 0.914 + 0.156 * Math.min(1, Math.abs(x) / 5.03);
  // Pisos: q = altura do quique, f = quanto da velocidade sobra depois dele
  const PISOS = { saibro: { nome: 'Saibro', q: 0.79, f: 0.66 }, rapida: { nome: 'Rápida', q: 0.75, f: 0.75 }, grama: { nome: 'Grama', q: 0.66, f: 0.83 } };
  const PIQUE = 1, CERTA = [0.69, 0.88], CORRE = 6.3;      // CERTA: a marca amarela da barra. CORRE: velocidade da pessoa (m/s)
  const CATS = [
    { id: 'sexta', nome: 'Sexta', speed: 4.0, react: 0.34, sd: 0.8, power: 0.15, brain: 0.2, miss: 0.2, canto: 2.2, mao: 0.3 },
    { id: 'quinta', nome: 'Quinta', speed: 4.5, react: 0.29, sd: 0.68, power: 0.32, brain: 0.4, miss: 0.15, canto: 2.6, mao: 0.35 },
    { id: 'quarta', nome: 'Quarta', speed: 5.0, react: 0.24, sd: 0.57, power: 0.5, brain: 0.6, miss: 0.105, canto: 2.9, mao: 0.4 },
    { id: 'terceira', nome: 'Terceira', speed: 5.5, react: 0.19, sd: 0.47, power: 0.68, brain: 0.78, miss: 0.07, canto: 3.2, mao: 0.46 },
    { id: 'segunda', nome: 'Segunda', speed: 6.0, react: 0.15, sd: 0.38, power: 0.85, brain: 0.92, miss: 0.042, canto: 3.4, mao: 0.53 },
    { id: 'primeira', nome: 'Primeira', speed: 6.4, react: 0.1, sd: 0.3, power: 1, brain: 1, miss: 0.022, canto: 3.6, mao: 0.6 }
  ];
  // Saque da pessoa: a força manda no comprimento. 0 = toque rápido, curto; 1 = fim da marca amarela, fundo; acima de 1 = passou da marca, e a bola foge para fora.
  const forcaSaque = c => (c <= CERTA[1] ? c / CERTA[1] : 1 + (c - CERTA[1]) / (1.12 - CERTA[1]));
  const catIndex = id => Math.max(0, CATS.findIndex(c => c.id === id));
  const LENGTHS = { rapida: { games: 3, sets: 1 }, set: { games: 6, sets: 1 }, completa: { games: 6, sets: 2 } };

  // ---------- Bola ----------
  // top = efeito: positivo (topspin) faz a bola cair mais cedo; negativo (slice) faz flutuar. kick muda a altura do próximo quique.
  function stepBall(b, ev, rnd) {
    const pz = b.z, py = b.y, k = 1 - DRAG * Math.hypot(b.vx, b.vy, b.vz) * DT, g = G * (1 + (b.top || 0));
    b.vx *= k; b.vz *= k; b.vy = b.vy * k - g * DT;
    b.x += b.vx * DT; b.y += b.vy * DT; b.z += b.vz * DT;
    if (pz * b.z <= 0 && pz !== b.z && Math.abs(b.x) < 5.03) {
      const y = py + (b.y - py) * (pz / (pz - b.z)), h = netH(b.x) + R;
      if (y < h) {
        if (y > h - 0.06) { b.vz *= 0.55; b.vx *= 0.7; b.vy = Math.abs(b.vy) * 0.3 + 0.8 + rnd * Math.random() * 0.8; b.y = h + 0.01; b.top = 0; if (b.z === 0) b.z = 0.001 * Math.sign(b.vz); ev('cord'); }
        else { b.z = (Math.sign(pz) || 1) * 0.06; b.vz *= -0.1; b.vx *= 0.3; b.vy *= 0.4; b.top = 0; ev('net'); }
      }
    }
    if (b.y < R && b.vy < 0) {
      const p = b.piso || PISOS.rapida, f = clamp(p.f + (b.top || 0) * 0.18, 0.4, 0.92);
      b.y = R; b.vy = -b.vy * p.q * (b.kick || 1); b.vx *= f; b.vz *= f; b.kick = 1; b.top = 0;
      if (b.vy < 0.35) b.vy = 0;
      ev('floor');
    }
    if (Math.abs(b.x) > FX && b.x * b.vx > 0 && b.y < 2.6) { b.x = Math.sign(b.x) * FX; b.vx *= -0.2; b.vz *= 0.4; ev('wall', 'lona'); }
    if (Math.abs(b.z) > FZ && b.z * b.vz > 0 && b.y < 2.6) { b.z = Math.sign(b.z) * FZ; b.vz *= -0.2; b.vx *= 0.4; ev('wall', 'lona'); }
  }

  // Acha a velocidade que leva a bola de p até (tx, tz) no chão, passando por cima da rede com folga clear.
  function solve(p, tx, tz, T, clear, top = 0) {
    let v = null; const g = G * (1 + top);
    for (let tries = 0; tries < 22; tries++, T *= 1.06) {
      v = { x: (tx - p.x) / T, y: (R - p.y + 0.5 * g * T * T) / T, z: (tz - p.z) / T };
      let yNet = 9, xNet = 0; const n = Math.max(1, Math.round(T / DT));
      for (let it = 0; it < 5; it++) {
        let x = p.x, y = p.y, z = p.z, vx = v.x, vy = v.y, vz = v.z; yNet = 9;
        for (let i = 0; i < n; i++) {
          const k = 1 - DRAG * Math.hypot(vx, vy, vz) * DT, oz = z, oy = y;
          vx *= k; vz *= k; vy = vy * k - g * DT; x += vx * DT; y += vy * DT; z += vz * DT;
          if (oz * z <= 0 && oz !== z) { yNet = oy + (y - oy) * (oz / (oz - z)); xNet = x; }
        }
        v.x += (tx - x) / T; v.y += (R - y) / T; v.z += (tz - z) / T;
      }
      if (yNet > netH(xNet) + 0.04 + clear) break;
    }
    return v;
  }

  // Anda um passo. Fica aqui fora porque o jogo online usa no aparelho de quem entrou.
  function anda(p, vx, vz) {
    const a = 1 - Math.exp(-12 * DT), s = sgn(p.team);
    p.vx += (vx - p.vx) * a; p.vz += (vz - p.vz) * a;
    p.x = clamp(p.x + p.vx * DT, -AX, AX); p.z = s * clamp((p.z + p.vz * DT) * s, 0.7, AZ);
  }

  // ---------- Placar ----------
  function newMatch(cfg) {
    const len = LENGTHS[cfg.length] || LENGTHS.rapida;
    return { pts: [0, 0], games: [0, 0], sets: [0, 0], history: [], tb: false, tbStart: 0, turn: 0, toGames: len.games, toSets: len.sets, golden: !!cfg.golden,
      winner: -1, stats: { winners: [0, 0], errors: [0, 0], points: [0, 0], aces: [0, 0], longest: 0 } };
  }
  const server = m => {
    if (!m.tb) return m.turn % 2;
    return (m.tbStart + Math.floor((m.pts[0] + m.pts[1] + 1) / 2)) % 2;
  };
  function addPoint(m, t) {
    const o = 1 - t, p = m.pts;
    p[t]++; m.stats.points[t]++;
    const won = m.tb ? p[t] >= 7 && p[t] - p[o] >= 2
      : p[t] >= 4 && (p[t] - p[o] >= 2 || (m.golden && p[o] >= 3));
    if (!won) return 'point';
    const wasTb = m.tb;
    m.games[t]++; m.pts = [0, 0];
    m.turn = wasTb ? m.tbStart + 1 : m.turn + 1;
    m.tb = false;
    const g = m.games;
    if (wasTb || (g[t] >= m.toGames && g[t] - g[o] >= 2)) {
      m.sets[t]++; m.history.push(g.slice()); m.games = [0, 0];
      if (m.sets[t] >= m.toSets) { m.winner = t; return 'match'; }
      return 'set';
    }
    if (g[0] === m.toGames && g[1] === m.toGames) { m.tb = true; m.tbStart = m.turn; }
    return 'game';
  }
  function pointLabels(m) {
    if (m.tb) return m.pts.map(String);
    const [a, b] = m.pts, N = ['0', '15', '30', '40'];
    if (a >= 3 && b >= 3) return a === b ? ['40', '40'] : a > b ? ['V', '40'] : ['40', 'V'];
    return [N[Math.min(a, 3)], N[Math.min(b, 3)]];
  }

  // ---------- Jogo ----------
  // cfg: {level, length, golden, piso, rival, assist, demo, online}
  function createGame(cfg, emit, savedMatch) {
    emit = emit || (() => {});
    const m = savedMatch || newMatch(cfg), cat = catIndex(cfg.level), lvl = CATS[cat], piso = PISOS[cfg.piso] || PISOS.rapida, duas = cfg.online === 'rival';
    const mk = (id, human) => ({ id, team: id, skill: lvl, human, x: 0, z: sgn(id) * 12.6, vx: 0, vz: 0, plan: null, swing: null, arm: null, pre: null, manual: 0, replan: 0,
      input: { x: 0, z: 0 }, ajuda: !!(id ? cfg.assist2 : cfg.assist), speed: human ? CORRE : lvl.speed, rede: false });
    const g = { m, cfg, piso: cfg.piso in PISOS ? cfg.piso : 'rapida', rival: cfg.rival === 'lia' ? 'lia' : 'teo', t: 0, phase: 'ready', phaseT: 0, second: false,
      ball: { x: 0, y: 1, z: 12, vx: 0, vy: 0, vz: 0, kick: 1, top: 0, piso }, players: [mk(0, !cfg.demo), mk(1, duas)],
      rally: null, input: null, charge: 0, charging: false, server: 0, receiver: 1, path: [], landing: null, queda: null, shots: 0 };
    const P = g.players, B = g.ball; g.input = P[0].input;
    const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) * 1.15;
    const cabe = (x, z) => Math.abs(x) <= W + R && Math.abs(z) <= L + R;
    const setPhase = p => { g.phase = p; g.phaseT = 0; };

    function startPoint(second) {
      g.second = !!second; g.server = server(m); g.receiver = 1 - g.server;
      const s = P[g.server], r = P[g.receiver], side = sgn(s.team) * ((m.pts[0] + m.pts[1]) % 2 === 0 ? 1 : -1);
      g.serveSide = side; P.forEach(p => { p.plan = p.arm = p.pre = null; p.rede = false; });
      s.spot = { x: side * 0.8, z: sgn(s.team) * (L + 0.25) }; r.spot = { x: -side * 3.3, z: sgn(r.team) * (L + 0.9) };
      g.rally = null; g.toServe = null; g.fest = -1; g.landing = null; g.path = []; g.charge = 0; g.charging = false; g.shots = 0;
      B.kick = 1; B.top = B.vx = B.vy = B.vz = 0; g.aiServeAt = 1.4 + Math.random() * 0.7;
      setPhase('ready'); emit('newpoint', { server: g.server, second: g.second });
    }
    function endRally(winner, why, kind) {
      if (g.phase !== 'rally') return;
      m.stats.longest = Math.max(m.stats.longest, g.shots);
      if (why === 'Ace!') m.stats.aces[winner]++;
      m.stats[kind === 'winner' ? 'winners' : 'errors'][kind === 'winner' ? winner : 1 - winner]++;
      const res = addPoint(m, winner); g.result = res; g.landing = null; g.fest = res === 'match' ? winner : -1;
      P.forEach(p => { p.plan = p.arm = p.pre = null; }); setPhase('dead');
      emit('point', { winner, why, kind, res, shots: g.shots, passou: !!g.rally.passou && why === 'Fora' });
    }
    function serveFault(why) {
      if (g.second) return endRally(1 - g.rally.last, 'Dupla falta', 'error');
      g.result = 'second'; g.landing = null; P.forEach(p => { p.plan = p.arm = p.pre = null; }); setPhase('dead'); emit('fault', { why, server: g.server });
    }
    const FIM = { serve: 'Ace!', smash: 'Smash vencedor', drop: 'Deixadinha vencedora', volley: 'Voleio vencedor', lob: 'Lob vencedor' };
    function onBall(type, d) {
      emit('ball', { type, d }); if (g.phase !== 'rally') return;
      const r = g.rally, side = B.z > 0 ? 0 : 1;
      if (type === 'net') { r.net = true; return replan(0); }
      if (type === 'cord') { r.cord = true; return replan(0.1); }
      if (r.bounces === 0) {
        if (side === r.last) return r.serve ? serveFault('Saque na rede') : endRally(1 - r.last, r.net ? 'Na rede' : 'Não passou', 'error');
        if (type === 'wall') return r.serve ? serveFault('Saque fora') : endRally(1 - r.last, 'Fora', 'error');
        if (r.serve) {
          if (B.x * -g.serveSide < -0.03 || Math.abs(B.x) > W + R || Math.abs(B.z) > SL + R) return serveFault('Saque fora');
          if (r.cord) { g.result = 'let'; P.forEach(p => { p.plan = p.arm = p.pre = null; }); setPhase('dead'); return emit('fault', { why: 'Let, repete o saque' }); }
        } else if (!cabe(B.x, B.z)) return endRally(1 - r.last, 'Fora', 'error');
        r.bounces = 1;
      } else endRally(r.last, FIM[r.lastType] || 'Bola vencedora', 'winner');
    }

    // Trajetória futura, até o segundo quique
    function predict() {
      const b = Object.assign({}, B), out = []; let n = g.rally.bounces, stop = false, land = null;
      for (let i = 0; i < 600 && !stop; i++) {
        stepBall(b, t => { if (t === 'floor') { n++; if (n === 1) land = { x: b.x, z: b.z }; if (n > 1) stop = true; } else if (t === 'wall') stop = true; }, 0);
        if (i % 2 === 0 && !stop) out.push({ t: g.t + (i + 1) * DT, x: b.x, y: b.y, z: b.z, b: n, s: Math.hypot(b.vx, b.vz) });
      }
      g.path = out; if (land) g.landing = land;
      g.cai = g.rally.bounces > 0 || (!!land && (land.z > 0 ? 0 : 1) !== g.rally.last && (g.rally.serve ? Math.abs(land.z) <= SL + R && land.x * -g.serveSide > -0.03 && Math.abs(land.x) <= W + R : cabe(land.x, land.z)));
      if (land && !g.cai) g.foraPor = Math.max(Math.abs(land.x) - W, Math.abs(land.z) - L);
    }
    function evaluate(p, delay) {
      const d = sgn(p.team), alto = p.arm && p.arm.type === 'smash'; let best = null, late = null;
      for (const s of g.path) {
        if (s.z * d < 0.6 || s.y < 0.2 || s.y > 2.75 || (g.rally.serve && s.b === 0)) continue;
        const high = s.y > 1.9, bh = (p.x >= s.x) === (p.team === 0), gap = bh ? 0.75 : 0.9, ox = high ? -0.33 * d : p.x >= s.x ? gap : -gap;
        const sx = clamp(s.x + ox, -AX + 0.2, AX - 0.2), sz = d * clamp(s.z * d + 0.35, 1, AZ - 0.2);
        const margin = s.t - g.t - delay - Math.max(0, Math.hypot(sx - p.x, sz - p.z) - 0.4) / p.speed - 0.08, c = { t: s.t, x: s.x, y: s.y, z: s.z, sx, sz, b: s.b, margin };
        if (margin < 0) { if (!late || margin > late.margin) late = c; continue; }
        const az = Math.abs(s.z); let q = high ? (az < 8 ? 0.1 - Math.abs(s.y - 2.35) : -1) : -Math.abs(s.y - 1) * 0.9;
        if (alto && high) q += 1.5;
        if (s.b === 0) q += az < 6 ? 0.4 : -0.9;
        q += Math.min(margin, 0.5) * 0.7 - (s.t - g.t) * 0.28 - s.s * 0.008; if (az > 14.5) q -= 0.4;
        c.q = q; if (!best || q > best.q) best = c;
      }
      return best || late;
    }
    function replan(extra) {
      if (g.phase !== 'rally') return; predict();
      const p = P[1 - g.rally.last], r = g.rally, delay = (extra === undefined ? p.skill.react : 0) + (extra || 0); P[r.last].plan = null;
      // bola indo para fora: na sua vez ninguém avisa nem se mexe; o rival só deixa passar se enxergar
      if (!g.cai && (p.human || Math.random() < 0.3 + 0.5 * p.skill.brain + Math.min(0.4, (g.foraPor || 0) * 0.4))) { p.plan = null; return; }
      p.plan = evaluate(p, p.human ? 0 : delay); if (p.plan) p.plan.from = g.t + (p.human ? 0 : delay);
    }

    // ---------- Golpes ----------
    function strike(p, type, tx, depth, power, sd, passou = 0) {
      const d = -sgn(p.team), from = { x: B.x, y: B.y, z: B.z }, az = Math.abs(from.z), h = p.human, voleio = g.rally.bounces === 0;
      let shot = type, tz, v, clear = 0.25, kick = 1, top = 0, T = 0;
      if (type === 'smash' && from.y < 1.75) shot = 'drop';
      if (type === 'drive') shot = from.y > 1.95 ? 'smash' : voleio ? 'volley' : depth === 0 && power < 0.6 ? 'slice' : 'drive';
      const reves = (from.x - p.x) * d > 0 && shot !== 'smash' && shot !== 'lob';
      if (shot === 'drive') { tz = 8.1 + depth * 2.3 - (h ? (1 - power) * 1.6 : 0); v = lerp(h ? 15 : 17, 30, power); top = 0.25 + 0.4 * Math.min(1, power); }
      else if (shot === 'volley') { tz = 7 + depth * 2.8 - (h ? (1 - power) * 2 : 0); v = lerp(11, 22, power); clear = 0.12; top = -0.05; }
      else if (shot === 'slice') { tz = 8.6 + depth * 1.6; v = lerp(12, 17, power); top = -0.18; kick = 0.72; clear = 0.15; }
      else if (shot === 'lob') { tz = 9.4 + depth * 1.3 - (h ? (1 - power) * 2.4 : 0); T = lerp(1.7, 2.5, Math.min(1, power)); top = 0.12; }
      else if (shot === 'drop') { tz = 2.4 + depth * 0.8 + (h ? power - 0.4 : 0); v = 9.5; clear = 0.2; top = -0.1; kick = 0.72; }
      else { tz = 6.8 + depth * 2.4; v = lerp(20, 44, type === 'smash' ? power : power * 0.6); clear = 0.12; }
      if (reves) v *= 0.93;
      if (passou) tz += passou * 2;
      tx = clamp(tx, -3.7, 3.7) + gauss() * sd; tz = d * Math.max(1, tz + gauss() * sd * 1.2);
      if (!T) T = Math.hypot(tx - from.x, tz - from.z) / v;
      const s = solve(from, tx, tz, T, clear, top);
      B.vx = s.x; B.vz = s.z; B.vy = s.y + gauss() * sd * 0.45; B.kick = kick; B.top = top;
      p.swing = { t: g.t, type: shot, x: from.x, y: from.y, z: from.z, right: (from.x - p.x) * -d >= 0 };
      p.arm = null; g.shots++; g.landing = null;
      p.rede = az < 6.5 ? shot !== 'lob' : az < 9 && shot !== 'lob' && Math.random() < 0.25 + 0.5 * p.skill.brain;      // bola curta: sobe à rede
      if (shot === 'lob') P[1 - p.team].rede = false;
      g.rally = { last: p.team, lastPlayer: p.id, lastType: shot, bounces: 0, serve: false, peso: h && (shot === 'drive' || shot === 'volley') ? Math.max(0, power - 0.5) * 0.08 : 0, passou: passou > 0 };
      emit('hit', { id: p.id, type: shot, power, reves }); replan(shot === 'smash' ? 0.3 : undefined);
    }
    function aiShot(p) {
      const k = p.skill, o = P[1 - p.team], az = Math.abs(B.z), oNet = Math.abs(o.z) < 6, rnd = Math.random();
      const stretch = Math.max(0, Math.hypot(B.x - p.x, B.z - p.z) - 1.15), pace = Math.hypot(B.vx, B.vz), hard = 0.5 + stretch * 1.4 + pace * 0.045 + (B.y < 0.4 ? 0.4 : 0) + g.shots * 0.05;
      const sd = k.sd * (0.8 + stretch) + (Math.random() < k.miss * hard + Math.max(0, g.shots - 12) * 0.01 + (g.rally.peso || 0) ? 3 : 0);
      let type = 'drive', power = clamp(k.power + (Math.random() - 0.5) * 0.35, 0.05, 1), depth = 0.15 + Math.random() * 0.85;
      if (B.y > 1.95) type = az < 9 ? 'smash' : 'drive';
      else if (oNet && az > 6) type = rnd < 0.45 ? 'lob' : 'drive';
      else if (stretch > 0.35 && rnd < 0.5) { depth = 0; power = 0.4; }                       // esticado: slice para ganhar tempo
      else if (!oNet && az < 8.5 && Math.abs(o.z) > 11 && rnd < 0.18 * k.brain) type = 'smash';      // deixadinha
      else if (rnd < 0.1) { depth = 0; power = 0.45; }
      let tx = 0, bv = -9;
      for (let i = 0; i < 5; i++) { const c = (Math.random() * 2 - 1) * k.canto, val = Math.abs(o.x + o.vx * 0.3 - c) * k.brain + Math.random() * 2.5 * (1 - k.brain) + 0.3 * Math.random(); if (val > bv) { bv = val; tx = c; } }
      strike(p, type, tx, depth, power, sd);
    }
    function humanShot(p) {
      const a = p.arm, i = { x: p.input.x, z: p.input.z * sgn(p.team) }, stretch = Math.max(0, Math.hypot(B.x - p.x, B.z - p.z) - 1.25);
      const power = Math.min(a.c / CERTA[1], 1), passou = Math.max(0, a.c - CERTA[1]) / (1.12 - CERTA[1]);
      strike(p, a.type, i.x ? i.x * 3.35 : clamp(-B.x * 0.4, -1.2, 1.2), i.z < -0.3 ? 1 : i.z > 0.3 ? 0 : 0.55, power,
        lvl.mao * (0.75 + 0.4 * power) + passou * 0.6 + stretch * 0.5 + (a.late ? 0.15 : 0) + Math.max(0, g.shots - 14) * 0.012, passou);
    }
    const bolaSaque = p => ({ x: p.x + 0.28 * sgn(p.team), z: p.z - sgn(p.team) * 0.35 });
    function doServe(p, aim, power, sd, f) {      // f: a força da pessoa; sem ela, é o computador sacando
      const d = -sgn(p.team), side = g.serveSide, q = bolaSaque(p); B.x = q.x; B.z = q.z; B.y = 2.65;
      const tx = -side * clamp(2 + aim * 1.75, 0.25, 3.9) + gauss() * sd, tz = d * ((f === undefined ? 5.2 + Math.min(1, power) * 0.55 : f > 1 ? 5.85 + (f - 1) * 2 : lerp(2.9, 5.85, f)) + gauss() * sd), top = 0.3 - 0.15 * power;
      const s = solve(B, tx, tz, Math.hypot(tx - B.x, tz - B.z) / (f === undefined ? lerp(22, 50, power) : lerp(14, 50, Math.min(f, 1.1))), 0.08, top);
      B.vx = s.x; B.vy = s.y + gauss() * sd * 0.3; B.vz = s.z; B.kick = 1; B.top = top;
      p.swing = { t: g.t, type: 'serve', x: B.x, y: B.y, z: B.z, right: true }; g.shots = 1;
      g.rally = { last: p.team, lastPlayer: p.id, lastType: 'serve', bounces: 0, serve: true }; setPhase('rally');
      emit('hit', { id: p.id, type: 'serve', power, kmh: Math.round(Math.hypot(s.x, s.y, s.z) * 3.6) }); replan();
    }

    // ---------- Comandos ----------
    const TOSS = 0.5;      // do lançamento da bola até a batida do saque
    g.press = (type, id = 0) => {
      const p = P[id]; if (!p.human) return;
      if (g.phase === 'serve' && g.server === id) { if (g.toServe) return; g.charging = true; g.charge = 0; return; }
      if (g.phase === 'rally' && g.rally.last !== p.team) p.arm = { type, t0: g.t, held: true, c: 0 };
      else if (g.phase === 'rally') p.pre = { type, t: g.t };
    };
    g.release = (id = 0, c0) => {
      const p = P[id]; if (p.pre && !p.pre.solto) p.pre.solto = g.t;
      if (g.charging && g.phase === 'serve' && g.server === id) {
        g.charging = false; if (c0 !== undefined) g.charge = c0; const c = g.charge;
        g.toServe = { t: g.t + TOSS, id, power: Math.min(c, 1), f: forcaSaque(c), sd: (g.second ? 0.25 : 0.45) * (0.6 + 0.6 * Math.min(c, 1)) + Math.max(0, c - CERTA[1]) * 2 };
      }
      if (p.arm && p.arm.held) { p.arm.held = false; if (c0 !== undefined) p.arm.c = c0; }
    };
    g.cancela = (id = 0) => { const p = P[id]; p.arm = p.pre = null; if (g.server === id) { g.charging = false; g.charge = 0; } };

    // ---------- Movimento ----------
    function moveTo(p, x, z, k) { const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz), s = Math.min(p.speed * k, d * 7); anda(p, d > 0.02 ? dx / d * s : 0, d > 0.02 ? dz / d * s : 0); }
    function stepPlayer(p) {
      if (g.phase === 'ready' || g.phase === 'serve') return moveTo(p, p.spot.x, p.spot.z, 1);
      if (g.phase === 'dead' || g.phase === 'over') return anda(p, 0, 0);
      const i = p.input, n = Math.hypot(i.x, i.z), moving = n > 0.15, s = sgn(p.team);
      if (p.human) {
        if (moving && !(p.ajuda && p.arm && p.plan)) { p.manual = g.t + 0.18; const k = p.speed * (p.arm && p.arm.held ? 0.7 : 1) / Math.max(1, n); return anda(p, i.x * k, i.z * k); }
        if (!p.ajuda || g.t < p.manual || (g.rally.last !== p.team && !g.cai)) return anda(p, 0, 0);
      }
      if (p.plan && g.t >= p.plan.from) return moveTo(p, p.plan.sx, p.plan.sz, 1);
      if (p.plan) return anda(p, p.vx * 0.9, p.vz * 0.9);
      const o = P[1 - p.team];
      moveTo(p, p.rede ? clamp(B.x * 0.35, -2, 2) : clamp((g.landing ? -g.landing.x : -o.x) * 0.12, -0.8, 0.8), s * (p.rede ? 3.2 : 12.7), 0.85);
    }
    function tryHit(p) {
      if (g.phase !== 'rally' || g.rally.last === p.team || B.z * sgn(p.team) < 0.05 || (g.rally.serve && g.rally.bounces === 0)) return;
      const dist = Math.hypot(B.x - p.x, B.z - p.z), pl = p.plan;
      if (p.human) {
        if (!p.arm) return;
        if (dist > 1.9 || B.y > 2.9) { p.arm.d = undefined; return; }
        // vai cair fora ou quicar de novo, e está ao alcance: bate antes
        if (g.path.length && g.t >= g.path[g.path.length - 1].t - 3 * DT) return humanShot(p);
        if (pl && pl.margin >= 0 && g.t < pl.t - DT && Math.hypot(pl.x - p.x, pl.z - p.z) < 1.7) return;
        const hy = p.arm.type === 'smash' && B.y > 1.8 ? 2.4 : 1, d3 = Math.hypot(dist - (hy > 2 ? 0.5 : 0.95), (B.y - hy) * 0.7), prev = p.arm.d; p.arm.d = d3;
        if (g.t - p.arm.t0 < 0.05) p.arm.late = true;
        if (d3 < 0.25 || (prev !== undefined && d3 > prev)) humanShot(p);
      } else if (pl && g.t >= pl.t - DT / 2) {
        if (dist < 1.75 && B.y < 2.95) aiShot(p); else if (g.t > pl.t + 0.15) p.plan = evaluate(p, 0) ? Object.assign(evaluate(p, 0), { from: g.t }) : null;
      }
    }

    g.step = () => {
      g.t += DT; g.phaseT += DT; const s = P[g.server];
      if (g.phase === 'ready' || g.phase === 'serve') {
        const q = bolaSaque(s), quica = (g.phaseT * 1.6) % 1, a = g.toServe ? 1 - (g.toServe.t - g.t) / TOSS : 0; B.x = q.x; B.z = q.z;
        B.y = g.toServe ? 1.15 + 1.5 * (1 - (1 - a) * (1 - a)) : g.charging ? 1.15 : 0.12 + 0.9 * Math.abs(1 - 2 * quica) ** 0.7;
        if (g.phase === 'ready' && g.phaseT > 0.7 && (g.phaseT > 4 || P.every(p => Math.hypot(p.x - p.spot.x, p.z - p.spot.z) < 0.25))) { setPhase('serve'); emit('serve', { human: s.human }); }
      }
      if (g.phase === 'serve') {
        if (g.toServe) { const q = g.toServe; if (g.t >= q.t) { g.toServe = null; doServe(s, q.aim === undefined ? clamp(s.input.x * -g.serveSide, -1, 1) : q.aim, q.power, q.sd, q.f); } }      // a mira vale até a hora da batida
        else if (s.human) { if (g.charging) g.charge = Math.min(1.12, g.charge + DT * 0.95); }
        else if (g.phaseT > g.aiServeAt) { const k = s.skill; g.toServe = { t: g.t + TOSS, aim: [-0.9, -0.85, 0, 0.85, 0.9][Math.floor(Math.random() * 5)] * (0.5 + 0.5 * k.brain), power: clamp(k.power + (Math.random() - 0.5) * 0.25, 0.05, 1) * (g.second ? 0.55 : 1), sd: g.second ? k.sd * 0.55 : k.sd * 0.8 + 0.6 }; }
      }
      if (g.phase === 'rally') {
        for (const h of P) if (h.human && g.rally.last !== h.team) {
          const q = h.pre; if (q && !h.arm && (q.solto ? g.t - q.solto < 0.6 : g.t - q.t < 1.2)) h.arm = { type: q.type, t0: g.t, held: !q.solto, c: q.solto ? Math.min(1.12, (q.solto - q.t) * 1.3) : 0 };
          h.pre = null; if (h.arm && h.arm.held) h.arm.c = Math.min(1.12, h.arm.c + DT * 1.3);
          if (g.t > h.replan && h.plan) { h.replan = g.t + 0.1; predict(); const e = g.cai ? evaluate(h, 0) : null; if (!g.cai) h.plan = null; else if (e && h.plan.t > g.t) { e.from = 0; h.plan = e; } }
        }
        for (const p of P) { tryHit(p); if (g.phase !== 'rally') break; }
      }
      P.forEach(stepPlayer);
      if (g.phase === 'rally' || g.phase === 'dead' || g.phase === 'over') stepBall(B, onBall, 1);
      if (g.phase === 'dead' && g.phaseT > (g.result === 'second' || g.result === 'let' ? 1.3 : g.result === 'match' ? 3 : 1.8)) {
        if (m.winner >= 0) { setPhase('over'); emit('over', { winner: m.winner }); } else startPoint(g.result === 'second' || (g.result === 'let' && g.second));
      }
    };
    startPoint(false); return g;
  }
  root.Tenis = { anda, PIQUE, CORRE, PISOS, CATS, CERTA, catIndex, createGame, newMatch, addPoint, server, pointLabels, solve, stepBall, DT, W, WD, L, SL, FX, FZ, netH };
  if (typeof module !== 'undefined') module.exports = root.Tenis;
})(typeof window !== 'undefined' ? window : globalThis);
