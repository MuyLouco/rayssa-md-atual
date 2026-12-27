RAYSSA — CORREÇÃO DE RELATÓRIO DE PAYMENT

Problema encontrado no dados.pay:
- relayMessage(pairwise) retornava sem erro e o comando contabilizava como "Enviado".
- Isso não prova entrega nem renderização no WhatsApp do alvo.
- Nos registros de envpay, o payment invisível capturado era apenas:
  messageStubType=2 / "No session found to decrypt message"
  sem rawMessage e sem paymentNodes.
  Logo não existia payload original para reconstruir.

Correção:
- #pay normal continua funcionando de forma visível.
- #pay oculto virou diagnóstico e não afirma entrega inexistente.
- #envpay agora informa quando o envelope é indecifrável e grava o diagnóstico.
- Nenhum contador considera relay aceito como entrega confirmada.
