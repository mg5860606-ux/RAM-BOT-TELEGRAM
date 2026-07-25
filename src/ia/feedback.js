/**
 * 📚 RAM TELEGRAM - SISTEMA DE APRENDIZADO POR FEEDBACK
 * Permite que a IA aprenda com correções do usuário
 * Armazena "lições aprendidas" e injeta no contexto
 */

const { loadJSON, saveJSON } = require('../utils/helpers');
const Logger = require('../middleware/logger');

const DATA_PATH = 'src/data/ia_lessons.json';
const MAX_LESSONS = 50; // Máximo de lições globais

/**
 * Carrega as lições
 */
function loadLessons() {
  return loadJSON(DATA_PATH, { lessons: [] });
}

function saveLessons(data) {
  return saveJSON(DATA_PATH, data);
}

/**
 * Adiciona uma lição aprendida
 * @param {string} contexto - O que foi perguntado/feito
 * @param {string} correcao - A correção que o usuário deu
 * @param {number} userId - ID do usuário que corrigiu
 * @param {string} userName - Nome do usuário
 */
function addLesson(contexto, correcao, userId, userName = '') {
  const data = loadLessons();

  data.lessons.push({
    id: Date.now(),
    contexto: contexto.slice(0, 200),
    correcao: correcao.slice(0, 300),
    userId,
    userName,
    createdAt: Date.now(),
    usos: 0,
  });

  // Limita
  if (data.lessons.length > MAX_LESSONS) {
    // Remove a menos usada primeiro
    data.lessons.sort((a, b) => a.usos - b.usos);
    data.lessons = data.lessons.slice(-MAX_LESSONS);
  }

  saveLessons(data);
  Logger.command(userId, userName, `[FEEDBACK] Lição adicionada: ${correcao.slice(0, 60)}`);
}

/**
 * Busca lições relevantes para um contexto
 * @param {string} texto - Texto pra buscar similaridade
 * @param {number} limite - Máximo de resultados
 * @returns {Array} - Lições relevantes
 */
function buscarLicoes(texto = '', limite = 3) {
  const data = loadLessons();
  if (data.lessons.length === 0) return [];

  const termos = texto.toLowerCase().split(/\s+/).filter(t => t.length > 3);
  if (termos.length === 0) return data.lessons.slice(0, limite);

  // Score simples: quantos termos batem
  const scored = data.lessons.map(l => {
    const ctx = (l.contexto + ' ' + l.correcao).toLowerCase();
    const matches = termos.filter(t => ctx.includes(t)).length;
    return { ...l, score: matches };
  });

  scored.sort((a, b) => b.score - a.score);
  const relevantes = scored.filter(l => l.score > 0).slice(0, limite);

  // Incrementa usos
  if (relevantes.length > 0) {
    const saved = loadLessons();
    for (const rel of relevantes) {
      const found = saved.lessons.find(l => l.id === rel.id);
      if (found) found.usos = (found.usos || 0) + 1;
    }
    saveLessons(saved);
  }

  return relevantes;
}

/**
 * Formata lições para o prompt
 */
function formatLessons(texto = '') {
  const licoes = buscarLicoes(texto, 3);
  if (licoes.length === 0) return '';

  let text = '\n\n## 📚 LIÇÕES APRENDIDAS (feedback de correções anteriores)\n\n';
  text += 'LEMBRE-SE destas correções que usuários fizeram:\n\n';

  for (const l of licoes) {
    text += `- Contexto: "${l.contexto}"\n`;
    text += `  Correção: "${l.correcao}"\n\n`;
  }

  text += '⚠️ NÃO repita esses erros! Respeite as correções acima.\n';

  return text;
}

/**
 * Remove uma lição pelo ID
 */
function removeLesson(id) {
  const data = loadLessons();
  const before = data.lessons.length;
  data.lessons = data.lessons.filter(l => l.id !== id);
  if (data.lessons.length !== before) {
    saveLessons(data);
    return true;
  }
  return false;
}

/**
 * Estatísticas
 */
function getStats() {
  const data = loadLessons();
  return { total: data.lessons.length };
}

module.exports = {
  addLesson,
  buscarLicoes,
  formatLessons,
  removeLesson,
  getStats,
};
