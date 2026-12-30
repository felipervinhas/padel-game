// Grava as falas da dupla no ElevenLabs (pago) e junta em vozes/voce.mp3 e vozes/nico.mp3.
//   node conversor/vozes.mjs --custo                 só mostra a conta
//   node conversor/vozes.mjs --gravar --env arquivo  grava o que falta; a chave ELEVENLABS_API_KEY vem do ambiente ou do arquivo
// As gravações soltas ficam em originais/vozes (fora do git): frase já gravada não é paga de novo. Precisa do ffmpeg.
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), SOLTAS = path.join(RAIZ, 'originais/vozes'), arg = n => process.argv.includes(n);
const P = createRequire(import.meta.url)('../sim.js'), F = createRequire(import.meta.url)('../falas.js');
const VOZES = [['voce', 'Lucas', '7lu3ze7orhWaNeSPowWx'], ['nico', 'Lendário', '4za2kOXGgUd57HRSQ1fn']], MODELO = 'eleven_v3', POR_LETRA = 0.4;     // créditos por letra medidos em dez/2026
const CALMA = /^(Tranquilo|Relaxa|Acontece|Calma|Foi mal|Erro meu|Essa eu devia|Que bola deles|Essa foi boa|Jogamos|Revanche|Esquece|Bora buscar o próximo|Opa|Ufa|Essa cansou)/;
const FESTA = /^(Que |Boa|Craque|Pra fora da quadra|Isso|Eles sentiram|Game nosso|O set|Ganhamos|Vamos|Bora|Valeu|Mais um|Fecha|Segura|Esse a gente|Capricha|Manda|Ponto de ouro)/;
const comTom = t => (CALMA.test(t) ? '[calm] ' : FESTA.test(t) ? '[excited] ' : '[shouts] ') + t;

// ---------- Tudo o que cada um pode dizer ----------
const ditas = [new Set(), new Set()], nota = (q, l) => l.forEach(t => ditas[q].add(t));
for (const winner of [0, 1]) for (const kind of ['winner', 'error']) for (const lastPlayer of winner === (kind === 'error' ? 1 : 0) ? [0, 1] : [2, 3]) for (const why of ['Fora', 'Saiu por 3!']) for (const lastType of ['drive', 'smash']) for (const shots of [5, 30]) for (const res of ['point', 'game', 'set', 'match']) for (let i = 0; i < 8; i++)
  F.cria(() => {}, nota).evento({ t: 0, rally: { lastPlayer, lastType } }, 'point', { winner, kind, why, shots, res });
for (const pts of [[0, 0], [1, 0], [3, 0], [0, 3], [3, 3]]) for (const golden of [true, false]) for (const second of [true, false]) for (const server of [0, 1, 2]) for (let i = 0; i < 30; i++) {
  const f = F.cria(() => {}, nota), g = { t: 0, m: { pts, golden, tb: false } }; f.evento(g, 'newpoint', { server: 2 }); f.evento(g, 'newpoint', { server, second }); f.evento(g, 'fault', { why: 'Saque fora', server });
}
for (let k = 0; k < 36; k++) {                     // o resto depende da jogada: sai de partidas simuladas
  let g, fim = false; const f = F.cria(() => {}, nota);
  g = P.createGame({ level: P.CATS[k % 6].id, length: 'rapida', assist: true, side: k % 2 ? 'direita' : 'esquerda' }, (e, d) => { if (g) f.evento(g, e, d); if (e === 'over') fim = true; });
  for (let n = 0; !fim && n < 432000; n++) {
    const p = g.players[0];
    if (g.phase === 'serve' && g.server === 0) { if (!g.charging) g.press('drive'); else if (g.charge > 0.7) g.release(); }
    if (g.phase === 'rally' && p.plan && !p.arm && g.rally.last !== 0 && p.plan.t - g.t < 0.4) g.press(p.plan.y > 1.8 ? 'smash' : k % 3 ? 'drive' : 'lob');
    g.step(); f.passo(g);
  }
}
const nome = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]+/g, '-').replace(/^-|-$/g, '');
const lista = VOZES.flatMap(([quem, , voz], i) => [...ditas[i]].sort().map(t => ({ i, quem, voz, t, texto: comTom(t), arq: path.join(SOLTAS, `${quem}-${nome(t)}.mp3`) })));
const falta = lista.filter(x => !fs.existsSync(x.arq)), letras = falta.reduce((a, x) => a + x.texto.length, 0);
console.log(`${lista.length} falas (${ditas[0].size} suas, ${ditas[1].size} do Nico), ${lista.length - falta.length} já gravadas`);
console.log(`falta gravar ${falta.length}: ${MODELO} × ${letras} letras × ${POR_LETRA} = uns ${Math.ceil(letras * POR_LETRA)} créditos`);
if (arg('--lista')) for (const x of lista) console.log(x.quem.padEnd(5), x.texto);
if (!arg('--gravar')) process.exit();

// ---------- Grava ----------
fs.mkdirSync(SOLTAS, { recursive: true });
const env = arg('--env') ? fs.readFileSync(process.argv[process.argv.indexOf('--env') + 1], 'utf8') : '', chave = process.env.ELEVENLABS_API_KEY || (env.match(/^ELEVENLABS_API_KEY=["']?([^"'\r\n]+)/m) || [])[1];
const teto = Math.ceil(letras * POR_LETRA * 1.15) + 5; let gasto = 0;
for (const x of falta) {
  if (!chave) throw new Error('falta a ELEVENLABS_API_KEY');
  if (gasto > teto) throw new Error(`parei: já foram ${gasto} créditos, mais do que a conta mostrou`);
  const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${x.voz}?output_format=mp3_44100_128`, { method: 'POST', headers: { 'xi-api-key': chave.trim(), 'Content-Type': 'application/json' }, body: JSON.stringify({ text: x.texto, model_id: MODELO, language_code: 'pt', voice_settings: { stability: 0.5 } }) });
  if (!r.ok) throw new Error(`${x.t}: ${r.status} ${(await r.text()).slice(0, 200)}`);
  fs.writeFileSync(x.arq, Buffer.from(await r.arrayBuffer())); gasto += +(r.headers.get('character-cost') || 0);
}
console.log('gastou', gasto, 'créditos');

// ---------- Junta: corta o silêncio, iguala o volume e põe tudo em uma faixa por pessoa ----------
const TX = 44100, VAO = 0.25, indice = [{}, {}], ff = (a, o) => execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', ...a], { maxBuffer: 1 << 28, ...o });
fs.mkdirSync(path.join(RAIZ, 'vozes'), { recursive: true });
VOZES.forEach(([quem], i) => {
  const partes = []; let t = VAO; partes.push(Buffer.alloc(Math.round(VAO * TX) * 2));
  for (const x of lista.filter(y => y.i === i)) {
    const corta = 'silenceremove=start_periods=1:start_threshold=-42dB', pcm = ff(['-i', x.arq, '-af', `${corta},areverse,${corta},areverse`, '-ar', TX, '-ac', 1, '-f', 's16le', '-']);
    const s = new Int16Array(pcm.buffer.slice(pcm.byteOffset, pcm.byteOffset + (pcm.length & ~1))); let soma = 0, pico = 1; for (const v of s) { soma += v * v; pico = Math.max(pico, Math.abs(v)); }
    const ganho = Math.min(6200 / Math.sqrt(soma / s.length), 31000 / pico), borda = 0.006 * TX; for (let k = 0; k < s.length; k++) s[k] = s[k] * ganho * Math.min(1, k / borda, (s.length - k) / borda);
    const dur = s.length / TX; if (dur < 0.2 || dur > 4) console.log('CONFERIR', quem, x.t, dur.toFixed(2) + 's');
    indice[i][x.t] = [+t.toFixed(3), +dur.toFixed(3)]; const vao = Buffer.alloc(Math.round(VAO * TX) * 2); partes.push(Buffer.from(s.buffer), vao); t += dur + vao.length / 2 / TX;
  }
  ff(['-y', '-f', 's16le', '-ar', TX, '-ac', 1, '-i', '-', '-b:a', '64k', path.join(RAIZ, `vozes/${quem}.mp3`)], { input: Buffer.concat(partes) }); console.log(`vozes/${quem}.mp3: ${t.toFixed(0)} s`);
});
fs.writeFileSync(path.join(RAIZ, 'vozes.js'), `// Gerado por conversor/vozes.mjs: onde cada fala começa e quanto dura, em segundos, em vozes/voce.mp3 e vozes/nico.mp3.\nvar VOZES = ${JSON.stringify(indice, null, 0).replace(/\],/g, '],\n')};\nif (typeof module !== 'undefined') module.exports = VOZES;\n`);
