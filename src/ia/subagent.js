/**
 * 🧠 RAM TELEGRAM - SISTEMA DE SUB-AGENTES
 * Gerencia agentes filhos que executam tarefas em PARALELO
 * Cada sub-agente roda uma instância independente do Gemini
 * 
 * Fluxo:
 * 1. IA principal chama spawn_agente() para cada tarefa paralela
 * 2. Todas as instâncias rodam SIMULTANEAMENTE via Promise.all
 * 3. Resultados são coletados e retornados juntos
 */

const { GoogleGenerativeAI } = require('@google/generative-ai');
const config = require('../config');
const Logger = require('../middleware/logger');
const { TOOLS, executeTool } = require('./tools');

const OWNER_ID = config.ownerId;
const MAX_SUB_LOOPS = 3;

// Ferramentas de sistema (bloqueadas para não-donos)
const SYSTEM_TOOLS = [
  'executar_comando_shell', 'escrever_arquivo', 'git_executar',
  'criar_projeto', 'enviar_do_pc', 'salvar_no_pc', 'pesquisar_pc',
  'ler_arquivo', 'listar_diretorio', 'pesquisar_codigo',
];

let subIdCounter = 0;

/**
 * Cria um modelo Gemini para sub-agente
 */
function createSubModel(genAI) {
  return genAI.getGenerativeModel({
    model: 'models/gemini-2.5-flash',
    tools: [TOOLS],
  });
}

/**
 * Filtra as ferramentas permitidas baseado no owner
 * Não-donos NUNCA podem usar ferramentas de sistema
 * 
 * @param {Array} tools - Lista de ferramentas solicitadas
 * @param {number} userId - ID do usuário que pediu
 * @returns {Array} - Lista filtrada
 */
function filterAllowedTools(tools, userId) {
  // Se não especificou ferramentas, permite todas (mas bloqueia system tools p/ não-donos)
  if (!tools || tools.length === 0) {
    if (userId === OWNER_ID) return []; // dono pode tudo
    // Não-dono: retorna false p/ usar filtro automático
    return false;
  }

  // Filtra da lista solicitada
  const filtered = tools.filter(t => {
    if (SYSTEM_TOOLS.includes(t) && userId !== OWNER_ID) return false;
    return true;
  });

  return filtered;
}

/**
 * Filtra function calls de acordo com as ferramentas permitidas
 * Se allowedTools for false (não especificado), aplica filtro automático
 */
function filterFunctionCalls(functionCalls, allowedTools, userId) {
  return functionCalls.filter(fc => {
    // Se é tool de sistema e não é dono, bloqueia
    if (SYSTEM_TOOLS.includes(fc.name) && userId !== OWNER_ID) {
      return false;
    }
    // Se tem lista específica, só permite as da lista
    if (Array.isArray(allowedTools) && allowedTools.length > 0) {
      return allowedTools.includes(fc.name);
    }
    return true;
  });
}

/**
 * Executa uma instrução em um sub-agente (chamada independente do Gemini)
 * 
 * @param {string} instruction - Instrução para o sub-agente executar
 * @param {object} ctx - Contexto do Telegraf (pra executar ferramentas)
 * @param {Array} allowedTools - Tools permitidas (opcional)
 * @returns {Promise<{sucesso: boolean, resultado: string}>}
 */
async function runSubAgent(instruction, ctx, allowedTools = []) {
  const subId = ++subIdCounter;
  const startTime = Date.now();
  const userId = ctx.from?.id;

  Logger.command(userId, ctx.from?.first_name, `[SUB#${subId}] Iniciando: ${instruction.slice(0, 80)}...`);

  try {
    const genAI = new GoogleGenerativeAI(config.geminiKey);
    const model = createSubModel(genAI);

    // Aplica segurança nas tools permitidas
    const safeTools = filterAllowedTools(allowedTools, userId);

    // Prompt do sub-agente
    let prompt = `Você é um SUB-AGENTE do RamBot. Sua função é EXECUTAR esta tarefa específica:

"${instruction}"

REGRAS:
- Seja direto e objetivo
- Use as ferramentas disponíveis para completar a tarefa
- Se a tarefa for de pesquisa, use pesquisar_web e ler_pagina
- Se a tarefa for de download, use baixar_da_internet
- Responda APENAS com o resultado final, sem enrolação
- Máximo 2 ferramentas por execução
- Se a ferramenta falhar, tente uma abordagem alternativa
- Se não conseguir completar, explique o motivo`;

    if (Array.isArray(safeTools) && safeTools.length > 0) {
      prompt += `\n\nFERRAMENTAS PERMITIDAS: ${safeTools.join(', ')}`;
    }

    if (userId !== OWNER_ID) {
      prompt += '\n\n⚠️ Você NÃO pode usar ferramentas de sistema (shell, arquivos, git, criar_projeto). Elas são bloqueadas.';
    }

    const contents = [{ role: 'user', parts: [{ text: prompt }] }];
    let finalResult = '';
    let loops = MAX_SUB_LOOPS;

    while (loops > 0) {
      loops--;

      const result = await model.generateContent({ contents });
      const response = result.response;
      const functionCalls = response.functionCalls?.();

      if (!functionCalls || functionCalls.length === 0) {
        finalResult = response.text() || '';
        break;
      }

      // Filtra as tools chamadas pela segurança
      const filteredCalls = filterFunctionCalls(functionCalls, safeTools, userId);

      if (filteredCalls.length === 0) {
        finalResult = 'Não tenho permissão para usar essas ferramentas para essa tarefa.';
        break;
      }

      // Executa as tools e prepara functionResponse
      const functionParts = [];
      for (const call of filteredCalls) {
        Logger.command(userId, ctx.from?.first_name, `[SUB#${subId}] -> ${call.name}(${JSON.stringify(call.args).slice(0, 60)})`);

        const toolResult = await executeTool(ctx, call.name, call.args);

        Logger.command(userId, ctx.from?.first_name, `[SUB#${subId}] <- ${call.name}: ${(toolResult.mensagem || '').slice(0, 60)}`);

        functionParts.push({
          functionResponse: {
            name: call.name,
            response: {
              name: call.name,
              content: toolResult,
            },
          },
        });
      }

      // Envia functionResponse pro modelo
      contents.push({ role: 'function', parts: functionParts });
    }

    // Fallback se não conseguiu texto
    if (!finalResult) {
      try {
        const r = await model.generateContent({
          contents: [...contents, { role: 'user', parts: [{ text: 'Resuma o que foi feito e o resultado.' }] }],
        });
        finalResult = r.response.text() || '';
      } catch (e) {
        finalResult = '';
      }
    }

    const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
    Logger.command(userId, ctx.from?.first_name, `[SUB#${subId}] Finalizado em ${elapsed}s (${(finalResult || '').length} chars)`);

    return {
      sucesso: true,
      resultado: finalResult || '(sem resultado)',
    };
  } catch (err) {
    const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
    Logger.warn(`[SUB#${subId}] Erro (${elapsed}s): ${err.message}`);
    return {
      sucesso: false,
      resultado: `❌ Erro no sub-agente: ${err.message}`,
    };
  }
}

module.exports = {
  runSubAgent,
};