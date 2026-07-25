/**
 * ⏰ RAM TELEGRAM - AGENDADOR DE AÇÕES
 * Permite que a IA agende mensagens/lembretes para o futuro
 * Persiste em JSON e verifica a cada 30 segundos
 */

const { loadJSON, saveJSON } = require('../utils/helpers');
const Logger = require('../middleware/logger');

const DATA_PATH = 'src/data/ia_scheduler.json';
const CHECK_INTERVAL = 30000; // 30 segundos

// Referência pro bot (setada na inicialização)
let botRef = null;

/**
 * Carrega as tarefas agendadas
 */
function loadTasks() {
  return loadJSON(DATA_PATH, { tasks: [], nextId: 1 });
}

function saveTasks(data) {
  return saveJSON(DATA_PATH, data);
}

/**
 * Agenda uma ação
 * @param {number} chatId - ID do chat onde enviar
 * @param {number} userId - ID do usuário que agendou
 * @param {string} texto - Mensagem a ser enviada
 * @param {number} delayMs - Delay em milissegundos
 * @param {boolean} recorrente - Se deve repetir
 * @param {number} intervaloMs - Intervalo se recorrente
 * @returns {object} - { id, executeAt }
 */
function agendar(chatId, userId, texto, delayMs, recorrente = false, intervaloMs = 0) {
  const data = loadTasks();
  const id = data.nextId++;
  const executeAt = Date.now() + delayMs;

  data.tasks.push({
    id,
    chatId,
    userId,
    texto,
    executeAt,
    recorrente,
    intervaloMs,
    status: 'pendente',
    criadoEm: Date.now(),
  });

  saveTasks(data);
  Logger.command(userId, '[SCHEDULER]', `Tarefa #${id} agendada para ${new Date(executeAt).toLocaleString('pt-BR')}`);
  return { id, executeAt };
}

/**
 * Cancela uma tarefa agendada
 */
function cancelar(id) {
  const data = loadTasks();
  const idx = data.tasks.findIndex(t => t.id === id);
  if (idx === -1) return false;
  data.tasks.splice(idx, 1);
  saveTasks(data);
  return true;
}

/**
 * Lista tarefas pendentes de um chat
 */
function listar(chatId) {
  const data = loadTasks();
  return data.tasks.filter(t => t.chatId === chatId && t.status === 'pendente');
}

/**
 * Inicializa o agendador com referência ao bot
 */
function iniciar(bot) {
  botRef = bot;

  setInterval(() => {
    verificarTarefas();
  }, CHECK_INTERVAL);

  Logger.info('[SCHEDULER] Agendador iniciado (check a cada 30s)');
}

/**
 * Verifica tarefas vencidas e executa
 */
async function verificarTarefas() {
  if (!botRef) return;

  const data = loadTasks();
  const agora = Date.now();
  const executar = [];

  // Separa as tarefas que vencem agora
  const restantes = [];
  for (const task of data.tasks) {
    if (task.status === 'pendente' && task.executeAt <= agora) {
      executar.push(task);
    } else {
      restantes.push(task);
    }
  }

  if (executar.length === 0) return;

  data.tasks = restantes;
  saveTasks(data);

  for (const task of executar) {
    try {
      await botRef.telegram.sendMessage(
        task.chatId,
        `⏰ *LEMBRETE AGENDADO*\n\n${task.texto}`,
        { parse_mode: 'Markdown' }
      );
      Logger.command(task.userId, '[SCHEDULER]', `Tarefa #${task.id} executada`);

      // Se for recorrente, re-agenda
      if (task.recorrente && task.intervaloMs > 0) {
        agendar(task.chatId, task.userId, task.texto, task.intervaloMs, true, task.intervaloMs);
      }
    } catch (err) {
      Logger.warn(`[SCHEDULER] Erro ao executar tarefa #${task.id}: ${err.message}`);
    }
  }
}

/**
 * Estatísticas do agendador
 */
function getStats() {
  const data = loadTasks();
  return {
    pendentes: data.tasks.filter(t => t.status === 'pendente').length,
    totalIds: data.nextId - 1,
  };
}

module.exports = {
  agendar,
  cancelar,
  listar,
  iniciar,
  getStats,
  verificarTarefas,
};
