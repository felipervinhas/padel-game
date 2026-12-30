// Desenha a marca "Bate no vidro" e gera tudo a partir daqui:  node conversor/marca.mjs
//   ../index.html       logo da abertura e do menu (entre <!--logo-...--> e <!--/logo-...-->)
//   ../marca.js         logo em uma linha, para a lona da quadra
//   ../marca/*.svg|png  logo solto e imagem que aparece ao mandar o link
//   ../icones/*.png     ícone do app
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import opentype from 'opentype.js';
const AQUI = path.dirname(fileURLToPath(import.meta.url)), RAIZ = path.join(AQUI, '..');
export const COR = { quadra: '#1250d6', noite: '#0a1f63', bola: '#e2f41f', vidro: '#9fe8ff', branco: '#ffffff', tinta: '#0b1a4a' };
const n = v => +v.toFixed(1);

// ---------- Letras: Saira Condensed 800, inclinada, com a bola no lugar do último "o" ----------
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
function monta(linhas, A2, R, base) {           // última linha termina na bola; "linhas" pode ter uma linha menor em cima
  const embaixo = linha(linhas.at(-1), A2, base, -0.004), bx = embaixo.fim + A2 * 0.087 + R + (A2 / 2) * INC, by = base - A2 / 2;
  const vidroX = y => bx + R - 5 + (by - y) * INC;                            // a face do vidro, inclinada como as letras
  let letras = embaixo.d, topo = base - A2;
  if (linhas[1]) { const alt = 60 * (bx + R - 34) / linha(linhas[0], 60, 0, 0.004).fim, b1 = base - A2 - 24; letras = linha(linhas[0], alt, b1, 0.004).d + letras; topo = b1 - alt; }
  const y0 = topo - 16, y1 = base + 20, cx = vidroX(by), risco = (g, a, z) => { const t = g * Math.PI / 180; return `M${n(cx + a * Math.cos(t))} ${n(by - a * Math.sin(t))}L${n(cx + z * Math.cos(t))} ${n(by - z * Math.sin(t))}`; };
  const cost = q => `M${n(bx + q * R * 0.88)} ${n(by - R * 0.38)}Q${n(bx + q * R * 0.2)} ${n(by)} ${n(bx + q * R * 0.88)} ${n(by + R * 0.38)}`;
  return { caixa: [-6, Math.floor(y0) - 4, Math.ceil(Math.max(cx + 68, vidroX(y0))) + 6, Math.ceil(y1 - y0) + 8], letras, bola: [n(bx), n(by), R], vidro: `M${n(vidroX(y0))} ${n(y0)}L${n(vidroX(y1))} ${n(y1)}`, riscos: risco(46, 32, 66) + risco(8, 24, 62) + risco(-30, 28, 58), costura: cost(-1) + cost(1) };
}
const LOGO = monta(['BATE NO', 'VIDR'], 150, 80, 268), PLACA = monta(['BATE NO VIDR'], 150, 80, 200);
const [bX, bY, bR] = LOGO.bola, caixa = LOGO.caixa.join(' ');
export const logo = (letra, vidro) => `<path class="letras" d="${LOGO.letras}" fill="${letra}"/><g class="vd" fill="none" stroke="${vidro}" stroke-width="9" stroke-linecap="round"><path d="${LOGO.vidro}"/><path class="riscos" d="${LOGO.riscos}"/></g><g class="bola"><circle cx="${bX}" cy="${bY}" r="${bR}" fill="${COR.bola}"/><path d="${LOGO.costura}" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round"/></g>`;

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
  if (process.argv[2] === 'prova') {
    const s = (a, v, w) => `<svg viewBox="${caixa}" width="${w}">${logo(a, v)}</svg>`, ic = (z, t, r) => `<div style="width:${t}px;height:${t}px;border-radius:${r};overflow:hidden;display:inline-block;margin:8px">${icone(z).replace(/id="(\w+)"/g, `id="$1${t}${z * 100}"`).replace(/url\(#(\w+)\)/g, `url(#$1${t}${z * 100})`)}</div>`;
    foto(`<div style="display:flex"><div style="background:${COR.quadra};padding:40px;width:600px">${s('#fff', COR.vidro, 500)}<br>${s('#fff', COR.vidro, 150)}</div><div style="background:#fff;padding:40px;width:600px">${s(COR.noite, COR.quadra, 500)}<br>${s(COR.noite, COR.quadra, 150)}</div></div><div style="padding:20px;background:#ddd">${ic(1, 300, '66px')}${ic(.74, 300, '50%')}${ic(1, 120, '27px')}${ic(1, 60, '14px')}${ic(1, 32, '6px')}</div>`, 1200, 860, path.resolve(process.argv[3])); process.exit();
  }
  const ICONES = path.join(RAIZ, 'icones'), MARCA = path.join(RAIZ, 'marca'); for (const d of [ICONES, MARCA]) fs.mkdirSync(d, { recursive: true });
  const solto = (a, v) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${caixa}">${logo(a, v)}</svg>`, grava = (f, t) => fs.writeFileSync(f, t.trimEnd() + '\n');
  grava(path.join(MARCA, 'logo-fundo-escuro.svg'), solto('#fff', COR.vidro)); grava(path.join(MARCA, 'logo-fundo-claro.svg'), solto(COR.noite, COR.quadra)); grava(path.join(MARCA, 'icone.svg'), icone(1));
  // "recorte": o Android corta o ícone em círculo ou gota, então o desenho fica menor, com folga em volta
  for (const [nome, z, t] of [['512', 1, 512], ['192', 1, 192], ['apple-180', 1, 180], ['recorte-512', .74, 512]]) foto(`<div style="width:${t}px;height:${t}px">${icone(z)}</div>`, t, t, path.join(ICONES, nome + '.png'));
  const letra = [500, 800].map(p => `@font-face{font-family:S;font-weight:${p};src:url(data:font/woff2;base64,${fs.readFileSync(path.join(RAIZ, `lib/saira-${p}.woff2`)).toString('base64')})}`).join('');
  foto(`<style>${letra}body{background:linear-gradient(#2f7bff,#0b2f9e);color:#fff;font:500 40px S;position:relative}</style><svg viewBox="0 0 1200 630" style="position:absolute;inset:0"><path d="M0 566L1200 498" stroke="#fff" stroke-width="16"/><path d="M930 0H1200V630H804Z" fill="#9fe0ff" opacity=".28"/><path d="M1130 0H1040L914 630H1004ZM1182 0H1158L1032 630H1056Z" fill="#fff" opacity=".16"/></svg><svg viewBox="${caixa}" width="680" style="position:absolute;left:90px;top:62px">${logo('#fff', COR.vidro)}</svg><p style="position:absolute;left:96px;top:447px;margin:0">Padel em 3D, em duplas. Jogue no navegador.</p>`, 1200, 630, path.join(MARCA, 'compartilhar.png'));
  grava(path.join(RAIZ, 'marca.js'), `// Gerado por conversor/marca.mjs: o logo em uma linha, para a lona em volta da quadra.\nconst MARCA_PLACA = ${JSON.stringify(PLACA)};`);
  const pg = path.join(RAIZ, 'index.html'); let h = fs.readFileSync(pg, 'utf8');
  const troca = (m, t) => { const r = new RegExp(`(<!--${m}-->)[\\s\\S]*?(<!--/${m}-->)`); if (!r.test(h)) throw new Error('falta a marca ' + m); h = h.replace(r, (_, a, z) => a + t + z); };
  const v = logo('var(--letra,#fff)', 'var(--vd,#9fe8ff)');
  troca('logo-abre', `<svg viewBox="${caixa}" role="img" aria-label="Bate no vidro">${v}</svg>`); troca('logo-menu', `<svg viewBox="${caixa}" role="img" aria-label="Bate no vidro">${v.replace(/ class="\w+"/g, '')}</svg>`);
  fs.writeFileSync(pg, h); fs.rmSync(TMP, { recursive: true, force: true }); console.log('marca pronta');
}
