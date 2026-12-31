# CenterGame

Cinco jogos em 3D no navegador, com um menu para escolher: PadelSet (padel), TênisSet (tênis), BeachSet (beach tennis), PingSet (ping pong) e LaçoSet (laço comprido). Dá para instalar no celular pelo link e jogar sem internet.

Desenvolvido por Felipe R. Vinhas.

- `center/`: o menu de escolha de jogos, as fotos, os ícones e a imagem do link
- `laco/`: o LaçoSet. `sim.js` tem as regras e o placar, `bichos.js` o cavalo, o boi, as pelagens e o peão, e `cena.js` a cancha e a corda
- `tenis/`, `beach/` e `ping/`: os outros jogos de raquete, com a mesma divisão de arquivos do padel
- Os arquivos da raiz são o PadelSet:

- `index.html`: página, menus e placar
- `sim.js`: física, regras, placar, jogadores do computador e as seis categorias, em `CATS` (não desenha nada)
- `cena.js`: quadra, entorno, as seis câmeras e efeitos
- `jogadores.js`: atletas realistas e golpes
- `falas.js`: a conversa entre você e o Nico, com dicas tiradas da previsão da bola
- `vozes.js` e `vozes/`: as falas gravadas no ElevenLabs, geradas por `conversor/vozes.mjs` (pago: `--custo` mostra a conta, `--gravar` grava só o que falta)
- `jogo.js`: comandos, som e telas
- `online.js`: partida entre dois aparelhos, igual nos quatro jogos de raquete; `servidor.js` guarda o endereço do servidor de salas
- `servidor/`: o servidor de salas e como instalar (`servidor/LEIA-ME.md`). O botão "Jogar online" só aparece com a variável `SALA_URL` no Amplify
- `app.js`: botão de instalar, uso sem internet e aviso de versão nova
- `publicar.mjs`: monta em `dist/` a versão que vai para a internet, com a ficha do app e o `sw.js`
- `marca.js`, `marca/` e `icones/`: logo e ícones, gerados por `node conversor/marca.mjs` (o nome do jogo fica lá, em `NOME`)
- `lib/`: three.js r128 e a fonte Saira Condensed, com as licenças
- `teste.js`: `node teste.js` confere o placar e simula partidas em cada categoria (`node teste.js 40 primeira` mede uma só)
- `conversor/`: gera `modelos/` a partir dos originais (que ficam fora do git, por peso)

Para rodar no computador: `node publicar.mjs`, depois `python -m http.server 8791 -d dist` e abrir http://localhost:8791

Publicação: AWS Amplify, com as instruções em `amplify.yml`. A cada envio, quem já instalou recebe a versão nova sozinho. Com domínio próprio, preencha a variável `SITE_URL` no Amplify, para a imagem aparecer ao mandar o link.

Atletas: Microsoft Rocketbox, licença MIT (`modelos/LICENCA-ROCKETBOX.md`). Cavalo e boi: Quaternius, CC0 (`modelos/LICENCA-CAVALO-BOI.md`).
