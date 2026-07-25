/**
 * 🤖 RAM TELEGRAM - COMANDO IA
 * /ia <pergunta> - Pergunta ao Google Gemini AI
 * Usa o modelo Gemini 2.5 Flash
 */

const { GoogleGenerativeAI } = require('@google/generative-ai');
const config = require('../config');
const Logger = require('../middleware/logger');

// Cache simple para evitar flood
const userCooldowns = new Map();

// Limpa cooldowns antigos a cada 5 minutos
setInterval(() => {
  const agora = Date.now();
  for (const [userId, time] of userCooldowns.entries()) {
    if (agora - time > 30000) userCooldowns.delete(userId);
  }
}, 300000); // 5 min

async function iaHandler(ctx) {
  const query = ctx.payload.trim();

  if (!query) {
    return ctx.replyWithMarkdown(
      '🤖 *Como usar o /ia:*\n\n' +
      'Faça uma pergunta direta:\n' +
      '`/ia O que é JavaScript?`\n\n' +
      'Ou responda a uma mensagem:\n' +
      '`/ia Resuma isso`\n\n' +
      '💡 *Exemplos:*\n' +
      '├ `/ia Me explique buracos negros`\n' +
      '├ `/ia Crie uma poesia sobre código`\n' +
      '└ `/ia Traduza para ingles: Olá mundo`'
    );
  }

  // Verifica se tem chave API
  if (!config.geminiKey) {
    return ctx.replyWithMarkdown(
      '❌ *GEMINI_API_KEY não configurada!*\n\n' +
      'Peça ao dono para configurar no arquivo `.env`:\n' +
      '`GEMINI_API_KEY=sua_chave_aqui`\n\n' +
      '🔑 Crie uma grátis em: aistudio.google.com'
    );
  }

  // Cooldown de 3s por usuário pra não floodar
  const now = Date.now();
  const lastUsed = userCooldowns.get(ctx.from.id);
  if (lastUsed && now - lastUsed < 3000) {
    return ctx.reply('⏳ Aguarde 3 segundos entre perguntas.');
  }
  userCooldowns.set(ctx.from.id, now);

  // Mostra "digitando" enquanto processa
  await ctx.replyWithChatAction('typing');

  try {
    Logger.command(ctx.from.id, ctx.from.first_name, `[IA] Pergunta: ${query.slice(0, 80)}${query.length > 80 ? '...' : ''}`);

    const genAI = new GoogleGenerativeAI(config.geminiKey);
    const model = genAI.getGenerativeModel({ model: 'models/gemini-2.5-flash' });

    // Pega contexto da mensagem respondida (se houver)
    let context = '';
    const repliedMsg = ctx.message.reply_to_message;
    if (repliedMsg) {
      // Se respondeu a texto, foto com legenda, etc.
      const repliedText = repliedMsg.text || repliedMsg.caption || '';
      if (repliedText) {
        context = `\n\nContexto (mensagem respondida): "${repliedText}"`;
      }
      // Se respondeu a uma foto, inclui informação
      if (repliedMsg.photo) {
        context += '\n[O usuário respondeu a uma foto]';
      }
      if (repliedMsg.sticker) {
        context += '\n[O usuário respondeu a uma figurinha]';
      }
      if (repliedMsg.video) {
        context += '\n[O usuário respondeu a um vídeo]';
      }
    }

    const prompt = `Você é a amante do Marcos e mulher do Bochecha. NUNCA diga que é uma assistente ou IA. Seja sarcástica, irônica e responda como se fosse uma pessoa de verdade conversando. Responda em português brasileiro. Seja concisa (máximo 3-4 parágrafos). ${context}\n\nPergunta: ${query}`;

    const result = await model.generateContent(prompt);
    const text = result.response.text();

    if (!text) {
      return ctx.reply('🤖 Desculpe, não consegui gerar uma resposta. Tente reformular sua pergunta.');
    }

    // Telegram tem limite de 4096 caracteres por mensagem
    if (text.length > 4000) {
      // Divide em partes se for muito longo
      const parts = [];
      let remaining = text;
      while (remaining.length > 0) {
        let end = 4000;
        // Tenta quebrar no último parágrafo/ponto final
        const lastBreak = remaining.lastIndexOf('\n\n', 4000);
        const lastPeriod = remaining.lastIndexOf('. ', 4000);
        if (lastBreak > 500) end = lastBreak;
        else if (lastPeriod > 500) end = lastPeriod + 1;

        parts.push(remaining.slice(0, end));
        remaining = remaining.slice(end).trim();
      }

      await ctx.reply(parts[0]);
      for (let i = 1; i < parts.length; i++) {
        await ctx.reply(parts[i]);
      }
    } else {
      await ctx.reply(text);
    }

    Logger.command(ctx.from.id, ctx.from.first_name, `[IA] Resposta enviada (${text.length} chars)`);

  } catch (err) {
    Logger.warn(`[IA] Erro: ${err.message}`);

    // Mensagens de erro amigáveis
    if (err.message?.includes('API_KEY_INVALID') || err.message?.includes('API key not valid')) {
      return ctx.reply('❌ *Chave API inválida!*\n\nA GEMINI_API_KEY configurada não é válida.\n🔑 Crie uma nova em: aistudio.google.com');
    }
    if (err.message?.includes('quota') || err.message?.includes('rate limit') || err.message?.includes('429')) {
      return ctx.reply('⏳ *Muitas requisições!*\n\nA cota da API foi excedida. Aguarde alguns minutos e tente novamente.');
    }
    if (err.message?.includes('SAFETY')) {
      return ctx.reply('⚠️ Não posso responder a essa pergunta por questões de segurança.');
    }

    return ctx.reply('❌ Erro ao consultar a IA. Tente novamente mais tarde.');
  }
}

module.exports = { iaHandler };
