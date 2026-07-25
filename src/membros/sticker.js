/**
 * 🖼️ RAM TELEGRAM - CRIAR FIGURINHA
 * /s, /f, /sticker - Cria figurinha a partir de uma foto
 */

const axios = require('axios');
const { Jimp } = require('jimp');
const Logger = require('../middleware/logger');

/**
 * Handler do comando /s, /f, /sticker
 */
async function stickerHandler(ctx) {
  const userId = ctx.from?.id;
  const userName = ctx.from?.first_name || 'Usuário';

  console.log(`[STICKER] COMANDO /s RECEBIDO de ${userName} (${userId})`);
  console.log(`[STICKER] Mensagem: "${ctx.message?.text}"`);
  console.log(`[STICKER] reply_to_message:`, ctx.message?.reply_to_message ? 'EXISTE' : 'NULL');

  Logger.command(userId, userName, '[DEBUG] /s iniciado');

  const replyTo = ctx.message.reply_to_message;
  Logger.command(userId, userName, `[DEBUG] reply_to_message: ${replyTo ? 'EXISTE' : 'NULL'}`);

  if (replyTo) {
    Logger.command(userId, userName, `[DEBUG] reply tem photo: ${!!replyTo.photo}, video: ${!!replyTo.video}, sticker: ${!!replyTo.sticker}`);
  }

  // Pega a foto: reply ou mensagem atual
  let photo = null;
  if (replyTo?.photo) {
    photo = replyTo.photo;
    Logger.command(userId, userName, `[DEBUG] Foto obtida do reply, ${photo.length} resolucoes`);
  } else if (ctx.message.photo) {
    photo = ctx.message.photo;
    Logger.command(userId, userName, `[DEBUG] Foto obtida da msg atual, ${photo.length} resolucoes`);
  }

  // Se não achou foto
  if (!photo) {
    Logger.command(userId, userName, '[DEBUG] NENHUMA foto encontrada!');
    return ctx.replyWithMarkdown(
      '❌ *Como usar:* Responda a uma foto com `/s`, `/f` ou `/sticker`\n\n' +
      'Ou envie uma foto com a legenda `/s`'
    );
  }

  // Pega a foto de maior resolução (última do array)
  const fileId = photo[photo.length - 1].file_id;
  Logger.command(userId, userName, `[DEBUG] file_id: ${fileId.slice(0, 20)}...`);

  try {
    await ctx.replyWithChatAction('upload_photo');
    Logger.command(userId, userName, '[DEBUG] ChatAction upload_photo enviado');

    // Baixa a foto
    Logger.command(userId, userName, '[DEBUG] Obtendo file link...');
    const link = await ctx.telegram.getFileLink(fileId);
    Logger.command(userId, userName, `[DEBUG] File link: ${link.href.slice(0, 50)}...`);

    Logger.command(userId, userName, '[DEBUG] Baixando imagem...');
    const response = await axios.get(link.href, { responseType: 'arraybuffer' });
    Logger.command(userId, userName, `[DEBUG] Imagem baixada: ${response.data.length} bytes`);

    const buffer = Buffer.from(response.data);

    // Redimensiona pra 512x512 (tamanho padrão de figurinha)
    Logger.command(userId, userName, '[DEBUG] Redimensionando com Jimp...');
    const image = await Jimp.fromBuffer(buffer);
    image.resize({ w: 512, h: 512 });

    // Converte pra PNG (formato de figurinha)
    const stickerBuffer = await image.getBuffer('image/png');
    Logger.command(userId, userName, `[DEBUG] Sticker buffer: ${stickerBuffer.length} bytes`);

    // Envia como figurinha
    Logger.command(userId, userName, '[DEBUG] Enviando sticker...');
    await ctx.replyWithSticker(
      { source: stickerBuffer, filename: 'sticker.png' }
    );
    Logger.command(userId, userName, '[DEBUG] ✅ Sticker enviado com sucesso!');
  } catch (err) {
    Logger.command(userId, userName, `[DEBUG] ❌ ERRO: ${err.message}`);
    console.log(`[STICKER] ❌ ERRO: ${err.message}`);
    console.log(`[STICKER] Stack:`, err.stack?.slice(0, 300));
    Logger.warn(`Erro ao criar figurinha: ${err.message}`);
    return ctx.reply('❌ Erro ao criar figurinha. Tente com outra foto.');
  }
}

module.exports = { stickerHandler };
