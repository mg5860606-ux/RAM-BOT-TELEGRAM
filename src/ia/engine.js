/**
 * ⚙️ RAM TELEGRAM - ENGINE DO AGENTE AUTÔNOMO
 * Fluxo completo: PLANEJAR → CRITICAR → EXECUTAR → VALIDAR → RESPONDER
 * 
 * REGRA CRÍTICA DO GEMINI API:
 * - functionResponse DEVE vir imediatamente após o functionCall
 * - functionResponse PRECISA do histórico completo da conversa
 * - functionResponse usa role "function", não "user"
 * - Não pode misturar text + functionResponse na mesma chamada
 */

const Logger = require('../middleware/logger');
const { executeTool } = require('./tools');
const { autoCorrect } = require('./autocorrect');
const scratchpad = require('./scratchpad');
const { recordUsage } = require('./tokenTracker');

/**
 * Wrapper que CAPTURA tokens de cada chamada à API Gemini
 * Chama recordUsage automaticamente após cada generateContent
 */
async function trackedGenerate(model, config) {
  const result = await model.generateContent(config);
  const usage = result.response?.usageMetadata;
  if (usage) {
    recordUsage(
      usage.promptTokenCount || 0,
      usage.candidatesTokenCount || 0,
      usage.totalTokenCount || 0
    );
  }
  return result;
}

const MAX_TOOL_LOOPS = 5;

// Helpers para nomear passos do scratchpad
function getStepName(functionCall) {
  const toolDisplayNames = {
    pesquisar_web: 'Pesquisar na web',
    ler_pagina: 'Ler pagina',
    navegar_web: 'Navegar no site',
    baixar_da_internet: 'Baixar arquivo',
    pesquisar_github: 'Pesquisar GitHub',
    gerar_imagem: 'Gerar imagem',
    executar_codigo: 'Executar codigo',
    executar_comando: 'Executar comando do bot',
    executar_comando_shell: 'Executar comando shell',
    agendar_acao: 'Agendar',
    spawn_agente: 'Sub-agente',
  };
  const displayName = toolDisplayNames[functionCall.name] || functionCall.name;
  const instrucao = functionCall.args?.instrucao || functionCall.args?.query || functionCall.args?.comando || functionCall.args?.url || functionCall.args?.nome || '';
  if (instrucao) return `${displayName}: ${String(instrucao).slice(0, 80)}`;
  return displayName;
}

/**
 * FASE 0: Interpretar o que o usuário REALMENTE quis dizer
 * Antes de planejar, a IA analisa o texto do usuário e traduz
 * gírias, erros de digitação, termos em português que deveriam ser inglês, etc.
 */
async function phaseInterpretUser(model, history, userText) {
  Logger.command('[ENGINE]', 'Fase 0: INTERPRETACAO');

  const interpretPrompt = `Você é uma IA que INTERPRETA o que o usuário REALMENTE quis dizer.

O usuário disse: "${userText.slice(0, 300)}"

Analise:
1. O que o usuário QUIS dizer? (traduza gírias, termos errados, etc.)
2. Tem algum termo em português que deveria ser em inglês? Ex: "biblioteca bailes" = "Baileys library", "biblioteca whatsapp" = "whatsapp-web.js" ou "Baileys"
3. O usuário escreveu algo errado? Corrija.
4. Qual o NOME REAL/CORRETO das coisas mencionadas?

Responda APENAS com:
INTENCAO: [o que o usuario realmente quer em 1 frase]
TERMOS_CORRIGIDOS: [termos corrigidos separados por virgula]

Não invente nada. Se o texto já estiver correto, mantenha como está.
Se for algo que você não conhece, mantenha o texto original.`;

  try {
    const interpretContents = [
      ...history,
      { role: 'user', parts: [{ text: interpretPrompt }] },
    ];

    const result = await trackedGenerate(model, { contents: interpretContents });
    const responseText = result.response.text() || '';
    
    Logger.command('[ENGINE]', `Interpretacao: ${responseText.slice(0, 150)}...`);
    
    return responseText;
  } catch (err) {
    Logger.warn(`[ENGINE] Erro na interpretacao: ${err.message}`);
    return ''; // Se falhar, continua sem correção
  }
}

/**
 * FASE 1+2: Planejar + Auto-Crítica
 * Retorna o plano + functionCalls + o response da model completo
 */
async function phasePlanAndCritique(model, history) {
  Logger.command('[ENGINE]', 'Fase 1: PLANEJAMENTO');

  const planPrompt = `ANTES DE EXECUTAR QUALQUER FERRAMENTA, crie um PLANO detalhado do que voce vai fazer.

Formato do plano:
1. Objetivo: [o que o usuario pediu]
2. Etapas: [lista numerada de cada acao que vai tomar]
3. Ferramentas necessarias: [quais ferramentas vai usar em cada etapa]
4. Possiveis problemas: [o que pode dar errado e como contornar]

Depois de criar o plano, ANALISE CRITICAMENTE ele:
- O plano faz sentido?
- Todas as etapas sao necessarias?
- Tem algo faltando?
- Tem algum erro logico?

Se encontrar problemas, CORRIJA o plano antes de executar.
Se o plano estiver bom, EXECUTE a primeira etapa.`;

  try {
    const planContents = [
      ...history,
      { role: 'user', parts: [{ text: planPrompt }] },
    ];

    const result = await trackedGenerate(model, { contents: planContents });
    const response = result.response;
    const text = response.text();
    const functionCalls = response.functionCalls?.();

    Logger.command('[ENGINE]', `Plano: ${(text || '').slice(0, 100)}...`);

    if (functionCalls && functionCalls.length > 0) {
      return {
        plan: text || '',
        functionCalls,
        modelResponse: response,
        planContents, // guarda pra usar no histórico
      };
    }

    return { plan: text || '', functionCalls: null };
  } catch (err) {
    Logger.warn(`[ENGINE] Erro no planejamento: ${err.message}`);
    return { plan: '', functionCalls: null };
  }
}

/**
 * Executa function calls e envia functionResponse com histórico completo
 * Retorna { response, toolResults } para rastrear os resultados
 */
async function executeWithFunctionCalls(ctx, model, history, functionCalls, scratchpadRef = null, stepOffset = 0) {
  // Monta o functionResponse no formato correto: role "function"
  const functionParts = [];
  const toolResults = [];
  let nextStepIdx = stepOffset;

  // Separa spawn_agente calls (rodam em paralelo) de outras tools (sequenciais)
  const spawnCalls = functionCalls.filter(c => c.name === 'spawn_agente');
  const otherCalls = functionCalls.filter(c => c.name !== 'spawn_agente');

  // ===== SUB-AGENTES EM PARALELO COM SÍNTESE AUTOMÁTICA =====
  // Executa todos os spawn_agente em PARALELO via Promise.all
  // Depois SINTETIZA os resultados em UMA resposta coesa
  if (spawnCalls.length > 0) {
    Logger.command(ctx.from?.id, ctx.from?.first_name, `[ENGINE] Spawnando ${spawnCalls.length} sub-agente(s) em PARALELO`);

    const { runSubAgent } = require('./subagent');

    // ===== FASE 1: EXECUTAR TODOS EM PARALELO =====
    const parallelResults = await Promise.all(spawnCalls.map(async (call) => {
      const { instrucao, ferramentas } = call.args || {};
      const allowedTools = ferramentas
        ? ferramentas.split(',').map(f => f.trim()).filter(Boolean)
        : [];

      Logger.command(ctx.from?.id, ctx.from?.first_name, `[SUB] Spawn: ${(instrucao || '').slice(0, 60)}...`);

      const result = await runSubAgent(instrucao || '', ctx, allowedTools);

      return {
        instrucao: instrucao || 'Tarefa sem nome',
        sucesso: result.sucesso,
        resultado: result.resultado || '(sem resultado)',
      };
    }));

    // ===== FASE 2: SINTETIZAR RESULTADOS EM UMA RESPOSTA COESA =====
    Logger.command(ctx.from?.id, ctx.from?.first_name, `[ENGINE] Sintetizando ${parallelResults.length} resultado(s) paralelo(s)...`);

    // Constrói a síntese com cabeçalho + cada tarefa + sumário
    let synthesisText = `📊 SINTESE DE ${parallelResults.length} TAREFAS EM PARALELO\n`;
    synthesisText += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;

    let totalSucesso = 0;

    for (let i = 0; i < parallelResults.length; i++) {
      const pr = parallelResults[i];
      const statusIcon = pr.sucesso ? '✅' : '❌';

      if (pr.sucesso) totalSucesso++;

      synthesisText += `${statusIcon} TAREFA ${i + 1}: ${pr.instrucao.slice(0, 120)}\n`;
      synthesisText += `─────────────────────────────────────\n`;
      synthesisText += `${pr.resultado}\n\n`;

      // Log individual
      Logger.command(ctx.from?.id, ctx.from?.first_name, `[SUB] Tarefa ${i + 1}: ${pr.instrucao.slice(0, 40)}... => ${statusIcon}`);

      // Atualiza scratchpad para cada sub-agente individual
      if (scratchpadRef && scratchpadRef.chatId) {
        const stepIdx = nextStepIdx + i;
        scratchpad.startStep(scratchpadRef.chatId, stepIdx);
        if (pr.sucesso) {
          scratchpad.completeStep(scratchpadRef.chatId, stepIdx, (pr.resultado || '').slice(0, 200));
        } else {
          scratchpad.failStep(scratchpadRef.chatId, stepIdx, (pr.resultado || 'Erro').slice(0, 200));
        }
      }
    }

    // Avança o contador de passos após processar todos os sub-agentes
    nextStepIdx += parallelResults.length;

    // Sumário final
    synthesisText += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`;
    synthesisText += `📋 RESUMO: ${totalSucesso}/${parallelResults.length} tarefas concluidas com sucesso.\n`;

    // Adiciona um resumo executivo no final
    const tarefasBem = parallelResults.filter(p => p.sucesso).map(p => p.instrucao.slice(0, 60)).join(', ');
    const tarefasMal = parallelResults.filter(p => !p.sucesso).map(p => p.instrucao.slice(0, 60)).join(', ');
    if (tarefasBem) synthesisText += `✅ Concluidas: ${tarefasBem}\n`;
    if (tarefasMal) synthesisText += `❌ Falharam: ${tarefasMal}\n`;

    // ===== FASE 3: REGISTRAR LOG E ENVIAR RESPOSTAS SINTETIZADAS =====
    // CRÍTICO: Gemini API exige MESMO NÚMERO de functionResponse e functionCall
    // A ordem no array functionParts DEVE corresponder à ordem em functionCalls
    // Por isso iteramos parallelResults e criamos UMA functionResponse por call
    toolResults.push({
      toolName: 'sintese_sub_agentes',
      mensagem: synthesisText,
      sucesso: totalSucesso > 0,
    });

    // Envia N functionResponses (uma por spawn_agente call) para manter a ordem
    // A primeira contém a síntese COMPLETA; as demais têm OK placeholder
    for (let i = 0; i < parallelResults.length; i++) {
      const isFirst = i === 0;
      functionParts.push({
        functionResponse: {
          name: 'spawn_agente',
          response: {
            name: 'spawn_agente',
            content: {
              sucesso: true,
              mensagem: isFirst
                ? synthesisText
                : `[OK] Tarefa ${i + 1}/${parallelResults.length} concluida (ver sintese completa na resposta anterior)`,
              dados: isFirst
                ? {
                    total: parallelResults.length,
                    sucessos: totalSucesso,
                    resultados: parallelResults,
                    resumo: `${totalSucesso}/${parallelResults.length} tarefas OK`,
                  }
                : { tarefa: i + 1, status: 'ok' },
            },
          },
        },
      });
    }
  }

  // Executa OUTRAS tools sequencialmente
  for (const call of otherCalls) {
    Logger.command(ctx.from?.id, ctx.from?.first_name, `[ENGINE] -> ${call.name}(${JSON.stringify(call.args)})`);

    let toolResult = await executeTool(ctx, call.name, call.args);

    // ===== AUTO-CORREÇÃO =====
    // Se a ferramenta falhou, tenta corrigir automaticamente
    if (toolResult.sucesso === false) {
      const correction = await autoCorrect(ctx, call.name, call.args, toolResult);

      if (correction.corrigido) {
        toolResult = correction;
        Logger.command(ctx.from?.id, ctx.from?.first_name, `[ENGINE] ↻ Auto-corrigido com sucesso! Tentativas: ${(correction.tentativas || []).join(', ')}`);
      } else if (correction.tentativas?.length > 0) {
        // Inclui info das tentativas na mensagem de erro
        toolResult = {
          ...toolResult,
          mensagem: `${toolResult.mensagem}\n\n🔄 *Tentei corrigir:* ${correction.tentativas.join(', ')}. Nenhuma funcionou.`,
        };
        Logger.command(ctx.from?.id, ctx.from?.first_name, `[ENGINE] ↻ Auto-correcao tentou sem sucesso: ${correction.tentativas.join(', ')}`);
      }
    }

    Logger.command(ctx.from?.id, ctx.from?.first_name, `[ENGINE] <- ${(toolResult.mensagem || '').slice(0, 60)}`);

    // Atualiza scratchpad para esta tool
    if (scratchpadRef && scratchpadRef.chatId && nextStepIdx >= 0) {
      scratchpad.startStep(scratchpadRef.chatId, nextStepIdx);
      if (toolResult.sucesso !== false) {
        const resultResumo = (toolResult.mensagem || toolResult.resultado || '').slice(0, 200);
        const foiCorrigido = toolResult.corrigido === true;
        scratchpad.completeStep(scratchpadRef.chatId, nextStepIdx, resultResumo, foiCorrigido);
      } else {
        const err = toolResult.erro || toolResult.mensagem || 'Erro';
        scratchpad.failStep(scratchpadRef.chatId, nextStepIdx, String(err).slice(0, 200));
      }
      nextStepIdx++;
    }

    toolResults.push({
      toolName: call.name,
      mensagem: toolResult.mensagem || '',
      sucesso: toolResult.sucesso !== false,
    });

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

  // Envia COM histórico completo pra API saber que é continuação
  const contents = [
    ...history,
    { role: 'function', parts: functionParts },
  ];

  const result = await trackedGenerate(model, { contents });
  return { response: result.response, toolResults };
}

/**
 * Processa uma requisição com suporte a function calling + auto-reflexão
 */
async function processWithTools(ctx, model, initialContents) {
  let finalText = '';
  let loops = MAX_TOOL_LOOPS;

  Logger.command(ctx.from?.id, ctx.from?.first_name, `[ENGINE] Iniciando (max ${MAX_TOOL_LOOPS} loops)`);

  // ===== CONVERTE initialContents para formato Content (role + parts) =====
  // agent.js passa o formato simplificado: [{ text: '...' }, { inlineData: {...} }]
  // O Gemini API exige: { role: 'user', parts: [{ text: '...' }, { inlineData: {...} }] }
  const userContents = [{
    role: 'user',
    parts: initialContents.map(c => {
      if (c.text) return { text: c.text };
      if (c.inlineData) return { inlineData: c.inlineData };
      return { text: String(c) };
    }),
  }];

  let conversationHistory = [...userContents]; // histórico completo de turns

  // ===== FASE 0: INTERPRETAR O USUÁRIO =====
  // Extrai o texto do usuário do initialContents
  const userTextParts = initialContents
    .filter(c => c.text)
    .map(c => c.text)
    .join(' ')
    .trim();

  if (userTextParts) {
    const interpretacao = await phaseInterpretUser(model, userContents, userTextParts);
    // Se a interpretação corrigiu algo, adiciona ao histórico pra
    // a IA usar o termo corrigido no planejamento
    if (interpretacao && interpretacao.includes('TERMOS_CORRIGIDOS:')) {
      const correctedTerms = interpretacao.split('TERMOS_CORRIGIDOS:')[1]?.split('\n')[0]?.trim();
      if (correctedTerms && correctedTerms.length > 0 && correctedTerms !== 'nenhum' && correctedTerms !== 'N/A') {
        conversationHistory = [...userContents, {
          role: 'user',
          parts: [{ text: `Nota: O usuário disse "${userTextParts.slice(0, 100)}". Interpretação: ${interpretacao.split('\n')[0]?.replace('INTENCAO:', '').trim() || ''}. Use os termos corrigidos: ${correctedTerms}` }],
        }];
      }
    }
  }

  // ===== FASE 1+2: PLANEJAR + CRITICAR =====
  const planResult = await phasePlanAndCritique(model, conversationHistory);

  if (planResult.functionCalls && planResult.functionCalls.length > 0) {
    // Planejamento retornou functionCalls — histórico tem a conversa do plano
    conversationHistory = planResult.planContents || [...userContents];

    // Adiciona a resposta da model ao histórico
    if (planResult.modelResponse) {
      const modelParts = [];
      if (planResult.plan) {
        modelParts.push({ text: planResult.plan });
      }
      for (const fc of planResult.functionCalls) {
        modelParts.push({ functionCall: { name: fc.name, args: fc.args } });
      }
      conversationHistory.push({ role: 'model', parts: modelParts });
    }

    // ===== SCRATCHPAD: CRIAR E ADICIONAR PASSOS DO PLANO =====
    const isComplex = scratchpad.isComplexTask(planResult.functionCalls, planResult.functionCalls.length);
    const chatId = ctx.chat?.id || ctx.from?.id;
    let spRef = null;

    if (isComplex && chatId) {
      const taskName = userTextParts.slice(0, 150) || 'Tarefa';  
      scratchpad.startScratchpad(chatId, taskName, planResult.functionCalls.length);

      // Adiciona passos para cada function call do plano
      for (const fc of planResult.functionCalls) {
        scratchpad.addStep(chatId, getStepName(fc), fc.name);
      }

      spRef = { chatId };
      Logger.command(ctx.from?.id, ctx.from?.first_name, `[SCRATCHPAD] Criado: ${planResult.functionCalls.length} passo(s)`);
    }

    // Executa function calls com histórico completo
    let response;
    let allToolResults = [];
    ({ response, toolResults: allToolResults } = await executeWithFunctionCalls(ctx, model, conversationHistory, planResult.functionCalls, spRef, 0));

    // ===== SCRATCHPAD: ATUALIZAR TOTAL ESTIMADO APÓS PRIMEIRA EXECUÇÃO =====
    if (spRef) {
      // O total estimado agora é o que já executamos + possíveis loops futuros
      scratchpad.updateTotalSteps(chatId, planResult.functionCalls.length + (MAX_TOOL_LOOPS - 1) * 2);
    }

    // Loop principal
    while (loops > 0) {
      loops--;

      if (!response) break;

      const newFunctionCalls = response.functionCalls?.();

      if (!newFunctionCalls || newFunctionCalls.length === 0) {
        finalText = response.text();
        Logger.command(ctx.from?.id, ctx.from?.first_name, `[ENGINE] Texto final (${(finalText || '').length} chars)`);
        break;
      }

      // Adiciona a resposta da model ao histórico (com functionCall)
      const newModelParts = [];
      const responseText = response.text();
      if (responseText) newModelParts.push({ text: responseText });
      for (const fc of newFunctionCalls) {
        newModelParts.push({ functionCall: { name: fc.name, args: fc.args } });
      }
      conversationHistory.push({ role: 'model', parts: newModelParts });

      // ===== SCRATCHPAD: ADICIONAR NOVOS PASSOS DO LOOP =====
      let currentStepOffset = 0;
      if (spRef && chatId) {
        currentStepOffset = scratchpad.getScratchpad(chatId)?.steps.length || 0;
        for (const fc of newFunctionCalls) {
          scratchpad.addStep(chatId, getStepName(fc), fc.name);
        }
        scratchpad.updateTotalSteps(chatId, currentStepOffset + newFunctionCalls.length + loops);
      }

      // Executa tools e envia functionResponse com histórico
      const execResult = await executeWithFunctionCalls(ctx, model, conversationHistory, newFunctionCalls, spRef, currentStepOffset);
      response = execResult.response;
      allToolResults = allToolResults.concat(execResult.toolResults);

      await ctx.replyWithChatAction('typing').catch(() => {});
    }

    if (!finalText && response) {
      finalText = response.text();
    }

    // ===== SCRATCHPAD: FINALIZAR E ANEXAR PROGRESSO =====
    if (spRef && chatId) {
      const sp = scratchpad.getScratchpad(chatId);
      if (sp) {
        const hasFailures = sp.failedSteps > 0;
        const statusFinal = hasFailures ? 'failed' : 'completed';
        scratchpad.finishScratchpad(chatId, statusFinal, (finalText || '').slice(0, 300));

        // Se a tarefa foi complexa (3+ passos), anexa o progresso ao final da resposta
        if (sp.steps.length >= 3) {
          const progressText = scratchpad.formatScratchpad(chatId);
          if (progressText && finalText) {
            finalText = finalText + '\n\n━━━━━━━━━━━━━━━━━━━━━━━━━━━\n' + progressText;
          } else if (progressText) {
            finalText = progressText;
          }
          Logger.command(ctx.from?.id, ctx.from?.first_name, `[SCRATCHPAD] Anexado progresso (${sp.completedSteps}/${sp.totalSteps} passos)`);
        }
      }
    }

    // ===== VERIFICA SE O GEMINI RESUMIU O RESULTADO DE ALGUMA FERRAMENTA =====
    // Se a resposta do Gemini for muito curta comparada ao resultado de uma ferramenta,
    // significa que ele RESUMIU em vez de mostrar o conteúdo. Anexa o resultado real.
    if (finalText && finalText.length < 500 && allToolResults.length > 0) {
      for (const tr of allToolResults) {
        if (tr.sucesso && tr.mensagem && tr.mensagem.length > 300) {
          // Gemini resumiu! Inclui o resultado real da ferramenta na resposta
          finalText = finalText + '\n\n' + tr.mensagem;
          Logger.command(ctx.from?.id, ctx.from?.first_name, `[ENGINE] Anexando resultado de ${tr.toolName} (${tr.mensagem.length} chars)`);
        }
      }
    }

  } else if (planResult.plan) {
    // Planejamento não retornou tools — usa o plano como prompt e executa
    const contents = [...userContents, { role: 'user', parts: [{ text: planResult.plan }] }];
    const result = await trackedGenerate(model, { contents });
    finalText = result.response.text();
  }

  // ===== FASE 4: VALIDAR =====
  if (finalText && finalText.length > 20) {
    try {
      const validateContents = [
        ...userContents,
        { role: 'user', parts: [{ text: `VALIDE ESTA RESPOSTA: "${finalText.slice(0, 500)}"

Responda apenas SIM se a resposta estiver correta, completa e coerente.
Responda NAO se tiver algum problema, e explique o que corrigir.` }] },
      ];

      const valResult = await trackedGenerate(model, { contents: validateContents });
      const validationText = (valResult.response.text() || '').toLowerCase();

      if (validationText.includes('nao') && !validationText.includes('sim')) {
        Logger.command(ctx.from?.id, ctx.from?.first_name, `[ENGINE] Corrigindo resposta...`);
        const corrected = await trackedGenerate(model, {
          contents: [
            ...userContents,
            { role: 'user', parts: [{ text: `Corrija esta resposta: "${finalText.slice(0, 500)}"

Feedback do validador: ${validationText.slice(0, 500)}` }] },
          ],
        });
        const ct = corrected.response.text();
        if (ct && ct.length > 10) finalText = ct;
      }
    } catch (e) {
      Logger.warn(`[ENGINE] Erro na validacao: ${e.message}`);
    }
  }

  // ===== FALLOUT =====
  if (!finalText) {
    try {
      const r = await trackedGenerate(model, {
        contents: [
          ...userContents,
          { role: 'user', parts: [{ text: 'Resuma em portugues: o que foi feito e os resultados. Seja sarcastica.' }] },
        ],
      });
      finalText = r.response.text();
    } catch (e) {
      finalText = 'Pronto, fiz o que pediu! Qualquer coisa, e so falar. ;)';
    }
  }

  return finalText || 'Hmm, nao sei o que dizer.';
}

module.exports = {
  processWithTools,
};
