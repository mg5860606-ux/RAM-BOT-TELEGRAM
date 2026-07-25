/**
 * 🧠 RAM TELEGRAM - ORQUESTRADOR DO AGENTE
 * Coordena: memória, contexto, ferramentas e engine
 * Ponto central para todas as interações com a IA
 */

const { GoogleGenerativeAI } = require('@google/generative-ai');
const fs = require('fs');
const path = require('path');
const config = require('../config');
const Logger = require('../middleware/logger');
const { TOOLS } = require('./tools');
const { processWithTools } = require('./engine');
const { gatherContext, formatContext } = require('./context');
const { addExchange, formatHistory, clearHistory, getStats } = require('./memory');
const { addMemory, searchMemories, formatMemoriesForPrompt, getStats: vectorStats } = require('./memory_vector');
const { formatLessons } = require('./feedback');
const { iniciar: iniciarScheduler, getStats: schedulerStats, listar: listarTasks } = require('./scheduler');

const userCooldowns = new Map();
const cooldownInterval = setInterval(() => {
  const agora = Date.now();
  for (const [uid, time] of userCooldowns.entries()) {
    if (agora - time > 30000) userCooldowns.delete(uid);
  }
}, 300000);

// Carrega system prompt uma vez
const SYSTEM_PROMPT = (() => {
  try {
    const fp = path.join(__dirname, 'system.md');
    let c = fs.readFileSync(fp, 'utf-8').trim()
      .replace(/>\s*[\s\S]*$/, '')
      .replace(/^# [^\n]*\n\n?/, '')
      .trim();
    return c;
  } catch (err) {
    Logger.warn(`[AGENT] Erro ao carregar system.md: ${err.message}`);
    return 'Você é a amante do Marcos e mulher do Bochecha. Responda em português brasileiro, seja sarcástica e concisa.';
  }
})();

/**
 * Cria o modelo Gemini configurado com ferramentas
 */
function createModel(genAI) {
  return genAI.getGenerativeModel({
    model: 'models/gemini-2.5-flash',
    tools: [TOOLS],
  });
}

/**
 * Verifica cooldown do usuário
 */
function checkCooldown(userId) {
  const now = Date.now();
  const last = userCooldowns.get(userId);
  if (last && now - last < 3000) return false;
  userCooldowns.set(userId, now);
  return true;
}

/**
 * Processa uma requisição completa do agente
 *
 * @param {object} ctx - Contexto do Telegraf
 * @param {string} query - Texto da pergunta
 * @param {Array} midiaContents - Conteúdos de mídia (inlineData)
 * @param {string} mediaInfo - Descrição textual da mídia
 * @returns {string} - Resposta final
 */
async function processAgent(ctx, query, midiaContents = [], mediaInfo = '') {
  const chatId = ctx.chat?.id;
  const userId = ctx.from?.id;
  const userName = ctx.from?.first_name || 'Usuário';

  // Cooldown
  if (!checkCooldown(userId)) {
    throw new Error('COOLDOWN');
  }

  Logger.command(userId, userName, `[AGENT] Processando: ${query.slice(0, 60)}...`);

  // 1. Cria modelo Gemini
  const genAI = new GoogleGenerativeAI(config.geminiKey);
  const model = createModel(genAI);

  // 2. Coleta contexto
  const context = await gatherContext(ctx);
  const contextText = formatContext(context);

  // 3. Pega histórico da conversa
  const historyText = formatHistory(chatId, userName);

  // 4. Pega lições aprendidas (feedback de correções anteriores)
  const lessonsText = formatLessons(query);

  // 5. Busca memórias VETORIAIS relevantes (RAG)
  let vectorMemoriesText = '';
  try {
    const vectorMemories = await searchMemories(query || mediaInfo, chatId, 5);
    if (vectorMemories.length > 0) {
      vectorMemoriesText = formatMemoriesForPrompt(vectorMemories);
      Logger.command(userId, userName, `[VECTOR] ${vectorMemories.length} memoria(s) relevante(s) encontrada(s)`);
    }
  } catch (e) {
    Logger.warn(`[VECTOR] Erro na busca: ${e.message}`);
  }

  // 6. Informa ações agendadas pendentes
  let schedulerText = '';
  try {
    const tasks = listarTasks(chatId);
    if (tasks.length > 0) {
      schedulerText = `\n⏰ *Você tem ${tasks.length} lembrete(s) agendado(s) neste chat.`;
    }
  } catch (e) {}

  // 7. Monta o prompt final
  const pergunta = query || 'Analise esta mídia e me diga o que você vê/ouve. Descreva em detalhes.';
  const fullPrompt = `${SYSTEM_PROMPT}\n${contextText}${historyText}${lessonsText}${vectorMemoriesText}${schedulerText}${mediaInfo}\n\nPergunta: ${pergunta}`;

  // 5. Monta os contents para o Gemini
  const contents = [{ text: fullPrompt }, ...midiaContents];

  Logger.command(userId, userName, `[AGENT] Enviando p/ Gemini (${contents.length} parte(s))`);

  // 6. Processa com function calling
  const resposta = await processWithTools(ctx, model, contents);

  // 8. Salva no histórico e na memória vetorial
  if (query) {
    addExchange(chatId, 'user', query, { nome: userName });
    // Memória vetorial (async, não espera)
    addMemory(chatId, query, 'user_query', { userName, userId }).catch(() => {});
  }
  if (resposta) {
    addExchange(chatId, 'assistant', resposta.slice(0, 500));
    // Memória vetorial da resposta (async)
    addMemory(chatId, resposta.slice(0, 500), 'response', { userName: 'RamBot' }).catch(() => {});
  }

  return resposta;
}

/**
 * Reinicia o histórico de um chat
 */
function resetMemory(chatId) {
  clearHistory(chatId);
}

/**
 * Retorna stats do agente
 */
function getAgentStats() {
  return {
    memoria: getStats(),
    ferramentas: TOOLS.functionDeclarations.length,
    prompt_size: SYSTEM_PROMPT.length,
    scheduler: schedulerStats(),
  };
}

/**
 * Inicializa o agendador com o bot
 */
function initScheduler(bot) {
  iniciarScheduler(bot);
}

module.exports = {
  processAgent,
  resetMemory,
  getAgentStats,
  checkCooldown,
  initScheduler,
};
