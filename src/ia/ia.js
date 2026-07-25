/**
 * 🤖 RAM TELEGRAM - COMANDO IA
 * Handler do /ia - ponto de entrada do Telegram
 * Delega para o orquestrador do agente
 */

const axios = require('axios');
const sharp = require('sharp');
const config = require('../config');
const Logger = require('../middleware/logger');
const { processAgent } = require('./agent');

// ========== UTILITÁRIOS DE MÍDIA ==========

function detectMimeType(buffer) {
  if (!buffer || buffer.length < 4) return 'image/jpeg';
  if (buffer[0] === 0x89 && buffer[1] === 0x50) return 'image/png';
  if (buffer[0] === 0x47 && buffer[1] === 0x49) return 'image/gif';
  if (buffer[0] === 0x52 && buffer[1] === 0x49) return 'image/webp';
  if (buffer[0] === 0xff && buffer[1] === 0xd8) return 'image/jpeg';
  if (buffer[0] === 0x42 && buffer[1] === 0x4d) return 'image/bmp';
  if (buffer[0] === 0x49 && buffer[1] === 0x44 && buffer[2] === 0x33) return 'audio/mpeg';
  if (buffer[0] === 0x66 && buffer[1] === 0x4c && buffer[2] === 0x61 && buffer[3] === 0x43) return 'audio/flac';
  if (buffer[0] === 0x4f && buffer[1] === 0x67 && buffer[2] === 0x67) return 'audio/ogg';
  if (buffer[0] === 0x52 && buffer[1] === 0x49 && buffer[2] === 0x46 && buffer[3] === 0x46) return 'audio/wav';
  if (buffer[0] === 0x00 && buffer[1] === 0x00 && buffer[2] === 0x00) {
    if (buffer[4] === 0x66 && buffer[5] === 0x74 && buffer[6] === 0x79) return 'video/mp4';
  }
  if (buffer[0] === 0x1a && buffer[1] === 0x45 && buffer[2] === 0xdf && buffer[3] === 0xa3) return 'video/webm';
  if (buffer[0] === 0x25 && buffer[1] === 0x50 && buffer[2] === 0x44 && buffer[3] === 0x46) return 'application/pdf';
  return 'image/jpeg';
}

async function downloadFile(ctx, fileId) {
  const link = await ctx.telegram.getFileLink(fileId);
  const response = await axios.get(link.href, { responseType: 'arraybuffer' });
  return Buffer.from(response.data);
}

async function processMedia(ctx, replyTo) {
  const contents = [];
  let mediaInfo = '';

  if (!replyTo) return { contents, mediaInfo };

  // FOTO
  if (replyTo.photo) {
    const photo = replyTo.photo[replyTo.photo.length - 1];
    Logger.command(ctx.from?.id, ctx.from?.first_name, '[IA] Mídia: FOTO');
    const buffer = await downloadFile(ctx, photo.file_id);
    const mimeType = detectMimeType(buffer);
    contents.push({ inlineData: { data: buffer.toString('base64'), mimeType } });
    mediaInfo = '\n[📸 O usuário enviou uma foto]';
  }

  // FIGURINHA
  else if (replyTo.sticker) {
    Logger.command(ctx.from?.id, ctx.from?.first_name, `[IA] Mídia: FIGURINHA`);
    if (replyTo.sticker.is_animated || replyTo.sticker.is_video) {
      mediaInfo = '\n[🎭 Figurinha animada]';
    } else {
      let buffer = await downloadFile(ctx, replyTo.sticker.file_id);
      let mimeType = detectMimeType(buffer);
      if (mimeType === 'image/webp') {
        try {
          buffer = await sharp(buffer).jpeg().toBuffer();
          mimeType = 'image/jpeg';
        } catch (e) {}
      }
      contents.push({ inlineData: { data: buffer.toString('base64'), mimeType } });
      mediaInfo = '\n[🎭 Figurinha]';
    }
  }

  // VÍDEO
  else if (replyTo.video) {
    Logger.command(ctx.from?.id, ctx.from?.first_name, '[IA] Mídia: VÍDEO');
    if (replyTo.video.thumb?.file_id) {
      let buffer = await downloadFile(ctx, replyTo.video.thumb.file_id);
      let mimeType = detectMimeType(buffer);
      if (mimeType === 'image/webp') buffer = await sharp(buffer).jpeg().toBuffer();
      contents.push({ inlineData: { data: buffer.toString('base64'), mimeType: 'image/jpeg' } });
      mediaInfo = `\n[🎬 Vídeo (${replyTo.video.duration || '?'}s)]`;
    } else {
      mediaInfo = '\n[🎬 Vídeo (sem thumbnail)]';
    }
  }

  // ÁUDIO
  else if (replyTo.audio || replyTo.voice) {
    Logger.command(ctx.from?.id, ctx.from?.first_name, '[IA] Mídia: ÁUDIO');
    const audioFile = replyTo.audio || replyTo.voice;
    const buffer = await downloadFile(ctx, audioFile.file_id);
    const mimeType = audioFile.mime_type || (replyTo.voice ? 'audio/ogg' : 'audio/mpeg');
    contents.push({ inlineData: { data: buffer.toString('base64'), mimeType } });
    mediaInfo = `\n[🎵 ${replyTo.audio ? 'Áudio' : 'Voz'}]`;
  }

  // DOCUMENTO IMAGEM
  else if (replyTo.document && replyTo.document.mime_type?.startsWith('image/')) {
    Logger.command(ctx.from?.id, ctx.from?.first_name, '[IA] Mídia: DOCUMENTO IMAGEM');
    let buffer = await downloadFile(ctx, replyTo.document.file_id);
    const mimeType = detectMimeType(buffer);
    if (mimeType === 'image/webp') buffer = await sharp(buffer).jpeg().toBuffer();
    contents.push({ inlineData: { data: buffer.toString('base64'), mimeType: replyTo.document.mime_type } });
    mediaInfo = `\n[📄 Documento: ${replyTo.document.file_name || ''}]`;
  }

  // TEXTO
  else if (replyTo.text || replyTo.caption) {
    const repliedText = replyTo.text || replyTo.caption || '';
    mediaInfo = `\n\nContexto: "${repliedText.slice(0, 500)}"`;
  }

  // OUTROS
  else if (contents.length === 0 && replyTo) {
    if (replyTo.animation) mediaInfo = '\n[🎞️ GIF]';
    else if (replyTo.poll) mediaInfo = `\n[📊 Enquete: "${replyTo.poll.question || ''}"]`;
    else if (replyTo.location) mediaInfo = '\n[📍 Localização]';
    else if (replyTo.contact) mediaInfo = `\n[👤 Contato: ${replyTo.contact.first_name || ''}]`;
  }

  return { contents, mediaInfo };
}

// ========== HANDLER PRINCIPAL ==========

async function iaHandler(ctx) {
  // Obtém o texto do usuário - funciona tanto de /ia command quanto de hears/text triggers
  let query = (ctx.payload || '').trim();
  const replyTo = ctx.message.reply_to_message;

  // Se veio de trigger não-comando (hears/on text), extrai o texto sem o trigger word
  if (!query && ctx.message?.text) {
    query = ctx.message.text
      .replace(/^\/ia@?\w*\s*/i, '')  // Remove /ia@nomeDoBot
      .replace(/^ia[\s,:;]?\s*/i, '')     // Remove "ia" do início
      .replace(/^rambot[\s,:;]?\s*/i, '')  // Remove "rambot" do início
      .replace(/^ram[\s,:;]?\s*/i, '')     // Remove "ram" do início
      .trim();
  }

  // Se não tem pergunta nem mídia
  if (!query && !replyTo) {
    return ctx.replyWithMarkdown(
      '🤖 *Como usar a IA:*\n\n' +
      '• Faça uma pergunta direta: `/ia O que é JavaScript?`\n' +
      '• Ou responda a uma mensagem minha e pergunte\n' +
      '• Ou só fale `ia` mais a pergunta\n\n' +
      '💡 *Dica:* Responda fotos, figurinhas, vídeos e áudios com perguntas!'
    );
  }

  // Verifica API key
  if (!config.geminiKey) {
    return ctx.replyWithMarkdown(
      '❌ *GEMINI_API_KEY não configurada!*\n\n' +
      'Peça ao dono para configurar no arquivo `.env`:\n' +
      '`GEMINI_API_KEY=sua_chave_aqui`\n\n' +
      '🔑 Crie uma grátis em: aistudio.google.com'
    );
  }

  // Mostra "digitando"
  await ctx.replyWithChatAction('typing');

  try {
    // ===== RESPONDE SEMPRE NO MESMO CHAT =====
    async function sendResponse(text) {
      if (!text) {
        await ctx.reply('🤖 Desculpe, não consegui gerar uma resposta. Tente reformular.');
        return;
      }

      // Divide texto longo em partes (limite Telegram 4096 chars)
      const parts = [];
      if (text.length > 4000) {
        let remaining = text;
        while (remaining.length > 0) {
          let end = 4000;
          const lb = remaining.lastIndexOf('\n\n', 4000);
          const lp = remaining.lastIndexOf('. ', 4000);
          if (lb > 500) end = lb;
          else if (lp > 500) end = lp + 1;
          parts.push(remaining.slice(0, end));
          remaining = remaining.slice(end).trim();
        }
      } else {
        parts.push(text);
      }

      // Envia todas as partes no mesmo chat
      for (const p of parts) {
        await ctx.reply(p);
      }
    }

    // Processa mídia se houver
    const { contents: midiaContents, mediaInfo } = await processMedia(ctx, replyTo);

    // Delega pro orquestrador do agente
    const text = await processAgent(ctx, query, midiaContents, mediaInfo);

    await sendResponse(text);

  } catch (err) {
    if (err.message === 'COOLDOWN') {
      return ctx.reply('⏳ Aguarde 3 segundos entre perguntas.');
    }

    Logger.warn(`[IA] Erro: ${err.message.slice(0, 80)}`);

    if (err.message?.includes('API_KEY_INVALID') || err.message?.includes('API key not valid')) {
      return ctx.reply('❌ *Chave API inválida!*\n\nA GEMINI_API_KEY configurada não é válida.\n🔑 Crie uma nova em: aistudio.google.com');
    }
    if (err.message?.includes('quota') || err.message?.includes('rate limit') || err.message?.includes('429')) {
      return ctx.reply('⏳ *Muitas requisições!*\n\nA cota da API foi excedida. Aguarde alguns minutos.');
    }
    if (err.message?.includes('SAFETY')) {
      return ctx.reply('⚠️ Não posso responder a essa pergunta por questões de segurança.');
    }

    return ctx.reply('❌ Erro ao consultar a IA. Tente novamente mais tarde.');
  }
}

module.exports = { iaHandler };
