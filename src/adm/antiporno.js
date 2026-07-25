/**
 * 🔞 RAM TELEGRAM - ANTI-PORNO
 * Detecta fotos, vídeos e figurinhas impróprias (Google Gemini AI)
 * /antiporno - toggle on/off
 * Usa Gemini 2.5 Flash - rápido, estável e multimodal
 * Precisa de GEMINI_API_KEY no .env (free em aistudio.google.com)
 */

const { GoogleGenerativeAI } = require('@google/generative-ai');
const axios = require('axios');
const config = require('../config');
const Logger = require('../middleware/logger');
const { loadJSON, saveJSON } = require('../utils/helpers');

const DATA_PATH = 'src/data/antiporno.json';

// Cache de grupos que ja avisamos sobre precisar ser admin
const warnedNoAdmin = new Set();

/**
 * Extrai o primeiro frame de um vídeo usando ffmpeg
 * Retorna buffer JPEG ou null se falhar
 */
function extractVideoFrame(videoBuffer) {
  try {
    const { execSync } = require('child_process');
    const os = require('os');
    const fs = require('fs');
    const path = require('path');

    // Testa se ffmpeg existe
    try {
      execSync('ffmpeg -version', { stdio: 'ignore', timeout: 3000 });
    } catch (e) {
      Logger.warn('[EXTRACT] ffmpeg nao encontrado');
      return null;
    }

    const tmpDir = os.tmpdir();
    const inputPath = path.join(tmpDir, `ap_input_${Date.now()}.webm`);
    const outputPath = path.join(tmpDir, `ap_frame_${Date.now()}.jpg`);

    fs.writeFileSync(inputPath, videoBuffer);

    // Extrai o primeiro frame como JPEG
    execSync(
      `ffmpeg -y -i "${inputPath}" -vframes 1 -q:v 2 "${outputPath}"`,
      { stdio: 'ignore', timeout: 10000 }
    );

    if (!fs.existsSync(outputPath)) {
      Logger.warn('[EXTRACT] ffmpeg nao gerou frame');
      fs.unlinkSync(inputPath);
      return null;
    }

    const frameBuffer = fs.readFileSync(outputPath);

    // Limpa arquivos temporários
    try { fs.unlinkSync(inputPath); } catch (e) {}
    try { fs.unlinkSync(outputPath); } catch (e) {}

    Logger.command(null, null, `[EXTRACT] Frame extraido: ${frameBuffer.length} bytes`);
    return frameBuffer;
  } catch (err) {
    Logger.warn(`[EXTRACT] Erro ao extrair frame: ${err.message}`);
    return null;
  }
}

/**
 * Verifica se uma imagem é NSFW usando Google Gemini Vision
 */
async function checkNSFW(imageBuffer, logPrefix) {
  try {
    if (!config.geminiKey) {
      Logger.warn(`${logPrefix} GEMINI_API_KEY não configurada!`);
      return { isNSFW: false, detalhes: 'Sem chave API' };
    }

    Logger.command(null, null, `${logPrefix} Iniciando Gemini...`);
    const genAI = new GoogleGenerativeAI(config.geminiKey);
    const model = genAI.getGenerativeModel({ model: 'models/gemini-2.5-flash' });

    const base64 = imageBuffer.toString('base64');
    Logger.command(null, null, `${logPrefix} Base64: ${(base64.length / 1024).toFixed(1)}KB`);

    let mimeType = 'image/jpeg';
    if (imageBuffer[0] === 0x89 && imageBuffer[1] === 0x50) mimeType = 'image/png';
    else if (imageBuffer[0] === 0x47 && imageBuffer[1] === 0x49) mimeType = 'image/gif';
    else if (imageBuffer[0] === 0x52 && imageBuffer[1] === 0x49) {
      // RIFF - pode ser WEBP ou AVI
      if (imageBuffer[8] === 0x57 && imageBuffer[9] === 0x45 && imageBuffer[10] === 0x42 && imageBuffer[11] === 0x50) mimeType = 'image/webp';
      else mimeType = 'video/avi';
    }
    // WEBM / Matroska
    else if (imageBuffer[0] === 0x1A && imageBuffer[1] === 0x45 && imageBuffer[2] === 0xDF && imageBuffer[3] === 0xA3) mimeType = 'video/webm';
    Logger.command(null, null, `${logPrefix} mimeType detectado: ${mimeType}`);

    const prompt = `
Analise esta imagem e responda APENAS com um JSON neste formato:
{
  "nsfw": true/false,
  "categoria": "porn|hentai|sexy|neutral|drawing",
  "confianca": 0.0-1.0,
  "motivo": "breve descrição do que foi detectado"
}

VOCÊ DEVE considerar NSFW (nsfw: true) se a imagem contiver:
- Pornografia, nudez ou genitália explícita
- Conteúdo sexualmente sugestivo (poses, roupas íntimas, atos sexuais)
- Hentai, ecchi, ou qualquer desenho/ilustração com conotação sexual
- Desenhos adultos de personagens femininas com roupas provocantes
- Violência extrema ou gore
- Figurinhas ou ilustrações com conteúdo adulto

VOCÊ DEVE considerar SFW (nsfw: false) se for:
- Imagem normal do dia a dia
- Pessoas vestidas normalmente
- Desenhos/fotos sem conteúdo adulto
- Memes, texto, paisagens, comidas
- Personagens de anime vestidos normalmente

IMPORTANTE: Seja rigoroso. Figurinhas e ilustrações com teor adulto TAMBÉM devem ser marcadas como nsfw.
`;

    Logger.command(null, null, `${logPrefix} Chamando Gemini API...`);
    const result = await model.generateContent([
      { text: prompt },
      { inlineData: { data: base64, mimeType } }
    ]);

    const text = result.response.text();
    Logger.command(null, null, `${logPrefix} Resposta Gemini: ${text.slice(0, 100)}`);

    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      Logger.warn(`${logPrefix} Resposta inesperada do Gemini: ${text.slice(0, 100)}`);
      return { isNSFW: false, detalhes: 'Resposta inválida' };
    }

    const parsed = JSON.parse(jsonMatch[0]);
    Logger.command(null, null, `${logPrefix} Resultado: nsfw=${parsed.nsfw}, categoria=${parsed.categoria}, confianca=${parsed.confianca}`);

    return {
      isNSFW: parsed.nsfw === true,
      detalhes: `${parsed.categoria || 'desconhecida'} (${((parsed.confianca || 0) * 100).toFixed(0)}%) - ${parsed.motivo || ''}`
    };
  } catch (err) {
    Logger.warn(`${logPrefix} Erro na API Gemini: ${err.message}`);
    if (err.stack) Logger.warn(`${logPrefix} Stack: ${err.stack.slice(0, 200)}`);
    
    // Se o Gemini BLOQUEOU a resposta (safety filter), é porque detectou NSFW
    if (err.message?.includes('blocked') || err.message?.includes('SAFETY') || err.message?.includes('OTHER')) {
      Logger.warn(`${logPrefix} Resposta BLOQUEADA pelo Gemini — tratando como NSFW!`);
      return { isNSFW: true, detalhes: 'Bloqueado pelo filtro de segurança do Gemini (conteúdo impróprio detectado)' };
    }
    
    return { isNSFW: false, detalhes: `Erro: ${err.message}` };
  }
}

async function deleteAndWarn(ctx, nome) {
  try {
    // Verifica se o bot é admin antes de tentar deletar
    const botMember = await ctx.getChatMember(ctx.botInfo.id);
    if (botMember.status !== 'administrator' && botMember.status !== 'creator') {
      if (!warnedNoAdmin.has(ctx.chat.id)) {
        warnedNoAdmin.add(ctx.chat.id);
        await ctx.reply('⚠️ *Preciso ser admin do grupo* para apagar conteúdo impróprio!');
      }
      return;
    }

    await ctx.deleteMessage();
    const warning = await ctx.reply(
      `🔞 *${nome}*, conteúdo impróprio não é permitido!`,
      { parse_mode: 'Markdown' }
    );
    setTimeout(async () => {
      try { await ctx.deleteMessage(warning.message_id); } catch (e) {}
    }, 5000);
  } catch (e) {
    if (e.description?.includes('not enough rights')) {
      if (!warnedNoAdmin.has(ctx.chat.id)) {
        warnedNoAdmin.add(ctx.chat.id);
        await ctx.reply('⚠️ *Preciso ser admin do grupo* para apagar conteúdo impróprio!');
      }
    } else {
      Logger.warn(`deleteAndWarn: erro ao deletar: ${e.message}`);
    }
  }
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
  if (!ctx.chat?.type?.includes('group')) {
    Logger.command(ctx.from?.id, ctx.from?.first_name, '[DEBUG-AP] Não é grupo, pulando');
    return next();
  }

  const enabled = isEnabled(ctx.chat.id);
  Logger.command(ctx.from?.id, ctx.from?.first_name, `[DEBUG-AP] Grupo: ${ctx.chat.id}, ativado: ${enabled}`);

  if (!enabled) return next();

  const hasMidia = ctx.message?.photo || ctx.message?.video || ctx.message?.sticker;
  Logger.command(ctx.from?.id, ctx.from?.first_name, `[DEBUG-AP] Tem midia: ${!!hasMidia}, type: ${ctx.message?.photo ? 'foto' : ctx.message?.video ? 'video' : ctx.message?.sticker ? 'sticker' : 'nenhuma'}`);

  if (!hasMidia) return next();

  const nome = ctx.from.first_name || 'Usuário';
  let fileId = null;
  let tipo = '';

  if (ctx.message.sticker) {
    Logger.command(ctx.from?.id, nome, `[DEBUG-AP] Sticker: animated=${ctx.message.sticker.is_animated}, video=${ctx.message.sticker.is_video}`);
    fileId = ctx.message.sticker.file_id;
    tipo = ctx.message.sticker.is_animated ? 'figurinha animada' : ctx.message.sticker.is_video ? 'figurinha video' : 'figurinha';
  } else if (ctx.message.video) {
    fileId = ctx.message.video.thumb?.file_id;
    tipo = 'vídeo';
    Logger.command(ctx.from?.id, nome, `[DEBUG-AP] Video thumb file_id: ${fileId ? fileId.slice(0,20)+'...' : 'NULL'}`);
  } else if (ctx.message.photo) {
    fileId = ctx.message.photo[ctx.message.photo.length - 1].file_id;
    tipo = 'foto';
    Logger.command(ctx.from?.id, nome, `[DEBUG-AP] Foto file_id: ${fileId.slice(0,20)}...`);
  }

  if (!fileId) {
    Logger.command(ctx.from?.id, nome, '[DEBUG-AP] fileId NULL, pulando');
    return next();
  }

  Logger.group(ctx.chat.id, ctx.chat.title, `Verificando ${tipo} de ${nome}...`);

  try {
    Logger.command(ctx.from?.id, nome, '[DEBUG-AP] Obtendo file link...');
    const link = await ctx.telegram.getFileLink(fileId);
    Logger.command(ctx.from?.id, nome, `[DEBUG-AP] Link: ${link.href.slice(0, 50)}...`);

    Logger.command(ctx.from?.id, nome, '[DEBUG-AP] Baixando imagem...');
    const response = await axios.get(link.href, { responseType: 'arraybuffer' });
    Logger.command(ctx.from?.id, nome, `[DEBUG-AP] Baixado: ${response.data.length} bytes`);

    let imageBuffer = Buffer.from(response.data);
    const logPrefix = `[DEBUG-AP ${ctx.chat.id}]`;

    // Se for vídeo (WEBM), tenta extrair um frame pro Gemini
    if (imageBuffer[0] === 0x1A && imageBuffer[1] === 0x45 && imageBuffer[2] === 0xDF && imageBuffer[3] === 0xA3) {
      Logger.command(ctx.from?.id, nome, '[DEBUG-AP] Midia video detectada, tentando extrair frame...');
      const frame = extractVideoFrame(imageBuffer);
      if (frame) {
        imageBuffer = frame;
        Logger.command(ctx.from?.id, nome, `[DEBUG-AP] Frame extraido com sucesso (${frame.length} bytes)`);
      } else {
        Logger.command(ctx.from?.id, nome, '[DEBUG-AP] Falha ao extrair frame, tentando video direto no Gemini...');
      }
    }

    Logger.command(ctx.from?.id, nome, '[DEBUG-AP] Verificando NSFW...');
    const result = await checkNSFW(imageBuffer, logPrefix);

    Logger.command(ctx.from?.id, nome, `[DEBUG-AP] Resultado: isNSFW=${result.isNSFW}, detalhes=${result.detalhes}`);

    if (result.isNSFW) {
      await deleteAndWarn(ctx, nome);
      Logger.group(ctx.chat.id, ctx.chat.title, `${tipo} NSFW bloqueado de ${nome} (${result.detalhes})`);
      return;
    }

    Logger.command(ctx.from?.id, nome, '[DEBUG-AP] Conteudo seguro, permitindo');
  } catch (e) {
    Logger.command(ctx.from?.id, nome, `[DEBUG-AP] ❌ ERRO: ${e.message}`);
    if (e.stack) Logger.command(ctx.from?.id, nome, `[DEBUG-AP] Stack: ${e.stack.slice(0, 200)}`);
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
  return ctx.reply('✅ Anti-porno ativado!');
}

module.exports = {
  antiPornoMiddleware,
  antiPornoHandler,
};
