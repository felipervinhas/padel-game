// Liga tudo: menu, comandos, som, placar na tela e o relógio do jogo.
{
  const $ = id => document.getElementById(id), show = (id, on) => { $(id).hidden = !on; }, KEY = 'laco-opcoes';
  let game = null, scene = null, m = null, mode = 'menu', cfg = {}, som = 0, helpFrom = 'menu', autom = null, op = { giro: 'Anti-horário', vento: 'Brisa', pelo: 'Gateado', lenco: '#b3202a' };
  const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* sem armazenamento */ } } };
  const CATS = Laco.CATS, LENCOS = ['#b3202a', '#1f5fae', '#e9e4d8', '#1f7a3d'], PELOS = ['Gateado', 'Mouro', 'Tobiano', 'Colorado', 'Zaino', 'Oveiro'];

  // ---------- Som (sintetizado) ----------
  let ac = null, noise = null;
  function audio() {
    try {
      if (!ac) {
        ac = new (window.AudioContext || window.webkitAudioContext)();
        noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
        const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      if (ac.state !== 'running') ac.resume().catch(() => {});
    } catch (e) { ac = null; }
  }
  function tone(f, f2, dur, vol, type) {
    if (!ac || som === 1 || mode !== 'play') return;
    const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dur);
  }
  function hiss(freq, dur, vol) {
    if (!ac || som === 1 || mode !== 'play') return;
    const t = ac.currentTime, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noise; s.loop = true; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 0.8;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f).connect(g).connect(ac.destination); s.start(t, Math.random() * 0.5); s.stop(t + dur);
  }
  const sfx = {
    casco(f, v) { tone(118 * f, 52, 0.07, 0.3 * v, 'triangle'); hiss(380, 0.05, 0.22 * v); },
    zum(v) { hiss(720, 0.13, 0.1 * v); },
    joga() { hiss(1150, 0.32, 0.4); },
    aperta() { tone(300, 120, 0.12, 0.4, 'triangle'); hiss(1600, 0.08, 0.4); },
    chao() { hiss(420, 0.14, 0.3); },
    porteira() { tone(210, 70, 0.14, 0.45, 'square'); hiss(700, 0.12, 0.5); },
    muge() { if (!ac || som === 1 || mode !== 'play') return; const t = ac.currentTime, o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(128, t); o.frequency.linearRampToValueAtTime(172, t + 0.25); o.frequency.linearRampToValueAtTime(98, t + 0.95); f.type = 'lowpass'; f.frequency.value = 520; f.Q.value = 5; g.gain.setValueAtTime(0.001, t); g.gain.linearRampToValueAtTime(0.16, t + 0.12); g.gain.exponentialRampToValueAtTime(0.001, t + 1); o.connect(f).connect(g).connect(ac.destination); o.start(t); o.stop(t + 1.05); },
    torcida(b) { hiss(b ? 1300 : 480, b ? 2 : 0.9, b ? 0.42 : 0.2); if (b) { hiss(2100, 1.5, 0.22); [523, 659, 784].forEach((f, i) => setTimeout(() => tone(f, f * 1.01, 0.22, 0.14, 'triangle'), i * 120)); } }
  };
  const SONS = ['Som ligado', 'Som desligado'];

  // ---------- Placar e avisos ----------
  let mt = 0, hintAntes = null, cascoT = 0, casco = 0, zumT = 0;
  function say(big, small, ms, nosso) { $('msg').classList.toggle('nosso', !!nosso); $('msg').children[0].textContent = big; $('msg').children[1].textContent = small || ''; $('msg').classList.add('on'); clearTimeout(mt); mt = setTimeout(() => $('msg').classList.remove('on'), ms || 1500); }
  const touch = () => document.body.classList.contains('touch'), so = () => m.gente.length === 1;
  function board() {
    $('sb').innerHTML = m.gente.map((nome, q) => { const a = m.arm[q], de = Math.max(0, a.length - (m.n <= 5 ? Math.max(m.n, 5) : 5)), pts = a.slice(de).map(b => `<i class="${b ? 'sim' : 'nao'}"></i>`).join('') + (m.n <= 5 ? '<i></i>'.repeat(Math.max(0, m.n - a.length)) : ''); return `<tr class="${m.winner < 0 && m.vez === q ? 'sv' : ''}"><td class="n">${nome}</td><td class="arm" aria-label="${Laco.boas(m, q)} boas em ${a.length}">${pts}</td><td class="p">${Laco.boas(m, q)}</td></tr>`; }).join('');
  }
  let usou = 0;      // quantas armadas a pessoa já fez, para as dicas sumirem
  function hint() {
    let h = ''; const g = game, d = touch();
    if (g.fase === 'brete') h = `${so() || m.gente.length > 2 || m.gente[1] !== 'Téo' ? m.gente[m.vez] + ': ' : ''}toque em ${d ? 'Laçar' : 'Espaço'} para soltar o boi`;
    else if (g.fase === 'corre' && !g.voo) { if (g.cav.v < 3) h = d ? 'Arraste o dedo para cima e galope!' : 'Seta para cima: galope!'; else if (g.arma) h = usou < 4 ? 'Solte quando o risco entrar na faixa amarela' : ''; else if (g.falta() < Laco.MAX - 0.5 && usou < 4) h = d ? 'Segure Laçar para girar o laço' : 'Segure Espaço para girar o laço'; }
    h = h.charAt(0).toUpperCase() + h.slice(1); if (h !== hintAntes) { hintAntes = h; $('hint').textContent = h; show('hint', !!h); }
  }
  function medidor() {
    const g = game, on = g.fase === 'corre'; show('mira', on && (g.arma || !!g.voo)); show('reta', on || g.fase === 'brete');
    if (on && !g.voo) { const c = g.certa(), f = g.folga(), a = Math.max(0, c - f), b = Math.min(1, c + f), dentro = g.arma && Math.abs(g.c - c) < f; $('faixa').style.cssText = b > a ? `left:${a * 100}%;width:${(b - a) * 100}%` : 'display:none'; $('risco').style.left = g.c * 100 + '%'; $('mira').classList.toggle('certa', dentro); }
    if (on || g.fase === 'brete') { const q = Math.max(0, Math.min(1, g.boi.z / g.limite)); $('boi').style.left = q * 100 + '%'; $('cav').style.left = Math.max(0, Math.min(1, g.cav.z / g.limite)) * 100 + '%'; $('resta').textContent = `${Math.max(0, Math.ceil(g.limite - g.boi.z - Laco.ASPAS))} m`; $('reta').classList.toggle('pouco', q > 0.75); }
  }
  function onEvent(e, d) {
    if (mode === 'menu') return;
    if (e === 'solta') { sfx.porteira(); setTimeout(() => sfx.muge(), 160); }
    if (e === 'joga') sfx.joga();
    if (e === 'fim') { usou++; d.boa ? sfx.aperta() : sfx.chao(); setTimeout(() => sfx.torcida(d.boa), 160); say(d.boa ? 'Boa!' : 'Branca', d.boa ? `Duas aspas, a ${Math.round(game.boi.z)} metros` : d.porque, 2300, d.boa); }
  }

  // ---------- Ranking: vitórias por categoria, guardadas neste aparelho ----------
  let vit = {}; const melhor = () => { let i = CATS.length - 1; while (i >= 0 && !vit[CATS[i].id]) i--; return i; };
  function ranking() { const b = melhor(); $('rank').textContent = b < 0 ? 'Vença o Téo para entrar no ranking' : `Seu ranking: ${CATS[b].nome}`; document.querySelectorAll('input[name=level]').forEach(i => { i.parentNode.classList.toggle('venceu', !!vit[i.value]); i.title = vit[i.value] ? `Vitórias: ${vit[i.value]}` : ''; }); }
  const marca = i => { const e = document.querySelector(`input[name=level][value=${CATS[i].id}]`); if (e) e.checked = true; };

  // ---------- Telas ----------
  const val = n => document.querySelector(`input[name=${n}]:checked`).value, readForm = () => ({ level: val('level'), n: val('n'), quem: val('quem'), pelo: val('pelo') });
  function setMode(x) {
    mode = x; for (const s of ['menu', 'help', 'instalar', 'ajustes', 'paused', 'end']) show(s, x === s);
    const emJogo = x === 'play' || x === 'paused' || x === 'end' || (x === 'help' && helpFrom === 'paused') || (x === 'ajustes' && ajFrom === 'paused'); show('score', emJogo && !!m); show('top', x === 'play'); show('touch', x === 'play');
    if (x !== 'play') { for (const s of ['hint', 'mira', 'reta']) show(s, false); hintAntes = null; $('msg').classList.remove('on'); clearInput(); }
    const f = { menu: 'play', help: 'back', instalar: 'back2', ajustes: 'back3', paused: 'resume', end: $('next').hidden ? 'again' : 'next' }[x]; if (f) $(f).focus({ preventScroll: true }); else if (document.activeElement) document.activeElement.blur();
  }
  function demo() { m = null; op.pelo = val('pelo'); op.lenco = LENCOS[0]; cenaDemo(); ranking(); setMode('menu'); }
  function cenaDemo() { game = Laco.createGame({ level: 'quarta' }, onEvent); autom = Laco.bot(game, 0.15); game.t = 0; }
  function start(c, salvo) { cfg = c; const q = c.quem; m = salvo || Laco.newMatch(q === 'teo' ? ['Você', 'Téo'] : q === '1' ? ['Você'] : Array.from({ length: +q }, (_, i) => 'Laçador ' + (i + 1)), +c.n); $('pcat').textContent = `${CATS[Laco.catIndex(c.level)].nome} categoria. A prova está parada.`; armada(); }
  function armada() {
    autom = null; const q = m.vez, i = PELOS.indexOf(cfg.pelo); op.pelo = PELOS[(Math.max(0, i) + q) % PELOS.length]; op.lenco = LENCOS[q % 4];
    game = Laco.createGame({ level: cfg.level, aperto: m.aperto || 0 }, onEvent); board(); if (mode !== 'play') setMode('play'); clearInput();
    if (m.gente.length > 1 && m.gente[1] !== 'Téo') say(m.gente[q], m.subita ? `Morte súbita, limite de ${game.limite} metros` : `Armada ${m.arm[q].length + 1} de ${m.n}`, 1700, true); else if (m.subita) say('Morte súbita', `Limite de ${game.limite} metros`, 1700, true);
  }
  // terminou a armada: anota, deixa o Téo laçar a dele e segue
  function segue() {
    const r = game.res; Laco.anota(m, r.boa); game.anotada = true;
    if (m.winner < 0 && m.gente[m.vez] === 'Téo') { const t = Laco.armadaDoBot(cfg.level, m.aperto || 0); Laco.anota(m, t.boa); board(); say(t.boa ? 'Téo: boa!' : 'Téo: branca', t.boa ? 'Duas aspas' : t.porque, 1700); game.pausa = 1.8; return; }
    board(); game.pausa = 0.05;
  }
  function finish() {
    const c = Laco.catIndex(cfg.level), antes = melhor(), n = m.gente.length, w = m.winner === 0, b0 = Laco.boas(m, 0), teo = cfg.quem === 'teo', bom = b0 / m.n;
    $('et').textContent = teo ? (w ? 'Você venceu!' : 'Vitória do Téo') : n === 1 ? (bom === 1 ? 'Laçou todas!' : bom >= 0.6 ? 'Bela prova!' : 'Fim da prova') : `${m.gente[m.winner]} venceu!`;
    const ganhou = teo && w, sobe = ganhou && c + 1 < CATS.length; if (ganhou) { vit[cfg.level] = (vit[cfg.level] || 0) + 1; store.set(KEY + '-ranking', vit); }
    $('es').textContent = `${CATS[c].nome} categoria.${m.subita ? ' Decidida na morte súbita.' : ''}`; $('subiu').textContent = c === CATS.length - 1 ? 'Você venceu na Primeira, a categoria mais alta!' : `${antes < 0 ? 'Você entrou no ranking' : 'Seu ranking subiu'}: ${CATS[c].nome} categoria.`;
    show('subiu', ganhou && c > antes); show('next', sobe); $('again').classList.toggle('alt', sobe); if (sobe) $('next').textContent = `Laçar na ${CATS[c + 1].nome}`;
    $('stats').innerHTML = '<tr><td></td><td>Boas</td><td>Armadas</td><td>Seguidas</td></tr>' + m.gente.map((g, q) => `<tr><td>${g}</td><td>${Laco.boas(m, q)}</td><td>${m.arm[q].length}</td><td>${m.stats[q].melhor}</td></tr>`).join(''); setMode('end');
  }
  const JOGO = [['A prova', 'O boi sai do brete e você tem 100 metros para laçar. Só vale com o laço nas duas aspas'], ['A força', 'Enquanto você segura, o risco vai e volta na barra. A faixa amarela é a distância do boi: ela muda conforme você chega perto ou ele foge. Solte com o risco dentro dela'], ['A mira', 'O laço sai reto na frente do cavalo. Fique atrás do boi, e aponte para um lado na hora de soltar para abrir um pouco'], ['Empate', 'Vai para a morte súbita: uma armada por vez, e a cancha encurta sempre que todos acertam']];
  function help(from) {
    helpFrom = from; const k = touch() ? [['Arraste o dedo', 'Para cima galopa, para baixo segura o cavalo, para os lados abre'], ['Laçar', 'O primeiro toque solta o boi. Depois, segure para girar o laço e solte para jogar'], ...JOGO] : [['Setas ou WASD', 'Para cima galopa, para baixo segura o cavalo, para os lados abre'], ['Espaço', 'O primeiro toque solta o boi. Depois, segure para girar o laço e solte para jogar'], ...JOGO, ['C', 'Troca a câmera'], ['P', 'Pausa']];
    $('keys').innerHTML = k.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join(''); setMode('help');
  }
  let ajFrom = 'menu'; const ajustes = f => { ajFrom = f; setMode('ajustes'); };
  $('form').addEventListener('submit', e => { e.preventDefault(); audio(); const c = readForm(); store.set(KEY, c); start(c); });
  document.querySelectorAll('input[name=pelo]').forEach(i => i.addEventListener('change', () => { op.pelo = i.value; }));
  document.querySelectorAll('input[name=giro],input[name=vento]').forEach(i => i.addEventListener('change', () => { op[i.name] = i.value; store.set(KEY + '-laco', { giro: op.giro, vento: op.vento }); }));
  $('how').onclick = () => help('menu'); $('how2').onclick = () => help('paused'); $('back').onclick = () => setMode(helpFrom); $('aj').onclick = () => ajustes('menu'); $('aj2').onclick = () => ajustes('paused'); $('back3').onclick = () => setMode(ajFrom);
  $('back2').onclick = () => setMode('menu'); window.telaInstalar = () => setMode('instalar'); $('pause').onclick = () => setMode('paused'); $('resume').onclick = () => { audio(); setMode('play'); };
  $('quit').onclick = $('tomenu').onclick = demo; $('again').onclick = () => { audio(); start(cfg); }; $('next').onclick = () => { audio(); const i = Laco.catIndex(cfg.level) + 1; marca(i); cfg.level = CATS[i].id; store.set(KEY, cfg); start(cfg); };
  function volume(v) { som = v % 2 || 0; $('mute').textContent = SONS[som]; } $('mute').onclick = () => { volume(som + 1); store.set(KEY + '-som', som); $('mute').blur(); };
  let vista = 0; function camera(v) { vista = Math.max(0, typeof v === 'number' ? v % scene.vistas.length : scene.vistas.indexOf(v)); scene.vista(vista); $('cam').textContent = 'Câmera: ' + scene.vistas[vista]; }
  const proxima = () => { camera(vista + 1); store.set(KEY + '-camera', scene.vistas[vista]); }; $('cam').onclick = () => { proxima(); $('cam').blur(); };
  document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play') setMode('paused'); });

  // ---------- Comandos ----------
  const dirs = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd' }, down = new Set(); let stick = { x: 0, z: 0 }, active = null;
  function setInput() { const h = c => (Object.keys(dirs).some(k => dirs[k] === c && down.has(k)) ? 1 : 0), x = h('r') - h('l') + stick.x, z = h('d') - h('u') + stick.z, n = Math.max(1, Math.hypot(x, z)); if (game && !autom) { game.input.x = -x / n; game.input.z = z / n; } }      // a câmera olha para a frente do cavalo: a direita da tela é o x negativo
  function press(id) { if (mode !== 'play') return; active = id; game.press(); }
  function release(id) { if (active !== id) return; active = null; if (mode === 'play') game.release(); }
  function clearInput() { active = null; if (mode !== 'play') { down.clear(); solta(); } setInput(); if (game && !autom) game.cancela(); $('bd').classList.remove('on'); }
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'KeyP' || e.code === 'Escape') { if (e.repeat) return; if (mode === 'play') setMode('paused'); else if (mode === 'paused') setMode('play'); else if (mode === 'help') setMode(helpFrom); else if (mode === 'ajustes') setMode(ajFrom); else if (mode === 'instalar') setMode('menu'); return; }
    if (mode !== 'play') return; if (e.code === 'KeyC') { if (!e.repeat) proxima(); return; }
    if (dirs[e.code]) { down.add(e.code); setInput(); e.preventDefault(); document.body.classList.remove('touch'); }
    if (e.code === 'Space' || e.code === 'KeyJ') { e.preventDefault(); document.body.classList.remove('touch'); if (!e.repeat) press(e.code); }
  });
  addEventListener('keyup', e => { if (dirs[e.code]) { down.delete(e.code); setInput(); } if (e.code === 'Space' || e.code === 'KeyJ') release(e.code); });
  addEventListener('blur', () => { if (mode === 'play') { down.clear(); solta(); clearInput(); } });
  addEventListener('pointerdown', e => { if (e.pointerType === 'touch') document.body.classList.add('touch'); }, true); if (matchMedia('(pointer: coarse)').matches) document.body.classList.add('touch');
  // Andar no toque: o controle nasce onde o dedo encostar, em qualquer lugar da tela fora dos botões,
  // e vem atrás se o dedo for longe, para a pessoa mudar de direção sem precisar voltar ao centro.
  const st = $('stick'), RAIO = 46; let sid = null, ox = 0, oy = 0;
  const solta = () => { sid = null; stick = { x: 0, z: 0 }; st.classList.remove('on'); st.style.transform = ''; st.firstElementChild.style.transform = ''; };
  const poe = () => { const r = st.offsetWidth / 2; st.style.transform = `translate(${ox - st.offsetLeft - r}px,${oy - st.offsetTop - r}px)`; };
  addEventListener('pointerdown', e => {
    if (mode !== 'play' || sid !== null || e.pointerType === 'mouse' || e.target.closest('button')) return;
    sid = e.pointerId; ox = e.clientX; oy = e.clientY; st.classList.add('on'); poe(); e.preventDefault();
  });
  addEventListener('pointermove', e => {
    if (e.pointerId !== sid) return;
    let x = e.clientX - ox, y = e.clientY - oy; const n = Math.hypot(x, y);
    if (n > RAIO) { const k = 1 - RAIO / n; ox += x * k; oy += y * k; x -= x * k; y -= y * k; poe(); }
    st.firstElementChild.style.transform = `translate(${x * 0.8}px,${y * 0.8}px)`;
    stick = Math.hypot(x, y) < 9 ? { x: 0, z: 0 } : { x: x / RAIO, z: y / RAIO }; setInput();
  });
  for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => { if (e.pointerId === sid) { solta(); setInput(); } });
  { const b = $('bd'), up = () => { b.classList.remove('on'); release('bd'); }; b.addEventListener('pointerdown', e => { b.setPointerCapture(e.pointerId); b.classList.add('on'); press('bd'); e.preventDefault(); }); b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('contextmenu', e => e.preventDefault()); }

  // ---------- Sem zoom no celular ----------
  // O iPhone ignora o "user-scalable=no", então os gestos de zoom são barrados aqui: pinça, toque duplo e dois dedos (andar + bater).
  const naoPassivo = { passive: false }, barra = e => { if (e.cancelable) e.preventDefault(); };
  for (const t of ['gesturestart', 'gesturechange', 'gestureend', 'dblclick']) document.addEventListener(t, barra, naoPassivo);
  document.addEventListener('touchstart', e => { if (e.touches.length > 1 && mode !== 'play' || mode === 'play' && !e.target.closest('#top')) barra(e); }, naoPassivo);     // #top fica de fora: aqueles botões dependem do clique
  document.addEventListener('touchmove', e => { if (mode === 'play' || e.touches.length > 1) barra(e); }, naoPassivo);
  // Se mesmo assim a tela ampliar, mexer na ficha de viewport faz o navegador voltar ao tamanho normal
  const vv = window.visualViewport, ficha = document.querySelector('meta[name=viewport]');
  if (vv && ficha) {
    const normal = ficha.content; let volta = 0;
    const confere = () => {
      if (vv.scale < 1.02) return; clearTimeout(volta);
      volta = setTimeout(() => { ficha.content = normal + ',minimum-scale=1'; setTimeout(() => { ficha.content = normal; scrollTo(0, 0); }, 60); }, 150);
    };
    vv.addEventListener('resize', confere); confere();
  }

  // ---------- Relógio ----------
  let last = 0, acc = 0, abrindo = true; function fechaAbertura() { abrindo = false; $('abre').classList.add('sai'); setTimeout(() => show('abre', false), 400); }
  function sons(dt) {
    const v = game.cav.v; if (v > 1.5) { cascoT -= dt; if (cascoT <= 0) { const p = v > 4 ? [0.1, 0.1, 0.4] : [0.28]; cascoT = p[casco % p.length] * 9.5 / Math.max(5, v); sfx.casco([1, 1.12, 0.9][casco++ % 3], Math.min(1, v / 9)); } }
    if (game.arma) { zumT -= dt; if (zumT <= 0) { zumT = 0.36; sfx.zum(1); } }
  }
  function frame(t) {
    requestAnimationFrame(frame); const dt = Math.min(0.1, (t - last) / 1000 || 0); last = t; const on = mode === 'menu' || mode === 'play', menu = mode === 'menu' || mode === 'instalar' || (mode === 'help' && helpFrom === 'menu') || (mode === 'ajustes' && ajFrom === 'menu');
    if (on) {
      acc += dt; while (acc >= Laco.DT) { acc -= Laco.DT; if (autom) autom(); game.step(); }
      if (autom && game.res && game.faseT > 3) cenaDemo();
      if (mode === 'play') { sons(dt); if (game.res) { if (!game.anotada && game.faseT > 2.3) segue(); else if (game.anotada) { game.pausa -= dt; if (game.pausa <= 0) { if (m.winner >= 0) finish(); else armada(); } } } }
      if (mode === 'play') { hint(); medidor(); }
    }
    if (abrindo) { const c = scene.carga(); $('load').style.width = c * 100 + '%'; if (c >= 1 && t > 1500) { fechaAbertura(); if (scene.falhou()) { $('erro').textContent = 'O cavalo não carregou. Confira a internet e recarregue a página.'; show('erro', true); $('play').disabled = true; } } }
    scene.draw(game, op, on ? dt : 0, menu, t / 1000);
  }
  function boot(d) {
    const c = (d && d.cfg) || store.get(KEY); vit = Object.assign({}, d && d.vit, store.get(KEY + '-ranking')); Object.assign(op, store.get(KEY + '-laco'));
    if (c) { marca(Laco.catIndex(c.level)); for (const n of ['n', 'quem', 'pelo']) { const i = [...document.querySelectorAll(`input[name=${n}]`)].find(x => x.value === String(c[n])); if (i) i.checked = true; } } for (const n of ['giro', 'vento']) { const i = [...document.querySelectorAll(`input[name=${n}]`)].find(x => x.value === op[n]); if (i) i.checked = true; }
    try { scene = criarCena($('cv')); } catch (e) { console.warn(e); fechaAbertura(); $('erro').textContent = window.THREE ? 'Seu navegador não conseguiu abrir o 3D. Ative a aceleração de hardware ou tente outro navegador.' : 'O 3D não carregou. Confira a internet e recarregue a página.'; show('erro', true); $('play').disabled = true; return; }
    window.cenaInfo = scene.info; volume(store.get(KEY + '-som')); camera(String((d && d.vista) || store.get(KEY + '-camera')));
    if (d && d.match && d.match.winner < 0) { start(c, d.match); setMode('paused'); } else demo(); requestAnimationFrame(frame);
  }
  const hot = window.claude && window.claude.hot;
  if (hot && hot.snapshot) hot.snapshot(() => (m && (mode === 'play' || mode === 'paused') ? { cfg, vit, vista: scene.vistas[vista], match: m } : { cfg: readForm(), vit, vista: scene ? scene.vistas[vista] : '' }));
  if (hot && hot.ready) hot.ready(boot); else boot((hot && hot.data) || {});
}
