# RAYSSA MD — Aluguel + VIP + Saldo (SQLite)

Toda a persistência agora vive em **SQLite** (`better-sqlite3`),
no banco único `dados/bot.db` (mesmo do resto da MD).
O `pagamento.db` continua separado por já existir.

## Módulos

| Arquivo                    | Tabelas SQLite                                | O que faz |
|----------------------------|-----------------------------------------------|-----------|
| `src/sistemas/aluguel.js`  | `aluguel`, `cortesia_usuarios`                | Aluguel de grupos (cliente + dono), cortesia 24h, tick horário |
| `src/sistemas/vip.js`      | `vip_usuarios`, `vip_grupos`                  | VIP de usuário e de grupo (dias / infinito / advanced) |
| `src/sistemas/saldo.js`    | `saldo_usuarios`, `saldo_transacoes`          | Saldo virtual em R$ + histórico auditável |
| `src/sistemas/pagamento.js`| `pag_alugueis`, `pag_sessoes`, `pag_personalizado` | Fluxo PIX (Mercado Pago) + ativação automática |

## Duas formas de ativar (todas chegam no mesmo SQLite)

### 1) Automático — usuário paga sozinho via PIX
```js
const { comprarAluguel } = require("./src/sistemas/aluguel.js");
const { comprarVip, comprarVipGrupo } = require("./src/sistemas/vip.js");
const { recarregarSaldo, pagarComSaldo } = require("./src/sistemas/saldo.js");

// aluguel:
await comprarAluguel(sock, userJid, groupJid, /*planoId*/ 3);

// vip de usuário (planos em PLANOS_VIP):
await comprarVip(sock, userJid, /*planoId*/ 2);

// vip de grupo (planos em PLANOS_VIPGP):
await comprarVipGrupo(sock, userJid, groupJid, /*planoId*/ 1);

// recarga de saldo (qualquer valor >= R$1):
await recarregarSaldo(sock, userJid, 20.00);

// pagar produto com saldo (sem PIX):
const r = pagarComSaldo(userJid, 5.00, "Card XP 2x 24h", "compra-xp");
if (!r.ok) sock.sendMessage(userJid, { text: r.msg });   // ex: "Saldo insuficiente"
```

O fluxo automático usa `pagamento.iniciarCobrancaPersonalizada(...)`:
- gera PIX via Mercado Pago
- envia QR + copia-cola pro usuário
- monitora status a cada 8s
- ao aprovar, executa o `callback` que credita VIP / saldo / aluguel
- na expiração (6 min) cancela e avisa

### 2) Manual — dono adiciona direto (continua igual)
```js
const { addAluguel, addAluguelDono, addCortesia, tirarHoras, delAluguel } =
  require("./src/sistemas/aluguel.js");
const { addVip, rmDiasVip, delVip, addVipGrupo, delVipGrupo, setAdvancedVip } =
  require("./src/sistemas/vip.js");
const { adicionarSaldo, removerSaldo, setSaldo } = require("./src/sistemas/saldo.js");

addAluguelDono(groupJid, 720);             // 30 dias para um grupo do dono
addAluguel(groupJid, clienteJid, 168);     // 7 dias cliente
addVip(userJid, 30, /*advanced*/ true);    // 30 dias VIP advanced
addVip(userJid, 0);                        // 0 = infinito
addVipGrupo(groupJid, 60);                 // 60 dias VIP grupo
adicionarSaldo(userJid, 10, "Brinde", "manual");
removerSaldo(userJid, 2.5, "Multa", "manual", { permitirNegativo: true });
```

Os comandos do dono que já existem (`!addrent`, `!cortesia`, etc.)
continuam funcionando — só passaram a usar funções já presentes.

## Ticks (chame periodicamente — a cada hora basta)

```js
const { tickAluguel }       = require("./src/sistemas/aluguel.js");
const { tickVip }           = require("./src/sistemas/vip.js");
const { tickCortesiaMensal} = require("./src/sistemas/saldo.js");
const { tickPagamento }     = require("./src/sistemas/pagamento.js");

setInterval(() => {
  tickAluguel();          // decrementa horas/dias dos aluguéis
  tickVip();              // decrementa dias dos VIPs
  tickCortesiaMensal();   // concede +1 cortesia/mês a quem tem saldo
  tickPagamento();        // avisos de expiração (3d/1d/0d/10m/3m)
}, 60 * 60 * 1000);       // 1 hora
```

## Histórico / auditoria

```js
const { historicoUsuario, historicoGeral, topSaldo, somaSaldoTotal } =
  require("./src/sistemas/saldo.js");

historicoUsuario(userJid, 20);   // últimas 20 transações de 1 usuário
historicoGeral(50);              // 50 últimas no bot inteiro
topSaldo(10);                    // ranking de quem tem mais saldo
somaSaldoTotal();                // total de R$ em circulação
```

Toda compra/recarga grava em `saldo_transacoes` com:
`tipo` (`recarga` | `credito` | `compra` | `debito` | `ajuste`),
`valor`, `saldo_apos`, `descricao`, `referencia` (payment_id),
`timestamp`. Dá pra exportar pra CSV facilmente com `sqlite3` CLI.

## Configuração de Mercado Pago

O `pagamento.js` lê (em ordem):
1. `./mercado pago.json` ou `./mercadopago.json` na raiz do projeto, com:
   ```json
   { "token": "APP_USR-xxx", "email": "voce@dominio", "cpf": "00000000000" }
   ```
2. Variáveis de ambiente: `MP_TOKEN`, `MP_EMAIL`, `MP_CPF`.

Sem token o `comprarX(...)` cai no modo direto (ativa sem PIX) — útil pra dev.
