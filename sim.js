// Simulação do jogo: física da bola, regras do padel, placar e jogadores do computador.
// Não desenha nada, então roda igual no navegador e no Node (ver teste.js).
// Eixos em metros: x = largura (-5..5), y = altura, z = comprimento (-10..10), rede em z = 0.
// Time 0 joga em z > 0 (perto da câmera); time 1 em z < 0.
(function (root) {
  const W = 5, L = 10, SL = 6.95, G = 9.81, R = 0.033, DRAG = 0.018, DT = 1 / 120;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const netH = x => 0.88 + 0.04 * Math.min(1, Math.abs(x) / W);
  const sideTop = z => (Math.abs(z) > 8 ? 4 : 3);
  const BACK_TOP = 4, PORTA = 1.1;      // PORTA: abertura ao lado da rede, em cada meia quadra (o regulamento da FIP permite de 0,72 a 1,10 m)
  const sideGlass = (z, y) => { const a = Math.abs(z); return a > 8 ? y < 3 : a > 6 ? y < 2 : false; };

  const PIQUE = 1.45;              // quanto se corre a mais atrás de uma bola que sai da quadra
  const CERTA = [0.69, 0.88];      // a marca amarela da barra: força cheia sem perder a mira (vale para o saque e para os golpes)
  // Saque da pessoa: a força manda no comprimento. 0 = toque rápido, curto; 1 = fim da marca amarela, fundo; acima de 1 = passou da marca, e a bola foge para fora.
  const forcaSaque = c => (c <= CERTA[1] ? c / CERTA[1] : 1 + (c - CERTA[1]) / (1.12 - CERTA[1]));
  // Categorias, da mais fácil para a mais difícil. speed = corrida (m/s), react = demora para reagir (s),
  // sd = imprecisão, power = força, brain = escolha do lado vazio, miss = chance de errar feio,
  // canto = o quanto abre a bola, mao = imprecisão da pessoa (a pressão aumenta com a categoria)
  const CATS = [
    { id: 'sexta', nome: 'Sexta', speed: 3.3, react: 0.38, sd: 0.75, power: 0.25, brain: 0.25, miss: 0.25, canto: 3.2, mao: 0.24 },
    { id: 'quinta', nome: 'Quinta', speed: 3.6, react: 0.32, sd: 0.62, power: 0.45, brain: 0.45, miss: 0.19, canto: 3.4, mao: 0.28 },
    { id: 'quarta', nome: 'Quarta', speed: 3.9, react: 0.27, sd: 0.52, power: 0.65, brain: 0.65, miss: 0.13, canto: 3.6, mao: 0.32 },
    { id: 'terceira', nome: 'Terceira', speed: 4.2, react: 0.21, sd: 0.42, power: 0.85, brain: 0.82, miss: 0.08, canto: 3.9, mao: 0.39 },
    { id: 'segunda', nome: 'Segunda', speed: 4.5, react: 0.16, sd: 0.33, power: 1.05, brain: 0.95, miss: 0.045, canto: 4.1, mao: 0.47 },
    { id: 'primeira', nome: 'Primeira', speed: 4.8, react: 0.11, sd: 0.25, power: 1.25, brain: 1, miss: 0.02, canto: 4.3, mao: 0.56 }
  ];
  const ANTIGOS = { facil: 'quinta', medio: 'quarta', dificil: 'terceira' };     // nomes de antes, em partidas guardadas
  const catIndex = id => Math.max(0, CATS.findIndex(c => c.id === (ANTIGOS[id] || id)));
  const LENGTHS = { rapida: { games: 3, sets: 1 }, set: { games: 6, sets: 1 }, completa: { games: 6, sets: 2 } };

  // ---------- Bola ----------
  // Avança a bola um passo e avisa cada toque por ev(tipo, detalhe). rnd = 0 deixa previsível.
  function stepBall(b, ev, rnd) {
    const pz = b.z, py = b.y, px = b.x;
    const s = Math.hypot(b.vx, b.vy, b.vz), k = 1 - DRAG * s * DT;
    b.vx *= k; b.vz *= k; b.vy = b.vy * k - G * DT;
    b.x += b.vx * DT; b.y += b.vy * DT; b.z += b.vz * DT;
    if (!b.out && pz * b.z <= 0 && pz !== b.z && Math.abs(b.x) < W) {
      const y = py + (b.y - py) * (pz / (pz - b.z)), h = netH(b.x) + R;
      if (y < h) {
        if (y > h - 0.07) {
          b.vz *= 0.6; b.vx *= 0.7; b.vy = Math.abs(b.vy) * 0.3 + 0.8 + rnd * Math.random() * 0.8;
          b.y = h + 0.01;
          if (b.z === 0) b.z = 0.001 * Math.sign(b.vz);
          ev('cord');
        } else {
          b.z = (Math.sign(pz) || 1) * 0.06; b.vz *= -0.12; b.vx *= 0.3; b.vy *= 0.4;
          ev('net');
        }
      }
    }
    if (b.y < R && b.vy < 0) {
      b.y = R;
      const kick = b.kick || 1;
      if (b.spin) { b.vx += b.spin; b.spin = 0; }      // efeito lateral da víbora: a bola foge para o lado ao quicar
      b.vy = -b.vy * 0.76 * kick;
      const f = kick > 1 ? 0.9 : 0.8;
      b.vx *= f; b.vz *= f; b.kick = 1;
      if (b.vy < 0.35) b.vy = 0;
      ev('floor');
    }
    if (b.out) {
      // bola devolvida de fora: entra por cima da grade ou pela porta; mais baixo que isso, bate na grade
      if (Math.abs(px) > W && Math.abs(b.x) <= W && Math.abs(b.z) < L) {
        if (b.y > sideTop(b.z) || Math.abs(b.z) < PORTA) b.out = false;
        else { b.x = Math.sign(px) * (W + R); b.vx *= -0.42; b.vy *= 0.75; b.vz *= 0.75; ev('wall', 'mesh'); }
      }
      return;
    }
    if (Math.abs(b.x) > W - R && b.x * b.vx > 0) {
      if (b.y > sideTop(b.z) || Math.abs(b.z) < PORTA) { b.out = true; ev('out', 'side'); return; }
      const glass = sideGlass(b.z, b.y), sg = Math.sign(b.x);
      b.x = sg * (W - R);
      b.vx *= glass ? -0.76 : -0.42;
      const f = glass ? 0.92 : 0.75;
      b.vy *= f; b.vz *= f;
      if (!glass) { b.vz += rnd * (Math.random() - 0.5) * 2; b.vy += rnd * (Math.random() - 0.5) * 1.5; }
      ev('wall', glass ? 'glass' : 'mesh');
    }
    if (Math.abs(b.z) > L - R && b.z * b.vz > 0) {
      if (b.y > BACK_TOP) { b.out = true; ev('out', 'back'); return; }
      const glass = b.y < 3;
      b.z = Math.sign(b.z) * (L - R);
      b.vz *= glass ? -0.76 : -0.42;
      const f = glass ? 0.92 : 0.75;
      b.vy *= f; b.vx *= f;
      if (!glass) b.vx += rnd * (Math.random() - 0.5) * 2;
      ev('wall', glass ? 'glass' : 'mesh');
    }
  }

  // Acha a velocidade que leva a bola de p até (tx, tz) no chão, passando por cima da rede.
  function solve(p, tx, tz, T, clear) {
    let v = null;
    for (let tries = 0; tries < 16; tries++, T *= 1.09) {
      v = { x: (tx - p.x) / T, y: (R - p.y + 0.5 * G * T * T) / T, z: (tz - p.z) / T };
      let yNet = 9;
      const n = Math.max(1, Math.round(T / DT));
      for (let it = 0; it < 5; it++) {
        let x = p.x, y = p.y, z = p.z, vx = v.x, vy = v.y, vz = v.z;
        yNet = 9;
        for (let i = 0; i < n; i++) {
          const k = 1 - DRAG * Math.hypot(vx, vy, vz) * DT, oz = z, oy = y;
          vx *= k; vz *= k; vy = vy * k - G * DT;
          x += vx * DT; y += vy * DT; z += vz * DT;
          if (oz * z <= 0 && oz !== z) yNet = oy + (y - oy) * (oz / (oz - z));
        }
        v.x += (tx - x) / T; v.y += (R - y) / T; v.z += (tz - z) / T;
      }
      if (yNet > netH(0) + 0.04 + clear) break;
    }
    return v;
  }

  // O mesmo, para quem bate do lado de fora: a bola ainda precisa passar por cima da grade lateral (ou pela porta).
  function solveFora(p, tx, tz, T) {
    let v = null;
    for (let i = 0; i < 16; i++, T *= 1.08) {
      v = solve(p, tx, tz, T, 0.2);
      const b = { x: p.x, y: p.y, z: p.z, vx: v.x, vy: v.y, vz: v.z, out: true };
      for (let k = 0; k < 500 && Math.abs(b.x) > W && b.y > 0.1; k++) stepBall(b, () => {}, 0);
      if (!b.out && (b.y > sideTop(b.z) + 0.45 || Math.abs(b.z) < PORTA - 0.5)) break;
    }
    return v;
  }

  // Smash por 3: quica no meio da quadra, bate no vidro do fundo e sai por cima da grade lateral. Procura uma batida que saia para o lado q.
  function solvePor3(p, q, d, forca) {
    let melhor = null, nota = -9;
    for (const kick of [1.35, 1.55]) for (const tz of [3.2, 4.4, 5.6]) for (const ax of [0.6, 2, 3.4]) for (const vel of [20, 25]) {
      const tx = q * ax, v = solve(p, tx, d * tz, Math.hypot(tx - p.x, d * tz - p.z) / (vel + forca * 3), 0.12);
      const b = { x: p.x, y: p.y, z: p.z, vx: v.x, vy: v.y, vz: v.z, kick, out: false }; let n = 0, vidro = false, sai = 0, fim = false;
      for (let k = 0; k < 480 && !fim; k++) stepBall(b, (t, o) => {
        if (t === 'floor') { if (n || b.out) fim = true; else if (b.z * d > 0) n = 1; else fim = true; if (b.out && n) sai = k; }
        else if (t === 'wall') { if (!n || o !== 'glass') fim = true; else if (Math.abs(b.z) > 9.9) vidro = true; }
        else if (t === 'net' || t === 'cord' || (t === 'out' && (o === 'back' || !n))) fim = true;
      }, 0);
      if (!sai || !vidro) continue;
      const s = -Math.abs(Math.abs(b.x) - 7.2) - Math.abs(Math.abs(b.z) - 4) * 0.3 + Math.random() * 0.8;
      if (s > nota) { nota = s; melhor = { x: v.x, y: v.y, z: v.z, kick }; }
    }
    return melhor;
  }

  // Anda um passo, sem atravessar a grade. Fica aqui fora porque o jogo online usa no aparelho de quem entrou.
  function anda(p, vx, vz) {
    const a = 1 - Math.exp(-14 * DT);
    p.vx += (vx - p.vx) * a; p.vz += (vz - p.vz) * a;
    const s = (p.team ? -1 : 1);
    // a grade separa dentro e fora; no vão da porta dá para atravessar
    let nx = p.x + p.vx * DT, nz = (p.z + p.vz * DT) * s; const q = Math.sign(p.x) || 1, ax = Math.abs(p.x), IN = 4.7, OUT = 5.35;
    if (ax > IN && ax < OUT) nz = clamp(nz, 0.6, PORTA - 0.2);
    else if (nz > PORTA - 0.2) nx = ax <= IN ? clamp(nx, -IN, IN) : q * Math.max(OUT, nx * q);
    p.x = clamp(nx, -9.3, 9.3);
    p.z = s * clamp(nz, 0.6, Math.abs(p.x) > 5 ? 11 : 9.6);
  }

  // ---------- Placar ----------
  function newMatch(cfg) {
    const len = LENGTHS[cfg.length] || LENGTHS.rapida;
    return {
      pts: [0, 0], games: [0, 0], sets: [0, 0], history: [], tb: false, tbStart: 0,
      order: [0, 2, 1, 3], turn: 0, toGames: len.games, toSets: len.sets, golden: !!cfg.golden,
      winner: -1, stats: { winners: [0, 0], errors: [0, 0], points: [0, 0], longest: 0 }
    };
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
  // cfg: {level, length, golden, side:'direita'|'esquerda', assist, demo}
  function createGame(cfg, emit, savedMatch) {
    emit = emit || (() => {});
    const m = savedMatch || newMatch(cfg);
    const cat = catIndex(cfg.level), lvl = CATS[cat], mate = CATS[cfg.online === 'rival' ? cat : Math.max(2, cat)];     // Nico joga na Quarta, ou na sua categoria se for mais alta
    const outro = cfg.online === 'dupla' ? 1 : cfg.online === 'rival' ? 2 : -1;      // quem a segunda pessoa controla no jogo online
    const humanLane = cfg.side === 'esquerda' ? -1 : 1;
    const mk = (id, team, home, skill, human) => ({
      id, team, home, lane: home, skill, human, x: home * 2.4, z: (team ? -1 : 1) * 7.5, vx: 0, vz: 0,
      plan: null, swing: null, arm: null, manual: 0, replan: 0, input: { x: 0, z: 0 }, ajuda: !!(id === outro ? cfg.assist2 : cfg.assist), speed: human ? 5 : skill.speed, forte: id === 3 ? 1.5 : id === 2 ? 0.6 : 1      // Téo é o da força (smash), Lia a da mão (víbora, chiquita e lob)
    });
    const g = {
      m, cfg, t: 0, phase: 'ready', phaseT: 0, second: false,
      ball: { x: 0, y: 1, z: 7, vx: 0, vy: 0, vz: 0, kick: 1, out: false },
      players: [
        mk(0, 0, humanLane, mate, !cfg.demo), mk(1, 0, -humanLane, mate, outro === 1),
        mk(2, 1, -1, lvl, outro === 2), mk(3, 1, 1, lvl, false)
      ],
      rally: null, attack: [false, false], input: null, charge: 0, charging: false,
      server: 0, receiver: 2, path: [], landing: null, shots: 0
    };
    const P = g.players, B = g.ball; g.input = P[0].input;
    const sgn = team => (team ? -1 : 1);
    const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) * 1.15;

    function setPhase(p) { g.phase = p; g.phaseT = 0; }

    function startPoint(second) {
      g.second = !!second;
      g.server = server(m);
      const s = P[g.server], even = (m.pts[0] + m.pts[1]) % 2 === 0;
      const side = sgn(s.team) * (even ? 1 : -1);        // lado do saque, em x
      P.forEach(p => { p.plan = null; p.arm = null; p.lane = p.home; });
      s.lane = side; P[s.id ^ 1].lane = -side;
      g.receiver = P.find(p => p.team !== s.team && p.home === -side).id;
      g.serveSide = side;
      P.forEach(p => {
        const d = sgn(p.team);
        p.spot = p === s ? { x: side * 1.7, z: d * 7.45 }
          : p.team === s.team ? { x: -side * 2.4, z: d * 2.7 }
          : p.id === g.receiver ? { x: -side * 3.1, z: d * 8.5 } : { x: side * 2.4, z: d * 6.6 };
      });
      g.rally = null; g.toServe = null; g.fest = -1; g.landing = null; g.path = []; g.charge = 0; g.charging = false;
      g.attack = [s.team === 0, s.team === 1];
      B.out = false; B.kick = 1; B.spin = 0; g.queda = null; B.vx = B.vy = B.vz = 0;
      g.aiServeAt = 1.1 + Math.random() * 0.5;
      setPhase('ready');
      emit('newpoint', { server: g.server, second: g.second });
    }

    function endRally(winner, why, kind) {
      if (g.phase !== 'rally') return;
      m.stats.longest = Math.max(m.stats.longest, g.shots);
      m.stats[kind === 'winner' ? 'winners' : 'errors'][kind === 'winner' ? winner : 1 - winner]++;
      const res = addPoint(m, winner);
      g.result = res; g.landing = null; g.fest = res === 'match' ? winner : -1;     // só comemora quem vence a partida
      P.forEach(p => { p.plan = null; p.arm = null; });
      setPhase('dead');
      emit('point', { winner, why, kind, res, shots: g.shots, passou: !!g.rally.passou && why === 'Fora' });
    }
    function serveFault(why) {
      if (g.second) { endRally(1 - g.rally.last, 'Dupla falta', 'error'); return; }
      g.result = 'second'; g.landing = null; setPhase('dead');
      emit('fault', { why, server: g.server });
    }

    function onBall(type, d) {
      emit('ball', { type, d });
      if (g.phase !== 'rally') return;
      const r = g.rally, side = B.z > 0 ? 0 : 1;
      if (type === 'net') { r.net = true; replanAll(0); return; }
      if (type === 'cord') { r.cord = true; replanAll(0.1); return; }
      if (type === 'floor' && B.out) {      // quicou do lado de fora
        if (r.bounces === 0) return endRally(1 - r.last, side === r.last ? 'Não passou' : 'Fora', 'error');
        return endRally(r.last, r.lastType === 'smash' ? 'Saiu por 3!' : 'Saiu da quadra!', 'winner');
      }
      if (type === 'floor') {
        if (r.bounces === 0) {
          if (side === r.last) return r.serve ? serveFault(r.net ? 'Saque na rede' : 'Saque curto')
            : endRally(1 - r.last, r.net ? 'Na rede' : 'Não passou', 'error');
          if (r.serve) {
            const okX = B.x * -g.serveSide > -0.03, okZ = Math.abs(B.z) < SL + 0.03;
            if (!okX || !okZ) return serveFault('Saque fora');
            if (r.cord) { g.result = 'let'; setPhase('dead'); return emit('fault', { why: 'Let, repete o saque' }); }
          }
          r.bounces = 1;
        } else endRally(r.last, r.lastType === 'smash' ? 'Smash vencedor' : { paralela: 'Paralela vencedora', curto: 'Lob curto vencedor' }[r.jogada] || { vibora: 'Víbora vencedora', bajada: 'Bajada vencedora', chiquita: 'Chiquita vencedora' }[r.lastType] || 'Dois quiques', 'winner');
      } else if (type === 'wall') {
        if (r.bounces && d === 'glass' && Math.abs(B.z) > 9.9) r.vidro = true;
        if (r.bounces === 0) {
          if (side === r.last && d === 'glass' && !r.serve) return;   // contraparede é válida
          return r.serve ? serveFault('Saque fora') : endRally(1 - r.last, side === r.last ? 'Na grade' : 'Fora', 'error');
        }
        if (r.serve && d === 'mesh') return serveFault('Saque na grade');
        if (d === 'mesh') replanAll(0.05);
      } else if (type === 'out') {
        if (r.bounces === 0) return r.serve ? serveFault('Saque fora') : endRally(1 - r.last, 'Fora', 'error');
        if (d === 'side') return replanAll(0);      // saiu pela lateral depois de quicar: ainda dá para buscar lá fora, antes do segundo quique
        endRally(r.last, 'Saiu por 4!', 'winner');
      }
    }

    // Trajetória futura da bola, até o segundo quique.
    function predict() {
      const b = Object.assign({}, B), out = [];
      let n = g.rally.bounces, stop = false, land = null; g.queda = null;
      const team = 1 - g.rally.last;
      for (let i = 0; i < 540 && !stop; i++) {
        stepBall(b, (t, d) => {
          if (t === 'floor' && b.out) { stop = true; if (n) g.queda = { x: b.x, z: b.z }; }
          else if (t === 'floor') { n++; if (n === 1) land = { x: b.x, z: b.z }; if (n > 1) stop = true; }
          else if (t === 'out') stop = !n || d === 'back';
          else if (t === 'wall' && b.out) stop = true;
          else if (t === 'wall' && n === 0 && (b.z > 0 ? 0 : 1) === team) stop = true;
        }, 0);
        if (i % 2 === 0 && !stop) out.push({ t: g.t + (i + 1) * DT, x: b.x, y: b.y, z: b.z, b: n, s: Math.hypot(b.vx, b.vz), f: b.out });
      }
      g.path = out;
      if (land) g.landing = land;
      return out;
    }
    // Distância a correr de p até (x, z), passando pela porta se um dos dois está fora da quadra
    function caminho(p, x, z) {
      const a = Math.abs(p.x) > 5, b = Math.abs(x) > 5;
      if (a === b) return Math.hypot(x - p.x, z - p.z);
      const q = Math.sign(a ? p.x : x) * 5, e = sgn(p.team) * 0.75;
      return Math.hypot(q - p.x, e - p.z) + Math.hypot(x - q, z - e);
    }
    // Quando a bola vai sair pela lateral, todo mundo dispara
    const veloz = p => p.speed * (g.phase === 'rally' && g.queda && g.rally.last !== p.team ? PIQUE : 1);
    const mesmoLado = p => (Math.abs(p.x) > 5) === (Math.abs(B.x) > 5) || Math.abs(B.z) < PORTA;      // não dá para bater através da grade
    const dentro = () => g.rally.bounces > 0 || (g.path.length > 0 && g.path[g.path.length - 1].b > 0);
    // Melhor ponto da trajetória para o jogador p bater.
    function evaluate(p, delay) {
      const d = sgn(p.team), wantHigh = p.arm && p.arm.type === 'smash';
      let best = null, late = null;
      for (const s of g.path) {
        if (s.z * d < 0.45 || s.y < 0.22 || s.y > 2.5) continue;
        if (g.rally.serve && s.b === 0) continue;
        const high = s.y > 1.75, bh = (p.x >= s.x) === (p.team === 0), gap = bh ? 0.6 : 0.78;   // bh = a bola passa do lado do backhand
        const ox = high ? -0.33 * d : p.x >= s.x ? gap : -gap;
        if (s.f && Math.abs(s.x) < 5.3 || Math.abs(s.x) > 9.4 || s.z * d > 11) continue;
        const lf = Math.sign(s.x), sx = s.f ? lf * clamp(Math.abs(s.x + ox), 5.5, 9.2) : clamp(s.x + ox, -4.6, 4.6), sz = d * clamp(s.z * d + 0.3, 0.7, s.f ? 10.8 : 9.5);
        const margin = s.t - g.t - delay - Math.max(0, caminho(p, sx, sz) - 0.35) / veloz(p) - 0.08;
        const c = { t: s.t, x: s.x, y: s.y, z: s.z, sx, sz, b: s.b, margin };
        if (margin < 0) { if (!late || margin > late.margin) late = c; continue; }
        const az = Math.abs(s.z);
        let q = s.y > 1.75 ? (az < 7 ? 0.05 - Math.abs(s.y - 2.25) : -1.2) : -Math.abs(s.y - 1.0) * 0.8;
        if (wantHigh && s.y > 1.8) q += 1.5;
        if (s.b === 0) q += az < 5 ? 0.35 : -0.7;
        q += Math.min(margin, 0.5) * 0.7 - (s.t - g.t) * 0.3 - s.s * 0.012;
        if (az > 9.2) q -= 0.5;
        c.q = q;
        if (!best || q > best.q) best = c;
      }
      if (best) return best;
      if (late && Math.abs(late.x) > W && late.margin < -0.7) return null;      // longe demais: nem sai da quadra
      if (late) late.q = -5 + late.margin * 4;
      return late;
    }
    function assign(team, delay) {
      const two = P.filter(p => p.team === team);
      if (g.rally.deixa && !dentro()) return two.forEach(p => { p.plan = null; });      // os rivais veem que a bola vai para fora e não batem
      if (two.some(p => p.human) && !dentro()) return two.forEach(p => { p.plan = null; });      // bola dos rivais indo para fora: na sua dupla ninguém se mexe nem bate sozinho
      const e = two.map(p => evaluate(p, g.rally.serve && p.id !== g.receiver ? 9 : delay));
      const v = two.map((p, i) => (e[i] ? e[i].q + (e[i].x * p.lane > -0.2 ? 0.7 : 0) : -99));
      if (g.rally.serve) v[two.findIndex(p => p.id !== g.receiver)] = -999;
      const w = v[0] >= v[1] ? 0 : 1;
      two.forEach((p, i) => { p.plan = i === w || two.every(q => q.human) ? e[i] : null; if (p.plan) { p.plan.from = g.t + delay; p.plan.sua = i === w; } });
    }
    function replanAll(extra) {
      if (g.phase !== 'rally') return;
      predict();
      const team = 1 - g.rally.last;
      P.forEach(p => { if (p.team !== team) p.plan = null; });
      assign(team, (team === 1 ? lvl : mate).react * (extra === undefined ? 1 : 0) + (extra || 0));
    }

    // ---------- Golpes ----------
    // jogada: 'paralela' = reta, rente à lateral; 'curto' = lob rápido que cai logo atrás de quem está na rede, ou perto da rede se os rivais estão no fundo
    // corredor aberto: nenhum adversário perto da lateral por onde a paralela passa
    const aberto = (t, lado) => P.every(q => q.team === t || Math.abs(q.x - 4.2 * lado) > 1.25);
    const naRede = t => P.filter(q => q.team === t && Math.abs(q.z) < 5).length;
    function strike(p, type, tx, depth, power, sd, { passou = 0, jogada = '' } = {}) {
      const d = -sgn(p.team), from = { x: B.x, y: B.y, z: B.z };
      const az = Math.abs(from.z), h = p.human;      // na mão da pessoa a força muda mais coisa: fraca sai lenta e curta, forte sai rápida e funda
      let shot = type, tz, v, clear = 0.12, kick = 1, T = 0;
      if (type === 'smash' && from.y < 1.65) shot = 'drop';
      const fora = Math.abs(from.x) > W, rivaisNaRede = P.some(o => o.team !== p.team && Math.abs(o.z) < 5);
      // bajada: ataca a bola alta que voltou do vidro do fundo. Chiquita: mansa e curta, nos pés de quem está na rede
      if (type === 'drive' && g.rally.vidro && from.y > 1.2 && power > 0.6) shot = 'bajada';
      else if (type === 'chiquita' || (type === 'drive' && h && rivaisNaRede && az > 4.5 && depth === 0 && power < 0.6)) shot = 'chiquita';
      if (type === 'drive' && from.y > 1.75 && !g.rally.vidro) shot = power >= (h ? 0.78 : 0.7) && az < 7.5 ? 'vibora' : 'bandeja';
      if (fora) shot = 'lob';      // de fora só tem um jeito: por cima da grade
      if (fora || shot === 'vibora' || shot === 'chiquita') jogada = '';      // essas já têm direção própria
      if (shot === 'drive') { tz = 6.3 + depth * 1.9; v = lerp(12, 19, power); if (g.rally.bounces === 0) { shot = 'volley'; v = lerp(11, 16.5, power); } if (h) { tz -= (1 - power) * 2.2; v = shot === 'volley' ? lerp(9.5, 17.5, power) : lerp(11, 20, power); } }
      else if (shot === 'bandeja') { tz = 7.2 + depth * 1.2; v = lerp(h ? 11.5 : 13, h ? 19 : 18, power); }
      else if (shot === 'bajada') { tz = 6.6 + depth * 1.4; v = lerp(14, 21, power); clear = 0.08; }
      else if (shot === 'chiquita') { tz = 3 + depth * 0.8; v = 9.5; clear = 0.1; sd *= 0.8; }
      else if (shot === 'vibora') {      // cortada de lado: vai no canto, quica baixo e foge para o vidro lateral
        const q = Math.sign(tx) || (from.x > 0 ? -1 : 1); tx = q * Math.max(Math.abs(tx), 3.3);
        tz = 7.2 + depth * 0.9; v = lerp(14, 20, power); kick = 0.74;
      }
      else if (shot === 'lob') { tz = 7.9 + depth * 0.8; T = 1.85 + 0.25 * power; if (jogada) { const rede = naRede(1 - p.team); tz = rede ? 5.7 + depth * 0.9 : 2.7 + depth * 1.2; T = rede ? 1.62 : 1.4; } else if (h) { tz -= (1 - power) * 2; T = lerp(1.4, 2.15, power); } }
      else if (shot === 'drop') { tz = 2.3 + depth * 0.6 + (h ? power - 0.5 : 0); v = 7.5; clear = 0.2; }
      else { tz = 5 + depth * 1.5 + az * 0.1; v = lerp(h ? 15 : 20, 32, power); if (power > (h ? 0.77 : 0.7) && az < 5) kick = 1.45; }
      // revés (bola à esquerda dele): sai um pouco mais fraco e cortado, então quica mais baixo
      const reves = (from.x - p.x) * d > 0 && (shot === 'drive' || shot === 'volley' || shot === 'bajada' || shot === 'chiquita');
      if (reves) { v *= 0.9; kick = 0.82; }
      if (passou && shot !== 'smash') tz += passou * (shot === 'lob' ? 0.65 : 0.95);      // passou da marca: a bola foge para o fundo
      if (jogada === 'paralela') { tx = 4.2 * Math.sign(from.x) + gauss() * sd * 0.65; tz += 0.7; v *= 1.12; }
      else tx = clamp(tx, -4.3, 4.3) + gauss() * sd;
      tz = d * Math.max(0.8, tz + gauss() * sd * 1.15);
      if (!T) T = Math.hypot(tx - from.x, tz - from.z) / v;
      const livre = jogada === 'paralela' && aberto(p.team, Math.sign(from.x));      // pega o rival no contrapé
      if (fora) { sd *= 0.6; tx = clamp(tx, -3.4, 3.4); tz = d * clamp(Math.abs(tz), 4, 8); }
      let s = null;
      if (shot === 'smash' && power > (h ? 0.77 : 0.7) && az < 6 && (h || Math.random() < p.skill.power * 0.45 * p.forte)) {
        s = solvePor3(from, Math.sign(tx) || 1, d, power);
        if (s) { kick = s.kick; sd *= 0.3; g.por3 = (g.por3 || 0) + 1; }
      }
      if (!s) s = fora ? solveFora(from, tx, tz, 1.2) : solve(from, tx, tz, T, clear);
      B.vx = s.x; B.vz = s.z; B.vy = s.y + gauss() * sd * 0.7; B.kick = kick; B.out = fora; B.spin = shot === 'vibora' ? Math.sign(tx) * 2.4 : 0;
      p.swing = { t: g.t, type: shot, x: from.x, y: from.y, z: from.z, right: (B.x - p.x) * -d >= 0 };
      p.arm = null; P[p.id ^ 1].arm = null; g.shots++; g.landing = null;
      const def = shot === 'lob' || az < 6 || g.attack[p.team];
      g.attack[p.team] = def;
      if (shot === 'smash' || (shot === 'lob' && !(jogada && !naRede(1 - p.team)))) g.attack[1 - p.team] = false;
      g.rally = { last: p.team, lastPlayer: p.id, lastType: shot, bounces: 0, serve: false, peso: !h ? 0 : jogada === 'curto' ? 0.09 : shot === 'lob' || shot === 'drop' ? 0 : Math.max(0, power - 0.5) * 0.09 + (livre ? 0.14 : 0), jogada, passou: passou > 0, deixa: passou > 0 && Math.random() < 0.5 + 0.45 * lvl.brain };
      emit('hit', { id: p.id, type: shot, power, fora, reves, jogada, livre });
      if (shot === 'smash') replanAll(0.34); else if (jogada === 'curto') replanAll((p.team ? mate : lvl).react + 0.12); else replanAll();
    }
    function aiShot(p) {
      const k = p.skill, opp = P.filter(o => o.team !== p.team), az = Math.abs(B.z);
      const oppNet = opp.filter(o => Math.abs(o.z) < 5).length, rnd = Math.random();
      const stretch = Math.max(0, Math.hypot(B.x - p.x, B.z - p.z) - 0.95);
      const pace = Math.hypot(B.vx, B.vz), hard = 0.5 + stretch * 1.5 + pace * 0.06 + (B.y < 0.45 ? 0.5 : 0) + g.shots * 0.06;
      const cansa = Math.max(0, g.shots - 12) * 0.009;      // troca longa: alguém acaba errando
      const sd = k.sd * (1 + stretch) + (Math.random() < k.miss * hard + cansa + (g.rally.peso || 0) ? 3.4 : 0);      // peso: a bola forte da pessoa também arranca erro
      let type = 'drive', power = clamp(k.power + (Math.random() - 0.5) * 0.4, 0.1, 1.4), depth = Math.random();
      if (g.rally.vidro && B.y > 1.2) power = clamp(power + 0.35, 0.65, 1.2);      // bajada
      else if (B.y > 1.75) {      // no alto: perto da rede define; no meio, víbora; mais atrás, bandeja para não perder a rede. O lob curto pega o rival andando para trás: quase sempre sai bandeja
        type = az < 5.5 && rnd < (0.3 + k.power * 0.4) * p.forte * (g.rally.jogada === 'curto' ? 0.35 : 1) ? 'smash' : 'drive';
        if (type === 'drive') power = az < 7 && Math.random() < 0.25 + k.power * 0.4 / p.forte ? Math.max(power, 0.75) : Math.min(power, 0.65);
      }
      else if (oppNet && az > 4.5) { type = rnd < 0.5 ? 'lob' : rnd < 0.5 + 0.2 * k.brain / p.forte ? 'chiquita' : 'drive'; if (type === 'drive') depth = Math.random() * 0.3; }
      else if (!oppNet && az < 4.5 && rnd < 0.12 * (1 + k.brain)) type = 'smash';
      let tx = 0, bv = -9;
      for (let i = 0; i < 5; i++) {
        const c = (Math.random() * 2 - 1) * k.canto;
        const val = Math.min(...opp.map(o => Math.abs(o.x - c))) * k.brain + Math.random() * 2 * (1 - k.brain) + 0.3 * Math.random();
        if (val > bv) { bv = val; tx = c; }
      }
      let jogada = '';
      if (type === 'lob') jogada = Math.random() < 0.08 + 0.3 * (1 - k.brain) ? 'curto' : '';
      else if (type === 'drive' && Math.abs(B.x) > 1.6 && Math.random() < 0.1 + 0.25 * k.brain && aberto(p.team, Math.sign(B.x))) jogada = 'paralela';
      strike(p, type, tx, depth, power, sd, { jogada });
    }
    function humanShot(p) {
      const a = p.arm, i = { x: p.input.x, z: p.input.z * sgn(p.team) };
      const reach = Math.hypot(B.x - p.x, B.z - p.z), stretch = Math.max(0, reach - 1);
      const late = a.late ? 0.18 : 0, power = Math.min(a.c / CERTA[1], 1), passou = Math.max(0, a.c - CERTA[1]) / (1.12 - CERTA[1]);      // 0 a 1
      emit('timing', { late: !!a.late, good: !a.late && stretch < 0.1, passou: passou > 0 });
      const jogada = a.type === 'lob' ? (power < 0.45 ? 'curto' : '') : a.type === 'drive' && Math.abs(B.x) > 1.2 && i.x * Math.sign(B.x) > 0.5 ? 'paralela' : '';
      strike(p, a.type, i.x ? i.x * 3.9 : clamp(-B.x * 0.4, -1.5, 1.5), i.z < -0.3 ? 1 : i.z > 0.3 ? 0 : 0.6, power, lvl.mao * (0.8 + 0.35 * power) + passou * 0.45 + stretch * 0.5 + late + Math.max(0, g.shots - 12) * 0.012, { passou, jogada });
    }

    function doServe(p, aim, power, sd, f) {      // f: a força da pessoa; sem ela, é o computador sacando
      const d = -sgn(p.team), side = g.serveSide;
      B.x = p.x + 0.3 * -d; B.y = 0.9; B.z = p.z + d * 0.45;
      const tx = -side * clamp(2.4 + aim * 2.0, 0.5, 4.5) + gauss() * sd, tz = d * ((f === undefined ? 5.5 + power * 0.75 : f > 1 ? 6.45 + (f - 1) * 2 : lerp(2.6, 6.45, f)) + gauss() * sd);
      const v = f === undefined ? lerp(11.5, 18, power) : lerp(8.5, 18, Math.min(f, 1.1)), s = solve(B, tx, tz, Math.hypot(tx - B.x, tz - B.z) / v, 0.1);
      B.vx = s.x; B.vy = s.y + gauss() * sd * 0.35; B.vz = s.z; B.kick = 1; B.spin = 0; B.out = false;
      p.swing = { t: g.t, type: 'serve', x: B.x, y: B.y, z: B.z, right: true };
      g.shots = 1;
      g.rally = { last: p.team, lastPlayer: p.id, lastType: 'serve', bounces: 0, serve: true };
      setPhase('rally');
      emit('hit', { id: p.id, type: 'serve', power });
      replanAll();
    }

    // ---------- Comandos da pessoa ----------
    g.corredor = () => Math.abs(B.x) > 1.2 && aberto(0, Math.sign(B.x));
    g.press = (type, id = 0) => {
      const p = P[id];
      if (!p.human) return;
      if (g.phase === 'serve' && g.server === id) { if (g.toServe) return; g.charging = true; g.charge = 0; return; }
      if (g.phase === 'rally' && g.rally.last !== p.team) p.arm = { type, t0: g.t, held: true, c: 0 };
      else if (g.phase === 'rally') p.pre = { type, t: g.t };   // apertou cedo: guarda por um instante
    };
    g.release = (id = 0, c0) => {      // c0: a força medida no aparelho da outra pessoa
      const p = P[id]; if (p.pre && !p.pre.solto) p.pre.solto = g.t;
      if (g.charging && g.phase === 'serve' && g.server === id) {
        g.charging = false; if (c0 !== undefined) g.charge = c0;
        const c = g.charge, over = Math.max(0, c - CERTA[1]) * 5;
        // mira: seta para fora abre o saque, seta para o meio fecha no T
        g.toServe = { t: g.t + 0.13, aim: clamp(p.input.x * -g.serveSide, -1, 1), power: Math.min(c, 1), f: forcaSaque(c), sd: (g.second ? 0.12 : 0.2) + over };   // o tempo de a raquete chegar na bola
      }
      if (p.arm && p.arm.held) { p.arm.held = false; if (c0 !== undefined) p.arm.c = c0; }
    };
    g.cancela = (id = 0) => { const p = P[id]; p.arm = p.pre = null; if (g.server === id) { g.charging = false; g.charge = 0; } };

    // ---------- Movimento ----------
    // Para sair da quadra (ou voltar) só pela porta, ao lado da rede.
    function moveTo(p, x, z, k) {
      const e = sgn(p.team), la = Math.abs(p.x) > 5, lb = Math.abs(x) > 5; let passa = false;
      if (la !== lb || (la && lb && p.x * x < 0)) {
        const q = Math.sign(la ? p.x : x), naPorta = p.z * e < PORTA - 0.2;
        x = q * (naPorta ? (la ? 4.3 : 5.8) : (la ? 5.6 : 4.5)); z = e * 0.75; passa = true;
      }
      const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz), s = passa ? veloz(p) * k : Math.min(veloz(p) * k, d * 7);
      drive(p, d > 0.02 ? dx / d * s : 0, d > 0.02 ? dz / d * s : 0);
    }
    const drive = anda;
    function formation(p) {
      const s = sgn(p.team);
      return { x: clamp(p.lane * 2.3 + B.x * 0.22, -4.2, 4.2), z: s * (g.attack[p.team] ? 3.0 : 7.7) };
    }
    function stepPlayer(p) {
      if (g.phase === 'ready' || g.phase === 'serve') return moveTo(p, p.spot.x, p.spot.z, 1);
      if (g.phase === 'dead' || g.phase === 'over') return drive(p, 0, 0);
      const i = p.input, moving = Math.hypot(i.x, i.z) > 0.15;
      if (p.human) {
        // soltou antes: o golpe fica armado até a bola chegar, vá ela para dentro ou para fora. Só a batida da dupla ou o fim do ponto desarma
        const auto = p.ajuda && (p.arm || !moving) && g.t > p.manual;
        if (moving && !(p.ajuda && p.arm && p.plan)) {
          p.manual = g.t + 0.18;
          const k = veloz(p) * (p.arm && p.arm.held && !g.queda ? 0.65 : 1) / Math.max(1, Math.hypot(i.x, i.z));
          return drive(p, i.x * k, i.z * k);
        }
        if (!auto && !(p.ajuda && p.arm)) return drive(p, 0, 0);
        if (g.rally.last !== p.team && !dentro()) return drive(p, 0, 0);      // vai para fora: nem com a ajuda ligada ele anda sozinho
      }
      if (p.plan && g.t >= p.plan.from) return moveTo(p, p.plan.sx, p.plan.sz, 1);
      if (p.plan) return drive(p, p.vx * 0.9, p.vz * 0.9);
      const f = formation(p);
      moveTo(p, f.x, f.z, 0.85);
    }
    const canHit = p => g.phase === 'rally' && g.rally.last !== p.team && B.z * sgn(p.team) > 0.05
      && !(g.rally.serve && (g.rally.bounces === 0 || p.id !== g.receiver));
    function tryHit(p) {
      if (!canHit(p)) return;
      const dist = mesmoLado(p) ? Math.hypot(B.x - p.x, B.z - p.z) : 9;
      if (p.human) {
        if (!p.arm) return;
        if (dist > 1.5 || B.y > 2.65) { p.arm.d = undefined; return; }
        // a bola vai direto no vidro e ele alcança: bate antes de ela encostar
        if (!dentro() && g.path.length && g.t >= g.path[g.path.length - 1].t - 3 * DT) return humanShot(p);
        const pl = p.plan;
        if (pl && pl.margin >= 0 && g.t < pl.t - DT && Math.hypot(pl.x - p.x, pl.z - p.z) < 1.45) return;   // espera o ponto bom
        const hy = p.arm.type === 'smash' && B.y > 1.7 ? 2.25 : 1.0;
        const d3 = Math.hypot(dist - (hy > 2 ? 0.45 : 0.8), (B.y - hy) * 0.7), prev = p.arm.d;
        p.arm.d = d3;
        if (g.t - p.arm.t0 < 0.05) p.arm.late = true;
        if (d3 < 0.25 || (prev !== undefined && d3 > prev)) humanShot(p);
        return;
      }
      if (p.plan && g.t >= p.plan.t - DT / 2) {
        if (dist < 1.4 && B.y < 2.7) aiShot(p);
        else if (g.t > p.plan.t + 0.15) p.plan = evaluate(p, 0);
      }
    }

    // ---------- Passo do jogo ----------
    g.step = () => {
      g.t += DT; g.phaseT += DT;
      const s = P[g.server];
      if (g.phase === 'ready' || g.phase === 'serve') {
        const d = -sgn(s.team), q = (g.phaseT * 1.6) % 1;
        B.x = s.x + 0.3 * -d; B.z = s.z + d * 0.45;
        B.y = g.charging || g.toServe ? 0.93 : 0.12 + 0.85 * Math.abs(1 - 2 * q) ** 0.7;
        if (g.phase === 'ready' && g.phaseT > 0.7 && (g.phaseT > 3 || P.every(p => Math.hypot(p.x - p.spot.x, p.z - p.spot.z) < 0.25))) {
          setPhase('serve'); emit('serve', { human: s.human });
        }
      }
      if (g.phase === 'serve') {
        if (g.toServe) { const q = g.toServe; if (g.t >= q.t) { g.toServe = null; doServe(s, q.aim, q.power, q.sd, q.f); } }
        else if (s.human) { if (g.charging) g.charge = Math.min(1.12, g.charge + DT * 0.95); }
        else if (g.phaseT > g.aiServeAt) doServe(s, [-0.9, -0.9, 0.35, 0.85, 0.85][Math.floor(Math.random() * 5)] + (Math.random() - 0.5) * 0.25, clamp(s.skill.power + (Math.random() - 0.5) * 0.3, 0.1, 1) * (g.second ? 0.6 : 1), s.skill.sd * (g.second ? 0.45 : 0.85));
      }
      if (g.phase === 'rally') {
        for (const h of P) if (h.human && g.rally.last !== h.team) {
          const q = h.pre;      // clicou pouco antes de o rival bater: vale também
          if (q && !h.arm && (q.solto ? g.t - q.solto < 0.6 : g.t - q.t < 1.2)) h.arm = { type: q.type, t0: g.t, held: !q.solto, c: q.solto ? Math.min(1.12, (q.solto - q.t) * 1.3) : 0 };
          h.pre = null;
          if (h.arm && h.arm.held) h.arm.c = Math.min(1.12, h.arm.c + DT * 1.3);      // segurar carrega; soltar trava a força
          if (g.t > h.replan && h.plan) {
            // refaz o plano conforme a pessoa anda e troca de golpe
            h.replan = g.t + 0.1; predict();
            const e = dentro() ? evaluate(h, 0) : null;
            if (!dentro()) h.plan = null;
            if (e) { e.from = h.plan.from; e.sua = h.plan.sua; if (h.plan.t > g.t) h.plan = e; }
          }
        }
        for (const p of P) { tryHit(p); if (g.phase !== 'rally') break; }
      }
      P.forEach(stepPlayer);
      if (g.phase === 'rally' || g.phase === 'dead' || g.phase === 'over') stepBall(B, onBall, 1);
      if (g.phase === 'rally' && g.phaseT > 90) endRally(g.rally.last, 'Fim do ponto', 'winner');
      if (g.phase === 'dead' && g.phaseT > (g.result === 'second' || g.result === 'let' ? 1.3 : g.result === 'match' ? 3 : 1.7)) {
        if (m.winner >= 0) { setPhase('over'); emit('over', { winner: m.winner }); }
        else startPoint(g.result === 'second' || (g.result === 'let' && g.second));
      }
    };
    startPoint(false);
    return g;
  }

  root.Padel = { anda, PIQUE, CATS, CERTA, catIndex, createGame, newMatch, addPoint, server, pointLabels, solve, stepBall, sideGlass, DT, W, L, SL, netH };
  if (typeof module !== 'undefined') module.exports = root.Padel;
})(typeof window !== 'undefined' ? window : globalThis);
