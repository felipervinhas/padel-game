// O jogo como app: botão de instalar, funcionamento sem internet e aviso de versão nova.
// Só age na versão montada por publicar.mjs, que é a que traz a ficha do app (manifest.json).
if (document.querySelector('link[rel=manifest]')) {
  const inst = document.getElementById('inst'), nova = document.getElementById('nova'), passos = document.getElementById('passos');
  const instalado = navigator.standalone || ['standalone', 'fullscreen'].some(m => matchMedia(`(display-mode: ${m})`).matches);
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const celular = ios || /Android/.test(navigator.userAgent);
  let convite = null;

  // Android e computador: o navegador entrega um convite pronto. iPhone: não existe convite, a pessoa segue o passo a passo.
  const seta = '<svg viewBox="0 0 20 22" fill="none" stroke="#e2f41f" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8H3v12h14V8h-3M10 14V2M6 6l4-4 4 4"/></svg>';
  passos.innerHTML = (ios
    ? [`Toque em Compartilhar ${seta} na barra do navegador. Se não aparecer, toque antes nos três pontinhos.`, 'Escolha "Adicionar à Tela de Início".', 'Toque em "Adicionar". O ícone aparece junto dos seus apps.', 'O ranking do app começa do zero: o iPhone não leva o que você já ganhou no navegador.']
    : ['Abra o menu do navegador, nos três pontinhos.', 'Escolha "Instalar app" ou "Adicionar à tela inicial".', 'Confirme. O ícone aparece junto dos seus apps.']).map(t => `<li>${t}</li>`).join('');
  inst.hidden = instalado || !celular;
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); convite = e; inst.hidden = false; });
  addEventListener('appinstalled', () => { convite = null; inst.hidden = true; });
  inst.onclick = () => {
    if (!convite) return window.telaInstalar();
    const c = convite; convite = null; c.prompt();
  };

  // Guarda o jogo no aparelho. Versão nova baixa por trás; entra ao tocar no botão ou na próxima vez que o app abrir.
  if ('serviceWorker' in navigator) {
    let pedi = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (pedi) location.reload(); });
    navigator.serviceWorker.register('sw.js').then(r => {
      const pronta = () => { if (r.waiting && navigator.serviceWorker.controller) nova.hidden = false; };
      pronta();
      r.addEventListener('updatefound', () => { const w = r.installing; w && w.addEventListener('statechange', pronta); });
      nova.onclick = () => { pedi = true; nova.disabled = true; r.waiting && r.waiting.postMessage('entra'); };
      const confere = () => { if (!document.hidden) r.update().catch(() => {}); };   // sem internet, só não acha nada
      confere(); document.addEventListener('visibilitychange', confere);
    }).catch(() => { /* sem guardar: o jogo segue funcionando pela internet */ });
  }
}
