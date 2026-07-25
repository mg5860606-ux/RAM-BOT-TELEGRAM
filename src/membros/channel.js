/**
 * 📢 RAM TELEGRAM - COMANDO CHANNEL
 * /channel - Mostra informações do canal do bot
 */

const { Markup } = require('telegraf');
const config = require('../config');

async function channelHandler(ctx) {
  const link = config.channelLink;
  // ID do canal: 1003839664822 no Telegram = -1001839664822
  const channelId = '-1003839664822';
  const nome = config.botName || 'RamBot';

  // Tenta pegar informações do canal pelo ID
  let canalInfo = null;
  try {
    canalInfo = await ctx.telegram.getChat(channelId);
  } catch (e) {
    // Não conseguiu acessar o canal
  }

  let texto = `📢 *${nome}*\n\n`;

  if (canalInfo) {
    texto += `👤 *Canal:* ${canalInfo.title}\n`;
    if (canalInfo.invite_link) {
      texto += `🔗 ${canalInfo.invite_link}`;
      const keyboard = Markup.inlineKeyboard([
        [Markup.button.url('📢 Entrar no Canal', canalInfo.invite_link)]
      ]);
      return ctx.replyWithMarkdown(texto, keyboard);
    }
  }

  if (link) {
    texto += `🔗 ${link}`;
    const keyboard = Markup.inlineKeyboard([
      [Markup.button.url('📢 Entrar no Canal', link)]
    ]);
    return ctx.replyWithMarkdown(texto, keyboard);
  }

  texto += 'Canal configurado com ID: `-1001839664822`';
  return ctx.replyWithMarkdown(texto);
}

module.exports = { channelHandler };
