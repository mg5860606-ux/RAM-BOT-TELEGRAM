/**
 * 📝 RAM TELEGRAM - RASTREADOR DE MENSAGENS
 * Salva IDs de mensagens que o bot vê para poder deletar depois
 * Usado pelo comando /limpar
 */

const { loadJSON, saveJSON } = require('./helpers');

const DATA_PATH = 'src/data/mensagens.json';
const MAX_POR_CHAT = 500; // Máximo de IDs salvos por chat

function loadData() {
  return loadJSON(DATA_PATH, { chats: {} });
}

function saveData(data) {
  return saveJSON(DATA_PATH, data);
}

/**
 * Adiciona um message_id ao rastreador
 */
function trackMessage(chatId, messageId) {
  if (!chatId || !messageId) return;
  const data = loadData();
  const key = chatId.toString();

  if (!data.chats[key]) {
    data.chats[key] = [];
  }

  // Só adiciona se já não existir
  if (!data.chats[key].includes(messageId)) {
    data.chats[key].push(messageId);

    // Limita o tamanho
    if (data.chats[key].length > MAX_POR_CHAT) {
      data.chats[key] = data.chats[key].slice(-MAX_POR_CHAT);
    }

    saveData(data);
  }
}

/**
 * Adiciona múltiplos message_ids de uma vez
 */
function trackMessages(chatId, ids) {
  if (!chatId || !ids || ids.length === 0) return;
  const data = loadData();
  const key = chatId.toString();

  if (!data.chats[key]) {
    data.chats[key] = [];
  }

  for (const id of ids) {
    if (!data.chats[key].includes(id)) {
      data.chats[key].push(id);
    }
  }

  if (data.chats[key].length > MAX_POR_CHAT) {
    data.chats[key] = data.chats[key].slice(-MAX_POR_CHAT);
  }

  saveData(data);
}

/**
 * Retorna todos os IDs salvos de um chat
 */
function getTrackedIds(chatId) {
  const data = loadData();
  const key = chatId.toString();
  return data.chats[key] || [];
}

/**
 * Remove IDs que já foram deletados
 */
function clearTrackedIds(chatId) {
  const data = loadData();
  const key = chatId.toString();
  data.chats[key] = [];
  saveData(data);
}

/**
 * Remove IDs específicos do rastreamento
 */
function removeTrackedIds(chatId, ids) {
  if (!ids || ids.length === 0) return;
  const data = loadData();
  const key = chatId.toString();
  if (!data.chats[key]) return;

  const idSet = new Set(ids);
  data.chats[key] = data.chats[key].filter(id => !idSet.has(id));
  saveData(data);
}

module.exports = {
  trackMessage,
  trackMessages,
  getTrackedIds,
  clearTrackedIds,
  removeTrackedIds,
};
