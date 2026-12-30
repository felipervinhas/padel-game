// Desenha a marca e gera tudo a partir daqui:  node conversor/marca.mjs
//   ../index.html       logo da abertura e do menu (entre <!--logo-...--> e <!--/logo-...-->) e o nome, no <title>
//   ../marca.js         logo em uma linha, para a lona da quadra
//   ../marca/*.svg|png  logo solto e imagem que aparece ao mandar o link
//   ../icones/*.png     ícone do app
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import opentype from 'opentype.js';
const AQUI = path.dirname(fileURLToPath(import.meta.url)), RAIZ = path.join(AQUI, '..');
export const NOME = 'PadelSet';
export const COR = { quadra: '#1250d6', noite: '#0a1f63', bola: '#e2f41f', vidro: '#9fe8ff', branco: '#ffffff', tinta: '#0b1a4a' };
const n = v => +v.toFixed(1);

// ---------- Letras: Saira Condensed 800, inclinada, com a bola no fim ----------
const b = fs.readFileSync(path.join(AQUI, 'node_modules/@fontsource/saira-condensed/files/saira-condensed-latin-800-normal.woff'));
const fonte = opentype.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)), INC = Math.tan(11 * Math.PI / 180);
const caps = fonte.charToGlyph('H').getBoundingBox().y2 / fonte.unitsPerEm;
function linha(txt, alt, base, aperto) {
  const tam = alt / caps; let x = 0, d = '', fim = 0;
  for (const c of txt) {
    const g = fonte.charToGlyph(c), k = tam / fonte.unitsPerEm, bb = g.getBoundingBox();
    if (c !== ' ') {
      if (!d) x = -bb.x1 * k;
      for (const q of g.getPath(x, base, tam).commands) {
        const p = (a, o) => `${n(a + (base - o) * INC)} ${n(o)}`;
        d += q.type === 'Z' ? 'Z' : q.type + (q.type === 'C' ? p(q.x1, q.y1) + ' ' + p(q.x2, q.y2) + ' ' : q.type === 'Q' ? p(q.x1, q.y1) + ' ' : '') + p(q.x, q.y);
      }
      fim = x + bb.x2 * k;
    }
    x += g.advanceWidth * k + (c === ' ' ? -tam * 0.05 : aperto * tam);
  }
  return { d, fim };
}
const costura = (x, y, r) => [-1, 1].map(q => `M${n(x + q * r * 0.86)} ${n(y - r * 0.4)}Q${n(x + q * r * 0.2)} ${n(y)} ${n(x + q * r * 0.86)} ${n(y + r * 0.4)}`).join('');
// Logo: PADEL em cima, SET e a bola embaixo, as duas linhas com a mesma largura
const LOGO = (() => {
  const A = 190, R = 84, base = 300, set = linha('SET', A, base, -0.003), larg = set.fim + 14 + 2 * R + 10, alt = 100 * larg / linha('PADEL', 100, 0, -0.003).fim, b1 = base - A - 24;
  const bola = [n(set.fim + 8 + R + (A / 2) * INC), base - A / 2 + 5, R];
  return { caixa: [-6, Math.floor(b1 - alt) - 6, Math.ceil(larg + (base - b1 + alt) * INC * 0.5) + 6, Math.ceil(base - b1 + alt) + 14], letras: linha('PADEL', alt, b1, -0.003).d + set.d, bola, costura: costura(...bola) };
})();
// Placa: tudo em uma linha, para a lona da quadra
const PLACA = (() => {
  const A = 150, R = 66, base = 180, t = linha('PADELSET', A, base, -0.003), bola = [n(t.fim + 14 + R + (A / 2) * INC), base - A / 2 + 2, R];
  return { caixa: [0, 20, Math.ceil(bola[0] + R) + 6, 172], letras: t.d, bola, costura: costura(...bola) };
})();
const [bX, bY, bR] = LOGO.bola, caixa = LOGO.caixa.join(' ');
export const logo = letra => `<path d="${LOGO.letras}" fill="${letra}"/><g class="bola"><circle cx="${bX}" cy="${bY}" r="${bR}" fill="${COR.bola}"/><path d="${LOGO.costura}" fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round"/></g>`;

// ---------- Ícone: a bola amarela batendo no vidro, com o reflexo dela do outro lado ----------
const bolaIcone = (x, y, r, id) => `<g><circle cx="${x}" cy="${y}" r="${r}" fill="url(#${id})"/><g fill="none" stroke="#fff" stroke-width="${r * 0.11}" stroke-linecap="round" clip-path="url(#c${id})"><path d="M${x - r * 0.98} ${y - r * 0.52}Q${x - r * 0.12} ${y - r * 0.02} ${x - r * 0.72} ${y + r * 0.86}"/><path d="M${x + r * 0.55} ${y - r}Q${x + r * 0.16} ${y - r * 0.06} ${x + r * 1.02} ${y + r * 0.42}"/></g></g>`;
export function icone(zoom) {
  const x = 208, y = 262, r = 132, px = q => 338 + (262 - q) * 0.2;
  const cl = (id, X, Y) => `<clipPath id="c${id}"><circle cx="${X}" cy="${Y}" r="${r}"/></clipPath>`;
  const onda = (k, o, w) => `<ellipse cx="${px(262)}" cy="262" rx="${k * 0.36}" ry="${k}" transform="rotate(11.3 ${px(262)} 262)" fill="none" stroke="#dff8ff" stroke-opacity="${o}" stroke-width="${w}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs>
<linearGradient id="f" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#2f7bff"/><stop offset="1" stop-color="#0b2f9e"/></linearGradient>
<linearGradient id="v" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#bff0ff" stop-opacity=".62"/><stop offset="1" stop-color="#5fb9ff" stop-opacity=".3"/></linearGradient>
<radialGradient id="b" cx=".36" cy=".3" r=".78"><stop stop-color="#f6ff7a"/><stop offset=".55" stop-color="${COR.bola}"/><stop offset="1" stop-color="#a9bd00"/></radialGradient>
<clipPath id="vd"><path d="M${px(-400)} -400H1100V1000H${px(1000)}Z"/></clipPath>${cl('b', x, y)}</defs>
<rect width="512" height="512" fill="url(#f)"/><g transform="translate(256 256) scale(${zoom}) translate(-256 -256)">
<path d="M-300 455L900 372" stroke="#fff" stroke-width="20" opacity=".95"/>
<ellipse cx="${x - 6}" cy="432" rx="118" ry="17" fill="#061a5c" opacity=".45"/>
<g clip-path="url(#vd)"><rect x="-300" y="-400" width="1400" height="1400" fill="url(#v)"/><path d="M560 -400L-60 1000H60L680 -400Z" fill="#fff" opacity=".16"/><path d="M730 -400L110 1000H146L766 -400Z" fill="#fff" opacity=".16"/>
<g transform="translate(676 0) scale(-1 1)" opacity=".34">${bolaIcone(x, y, r, 'b')}</g>${onda(96, .95, 11)}${onda(158, .6, 9)}${onda(222, .32, 7)}</g>
<path d="M${px(-400)} -400L${px(1000)} 1000" stroke="#eafcff" stroke-width="13"/>${bolaIcone(x, y, r, 'b')}</g></svg>`;
}

// ---------- Grava ----------
const CHROME = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome'].find(p => fs.existsSync(p));
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'marca-'));
export function foto(corpo, w, h, saida) {      // desenha no Chrome e fotografa
  const f = path.join(TMP, 'p.html'); fs.writeFileSync(f, `<!DOCTYPE html><meta charset="utf-8"><style>*{margin:0;box-sizing:border-box}body{width:${w}px;height:${h}px;overflow:hidden}svg{display:block}</style>${corpo}`);
  execFileSync(CHROME, ['--headless=new', '--hide-scrollbars', '--force-device-scale-factor=1', `--user-data-dir=${path.join(TMP, 'u')}`, `--window-size=${w},${h}`, `--screenshot=${saida}`, 'file:///' + f.replace(/\\/g, '/')], { stdio: 'ignore' });
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const ICONES = path.join(RAIZ, 'icones'), MARCA = path.join(RAIZ, 'marca'); for (const d of [ICONES, MARCA]) fs.mkdirSync(d, { recursive: true });
  const solto = a => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${caixa}">${logo(a)}</svg>`, grava = (f, t) => fs.writeFileSync(f, t.trimEnd() + '\n');
  grava(path.join(MARCA, 'logo-fundo-escuro.svg'), solto('#fff')); grava(path.join(MARCA, 'logo-fundo-claro.svg'), solto(COR.noite)); grava(path.join(MARCA, 'icone.svg'), icone(1));
  // "recorte": o Android corta o ícone em círculo ou gota, então o desenho fica menor, com folga em volta
  for (const [nome, z, t] of [['512', 1, 512], ['192', 1, 192], ['apple-180', 1, 180], ['recorte-512', .74, 512]]) foto(`<div style="width:${t}px;height:${t}px">${icone(z)}</div>`, t, t, path.join(ICONES, nome + '.png'));
  const letra = [500, 800].map(p => `@font-face{font-family:S;font-weight:${p};src:url(data:font/woff2;base64,${fs.readFileSync(path.join(RAIZ, `lib/saira-${p}.woff2`)).toString('base64')})}`).join('');
  foto(`<style>${letra}body{background:linear-gradient(#2f7bff,#0b2f9e);color:#fff;font:500 40px S;position:relative}</style><svg viewBox="0 0 1200 630" style="position:absolute;inset:0"><path d="M0 566L1200 498" stroke="#fff" stroke-width="16"/><path d="M930 0H1200V630H804Z" fill="#9fe0ff" opacity=".28"/><path d="M1130 0H1040L914 630H1004ZM1182 0H1158L1032 630H1056Z" fill="#fff" opacity=".16"/></svg><svg viewBox="${caixa}" width="500" style="position:absolute;left:92px;top:58px">${logo('#fff')}</svg><p style="position:absolute;left:96px;top:456px;margin:0">Padel em 3D, em duplas. Jogue no navegador.</p>`, 1200, 630, path.join(MARCA, 'compartilhar.png'));
  grava(path.join(RAIZ, 'marca.js'), `// Gerado por conversor/marca.mjs: o logo em uma linha, para a lona em volta da quadra.\nconst MARCA_PLACA = ${JSON.stringify(PLACA)};`);
  const pg = path.join(RAIZ, 'index.html'); let h = fs.readFileSync(pg, 'utf8');
  const troca = (m, t) => { const r = new RegExp(`(<!--${m}-->)[\\s\\S]*?(<!--/${m}-->)`); if (!r.test(h)) throw new Error('falta a marca ' + m); h = h.replace(r, (_, a, z) => a + t + z); };
  const v = logo('#fff');
  troca('logo-abre', `<svg viewBox="${caixa}" role="img" aria-label="${NOME}">${v}</svg>`); troca('logo-menu', `<svg viewBox="${caixa}" role="img" aria-label="${NOME}">${v.replace(/ class="\w+"/g, '')}</svg>`);
  h = h.replace(/<title>.*?<\/title>/, `<title>${NOME}</title>`);          // publicar.mjs lê o nome daqui
  fs.writeFileSync(pg, h); fs.rmSync(TMP, { recursive: true, force: true }); console.log('marca pronta');
}
