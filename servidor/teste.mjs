// node servidor/teste.mjs : sobe o servidor e confere criar, entrar, repassar, cair, voltar e os limites
import { spawn } from 'node:child_process'; import assert from 'node:assert'; import WebSocket from 'ws'; import { fileURLToPath } from 'node:url';
const P = 18080 + Math.floor(Math.random() * 900), srv = spawn(process.execPath, [fileURLToPath(new URL('index.mjs', import.meta.url))], { env: { ...process.env, PORTA: P, ORIGENS: 'https://jogo.teste', ESPERA_MS: 700 } });
await new Promise(r => srv.stdout.once('data', r));
const espera = ms => new Promise(r => setTimeout(r, ms));
async function abre(origin = 'https://jogo.teste') {
  const w = new WebSocket(`ws://127.0.0.1:${P}`, { origin }); w.fila = []; w.quem = []; w.on('message', b => { const m = JSON.parse(b), q = w.quem.shift(); q ? q(m) : w.fila.push(m); });
  await new Promise((ok, no) => { w.on('open', ok); w.on('error', no); });
  w.diz = o => w.send(JSON.stringify(o)); w.ouve = () => (w.fila.length ? Promise.resolve(w.fila.shift()) : new Promise(r => w.quem.push(r))); return w;
}
try {
  await assert.rejects(abre('https://outro.site'), /403/);
  const a = await abre(), b = await abre(), c = await abre(); a.diz({ t: 'cria', jogo: 'padel', info: { m: 'rival' } }); const s = await a.ouve(); assert.match(s.c, /^\d{4}$/); assert.equal(s.dono, s.eu);
  a.diz({ t: 'p', d: { j: { v: 1 } } });
  b.diz({ t: 'entra', jogo: 'tenis', c: s.c }); assert.equal((await b.ouve()).por, 'outro-jogo');
  b.diz({ t: 'entra', jogo: 'padel', c: '0000' }); assert.equal((await b.ouve()).por, 'nao-existe');
  b.diz({ t: 'entra', jogo: 'padel', c: s.c }); const e = await b.ouve(); assert.deepEqual(e.outro.d, { j: { v: 1 } }); assert.equal(e.info.m, 'rival'); assert.equal(e.dono, s.eu); assert.equal((await a.ouve()).t, 'chegou');
  c.diz({ t: 'entra', jogo: 'padel', c: s.c }); assert.equal((await c.ouve()).por, 'cheia');
  b.diz({ t: 'p', d: { i: { x: 1 } } }); assert.deepEqual((await a.ouve()).d, { i: { x: 1 } });
  b.terminate(); let m = await a.ouve(); assert(m.t === 'saiu' && !m.fim);
  c.diz({ t: 'volta', c: s.c, eu: e.eu, chave: 'errada' }); assert.equal((await c.ouve()).por, 'nao-existe');
  const b2 = await abre(); b2.diz({ t: 'volta', c: s.c, eu: e.eu, chave: e.chave }); assert.equal((await b2.ouve()).eu, e.eu); m = await a.ouve(); assert.deepEqual([m.t, m.d], ['chegou', { i: { x: 1 } }]);
  b2.terminate(); await a.ouve(); m = await a.ouve(); assert(m.t === 'saiu' && m.fim, 'quem não volta perde o lugar');
  a.diz({ t: 'sai' }); await espera(80); c.diz({ t: 'entra', jogo: 'padel', c: s.c }); assert.equal((await c.ouve()).por, 'nao-existe');
  for (const lixo of ['{', '[]', '{"t":"__proto__"}', '{"t":"p","d":{"j":1}}']) c.send(lixo); c.diz({ t: 'eco', h: 5 }); assert.equal((await c.ouve()).h, 5);
  c.on('error', () => {}); const fim = new Promise(r => c.on('close', r)); c.send('x'.repeat(9000)); assert.equal(await fim, 1009);
  const r = await (await fetch(`http://127.0.0.1:${P}/saude`)).json(); assert(r.ok && r.salas === 0); console.log('servidor ok');
} finally { srv.kill(); }
process.exit(0);
