import { wrapReply as __rmd_wrap } from '../../../nucleo/ui_visual.js';

export default {
  nome: 'transcrever', aliases: ['transcricao', 'transcrição', 'totext2'],
  desc: 'Transcreve áudio citado ou de uma URL 🎙️', categoria: 'ia',
  async executar(ctx) {
    return ctx.reply(__rmd_wrap('⚠️ A Zone API ainda não apresenta uma rota pública de Speech-to-Text confirmada na documentação consultada. A transcrição foi desativada temporariamente para não chamar a antiga CloudPaniel nem inventar um endpoint.'));
  },
};
