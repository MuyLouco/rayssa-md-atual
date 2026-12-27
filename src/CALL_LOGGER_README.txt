RAYSSA — DIAGNÓSTICO RAW DE CHAMADAS

O logger NÃO encerra, altera nem interfere em chamadas quando #anticall está desligado.

Ele registra:
- evento Baileys "call"
- nó WebSocket "CB:call"
- id/call-id
- origem/from
- status
- tags internas do conteúdo
- objeto RAW completo em arquivo

Arquivo:
dados/logs/calls_raw.log

Teste recomendado, sempre na MESMA chamada:
1. iniciar chamada no grupo
2. segunda pessoa entrar
3. uma pessoa sair
4. remover participante do grupo
5. autor da call sair do grupo
6. encerrar normalmente pelo WhatsApp

Depois envie os novos blocos do calls_raw.log para comparação.
