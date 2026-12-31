// Jogo online para duas pessoas. Um aparelho (o anfitrião) roda a partida inteira; o outro (o convidado) manda os comandos
// e desenha o que recebe. Tudo vai pela "presença" da sala: sempre o estado completo, então mensagem perdida não faz falta.
// O convidado vê a quadra do lado dele: os jogadores são renumerados (ele é sempre o 0) e, se for rival, a quadra é girada.
const Online = (() => {
  const VER = 1, ATRASO = 0.1, r = (v, k = 100) => Math.round(v * k) / k, num = (v, d = 0) => (Number.isFinite(v) ? v : d);
  const lim = (v, a, b) => Math.max(a, Math.min(b, num(v)));
  const TROCA = { dupla: [1, 0, 2, 3], rival: [2, 3, 0, 1] }, TIPOS = ['drive', 'lob', 'smash'];
  let sala = null, abrindo = null, papel = null, modo = '', codigo = '', par = '', partida = 0, info = null;
  let evs = [], evN = 0, ultimoEnvio = 0, visto = 0, vistoC = 0, inT = 0, inEm = 0, avisa = null;
  const agora = () => performance.now(), temSala = () => !!(window.claude && window.claude.use);
  const poe = o => { if (sala) sala.presence(o).catch(() => {}); };
  const gente = () => (sala ? sala.peers() : []), eu = () => (gente().find(p => p.sameTab) || {}).peer;
  const acha = id => gente().find(p => p.peer === id && !p.sameTab);

  function conecta() {
    if (!abrindo) abrindo = (temSala() ? window.claude.use('room') : Promise.resolve(null)).then(s => { sala = s || null; if (!sala) abrindo = null; return !!sala; }, () => { abrindo = null; return false; });
    return abrindo;
  }
  function limpa() { papel = null; par = ''; evs = []; info = null; poe({ sala: null, quer: null, j: null, i: null }); }

  // ---------- Anfitrião ----------
  function cria(m, cfg) {
    limpa(); papel = 'anfitriao'; modo = m; codigo = String(1000 + Math.floor(Math.random() * 9000));
    poe({ sala: { v: VER, c: codigo, m, nivel: cfg.level, livre: true } }); return codigo;
  }
  // Alguém pediu para entrar nesta sala? (também serve para quem caiu e voltou)
  function procura() {
    if (papel !== 'anfitriao' || (par && acha(par))) return false;
    const q = gente().find(p => !p.sameTab && p.presence.quer && p.presence.quer.c === codigo && p.presence.quer.de === eu());
    if (!q) return false;
    par = q.peer; visto = vistoC = 0; inT = 0; return true;
  }
  function novaPartida(cfg) { partida = Date.now() % 1e9; evs = []; visto = vistoC = inT = 0; poe({ sala: { v: VER, c: codigo, m: modo, nivel: cfg.level, livre: false } }); }
  function grava(g, e, d) {
    if (papel !== 'anfitriao' || !g || e === 'timing' || e === 'serve') return;
    const b = g.ball, o = {}; for (const k of Object.keys(d || {})) if (['string', 'number', 'boolean'].includes(typeof d[k])) o[k] = typeof d[k] === 'number' ? r(d[k]) : d[k];
    evs.push({ n: ++evN, t: r(g.t, 1000), e, d: o, b: [r(b.x), r(b.y), r(b.z), r(b.vy)], q: agora() });
  }
  const ajudaDoPar = () => { const p = acha(par); return !!(p && p.presence.quer && p.presence.quer.ajuda); };
  // Passa para a partida os comandos que chegaram do convidado
  function aplica(g) {
    const p = acha(par), i = p && p.presence.i; if (!i || i.v !== partida) return;
    const id = modo === 'dupla' ? 1 : 2, k = modo === 'rival' ? -1 : 1, q = g.players[id];
    if (i.t !== inT) { inT = i.t; inEm = agora(); }
    const x = lim(i.x, -1, 1), z = lim(i.z, -1, 1); q.input.x = x * k; q.input.z = z * k;
    if (num(i.k) > vistoC) { vistoC = i.k; g.cancela(id); }
    if (num(i.n) > visto && TIPOS.includes(i.tipo)) { visto = i.n; q.solto = false; g.press(i.tipo, id); }
    if (i.solto && num(i.n) === visto && !q.solto) { q.solto = true; g.release(id, lim(i.c, 0, 1.12)); }
  }
  const parado = () => { const p = acha(par); return !p ? 'Esperando o outro jogador voltar' : p.presence.i && p.presence.i.v === partida && p.presence.i.pausa ? 'O outro jogador pausou' : ''; };
  function envia(g, pausa, ja) {
    const t = agora(); if (papel !== 'anfitriao' || !par || !partida || (!ja && t - ultimoEnvio < 32)) return; ultimoEnvio = t;
    evs = evs.filter(e => t - e.q < 1500).slice(-14);
    const b = g.ball, R = g.rally, m = g.m;
    poe({ j: {
      v: partida, t: r(g.t, 1000), ph: g.phase, pt: r(g.phaseT), sv: g.server, sd: g.serveSide, sg: g.second, sh: g.shots, f: g.fest === undefined ? -1 : g.fest,
      b: [r(b.x, 1000), r(b.y, 1000), r(b.z, 1000), r(b.vx), r(b.vy), r(b.vz)], r: R ? [R.last, R.lastPlayer, R.bounces, !!R.serve, R.lastType] : 0,
      p: g.players.map(p => [r(p.x, 1000), r(p.z, 1000), r(p.vx), r(p.vz), p.human ? 1 : 0,
        p.plan ? [r(p.plan.t, 1000), r(p.plan.x), r(p.plan.y), r(p.plan.z), r(p.plan.sx), p.plan.b, p.plan.sua === false ? 0 : 1] : 0,
        p.swing && g.t - p.swing.t < 1.2 ? [r(p.swing.t, 1000), p.swing.type, r(p.swing.x), r(p.swing.y), r(p.swing.z), p.swing.right ? 1 : 0] : 0, p.arm ? 1 : 0]),
      c: [g.charging ? 1 : 0, r(g.charge), g.toServe ? r(g.toServe.t, 1000) : 0, r(num(g.aiServeAt))], l: g.landing ? [r(g.landing.x), r(g.landing.z)] : 0, q: g.queda ? [r(g.queda.x), r(g.queda.z)] : 0,
      m: { pts: m.pts, games: m.games, sets: m.sets, history: m.history, tb: m.tb, tbStart: m.tbStart, turn: m.turn, winner: m.winner, golden: m.golden, stats: m.stats },
      e: evs.map(e => [e.n, e.t, e.e, e.d, e.b]), pausa: !!pausa, a: [inT, r(t - inEm)]
    } });
  }

  // ---------- Convidado ----------
  const salas = () => gente().filter(p => !p.sameTab && p.presence.sala && p.presence.sala.v === VER && p.presence.sala.livre && TROCA[p.presence.sala.m] && /^\d{4}$/.test(p.presence.sala.c))
    .map(p => ({ de: p.peer, c: p.presence.sala.c, m: p.presence.sala.m, nivel: String(p.presence.sala.nivel) }));
  function entra(s, ajuda) { limpa(); papel = 'convidado'; modo = s.m; codigo = s.c; par = s.de; info = s; partida = 0; poe({ quer: { c: s.c, de: s.de, ajuda: !!ajuda } }); }
  const recebido = () => { const p = acha(par), j = p && p.presence.j; return j && j.b && j.p && j.p.length === 4 ? j : null; };
  // Partida nova do anfitrião que este aparelho ainda não abriu
  const chamou = () => { const j = papel === 'convidado' && recebido(); return j && j.v !== partida && j.ph !== 'over' ? j : null; };

  function remoto(emit, ajuda) {
    const T = TROCA[modo], k = modo === 'rival' ? -1 : 1, tm = t => (t < 0 ? t : k < 0 ? 1 - t : t), par2 = a => (k < 0 ? [a[1], a[0]] : a).map(v => num(+v));
    const inp = { v: partida = recebido().v, t: 0, x: 0, z: 0, n: 0, tipo: 'drive', solto: true, c: 0, k: 0, pausa: false };
    let buf = [], off = null, evU = null, hist = [], me = null, aperto = 0, acc = 0, ultimo = null, enviado = 0;
    const g = { remoto: true, input: { x: 0, z: 0 }, players: [0, 1, 2, 3].map(id => ({ id, team: id >> 1, x: 0, z: id < 2 ? 7 : -7, vx: 0, vz: 0, human: id === 0, plan: null, swing: null, arm: null, skill: {} })), ball: { x: 0, y: 1, z: 0, vx: 0, vy: 0, vz: 0 }, path: [], charging: false, charge: 0, rally: null, shots: 0, fest: -1, t: 0, phase: 'ready', phaseT: 0, server: 0, serveSide: 1, m: null };
    let arm = null;
    const manda = ja => { const t = agora(); if (!ja && t - enviado < 32) return; enviado = t; inp.t = Math.round(t); inp.x = r(g.input.x); inp.z = r(g.input.z); poe({ i: Object.assign({}, inp) }); };
    g.press = tipo => {
      if (g.phase === 'serve' && g.server === 0) { if (g.toServe) return; g.charging = true; g.charge = 0; }
      else if (g.phase !== 'rally') return;
      inp.n++; inp.tipo = tipo; inp.solto = false; inp.c = 0; aperto = agora(); arm = g.phase === 'rally' ? { type: tipo, held: true, c: 0 } : null; manda(true);
    };
    g.release = () => {
      if (inp.solto) return; const s = (agora() - aperto) / 1000;
      inp.solto = true; inp.c = r(Math.min(1.12, g.charging ? s * 0.95 : s * 1.3), 1000); g.charging = false; if (arm) arm.held = false; manda(true);
    };
    g.cancela = () => { inp.k++; inp.solto = true; g.charging = false; arm = null; manda(true); };
    g.pausa = v => { inp.pausa = v; manda(true); };
    g.espera = () => { const j = recebido(); return !acha(par) || !j ? 'Esperando o outro jogador voltar' : j.v === partida && j.pausa ? 'O outro jogador pausou' : ''; };
    const placar = m => { g.m = { pts: par2(m.pts), games: par2(m.games), sets: par2(m.sets), history: m.history.map(par2), tb: !!m.tb, tbStart: num(m.tbStart), turn: num(m.turn), golden: !!m.golden, winner: tm(num(m.winner, -1)), order: [0, 2, 1, 3].map(i => T[i]), stats: { points: par2(m.stats.points), winners: par2(m.stats.winners), errors: par2(m.stats.errors), longest: num(m.stats.longest) } }; };
    placar(recebido().m);
    g.passo = dt => {
      const j = recebido(), nw = agora() / 1000;
      if (j && j !== ultimo && j.v === partida) {
        ultimo = j; const o = nw - j.t; off = off === null || Math.abs(o - off) > 0.4 ? o : off + (o - off) * 0.06;
        if (buf.length && j.t < buf[buf.length - 1].t) buf = []; buf.push(j); if (buf.length > 20) buf.shift(); placar(j.m);
        // acerta aos poucos a posição prevista aqui com a verdadeira
        const h = hist.length && hist.find(q => q.t >= num(j.a[0]) + num(j.a[1])), w = j.p[T[0]];
        if (h && me) { const ex = w[0] * k - h.x, ez = w[1] * k - h.z, f = Math.hypot(ex, ez) > 2 ? 1 : 0.2; me.x += ex * f; me.z += ez * f; hist.forEach(q => { q.x += ex * f; q.z += ez * f; }); }
      }
      manda(); if (!buf.length) return;
      const fim = buf[buf.length - 1], rt = Math.max(buf[0].t, Math.min(fim.t + 0.06, nw - off - ATRASO)); let i = buf.length - 1; while (i > 0 && buf[i].t > rt) i--;
      const A = buf[i], C = buf[i + 1] || A, u = C === A ? 0 : (rt - A.t) / (C.t - A.t), sobra = C === A ? rt - A.t : 0, mix = (a, c, v, s) => (Math.abs(c - a) > s ? (u > 0.5 ? c : a) : a + (c - a) * u + v * sobra);
      g.t = rt; const fase = g.phase; g.phase = String(A.ph); g.phaseT = A.pt + rt - A.t; g.server = T[A.sv]; g.serveSide = A.sd * k; g.second = !!A.sg; g.shots = num(A.sh); g.fest = tm(num(A.f, -1));
      g.rally = A.r ? { last: tm(A.r[0]), lastPlayer: T[A.r[1]], bounces: A.r[2], serve: !!A.r[3], lastType: A.r[4] } : null;
      const b = g.ball; b.x = mix(A.b[0], C.b[0], A.b[3], 2) * k; b.y = Math.max(0.03, mix(A.b[1], C.b[1], A.b[4], 2)); b.z = mix(A.b[2], C.b[2], A.b[5], 2) * k; b.vx = A.b[3] * k; b.vy = A.b[4]; b.vz = A.b[5] * k;
      g.landing = A.l ? { x: A.l[0] * k, z: A.l[1] * k } : null; g.queda = A.q ? { x: A.q[0] * k, z: A.q[1] * k } : null;
      g.players.forEach((p, n) => {
        const a = A.p[T[n]], c = C.p[T[n]], l = a[5], s = a[6];
        p.x = mix(a[0], c[0], a[2], 2) * k; p.z = mix(a[1], c[1], a[3], 2) * k; p.vx = a[2] * k; p.vz = a[3] * k; p.human = !!a[4];
        p.plan = l ? { t: l[0], x: l[1] * k, y: l[2], z: l[3] * k, sx: l[4] * k, b: l[5], sua: !!l[6] } : null; p.swing = s ? { t: s[0], type: String(s[1]), x: s[2] * k, y: s[3], z: s[4] * k, right: !!s[5] } : null; p.arm = n && a[7] ? { c: 0, held: false } : null;
      });
      const meu = g.players[0], vez = g.phase === 'serve' && g.server === 0;
      g.toServe = A.c[2] ? { t: A.c[2] } : null; g.aiServeAt = A.c[3];
      if (g.server !== 0) { g.charging = !!A.c[0]; g.charge = A.c[1]; } else if (g.charging) { if (vez) g.charge = Math.min(1.12, (agora() - aperto) / 1000 * 0.95); else g.charging = false; }
      // Você anda na hora, sem esperar a resposta do outro aparelho
      if (fim.ph === 'rally' && !ajuda && !fim.pausa) {
        if (!me) { me = { team: 0, x: meu.x, z: meu.z, vx: meu.vx, vz: meu.vz }; hist = []; acc = 0; }
        const n = Math.hypot(g.input.x, g.input.z), v = n > 0.15 ? 5 * (fim.q && tm(fim.r[0]) !== 0 ? Padel.PIQUE : arm && arm.held ? 0.65 : 1) / Math.max(1, n) : 0;
        acc += dt; while (acc >= Padel.DT) { acc -= Padel.DT; Padel.anda(me, g.input.x * v, g.input.z * v); }
        hist.push({ t: agora(), x: me.x, z: me.z }); if (hist.length > 90) hist.shift();
        meu.x = me.x; meu.z = me.z; meu.vx = me.vx; meu.vz = me.vz;
      } else me = null;
      if (g.phase !== 'rally' && fase === 'rally') arm = null;
      if (arm && arm.held) arm.c = Math.min(1.12, (agora() - aperto) / 1000 * 1.3);
      meu.arm = arm && g.rally && g.rally.last !== 0 ? arm : null;
      const novos = fim.e.filter(e => e[0] > (evU === null ? 0 : evU) && e[1] <= rt + 0.02);
      if (evU === null) { evU = 0; for (const e of fim.e) if (e[1] < rt - 0.5) evU = Math.max(evU, e[0]); }
      for (const [id, , e, d0, q] of novos) {
        if (id <= evU) continue; evU = id; const d = Object.assign({}, d0), volta = Object.assign({}, b);
        if (d.id !== undefined) d.id = T[d.id]; if (d.server !== undefined) d.server = T[d.server]; if (d.winner !== undefined) d.winner = tm(d.winner);
        if (e === 'hit' && d.id < 2) arm = null;
        b.x = q[0] * k; b.y = q[1]; b.z = q[2] * k; b.vy = q[3]; emit(String(e), d); Object.assign(b, volta);
      }
    };
    return g;
  }
  return { temSala, conecta, limpa, cria, procura, novaPartida, grava, aplica, ajudaDoPar, parado, envia, salas, entra, chamou, remoto, papel: () => papel, modo: () => modo, info: () => info, vivo: () => !!acha(par) };
})();
