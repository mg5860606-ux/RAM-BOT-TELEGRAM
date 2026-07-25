/**
 * 💾 RAM TELEGRAM - MEMÓRIA DO AGENTE
 * Gerencia histórico de conversas com persistência em JSON
 * Cada chat tem seu próprio histórico (até N mensagens)
 */

const { loadJSON, saveJSON } = require('../utils/helpers');

const DATA_PATH = 'src/data/ia_memory.json';
const MAX_HISTORY = 10; // Máximo de trocas por chat

function loadMemory() {
  return loadJSON(DATA_PATH, { conversations: {} });
}

function saveMemory(data) {
  return saveJSON(DATA_PATH, data);
}

/**
 * Retorna o histórico de um chat específico
 */
function getHistory(chatId) {
  const data = loadMemory();
  const key = chatId.toString();
  return data.conversations[key] || [];
}

/**
 * Adiciona uma troca ao histórico
 * @param {number|string} chatId - ID do chat
 * @param {string} role - 'user' ou 'assistant'
 * @param {string} text - Texto da mensagem
 * @param {object} meta - Metadados opcionais (nome do usuário, etc.)
 */
function addExchange(chatId, role, text, meta = {}) {
  const data = loadMemory();
  const key = chatId.toString();

  if (!data.conversations[key]) {
    data.conversations[key] = [];
  }

  data.conversations[key].push({
    role,
    text,
    timestamp: Date.now(),
    ...meta,
  });

  // Limita o histórico
  if (data.conversations[key].length > MAX_HISTORY) {
    data.conversations[key] = data.conversations[key].slice(-MAX_HISTORY);
  }

  saveMemory(data);
}

/**
 * Limpa o histórico de um chat
 */
function clearHistory(chatId) {
  const data = loadMemory();
  const key = chatId.toString();
  delete data.conversations[key];
  saveMemory(data);
}

/**
 * Formata o histórico como texto para o prompt
 */
function formatHistory(chatId, userName = 'Usuário') {
  const history = getHistory(chatId);
  if (history.length === 0) return '';

  let text = '\n\n## HISTÓRICO RECENTE DA CONVERSA\n\n';
  for (const entry of history) {
    if (entry.role === 'user') {
      text += `${userName}: "${entry.text}"\n`;
    } else {
      text += `Você: "${entry.text.slice(0, 200)}"\n`;
    }
  }
  return text;
}

/**
 * Retorna estatísticas da memória
 */
function getStats() {
  const data = loadMemory();
  const chats = Object.keys(data.conversations);
  let totalMsgs = 0;
  for (const c of chats) {
    totalMsgs += data.conversations[c].length;
  }
  return { chats: chats.length, mensagens: totalMsgs };
}

module.exports = {
  getHistory,
  addExchange,
  clearHistory,
  formatHistory,
  getStats,
};
