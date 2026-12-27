# RELATÓRIO DE AUDITORIA — RAYSSA MD

Auditoria e reestruturação da "Rayssa antiga", usando a "Rayssa nova" como
referência de arquitetura estável. Nenhum comando, texto, emoji, layout de menu
ou estilo visual foi alterado: as mudanças são de segurança, conexão e
organização.

---

## 1. Segurança (crítico)

| Item | Situação encontrada | Ação |
| --- | --- | --- |
| `mercado pago.json` | Access token de produção do Mercado Pago em texto puro | Arquivo removido; token deve ir para `.env` (`MERCADOPAGO_TOKEN`) |
| `src/backend/.env` | Credenciais versionadas | Removido |
| `dados/sessao/` | Credenciais completas do WhatsApp (creds.json + chaves Signal) no pacote | Removidas — quem tiver o pacote antigo pode assumir o número |
| `src/backend/src/server.js` | `JWT_SECRET`, `BOT_API_KEY` e access token de produção do Mercado Pago embutidos no código | Substituídos por leitura obrigatória do `.env` (o painel agora recusa subir sem eles) |
| `src/backend/src/botClient.js` | Chave de API do bot fixa no código | Fallback removido; vem do `.env` |
| `.gitignore` | Não existia | Criado, cobrindo `.env`, sessões, `*.db`, tmp e logs |
| `.env.example` | Não existia | Criado, documentando todas as variáveis |

> **Ação necessária de sua parte:** o token do Mercado Pago que estava no
> pacote deve ser considerado vazado. Revogue e gere um novo no painel do
> Mercado Pago, e coloque o novo apenas no `.env`. Troque também o `JWT_SECRET`
> e a `BOT_API_KEY` (eram a senha fixa `11509415$`, presente no código).

---

## 2. Conexão — a causa das quedas e do risco de banimento

O arquivo antigo `src/nucleo/connection.js` (508 linhas) concentrava conexão,
listeners, UI, backup de credenciais e handlers de processo. Problemas
encontrados e corrigidos:

1. **Restauração automática de credenciais inválidas.** O código guardava
   backups do `creds.json` e os reinjetava quando a conexão caía. Se o WhatsApp
   invalidou a sessão (401/403/`loggedOut`), reinjetar a mesma credencial gera
   um loop de tentativas recusadas — o padrão de tráfego mais associado a
   bloqueio de número. **Removido.** Agora, sessão recusada = sessão movida
   para quarentena (`dados/sessoes/<nome>.invalida-<timestamp>`), reconexões
   interrompidas e aviso pedindo novo pareamento.

2. **Loop de presença a cada ~20s.** Enviava `sendPresenceUpdate` para sempre,
   mantendo o número artificialmente "online" e gerando tráfego constante.
   **Removido.** `markOnlineOnConnect: false` e `keepAliveIntervalMs: 30s`
   (padrão da biblioteca).

3. **Reconexões empilhadas.** Cada `connection.close` podia disparar uma nova
   conexão sem cancelar a anterior, resultando em dois ou mais sockets vivos
   com a mesma credencial (mensagem processada em dobro e conflito de sessão).
   **Corrigido:** estado central em `src/nucleo/conexao/estado.js`, trava
   `reconectando`, encerramento explícito do socket anterior
   (`removeAllListeners` + `end`) antes de criar outro.

4. **Backoff.** Reconexão agora usa backoff exponencial com teto de 5 min;
   429/405 (rate limit) recuam 60s; 515/`restartRequired` reconecta em 3s
   (comportamento normal após pareamento).

5. **Watchdog** simples: se o socket ficar em `CLOSED` sem emitir
   `connection.update`, força uma reconexão.

6. **Listeners registrados num único ponto** (`src/nucleo/conexao/eventos.js`),
   com guarda de idempotência, para não sobrar listener vivo entre reconexões.

### Nova estrutura da conexão

```text
src/nucleo/connection.js          orquestra: socket, backoff, connection.update
src/nucleo/conexao/estado.js      socket ativo + trava de reconexão (fonte única)
src/nucleo/conexao/sessao.js      pasta de sessão por instância + quarentena
src/nucleo/conexao/eventos.js     todos os listeners de negócio
src/nucleo/conexao/branding.js    identidade Rayssa aplicada nos envios
```

Sessão agora é por instância: `dados/sessoes/<WA_SESSAO>` (padrão `principal`).
Rodar dois números na mesma pasta fazia os dois dividirem credenciais.

---

## 3. Entrada única e desligamento limpo

`src/index.js` passou a ser o único responsável por:

- carregar `.env`;
- registrar `unhandledRejection` / `uncaughtException` (antes duplicados dentro
  do módulo de conexão);
- desligamento limpo em `SIGINT`/`SIGTERM` (fecha socket e banco);
- subir o painel de teste HTML **somente** se `TESTHTML_PUBLIC_URL` estiver
  configurada;
- carregar os comandos antes de conectar.

---

## 4. Comandos carregados em dobro

`carregarComandos()` era chamado no boot e novamente na primeira mensagem, e
importava cada arquivo com `?v=<timestamp>` — o que cria um **grafo de módulos
duplicado** (timers duplicados, contagem de uso duplicada no ranking).

Agora o carregamento é idempotente (promessa em cache) e o cache-bust só ocorre
em recarregamento manual explícito (`carregarComandos({ recarregar: true })`).

---

## 5. Limpeza estrutural

- **~50 arquivos "shim" na raiz** (`index.js`, `play.js`, `addai.js`, etc., que
  só reexportavam de `src/`) removidos — eram caminhos de execução paralelos que
  confundiam qual arquivo estava valendo.
- **336 arquivos** tinham um preâmbulo copiado de conversão CommonJS→ESM
  (`createRequire`, `__filename`, `__dirname`, `fileURLToPath`) sem uso.
  **1.950 linhas mortas removidas**, preservando o preâmbulo apenas onde é
  realmente usado.
- `import ... from "fs"` / `"path"` padronizados para `node:fs` / `node:path`.
- Backups de banco (`*.db-backup`, cópias antigas) removidos do pacote — o
  schema é recriado automaticamente (`CREATE TABLE IF NOT EXISTS`), então o bot
  sobe do zero sem perder estrutura.
- `src/addai.js` estava solto na raiz de `src/`, com import quebrado
  (`../../nucleo/ui_visual.js`) e **nunca era carregado** — o handler só varre
  `comandos/{geral,vip,admin,dono}`. Movido para `src/comandos/geral/addai.js`,
  onde o import resolve e o comando finalmente funciona.

---

## 6. Verificações executadas

- `node --check` em **todos** os arquivos `.js`: nenhum erro de sintaxe.
- Verificação automática de imports relativos: **0 imports quebrados**
  (era 1, o `addai.js`).
- `package.json` reconstruído a partir dos imports reais do código (antes não
  declarava **nenhuma** dependência — instalar era adivinhação):
  `@systemzero/baileys` 1.0.8, `@hapi/boom`, `axios`, `better-sqlite3`,
  `bcryptjs`, `cors`, `dotenv`, `express`, `express-rate-limit`,
  `ffmpeg-static`, `form-data`, `jsonwebtoken`, `node-cache`, `pino`,
  `qrcode-terminal`, e `sharp` como opcional. `engines: node >= 20`.

---

## 7. Como rodar

```bash
npm install
cp .env.example .env    # preencha DONO_NUMERO e, se usar, WA_METODO/WA_NUMERO
npm start
```

Sem `WA_METODO` o menu do terminal continua aparecendo como antes (1 =
pareamento, 2 = QR, 3 = sair). Com `WA_METODO=pairing` + `WA_NUMERO` o bot
pareia sozinho, útil para hospedagem sem terminal interativo.

---

## 8. Boas práticas para não perder o número

- Um número por pasta de sessão (`WA_SESSAO`), um processo por número.
- Nunca copie `dados/sessoes/` para outra máquina e rode as duas ao mesmo tempo.
- Se aparecer "Sessão inválida", **não** insista em reiniciar: apague/renomeie a
  sessão e pareie de novo (o código já faz isso automaticamente).
- Use uma conta nova/aquecida, evite disparos em massa e responda só a comandos.
