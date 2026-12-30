// Monta em "dist" a versão que vai para a internet:  node publicar.mjs
// Junta os arquivos do jogo, a ficha do app (manifest.json) e o guarda-tudo (sw.js), que faz o jogo rodar sem internet.
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { fileURLToPath } from 'node:url';
const RAIZ = path.dirname(fileURLToPath(import.meta.url)), DIST = path.join(RAIZ, 'dist');
const JOGO = ['index.html', 'marca.js', 'sim.js', 'jogadores.js', 'cena.js', 'falas.js', 'vozes.js', 'jogo.js', 'app.js'], PASTAS = ['modelos', 'lib', 'icones', 'vozes'];
const { AWS_APP_ID: app, AWS_BRANCH: ramo, SITE_URL: site } = process.env;      // o Amplify informa os dois primeiros
const endereco = (site || (app && ramo ? `https://${ramo.replace(/\//g, '-')}.${app}.amplifyapp.com` : '')).replace(/\/$/, '');
const NOME = fs.readFileSync(path.join(RAIZ, 'index.html'), 'utf8').match(/<title>(.*?)<\/title>/)[1];     // o nome do jogo vem do título da página
const resumo = 'Padel em 3D, em duplas, contra o computador. Jogue no navegador ou instale no celular.';

fs.rmSync(DIST, { recursive: true, force: true }); fs.mkdirSync(DIST);
for (const f of JOGO) fs.copyFileSync(path.join(RAIZ, f), path.join(DIST, f));
for (const p of PASTAS) fs.cpSync(path.join(RAIZ, p), path.join(DIST, p), { recursive: true });
fs.copyFileSync(path.join(RAIZ, 'marca/compartilhar.png'), path.join(DIST, 'compartilhar.png'));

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
  display: 'fullscreen', orientation: 'any', background_color: '#1d55c8', theme_color: '#0b2f9e', categories: ['games', 'sports'],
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
