# Bate no vidro

Jogo de padel em 3D no navegador, em duplas, contra o computador.

- `index.html`: página, menus e placar
- `sim.js`: física, regras, placar, jogadores do computador e as seis categorias, em `CATS` (não desenha nada)
- `cena.js`: quadra, entorno, as seis câmeras e efeitos
- `jogadores.js`: atletas realistas e golpes
- `jogo.js`: comandos, som e telas
- `teste.js`: `node teste.js` confere o placar e simula partidas em cada categoria (`node teste.js 40 primeira` mede uma só)
- `conversor/`: gera `modelos/` a partir dos originais (que ficam fora do git, por peso)

Para rodar no computador: `python -m http.server 8791` e abrir http://localhost:8791

Publicação: AWS Amplify, com as instruções em `amplify.yml`.

Atletas: Microsoft Rocketbox, licença MIT (`modelos/LICENCA-ROCKETBOX.md`).
