/**
 * 🛡️ RAM TELEGRAM - COMANDO MENU ADM
 * Menu administrativo com mesmo estilo do /menu
 */

const { Markup } = require('telegraf');
const path = require('path');
const { createReadStream } = require('fs');
const config = require('../config');
const Logger = require('../middleware/logger');
const { centerLine } = require('./menu');

const MENU_IMAGE = path.join(__dirname, '..', 'media', 'menu.jpg');

/**
 * Handler do /menuadm
 * Só o dono do bot pode usar
 */
async function menuadmHandler(ctx) {
  if (ctx.from?.id !== config.ownerId) {
    return ctx.reply('❌ Apenas o dono do bot pode usar este comando!');
  }

  const nome = ctx.from?.first_name || 'Usuário';
  const userId = ctx.from?.id?.toString();

  const lines = [
    '',
    '╔═══════◥◣🌸◢◤═══════╗',
    centerLine(`🎀 *${config.botName}* 🎀`),
    centerLine(`✦ *Bem-vindo(a)* ✦`),
    '╚═══════◥◣🌸◢◤═══════╝',
    '',
    '╭━━━━━━━━━━━━━━╮',
    `┃ 👤 *Usuário:* ${nome}`,
    `┃ 🆔 *ID:* \`${userId}\``,
    `┃ 🌟 *Nome:* ${config.botName}`,
    `┃ 🤖 *Bot:* @${ctx.botInfo?.username}`,
    `┃ 🔗 *Prefix:* \`${config.prefix}\``,
    '╰━━━━━━━━━━━━━━╯',
    '',
    '╭━━━━ 📋 *ADM* ━━━━╮',
    '┃ 🤖 /ia — perguntar à IA',
    '┃ 🌤️ /clima — clima de qualquer cidade',
    '┃ 📨 /avisar — enviar aviso no privado',
    '┃ 🔗 /encurtar — encurtar link',
    '┃ 👤 /perfil — seu perfil com stats',
    '┃ 🛡️ /antilink',
    '┃ 🚫 /ban',
    '┃ 👋 /bemvindo',
    '┃ 📝 /legendabv',
    '┃ 🔞 /antiporno',
    '┃ 🆙 /promover',
    '┃ 🔽 /rebaixar',
    '┃ 🗑️ /d — apagar msg',
    '┃ 🔇 /mute',
    '┃ 🔊 /desmute',
    '┃ 🛡️ /soadm',
    '┃ 🔒 /fechar',
    '┃ 🔓 /abrir',
    '┃ 📢 /totag',
    '┃ ⚠️ /adverter',
    '┃ ✅ /rmadverter',
    '┃ 📢 /x9 — cagueta',
    '╰━━━━━━━━━━━━━━╯',
  ];

  const caption = lines.join('\n');

  const botoes = [];
  if (config.channelLink) {
    botoes.push([Markup.button.url('📢 Canal', config.channelLink)]);
  }
  if (config.groupLink) {
    botoes.push([Markup.button.url('👥 Grupo', config.groupLink)]);
  }
  const keyboard = botoes.length > 0 ? Markup.inlineKeyboard(botoes) : {};

  try {
    return await ctx.replyWithPhoto(
      { source: createReadStream(MENU_IMAGE) },
      { caption, parse_mode: 'Markdown', ...keyboard }
    );
  } catch (err) {
    Logger.warn(`Foto local falhou: ${err.message}`);
  }

  try {
    return await ctx.replyWithPhoto(
      { url: 'https://i.ibb.co/zH7gVWcK/2ac080ca1443.jpg' },
      { caption, parse_mode: 'Markdown', ...keyboard }
    );
  } catch (err) {
    Logger.warn(`Foto URL falhou: ${err.message}`);
  }

  await ctx.replyWithMarkdown(caption, keyboard);
}

module.exports = {
  menuadmHandler,
};
