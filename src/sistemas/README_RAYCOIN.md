# RAYSSA MD — Sistema RAYCOIN (refatoração unificada)

> 💡 **TL;DR** — Agora **TUDO** que custa no bot é pago em **Raycoin (RC)**.
> A **ÚNICA** coisa que cobra dinheiro real (PIX) é `!recarga`.
> **1 RC = R$ 1,00** (sem conversão chata).

---

## 🪙 O que mudou

### Antes
- `!alugar` → fluxo PIX direto
- `comprarVip` → fluxo PIX direto
- `comprarVipGrupo` → fluxo PIX direto
- saldo era um sistema *à parte*, só legado

### Agora
- `!recarga` → único comando que gera PIX (Mercado Pago)
- `!alugar`, `!comprarvip`, `!comprarvipgp`, etc → debitam saldo em **RC**
- Cortesia *primeira vez* = **3 dias grátis** (continua igual)
- Novo: **sistema de lealdade** (tier, cashback, cortesias bônus, bônus de recarga)

---

## 🗂 Arquivos tocados

| Arquivo                                       | O que faz |
|-----------------------------------------------|-----------|
| `src/sistemas/saldo.js`                       | Saldo em RC + recarga PIX (único caixa) + atalho `pagarComSaldo` |
| `src/sistemas/lealdade.js` 🆕                  | Tier, cashback, cortesias bônus, bônus de recarga |
| `src/sistemas/aluguel.js`                     | `comprarAluguel` agora usa saldo, sem PIX. Novo `usarCreditoCortesia` |
| `src/sistemas/vip.js`                         | `comprarVip` / `comprarVipGrupo` usam saldo |
| `src/comandos/geral/loja/recarga.js`          | UI em RC; deixa explícito "única coisa paga" |
| `src/comandos/geral/loja/alugar.js`           | UI mostra saldo+cortesias; debita RC ao escolher |
| `src/comandos/geral/info/saldo.js`            | UI 100% Raycoin + `!saldo lealdade` |
| `src/comandos/vip/comprarvip.js` 🆕            | Comandos `!comprarvip` e `!comprarvipgp` |

`src/sistemas/pagamento.js` foi **mantido como está** — ele só é chamado pelo
`saldo.recarregarSaldo`. Os antigos `iniciarCobranca*` que geravam PIX para
aluguel/VIP **não são mais chamados** pelo bot; ficam aí apenas como API
interna do `saldo.js` para o PIX da recarga.

---

## 💰 Como funciona o saldo

```js
const saldo = require("./src/sistemas/saldo.js");

saldo.MOEDA;          // "Raycoin"
saldo.MOEDA_ABREV;    // "RC"
saldo.MOEDA_EMOJI;    // "🪙"
saldo.TAXA_REAL;      // 1   → 1 RC = R$ 1,00

saldo.getSaldo(userJid);              // → 12.34
saldo.fmtRC(12.34);                   // → "🪙 12.34 RC"
saldo.adicionarSaldo(userJid, 5, "Brinde do dono", "manual"); // crédito direto
saldo.pagarComSaldo(userJid, 25, "Aluguel 30d", "ref-xyz");    // débito + lealdade
saldo.setSaldo(userJid, 100);                                  // ajuste do dono
```

Toda movimentação fica em `saldo_transacoes` (auditável).

### Recarga PIX (única coisa cobrada)
```js
await saldo.recarregarSaldo(sock, userJid, 20);
// Gera PIX de R$20, credita 20 RC no saldo ao aprovar.
// Bônus de recarga (lealdade) aplica em cima automaticamente.
```

---

## 🛒 Comprar com saldo (do código)

```js
const { comprarAluguel, usarCreditoCortesia } = require("./src/sistemas/aluguel.js");
const { comprarVip, comprarVipGrupo }         = require("./src/sistemas/vip.js");

comprarAluguel(userJid, groupJid, /*planoId*/ 3);
// → { ok, msg, plano, horas, saldo, cashback, novosCortesia, tier }
// → { ok:false, msg:"Saldo insuficiente...", faltam: 7.5 }

comprarVip(userJid, /*planoId*/ 2);
comprarVipGrupo(userJid, groupJid, /*planoId*/ 1);

usarCreditoCortesia(userJid, groupJid, 24);  // gasta 1 crédito de cortesia
```

---

## 🏅 Sistema de lealdade

Quanto mais a pessoa gasta, melhor o tier — **ganha cashback automático**,
**bônus em cada recarga** e **cortesias bônus** acumuladas por marcos de gasto.

| Tier        | Min. gasto | Cashback (compras) | Bônus recarga | Cortesia a cada |
|-------------|-----------:|-------------------:|--------------:|----------------:|
| 🥉 Bronze   |       0 RC |                 0% |            0% |          100 RC |
| 🥈 Prata    |      30 RC |                 3% |           +2% |           80 RC |
| 🥇 Ouro     |     100 RC |                 5% |           +5% |           60 RC |
| 💎 Diamante |     300 RC |                 8% |          +10% |           40 RC |

Extras:
- 1ª vez no bot → **3 dias grátis** (`primeira_vez`, independe de tier)
- Toda recarga ≥ **50 RC** → +1 cortesia bônus
- Cada **cortesia** = 24h de aluguel grátis (`usarCreditoCortesia`)

```js
const lealdade = require("./src/sistemas/lealdade.js");
lealdade.infoLealdade(userJid);  // { tier, proximo, gastoTotalRC, cortesias, faltaProx }
lealdade.resumoTexto(userJid);   // string pronta para mostrar no chat
```

Quer mexer nos valores? É só editar a array `TIERS` no topo de
`src/sistemas/lealdade.js` — nada mais precisa mudar.

---

## 🎮 Comandos finais para o usuário

| Comando             | O que faz                                          |
|---------------------|----------------------------------------------------|
| `!recarga [valor]`  | **Único** comando que cobra R$ (PIX) → recebe RC   |
| `!saldo`            | Ver saldo, tier e cortesias                        |
| `!saldo lealdade`   | Ver detalhe do programa de fidelidade              |
| `!saldo historico`  | Extrato                                            |
| `!saldo top`        | Ranking                                            |
| `!alugar`           | Alugar grupo pagando com RC (ou usar cortesia)     |
| `!comprarvip`       | Virar VIP pagando com RC                           |
| `!comprarvipgp`     | Comprar VIP do grupo pagando com RC                |

Comandos do dono (`!addvip`, `!addrent`, `!cortesia`, `!addsaldo`…) continuam
existindo iguais — eles **não consomem saldo**, são liberação manual.

---

## ⏱ Ticks (pode manter como estava)

```js
setInterval(() => {
  require("./src/sistemas/aluguel.js").tickAluguel();
  require("./src/sistemas/vip.js").tickVip();
  require("./src/sistemas/pagamento.js").tickPagamento?.();
}, 60 * 60 * 1000);
```

O antigo `tickCortesiaMensal` virou no-op (compatibilidade) — a cortesia
agora é dada pelo sistema de lealdade, baseada em gasto real.

---

## 🔁 Migração do banco

Tudo é **idempotente**. Na primeira execução o `saldo.js` adiciona as colunas
`gasto_total`, `recarga_total`, `tier` em `saldo_usuarios` (se ainda não
existirem). Saldo, transações e cortesias antigos continuam intactos.

---

## ✅ Checklist pós-deploy

1. Substitua os arquivos do zip mantendo a mesma estrutura.
2. Cadastre o comando `comprarvip` no seu loader de comandos (se ele
   não auto-descobre pasta — repare que esse arquivo **exporta um array**
   de dois comandos, então adapte o registro se necessário).
3. Rode o bot uma vez para criar as migrações de coluna.
4. Teste: `!recarga 1` → paga → `!saldo` → `!alugar 1`.

🩷 *Pronto. Bom proveito.*
