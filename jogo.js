// Liga tudo: menu, comandos, som, placar na tela e o relógio do jogo.
{
  const $ = id => document.getElementById(id);
  const show = (id, on) => { $(id).hidden = !on; };
  const names = ['Você', 'Nico', 'Lia', 'Téo'];
  const KEY = 'padel-opcoes';
  let game = null, scene = null, mode = 'menu', cfg = {}, som = 0, helpFrom = 'menu', slow = 1;
  const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* sem armazenamento */ } } };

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
      abreVozes();
    } catch (e) { ac = null; }
  }
  function tone(f, f2, dur, vol, type) {
    if (!ac || som === 2 || mode !== 'play') return;
    const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dur);
  }
  function hiss(freq, dur, vol) {
    if (!ac || som === 2 || mode !== 'play') return;
    const t = ac.currentTime, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noise; s.loop = true; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 0.8;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f).connect(g).connect(ac.destination); s.start(t, Math.random() * 0.5); s.stop(t + dur);
  }
  const sfx = {
    hit(p) { tone(330 + p * 90, 120, 0.1, 0.35, 'triangle'); hiss(1500, 0.05, 0.4); },
    smash() { tone(260, 70, 0.17, 0.55, 'triangle'); hiss(900, 0.09, 0.7); },
    floor() { tone(170, 80, 0.07, 0.22); hiss(500, 0.04, 0.12); },
    glass() { tone(880, 520, 0.12, 0.13); tone(210, 110, 0.1, 0.28); },
    mesh() { hiss(3400, 0.25, 0.25); tone(620, 480, 0.2, 0.05, 'square'); },
    net() { hiss(700, 0.14, 0.3); },
    point(us) { tone(us ? 520 : 330, us ? 540 : 320, 0.12, 0.16, 'triangle'); setTimeout(() => tone(us ? 780 : 247, us ? 800 : 240, 0.22, 0.16, 'triangle'), 110); }
  };

  // ---------- Conversa da dupla: balões na tela e as falas gravadas (sem elas, a voz do próprio aparelho) ----------
  const SONS = ['Som ligado', 'Sem vozes', 'Som desligado'], fala = window.speechSynthesis, ditas = [null, null]; let falas = null, voz = null;
  function achaVoz() {
    const l = fala ? fala.getVoices().filter(v => /^pt/i.test(v.lang)) : [], br = l.filter(v => /BR/i.test(v.lang)), t = br.length ? br : l;
    voz = t.find(v => /daniel|antonio|ant\u00f4nio|felipe|ricardo|thiago/i.test(v.name)) || t.find(v => v.localService) || t[0] || null;
  }
  if (fala) { achaVoz(); fala.addEventListener && fala.addEventListener('voiceschanged', achaVoz); }
  // As falas de cada um vêm em um arquivo só; vozes.js diz onde cada uma começa e quanto dura
  const gravadas = [null, null], baixadas = window.VOZES ? ['voce', 'nico'].map(n => fetch(`vozes/${n}.mp3`).then(r => { if (!r.ok) throw new Error(n); return r.arrayBuffer(); }).catch(() => null)) : [];
  let abertas = false, tocando = null;
  function abreVozes() {
    if (abertas) return; abertas = true;
    baixadas.forEach((p, i) => p.then(b => b && ac.decodeAudioData(b)).then(b => { gravadas[i] = b || null; }).catch(() => { /* fica a voz do aparelho */ }));
  }
  function para() { if (tocando) { try { tocando.s.stop(); } catch (e) { /* já parou */ } tocando = null; } }
  // Devolve false se a fala não está gravada. Uma voz por vez: a urgente corta a outra; a resposta espera a outra acabar, se faltar pouco
  function toca(quem, texto, urgente) {
    const onde = gravadas[quem] && window.VOZES[quem][texto]; if (!onde || !ac) return false;
    let t = ac.currentTime;
    if (tocando && tocando.fim > t) { if (urgente) para(); else if (tocando.fim - t < 1.4) t = tocando.fim + 0.06; else return true; }
    const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = gravadas[quem]; g.gain.value = 0.95;
    s.connect(g).connect(ac.destination); s.start(t, onde[0] - 0.04, onde[1] + 0.12); tocando = { s, fim: t + onde[1] };     // a folga cobre o atraso que alguns navegadores põem no mp3
    return true;
  }
  const cala = () => { para(); try { fala && fala.cancel(); } catch (e) { /* sem voz */ } };
  function diz(quem, texto, urgente) {
    const b = $('falas').children[quem]; b.lastChild.textContent = texto; b.hidden = false;
    ditas[quem] = performance.now() + 1100 + texto.length * 38;
    if (som || toca(quem, texto, urgente) || !voz) return;
    try {
      if (fala.speaking || fala.pending) { if (!urgente) return; fala.cancel(); }
      const u = new SpeechSynthesisUtterance(texto); u.voice = voz; u.lang = voz.lang; u.rate = 1.3; u.pitch = quem ? 0.8 : 1.15; fala.speak(u);
    } catch (e) { /* sem voz: fica só o balão */ }
  }
  // Põe cada balão junto da cabeça de quem fala; se a pessoa está fora da tela, encosta na borda do lado dela
  function baloes() {
    const W = innerWidth, H = innerHeight, pe = touch() && H > W, topo = $('msg').classList.contains('on') ? $('msg').getBoundingClientRect().bottom + 8 : pe ? 182 : 84;
    [...$('falas').children].forEach((b, i) => {
      if (b.hidden) return;
      if (performance.now() > ditas[i]) { b.hidden = true; return; }
      const c = scene.cabeca(game.players[i]), perto = c.ppm > 190, fora = c.atras || c.x < 0 || c.x > W || c.y > H;
      b.className = fora ? 'fora' : perto ? 'baixo' : ''; const w = b.offsetWidth, h = b.offsetHeight;      // mede já com o nome, que só aparece fora da tela
      let y = perto ? c.y + c.ppm * 0.55 : c.y - h - 12; const x = Math.max(8, Math.min(W - w - 8, (c.atras ? W - c.x : c.x) - w / 2));
      if (fora) y = H * 0.55 + i * (h + 8);
      y = Math.max(topo, Math.min(H - h - (pe ? 252 : 104), y));
      b.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px)`;
      b.style.setProperty('--bico', Math.max(14, Math.min(w - 14, c.x - x)) + 'px');
    });
  }

  // ---------- Placar e avisos ----------
  let mt = 0;
  function say(big, small, ms, nosso) {
    $('msg').classList.toggle('nosso', !!nosso);
    $('msg').children[0].textContent = big; $('msg').children[1].textContent = small || '';
    $('msg').classList.add('on'); clearTimeout(mt); mt = setTimeout(() => $('msg').classList.remove('on'), ms || 1500);
  }
  const NOMES = () => (!cfg.online ? ['Você e Nico', 'Lia e Téo'] : cfg.online === 'dupla' ? ['Sua dupla', 'Lia e Téo'] : ['Você', 'Rival']);
  function board() {
    const m = game.m, lab = Padel.pointLabels(m), sv = m.winner < 0 ? Padel.server(m) >> 1 : -1;
    $('sb').innerHTML = [0, 1].map(t => `<tr class="${sv === t ? 'sv' : ''}"><td class="n">${NOMES()[t]}</td>${m.history.map(h => `<td>${h[t]}</td>`).join('')}${m.winner < 0 ? `<td class="g">${m.games[t]}</td><td class="p">${lab[t]}</td>` : ''}</tr>`).join('');
  }
  let lastHint = null, feita = null;      // feita = nome da jogada que a pessoa acabou de fazer
  const touch = () => document.body.classList.contains('touch');
  function hint() {
    let h = '';
    const falta = mode === 'play' && cfg.online ? espera() : '';
    if (mode === 'play' && game.phase === 'serve' && game.server === 0)
      h = game.charging ? 'Solte dentro da marca amarela' : touch() ? 'Segure Bater para sacar' : 'Segure Espaço para sacar';
    else if (mode === 'play' && game.m.stats.points[0] + game.m.stats.points[1] < 4 && game.phase === 'rally' && game.rally.last !== 0 && game.players[0].plan && game.players[0].plan.sua !== false)
      h = game.players[0].arm ? (game.players[0].arm.held ? 'Solte na marca amarela' : '') : game.players[0].plan.y > 1.8 ? (touch() ? 'Bola alta: Smash!' : 'Bola alta: tecla L!') : touch() ? 'É sua: segure Bater!' : 'É sua: segure Espaço!';
    if (mode === 'play' && feita && performance.now() < feita.ate) h = feita.nome;
    if (falta) h = falta;
    if (h !== lastHint) { lastHint = h; $('hint').textContent = h; show('hint', !!h); }
    show('bar', mode === 'play' && game.charging);
    if (game.charging) $('bar').firstElementChild.style.width = Math.min(100, game.charge / 1.12 * 100) + '%';
  }
  // A força do golpe sobe ao lado da pessoa enquanto ela segura o botão; ao bater, fica mais um instante para dar para ver onde parou
  let forca = null;
  function medidor(t) {
    const a = game.phase === 'rally' && game.players[0].arm, f = $('forca');
    if (a) forca = { c: a.c, ate: t + 350 }; else if (forca && t > forca.ate) forca = null;
    if (f.hidden === !!forca) show('forca', !!forca);
    if (!forca) return;
    const c = scene.cabeca(game.players[0]), h = Math.max(74, Math.min(170, c.ppm * 1.15)), vao = Math.max(34, c.ppm * 0.62), fora = c.atras || c.x < 0 || c.x > innerWidth;
    let x = c.x - vao - 9; if (x < 10) x = c.x + vao - 9;
    x = Math.max(10, Math.min(innerWidth - 28, fora ? (c.atras ? innerWidth - c.x : c.x) : x));
    const y = Math.max(90, Math.min(innerHeight - h - (touch() && innerHeight > innerWidth ? 240 : 100), c.y + c.ppm * 0.2));
    f.style.height = h + 'px'; f.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px)`;
    f.className = forca.c > Padel.CERTA[1] ? 'passou' : forca.c >= Padel.CERTA[0] ? 'certa' : ''; f.firstElementChild.style.height = Math.min(100, forca.c / 1.12 * 100) + '%';
  }

  const JOGADAS = { vibora: 'Víbora!', bajada: 'Bajada!', chiquita: 'Chiquita!' };
  function onEvent(e, d) {
    if (!scene || !game) return;
    if (cfg.online && !game.remoto) Online.grava(game, e, d);
    if (e === 'ball') {
      const b = game.ball;
      if (d.type === 'floor') { if (Math.abs(b.vy) > 1) { sfx.floor(); scene.puff(b.x, 0.03, b.z); } }
      else if (d.type === 'wall') { sfx[d.d](); scene.puff(b.x, b.y, b.z, Math.abs(b.x) > 4.9 ? 'x' : 'z'); }
      else if (d.type === 'net' || d.type === 'cord') sfx.net();
    }
    if (e === 'hit') { d.type === 'smash' ? (sfx.smash(), scene.tranco(1)) : sfx.hit(d.power); }
    if (mode !== 'play') return;
    if (e === 'hit' && !d.id && d.jogada) feita = { nome: d.jogada === 'curto' ? 'Lob curto!' : d.livre ? 'Paralela no corredor aberto!' : 'Paralela!', ate: performance.now() + 1000 };
    falas.evento(game, e, d);
    if (e === 'hit' && d.id === 0 && (d.fora || JOGADAS[d.type])) say(d.fora ? 'Buscou lá fora!' : JOGADAS[d.type], '', 800, true);
    if (e === 'fault') say(d.why, d.why.startsWith('Let') ? '' : 'Segundo saque');
    if (e === 'point') {
      const us = d.winner === 0, m = game.m;
      const tail = { game: us ? 'Game de vocês' : 'Game dos rivais', set: us ? 'Set de vocês' : 'Set dos rivais', match: us ? 'Vitória!' : 'Fim de jogo' }[d.res];
      const l = Padel.pointLabels(m), who = us ? 'Ponto de vocês' : 'Ponto dos rivais';
      say(d.passou ? 'Forte demais' : d.why, tail || `${who}: ${l[0] === l[1] && l[0] === '40' ? 'iguais' : l.join(' a ')}`, 1600, us);
      sfx.point(us);
      if (d.res === 'game' && m.tb) setTimeout(() => mode === 'play' && say('Tie-break', 'Até 7 pontos'), 1700);
      board();
    }
    if (e === 'newpoint') board();
    if (e === 'over') finish();
  }

  // ---------- Ranking: vitórias por categoria, guardadas neste aparelho ----------
  const CATS = Padel.CATS; let vit = {};
  const melhor = () => { let i = CATS.length - 1; while (i >= 0 && !vit[CATS[i].id]) i--; return i; };
  function ranking() {
    const b = melhor();
    $('rank').textContent = b < 0 ? 'Vença para entrar no ranking' : `Seu ranking: ${CATS[b].nome}`;
    document.querySelectorAll('input[name=level]').forEach(i => { i.parentNode.classList.toggle('venceu', !!vit[i.value]); i.title = vit[i.value] ? `Vitórias: ${vit[i.value]}` : ''; });
  }
  const marca = i => { const e = document.querySelector(`input[name=level][value=${CATS[i].id}]`); if (e) e.checked = true; };

  // ---------- Telas ----------
  function readForm() {
    const v = n => document.querySelector(`input[name=${n}]:checked`).value;
    return { level: v('level'), length: v('length'), side: v('side'), ajuda: $('assist').checked, golden: $('golden').checked };
  }
  function setMode(m) {
    mode = m;
    for (const s of ['menu', 'help', 'instalar', 'sala', 'paused', 'end']) show(s, m === s);
    const inGame = m === 'play' || m === 'paused' || m === 'end' || (m === 'help' && helpFrom === 'paused');
    show('score', inGame); show('top', m === 'play'); show('touch', m === 'play');
    if (cfg.online && game && game.players) { if (game.remoto) game.pausa(m === 'paused' || m === 'help'); else Online.envia(game, m !== 'play' && m !== 'end', true); }
    if (m !== 'play') { show('hint', false); show('bar', false); show('forca', false); forca = null; lastHint = null; $('msg').classList.remove('on'); clearInput(); cala(); }
    show('falas', m === 'play');
    const f = { menu: 'play', help: 'back', instalar: 'back2', sala: 'back3', paused: 'resume', end: $('next').hidden ? ($('again').hidden ? 'tomenu' : 'again') : 'next' }[m];
    if (f) $(f).focus({ preventScroll: true }); else document.activeElement && document.activeElement.blur();
  }
  function demo() { cfg = {}; Online.limpa(); ranking(); game = Padel.createGame({ level: 'terceira', length: 'completa', demo: true }, onEvent); setMode('menu'); }
  function start(c, saved) { cfg = Object.assign({}, c, { level: CATS[Padel.catIndex(c.level)].id, assist: c.ajuda === true }); c = cfg;      // "ajuda" é a escolha nova; a antiga vinha ligada de fábrica e não vale mais
    $('pcat').textContent = `${CATS[Padel.catIndex(c.level)].nome} categoria. A partida está parada.`; game = null; falas = c.online ? MUDO : Falas.cria(diz); if (c.online) { cfg.assist2 = Online.ajudaDoPar(); Online.novaPartida(c); } [...$('falas').children].forEach(b => { b.hidden = true; });
    game = Padel.createGame(c, onEvent, saved); board(); setMode('play'); falas.evento(game, 'newpoint', { server: game.server, second: false }); }
  // ---------- Online ----------
  const MUDO = { evento() {}, passo() {} };      // com duas pessoas, ninguém fala pelo parceiro
  const espera = () => (game && game.remoto ? game.espera() : Online.parado());
  function comecaRemoto() {      // o anfitrião começou: este aparelho entra na partida dele
    const i = Online.info(); game = null; falas = MUDO; cfg = { level: CATS[Padel.catIndex(i.nivel)].id, online: Online.modo(), convidado: true };
    $('pcat').textContent = 'A partida está parada para vocês dois.'; [...$('falas').children].forEach(b => { b.hidden = true; });
    game = Online.remoto(onEvent, $('assist').checked); board(); setMode('play');
  }
  let sT = 0, sLista = null;
  function telaSala() {
    setMode('sala'); show('escolhe', true); $('criar').disabled = true; $('sinfo').textContent = 'Conectando…'; sLista = null;
    Online.conecta().then(ok => { if (mode !== 'sala') return; $('criar').disabled = !ok; $('sinfo').textContent = ok ? 'Abra o jogo nos dois aparelhos. Um cria a sala e o outro entra.' : 'Não consegui conectar. O online funciona no link do Claude, com a sua conta aberta.'; });
  }
  function cuidaSala(t) {
    if (t - sT < 250) return; sT = t;
    if (Online.papel() === 'anfitriao' && Online.procura() && mode === 'sala') {
      const m = Online.modo(), c = Object.assign(readForm(), { online: m }); audio(); return start(c);
    }
    if (Online.chamou() && (mode === 'sala' || mode === 'end' || mode === 'play' || mode === 'paused')) return comecaRemoto();
    if (mode !== 'sala' || Online.papel()) return;
    const l = Online.salas(), chave = JSON.stringify(l); if (chave === sLista) return; sLista = chave;
    $('salas').replaceChildren(...l.map(s => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'go'; b.textContent = `Entrar na sala ${s.c} (${s.m === 'dupla' ? 'mesma dupla' : 'um contra o outro'})`;
      b.onclick = () => { audio(); Online.entra(s, $('assist').checked); show('escolhe', false); $('sinfo').textContent = 'Entrando na sala ' + s.c + '…'; }; return b;
    }));
  }
  const ONLINE = false;      // online desligado por enquanto: troque para true para o botão voltar ao menu
  if (ONLINE) for (const ms of [0, 1000, 4000]) setTimeout(() => show('online', Online.temSala()), ms); $('online').onclick = telaSala;
  $('criar').onclick = () => { audio(); const c = Online.cria(document.querySelector('input[name=modo]:checked').value, readForm()); show('escolhe', false); $('sinfo').textContent = `Sala ${c} criada. No outro aparelho, abra o PadelSet, toque em "Jogar online" e entre na sala ${c}. A partida começa sozinha.`; };
  $('back3').onclick = () => { Online.limpa(); setMode('menu'); };

  function finish() {
    const m = game.m, s = m.stats, w = m.winner === 0;
    $('et').textContent = w ? 'Vocês venceram!' : 'Vitória dos rivais';
    const c = Padel.catIndex(cfg.level), antes = melhor(), sobe = w && !cfg.online && c + 1 < CATS.length;
    show('again', !cfg.convidado); if (cfg.online) $('again').textContent = 'Jogar de novo';
    if (w && !cfg.online) { vit[cfg.level] = (vit[cfg.level] || 0) + 1; store.set(KEY + '-ranking', vit); }
    $('es').textContent = `${CATS[c].nome} categoria, placar ${m.history.map(h => h.join(' a ')).join(', ')}.${cfg.convidado ? ' Se o outro jogador começar outra partida, você entra direto.' : ''}`;
    $('subiu').textContent = c === CATS.length - 1 ? 'Você venceu na Primeira, a categoria mais alta!' : `${antes < 0 ? 'Você entrou no ranking' : 'Seu ranking subiu'}: ${CATS[c].nome} categoria.`;
    show('subiu', w && !cfg.online && c > antes); show('next', sobe); $('again').classList.toggle('alt', sobe);
    if (sobe) $('next').textContent = `Jogar na ${CATS[c + 1].nome}`;
    $('stats').innerHTML = [['', 'Vocês', 'Rivais'], ['Pontos ganhos', ...s.points], ['Bolas vencedoras', ...s.winners], ['Erros', ...s.errors], ['Maior troca de bola', s.longest + ' golpes', '']]
      .map(r => `<tr>${r[2] === '' && r[0] ? `<td>${r[0]}</td><td colspan="2">${r[1]}</td>` : r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('');
    setMode('end');
  }
  const JOGO = [['Saque', 'Sem direção, vai na diagonal, no corpo. Aponte para o meio e ele vai no T, no centro; para fora, vai no vidro lateral'],
    ['Revés', 'Deixe a bola passar à esquerda do seu jogador e bata: sai mais fraco e cortado, e quica baixo'],
    ['Chiquita', 'Bater fraco com a direção para trás, quando os rivais estão na rede: cai nos pés deles'],
    ['Bajada', 'Bater forte na bola alta que voltou do vidro do fundo']];
  function help(from) {
    helpFrom = from;
    const k = touch() ? [['Arraste o dedo', 'Anda e mira, em qualquer lugar da tela'], ['Bater', 'Golpe normal, voleio e saque. Em bola alta é bandeja; na marca amarela, víbora'], ['Lob', 'Toque rápido: lob curto. Segurando: alto e fundo'], ['Smash', 'Bola alta. Na marca e perto da rede, sai por 3. Em bola baixa, deixadinha'], ...JOGO]
      : [['Setas ou WASD', 'Anda e mira'], ['Espaço ou J', 'Golpe normal, voleio e saque. Em bola alta é bandeja; na marca amarela, víbora'], ['K', 'Lob. Toque rápido: curto. Segurando: alto e fundo'], ['L', 'Smash em bola alta. Na marca e perto da rede, sai por 3. Em bola baixa, deixadinha'], ...JOGO, ['C', 'Troca a câmera'], ['P', 'Pausa']];
    $('keys').innerHTML = k.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('');
    setMode('help');
  }
  $('form').addEventListener('submit', e => { e.preventDefault(); audio(); const c = readForm(); store.set(KEY, c); start(c); });
  $('how').onclick = () => help('menu'); $('how2').onclick = () => help('paused'); $('back').onclick = () => setMode(helpFrom);
  $('back2').onclick = () => setMode('menu'); window.telaInstalar = () => setMode('instalar');
  $('pause').onclick = () => setMode('paused'); $('resume').onclick = () => { audio(); setMode('play'); };
  $('quit').onclick = $('tomenu').onclick = demo; $('again').onclick = () => { audio(); start(cfg); };
  $('next').onclick = () => { audio(); const i = Padel.catIndex(cfg.level) + 1; marca(i); cfg.level = CATS[i].id; store.set(KEY, cfg); start(cfg); };
  function volume(v) { som = v % 3 || 0; if (som) cala(); $('mute').textContent = SONS[som]; }
  $('mute').onclick = () => { volume(som + (voz || window.VOZES ? 1 : som ? 1 : 2)); store.set(KEY + '-som', som); $('mute').blur(); };     // sem nenhuma voz, pula "Sem vozes"
  let vista = 0;
  function camera(v) { vista = Math.max(0, typeof v === 'number' ? v % scene.vistas.length : scene.vistas.indexOf(v)); scene.vista(vista); $('cam').textContent = 'Câmera: ' + scene.vistas[vista]; setInput(); }
  function proxima() { camera(vista + 1); store.set(KEY + '-camera', scene.vistas[vista]); }
  $('cam').onclick = () => { proxima(); $('cam').blur(); };
  document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play') setMode('paused'); });

  // ---------- Comandos ----------
  const dirs = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd' };
  const shots = { Space: 'drive', KeyJ: 'drive', KeyK: 'lob', KeyL: 'smash' };
  const down = new Set();
  let stick = { x: 0, z: 0 }, active = null, deitada = false;
  function setInput() {
    const h = c => Object.keys(dirs).some(k => dirs[k] === c && down.has(k)) ? 1 : 0;
    const x = h('r') - h('l') + stick.x, z = h('d') - h('u') + stick.z, n = Math.max(1, Math.hypot(x, z));
    deitada = !!scene && scene.lado();      // com a quadra deitada, a direita da tela é o fundo dos rivais
    if (game) { game.input.x = (deitada ? z : x) / n; game.input.z = (deitada ? -x : z) / n; }
  }
  function press(id, type) { if (mode !== 'play') return; active = id; game.press(type); }
  function release(id) { if (active !== id) return; active = null; if (mode === 'play') game.release(); }
  function clearInput() {
    down.clear(); solta(); active = null; setInput();
    if (game && game.remoto) { if (mode !== 'end') game.cancela(); }
    else if (game) { game.charging = false; game.charge = 0; const p = game.players[0]; p.arm = null; p.pre = null; }
    document.querySelectorAll('#btns button').forEach(b => b.classList.remove('on'));
  }
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'KeyP' || e.code === 'Escape') {
      if (e.repeat) return;
      if (mode === 'play') setMode('paused'); else if (mode === 'paused') setMode('play'); else if (mode === 'help') setMode(helpFrom); else if (mode === 'instalar') setMode('menu'); else if (mode === 'sala') $('back3').onclick();
      return;
    }
    if (mode !== 'play') return;
    if (e.code === 'KeyC') { if (!e.repeat) proxima(); return; }
    if (dirs[e.code]) { down.add(e.code); setInput(); e.preventDefault(); document.body.classList.remove('touch'); }
    if (shots[e.code]) { e.preventDefault(); document.body.classList.remove('touch'); if (!e.repeat) press(e.code, shots[e.code]); }
  });
  addEventListener('keyup', e => { if (dirs[e.code]) { down.delete(e.code); setInput(); } if (shots[e.code]) release(e.code); });
  addEventListener('blur', () => { if (mode === 'play') clearInput(); });
  addEventListener('pointerdown', e => { if (e.pointerType === 'touch') document.body.classList.add('touch'); }, true);
  if (matchMedia('(pointer: coarse)').matches) document.body.classList.add('touch');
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
  document.querySelectorAll('#btns button').forEach(b => {
    const up = () => { b.classList.remove('on'); release(b.id); };
    b.addEventListener('pointerdown', e => { b.setPointerCapture(e.pointerId); b.classList.add('on'); press(b.id, b.dataset.s); e.preventDefault(); });
    b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
    b.addEventListener('contextmenu', e => e.preventDefault());
  });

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
  let last = 0, acc = 0, abrindo = true;
  function fechaAbertura() { abrindo = false; $('abre').classList.add('sai'); setTimeout(() => show('abre', false), 400); }
  function frame(t) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, (t - last) / 1000 || 0); last = t;
    cuidaSala(t);
    const remoto = !!(game && game.remoto), on = mode === 'menu' || mode === 'sala' || (mode === 'play' && (remoto || !cfg.online || !Online.parado()));
    if (remoto) { game.passo(dt); if (mode === 'play' && game.phase === 'over' && game.m.winner >= 0) finish(); }
    else if (cfg.online) Online.aplica(game);
    if (on) {
      if (deitada !== scene.lado()) setInput();
      slow = game.phase === 'dead' && game.phaseT < 0.35 ? 0.45 : 1;   // câmera lenta no fim do ponto
      if (!remoto) acc += dt * slow;
      while (acc >= Padel.DT) { acc -= Padel.DT; game.step(); if (mode === 'end') break; if (mode === 'play') falas.passo(game); }
    }
    if (mode === 'play' || mode === 'menu') hint();
    if (cfg.online && !remoto) Online.envia(game, mode !== 'play' && mode !== 'end');
    if (abrindo) { const c = scene.carga(); $('load').style.width = c * 100 + '%'; if (c >= 1 && t > 1700) fechaAbertura(); }
    scene.draw(game, on ? dt : 0, mode === 'menu' || mode === 'sala' || mode === 'instalar' || (mode === 'help' && helpFrom === 'menu'), t / 1000);
    if (mode === 'play') { baloes(); medidor(t); }
  }

  function boot(d) {
    const c = (d && d.cfg) || store.get(KEY);
    vit = Object.assign({}, d && d.vit, store.get(KEY + '-ranking'));
    if (c) {
      marca(Padel.catIndex(c.level));
      for (const n of ['length', 'side']) { const i = [...document.querySelectorAll(`input[name=${n}]`)].find(x => x.value === c[n]); if (i) i.checked = true; }
      $('assist').checked = c.ajuda === true; $('golden').checked = !!c.golden;
    }
    try { scene = criarCena($('cv')); } catch (e) {
      const p = document.querySelector('#form p'); fechaAbertura(); p.textContent = window.THREE ? 'Seu navegador não conseguiu abrir o 3D. Ative a aceleração de hardware ou tente outro navegador.' : 'O 3D não carregou. Confira a internet e recarregue a página.';
      $('play').disabled = true; return;
    }
    volume(store.get(KEY + '-som')); window.cenaInfo = scene.info; camera(String((d && d.vista) || store.get(KEY + '-camera')));
    if (d && d.match && d.match.winner < 0) { start(c, d.match); setMode('paused'); } else demo();
    requestAnimationFrame(frame);
  }
  const hot = window.claude && window.claude.hot;
  if (hot && hot.snapshot) hot.snapshot(() => (mode === 'play' || mode === 'paused') && !cfg.online ? { cfg, vit, vista: scene.vistas[vista], match: game.m } : { cfg: readForm(), vit, vista: scene ? scene.vistas[vista] : '' });
  if (hot && hot.ready) hot.ready(boot); else boot((hot && hot.data) || {});
}
