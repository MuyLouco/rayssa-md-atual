import express from "express";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { logger } from "../ferramentas/logger.js";

// ════════════════════════════════════════════════════════ \\
//   RAY MD — nucleo/testhtml_server.js                     \\
//   Servidor HTTP minúsculo, embutido no mesmo processo do   \\
//   bot, que recebe HTML via POST e devolve uma URL pública  \\
//   temporária (arquivo some sozinho depois de 1h). Usado    \\
//   pelo comando !testhtml (comandos/dono/testhtml.js).      \\
//                                                            \\
//   PORTA: 3010 por padrão — de propósito DIFERENTE da 3000, \\
//   pra não colidir com o painel-web (que já ocupa a 3000).  \\
//   Se quiser mudar, use a env TESTHTML_PORT.                \\
// ════════════════════════════════════════════════════════ \\

const __filename = fileURLToPath(import.meta.url);
const __dirname  = path.dirname(__filename);

const PORT     = Number(process.env.TESTHTML_PORT) || 3010;
const HTML_DIR = path.join(__dirname, "..", "public", "testhtml");
const TTL_MS   = 60 * 60 * 1000; // 1 hora

let _servidorIniciado = false;

function garantirPasta() {
  if (!fs.existsSync(HTML_DIR)) fs.mkdirSync(HTML_DIR, { recursive: true });
}

function limparExpirados() {
  try {
    for (const f of fs.readdirSync(HTML_DIR)) {
      const p = path.join(HTML_DIR, f);
      try {
        if (Date.now() - fs.statSync(p).mtimeMs > TTL_MS) fs.unlinkSync(p);
      } catch { /* arquivo pode ter sumido entre o readdir e o stat — ignora */ }
    }
  } catch (e) {
    logger.warn?.(`[TESTHTML_SERVER] Falha ao limpar expirados: ${e?.message || e}`);
  }
}

// `baseUrlPublica`: domínio/IP público de onde os arquivos vão ser
// acessados de fora (ex: "https://html.seudominio.com" ou
// "http://SEU_IP:3010"). Sem isso, a URL devolvida não vai funcionar
// fora do próprio servidor — ver instruções no final do arquivo.
export function iniciarTestHtmlServer(baseUrlPublica) {
  if (_servidorIniciado) return;
  _servidorIniciado = true;

  garantirPasta();
  setInterval(limparExpirados, 10 * 60 * 1000);

  const app = express();
  app.use(express.json({ limit: "10mb" }));
  app.use(express.urlencoded({ extended: true }));

  app.post("/api/testhtml", (req, res) => {
    const { html } = req.body || {};
    if (!html) return res.status(400).json({ status: false, error: "html obrigatório" });

    const id = crypto.randomBytes(8).toString("hex");
    fs.writeFileSync(path.join(HTML_DIR, `${id}.html`), html, "utf8");

    const base = String(baseUrlPublica || `http://localhost:${PORT}`).replace(/\/+$/, "");
    res.json({
      status:    true,
      url:       `${base}/testhtml/${id}.html`,
      expira_em: "1 hora",
    });
  });

  app.use("/testhtml", express.static(HTML_DIR));

  app.listen(PORT, () => {
    logger.info?.(`[TESTHTML_SERVER] Rodando na porta ${PORT} (pasta: ${HTML_DIR})`);
  });
}
