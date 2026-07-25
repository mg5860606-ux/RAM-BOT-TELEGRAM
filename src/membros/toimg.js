/**
 * 🖼️ RAM TELEGRAM - STICKER PARA FOTO
 * /toimg - Converte figurinha em foto
 */

const axios = require('axios');
const sharp = require('sharp');
const Logger = require('../middleware/logger');

/**
 * Handler do comando /toimg
 */
async function toimgHandler(ctx) {
  const replyTo = ctx.message.reply_to_message;

  // Verifica se respondeu a uma figurinha
  if (!replyTo?.sticker) {
    return ctx.reply(
      '❌ Como usar: Responda a uma figurinha com /toimg'
    );
  }

  const sticker = replyTo.sticker;

  // Figurinhas animadas/video nao sao suportadas
  if (sticker.is_animated || sticker.is_video) {
    return ctx.reply('❌ Nao e possivel converter figurinhas animadas ou de video.');
  }

  try {
    await ctx.replyWithChatAction('upload_photo');

    // Baixa a figurinha
    const link = await ctx.telegram.getFileLink(sticker.file_id);
    const response = await axios.get(link.href, { responseType: 'arraybuffer' });
    const buffer = Buffer.from(response.data);

    // Converte pra JPEG (sharp suporta WebP)
    const photoBuffer = await sharp(buffer).jpeg().toBuffer();

    // Envia como foto
    await ctx.replyWithPhoto(
      { source: photoBuffer, filename: 'foto.jpg' }
    );

  } catch (err) {
    Logger.warn(`Erro ao converter figurinha: ${err.message}`);
    if (err.description?.includes('not enough rights') || err.message?.includes('not enough rights')) {
      return ctx.reply('❌ Preciso ser admin do grupo para enviar fotos!');
    }
    return ctx.reply('❌ Erro ao converter figurinha. Tente com outra.');
  }
}

module.exports = { toimgHandler };
