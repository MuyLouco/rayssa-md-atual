import { matchesObservedStealthPaymentEnvelope } from "../../inteligencia/paymentEnvelope.js";

export default {
  nome:"testantipayment",
  aliases:["testpayment"],
  soGrupo:true,
  dono:true,
  executar: async (ctx) => {
    const fake={
      key:{
        remoteJid:ctx.jid,
        fromMe:false,
        id:`LOCAL_TEST_${Date.now()}`,
        participant:"123456789@lid",
        participantAlt:"5511999999999@s.whatsapp.net",
        addressingMode:"lid"
      },
      messageStubType:2
      // propositalmente sem `message`: reproduz só a assinatura estrutural
    };

    const matched=matchesObservedStealthPaymentEnvelope(fake);
    return ctx.reply(
      "🧪 ANTI-PAYMENT • TESTE LOCAL\\n\\n" +
      `Assinatura invisível: ${matched ? "✅ DETECTADA" : "❌ NÃO DETECTADA"}\\n` +
      "Nenhuma mensagem de payment foi enviada ao WhatsApp."
    );
  }
};