// Monta em "dist" a versão que vai para a internet:  node publicar.mjs
// Na raiz fica o CenterGame (a escolha de jogos), com a ficha do app (manifest.json) e o guarda-tudo (sw.js), que faz tudo rodar sem internet.
// Cada jogo vai para a sua pasta: padel/ (que vem da raiz do projeto), tenis/, beach/, ping/ e laco/. Os cinco usam a mesma lib/ e os mesmos modelos/.
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { fileURLToPath } from 'node:url';
const RAIZ = path.dirname(fileURLToPath(import.meta.url)), DIST = path.join(RAIZ, 'dist');
const PADEL = ['index.html', 'marca.js', 'sim.js', 'jogadores.js', 'cena.js', 'falas.js', 'vozes.js', 'jogo.js'], PASTAS = ['modelos', 'lib'];
const { AWS_APP_ID: app, AWS_BRANCH: ramo, SITE_URL: site, SALA_URL: salas } = process.env;      // o Amplify informa os dois primeiros
const endereco = (site || (app && ramo ? `https://${ramo.replace(/\//g, '-')}.${app}.amplifyapp.com` : '')).replace(/\/$/, '');
const le = f => fs.readFileSync(path.join(RAIZ, f), 'utf8'), grava = (f, t) => fs.writeFileSync(path.join(DIST, f), t);
const troca = (t, a, b, onde) => { if (!t.includes(a)) throw new Error(`${onde} perdeu "${a}"`); return t.replaceAll(a, b); };
const NOME = le('center/index.html').match(/<title>(.*?)<\/title>/)[1];
const resumo = 'Padel, tênis, beach tennis, ping pong e laço comprido em 3D. Jogue no navegador ou instale no celular.';

fs.rmSync(DIST, { recursive: true, force: true });
for (const p of ['padel', 'tenis', 'beach', 'ping', 'laco']) fs.mkdirSync(path.join(DIST, p), { recursive: true });
for (const p of PASTAS) fs.cpSync(path.join(RAIZ, p), path.join(DIST, p), { recursive: true });
fs.cpSync(path.join(RAIZ, 'vozes'), path.join(DIST, 'padel/vozes'), { recursive: true });      // o beach tennis também usa estas falas
for (const p of ['fotos', 'icones']) fs.cpSync(path.join(RAIZ, 'center', p), path.join(DIST, p), { recursive: true });
fs.copyFileSync(path.join(RAIZ, 'center/compartilhar.png'), path.join(DIST, 'compartilhar.png'));
grava('index.html', le('center/index.html')); grava('app.js', le('app.js')); grava('online.js', le('online.js'));
if (salas && !/^wss:\/\/[\w.-]+(:\d+)?(\/[\w./-]*)?$/.test(salas)) throw new Error('SALA_URL precisa começar com wss:// (recebi: ' + salas + ')');
grava('servidor.js', salas ? `window.SALA_URL = '${salas}';\n` : le('servidor.js'));      // sem endereço, o botão "Jogar online" não aparece

// O botão que volta para a escolha de jogos entra no menu de cada um
const VOLTA = `<script>{
  const b = document.createElement('button'); b.id = 'outros'; b.type = 'button'; b.className = 'go alt'; b.textContent = 'Outros jogos';
  document.querySelector('#menu .par').prepend(b); b.onclick = () => parent.postMessage({ centergame: 'menu' }, '*');
}</script>
</body>`;
for (const f of PADEL) {
  let t = le(f);
  if (f === 'index.html') { t = troca(troca(t, 'url(lib/', 'url(../lib/', f), 'src="lib/', 'src="../lib/', f); t = troca(t, '<script src="app.js"></script>\n', '', f); for (const x of ['servidor.js', 'online.js']) t = troca(t, `src="${x}"`, `src="../${x}"`, f); t = troca(t, '</body>', VOLTA, f); }
  if (f === 'cena.js') t = troca(t, "'modelos/'", "'../modelos/'", f);
  grava('padel/' + f, t);
}
for (const j of ['tenis', 'beach', 'ping', 'laco']) for (const f of fs.readdirSync(path.join(RAIZ, j))) if (/\.(js|html)$/.test(f)) grava(`${j}/${f}`, f === 'index.html' ? troca(le(`${j}/${f}`), '</body>', VOLTA, j) : le(`${j}/${f}`));

const cabeca = `<link rel="manifest" href="manifest.json">
<link rel="icon" type="image/png" href="icones/192.png">
<link rel="apple-touch-icon" href="icones/apple-180.png">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="${NOME}">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="description" content="${resumo}">
<meta property="og:type" content="website">
<meta property="og:locale" content="pt_BR">
<meta property="og:title" content="${NOME}">
<meta property="og:description" content="${resumo}">${endereco && `
<meta property="og:url" content="${endereco}/">`}
<meta property="og:image" content="${endereco && endereco + '/'}compartilhar.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">`;
const pagina = path.join(DIST, 'index.html'), html = fs.readFileSync(pagina, 'utf8');
if (!html.includes('<!--app-->')) throw new Error('index.html perdeu a marca <!--app-->');
fs.writeFileSync(pagina, html.replace('<!--app-->', () => cabeca));

fs.writeFileSync(path.join(DIST, 'manifest.json'), JSON.stringify({
  id: './', name: NOME, short_name: NOME, description: resumo, lang: 'pt-BR', start_url: './', scope: './',
  display: 'fullscreen', orientation: 'any', background_color: '#e2f41f', theme_color: '#e2f41f', categories: ['games', 'sports'],
  icons: [
    { src: 'icones/192.png', sizes: '192x192', type: 'image/png' },
    { src: 'icones/512.png', sizes: '512x512', type: 'image/png' },
    { src: 'icones/recorte-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
  ]
}, null, 1));

const lista = {};
(function anda(d) {
  for (const f of fs.readdirSync(path.join(DIST, d), { withFileTypes: true }).sort((a, b) => a.name < b.name ? -1 : 1)) {
    const c = d ? d + '/' + f.name : f.name;
    if (f.isDirectory()) anda(c);
    else if (!/^(compartilhar\.png|sw\.js)$|LICENCA/.test(c)) lista[c] = crypto.createHash('sha256').update(fs.readFileSync(path.join(DIST, c))).digest('hex').slice(0, 16);
  }
})('');
const sw = fs.readFileSync(path.join(RAIZ, 'conversor/sw.js'), 'utf8');
if (!sw.includes('const LISTA = {};')) throw new Error('sw.js perdeu a LISTA');
fs.writeFileSync(path.join(DIST, 'sw.js'), sw.replace('const LISTA = {};', () => `const LISTA = ${JSON.stringify(lista)};`));
console.log(`dist pronta: ${Object.keys(lista).length} arquivos para rodar sem internet${endereco ? ', em ' + endereco : ''}`);
