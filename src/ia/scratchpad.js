/**
 * 📋 RAM TELEGRAM - SCRATCHPAD DE PROGRESSO
 * Rastreia etapas de tarefas complexas, permitindo:
 * - Saber o que já foi feito e o que falta
 * - Recuperar de erros sem perder o contexto
 * - Mostrar progresso visual para o usuário
 * - Debug por logs com cada etapa documentada
 * 
 * Funciona em memória (não persiste no disco).
 * Cada chatId tem UM scratchpad ativo por vez.
 */

const Logger = require('../middleware/logger');

// ===== ESTRUTURA DO SCRATCHPAD =====
// {
//   chatId: number,
//   taskName: string,       // Nome da tarefa principal
//   startedAt: Date,
//   updatedAt: Date,
//   status: 'running' | 'completed' | 'failed',
//   steps: [
//     {
//       id: number,
//       name: string,          // Nome do passo (ex: "Pesquisar clima")
//       toolName: string,      // Ferramenta usada (ex: "pesquisar_web")
//       status: 'pending' | 'running' | 'completed' | 'failed' | 'skipped',
//       result: string,        // Resultado resumido do passo
//       error: string,         // Mensagem de erro se falhou
//       startedAt: Date,
//       completedAt: Date,
//       duration: number,      // ms de execução
//       autoCorrected: boolean, // Se foi corrigido automaticamente
//     }
//   ],
//   totalSteps: number,      // Total estimado de passos
//   completedSteps: number,  // Passos concluídos com sucesso
//   failedSteps: number,     // Passos que falharam
//   summary: string,         // Resumo final quando concluído
// }

// ===== MAPA DE SCRATCHPADS ATIVOS =====
const activeScratchpads = new Map();

/**
 * Cria um novo scratchpad para uma tarefa
 * @param {number} chatId - ID do chat
 * @param {string} taskName - Nome da tarefa
 * @param {number} estimatedSteps - Total estimado de passos
 * @returns {object} - O scratchpad criado
 */
function startScratchpad(chatId, taskName, estimatedSteps = 1) {
  // Limpa scratchpad anterior se existir
  activeScratchpads.delete(chatId);

  const now = new Date();
  const scratchpad = {
    chatId,
    taskName: taskName.slice(0, 200),
    startedAt: now,
    updatedAt: now,
    status: 'running',
    steps: [],
    totalSteps: Math.max(estimatedSteps, 1),
    completedSteps: 0,
    failedSteps: 0,
    summary: '',
  };

  activeScratchpads.set(chatId, scratchpad);

  Logger.command(chatId, taskName.slice(0, 30), `[SCRATCHPAD] Iniciado: "${taskName.slice(0, 60)}" (${estimatedSteps} passos)`);

  return scratchpad;
}

/**
 * Adiciona um passo ao scratchpad
 * @param {number} chatId - ID do chat
 * @param {string} stepName - Nome do passo
 * @param {string} toolName - Ferramenta que será usada
 * @returns {number} - Índice do passo adicionado
 */
function addStep(chatId, stepName, toolName = '') {
  const sp = activeScratchpads.get(chatId);
  if (!sp) return -1;

  const stepId = sp.steps.length;
  sp.steps.push({
    id: stepId,
    name: stepName.slice(0, 150),
    toolName: toolName || '',
    status: 'pending',
    result: '',
    error: '',
    startedAt: null,
    completedAt: null,
    duration: 0,
    autoCorrected: false,
  });

  sp.updatedAt = new Date();

  Logger.command(chatId, `[SCRATCHPAD]`, `[${stepId + 1}/${sp.totalSteps}] ${stepName.slice(0, 50)} (${toolName || '?'})`);

  return stepId;
}

/**
 * Marca um passo como "executando"
 * @param {number} chatId - ID do chat
 * @param {number} stepId - Índice do passo
 */
function startStep(chatId, stepId) {
  const sp = activeScratchpads.get(chatId);
  if (!sp || !sp.steps[stepId]) return;

  sp.steps[stepId].status = 'running';
  sp.steps[stepId].startedAt = new Date();
  sp.updatedAt = new Date();
}

/**
 * Marca um passo como concluído com sucesso
 * @param {number} chatId - ID do chat
 * @param {number} stepId - Índice do passo
 * @param {string} result - Resumo do resultado
 * @param {boolean} autoCorrected - Se foi corrigido automaticamente
 */
function completeStep(chatId, stepId, result = '', autoCorrected = false) {
  const sp = activeScratchpads.get(chatId);
  if (!sp || !sp.steps[stepId]) return;

  const step = sp.steps[stepId];
  const now = new Date();

  step.status = 'completed';
  step.result = (result || '').slice(0, 500);
  step.completedAt = now;
  step.duration = step.startedAt ? now - step.startedAt : 0;
  step.autoCorrected = autoCorrected;
  sp.completedSteps++;
  sp.updatedAt = now;

  const duracao = step.duration > 0 ? ` (${(step.duration / 1000).toFixed(1)}s)` : '';
  Logger.command(chatId, `[SCRATCHPAD]`, `[${stepId + 1}/${sp.totalSteps}] ✅ ${step.name.slice(0, 40)}${duracao}${autoCorrected ? ' 🔄 auto-corrigido' : ''}`);
}

/**
 * Marca um passo como falho
 * @param {number} chatId - ID do chat
 * @param {number} stepId - Índice do passo
 * @param {string} error - Mensagem de erro
 */
function failStep(chatId, stepId, error = '') {
  const sp = activeScratchpads.get(chatId);
  if (!sp || !sp.steps[stepId]) return;

  const step = sp.steps[stepId];
  const now = new Date();

  step.status = 'failed';
  step.error = (error || 'Erro desconhecido').slice(0, 500);
  step.completedAt = now;
  step.duration = step.startedAt ? now - step.startedAt : 0;
  sp.failedSteps++;
  sp.updatedAt = now;

  Logger.command(chatId, `[SCRATCHPAD]`, `[${stepId + 1}/${sp.totalSteps}] ❌ ${step.name.slice(0, 40)}: ${error.slice(0, 60)}`);
}

/**
 * Pula um passo (marca como skipped)
 * @param {number} chatId - ID do chat
 * @param {number} stepId - Índice do passo
 * @param {string} motivo - Motivo do pulo
 */
function skipStep(chatId, stepId, motivo = '') {
  const sp = activeScratchpads.get(chatId);
  if (!sp || !sp.steps[stepId]) return;

  sp.steps[stepId].status = 'skipped';
  sp.steps[stepId].result = motivo || 'Pulado';
  sp.steps[stepId].completedAt = new Date();
  sp.updatedAt = new Date();

  Logger.command(chatId, `[SCRATCHPAD]`, `[${stepId + 1}/${sp.totalSteps}] ⏭️ ${sp.steps[stepId].name.slice(0, 40)}`);
}

/**
 * Finaliza o scratchpad (completo ou falho)
 * @param {number} chatId - ID do chat
 * @param {'completed'|'failed'} status - Status final
 * @param {string} summary - Resumo final
 */
function finishScratchpad(chatId, status = 'completed', summary = '') {
  const sp = activeScratchpads.get(chatId);
  if (!sp) return;

  sp.status = status;
  sp.summary = summary.slice(0, 500);
  sp.updatedAt = new Date();

  const elapsed = ((sp.updatedAt - sp.startedAt) / 1000).toFixed(1);
  Logger.command(chatId, `[SCRATCHPAD]`, `Finalizado: ${status} em ${elapsed}s (${sp.completedSteps}/${sp.totalSteps} passos OK)`);

  // Auto-limpeza após 5 minutos
  setTimeout(() => {
    activeScratchpads.delete(chatId);
  }, 5 * 60 * 1000);
}

/**
 * Obtém o scratchpad de um chat
 * @param {number} chatId
 * @returns {object|null}
 */
function getScratchpad(chatId) {
  return activeScratchpads.get(chatId) || null;
}

/**
 * Atualiza o total estimado de passos
 * @param {number} chatId
 * @param {number} total
 */
function updateTotalSteps(chatId, total) {
  const sp = activeScratchpads.get(chatId);
  if (!sp) return;
  sp.totalSteps = Math.max(total, sp.steps.length);
  sp.updatedAt = new Date();
}

/**
 * Obtém o último passo concluído
 * @param {number} chatId
 * @returns {object|null}
 */
function getLastCompletedStep(chatId) {
  const sp = activeScratchpads.get(chatId);
  if (!sp) return null;

  for (let i = sp.steps.length - 1; i >= 0; i--) {
    if (sp.steps[i].status === 'completed') {
      return sp.steps[i];
    }
  }
  return null;
}

/**
 * Obtém o primeiro passo falho (para retomar)
 * @param {number} chatId
 * @returns {object|null}
 */
function getFirstFailedStep(chatId) {
  const sp = activeScratchpads.get(chatId);
  if (!sp) return null;

  for (const step of sp.steps) {
    if (step.status === 'failed') {
      return step;
    }
  }
  return null;
}

/**
 * Formata o scratchpad para exibição no chat
 * @param {number} chatId
 * @returns {string} - Texto formatado
 */
function formatScratchpad(chatId) {
  const sp = activeScratchpads.get(chatId);
  if (!sp || sp.steps.length === 0) return '';

  const elapsed = Math.floor((Date.now() - sp.startedAt) / 1000);
  const minutos = Math.floor(elapsed / 60);
  const segundos = elapsed % 60;
  const tempoGasto = minutos > 0 ? `${minutos}m ${segundos}s` : `${segundos}s`;

  let texto = '';
  texto += `📋 PROGRESSO: ${sp.taskName.slice(0, 80)}\n`;
  texto += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`;

  if (sp.status === 'completed') {
    texto += `✅ Status: CONCLUÍDO (${tempoGasto})\n`;
  } else if (sp.status === 'failed') {
    texto += `❌ Status: FALHOU (${tempoGasto})\n`;
  } else {
    texto += `⏳ Status: EXECUTANDO (${tempoGasto})\n`;
  }

  texto += `📊 Progresso: ${sp.completedSteps}/${sp.totalSteps} passos\n\n`;

  // Mostra cada passo
  for (const step of sp.steps) {
    const icons = {
      pending: '⏳',
      running: '🔄',
      completed: '✅',
      failed: '❌',
      skipped: '⏭️',
    };
    const icon = icons[step.status] || '⏳';
    const toolTag = step.toolName ? `[${step.toolName}]` : '';

    texto += `${icon} Passo ${step.id + 1}: ${step.name}\n`;
    if (toolTag) texto += `   🔧 ${toolTag}\n`;

    if (step.status === 'completed' && step.result) {
      texto += `   📌 ${step.result.slice(0, 200)}\n`;
    }

    if (step.status === 'failed' && step.error) {
      texto += `   ⚠️ ${step.error.slice(0, 200)}\n`;
    }

    if (step.autoCorrected && step.status === 'completed') {
      texto += `   🔄 Auto-corrigido\n`;
    }

    texto += '\n';
  }

  // Resumo final
  if (sp.summary) {
    texto += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`;
    texto += `📝 ${sp.summary.slice(0, 300)}\n`;
  }

  return texto.trim();
}

/**
 * Formata o scratchpad para uso no prompt do Gemini (compacto)
 * @param {number} chatId
 * @returns {string}
 */
function formatScratchpadForPrompt(chatId) {
  const sp = activeScratchpads.get(chatId);
  if (!sp || sp.steps.length === 0) return '';

  let texto = `📋 PROGRESSO ATUAL (${sp.completedSteps}/${sp.totalSteps} passos):\n`;

  for (const step of sp.steps) {
    const icons = {
      pending: '⏳',
      running: '🔄',
      completed: '✅',
      failed: '❌',
      skipped: '⏭️',
    };
    texto += `${icons[step.status] || '⏳'} ${step.name}`;
    if (step.status === 'completed' && step.result) {
      texto += ` → ${step.result.slice(0, 100)}`;
    }
    if (step.status === 'failed') {
      texto += ` → ERRO: ${step.error.slice(0, 100)}`;
    }
    texto += '\n';
  }

  return texto;
}

/**
 * Limpa o scratchpad de um chat
 * @param {number} chatId
 */
function clearScratchpad(chatId) {
  activeScratchpads.delete(chatId);
  Logger.command(chatId, `[SCRATCHPAD]`, `Limpado`);
}

/**
 * Verifica se uma tarefa é complexa (múltiplos passos)
 * @param {Array} functionCalls - Lista de function calls do plano
 * @returns {boolean}
 */
function isComplexTask(functionCalls, totalEstimated) {
  // Complexa se: muitas tools OU loops esperados OU usa sub-agentes
  if (!functionCalls) return totalEstimated >= 3;
  const toolCount = functionCalls.length;
  const hasSubAgents = functionCalls.some(c => c.name === 'spawn_agente');
  // Considera que cada sub-agente pode gerar ~2 passos internos
  const subAgentSteps = hasSubAgents ? functionCalls.filter(c => c.name === 'spawn_agente').length * 2 : 0;
  return (toolCount + subAgentSteps) >= 3 || totalEstimated >= 3;
}

/**
 * Retorna estatísticas do scratchpad
 * @param {number} chatId
 * @returns {object}
 */
function getStats(chatId) {
  const sp = activeScratchpads.get(chatId);
  if (!sp) return null;

  return {
    taskName: sp.taskName,
    status: sp.status,
    total: sp.totalSteps,
    completed: sp.completedSteps,
    failed: sp.failedSteps,
    running: sp.steps.filter(s => s.status === 'running').length,
    pending: sp.steps.filter(s => s.status === 'pending').length,
    elapsed: Math.floor((Date.now() - sp.startedAt) / 1000),
  };
}

module.exports = {
  startScratchpad,
  addStep,
  startStep,
  completeStep,
  failStep,
  skipStep,
  finishScratchpad,
  getScratchpad,
  updateTotalSteps,
  getLastCompletedStep,
  getFirstFailedStep,
  formatScratchpad,
  formatScratchpadForPrompt,
  clearScratchpad,
  isComplexTask,
  getStats,
};
