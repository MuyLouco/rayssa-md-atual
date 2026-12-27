import { randomUUID } from "node:crypto";
import { generateWAMessageFromContent } from "../../../lib/baileys.js";

export const HTML_GAME_PRIMITIVE = "GenAIaeacdsnwHtmlPrimitive";
export const HTML_GAME_TRUSTED_SOURCES = ["nixel.dev"];

export const ARCADE_BASE_CSS = `
*{-webkit-tap-highlight-color:transparent;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;box-sizing:border-box}
body{margin:0;background:transparent;font-family:Arial,sans-serif;color:#e8edf0;touch-action:manipulation}
.wrap{width:100%;max-width:620px;margin:auto;padding:16px}
.card{background:rgba(29,40,47,.97);border:1px solid rgba(255,255,255,.13);border-radius:16px;overflow:hidden;box-shadow:0 8px 32px rgba(0,0,0,.35)}
.head{padding:12px 20px;border-bottom:1px solid rgba(255,255,255,.1);display:flex;justify-content:space-between;align-items:center;gap:12px}
.brand{font-size:9px;letter-spacing:1.5px;color:rgba(255,255,255,.42)}
.title{font-size:15px;font-weight:bold;color:#fff}
.stats{display:flex;gap:15px;text-align:right}
.value{font:700 16px monospace;color:#fff}
.label{font-size:8px;color:rgba(255,255,255,.38);letter-spacing:1px}
.main{padding:16px}
.board{position:relative;background:rgba(4,9,12,.35);border:1px solid rgba(255,255,255,.09);border-radius:12px;overflow:hidden}
.board canvas{display:block;width:100%;height:auto}
.controls{display:flex;gap:8px;margin-top:10px;justify-content:center}
.button{min-height:45px;border:1px solid rgba(255,255,255,.15);border-radius:9px;color:#fff;font-weight:bold;font-size:12px;background:rgba(255,255,255,.07);padding:0 16px}
.primary{background:linear-gradient(135deg,rgba(124,84,227,.75),rgba(58,125,191,.7));border-color:rgba(158,133,255,.65)}
.status{text-align:center;font:10px monospace;color:rgba(255,255,255,.45);margin-top:10px;min-height:12px}
.overlay{position:absolute;inset:0;background:rgba(8,14,18,.82);display:flex;align-items:center;justify-content:center;flex-direction:column;text-align:center;z-index:5}
.overlay.hidden{display:none}
.overlay-title{font-size:25px;font-weight:bold;letter-spacing:1px}
.overlay-sub{font-size:11px;color:rgba(255,255,255,.52);margin-top:8px}
`;

function normalizeHtml(html) {
  if (typeof html !== "string" || !html.trim()) {
    throw new TypeError("O HTML do jogo precisa ser uma string não vazia.");
  }
  return html.trim();
}

export function buildHtmlGameMessage(html, { submessageText = "RAYSSA ARCADE" } = {}) {
  const payload = normalizeHtml(html);

  const unifiedResponse = {
    response_id: randomUUID(),
    sections: [{
      view_model: {
        primitive: {
          __typename: HTML_GAME_PRIMITIVE,
          payload,
          trusted_sources: [...HTML_GAME_TRUSTED_SOURCES],
        },
        __typename: "GenAISingleLayoutViewModel",
      },
    }],
  };

  return {
    botForwardedMessage: {
      message: {
        richResponseMessage: {
          messageType: 1,
          submessages: [{
            messageType: 2,
            messageText: String(submessageText || "RAYSSA ARCADE"),
          }],
          unifiedResponse: {
            data: Buffer.from(JSON.stringify(unifiedResponse), "utf8"),
          },
          contextInfo: {
            mentionedJid: [],
            groupMentions: [],
            statusAttributions: [],
            forwardingScore: 1,
            isForwarded: true,
            forwardedAiBotMessageInfo: {
              botJid: "867051314767696@bot",
            },
            forwardOrigin: 4,
          },
        },
      },
    },
  };
}

export async function sendHtmlGame(conn, jid, html, {
  quoted = null,
  submessageText = "RAYSSA ARCADE",
} = {}) {
  if (!conn?.relayMessage) throw new Error("relayMessage indisponível");

  const content = buildHtmlGameMessage(html, { submessageText });

  // generateWAMessageFromContent mantém o envelope no formato que a Rayssa/Baileys já usa.
  if (typeof generateWAMessageFromContent === "function") {
    const msg = generateWAMessageFromContent(
      jid,
      content,
      {
        ...(conn.user?.id ? { userJid: conn.user.id } : {}),
        ...(quoted ? { quoted } : {}),
      }
    );

    await conn.relayMessage(jid, msg.message, {
      messageId: msg.key.id,
      additionalAttributes: { type: "text" },
    });

    return msg;
  }

  // Fallback cru, caso a build do Baileys não exponha o gerador.
  await conn.relayMessage(jid, content, {
    messageId: randomUUID().replace(/-/g, "").slice(0, 20).toUpperCase(),
    additionalAttributes: { type: "text" },
  });
  return null;
}

export function createHtmlGameCommand({
  name,
  commands = [],
  description = "",
  html,
  submessageText = "RAYSSA ARCADE",
  displayName = "jogo",
}) {
  const nomes = Array.isArray(commands) && commands.length ? commands : [name];
  const principal = String(nomes[0] || name || "").toLowerCase();
  const aliases = nomes.slice(1).map(String);

  return {
    nome: principal,
    aliases,
    desc: description,

    executar: async (ctx) => {
      try {
        await sendHtmlGame(ctx.conn, ctx.jid || ctx.from, html, {
          quoted: ctx.msg,
          submessageText,
        });
        try { await ctx.react?.("🎮"); } catch {}
      } catch (error) {
        console.error(`[HTML_GAME:${principal}]`, error);
        return ctx.reply(
          `❌ Não consegui abrir *${displayName}* neste WhatsApp.\n` +
          `Atualize o aplicativo e tente novamente.`
        );
      }
    },
  };
}
