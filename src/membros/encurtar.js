/**
 * 🔗 RAM TELEGRAM - COMANDO ENCURTAR
 * /encurtar <url> - Encurta qualquer link
 * Usa is.gd e tinyurl.com (gratuito, sem chave)
 */

const axios = require('axios');
const Logger = require('../middleware/logger');

async function encurtarHandler(ctx) {
  let url = ctx.payload.trim();

  // Se não passou URL, tenta pegar do reply
  if (!url && ctx.message.reply_to_message) {
    const replied = ctx.message.reply_to_message;
    url = replied.text || replied.caption || '';

    // Se o reply tiver entidades de link, pega o primeiro link
    if (replied.entities) {
      for (const entity of replied.entities) {
        if (entity.type === 'url' || entity.type === 'text_link') {
          url = entity.type === 'text_link' ? entity.url : replied.text.slice(entity.offset, entity.offset + entity.length);
          break;
        }
      }
    }
  }

  // Se still vazio ou não parece URL
  if (!url) {
    return ctx.replyWithMarkdown(
      '🔗 *Como usar o /encurtar:*\n\n' +
      '`/encurtar https://exemplo.com`\n\n' +
      'Ou responda a uma mensagem com link:\n' +
      '`/encurtar`'
    );
  }

  // Adiciona https:// se não tiver protocolo
  if (!url.startsWith('http://') && !url.startsWith('https://')) {
    url = 'https://' + url;
  }

  // Validação básica de URL
  try {
    new URL(url);
  } catch (e) {
    return ctx.reply('❌ URL inválida! Certifique-se de enviar um link válido.');
  }

  await ctx.replyWithChatAction('typing');

  // Tenta is.gd primeiro (mais confiável)
  try {
    Logger.command(ctx.from.id, ctx.from.first_name, `[ENCURTAR] Encurtando: ${url.slice(0, 60)}...`);

    const response = await axios.get('https://is.gd/create.php', {
      params: {
        format: 'simple',
        url: url,
      },
      timeout: 8000,
    });

    const shortUrl = response.data?.trim();

    if (shortUrl && shortUrl.startsWith('http')) {
      await ctx.replyWithMarkdown(
        `✅ *Link encurtado!*\n\n` +
        `📎 *Original:*\n\`${url}\`\n\n` +
        `🔗 *Encurtado:*\n${shortUrl}`,
        { disable_web_page_preview: true }
      );
      Logger.command(ctx.from.id, ctx.from.first_name, `[ENCURTAR] → ${shortUrl}`);
      return;
    }
  } catch (e) {
    Logger.warn(`[ENCURTAR] is.gd falhou: ${e.message}`);
  }

  // Fallback: tenta tinyurl
  try {
    const response = await axios.get('https://tinyurl.com/api-create.php', {
      params: { url: url },
      timeout: 8000,
    });

    const shortUrl = response.data?.trim();

    if (shortUrl && shortUrl.startsWith('http')) {
      await ctx.replyWithMarkdown(
        `✅ *Link encurtado! (tinyurl)*\n\n` +
        `📎 *Original:*\n\`${url}\`\n\n` +
        `🔗 *Encurtado:*\n${shortUrl}`,
        { disable_web_page_preview: true }
      );
      Logger.command(ctx.from.id, ctx.from.first_name, `[ENCURTAR] → ${shortUrl}`);
      return;
    }
  } catch (e) {
    Logger.warn(`[ENCURTAR] tinyurl falhou: ${e.message}`);
  }

  return ctx.reply('❌ Não foi possível encurtar o link. Tente novamente mais tarde.');
}

module.exports = { encurtarHandler };
