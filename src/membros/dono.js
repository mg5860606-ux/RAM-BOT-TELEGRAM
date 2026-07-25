/**
 * 👑 RAM TELEGRAM - INFO DO DONO
 * /dono, /infobot, /infodono, /criador
 */

const config = require('../config');

function getUptime() {
  const uptime = process.uptime();
  const hours = Math.floor(uptime / 3600);
  const minutes = Math.floor((uptime % 3600) / 60);
  const seconds = Math.floor(uptime % 60);
  return `${hours}h ${minutes}m ${seconds}s`;
}

async function donoHandler(ctx) {
  const uptime = getUptime();
  const ram = (process.memoryUsage().heapUsed / 1024 / 1024).toFixed(1);

  const texto = `╔═══════ೋೋ═══════╗
      👑 *𝐈𝐍𝐅𝐎 𝐃𝐎 𝐃𝐎𝐍𝐎* 👑
╚═══════ೋೋ═══════╝

╭──────────────╮
│ 🤖 *Bot:* ${config.botName}
│ 👤 *Criador:* [${config.ownerName}](tg://user?id=${config.ownerId})
│ 🆔 *ID:* \`${config.ownerId}\`
╰──────────────╯

╭──────────────╮
│ ⚙️ *Status do bot:*
│ ➤ Online ✅
│
│ ⏰ *Online a:* ${uptime}
│ 💾 *RAM:* ${ram}MB
╰──────────────╯

╭──────────────╮
│ 📌 *Comandos uteis:*
│ ➤ /menu
│ ➤ /channel
│ ➤ /status
╰──────────────╯

╭──────────────╮
│ ✨ *Mensagem do desenvolvedor:*
│ Este bot foi feito com foco em
│ desempenho, estabilidade e estilo.
│ Obrigado por usar o ${config.botName}. 💎
╰──────────────╯

> 💠 ${config.botName} — by ${config.ownerName}`;

  return ctx.replyWithMarkdown(texto);
}

module.exports = { donoHandler };
