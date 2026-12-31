// Simulação do beach tennis (duplas): física da bola, regras, placar e jogadores do computador.
// Não desenha nada, então roda igual no navegador e no Node.
// Eixos em metros: x = largura, y = altura, z = comprimento, rede em z = 0. Time 0 em z > 0 (perto da câmera), time 1 em z < 0.
// A bola não quica: tocou na areia, acabou o ponto.
(function (root) {
  const W = 4, L = 8, REDE = 1.7, G = 9.81, R = 0.033, DRAG = 0.03, DT = 1 / 120, AX = 7, AZ = 11.5;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, sgn = t => (t ? -1 : 1);
  const netH = () => REDE, CERTA = [0.69, 0.88], CORRE = 4.7;      // CERTA: a marca amarela da barra. CORRE: velocidade da pessoa na areia (m/s)
  const CATS = [
    { id: 'sexta', nome: 'Sexta', speed: 3.2, react: 0.34, sd: 0.62, power: 0.15, brain: 0.2, miss: 0.13, canto: 2.2, mao: 0.24 },
    { id: 'quinta', nome: 'Quinta', speed: 3.5, react: 0.29, sd: 0.53, power: 0.32, brain: 0.4, miss: 0.1, canto: 2.6, mao: 0.28 },
    { id: 'quarta', nome: 'Quarta', speed: 3.8, react: 0.24, sd: 0.45, power: 0.5, brain: 0.6, miss: 0.075, canto: 2.9, mao: 0.32 },
    { id: 'terceira', nome: 'Terceira', speed: 3.95, react: 0.21, sd: 0.38, power: 0.67, brain: 0.78, miss: 0.052, canto: 3.1, mao: 0.36 },
    { id: 'segunda', nome: 'Segunda', speed: 4.1, react: 0.18, sd: 0.31, power: 0.84, brain: 0.92, miss: 0.035, canto: 3.3, mao: 0.41 },
    { id: 'primeira', nome: 'Primeira', speed: 4.25, react: 0.15, sd: 0.25, power: 1, brain: 1, miss: 0.02, canto: 3.5, mao: 0.46 }
  ];
  // Saque da pessoa: a força manda no comprimento. 0 = toque rápido, curto; 1 = fim da marca amarela, fundo; acima de 1 = passou da marca, e a bola foge para fora.
  const forcaSaque = c => (c <= CERTA[1] ? c / CERTA[1] : 1 + (c - CERTA[1]) / (1.12 - CERTA[1]));
  const catIndex = id => Math.max(0, CATS.findIndex(c => c.id === id));
  const LENGTHS = { rapida: { games: 3, sets: 1 }, set: { games: 6, sets: 1 }, completa: { games: 6, sets: 2 } };

  // ---------- Bola ----------
  // b.wx e b.wz: empurrão do vento (m/s²), só enquanto a bola está no ar
  function stepBall(b, ev) {
    const pz = b.z, py = b.y, k = 1 - DRAG * Math.hypot(b.vx, b.vy, b.vz) * DT, voa = b.y > R + 0.02;
    b.vx = b.vx * k + (voa ? (b.wx || 0) * DT : 0); b.vz = b.vz * k + (voa ? (b.wz || 0) * DT : 0); b.vy = b.vy * k - G * DT;
    b.x += b.vx * DT; b.y += b.vy * DT; b.z += b.vz * DT;
    if (pz * b.z <= 0 && pz !== b.z && Math.abs(b.x) < W + 0.5) {
      const y = py + (b.y - py) * (pz / (pz - b.z)), h = REDE + R;
      if (y < h && y > 0.75) {      // a rede não vai até o chão
        if (y > h - 0.07) { b.vz *= 0.5; b.vx *= 0.7; b.vy = Math.abs(b.vy) * 0.25 + 0.9; b.y = h + 0.01; if (b.z === 0) b.z = 0.001 * Math.sign(b.vz); ev('cord'); }
        else { b.z = (Math.sign(pz) || 1) * 0.06; b.vz *= -0.1; b.vx *= 0.3; b.vy *= 0.4; ev('net'); }
      }
    }
    if (b.y < R && b.vy < 0) { b.y = R; b.vy = b.vy < -2 ? -b.vy * 0.13 : 0; b.vx *= 0.25; b.vz *= 0.25; ev('floor'); }
  }

  // Acha a velocidade que leva a bola de p até (tx, tz) na areia, passando por cima da rede com folga clear.
  function solve(p, tx, tz, T, clear) {
    let v = null;
    for (let tries = 0; tries < 26; tries++, T *= 1.06) {
      v = { x: (tx - p.x) / T, y: (R - p.y + 0.5 * G * T * T) / T, z: (tz - p.z) / T };
      let yNet = 9; const n = Math.max(1, Math.round(T / DT));
      for (let it = 0; it < 5; it++) {
        let x = p.x, y = p.y, z = p.z, vx = v.x, vy = v.y, vz = v.z; yNet = 9;
        for (let i = 0; i < n; i++) {
          const k = 1 - DRAG * Math.hypot(vx, vy, vz) * DT, oz = z, oy = y;
          vx *= k; vz *= k; vy = vy * k - G * DT; x += vx * DT; y += vy * DT; z += vz * DT;
          if (oz * z <= 0 && oz !== z) yNet = oy + (y - oy) * (oz / (oz - z));
        }
        v.x += (tx - x) / T; v.y += (R - y) / T; v.z += (tz - z) / T;
      }
      if (yNet > REDE + 0.04 + clear) break;
    }
    return Object.assign(v, { T });
  }

  // Anda um passo: na areia demora mais para arrancar e para parar
  function anda(p, vx, vz) {
    const a = 1 - Math.exp(-8 * DT), s = sgn(p.team);
    p.vx += (vx - p.vx) * a; p.vz += (vz - p.vz) * a;
    p.x = clamp(p.x + p.vx * DT, -AX, AX); p.z = s * clamp((p.z + p.vz * DT) * s, 0.7, AZ);
  }

  // ---------- Placar ----------
  function newMatch(cfg) {
    const len = LENGTHS[cfg.length] || LENGTHS.rapida;
    return { pts: [0, 0], games: [0, 0], sets: [0, 0], history: [], tb: false, tbStart: 0, order: [0, 2, 1, 3], turn: 0, toGames: len.games, toSets: len.sets,
      golden: true,      // no beach tennis o 40 a 40 é sempre decidido em um ponto
      winner: -1, stats: { winners: [0, 0], errors: [0, 0], points: [0, 0], aces: [0, 0], longest: 0 } };
  }
  const server = m => {
    if (!m.tb) return m.order[m.turn % 4];
    return m.order[(m.tbStart + Math.floor((m.pts[0] + m.pts[1] + 1) / 2)) % 4];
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
  // cfg: {level, length, side:'direita'|'esquerda', vento, assist, demo}
  function createGame(cfg, emit, savedMatch) {
    emit = emit || (() => {});
    const m = savedMatch || newMatch(cfg), cat = catIndex(cfg.level), lvl = CATS[cat], mate = CATS[cfg.online === 'rival' ? cat : Math.max(2, cat)], outro = cfg.online === 'dupla' ? 1 : cfg.online === 'rival' ? 2 : -1, lado = cfg.side === 'esquerda' ? -1 : 1;      // Nico joga na Quarta, ou na sua categoria se for mais alta
    const mk = (id, home, skill, human) => ({ id, team: id >> 1, home, lane: home, skill, human, x: home * 2, z: sgn(id >> 1) * 5, vx: 0, vz: 0, plan: null, swing: null, arm: null, pre: null, manual: 0, replan: 0,
      input: { x: 0, z: 0 }, ajuda: !!(id === outro ? cfg.assist2 : cfg.assist), speed: human ? CORRE : skill.speed, forte: id === 3 ? 1.5 : id === 2 ? 0.7 : 1 });      // Téo ataca mais; Lia coloca mais (curta e lob)
    const g = { m, cfg, t: 0, phase: 'ready', phaseT: 0, second: false, vento: { x: 0, z: 0, f: 0 }, ball: { x: 0, y: 1, z: 7, vx: 0, vy: 0, vz: 0, wx: 0, wz: 0 },
      players: [mk(0, lado, mate, !cfg.demo), mk(1, -lado, mate, outro === 1), mk(2, -1, lvl, outro === 2), mk(3, 1, lvl, false)],
      rally: null, attack: [false, false], input: null, charge: 0, charging: false, server: 0, path: [], landing: null, queda: null, shots: 0 };
    const P = g.players, B = g.ball; g.input = P[0].input;
    const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) * 1.15, setPhase = p => { g.phase = p; g.phaseT = 0; };
    let ang = Math.random() * 6.283;
    function sopra() {      // o vento muda um pouco a cada game
      const f = cfg.vento === 'forte' ? 1.5 + Math.random() * 0.7 : cfg.vento === 'leve' ? 0.6 + Math.random() * 0.5 : 0; ang += (Math.random() - 0.5) * 1.2;
      g.vento = { x: Math.cos(ang) * f, z: Math.sin(ang) * f, f }; B.wx = g.vento.x; B.wz = g.vento.z;
    }

    function startPoint() {
      g.server = server(m); const s = P[g.server], side = sgn(s.team) * ((m.pts[0] + m.pts[1]) % 2 === 0 ? 1 : -1); g.serveSide = side;
      P.forEach(p => { p.plan = p.arm = p.pre = null; p.lane = p.home; const d = sgn(p.team); p.spot = p.team === s.team ? { x: p.lane * 2, z: d * 3.4 } : { x: p.lane * 2, z: d * 5.4 }; });
      s.lane = side; P[s.id ^ 1].lane = -side; s.spot = { x: side * 1.4, z: sgn(s.team) * (L + 0.35) }; P[s.id ^ 1].spot.x = -side * 2;
      g.rally = null; g.toServe = null; g.fest = -1; g.landing = null; g.path = []; g.charge = 0; g.charging = false; g.shots = 0; g.attack = [s.team === 0, s.team === 1];
      B.vx = B.vy = B.vz = 0; g.aiServeAt = 1.3 + Math.random() * 0.6; setPhase('ready'); emit('newpoint', { server: g.server, second: false });
    }
    function endRally(winner, why, kind) {
      if (g.phase !== 'rally') return;
      m.stats.longest = Math.max(m.stats.longest, g.shots); if (why === 'Ace!') m.stats.aces[winner]++;
      m.stats[kind === 'winner' ? 'winners' : 'errors'][kind === 'winner' ? winner : 1 - winner]++;
      const res = addPoint(m, winner); g.result = res; g.landing = null; g.fest = res === 'match' ? winner : -1; if (res !== 'point') sopra();
      P.forEach(p => { p.plan = p.arm = p.pre = null; }); setPhase('dead');
      emit('point', { winner, why, kind, res, shots: g.shots, passou: !!g.rally.passou && why === 'Fora' });
    }
    const FIM = { serve: 'Ace!', smash: 'Smash vencedor', curta: 'Curta vencedora', lob: 'Lob vencedor', gancho: 'Gancho vencedor' };
    function onBall(type, d) {
      emit('ball', { type, d }); if (g.phase !== 'rally') return;
      const r = g.rally, side = B.z > 0 ? 0 : 1;
      if (type === 'net') { r.net = true; return replanAll(0); }
      if (type === 'cord') return replanAll(0.08);      // tocou na rede e passou: segue o jogo, até no saque
      if (side === r.last) return endRally(1 - r.last, r.net ? (r.serve ? 'Saque na rede' : 'Na rede') : 'Não passou', 'error');
      if (Math.abs(B.x) > W + R || Math.abs(B.z) > L + R) return endRally(1 - r.last, r.serve ? 'Saque fora' : 'Fora', 'error');
      endRally(r.last, FIM[r.lastType] || 'Bola na areia', 'winner');
    }
    // Trajetória futura, até a areia
    function predict() {
      const b = Object.assign({}, B), out = []; let stop = false, land = null;
      for (let i = 0; i < 540 && !stop; i++) {
        stepBall(b, t => { if (t === 'floor') { stop = true; land = { x: b.x, z: b.z }; } });
        if (i % 2 === 0 && !stop) out.push({ t: g.t + (i + 1) * DT, x: b.x, y: b.y, z: b.z, b: 0, s: Math.hypot(b.vx, b.vz) });
      }
      g.path = out; if (land) g.landing = land;
      g.foraPor = land ? Math.max(Math.abs(land.x) - W, Math.abs(land.z) - L) : -1; g.cai = !!land && (land.z > 0 ? 0 : 1) !== g.rally.last && g.foraPor <= R;
    }
    function evaluate(p, delay) {
      const d = sgn(p.team), alto = p.arm && p.arm.type === 'smash'; let best = null, late = null;
      for (const s of g.path) {
        if (s.z * d < 0.25 || s.y < 0.3 || s.y > 2.75) continue;
        const high = s.y > 1.75, bh = (p.x >= s.x) === (p.team === 0), gap = bh ? 0.55 : 0.7, ox = high ? -0.3 * d : p.x >= s.x ? gap : -gap;
        const sx = clamp(s.x + ox, -AX + 0.2, AX - 0.2), sz = d * clamp(s.z * d + 0.3, 0.8, AZ - 0.2);
        const margin = s.t - g.t - delay - Math.max(0, Math.hypot(sx - p.x, sz - p.z) - 0.45) / p.speed - 0.1, c = { t: s.t, x: s.x, y: s.y, z: s.z, sx, sz, b: 0, margin };
        if (margin < 0) { if (!late || margin > late.margin) late = c; continue; }
        let q = high ? 0.7 - Math.abs(s.y - 2.35) * 0.8 : -Math.abs(s.y - 1.35) * 0.8; if (alto && high) q += 1.2;
        q += Math.min(margin, 0.5) * 0.7 - (s.t - g.t) * 0.25 - Math.max(0, Math.abs(s.z) - 4) * 0.06; c.q = q; if (!best || q > best.q) best = c;
      }
      if (best) return best; if (late) late.q = -5 + late.margin * 4; return late;
    }
    function assign(team, delay) {
      const two = P.filter(p => p.team === team), k = two[0].skill;
      // bola indo para fora: na sua dupla ninguém avisa nem se mexe por você; os rivais só deixam passar se enxergarem
      if (!g.cai && (two.some(p => p.human) || g.rally.net || Math.random() < 0.25 + 0.45 * k.brain + Math.min(0.4, g.foraPor * 0.5))) return two.forEach(p => { p.plan = null; });
      const e = two.map(p => evaluate(p, delay)), v = two.map((p, i) => (e[i] ? e[i].q + (e[i].x * p.lane > -0.2 ? 0.7 : 0) - (p.id === g.rally.lastPlayer ? 9 : 0) : -99)), w = v[0] >= v[1] ? 0 : 1;
      two.forEach((p, i) => { p.plan = i === w || two.every(q => q.human) ? e[i] : null; if (p.plan) { p.plan.from = g.t + (p.human ? 0 : delay); p.plan.sua = i === w; } });
    }
    function replanAll(extra) {
      if (g.phase !== 'rally') return; predict(); const team = 1 - g.rally.last;
      P.forEach(p => { if (p.team !== team) p.plan = null; }); assign(team, (team ? lvl : mate).react * (extra === undefined ? 1 : 0) + (extra || 0));
    }

    // ---------- Golpes ----------
    function strike(p, type, tx, depth, power, sd, passou = 0) {
      const d = -sgn(p.team), from = { x: B.x, y: B.y, z: B.z }, az = Math.abs(from.z), h = p.human, alto = from.y > 1.75, esq = (from.x - p.x) * d > 0.05;
      let shot = type, tz, v, clear = 0.12, T = 0;
      if (type === 'smash' && !alto) shot = 'curta';
      if (type === 'drive') shot = alto ? (esq || az > 6.2 ? 'gancho' : 'ataque') : h && depth === 0 && power < 0.6 ? 'curta' : 'drive';
      if (shot === 'drive') { tz = 5.3 + depth * 1.7 - (h ? (1 - power) * 1.2 : 0); v = lerp(h ? 8.5 : 9.5, 14.5, power); if (esq) v *= 0.93; }
      else if (shot === 'ataque') { tz = 4.8 + depth * 2.1; v = lerp(11.5, 22, power); clear = 0.09; }
      else if (shot === 'gancho') { tz = 5.2 + depth * 1.8; v = lerp(10, 17, power); clear = 0.16; }      // por cima da cabeça, com a bola do lado esquerdo ou no fundo
      else if (shot === 'lob') { tz = 6.3 + depth * 0.9 - (h ? (1 - power) * 2 : 0); T = lerp(1.35, 2.05, Math.min(1, power)); }
      else if (shot === 'curta') { tz = 1.7 + depth * 0.7 + (h ? (power - 0.4) * 0.8 : 0); v = 7; clear = 0.14; }
      else { tz = 4 + depth * 2.6; v = lerp(16, 34, power); clear = 0.06; }
      if (passou) tz += passou * 1.6;
      tx = clamp(tx, -3.6, 3.6); if (!T) T = Math.hypot(tx - from.x, d * tz - from.z) / v;
      const ideal = solve(from, tx, d * tz, T, clear), sabe = h ? 0.35 : 0.3 + 0.6 * p.skill.brain, f = 0.5 * ideal.T * ideal.T * sabe;      // quem bate corrige parte do vento
      tx += gauss() * sd - B.wx * f; tz = d * Math.max(0.9, tz + gauss() * sd * 1.15) - B.wz * f;
      const s = solve(from, tx, tz, ideal.T, clear);
      B.vx = s.x; B.vz = s.z; B.vy = s.y + gauss() * sd * 0.55;
      p.swing = { t: g.t, type: shot, x: from.x, y: from.y, z: from.z, right: (from.x - p.x) * -d >= 0 };
      p.arm = null; P[p.id ^ 1].arm = null; g.shots++; g.landing = null;
      g.attack[p.team] = alto || az < 4.5 || shot === 'lob'; if (shot === 'lob' || shot === 'smash') g.attack[1 - p.team] = false;
      g.rally = { last: p.team, lastPlayer: p.id, lastType: shot, bounces: 0, serve: false, peso: h && alto ? Math.max(0, power - 0.4) * 0.09 : 0, passou: passou > 0 };
      emit('hit', { id: p.id, type: shot, power, reves: esq }); replanAll(shot === 'smash' ? lvl.react + 0.06 : undefined);
    }
    function aiShot(p) {
      const k = p.skill, opp = P.filter(o => o.team !== p.team), az = Math.abs(B.z), rnd = Math.random(), fundo = opp.every(o => Math.abs(o.z) > 3.9), rede = opp.every(o => Math.abs(o.z) < 4.2);
      const stretch = Math.max(0, Math.hypot(B.x - p.x, B.z - p.z) - 0.95), pace = Math.hypot(B.vx, B.vz), hard = 0.6 + stretch * 1.5 + pace * 0.125 + (B.y < 0.7 ? 0.7 : 0) + g.shots * 0.08;
      const sd = k.sd * (0.85 + stretch) + (Math.random() < k.miss * hard + Math.max(0, g.shots - 14) * 0.012 + (g.rally.peso || 0) ? 2.6 : 0);
      let type = 'drive', power = clamp(k.power + (Math.random() - 0.5) * 0.35, 0.05, 1), depth = Math.random();
      if (B.y > 1.75) type = az < 4.8 && rnd < (0.35 + k.power * 0.45) * p.forte ? 'smash' : fundo && rnd > 1 - 0.3 * k.brain / p.forte ? 'curta' : 'drive';
      else if (rede && rnd < 0.45) type = 'lob';
      else if (fundo && B.y > 1 && rnd > 1 - 0.3 * (0.4 + k.brain) / p.forte) type = 'curta';
      else if (B.y < 0.9 && rnd < 0.6) type = 'lob';
      let tx = 0, bv = -9;
      for (let i = 0; i < 5; i++) { const c = (Math.random() * 2 - 1) * k.canto, val = Math.min(...opp.map(o => Math.abs(o.x - c))) * k.brain + Math.random() * 2 * (1 - k.brain) + 0.3 * Math.random(); if (val > bv) { bv = val; tx = c; } }
      strike(p, type, tx, depth, power, sd);
    }
    function humanShot(p) {
      const a = p.arm, i = { x: p.input.x, z: p.input.z * sgn(p.team) }, stretch = Math.max(0, Math.hypot(B.x - p.x, B.z - p.z) - 1.05), power = Math.min(a.c / CERTA[1], 1), passou = Math.max(0, a.c - CERTA[1]) / (1.12 - CERTA[1]);
      strike(p, a.type, i.x ? i.x * 3.3 : clamp(-B.x * 0.4, -1.3, 1.3), i.z < -0.3 ? 1 : i.z > 0.3 ? 0 : 0.55, power, lvl.mao * (0.8 + 0.35 * power) + passou * 0.5 + stretch * 0.45 + (a.late ? 0.15 : 0) + Math.max(0, g.shots - 14) * 0.012, passou);
    }
    const bolaSaque = p => ({ x: p.x + 0.28 * sgn(p.team), z: p.z - sgn(p.team) * 0.35 });
    function doServe(p, aim, power, sd, forca) {      // forca: a da pessoa; sem ela, é o computador sacando. Vale sacar em qualquer ponto da quadra dos rivais
      const d = -sgn(p.team), q = bolaSaque(p); B.x = q.x; B.z = q.z; B.y = 2.55;
      const f = p.human ? 0.25 : 0.25 + 0.3 * p.skill.brain, tx = aim * 3.3 + gauss() * sd - B.wx * f * 0.6, tz = d * ((forca === undefined ? 5.6 + Math.min(1, power) * 1.2 : forca > 1 ? 7.2 + (forca - 1) * 2.4 : lerp(2.4, 7.2, forca)) + gauss() * sd) - B.wz * f * 0.6;
      const s = solve(B, tx, tz, Math.hypot(tx - B.x, tz - B.z) / (forca === undefined ? lerp(13, 25, power) : lerp(9, 25, Math.min(forca, 1.1))), 0.1); B.vx = s.x; B.vy = s.y + gauss() * sd * 0.4; B.vz = s.z;
      p.swing = { t: g.t, type: 'serve', x: B.x, y: B.y, z: B.z, right: true }; g.shots = 1;
      g.rally = { last: p.team, lastPlayer: p.id, lastType: 'serve', bounces: 0, serve: true }; setPhase('rally');
      emit('hit', { id: p.id, type: 'serve', power, kmh: Math.round(Math.hypot(s.x, s.y, s.z) * 3.6) }); replanAll();
    }

    // ---------- Comandos ----------
    const TOSS = 0.5;
    g.press = (type, id = 0) => {
      const p = P[id]; if (!p.human) return;
      if (g.phase === 'serve' && g.server === id) { if (g.toServe) return; g.charging = true; g.charge = 0; return; }
      if (g.phase === 'rally' && g.rally.last !== p.team) p.arm = { type, t0: g.t, held: true, c: 0 }; else if (g.phase === 'rally') p.pre = { type, t: g.t };
    };
    g.release = (id = 0, c0) => {      // c0: a força medida no aparelho da outra pessoa
      const p = P[id]; if (p.pre && !p.pre.solto) p.pre.solto = g.t;
      if (g.charging && g.phase === 'serve' && g.server === id) { g.charging = false; if (c0 !== undefined) g.charge = c0; const c = g.charge; g.toServe = { t: g.t + TOSS, power: Math.min(c, 1), f: forcaSaque(c), sd: 0.32 * (0.6 + 0.6 * Math.min(c, 1)) + Math.max(0, c - CERTA[1]) * 2 }; }
      if (p.arm && p.arm.held) { p.arm.held = false; if (c0 !== undefined) p.arm.c = c0; }
    };
    g.cancela = (id = 0) => { const p = P[id]; p.arm = p.pre = null; if (g.server === id) { g.charging = false; g.charge = 0; } };

    // ---------- Movimento ----------
    function moveTo(p, x, z, k) { const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz), s = Math.min(p.speed * k, d * 6); anda(p, d > 0.02 ? dx / d * s : 0, d > 0.02 ? dz / d * s : 0); }
    function stepPlayer(p) {
      if (g.phase === 'ready' || g.phase === 'serve') return moveTo(p, p.spot.x, p.spot.z, 1);
      if (g.phase === 'dead' || g.phase === 'over') return anda(p, 0, 0);
      const i = p.input, n = Math.hypot(i.x, i.z), moving = n > 0.15;
      if (p.human) {
        if (moving && !(p.ajuda && p.arm && p.plan)) { p.manual = g.t + 0.18; const k = p.speed * (p.arm && p.arm.held ? 0.72 : 1) / Math.max(1, n); return anda(p, i.x * k, i.z * k); }
        if (!p.ajuda || g.t < p.manual || (g.rally.last !== p.team && !g.cai)) return anda(p, 0, 0);
      }
      if (p.plan && g.t >= p.plan.from) return moveTo(p, p.plan.sx, p.plan.sz, 1);
      if (p.plan) return anda(p, p.vx * 0.9, p.vz * 0.9);
      moveTo(p, clamp(p.lane * 1.9 + B.x * 0.18, -3.4, 3.4), sgn(p.team) * (g.attack[p.team] ? 3.3 : 5.3), 0.85);
    }
    const canHit = p => g.phase === 'rally' && g.rally.last !== p.team && B.z * sgn(p.team) > 0.05;
    function tryHit(p) {
      if (!canHit(p)) return; const dist = Math.hypot(B.x - p.x, B.z - p.z), pl = p.plan;
      if (p.human) {
        if (!p.arm) return; if (dist > 1.65 || B.y > 2.9) { p.arm.d = undefined; return; }
        if (g.path.length && g.t >= g.path[g.path.length - 1].t - 5 * DT) return humanShot(p);      // última chance antes da areia
        if (pl && pl.margin >= 0 && g.t < pl.t - DT && Math.hypot(pl.x - p.x, pl.z - p.z) < 1.5) return;
        const hy = p.arm.type === 'smash' && B.y > 1.7 ? 2.3 : 1.4, d3 = Math.hypot(dist - (hy > 2 ? 0.45 : 0.75), (B.y - hy) * 0.6), prev = p.arm.d; p.arm.d = d3;
        if (g.t - p.arm.t0 < 0.05) p.arm.late = true;
        if (d3 < 0.25 || (prev !== undefined && d3 > prev)) humanShot(p);
      } else if (pl && g.t >= pl.t - DT / 2) {
        if (dist < 1.5 && B.y < 2.95) aiShot(p); else if (g.t > pl.t + 0.1) { const e = evaluate(p, 0); p.plan = e ? Object.assign(e, { from: g.t }) : null; }
      }
    }

    g.step = () => {
      g.t += DT; g.phaseT += DT; const s = P[g.server];
      if (g.phase === 'ready' || g.phase === 'serve') {
        const q = bolaSaque(s), a = g.toServe ? 1 - (g.toServe.t - g.t) / TOSS : 0; B.x = q.x; B.z = q.z; B.y = g.toServe ? 1.15 + 1.4 * (1 - (1 - a) * (1 - a)) : 1.12;
        if (g.phase === 'ready' && g.phaseT > 0.7 && (g.phaseT > 4 || P.every(p => Math.hypot(p.x - p.spot.x, p.z - p.spot.z) < 0.25))) { setPhase('serve'); emit('serve', { human: s.human }); }
      }
      if (g.phase === 'serve') {
        if (g.toServe) { const q = g.toServe; if (g.t >= q.t) { g.toServe = null; doServe(s, q.aim === undefined ? clamp(s.input.x, -1, 1) : q.aim, q.power, q.sd, q.f); } }      // a mira vale até a hora da batida
        else if (s.human) { if (g.charging) g.charge = Math.min(1.12, g.charge + DT * 0.95); }
        else if (g.phaseT > g.aiServeAt) { const k = s.skill; g.toServe = { t: g.t + TOSS, aim: [-0.9, -0.5, 0, 0.5, 0.9][Math.floor(Math.random() * 5)], power: clamp(k.power + (Math.random() - 0.5) * 0.25, 0.05, 1), sd: k.sd * 0.75 }; }
      }
      if (g.phase === 'rally') {
        for (const h of P) if (h.human && g.rally.last !== h.team) {
          const q = h.pre; if (q && !h.arm && (q.solto ? g.t - q.solto < 0.6 : g.t - q.t < 1.2)) h.arm = { type: q.type, t0: g.t, held: !q.solto, c: q.solto ? Math.min(1.12, (q.solto - q.t) * 1.3) : 0 };
          h.pre = null; if (h.arm && h.arm.held) h.arm.c = Math.min(1.12, h.arm.c + DT * 1.3);
          if (g.t > h.replan && h.plan) { h.replan = g.t + 0.1; predict(); const e = g.cai ? evaluate(h, 0) : null; if (!g.cai) h.plan = null; else if (e && h.plan.t > g.t) { e.from = 0; e.sua = h.plan.sua; h.plan = e; } }
        }
        for (const p of P) { tryHit(p); if (g.phase !== 'rally') break; }
      }
      P.forEach(stepPlayer);
      if (g.phase === 'rally' || g.phase === 'dead' || g.phase === 'over') stepBall(B, onBall);
      if (g.phase === 'dead' && g.phaseT > (g.result === 'match' ? 3 : 1.8)) { if (m.winner >= 0) { setPhase('over'); emit('over', { winner: m.winner }); } else startPoint(); }
    };
    sopra(); startPoint(); return g;
  }
  root.Beach = { anda, CORRE, CATS, CERTA, catIndex, createGame, newMatch, addPoint, server, pointLabels, solve, stepBall, DT, W, L, REDE, netH };
  if (typeof module !== 'undefined') module.exports = root.Beach;
})(typeof window !== 'undefined' ? window : globalThis);
