/**
 * 📋 RAM TELEGRAM - COMANDO MENU
 * Menu compacto estilo Ram-MD
 */

const { Markup } = require('telegraf');
const path = require('path');
const { createReadStream } = require('fs');
const config = require('../config');
const Logger = require('../middleware/logger');

const MENU_IMAGE = path.join(__dirname, '..', 'media', 'menu.jpg');

/**
 * Centraliza um texto entre bordas ║
 */
function centerLine(text, width = 27) {
  const inner = width - 2;
  const left = Math.floor((inner - text.length) / 2);
  const right = inner - left - text.length;
  return '║' + ' '.repeat(Math.max(0, left)) + text + ' '.repeat(Math.max(0, right)) + '║';
}

/**
 * Handler do /menu, /start e /help
 */
async function menuHandler(ctx) {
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
  ];

  if (userId) {
    lines.push(`┃ 🆔 *ID:* \`${userId}\``);
  }

  lines.push(
    `┃ 🌟 *Nome:* ${config.botName}`,
    `┃ 🤖 *Bot:* @${ctx.botInfo?.username}`,
    `┃ 🔗 *Prefix:* \`${config.prefix}\``,
    '╰━━━━━━━━━━━━━━╯',
    '',
    '╭━━━━ 📋 *CMD* ━━━━╮',
    '┃ 🏠 /menu',
    '┃ 🤖 /ia — perguntar à inteligência artificial',
    '┃ 🌤️ /clima — clima de qualquer cidade',
    '┃ 📨 /avisar — enviar aviso no privado',
    '┃ 🔗 /encurtar — encurtar link',
    '┃ 👤 /perfil — seu perfil com stats',
  '┃ 🏓 /ping — latencia do bot',
    '┃ 🖼️ /s — criar figurinha',
    '┃ 🖼️ /toimg — figurinha pra foto',
    '┃ 🎵 /play — baixar musica',
  '┃ 🎬 /playvid — baixar video',
    '┃ 👑 /dono — info do criador',
    '┃ 💎 /alugar — alugue o bot',
    '┃ 📢 /channel — canal do bot',
    '┃ 📊 /status — status do grupo',
    '┃ 🏆 /rankativo — top 5 ativos',
    '┃ 🎮 /jogov — jogo da velha',
    '┃ 🍸 /eununca — enquete eu nunca',
    '┃ 📊 /enquete — enquete aleatoria',
    '┃ ❓ /help',
    '╰━━━━━━━━━━━━━━╯',
  );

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
  menuHandler,
  centerLine,
};
