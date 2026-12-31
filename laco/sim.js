// Simulação do laço comprido: cavalo, boi, laço, regras e placar. Não desenha nada, então roda igual no navegador e no Node.
// Eixos em metros: x = largura da cancha, z = comprimento (a largada é em z = 0 e o limite em z = 100).
(function (root) {
  const DT = 1 / 120, LIMITE = 100, LARG = 4.6, FOCINHO = 1.25, ASPAS = 1.2, ANCA = 1.0, MIN = 3, MAX = 8.6;      // MIN e MAX: até onde vai a armada, contado da mão do laçador
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  // boi: velocidade dele. giro: segundos para a força ir do mínimo ao máximo. tol: quanto a armada perdoa. zig: quanto o boi foge para os lados. bot: erro do Téo
  const CATS = [
    { id: 'sexta', nome: 'Sexta', boi: 8.0, giro: 1.7, tol: 1.4, zig: 0.7, bot: 1.4 },
    { id: 'quinta', nome: 'Quinta', boi: 8.6, giro: 1.5, tol: 1.26, zig: 1.1, bot: 1.0 },
    { id: 'quarta', nome: 'Quarta', boi: 9.2, giro: 1.35, tol: 1.13, zig: 1.6, bot: 0.66 },
    { id: 'terceira', nome: 'Terceira', boi: 9.8, giro: 1.2, tol: 1.02, zig: 2.1, bot: 0.42 },
    { id: 'segunda', nome: 'Segunda', boi: 10.4, giro: 1.08, tol: 0.93, zig: 2.6, bot: 0.22 },
    { id: 'primeira', nome: 'Primeira', boi: 11, giro: 0.96, tol: 0.85, zig: 3.1, bot: 0.08 }
  ];
  const catIndex = id => Math.max(0, CATS.findIndex(c => c.id === id));
  const voo = d => 0.36 + d * 0.036, dist = c => MIN + clamp(c, 0, 1) * (MAX - MIN);

  // Na morte súbita a cancha encurta quando todos acertam, como nas provas de verdade, e a armada perdoa menos
  const limite = k => [LIMITE, 80, 60, 50, 40][Math.min(4, k)];

  // ---------- Uma armada ----------
  function createGame(cfg, emit) {
    emit = emit || (() => {}); const aperto = cfg.aperto || 0, base = CATS[catIndex(cfg.level)], cat = Object.assign({}, base, { tol: base.tol * Math.max(0.4, 0.92 ** aperto) }), sorte = cfg.sorte || Math.random;
    const g = { cat, cfg, limite: limite(aperto), t: 0, fase: 'brete', faseT: 0, input: { x: 0, z: 0 }, arma: false, c: 0, sobe: 1, cav: { x: 2, z: 0, v: 0, vx: 0 }, boi: { x: -0.4, z: 6.2, v: 0, vx: 0, alvo: -0.4, muda: 0 }, voo: null, res: null };
    const h = g.cav, b = g.boi, fase = f => { g.fase = f; g.faseT = 0; }, gauss = () => (sorte() + sorte() + sorte() - 1.5) * 1.15;
    // distância certa agora: onde as aspas vão estar quando o laço chegar, vista da mão do laçador
    g.falta = () => { let d = b.z + ASPAS - h.z - 0.3; for (let i = 0; i < 4; i++) d = b.z + ASPAS - h.z - 0.3 + (b.v - h.v) * voo(d); return d; };
    g.certa = () => (g.falta() - MIN) / (MAX - MIN);
    g.folga = () => 0.72 * cat.tol / (MAX - MIN);      // meia largura da faixa amarela
    g.press = () => { if (g.fase === 'brete') { fase('corre'); g.solto = 0; emit('solta'); return; } if (g.fase === 'corre' && !g.voo) { g.arma = true; g.c = 0; g.sobe = 1; emit('arma'); } };
    g.release = () => {
      if (!g.arma || g.fase !== 'corre') return; g.arma = false; const d = dist(g.c), T = voo(d);
      g.voo = { t0: g.t, T, d, x: h.x + g.input.x * 0.8 + h.vx * T * 0.5 + gauss() * 0.05, z: h.z + 0.3 + d + h.v * T + gauss() * 0.05 }; emit('joga', { d });
    };
    g.cancela = () => { g.arma = false; g.c = 0; };
    function fim(boa, porque) { g.res = { boa, porque }; fase(boa ? 'boa' : 'branca'); g.arma = false; emit('fim', g.res); }
    g.step = () => {
      g.t += DT; g.faseT += DT; const i = g.input, n = Math.max(1, Math.hypot(i.x, i.z)), corre = g.fase === 'corre', a = (k, v, alvo) => v + (alvo - v) * (1 - Math.exp(-k * DT));
      if (g.fase === 'brete') return;
      // cavalo: só acelera, freia e abre para o lado por ordem de quem joga
      if (corre) { if (i.z < -0.25) h.v = Math.min(12.6, h.v + 6.2 * -i.z / n * DT); else if (i.z > 0.25) h.v = Math.max(0, h.v - 9 * i.z / n * DT); h.vx = a(7, h.vx, i.x / n * Math.min(3.8, h.v * 0.6)); }
      else { h.v = a(g.res && g.res.boa ? 1.9 : 1.1, h.v, 0); h.vx = a(5, h.vx, 0); }
      // boi: sai do brete e foge, cada categoria mais ligeira
      if (corre || g.fase === 'branca') { b.v = a(1.5, b.v, cat.boi); if (g.t > b.muda && corre) { b.muda = g.t + 0.8 + sorte() * 1.3; b.alvo = clamp(b.x + (sorte() * 2 - 1) * cat.zig * 1.5, -LARG + 0.8, LARG - 0.8); } b.vx = a(4, b.vx, clamp((b.alvo - b.x) * 1.8, -cat.zig, cat.zig)); }
      else { b.v = a(1.5, b.v, 0); b.vx = a(3, b.vx, 0); }
      h.x = clamp(h.x + h.vx * DT, h.z > -1.6 && h.z < 9 ? 1.35 : -LARG, LARG);      // o brete ocupa o lado esquerdo da largada
      h.z += h.v * DT; b.x = clamp(b.x + b.vx * DT, -LARG + 0.4, LARG - 0.4); b.z += b.v * DT;
      const perto = b.z - ANCA - FOCINHO - h.z; if (perto < 0.25 && Math.abs(b.x - h.x) < 0.85) { h.z = b.z - ANCA - FOCINHO - 0.25; h.v = Math.min(h.v, b.v); } else if (h.z > b.z - 1.6) { h.z = b.z - 1.6; h.v = Math.min(h.v, b.v); }
      if (!corre) return;
      if (g.arma) { g.c += g.sobe * DT / cat.giro; if (g.c >= 1) { g.c = 1; g.sobe = -1; } if (g.c <= 0) { g.c = 0; g.sobe = 1; } }      // a força sobe e desce enquanto o botão está preso
      const v = g.voo;
      if (v && g.t >= v.t0 + v.T) {
        const ex = v.x - b.x, ez = v.z - (b.z + ASPAS), e = Math.hypot(ex / 0.62, ez / 0.72) / cat.tol; v.ex = ex; v.ez = ez;
        if (e <= 1) return fim(true, 'Duas aspas'); if (e < 1.32) return fim(false, 'Pegou uma aspa só');
        return fim(false, Math.abs(ez) / 0.72 > Math.abs(ex) / 0.62 ? (ez > 0 ? 'Passou por cima do boi' : 'O laço ficou curto') : 'Caiu do lado do boi');
      }
      if (!v && b.z + ASPAS > g.limite) fim(false, `Passou do limite dos ${g.limite} metros`);
    };
    return g;
  }

  // Laçador do computador: usa os mesmos comandos de uma pessoa
  function bot(g, erro, sorte = Math.random) {
    let alvo = null, espera = 0.6 + sorte() * 0.5, gap = 5.4 + sorte() * 1.6;
    return () => {
      const h = g.cav, b = g.boi, i = g.input; if (g.fase === 'brete') { g.press(); return; } if (g.fase !== 'corre' || g.voo) { i.x = i.z = 0; return; }
      const dx = b.x + b.vx * 0.35 - h.x, f = b.z + ASPAS - h.z; i.x = Math.abs(dx) > 0.12 ? clamp(dx * 1.6, -1, 1) : 0; i.z = f > gap + 0.5 ? -1 : f < gap - 0.4 ? 0.6 : 0;
      if (!g.arma) { if (g.t > espera + 1 && f < gap + 1.6 && Math.abs(dx) < 0.8) { g.press(); alvo = (sorte() + sorte() + sorte() - 1.5) * erro * 2.7 / (MAX - MIN); } }
      else if (Math.abs(g.c - g.certa() - alvo) < 0.02 && Math.abs(dx) < 0.55) { i.x = 0; g.release(); }
    };
  }
  // Corre a armada inteira do computador de uma vez e diz se foi boa
  function armadaDoBot(level, aperto) { const g = createGame({ level, aperto }), b = bot(g, CATS[catIndex(level)].bot); for (let k = 0; k < 120 * 30 && !g.res; k++) { b(); g.step(); } return g.res || { boa: false, porque: '' }; }

  // ---------- Placar: n armadas para cada um; empate vai para a morte súbita, uma armada por vez ----------
  const newMatch = (gente, n) => ({ n, gente, arm: gente.map(() => []), vez: 0, winner: -1, stats: gente.map(() => ({ seguidas: 0, melhor: 0 })) });
  const boas = (m, q) => m.arm[q].filter(Boolean).length;
  function anota(m, boa) {
    const q = m.vez, s = m.stats[q]; m.arm[q].push(!!boa); s.seguidas = boa ? s.seguidas + 1 : 0; s.melhor = Math.max(s.melhor, s.seguidas);
    if (m.gente.length === 1) { if (m.arm[0].length >= m.n) m.winner = 0; return; }
    const vivos = m.fora ? m.gente.map((_, k) => k).filter(k => !m.fora[k]) : m.gente.map((_, k) => k), pos = vivos.indexOf(q);
    if (pos < vivos.length - 1) { m.vez = vivos[pos + 1]; return; }
    m.vez = vivos[0]; if (m.arm[vivos[0]].length < m.n) return;      // ainda faltam armadas
    const pontos = vivos.map(k => (m.subita ? (m.arm[k][m.arm[k].length - 1] ? 1 : 0) : boas(m, k))), mx = Math.max(...pontos), fica = vivos.filter((_, k) => pontos[k] === mx);
    if (fica.length === 1) { m.winner = fica[0]; return; }
    if (!m.subita) { m.subita = true; m.aperto = 0; } else m.aperto = Math.max(0, m.aperto + (mx ? 1 : -1));      // todos acertaram: encurta; todos erraram: abre de novo
    m.fora = m.gente.map((_, k) => !fica.includes(k)); m.vez = fica[0];
  }
  root.Laco = { DT, LIMITE, LARG, ASPAS, MIN, MAX, CATS, catIndex, createGame, bot, armadaDoBot, limite, newMatch, anota, boas, voo, dist };
  if (typeof module !== 'undefined') module.exports = root.Laco;
})(typeof window !== 'undefined' ? window : globalThis);
