/**
 * 🏓 RAM TELEGRAM - PING
 * /ping - Latencia, qualidade, RAM, uptime
 */

const os = require('os');
const config = require('../config');
const Logger = require('../middleware/logger');

function getUptime() {
  const uptime = process.uptime();
  const hours = Math.floor(uptime / 3600);
  const minutes = Math.floor((uptime % 3600) / 60);
  const seconds = Math.floor(uptime % 60);
  return `${hours}h ${minutes}m ${seconds}s`;
}

function getDate() {
  const now = new Date();
  const day = String(now.getDate()).padStart(2, '0');
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const year = String(now.getFullYear()).slice(-2);
  return `${day}/${month}/${year}`;
}

function getTime() {
  const now = new Date();
  return now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
}

async function pingHandler(ctx) {
  const startTime = Date.now();
  const nome = ctx.from?.first_name || 'Usuario';
  const botName = config.botName;

  // Envia msg inicial pra calcular latencia
  const msg = await ctx.reply('🏓 Pong!');

  const latency = Date.now() - startTime;

  // Qualidade baseada na latencia
  let quality, statusPing;
  if (latency < 100) {
    quality = '▓▓▓▓▓▓▓▓▓▓ (100%)';
    statusPing = '🟢 Excelente';
  } else if (latency < 300) {
    quality = '▓▓▓▓▓▓░░░░ (60%)';
    statusPing = '🟡 Moderado';
  } else if (latency < 600) {
    quality = '▓▓▓░░░░░░ (30%)';
    statusPing = '🟠 Lento';
  } else {
    quality = '▓░░░░░░░░░ (10%)';
    statusPing = '🔴 Muito Lento';
  }

  const ramLivre = (os.freemem() / 1024 / 1024 / 1024).toFixed(2);
  const online = getUptime();
  const data = getDate();
  const hora = getTime();

  // Tenta pegar a foto do usuario
  let fotoUser = '';
  try {
    const photos = await ctx.getUserProfilePhotos(ctx.from.id, 0, 1);
    if (photos.total_count > 0) {
      const file = await ctx.telegram.getFile(photos.photos[0][0].file_id);
      fotoUser = `https://api.telegram.org/file/bot${config.botToken}/${file.file_path}`;
    }
  } catch (e) {}

  // Se conseguiu foto, tenta gerar imagem com canvas API
  if (fotoUser) {
    try {
      const canvasUrl =
        `https://tokito-apis.site/canvas/ping?` +
        `fundo=https://files.catbox.moe/o8vr9w.jpeg` +
        `&text=${encodeURIComponent(botName)}` +
        `&text2=${encodeURIComponent((latency / 1000).toFixed(3) + 's')}` +
        `&text3=${encodeURIComponent(statusPing)}` +
        `&logo=${encodeURIComponent(fotoUser)}`;

      const response = await fetch(canvasUrl);
      if (response.ok) {
        const buffer = Buffer.from(await response.arrayBuffer());

        try { await ctx.deleteMessage(msg.message_id); } catch (e) {}

        await ctx.replyWithPhoto(
          { source: buffer },
          {
            caption:
              `┝━━〔 𝐏𝐈𝐍𝐆 𝐃𝐎 𝐁𝐎𝐓 〕\n` +
              `│ 🩷 Usuario: ${nome}\n` +
              `│ 🩷 Bot: ${botName}\n` +
              `│\n` +
              `│ 🩷 Velocidade: ${latency}ms\n` +
              `│ 🩷 Qualidade: ${quality}\n` +
              `│ 🩷 Status: ${statusPing}\n` +
              `│\n` +
              `│ 🩷 Data: ${data}\n` +
              `│ 🩷 Hora: ${hora}\n` +
              `│\n` +
              `│ 🩷 RAM: ${ramLivre} GB\n` +
              `│ 🩷 Online: ${online}\n` +
              `└───────────────🩷`,
            parse_mode: 'Markdown',
          }
        );
        return;
      }
    } catch (e) {
      Logger.warn(`Ping canvas API falhou: ${e.message}`);
    }
  }

  // Fallback: edita a mensagem com texto estilizado
  const texto = 
    `┝━━〔 𝐏𝐈𝐍𝐆 𝐃𝐎 𝐁𝐎𝐓 〕\n` +
    `│ 🩷 Usuario: ${nome}\n` +
    `│ 🩷 Bot: ${botName}\n` +
    `│\n` +
    `│ 🩷 Velocidade: ${latency}ms\n` +
    `│ 🩷 Qualidade: ${quality}\n` +
    `│ 🩷 Status: ${statusPing}\n` +
    `│\n` +
    `│ 🩷 Data: ${data}\n` +
    `│ 🩷 Hora: ${hora}\n` +
    `│\n` +
    `│ 🩷 RAM: ${ramLivre} GB\n` +
    `│ 🩷 Online: ${online}\n` +
    `└───────────────🩷`;

  await ctx.telegram.editMessageText(
    ctx.chat.id,
    msg.message_id,
    null,
    texto,
    { parse_mode: 'Markdown' }
  );
}

module.exports = { pingHandler };
