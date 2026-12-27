# Rayssa MD — projeto atual

Repositório do projeto completo da Rayssa MD, incluindo o bot WhatsApp e o serviço Bridge/site que acompanha a execução.

## Requisitos

- Node.js 22 (compatível com `engines` do projeto)
- npm

## Instalação

```bash
npm ci
cp config.example.json config.json
cp .env.example .env
npm start
```

O comando `npm start` inicia `src/start-all.js`, que inicia o processo principal da Rayssa. O processo principal também inicia o serviço em `rayssa-bridge/`.

## Configuração e segredos

Preencha os valores locais de `config.json` e as variáveis de ambiente necessárias. Nunca envie para o Git:

- `.env` e `rayssa-bridge/.env`;
- `config.json` com dados reais;
- `dados/`, `database/`, `auth/` e sessões do WhatsApp;
- tokens de APIs, credenciais de pagamento, chaves VAPID ou arquivos de dados privados.

As variáveis de exemplo estão em `.env.example` e `rayssa-bridge/.env.example`.

## Verificação

```bash
npm run check
```

O GitHub Actions executa a verificação de sintaxe automaticamente em pushes e pull requests para `main`.

## Encerramento

O encerramento solicitado pelo painel da hospedagem (SIGINT/SIGTERM) é tratado como parada intencional. O bot não deve classificar o fechamento do socket provocado pelo Stop/Restart como `badSession` nem mover a sessão para quarentena.

## Dependência Baileys

A dependência `@systemzero/baileys` é fornecida pelo arquivo local `vendor/systemzero-baileys-1.1.6.tgz`, incluído no repositório para que `npm ci` consiga instalar a mesma versão usada pelo projeto.
