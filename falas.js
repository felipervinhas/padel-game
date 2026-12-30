// Conversa da sua dupla: decide quem fala o quê, e quando. Não desenha nem toca nada (ver jogo.js), então dá para testar no Node.
// As dicas saem da mesma previsão que os jogadores do computador usam: "Deixa, vai fora!" só aparece quando a bola vai mesmo fora.
(function (root) {
  const VOCE = 0, NICO = 1;
  // diz(quem, texto, urgente) é chamada a cada fala; nota(quem, lista), se vier, recebe tudo o que poderia ser dito (ver conversor/vozes.mjs)
  function cria(diz, nota) {
    let agenda = [], livre = 0, ultimas = [], abriu = false;
    const sorte = p => Math.random() < p;
    function escolhe(l) {                       // evita repetir o que acabou de ser dito
      const novas = l.filter(t => !ultimas.includes(t));
      const t = novas.length ? novas[Math.floor(Math.random() * novas.length)] : l.slice().sort((a, b) => ultimas.indexOf(b) - ultimas.indexOf(a))[0];
      ultimas = [t, ...ultimas.filter(u => u !== t)].slice(0, 12); return t;
    }
    const marca = (g, em, quem, l, vale, urgente) => { nota && l !== lance && nota(quem, l); agenda.push({ t: g.t + em, quem, l, vale, urgente }); };
    const quica = g => g.path.some(s => s.b > 0);

    // A bola vem vindo: o que um parceiro diria agora?
    function lance(g) {
      if (g.phase !== 'rally' || g.rally.last !== 1) return;
      const [eu, n, a, b] = g.players, r = g.rally, vez = r, vivo = q => q.phase === 'rally' && q.rally === vez;
      const fala = (quem, l, resposta, urgente) => {
        livre = g.t + 3; nota && nota(quem, l); diz(quem, escolhe(l), urgente);
        if (resposta) marca(g, 0.55, 1 - quem, resposta, vivo);
      };
      if (!r.serve && r.bounces === 0 && !quica(g) && g.path.length < 260 && !n.plan && !eu.arm) return fala(NICO, ['Deixa, vai fora!', 'Fora! Deixa!'], null, true);
      const e = eu.plan || n.plan, meu = !!eu.plan;
      if (g.t < livre || !e || e.margin < 0) return;
      const i = g.path.findIndex((s, k, p) => k && p[k + 1] && Math.abs(s.z) > 9.4 && s.z > p[k - 1].z && p[k + 1].z <= s.z), vidro = i > 0 && g.path[i].t < e.t && g.path[i].y < 3;
      const naRede = Math.abs(a.z) < 4.6 && Math.abs(b.z) < 4.6, noFundo = Math.abs(a.z) > 6.8 && Math.abs(b.z) > 6.8;
      if (e.y > 1.8 && e.z < 6.5 && sorte(0.8)) return meu ? fala(NICO, ['Mata essa!', 'Smash!', 'Desce o braço!']) : fala(VOCE, ['Mata, Nico!', 'Desce o braço!']);
      if (vidro && sorte(0.6)) return meu ? fala(NICO, ['Espera o vidro!', 'Deixa passar, vai no vidro!']) : fala(NICO, ['Pego no vidro!', 'Minha, no vidro!']);
      if (r.lastType === 'lob' && sorte(0.7)) return meu ? fala(NICO, ['Sua! Corre!', 'Volta, volta!'], ['Tô indo!', 'Minha!']) : fala(NICO, ['Deixa comigo!', 'Essa é minha!']);
      if (Math.abs(e.x) < 1.1 && sorte(0.7)) return meu ? fala(VOCE, ['Minha!', 'Eu vou!'], ['Vai!', 'Toda sua!']) : fala(NICO, ['Minha!', 'Eu pego!']);
      if (meu && naRede && e.z > 5.5 && sorte(0.5)) return fala(NICO, ['Joga por cima!', 'Lob neles!']);
      if (meu && noFundo && e.z < 4 && sorte(0.4)) return fala(NICO, ['Tá aberto na frente!', 'Curtinha!']);
      if (meu && sorte(0.12)) fala(NICO, ['Sua!', 'Vai nessa!']);
    }

    function ponto(g, d) {
      const nosso = d.winner === 0, autor = g.rally.lastPlayer, erro = d.kind === 'error', porTres = /^Saiu por/.test(d.why);
      let quem = NICO, l, volta;
      if (nosso && !erro) {
        quem = autor === VOCE ? NICO : VOCE;
        l = porTres ? ['Pra fora da quadra! Que isso!'] : g.rally.lastType === 'smash' ? ['Que pancada!', 'Que smash!'] : quem === NICO ? ['Que bola!', 'Boa demais!', 'Craque!'] : ['Boa, Nico!', 'Que bola, Nico!'];
        volta = quem === NICO ? ['Valeu, Nico!', 'Vamos!'] : ['Valeu!', 'Bora, mais uma!'];
      } else if (nosso) { l = ['Isso!', 'Boa, aperta neles!', 'Eles sentiram!']; volta = sorte(0.5) ? ['Vamos!', 'Bora!'] : null; }
      else if (erro) { quem = autor; l = quem === NICO ? ['Foi mal!', 'Erro meu!'] : ['Foi mal!', 'Essa eu devia ter acertado.']; volta = quem === NICO ? ['Relaxa, Nico!', 'Tranquilo, próxima!'] : d.passou ? ['Calma, só coloca.'] : ['Relaxa!', 'Acontece! Próxima.']; }
      else { l = ['Que bola deles.', 'Essa foi boa, vai.']; volta = ['Vamos buscar!', 'Bora, próxima!']; }
      if (d.shots >= 24) l = ['Ufa, que ponto!', 'Essa cansou!'];
      if (d.res === 'game') volta = nosso ? ['Game nosso!'] : ['Bora buscar o próximo game.'];
      if (d.res === 'set') volta = nosso ? ['O set é nosso!'] : ['Esquece, set novo.'];
      if (d.res === 'match') { l = nosso ? ['Ganhamos!'] : ['Jogamos bem.']; volta = nosso ? ['Que dupla!'] : ['Revanche?']; }
      agenda = []; livre = g.t + 2.2;
      marca(g, 0.3, quem, l, null, true); if (volta) marca(g, 1.3, 1 - quem, volta);
    }

    function saque(g, d) {
      const m = g.m, [x, y] = m.pts, alvo = m.tb ? 6 : 3, vale = q => q.phase === 'ready' || q.phase === 'serve', diga = (l, quem) => marca(g, 1, quem === undefined ? NICO : quem, l, vale);
      if (!abriu) { abriu = true; if (!x && !y) { diga(['Bora, dupla!']); marca(g, 1.9, VOCE, ['Vamos!'], vale); return; } }
      if (d.second) { if (d.server === VOCE) diga(['Calma, só coloca.']); return; }
      if (!m.tb && m.golden && x >= 3 && y >= 3) return diga(['Ponto de ouro. Foco!']);
      if (x >= alvo && x > y) return sorte(0.7) && diga(['Mais um e fecha!', 'Fecha agora!']);
      if (y >= alvo && y > x) return sorte(0.7) && diga(['Segura esse!', 'Esse a gente não perde.']);
      if (d.server === VOCE && sorte(0.3)) return diga(['Capricha no saque!', 'Manda ver!']);
    }

    return {
      evento(g, e, d) {
        if (e === 'hit') {
          agenda = agenda.filter(q => q.urgente);
          if (d.id > 1) marca(g, 0.12, NICO, lance);
          else if (d.type === 'lob' && g.t > livre && g.players[0].z > 5 && sorte(0.55)) { livre = g.t + 2.4; marca(g, 0.35, d.id === VOCE ? NICO : VOCE, ['Sobe, sobe!', 'Pra rede!'], q => q.phase === 'rally'); }
        }
        if (e === 'point') ponto(g, d);
        if (e === 'newpoint') saque(g, d);
        if (e === 'fault' && !/^Let/.test(d.why) && d.server === NICO) marca(g, 0.4, NICO, ['Opa. Vai a segunda.']);
      },
      passo(g) {
        if (!agenda.length) return;
        const agora = agenda.filter(q => g.t >= q.t); if (!agora.length) return;
        agenda = agenda.filter(q => g.t < q.t);
        for (const q of agora) if (q.l === lance) lance(g); else if (!q.vale || q.vale(g)) diz(q.quem, escolhe(q.l), q.urgente);
      }
    };
  }
  root.Falas = { cria };
  if (typeof module !== 'undefined') module.exports = root.Falas;
})(typeof window !== 'undefined' ? window : globalThis);
