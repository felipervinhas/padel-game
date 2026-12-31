# Servidor de salas do CenterGame

Liga dois aparelhos numa partida. Só repassa mensagens: não calcula o jogo, não usa banco e não guarda nada. É um programa Node pequeno, que roda bem na menor máquina que você tiver.

O Amplify publica o site, mas não mantém este programa ligado. Ele precisa ficar em uma máquina sua (Linux ou Windows) com um endereço `https`, por exemplo `salas.seudominio.com.br`.

## 1. Rodar

Precisa do Node 18 ou mais novo. Copie a pasta `servidor` para a máquina e, dentro dela:

```
npm ci --omit=dev
```

Linux:

```
PORTA=8080 PROXY=1 ORIGENS=https://seusite.com.br node index.mjs
```

Windows (PowerShell):

```
$env:PORTA=8080; $env:PROXY=1; $env:ORIGENS="https://seusite.com.br"; node index.mjs
```

- `ORIGENS`: endereço do site do jogo, sem barra no fim. Separe por vírgula se houver mais de um. Só eles conseguem usar o servidor.
- `PROXY=1`: use quando há um nginx na frente.

Para ficar sempre ligado: `pm2`, um serviço do systemd, o Agendador/NSSM no Windows ou o `Dockerfile` desta pasta. Use **uma** instância só: as salas ficam na memória dela.

## 2. nginx com certificado

```
map $http_upgrade $ligacao { default upgrade; '' close; }
server {
  listen 443 ssl;
  server_name salas.seudominio.com.br;
  ssl_certificate     /caminho/fullchain.pem;
  ssl_certificate_key /caminho/privkey.pem;
  location / {
    proxy_pass http://127.0.0.1:8080;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection $ligacao;
    proxy_set_header X-Forwarded-For $remote_addr;
    proxy_buffering off;
    proxy_read_timeout 75s;
  }
}
```

A porta 8080 não precisa ficar aberta para a internet, só a 443. Para conferir, abra `https://salas.seudominio.com.br/saude`: deve aparecer `"ok":true`.

## 3. Ligar no jogo

No Amplify, crie a variável de ambiente `SALA_URL` com `wss://salas.seudominio.com.br` e publique de novo. O botão "Jogar online" aparece nos três jogos. Sem a variável, ele fica escondido.

Escolha uma máquina no Brasil (na AWS, São Paulo): a distância até ela é o que mais pesa no atraso.

## Teste

`npm ci` e depois `node teste.mjs`.
