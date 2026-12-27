import axios from "axios";
import { SYS_API_BASE, SYS_API_KEY } from "../../../config/tokens.js";
import { card } from "../../../ajudantes/visual.js";

// ════════════════════════════════════════════════════════
//   RAYSSA MD — comandos/geral/midia/fotos.js
//   Busca imagens (Google Images) e manda em álbum
//   Uso: !fotos <termo> [quantidade]
//
//   Sobre o álbum: já testamos ao vivo que sock.sendMessage
//   com { album: [...] } (array pronto) RESOLVE sem erro mas
//   não entrega nada — provavelmente essa forma "de um call só"
//   não é suportada pela versão do @systemzero/baileys instalada,
//   e como não dá erro, não tem como detectar isso por código.
//
//   Por isso aqui a estratégia é: montar o álbum enviando um
//   placeholder (album: { expectedImageCount }) e depois cada
//   FOTO com o método normal `image:` (que JÁ provamos que
//   funciona, via a sonda de debug) + `albumParentKey` apontando
//   pro placeholder. Se o servidor suportar agrupamento, as fotos
//   aparecem juntas num álbum; se não suportar, ainda assim cada
//   foto chega normal (só que separada) — nunca fica "nada".
// ════════════════════════════════════════════════════════

const IMG_HEADERS = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
  "Accept": "image/webp,image/apng,image/*,*/*;q=0.8",
  "Referer": "https://www.google.com/",
};

function ehImagemValida(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 16) return false;
  if (buf[0] === 0xff && buf[1] === 0xd8) return true;
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return true;
  if (buf.slice(0, 4).toString("ascii") === "RIFF" && buf.slice(8, 12).toString("ascii") === "WEBP") return true;
  if (buf.slice(0, 3).toString("ascii") === "GIF") return true;
  return false;
}

function parsearArgs(args) {
  const partes = [...args];
  let limite = 10;
  if (partes.length > 1 && /^\d+$/.test(partes[partes.length - 1])) {
    limite = Math.max(1, Math.min(10, parseInt(partes.pop(), 10)));
  }
  return { termo: partes.join(" ").trim(), limite };
}

function montarUso(ctx) {
  return card({
    titulo: "FOTOS",
    emoji: "🖼",
    linhas: [
      `Uso: ${ctx.prefixo}fotos <termo> [quantidade]`,
      `Ex: ${ctx.prefixo}fotos Gatos`,
      `Ex: ${ctx.prefixo}fotos Gatos 5`,
      `Manda até 10 fotos em álbum`,
    ],
  });
}

function montarErro(motivo) {
  return card({ titulo: "ERRO", emoji: "❌", linhas: [motivo] });
}

async function baixarImagem(url) {
  const resp = await axios.get(url, {
    responseType: "arraybuffer",
    headers: IMG_HEADERS,
    timeout: 8000,
    maxContentLength: 15 * 1024 * 1024,
  });
  const buffer = Buffer.from(resp.data);
  if (!ehImagemValida(buffer)) throw new Error("conteúdo não é uma imagem válida");
  return buffer;
}

// ── Envia o álbum de verdade. Se o placeholder falhar, NÃO manda nada
// separado (evita floodar o chat com fotos soltas) — só aborta com erro.
async function enviarFotos(ctx, midias) {
  let albumMsg;
  try {
    albumMsg = await ctx.conn.sendMessage(ctx.jid, {
      album: { expectedImageCount: midias.length, expectedVideoCount: 0 },
    }, { quoted: ctx.msg });
  } catch (e) {
    throw new Error(`servidor não aceitou criar o álbum: ${e.message}`);
  }

  if (!albumMsg?.key) throw new Error("placeholder de álbum não retornou key válida");

  let enviados = 0;
  const falhas = [];
  for (const m of midias) {
    try {
      await ctx.conn.sendMessage(ctx.jid, {
        image: m.image,
        albumParentKey: albumMsg.key,
      });
      enviados++;
    } catch (e) {
      falhas.push(e.message);
    }
  }

  if (!enviados) throw new Error("álbum criado mas nenhuma foto foi aceita dentro dele");
  return { enviados, falhas };
}

export default {
  nome: "fotos",
  aliases: ["album"],
  desc: "Busca fotos no Google Imagens e manda em álbum 🖼",
  categoria: "geral",

  async executar(ctx) {
    const { termo, limite } = parsearArgs(ctx.args);
    if (!termo) return ctx.reply(montarUso(ctx));

    await ctx.react("🖼");

    let data;
    try {
      const resp = await axios.get(`${SYS_API_BASE}/api/search/gimage2`, {
        params:  { apikey: SYS_API_KEY, query: termo },
        timeout: 20000,
      });
      data = resp.data;
    } catch (e) {
      await ctx.react("❌");
      return ctx.reply(montarErro(`Falha ao buscar: ${e.message}`));
    }

    if (!data?.status || !data?.resultados?.length) {
      await ctx.react("❌");
      return ctx.reply(montarErro(`Nenhuma imagem encontrada pra: ${termo}`));
    }

    const candidatos = data.resultados.slice(0, limite * 3);
    const midias = [];
    for (const item of candidatos) {
      if (midias.length >= limite) break;
      const url = item?.url || item?.link;
      if (!url) continue;
      try {
        const buffer = await baixarImagem(url);
        midias.push({ image: buffer });
      } catch { /* pula link quebrado/bloqueado */ }
    }

    if (!midias.length) {
      await ctx.react("❌");
      return ctx.reply(montarErro(`Não consegui baixar nenhuma imagem válida pra: ${termo}`));
    }

    let enviados = 0;
    try {
      const resultado = await enviarFotos(ctx, midias);
      enviados = resultado.enviados;
    } catch (e) {
      await ctx.react("❌");
      return ctx.reply(montarErro(`Não consegui montar o álbum: ${e.message}`));
    }

    await ctx.react("✅");
  },
};
