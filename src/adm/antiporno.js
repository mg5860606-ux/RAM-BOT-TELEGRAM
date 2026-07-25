/**
 * 🔞 RAM TELEGRAM - ANTI-PORNO
 * Detecta fotos, vídeos e figurinhas impróprias (Google Gemini AI)
 * /antiporno - toggle on/off
 * Usa a mesma IA do corvo-bot-ia: gemini-1.5-flash
 * Precisa de GEMINI_API_KEY no .env (free em aistudio.google.com)
 */

const { GoogleGenerativeAI } = require('@google/generative-ai');
const axios = require('axios');
const config = require('../config');
const Logger = require('../middleware/logger');
const { loadJSON, saveJSON } = require('../utils/helpers');

const DATA_PATH = 'src/data/antiporno.json';

/**
 * Verifica se uma imagem é NSFW usando Google Gemini Vision
 * @param {Buffer} imageBuffer
 * @returns {Promise<{isNSFW: boolean, detalhes: string}>}
 */
async function checkNSFW(imageBuffer) {
  try {
    if (!config.geminiKey) {
      Logger.warn('GEMINI_API_KEY não configurada! Crie uma chave grátis em aistudio.google.com');
      return { isNSFW: false, detalhes: 'Sem chave API' };
    }

    const genAI = new GoogleGenerativeAI(config.geminiKey);
    const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });

    // Converte buffer para base64
    const base64 = imageBuffer.toString('base64');
    // Detecta mimeType correto pelos bytes do buffer
    let mimeType = 'image/jpeg';
    if (imageBuffer[0] === 0x89 && imageBuffer[1] === 0x50) mimeType = 'image/png';
    else if (imageBuffer[0] === 0x47 && imageBuffer[1] === 0x49) mimeType = 'image/gif';
    else if (imageBuffer[0] === 0x52 && imageBuffer[1] === 0x49) mimeType = 'image/webp';

    const prompt = `
Analise esta imagem e responda APENAS com um JSON neste formato:
{
  "nsfw": true/false,
  "categoria": "porn|hentai|sexy|neutral|drawing",
  "confianca": 0.0-1.0,
  "motivo": "breve descrição do que foi detectado"
}

Considere NSFW (nsfw: true) se a imagem contiver:
- Pornografia ou nudez explícita
- Conteúdo sexualmente sugestivo
- Hentai ou desenhos adultos
- Violência extrema ou gore

Considere SFW (nsfw: false) se for:
- Imagem normal do dia a dia
- Pessoas vestidas normalmente
- Desenhos/fotos sem conteúdo adulto
- Memes, texto, paisagens, comidas, etc.
`;

    const result = await model.generateContent([
      { text: prompt },
      { inlineData: { data: base64, mimeType } }
    ]);

    const text = result.response.text();

    // Extrai JSON da resposta
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      Logger.warn(`Resposta inesperada do Gemini: ${text.slice(0, 100)}`);
      return { isNSFW: false, detalhes: 'Resposta inválida' };
    }

    const parsed = JSON.parse(jsonMatch[0]);

    return {
      isNSFW: parsed.nsfw === true,
      detalhes: `${parsed.categoria || 'desconhecida'} (${((parsed.confianca || 0) * 100).toFixed(0)}%) - ${parsed.motivo || ''}`
    };
  } catch (err) {
    Logger.warn(`Erro na API Gemini: ${err.message}`);
    return { isNSFW: false, detalhes: `Erro: ${err.message}` };
  }
}

async function deleteAndWarn(ctx, nome) {
  try { await ctx.deleteMessage(); } catch (e) {}
  const warning = await ctx.reply(
    `🔞 *${nome}*, conteúdo impróprio não é permitido!`,
    { parse_mode: 'Markdown' }
  );
  setTimeout(async () => {
    try { await ctx.deleteMessage(warning.message_id); } catch (e) {}
  }, 5000);
}

function loadData() {
  return loadJSON(DATA_PATH, { enabledGroups: [] });
}
function saveData(data) {
  return saveJSON(DATA_PATH, data);
}
function isEnabled(chatId) {
  return loadData().enabledGroups.includes(chatId);
}

async function antiPornoMiddleware(ctx, next) {
  if (!ctx.chat?.type?.includes('group') || !isEnabled(ctx.chat.id)) {
    return next();
  }

  const hasMidia = ctx.message?.photo || ctx.message?.video || ctx.message?.sticker;
  if (!hasMidia) return next();

  // Anti-porno afeta todo mundo, inclusive admins

  const nome = ctx.from.first_name || 'Usuário';
  let fileId = null;
  let tipo = '';

  if (ctx.message.sticker) {
    fileId = ctx.message.sticker.file_id;
    tipo = 'figurinha';
  } else if (ctx.message.video) {
    fileId = ctx.message.video.thumb?.file_id;
    tipo = 'vídeo';
  } else if (ctx.message.photo) {
    fileId = ctx.message.photo[ctx.message.photo.length - 1].file_id;
    tipo = 'foto';
  }

  if (!fileId) return next();

  Logger.group(ctx.chat.id, ctx.chat.title, `Verificando ${tipo} de ${nome}...`);

  try {
    const link = await ctx.telegram.getFileLink(fileId);
    const response = await axios.get(link.href, { responseType: 'arraybuffer' });
    const imageBuffer = Buffer.from(response.data);

    const result = await checkNSFW(imageBuffer);

    if (result.isNSFW) {
      await deleteAndWarn(ctx, nome);
      Logger.group(ctx.chat.id, ctx.chat.title, `${tipo} NSFW bloqueado de ${nome} (${result.detalhes})`);
      return;
    }
  } catch (e) {
    Logger.warn(`Erro no anti-porno: ${e.message}`);
  }

  return next();
}

async function antiPornoHandler(ctx) {
  if (!ctx.chat?.type?.includes('group')) {
    return ctx.reply('❌ Este comando só funciona em grupos!');
  }

  try {
    const admins = await ctx.getChatAdministrators();
    const isAdmin = admins.some(a => a.user.id === ctx.from.id);
    if (!isAdmin && ctx.from.id !== config.ownerId) {
      return ctx.reply('❌ Apenas administradores do grupo podem usar este comando!');
    }
  } catch (e) {
    return ctx.reply('❌ Erro ao verificar permissões.');
  }

  if (!config.geminiKey) {
    return ctx.replyWithMarkdown(
      '❌ *GEMINI_API_KEY não configurada!*\n\n' +
      '1️⃣ Crie uma chave grátis em aistudio.google.com\n' +
      '2️⃣ Copie sua API key\n' +
      '3️⃣ Adicione no arquivo .env:\n' +
      '`GEMINI_API_KEY=sua_chave_aqui`\n\n' +
      '💡 É a *mesma chave* que o corvo-bot-ia usa!'
    );
  }

  const ativo = isEnabled(ctx.chat.id);

  if (ativo) {
    const data = loadData();
    data.enabledGroups = data.enabledGroups.filter(id => id !== ctx.chat.id);
    saveData(data);
    return ctx.reply('❌ *Anti-porno desativado.*', { parse_mode: 'Markdown' });
  }

  const data = loadData();
  data.enabledGroups.push(ctx.chat.id);
  saveData(data);
  Logger.group(ctx.chat.id, ctx.chat.title, 'Anti-porno ATIVADO');
  return ctx.reply(
    '✅ *Anti-porno ativado!* Usando Google Gemini AI para detectar conteúdo impróprio.',
    { parse_mode: 'Markdown' }
  );
}

module.exports = {
  antiPornoMiddleware,
  antiPornoHandler,
};
