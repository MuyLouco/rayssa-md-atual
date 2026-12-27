# RAYSSA-MD — adaptação para Zone API

## Alterações aplicadas

- Criado `src/lib/zone.js` como cliente único da Zone API, lendo `zone.apikey` do `config.json` ou `ZONE_API_KEY` do ambiente.
- Instagram: `GET /api/v2/instagram`.
- Facebook: `GET /api/v2/facebook`.
- TikTok: `GET /api/v2/tiktok`.
- Autodownload de Instagram e TikTok: agora usa o mesmo cliente Zone.
- Busca do YouTube: `GET /api/ytsearch?text=...`.
- Player do YouTube: usa `GET /v2/player?text=...`, conforme o helper oficial do Open Bot.
- `playcall` passou a usar o mesmo resolvedor Zone para obter o áudio; a abertura e transmissão da chamada continuam no SystemZero Baileys.
- Upload temporário de imagens: passou a usar a CDN Zone (`/api/v2/cdn/upload`).
- Ping da API: removida a dependência do host antigo XCloud e apontado para a base Zone.

## Configuração obrigatória

No `config.json`, preencher:

```json
"zone": {
  "url": "https://zone.api.br",
  "cdn": "https://cdn.zone.api.br",
  "apikey": "SUA_CHAVE_ZONE"
}
```

Também pode definir `ZONE_API_KEY` nas variáveis de ambiente. Não há chave embutida no código.

## Limitações que não foram mascaradas

- **Transcrição de áudio:** não localizei uma rota pública de Speech-to-Text confirmada na documentação consultada. Os comandos `totext` e `transcrever` exibem aviso e não chamam mais a CloudPaniel antiga.
- **Player/áudio/vídeo do YouTube:** o helper oficial do Open Bot confirma `v2/player` e `api/ytsearch`, mas não encontrei documentação pública detalhando o formato de resposta do player. O parser foi preparado para formatos comuns e precisa de teste com uma chave Zone válida antes de produção.
- Outras integrações CloudPaniel fora do fluxo principal de mídia (consultas, jogos, imagens e IA) continuam no projeto e precisam ser migradas rota por rota; não foram substituídas por endpoints inventados.
- `autottk2` é apenas uma configuração no código original, sem filtro de execução correspondente localizado. O autodownload de vídeo (`autottk`) foi adaptado; a extração automática de faixa de áudio depende de uma rota de áudio oficialmente documentada.

## Validação realizada

- Verificação sintática (`node --check`) dos arquivos alterados.
- Não foi possível executar chamadas autenticadas reais sem a chave Zone do proprietário.
