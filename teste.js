// node teste.js : confere o placar e joga partidas inteiras sem desenhar nada.
const assert = require('assert');
const P = require('./sim.js');

// Placar
const mk = (o = {}) => P.newMatch({ length: 'set', ...o });
let m = mk();
for (let i = 0; i < 3; i++) { P.addPoint(m, 0); P.addPoint(m, 1); }
assert.deepEqual(P.pointLabels(m), ['40', '40']);
P.addPoint(m, 1); assert.deepEqual(P.pointLabels(m), ['40', 'V']);
P.addPoint(m, 0); assert.deepEqual(P.pointLabels(m), ['40', '40']);
P.addPoint(m, 0); assert.equal(P.addPoint(m, 0), 'game');
m = mk({ golden: true });
for (let i = 0; i < 3; i++) { P.addPoint(m, 0); P.addPoint(m, 1); }
assert.equal(P.addPoint(m, 1), 'game');
const game = (m, t) => { let r; for (let i = 0; i < 4; i++) r = P.addPoint(m, t); return r; };
m = mk();
for (let i = 0; i < 5; i++) { game(m, 0); game(m, 1); }
game(m, 0); game(m, 1);
assert(m.tb);
const seq = [];
for (let i = 0; i < 7; i++) { seq.push(P.server(m)); if (i < 6) P.addPoint(m, 0); }
assert.deepEqual(seq, [0, 2, 2, 1, 1, 3, 3]);
assert.equal(P.addPoint(m, 0), 'match'); assert.deepEqual(m.history, [[7, 6]]);
m = mk({ length: 'completa' });
for (let i = 0; i < 5; i++) game(m, 1);
assert.equal(game(m, 1), 'set'); assert.equal(m.winner, -1);
console.log('placar ok');

// Partidas inteiras em cada categoria, com quatro tipos de jogador no lugar da pessoa:
// computador = os quatro são do jogo; craque = sempre bate na hora certa;
// bom = falha em 12% das bolas; amador = se atrasa ou perde a hora em 30%
function play(cfg, erra) {
  const why = {}, types = {}; let shots = 0, pts = 0, over = false, mine = 0, atraso = 0.4, visto = null;
  const g = P.createGame(cfg, (e, d) => {
    if (e === 'point') { why[d.why] = (why[d.why] || 0) + 1; shots += d.shots; pts++; }
    if (e === 'fault') why[d.why] = (why[d.why] || 0) + 1;
    if (e === 'hit') { types[d.type] = (types[d.type] || 0) + 1; if (!d.id) mine++; }
    if (e === 'over') over = true;
  });
  let n = 0;
  while (!over && n++ < 120 * 60 * 60) {
    if (!cfg.demo) {
      if (g.phase === 'serve' && g.server === 0) { if (!g.charging) g.press('drive'); else if (g.charge > 0.7) g.release(); }
      const p = g.players[0];
      if (g.phase === 'rally' && p.plan && !p.arm && g.rally.last !== 0) {
        if (visto !== g.shots) { visto = g.shots; const r = Math.random(); atraso = r < erra * 0.4 ? -9 : r < erra ? 0.02 : 0.4; }
        if (p.plan.t - g.t < atraso) { g.input.x = Math.random() * 2 - 1; g.press(p.plan.y > 1.8 ? 'smash' : Math.random() < 0.3 ? 'lob' : 'drive'); }
      }
      if (!p.arm) g.input.x = 0;
    }
    g.step();
    for (const q of [g.ball, ...g.players]) assert(Number.isFinite(q.x + q.z), 'NaN');
  }
  assert(over, 'partida não terminou: ' + g.phase);
  return { why, types, shots, pts, win: g.m.winner, min: n / 7200, mine, won: g.m.stats.points[0] };
}
// A dupla conversa, mas ninguém avisa que a bola vai fora nem fala pela pessoa durante o ponto: quem decide é ela
{
  const F = require('./falas.js'), V = require('./vozes.js'), semVoz = new Set(); let falas = 0;
  for (let i = 0; i < 6; i++) {
    let g, over = false;
    const f = F.cria((quem, t) => { falas++; if (!V[quem][t]) semVoz.add(t); assert(quem === 0 || quem === 1); assert(!/vai fora|Fora!/.test(t), 'aviso de bola fora: ' + t); assert(quem || !g || g.phase !== 'rally', 'a pessoa falou sozinha: ' + t); });
    g = P.createGame({ level: P.CATS[i].id, length: 'rapida', assist: true, side: 'direita' }, (e, d) => {
      if (!g) return; f.evento(g, e, d);
      if (e === 'over') over = true;
    });
    for (let n = 0; !over && n < 120 * 60 * 60; n++) {
      const p = g.players[0];
      if (g.phase === 'serve' && g.server === 0) { if (!g.charging) g.press('drive'); else if (g.charge > 0.7) g.release(); }
      if (g.phase === 'rally' && p.plan && !p.arm && g.rally.last !== 0 && p.plan.t - g.t < 0.4) g.press('drive');
      g.step(); f.passo(g);
    }
  }
  assert.equal(semVoz.size, 0, 'falas sem gravação (rode conversor/vozes.mjs): ' + [...semVoz].join(' '));
  assert(falas > 30); console.log('conversa ok:', falas, 'falas, nenhum aviso de bola fora');
}

// Força do golpe: tocar manda fraca, soltar na marca manda forte, e segurar demais erra mais
{
  const jeito = solta => {
    const r = { v: {}, n: {}, pts: 0, fora: 0, ganhos: 0 };
    for (let i = 0; i < 5; i++) {
      let over = false;
      const g = P.createGame({ level: 'terceira', length: 'rapida', assist: true, side: 'direita' }, (e, d) => {
        if (e === 'hit' && !d.id && d.type !== 'serve') { r.v[d.type] = (r.v[d.type] || 0) + Math.hypot(g.ball.vx, g.ball.vz); r.n[d.type] = (r.n[d.type] || 0) + 1; }
        if (e === 'point') { r.pts++; r.fora += d.passou; r.ganhos += d.winner === 0; }
        if (e === 'over') over = true;
      });
      for (let n = 0; !over && n < 432000; n++) {
        const p = g.players[0];
        if (g.phase === 'serve' && g.server === 0) { if (!g.charging) g.press('drive'); else if (g.charge > 0.78) g.release(); }
        if (g.phase === 'rally' && p.plan && !p.arm && g.rally.last !== 0) { g.input.x = Math.random() * 2 - 1; g.press(p.plan.y > 1.8 ? 'smash' : Math.random() < 0.3 ? 'lob' : 'drive'); }
        if (p.arm && p.arm.held && p.arm.c >= solta) g.release();
        if (!p.arm) g.input.x = 0;
        g.step();
      }
      assert(over);
    }
    for (const k in r.v) r.v[k] /= r.n[k];
    return r;
  };
  const toque = jeito(0.05), marca = jeito(0.78), demais = jeito(9), pc = r => Math.round(100 * r.ganhos / r.pts) + '%';
  assert(marca.v.drive > toque.v.drive + 4 && marca.v.smash > toque.v.smash + 8, 'a força não muda o golpe');
  assert(!toque.fora && !marca.fora && demais.fora > 0, 'só segurar demais pode mandar a bola longe');
  console.log(`força ok: Bater de ${toque.v.drive.toFixed(0)} a ${marca.v.drive.toFixed(0)} m/s; pontos: toque ${pc(toque)}, na marca ${pc(marca)}, segurando demais ${pc(demais)}`);
}

// Jogadas: a paralela sai rente à lateral de quem bate; o lob curto cai na frente do lob fundo
{
  const quiques = {}; let jogada = null;
  for (let i = 0; i < 6; i++) {
    let over = false;
    const g = P.createGame({ level: 'quarta', length: 'rapida', assist: true, side: i % 2 ? 'direita' : 'esquerda' }, (e, d) => {
      if (e === 'hit') jogada = d.id || d.type === 'serve' ? null : d.jogada || (d.type === 'lob' ? 'fundo' : null);
      if (e === 'ball' && d.type === 'floor' && jogada && g.ball.z < 0) { (quiques[jogada] = quiques[jogada] || []).push([Math.abs(g.ball.x), -g.ball.z]); jogada = null; }
      if (e === 'over') over = true;
    });
    for (let n = 0; !over && n < 432000; n++) {
      const p = g.players[0];
      if (g.phase === 'serve' && g.server === 0) { if (!g.charging) g.press('drive'); else if (g.charge > 0.78) g.release(); }
      if (g.phase === 'rally' && p.plan && !p.arm && g.rally.last !== 0) { p.alvo = Math.random() < 0.5 ? 0.1 : 0.78; g.press(Math.random() < 0.6 ? 'lob' : 'drive'); }
      g.input.x = p.arm ? Math.sign(g.ball.x) : 0;
      if (p.arm && p.arm.held && p.arm.c >= p.alvo) g.release();
      g.step();
    }
    assert(over);
  }
  const media = (k, i) => quiques[k].reduce((a, q) => a + q[i], 0) / quiques[k].length;
  assert(media('paralela', 0) > 3.8, 'a paralela não está rente à lateral'); assert(media('curto', 1) < media('fundo', 1) - 1.5, 'o lob curto não está curto');
  console.log(`jogadas ok: paralela a ${(5 - media('paralela', 0)).toFixed(1)} m da lateral; lob curto cai a ${media('curto', 1).toFixed(1)} m da rede, fundo a ${media('fundo', 1).toFixed(1)} m`);
}

const N = +process.argv[2] || 8, so = process.argv[3], tabela = {};
assert.equal(P.CATS.length, 6); assert.equal(P.catIndex('dificil'), 3); assert.equal(P.catIndex('primeira'), 5); assert.equal(P.catIndex(undefined), 0);
for (const { id } of P.CATS) if (!so || so === id) for (const quem of ['computador', 'craque', 'bom', 'amador']) {
  const a = { why: {}, types: {}, shots: 0, pts: 0, w: 0, min: 0, mine: 0, won: 0 };
  for (let i = 0; i < N; i++) {
    const r = play({ level: id, length: 'rapida', demo: quem === 'computador', assist: true, side: i % 2 ? 'esquerda' : 'direita' }, { bom: 0.12, amador: 0.3 }[quem] || 0);
    for (const k of ['why', 'types']) for (const x in r[k]) a[k][x] = (a[k][x] || 0) + r[k][x];
    for (const k of ['shots', 'pts', 'min', 'mine', 'won']) a[k] += r[k];
    a.w += r.win === 0;
  }
  (tabela[quem] = tabela[quem] || []).push(a.won / a.pts);
  console.log(id.padEnd(9), quem.padEnd(10), 'pontos da pessoa', (100 * a.won / a.pts).toFixed(0) + '%', ' vitórias', (100 * a.w / N).toFixed(0) + '%', ' golpes/ponto', (a.shots / a.pts).toFixed(1), ' min', (a.min / N).toFixed(1));
  if (process.env.DETALHE) console.log('  ', JSON.stringify(a.why), JSON.stringify(a.types));
}
// a Primeira tem de ser bem mais difícil que a Sexta (o craque não entra: quase não erra, e em poucas partidas a sorte pesa)
if (!so) for (const q of ['bom', 'amador']) assert(tabela[q][5] < tabela[q][0] - 0.15, q + ': categorias sem diferença');

// ---------- Ping pong: placar e partidas inteiras ----------
{
  const P = require('./ping/sim.js'), ok = (c, t) => { if (!c) { console.error('ping: FALHOU ' + t); process.exit(1); } };
  const m = P.newMatch({ length: 'set' }), sq = []; for (let i = 0; i < 20; i++) { sq.push(P.server(m)); P.addPoint(m, i % 2); }
  ok(sq.join('') === '00110011001100110011', 'o saque troca a cada 2 pontos'); ok(P.server(m) === 0, '10 a 10: saca quem abriu'); P.addPoint(m, 0); ok(P.server(m) === 1 && !m.sets[0], '11 a 10 não fecha e o saque troca'); ok(P.addPoint(m, 0) === 'set' && P.server(m) === 1, '12 a 10 fecha e o outro abre o set seguinte');
  for (const c of P.CATS) { let sem = 0; const g = P.createGame({ level: c.id, length: 'rapida', demo: true }, (e, d) => { if (e === 'point' && !d.why) sem++; }); for (let i = 0; i < 120 * 1800 && g.phase !== 'over'; i++) g.step(); ok(g.phase === 'over' && !sem, 'partida até o fim na ' + c.nome); }
  // sem comando, a pessoa não anda nem bate
  { let bateu = 0; const g = P.createGame({ level: 'quarta', length: 'rapida' }, (e, d) => { if (e === 'hit' && d.id === 0) bateu++; }); g.m.turn = 1; for (let i = 0; i < 120 * 20; i++) { const x = g.players[0].x, r = g.phase === 'rally'; g.step(); if (r && g.phase === 'rally') ok(Math.abs(g.players[0].x - x) < 0.002, 'ninguém anda pela pessoa'); } ok(!bateu, 'ninguém bate pela pessoa'); }
  console.log('ping pong ok');
}

// ---------- Laço comprido: regras, placar e armadas inteiras ----------
{
  const L = require('./laco/sim.js'), ok = (c, t) => { if (!c) { console.error('laço: FALHOU ' + t); process.exit(1); } };
  { const g = L.createGame({ level: 'quarta' }); g.press(); while (!g.res && g.t < 60) g.step(); ok(g.cav.z === 0 && !g.res.boa && /limite/.test(g.res.porque), 'sem comando o cavalo não anda nem laça, e o boi passa do limite'); }
  { const m = L.newMatch(['Você', 'Téo'], 3); for (const b of [1, 0, 1, 1, 0, 1]) L.anota(m, b); ok(m.winner < 0 && m.subita && m.vez === 0, 'empate vai para a morte súbita'); L.anota(m, 1); ok(m.winner < 0, 'espera o outro laçar'); L.anota(m, 0); ok(m.winner === 0, 'quem errou perde'); }
  { const m = L.newMatch(['a', 'b', 'c'], 1); for (const b of [1, 0, 1]) L.anota(m, b); ok(m.fora[1] && m.vez === 0, 'só os empatados seguem'); L.anota(m, 0); ok(m.vez === 2, 'quem saiu não laça mais'); L.anota(m, 1); ok(m.winner === 2, 'vence quem acertou'); }
  ok(L.limite(0) === 100 && L.limite(2) === 60 && L.limite(9) === 40, 'a cancha encurta na morte súbita');
  for (const l of ['sexta', 'primeira']) for (let k = 0; k < 20; k++) { const m = L.newMatch(['a', 'b'], 3); let n = 0; while (m.winner < 0 && n++ < 400) { const g = L.createGame({ level: l, aperto: m.aperto || 0 }), b = L.bot(g, 0.1); while (!g.res) { b(); g.step(); } L.anota(m, g.res.boa); } ok(m.winner >= 0 && n < 120, `a prova termina na ${l} (${n} armadas)`); }
  let antes = 0; for (const c of [L.CATS[0], L.CATS[5]]) { let b = 0; for (let i = 0; i < 200; i++) { const r = L.armadaDoBot(c.id); ok(r.porque, 'armada até o fim'); b += r.boa; } ok(b / 200 > antes + 0.12, `o Téo laça melhor na ${c.nome} (${b / 2}%)`); antes = b / 200; }
  console.log('laço ok');
}
