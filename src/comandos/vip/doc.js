import { fileURLToPath } from "node:url";
import { dirname as __pathDirname } from "node:path";
const __filename = fileURLToPath(import.meta.url);
const __dirname = __pathDirname(__filename);
import fs from "node:fs";
import path from "node:path";
import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import axios from "axios";

// ════════════════════════════════════════════════
//   RAYSSA MD — comandos/vip/doc.js
//   Envia documento falso com nome/peso/tipo custom
//   💎 EXCLUSIVO VIP
//   Uso: !doc <nome>|<tamanho MB>|<tipo>
//   Ex:  !doc exemplo|500|apk
// ════════════════════════════════════════════════





const TIPOS = {
  pdf:  "application/pdf",
  apk:  "application/vnd.android.package-archive",
  aac:  "audio/aac",
  xml:  "application/xml",
  zip:  "application/zip",
  jpg:  "image/jpeg",
  jpeg: "image/jpeg",
  ppt:  "application/vnd.ms-powerpoint",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  mp4:  "video/mp4",
  m4a:  "audio/mpeg",
  mp3:  "audio/mpeg",
  gif:  "image/gif",
  png:  "image/png",
  svg:  "image/svg+xml",
  txt:  "text/plain",
};

// Caminho do arquivo dummy (ajuste se necessário)
const DOC_PATH = path.resolve(__dirname, "../..", "DADOS_TOKITO/data/docf.txt");

async function getBuffer(url) {
  try {
    
    const { data } = await axios.get(url, { responseType: "arraybuffer", timeout: 10000 });
    return Buffer.from(data);
  } catch {
    return Buffer.from("dummy");
  }
}

export default [
  {
    nome: "doc",
    aliases: ["docfake"],
    soGrupo: false,

    executar: async (ctx) => {
      const { conn, jid, msg, prefixo, args } = ctx;
      const SEP    = "|";
      const kls    = args.join(" ");

      if (!kls || !kls.includes(SEP))
        return ctx.reply(__rmd_wrap(
          `╭━━━ 📄 *DOC FAKE* 💎\n` +
          `├› Envia um documento falso com qualidades customizadas.\n` +
          `├› Uso: ${prefixo}doc <nome>${SEP}<tamanhoMB>${SEP}<tipo>\n` +
          `├› Ex:  ${prefixo}doc exemplo${SEP}500${SEP}apk\n` +
          `├›\n` +
          `├› Tipos aceitos:\n` +
          `├›   pdf · xml · zip · jpg · ppt · apk · txt\n` +
          `├›   aac · pptx · m4a · mp4 · mp3 · svg · png\n` +
          `╰› 🩷 Rayssa MD`
        ));

      const partes  = kls.split(SEP);
      const nomedoc = partes[0]?.trim()   || "Bot Helper";
      const mb      = parseFloat(partes[1]) || 1;
      const peso    = Math.round(mb * 1_000_000);
      const ext     = (partes[2] || "gif").trim().toLowerCase();
      const thumbUrl= partes[3]?.trim()   || "https://google.com/";
      const mimetyp = TIPOS[ext] || "image/gif";

      // Tenta ler o arquivo dummy; fallback para buffer vazio
      let docBuffer;
      try {
        docBuffer = fs.readFileSync(DOC_PATH);
      } catch {
        docBuffer = Buffer.from("rayssa-md-docfake");
      }

      try {
        const jpegThumb = await getBuffer(thumbUrl);

        await conn.sendMessage(
          jid,
          {
            document:     docBuffer,
            mimetype:     mimetyp,
            jpegThumbnail: jpegThumb,
            fileName:     nomedoc,
            fileLength:   peso,
            headerType:   4,
            contextInfo:  { forwardingScore: 999, isForwarded: true },
          },
          { quoted: msg }
        );
      } catch (err) {
        console.error("[doc]", err);
        ctx.reply(__rmd_wrap(`🩷 Erro ao enviar o documento: ${err.message || "desconhecido"}`));
      }
    },
  },
];
