# Rayssa Bridge v0.1

Ponte independente para conectar **Site ↔ API ↔ Rayssa/WhatsApp** em tempo real.

## O que já existe

- `GET /api/health` — saúde da API.
- `GET /api/status` — informa se a Rayssa está conectada.
- `POST /api/site/event` — primeiro canal Site → API → Bot.
- `WS /ws/bot` — conexão autenticada da Rayssa com a API.
- `WS /ws/site` — eventos API/Bot → navegador em tempo real.
- Reconexão automática do cliente do bot.
- Rate limit no endpoint público.
- Página de teste para provar a ida e volta completa.

## Teste local

1. Rode `npm install`.
2. Copie `.env.example` para `.env` e troque `BOT_API_KEY`.
3. Rode `npm start`.
4. Abra `http://localhost:3000`.

Para a Rayssa aparecer ONLINE, o arquivo `bot/bridge-client.js` precisa ser iniciado pelo processo do bot. Isso será encaixado no código real da Rayssa quando o repositório/ZIP estiver acessível.

## Como encaixar no bot

Exemplo genérico no arquivo que inicializa a conexão do WhatsApp:

```js
const { startRayssaBridge } = require('./caminho/bridge-client')

const bridge = startRayssaBridge({
  url: process.env.BRIDGE_URL,
  apiKey: process.env.BOT_API_KEY,
  onSiteEvent: async (event) => {
    console.log('Evento recebido do site:', event)
  }
})
```

Depois adicionamos os eventos reais, por exemplo `anonymous.message`, `game.invite`, `poll.vote`, `profile.update` etc.

## Segurança

A chave do bot fica somente no servidor/bot; nunca vai para o JavaScript público do site. O endpoint público aceita apenas o evento de teste `bridge.ping` nesta versão.
