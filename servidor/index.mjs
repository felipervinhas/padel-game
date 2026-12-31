// Servidor de salas do CenterGame. Só repassa mensagens entre os dois aparelhos de uma sala: não calcula o jogo e não guarda nada em disco.
//   PORTA    porta local (padrão 8080)
//   ORIGENS  sites que podem usar, separados por vírgula (ex.: https://meujogo.com.br). Vazio = qualquer um
//   PROXY    1 quando há um nginx na frente, para ler o IP de verdade em X-Forwarded-For
import http from 'node:http'; import crypto from 'node:crypto'; import { WebSocketServer } from 'ws';
const { PORTA = process.env.PORT || 8080, ORIGENS = '', PROXY = '' } = process.env;
const origens = ORIGENS.split(',').map(s => s.trim().replace(/\/$/, '')).filter(Boolean);
const JOGOS = ['padel', 'tenis', 'beach', 'ping'], ESPERA = +process.env.ESPERA_MS || 180000;      // tempo guardado para quem caiu voltar
const MAX_SALAS = 2000, MAX_POR_IP = 12, MSG_POR_S = 90, TENTATIVAS = 30, MAX_BYTES = 8192, MAX_ESTADO = 12000;
const salas = new Map(), ips = new Map(), erros = new Map();
const manda = (ws, o) => { if (ws && ws.readyState === 1) ws.send(typeof o === 'string' ? o : JSON.stringify(o)); };
const obj = o => o && typeof o === 'object' && !Array.isArray(o);

function sorteia() { for (let i = 0; i < 60; i++) { const c = String(crypto.randomInt(1000, 10000)); if (!salas.has(c)) return c; } return ''; }
const outro = (s, g) => s.gente.find(x => x !== g);
function coloca(s, ws) {      // ocupa um lugar na sala
  const g = { id: crypto.randomBytes(6).toString('hex'), chave: crypto.randomBytes(16).toString('hex'), ws, estado: {}, some: null };
  s.gente.push(g); ws.sala = s; ws.eu = g; return g;
}
function apresenta(s, g) {
  const o = outro(s, g);
  manda(g.ws, { t: 'sala', c: s.c, jogo: s.jogo, info: s.info, eu: g.id, chave: g.chave, dono: s.gente[0].id, outro: o ? { de: o.id, d: o.estado, on: !!o.ws } : null });
}
function tira(s, g, fim) {
  clearTimeout(g.some); const o = outro(s, g); s.gente = s.gente.filter(x => x !== g); if (g.ws) { g.ws.sala = g.ws.eu = null; g.ws = null; }
  if (o) manda(o.ws, { t: 'saiu', de: g.id, fim });
  if (!s.gente.length || g.id === s.donoId) { salas.delete(s.c); for (const x of s.gente) { clearTimeout(x.some); if (x.ws) x.ws.sala = x.ws.eu = null; } s.gente = []; }      // sem o dono não há partida
}
function erro(ws, por) { manda(ws, { t: 'erro', por }); }

const RECEBE = {
  cria(ws, m) {
    if (ws.sala) tira(ws.sala, ws.eu, true);
    if (!JOGOS.includes(m.jogo) || !obj(m.info) || JSON.stringify(m.info).length > 400) return erro(ws, 'pedido');
    const c = salas.size < MAX_SALAS && sorteia(); if (!c) return erro(ws, 'lotado');
    const s = { c, jogo: m.jogo, info: m.info, gente: [], donoId: '' }; salas.set(c, s); const g = coloca(s, ws); s.donoId = g.id; apresenta(s, g);
  },
  entra(ws, m) {
    if (ws.sala) tira(ws.sala, ws.eu, true);
    const s = salas.get(String(m.c)), n = erros.get(ws.ip) || 0;
    if (n > TENTATIVAS) return erro(ws, 'calma');
    if (!s) { erros.set(ws.ip, n + 1); return erro(ws, 'nao-existe'); }
    if (s.jogo !== m.jogo) return manda(ws, { t: 'erro', por: 'outro-jogo', jogo: s.jogo });
    if (s.gente.length > 1) return erro(ws, 'cheia');
    const g = coloca(s, ws); apresenta(s, g); manda(s.gente[0].ws, { t: 'chegou', de: g.id, d: {} });
  },
  volta(ws, m) {      // caiu a conexão e voltou para o mesmo lugar
    const s = salas.get(String(m.c)), g = s && s.gente.find(x => x.id === m.eu && x.chave === m.chave); if (!g) return erro(ws, 'nao-existe');
    clearTimeout(g.some); if (g.ws && g.ws !== ws) { const v = g.ws; v.sala = v.eu = null; v.close(4001, 'trocou'); }
    g.ws = ws; ws.sala = s; ws.eu = g; apresenta(s, g); const o = outro(s, g); if (o) manda(o.ws, { t: 'chegou', de: g.id, d: g.estado });
  },
  p(ws, m) {      // estado: junta com o que já tinha e repassa
    const s = ws.sala, g = ws.eu; if (!s || !obj(m.d)) return;
    const novo = m.tudo ? {} : { ...g.estado }; for (const k of Object.keys(m.d).slice(0, 12)) { if (!/^[a-z]{1,8}$/.test(k)) continue; if (m.d[k] === null) delete novo[k]; else novo[k] = m.d[k]; }
    g.estado = novo; const o = outro(s, g); if (!o || !o.ws) return;
    if (o.ws.bufferedAmount > 48000 && m.d.j) return;      // internet lenta do outro lado: pula quadros, porque o próximo já traz tudo
    manda(o.ws, { t: 'p', de: g.id, d: m.d, tudo: m.tudo ? 1 : undefined });
  },
  sai(ws) { if (ws.sala) tira(ws.sala, ws.eu, true); },
  eco(ws, m) { manda(ws, { t: 'eco', h: +m.h || 0 }); }
};

const web = http.createServer((q, r) => {
  const ok = q.url === '/saude'; r.writeHead(ok ? 200 : 404, { 'Content-Type': 'application/json' }); r.end(ok ? JSON.stringify({ ok: true, salas: salas.size, ligados: wss.clients.size }) : '{}');
});
const wss = new WebSocketServer({ noServer: true, maxPayload: MAX_BYTES, perMessageDeflate: false });
web.on('upgrade', (q, soquete, cabeca) => {
  const nega = n => { soquete.write(`HTTP/1.1 ${n}\r\nConnection: close\r\n\r\n`); soquete.destroy(); };
  const ip = (PROXY && String(q.headers['x-forwarded-for'] || '').split(',').pop().trim()) || soquete.remoteAddress;
  if (origens.length && !origens.includes(String(q.headers.origin || ''))) return nega('403 Forbidden');
  if ((ips.get(ip) || 0) >= MAX_POR_IP) return nega('429 Too Many Requests');
  soquete.setNoDelay(true); wss.handleUpgrade(q, soquete, cabeca, ws => { ws.ip = ip; wss.emit('connection', ws); });
});
wss.on('connection', ws => {
  ips.set(ws.ip, (ips.get(ws.ip) || 0) + 1); ws.vivo = true; ws.cota = MSG_POR_S * 2; ws.quando = Date.now();
  ws.on('pong', () => { ws.vivo = true; }); ws.on('error', () => {});
  ws.on('message', (b, binario) => {
    const t = Date.now(); ws.vivo = true; ws.cota = Math.min(MSG_POR_S * 2, ws.cota + (t - ws.quando) / 1000 * MSG_POR_S); ws.quando = t;
    if (binario || (ws.cota -= 1) < 0) return ws.cota < -400 ? ws.close(4008, 'muitas mensagens') : undefined;
    let m; try { m = JSON.parse(b); } catch { return; }
    if (obj(m) && Object.hasOwn(RECEBE, m.t)) RECEBE[m.t](ws, m);
    if (ws.eu && JSON.stringify(ws.eu.estado).length > MAX_ESTADO) ws.close(4009, 'estado grande demais');
  });
  ws.on('close', () => {
    const n = (ips.get(ws.ip) || 1) - 1; n ? ips.set(ws.ip, n) : ips.delete(ws.ip);
    const s = ws.sala, g = ws.eu; if (!s || g.ws !== ws) return;
    g.ws = null; const o = outro(s, g); if (o) manda(o.ws, { t: 'saiu', de: g.id, fim: false }); g.some = setTimeout(() => tira(s, g, true), ESPERA);
  });
});
setInterval(() => { for (const ws of wss.clients) { if (!ws.vivo) ws.terminate(); else { ws.vivo = false; ws.ping(); } } }, 12000).unref();
setInterval(() => erros.clear(), 60000).unref();
web.listen(+PORTA, () => console.log(`salas do CenterGame na porta ${web.address().port}${origens.length ? ', para ' + origens.join(' ') : ''}`));
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => process.exit(0));
