// Jogo online para duas pessoas, igual nos três jogos. Um aparelho (o anfitrião) roda a partida inteira; o outro (o convidado)
// manda os comandos e desenha o que recebe. O servidor de salas (pasta servidor/) só repassa as mensagens entre os dois.
// Vai sempre o estado completo, então mensagem perdida não faz falta.
// O convidado vê a quadra do lado dele: os jogadores são renumerados (ele é sempre o 0) e, se for rival, a quadra é girada.

// ---------- Ligação com o servidor ----------
// Endereço em servidor.js (window.SALA_URL). Se a conexão cair, volta sozinha para o mesmo lugar na sala.
function criaCanal(url, jogo) {
  let ws = null, lugar = null, meu = {}, outro = null, pedido = null, ativo = false, tent = 0, relogio = 0;
  const canal = { caiu: '', sala: () => lugar, outro: () => (outro && outro.on ? outro : null), acabou: () => !!(outro && outro.fim), ligado: () => !!(ws && ws.readyState === 1 && lugar) };
  const junta = (a, d) => { const o = Object.assign({}, a); for (const k in d) if (d[k] === null) delete o[k]; else o[k] = d[k]; return o; };
  const diz = o => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); };
  function recebe(m) {
    if (m.t === 'sala') {
      const volta = lugar && lugar.eu === m.eu; tent = 0; canal.caiu = '';
      lugar = { c: String(m.c), eu: m.eu, chave: m.chave, dono: m.dono, info: m.info || {} }; outro = m.outro ? { id: m.outro.de, d: m.outro.d || {}, on: !!m.outro.on } : null;
      if (volta) diz({ t: 'p', d: meu, tudo: 1 }); if (pedido) { pedido.ok(lugar); pedido = null; }
    } else if (m.t === 'chegou') outro = { id: m.de, d: m.d || {}, on: true };
    else if (m.t === 'p' && outro && outro.id === m.de) outro.d = junta(m.tudo ? {} : outro.d, m.d);
    else if (m.t === 'saiu' && outro && outro.id === m.de) { outro.on = false; outro.fim = !!m.fim; }
    else if (m.t === 'erro') { if (pedido) { pedido.no(m); pedido = null; ativo = false; } else { canal.caiu = 'A sala foi fechada'; ativo = false; } }
  }
  function abre(primeira) {
    clearTimeout(relogio); const w = ws = new WebSocket(url);
    const prazo = setTimeout(() => { if (w.readyState !== 1) w.close(); }, 8000);
    w.onopen = () => { clearTimeout(prazo); if (w === ws) diz(lugar ? { t: 'volta', c: lugar.c, eu: lugar.eu, chave: lugar.chave } : primeira); };
    w.onmessage = e => { if (w !== ws) return; let m; try { m = JSON.parse(e.data); } catch (x) { return; } recebe(m); };
    w.onclose = () => {
      clearTimeout(prazo); if (w !== ws) return; ws = null; if (!ativo) return;
      if (!lugar) { if (pedido) { pedido.no({ por: 'rede' }); pedido = null; } ativo = false; return; }
      relogio = setTimeout(() => abre(), Math.min(4000, 400 * 2 ** tent++));
    };
  }
  const pede = o => new Promise((ok, no) => { canal.sai(); pedido = { ok, no }; ativo = true; canal.caiu = ''; try { abre(o); } catch (e) { pedido = null; ativo = false; no({ por: 'rede' }); } });
  canal.cria = info => pede({ t: 'cria', jogo, info });
  canal.entra = c => pede({ t: 'entra', jogo, c });
  // rápido = quadro da partida: se a fila de envio encher, pula, porque o próximo já traz tudo
  canal.poe = (d, rapido) => { meu = junta(meu, d); if (canal.ligado() && !(rapido && ws.bufferedAmount > 16000)) diz({ t: 'p', d }); };
  canal.sai = () => { clearTimeout(relogio); if (ws) { diz({ t: 'sai' }); const w = ws; ws = null; w.close(); } lugar = outro = null; meu = {}; ativo = false; tent = 0; };
  // ao voltar para o jogo (o celular corta a conexão em segundo plano), tenta na hora
  const acorda = () => { if (!document.hidden && ativo && lugar && !ws) { tent = 0; abre(); } };
  document.addEventListener('visibilitychange', acorda); addEventListener('online', acorda);
  return canal;
}

// o: { jogo, Motor, trocas, corre(queda, segurando), extra(g), poeExtra(g, x, k) }
// trocas: em cada modo, qual jogador da partida ocupa cada lugar na tela do convidado
function criaOnline(o) {
  const ATRASO = 0.1, r = (v, k = 100) => Math.round(v * k) / k, num = (v, d = 0) => (Number.isFinite(v) ? v : d), N = Object.values(o.trocas)[0].length;
  const lim = (v, a, b) => Math.max(a, Math.min(b, num(v)));
  const TROCA = o.trocas, TIPOS = ['drive', 'lob', 'smash'], url = String(window.SALA_URL || ''), Motor = o.Motor;
  const canal = /^wss?:/.test(url) && window.WebSocket ? criaCanal(url, o.jogo) : null;
  let papel = null, modo = '', partida = 0, info = null, par = '', evs = [], evN = 0, ultimoEnvio = 0, visto = 0, vistoC = 0, inT = 0, inEm = 0;
  const agora = () => performance.now(), poe = (d, rapido) => { if (canal) canal.poe(d, rapido); };
  const dele = () => { const p = canal && canal.outro(); return p ? p.d : null; };
  function limpa() { if (papel && canal) canal.sai(); papel = null; evs = []; info = null; partida = 0; par = ''; }

  // ---------- Anfitrião ----------
  // Os dois devolvem o número da sala, ou falham com { por: motivo }
  async function cria(m, cfg) { limpa(); papel = 'anfitriao'; modo = m; try { info = { m, nivel: cfg.level }; return (await canal.cria(info)).c; } catch (e) { papel = null; throw e; } }
  async function entra(c, ajuda) {
    limpa(); papel = 'convidado';
    try { const s = await canal.entra(c); if (!TROCA[s.info.m]) throw { por: 'versao' }; modo = s.info.m; info = { m: modo, nivel: String(s.info.nivel) }; poe({ quer: { ajuda: !!ajuda } }); return s.c; } catch (e) { limpa(); throw e; }
  }
  // Chegou alguém que ainda não está na partida?
  function procura() {
    const p = canal && canal.outro(); if (papel !== 'anfitriao' || !p || !p.d.quer || p.id === par) return false;
    par = p.id; visto = vistoC = inT = 0; return true;
  }
  function novaPartida() { partida = Date.now() % 1e9; evs = []; visto = vistoC = inT = 0; }
  function grava(g, e, d) {
    if (papel !== 'anfitriao' || !g || e === 'timing' || e === 'serve') return;
    const b = g.ball, q = {}; for (const k of Object.keys(d || {})) if (['string', 'number', 'boolean'].includes(typeof d[k])) q[k] = typeof d[k] === 'number' ? r(d[k]) : d[k];
    evs.push({ n: ++evN, t: r(g.t, 1000), e, d: q, b: [r(b.x), r(b.y), r(b.z), r(b.vy)], q: agora() });
  }
  const ajudaDoPar = () => { const d = dele(); return !!(d && d.quer && d.quer.ajuda); };
  // Passa para a partida os comandos que chegaram do convidado
  function aplica(g) {
    const d = dele(), i = d && d.i; if (!i || i.v !== partida) return;
    const id = TROCA[modo][0], k = modo === 'rival' ? -1 : 1, q = g.players[id];
    if (i.t !== inT) { inT = i.t; inEm = agora(); }
    const x = lim(i.x, -1, 1), z = lim(i.z, -1, 1); q.input.x = x * k; q.input.z = z * k;
    if (num(i.k) > vistoC) { vistoC = i.k; g.cancela(id); }
    if (num(i.n) > visto && TIPOS.includes(i.tipo)) { visto = i.n; q.solto = false; g.press(i.tipo, id); }
    if (i.solto && num(i.n) === visto && !q.solto) { q.solto = true; g.release(id, lim(i.c, 0, 1.12)); }
  }
  const falha = () => canal.caiu || (canal.acabou() ? 'O outro jogador saiu da sala' : !canal.ligado() ? 'Sua internet caiu. Reconectando…' : !canal.outro() ? 'Esperando o outro jogador voltar' : '');
  const parado = () => { const f = falha(); if (f) return f; const i = dele().i; return i && i.v === partida && i.pausa ? 'O outro jogador pausou' : ''; };
  function envia(g, pausa, ja) {
    const t = agora(); if (papel !== 'anfitriao' || !partida || (!ja && t - ultimoEnvio < 32)) return; ultimoEnvio = t;
    evs = evs.filter(e => t - e.q < 1500).slice(-14);
    const b = g.ball, R = g.rally, m = g.m;
    poe({ j: {
      v: partida, x: o.extra ? o.extra(g) : 0, t: r(g.t, 1000), ph: g.phase, pt: r(g.phaseT), sv: g.server, sd: g.serveSide, sg: g.second, sh: g.shots, f: g.fest === undefined ? -1 : g.fest,
      b: [r(b.x, 1000), r(b.y, 1000), r(b.z, 1000), r(b.vx), r(b.vy), r(b.vz)], r: R ? [R.last, R.lastPlayer, R.bounces, !!R.serve, R.lastType] : 0,
      p: g.players.map(p => [r(p.x, 1000), r(p.z, 1000), r(p.vx), r(p.vz), p.human ? 1 : 0,
        p.plan ? [r(p.plan.t, 1000), r(p.plan.x), r(p.plan.y), r(p.plan.z), r(p.plan.sx), p.plan.b, p.plan.sua === false ? 0 : 1] : 0,
        p.swing && g.t - p.swing.t < 1.2 ? [r(p.swing.t, 1000), p.swing.type, r(p.swing.x), r(p.swing.y), r(p.swing.z), p.swing.right ? 1 : 0] : 0, p.arm ? 1 : 0]),
      c: [g.charging ? 1 : 0, r(g.charge), g.toServe ? r(g.toServe.t, 1000) : 0, r(num(g.aiServeAt))], l: g.landing ? [r(g.landing.x), r(g.landing.z)] : 0, q: g.queda ? [r(g.queda.x), r(g.queda.z)] : 0,
      m: { pts: m.pts, games: m.games, sets: m.sets, history: m.history, tb: m.tb, tbStart: m.tbStart, turn: m.turn, winner: m.winner, golden: m.golden, duplas: !!m.order, stats: m.stats },
      e: evs.map(e => [e.n, e.t, e.e, e.d, e.b]), pausa: !!pausa, a: [inT, r(t - inEm)]
    } }, !ja);
  }

  // ---------- Convidado ----------
  const recebido = () => { const d = dele(), j = d && d.j; return j && j.b && j.p && j.p.length === N ? j : null; };
  // Partida nova do anfitrião que este aparelho ainda não abriu
  const chamou = () => { const j = papel === 'convidado' && recebido(); return j && j.v !== partida && j.ph !== 'over' ? j : null; };

  function remoto(emit, ajuda) {
    const T = TROCA[modo], k = modo === 'rival' ? -1 : 1, tm = t => (t < 0 ? t : k < 0 ? 1 - t : t), par2 = a => (k < 0 ? [a[1], a[0]] : a).map(v => num(+v));
    const inp = { v: partida = recebido().v, t: 0, x: 0, z: 0, n: 0, tipo: 'drive', solto: true, c: 0, k: 0, pausa: false };
    let buf = [], off = null, evU = null, hist = [], me = null, aperto = 0, acc = 0, ultimo = null, enviado = 0;
    // atletas: quem é cada um de verdade. Sem isso, os dois se veriam com o mesmo uniforme
    const g = { remoto: true, atletas: T, input: { x: 0, z: 0 }, players: T.map((_, id) => ({ id, team: N > 2 ? id >> 1 : id, x: 0, z: (N > 2 ? id < 2 : !id) ? 7 : -7, vx: 0, vz: 0, human: id === 0, plan: null, swing: null, arm: null, skill: {} })), ball: { x: 0, y: 1, z: 0, vx: 0, vy: 0, vz: 0 }, path: [], charging: false, charge: 0, rally: null, shots: 0, fest: -1, t: 0, phase: 'ready', phaseT: 0, server: 0, serveSide: 1, m: null };
    let arm = null;
    const manda = ja => { const t = agora(); if (!ja && t - enviado < 32) return; enviado = t; inp.t = Math.round(t); inp.x = r(g.input.x); inp.z = r(g.input.z); poe({ i: Object.assign({}, inp) }, !ja); };
    g.press = tipo => {
      if (g.phase === 'serve' && g.server === 0) { if (g.toServe) return; g.charging = true; g.charge = 0; }
      else if (g.phase !== 'rally') return;
      inp.n++; inp.tipo = tipo; inp.solto = false; inp.c = 0; aperto = agora(); arm = g.phase === 'rally' ? { type: tipo, held: true, c: 0 } : null; manda(true);
    };
    g.release = () => {
      if (inp.solto) return; const s = (agora() - aperto) / 1000;
      inp.solto = true; inp.c = r(Math.min(1.12, g.charging ? s * 0.95 : s * (Motor.CARGA || 1.3)), 1000); g.charging = false; if (arm) arm.held = false; manda(true);
    };
    g.cancela = () => { inp.k++; inp.solto = true; g.charging = false; arm = null; manda(true); };
    g.pausa = v => { inp.pausa = v; manda(true); };
    g.espera = () => { const f = falha(), j = recebido(); return f || !j ? f || 'Esperando o outro jogador voltar' : j.v === partida && j.pausa ? 'O outro jogador pausou' : ''; };
    const placar = m => {
      const stats = {}, gira = m.duplas ? 0 : +(k < 0); for (const q in m.stats) stats[q] = Array.isArray(m.stats[q]) ? par2(m.stats[q]) : num(m.stats[q]);
      g.m = { pts: par2(m.pts), games: par2(m.games), sets: par2(m.sets), history: m.history.map(par2), tb: !!m.tb, tbStart: num(m.tbStart) + gira, turn: num(m.turn) + gira, golden: !!m.golden, winner: tm(num(m.winner, -1)), stats };
      if (m.duplas) g.m.order = [0, 2, 1, 3].map(i => T[i]);
    };
    placar(recebido().m); if (o.poeExtra && recebido().x) o.poeExtra(g, recebido().x, k);
    g.passo = dt => {
      const j = recebido(), nw = agora() / 1000;
      if (j && j !== ultimo && j.v === partida) {
        ultimo = j; const dt0 = nw - j.t; off = off === null || Math.abs(dt0 - off) > 0.4 ? dt0 : off + (dt0 - off) * 0.06;
        if (buf.length && j.t < buf[buf.length - 1].t) buf = []; buf.push(j); if (buf.length > 20) buf.shift(); placar(j.m); if (o.poeExtra && j.x) o.poeExtra(g, j.x, k);
        // acerta aos poucos a posição prevista aqui com a verdadeira
        const h = hist.length && hist.find(q => q.t >= num(j.a[0]) + num(j.a[1])), w = j.p[T[0]];
        if (h && me) { const ex = w[0] * k - h.x, ez = w[1] * k - h.z, f = Math.hypot(ex, ez) > 2 ? 1 : 0.2; me.x += ex * f; me.z += ez * f; hist.forEach(q => { q.x += ex * f; q.z += ez * f; }); }
      }
      manda(); if (!buf.length) return;
      const fim = buf[buf.length - 1], rt = Math.max(buf[0].t, Math.min(fim.t + 0.06, nw - off - ATRASO)); let i = buf.length - 1; while (i > 0 && buf[i].t > rt) i--;
      const A = buf[i], C = buf[i + 1] || A, u = C === A ? 0 : (rt - A.t) / (C.t - A.t), sobra = C === A ? rt - A.t : 0, mix = (a, c, v, s) => (Math.abs(c - a) > s ? (u > 0.5 ? c : a) : a + (c - a) * u + v * sobra);
      g.t = rt; const fase = g.phase; g.phase = String(A.ph); g.phaseT = A.pt + rt - A.t; g.server = T[A.sv]; g.serveSide = A.sd * k; g.second = !!A.sg; g.shots = num(A.sh); g.fest = tm(num(A.f, -1));
      g.rally = A.r ? { last: tm(A.r[0]), lastPlayer: T[A.r[1]], bounces: A.r[2], serve: !!A.r[3], lastType: A.r[4] } : null;
      const b = g.ball; b.x = mix(A.b[0], C.b[0], A.b[3], 2) * k; b.y = Math.max(0.03, mix(A.b[1], C.b[1], A.b[4], 2)); b.z = mix(A.b[2], C.b[2], A.b[5], 2) * k; b.vx = A.b[3] * k; b.vy = A.b[4]; b.vz = A.b[5] * k;
      g.landing = A.l ? { x: A.l[0] * k, z: A.l[1] * k } : null; g.queda = A.q ? { x: A.q[0] * k, z: A.q[1] * k } : null;
      g.players.forEach((p, n) => {
        const a = A.p[T[n]], c = C.p[T[n]], l = a[5], s = a[6];
        p.x = mix(a[0], c[0], a[2], 2) * k; p.z = mix(a[1], c[1], a[3], 2) * k; p.vx = a[2] * k; p.vz = a[3] * k; p.human = !!a[4];
        p.plan = l ? { t: l[0], x: l[1] * k, y: l[2], z: l[3] * k, sx: l[4] * k, b: l[5], sua: !!l[6] } : null; p.swing = s ? { t: s[0], type: String(s[1]), x: s[2] * k, y: s[3], z: s[4] * k, right: !!s[5] } : null; p.arm = n && a[7] ? { c: 0, held: false } : null;
      });
      const meu = g.players[0], vez = g.phase === 'serve' && g.server === 0;
      g.toServe = A.c[2] ? { t: A.c[2] } : null; g.aiServeAt = A.c[3];
      if (g.server !== 0) { g.charging = !!A.c[0]; g.charge = A.c[1]; } else if (g.charging) { if (vez) g.charge = Math.min(1.12, (agora() - aperto) / 1000 * 0.95); else g.charging = false; }
      // Você anda na hora, sem esperar a resposta do outro aparelho
      if (fim.ph === 'rally' && !ajuda && !fim.pausa) {
        if (!me) { me = { team: 0, x: meu.x, z: meu.z, vx: meu.vx, vz: meu.vz }; hist = []; acc = 0; }
        const n = Math.hypot(g.input.x, g.input.z), v = n > 0.15 ? o.corre(!!(fim.q && tm(fim.r[0]) !== 0), !!(arm && arm.held)) / Math.max(1, n) : 0;
        acc += dt; while (acc >= Motor.DT) { acc -= Motor.DT; Motor.anda(me, g.input.x * v, g.input.z * v); }
        hist.push({ t: agora(), x: me.x, z: me.z }); if (hist.length > 90) hist.shift();
        meu.x = me.x; meu.z = me.z; meu.vx = me.vx; meu.vz = me.vz;
      } else me = null;
      if (g.phase !== 'rally' && fase === 'rally') arm = null;
      if (arm && arm.held) arm.c = Math.min(1.12, (agora() - aperto) / 1000 * (Motor.CARGA || 1.3));
      meu.arm = arm && g.rally && g.rally.last !== 0 ? arm : null;
      const novos = fim.e.filter(e => e[0] > (evU === null ? 0 : evU) && e[1] <= rt + 0.02);
      if (evU === null) { evU = 0; for (const e of fim.e) if (e[1] < rt - 0.5) evU = Math.max(evU, e[0]); }
      for (const [id, , e, d0, q] of novos) {
        if (id <= evU) continue; evU = id; const d = Object.assign({}, d0), volta = Object.assign({}, b);
        if (d.id !== undefined) d.id = T[d.id]; if (d.server !== undefined) d.server = T[d.server]; if (d.winner !== undefined) d.winner = tm(d.winner);
        if (e === 'hit' && g.players[d.id] && g.players[d.id].team === 0) arm = null;
        b.x = q[0] * k; b.y = q[1]; b.z = q[2] * k; b.vy = q[3]; emit(String(e), d); Object.assign(b, volta);
      }
    };
    return g;
  }

  // ---------- Tela "Jogar online" ----------
  // t: { $, show, setMode, modo(), form(), audio, comeca(cfg), remoto() }. Devolve a função que o relógio do jogo chama a cada quadro
  const POR = { 'nao-existe': 'Não achei essa sala. Confira o número.', cheia: 'Essa sala já tem dois jogadores.', calma: 'Muitas tentativas. Espere um minuto.', rede: 'Não consegui conectar. Confira a internet e tente de novo.', lotado: 'O servidor está cheio agora. Tente daqui a pouco.', versao: 'Os dois aparelhos precisam da versão mais nova do jogo.' };
  const JOGO = { padel: 'PadelSet', tenis: 'TênisSet', beach: 'BeachSet', ping: 'PingSet' };
  function telas(t) {
    const { $, show } = t, diz = x => { $('sinfo').textContent = x; }; let quando = 0, ocupado = false;
    const convite = c => { let b = location; try { if (parent !== window) b = parent.location; } catch (e) { /* menu em outro endereço */ } return `${b.origin}${b.pathname}#${o.jogo}-${c}`; };
    const vista = v => { show('escolhe', v === 'escolhe'); show('convite', v === 'convite'); };
    const abre = c => { t.setMode('sala'); vista('escolhe'); diz(c ? 'Você foi convidado para uma partida.' : 'Um cria a sala e manda o convite. O outro entra pelo link ou pelo número.'); $('numero').value = c || ''; show('novasala', !c); if (c) $('entrar').focus(); };
    const tenta = async f => { if (ocupado) return; ocupado = true; t.audio(); diz('Conectando…'); try { await f(); } catch (e) { vista('escolhe'); show('novasala', true); diz(e && e.por === 'outro-jogo' ? `Essa sala é do ${JOGO[e.jogo] || 'outro jogo'}. Volte e escolha esse jogo.` : POR[e && e.por] || POR.rede); } ocupado = false; if (t.modo() !== 'sala') limpaSeSaiu(); };
    const limpaSeSaiu = () => { if (t.modo() === 'menu') limpa(); };
    $('criar').onclick = () => tenta(async () => {
      const m = document.querySelector('input[name=modo]:checked'), c = await cria(m ? m.value : 'rival', t.form());
      vista('convite'); $('codigo').textContent = c; $('manda').textContent = 'Mandar convite'; $('manda').onclick = () => compartilha(c); diz('Sala criada. A partida começa sozinha quando a outra pessoa entrar.');
    });
    async function compartilha(c) {
      const link = convite(c), texto = `Vamos jogar ${JOGO[o.jogo]}? Sala ${c}`;
      try { if (navigator.share && matchMedia('(pointer: coarse)').matches) { await navigator.share({ text: texto, url: link }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
      try { await navigator.clipboard.writeText(`${texto}\n${link}`); $('manda').textContent = 'Convite copiado'; } catch (e) { diz(link); }
    }
    $('entrarf').onsubmit = e => {
      e.preventDefault(); const c = $('numero').value.replace(/\D/g, ''); if (c.length !== 4) return diz('O número da sala tem 4 dígitos.');
      $('numero').blur(); tenta(async () => { await entra(c, t.form().ajuda); vista(''); diz('Você entrou. Esperando a partida começar…'); });
    };
    $('back3').onclick = () => { limpa(); t.setMode('menu'); };
    show('online', !!canal); $('online').onclick = () => abre('');
    const passo = agoraT => {
      if (!canal || !papel || agoraT - quando < 200) return; quando = agoraT;
      if (papel === 'anfitriao' && procura() && t.modo() === 'sala') return t.comeca(Object.assign(t.form(), { online: modo }));
      if (chamou() && ['sala', 'end', 'play', 'paused'].includes(t.modo())) return t.remoto();
      if (t.modo() === 'sala' && (canal.caiu || (papel === 'convidado' && canal.acabou()))) { limpa(); vista('escolhe'); show('novasala', true); diz('A sala foi fechada.'); }
    };
    return { passo, abre };
  }
  const chamadoPeloLink = () => (canal && /^#\d{4}$/.test(location.hash) ? location.hash.slice(1) : '');
  return { limpa, novaPartida, grava, aplica, ajudaDoPar, parado, envia, remoto, telas, chamadoPeloLink, modo: () => modo, info: () => info };
}
