/**
 * 🧠 RAM TELEGRAM - MEMÓRIA VETORIAL (RAG)
 * Memória persistente com busca semântica usando embeddings do Gemini
 * 
 * Como funciona:
 * 1. Cada conversa é convertida em um vetor (embedding) via Gemini API
 * 2. Os vetores são salvos em JSON
 * 3. Quando o usuário pergunta algo, a pergunta é convertida em vetor
 * 4. Busca os vetores mais similares (cosine similarity)
 * 5. Injeta as memórias relevantes no prompt do Gemini
 */

const { loadJSON, saveJSON } = require('../utils/helpers');
const Logger = require('../middleware/logger');

const DATA_PATH = 'src/data/ia_vector_memory.json';
const MAX_MEMORIES_PER_CHAT = 50; // Máximo de memórias por chat
const MAX_RESULTS = 5; // Máximo de resultados na busca
const MIN_SIMILARITY = 0.3; // Similaridade mínima pra considerar relevante

// Cache de embeddings em memória (pra não precisar regerar)
const embedCache = new Map();
const CACHE_TTL = 3600000; // 1 hora

/**
 * Gera embedding via Gemini API
 * @param {string} text - Texto para gerar embedding
 * @returns {Promise<number[]>} - Vetor de 768 dimensões
 */
async function generateEmbedding(text) {
  if (!text || text.trim().length < 3) return null;

  const cacheKey = text.slice(0, 200).toLowerCase().trim();

  // Verifica cache
  const cached = embedCache.get(cacheKey);
  if (cached && Date.now() - cached.time < CACHE_TTL) {
    return cached.vector;
  }

  try {
    const { GoogleGenerativeAI } = require('@google/generative-ai');
    const config = require('../config');

    const genAI = new GoogleGenerativeAI(config.geminiKey);
    const model = genAI.getGenerativeModel({
      model: 'models/gemini-embedding-001',
    });

    const result = await model.embedContent({
      content: { parts: [{ text: text.slice(0, 500) }] },
      taskType: 'RETRIEVAL_DOCUMENT',
    });

    const vector = result.embedding.values;

    // Cache
    embedCache.set(cacheKey, { vector, time: Date.now() });

    return vector;
  } catch (err) {
    Logger.warn(`[VECTOR] Erro ao gerar embedding: ${err.message}`);
    return null;
  }
}

/**
 * Calcula similaridade de cosseno entre dois vetores
 */
function cosineSimilarity(vecA, vecB) {
  if (!vecA || !vecB || vecA.length !== vecB.length) return 0;

  let dotProduct = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < vecA.length; i++) {
    dotProduct += vecA[i] * vecB[i];
    normA += vecA[i] * vecA[i];
    normB += vecB[i] * vecB[i];
  }

  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dotProduct / denom;
}

// ========== CARREGAR/SALVAR ==========

function loadVectorMemory() {
  return loadJSON(DATA_PATH, { memories: [], version: 2 });
}

function saveVectorMemory(data) {
  return saveJSON(DATA_PATH, data);
}

// ========== ADICIONAR MEMÓRIA ==========

/**
 * Adiciona uma memória com embedding automático
 * 
 * @param {number|string} chatId - ID do chat
 * @param {string} text - Texto da memória (o que o usuário disse ou a resposta)
 * @param {string} type - 'user_query' | 'response' | 'preference' | 'fact'
 * @param {object} metadata - Metadados (nome do usuário, etc.)
 * @returns {Promise<boolean>} - Se conseguiu adicionar
 */
async function addMemory(chatId, text, type = 'user_query', metadata = {}) {
  if (!text || text.trim().length < 5) return false;

  const key = chatId.toString();

  // Gera embedding
  const vector = await generateEmbedding(text);
  if (!vector) return false;

  const data = loadVectorMemory();

  // Garante que existe array pro chat
  if (!data.memories.find(m => m.chatId === key)) {
    data.memories.push({ chatId: key, items: [] });
  }

  const chatMem = data.memories.find(m => m.chatId === key);

  // Limita o número de memórias (remove as mais antigas primeiro)
  if (chatMem.items.length >= MAX_MEMORIES_PER_CHAT) {
    chatMem.items = chatMem.items.slice(-MAX_MEMORIES_PER_CHAT + 1);
  }

  chatMem.items.push({
    id: Date.now(),
    text: text.slice(0, 500),
    type,
    vector,
    timestamp: Date.now(),
    ...metadata,
  });

  saveVectorMemory(data);
  return true;
}

// ========== BUSCAR MEMÓRIAS ==========

/**
 * Busca memórias similares por embedding
 * 
 * @param {string} query - Texto da busca
 * @param {number|string} chatId - ID do chat (opcional, se vazio busca em todos)
 * @param {number} limit - Máximo de resultados
 * @returns {Promise<Array>} - Memórias ordenadas por relevância
 */
async function searchMemories(query, chatId = null, limit = MAX_RESULTS) {
  if (!query || query.trim().length < 3) return [];

  // Gera embedding da consulta
  const queryVector = await generateEmbedding(query);
  if (!queryVector) return [];

  const data = loadVectorMemory();
  const results = [];

  for (const chatMem of data.memories) {
    // Filtra por chat se especificado
    if (chatId && chatMem.chatId !== chatId.toString()) continue;

    for (const item of chatMem.items) {
      if (!item.vector) continue;

      const similarity = cosineSimilarity(queryVector, item.vector);
      if (similarity >= MIN_SIMILARITY) {
        results.push({
          ...item,
          similarity: Math.round(similarity * 100) / 100,
          chatId: chatMem.chatId,
        });
      }
    }
  }

  // Ordena por similaridade
  results.sort((a, b) => b.similarity - a.similarity);
  return results.slice(0, limit);
}

/**
 * Busca APENAS as últimas N memórias de um chat (fallback semântico)
 */
function getRecentMemories(chatId, limit = 5) {
  const data = loadVectorMemory();
  const key = chatId.toString();
  const chatMem = data.memories.find(m => m.chatId === key);
  if (!chatMem) return [];

  return chatMem.items.slice(-limit).reverse();
}

// ========== FORMATAR PARA PROMPT ==========

/**
 * Formata memórias como texto para injetar no prompt
 */
function formatMemoriesForPrompt(memories) {
  if (!memories || memories.length === 0) return '';

  let text = '\n\n## 🧠 MEMÓRIAS RELEVANTES (histórico antigo)\n\n';
  text += 'Lembre-se destas conversas passadas que são relevantes:\n\n';

  for (const mem of memories) {
    const when = mem.timestamp
      ? new Date(mem.timestamp).toLocaleString('pt-BR', {
          day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'
        })
      : 'desconhecido';

    const typeLabel = {
      'user_query': 'Pergunta',
      'response': 'Resposta',
      'preference': 'Preferência',
      'fact': 'Fato',
    }[mem.type] || 'Info';

    text += `📅 ${when} | ${typeLabel} | Relevância: ${(mem.similarity * 100).toFixed(0)}%\n`;
    text += `   "${mem.text.slice(0, 200)}"\n\n`;
  }

  text += 'Use essas informações se forem relevantes para a pergunta atual.\n';

  return text;
}

// ========== LIMPAR ==========

/**
 * Limpa todas as memórias de um chat
 */
function clearMemories(chatId) {
  const data = loadVectorMemory();
  const key = chatId.toString();
  data.memories = data.memories.filter(m => m.chatId !== key);
  saveVectorMemory(data);
}

/**
 * Remove memórias antigas (mais de 30 dias)
 */
function cleanupOldMemories() {
  const data = loadVectorMemory();
  const cutoff = Date.now() - 30 * 24 * 60 * 60 * 1000;
  let removed = 0;

  for (const chatMem of data.memories) {
    const before = chatMem.items.length;
    chatMem.items = chatMem.items.filter(i => (i.timestamp || 0) > cutoff);
    removed += before - chatMem.items.length;
  }

  // Remove chats vazios
  data.memories = data.memories.filter(m => m.items.length > 0);
  saveVectorMemory(data);

  return removed;
}

// ========== ESTATÍSTICAS ==========

function getStats() {
  const data = loadVectorMemory();
  let total = 0;
  for (const cm of data.memories) {
    total += cm.items.length;
  }
  return {
    chats: data.memories.length,
    memories: total,
    version: data.version || 1,
  };
}

module.exports = {
  addMemory,
  searchMemories,
  getRecentMemories,
  formatMemoriesForPrompt,
  clearMemories,
  cleanupOldMemories,
  getStats,
};