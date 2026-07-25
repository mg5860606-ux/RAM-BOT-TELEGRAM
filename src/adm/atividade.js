/**
 * 📊 RAM TELEGRAM - ATIVIDADE DOS USUARIOS
 * Rastreia mensagens, comandos, figurinhas, fotos, videos, audios e docs
 */

const { loadJSON, saveJSON } = require('../utils/helpers');

const DATA_PATH = 'src/data/atividade.json';

/**
 * Carrega dados de atividade
 */
function loadData() {
  return loadJSON(DATA_PATH, { grupos: {} });
}

/**
 * Salva dados
 */
function saveData(data) {
  return saveJSON(DATA_PATH, data);
}

/**
 * Garante que o grupo existe nos dados
 */
function ensureGroup(data, chatId) {
  if (!data.grupos[chatId]) {
    data.grupos[chatId] = { numbers: {} };
  }
  return data;
}

/**
 * Garante que o usuario existe no grupo
 */
function ensureUser(data, chatId, userId, userInfo) {
  ensureGroup(data, chatId);
  if (!data.grupos[chatId].numbers[userId]) {
    data.grupos[chatId].numbers[userId] = {
      id: userId,
      nome: userInfo?.first_name || 'Desconhecido',
      username: userInfo?.username || '',
      messages: 0,
      cmd_messages: 0,
      figus: 0,
      imagens: 0,
      videos: 0,
      audios: 0,
      documentos: 0,
      aparelho: 'Telegram',
      ultima_atividade: Date.now(),
    };
  }
  return data;
}

/**
 * Registra uma mensagem/texto
 */
function addMessage(chatId, userId, userInfo) {
  const data = loadData();
  ensureUser(data, chatId, userId, userInfo);
  data.grupos[chatId].numbers[userId].messages++;
  data.grupos[chatId].numbers[userId].ultima_atividade = Date.now();
  data.grupos[chatId].numbers[userId].nome = userInfo?.first_name || data.grupos[chatId].numbers[userId].nome;
  data.grupos[chatId].numbers[userId].username = userInfo?.username || data.grupos[chatId].numbers[userId].username;
  saveData(data);
}

/**
 * Registra um comando
 */
function addCommand(chatId, userId, userInfo) {
  const data = loadData();
  ensureUser(data, chatId, userId, userInfo);
  data.grupos[chatId].numbers[userId].cmd_messages++;
  data.grupos[chatId].numbers[userId].ultima_atividade = Date.now();
  data.grupos[chatId].numbers[userId].nome = userInfo?.first_name || data.grupos[chatId].numbers[userId].nome;
  data.grupos[chatId].numbers[userId].username = userInfo?.username || data.grupos[chatId].numbers[userId].username;
  saveData(data);
}

/**
 * Registra uma figurinha
 */
function addSticker(chatId, userId, userInfo) {
  const data = loadData();
  ensureUser(data, chatId, userId, userInfo);
  data.grupos[chatId].numbers[userId].figus++;
  data.grupos[chatId].numbers[userId].ultima_atividade = Date.now();
  data.grupos[chatId].numbers[userId].nome = userInfo?.first_name || data.grupos[chatId].numbers[userId].nome;
  data.grupos[chatId].numbers[userId].username = userInfo?.username || data.grupos[chatId].numbers[userId].username;
  saveData(data);
}

/**
 * Registra uma foto
 */
function addImage(chatId, userId, userInfo) {
  const data = loadData();
  ensureUser(data, chatId, userId, userInfo);
  data.grupos[chatId].numbers[userId].imagens++;
  data.grupos[chatId].numbers[userId].ultima_atividade = Date.now();
  data.grupos[chatId].numbers[userId].nome = userInfo?.first_name || data.grupos[chatId].numbers[userId].nome;
  data.grupos[chatId].numbers[userId].username = userInfo?.username || data.grupos[chatId].numbers[userId].username;
  saveData(data);
}

/**
 * Registra um video
 */
function addVideo(chatId, userId, userInfo) {
  const data = loadData();
  ensureUser(data, chatId, userId, userInfo);
  data.grupos[chatId].numbers[userId].videos++;
  data.grupos[chatId].numbers[userId].ultima_atividade = Date.now();
  data.grupos[chatId].numbers[userId].nome = userInfo?.first_name || data.grupos[chatId].numbers[userId].nome;
  data.grupos[chatId].numbers[userId].username = userInfo?.username || data.grupos[chatId].numbers[userId].username;
  saveData(data);
}

/**
 * Registra um audio
 */
function addAudio(chatId, userId, userInfo) {
  const data = loadData();
  ensureUser(data, chatId, userId, userInfo);
  data.grupos[chatId].numbers[userId].audios++;
  data.grupos[chatId].numbers[userId].ultima_atividade = Date.now();
  data.grupos[chatId].numbers[userId].nome = userInfo?.first_name || data.grupos[chatId].numbers[userId].nome;
  data.grupos[chatId].numbers[userId].username = userInfo?.username || data.grupos[chatId].numbers[userId].username;
  saveData(data);
}

/**
 * Registra um documento
 */
function addDocument(chatId, userId, userInfo) {
  const data = loadData();
  ensureUser(data, chatId, userId, userInfo);
  data.grupos[chatId].numbers[userId].documentos++;
  data.grupos[chatId].numbers[userId].ultima_atividade = Date.now();
  data.grupos[chatId].numbers[userId].nome = userInfo?.first_name || data.grupos[chatId].numbers[userId].nome;
  data.grupos[chatId].numbers[userId].username = userInfo?.username || data.grupos[chatId].numbers[userId].username;
  saveData(data);
}

/**
 * Retorna o ranking de atividade de um grupo (top N)
 */
function getRanking(chatId, limit = 5) {
  const data = loadData();
  if (!data.grupos[chatId]) return [];

  const users = Object.values(data.grupos[chatId].numbers);

  // Calcula pontuacao total (mensagens + comandos + figurinhas)
  const sorted = users
    .map(u => ({
      ...u,
      total: (u.messages || 0) + (u.cmd_messages || 0) + (u.figus || 0),
    }))
    .sort((a, b) => b.total - a.total);

  return sorted.slice(0, Math.min(limit, sorted.length));
}

module.exports = {
  addMessage,
  addCommand,
  addSticker,
  addImage,
  addVideo,
  addAudio,
  addDocument,
  getRanking,
};