/**
 * 🔄 RAM TELEGRAM - SISTEMA DE AUTO-CORREÇÃO
 * Quando uma ferramenta falha, tenta automaticamente abordagens alternativas
 * antes de reportar o erro ao Gemini
 * 
 * Fluxo:
 * 1. Ferramenta retorna { sucesso: false, mensagem: "..." }
 * 2. Auto-correção verifica se há regra de correção para aquela ferramenta/erro
 * 3. Se sim, executa a correção e retorna o novo resultado
 * 4. Se a correção também falhar, retorna o erro original + info da tentativa
 */

const Logger = require('../middleware/logger');
const { executeTool } = require('./tools');

/**
 * Tenta corrigir um erro de ferramenta automaticamente
 * 
 * @param {object} ctx - Contexto do Telegraf
 * @param {string} toolName - Nome da ferramenta que falhou
 * @param {object} args - Argumentos originais
 * @param {object} originalResult - Resultado original { sucesso, mensagem }
 * @returns {Promise<{sucesso: boolean, mensagem: string, corrigido: boolean, tentativas: Array}>}
 */
async function autoCorrect(ctx, toolName, args, originalResult) {
  const errorMsg = (originalResult.mensagem || '').toLowerCase();
  const loggerTag = `[AUTOCORRECT:${toolName}]`;

  Logger.command(ctx.from?.id, ctx.from?.first_name, `${loggerTag} Analisando erro: ${errorMsg.slice(0, 80)}...`);

  // ===== CORREÇÕES POR FERRAMENTA =====
  switch (toolName) {

    // ==========================================
    // EXECUTAR_COMANDO_SHELL
    // ==========================================
    case 'executar_comando_shell': {
      const comando = (args.comando || '').trim();

      // Erro: comando não encontrado
      if (errorMsg.includes('not found') || errorMsg.includes('não encontrado') || errorMsg.includes('not recognized')) {
        Logger.command(ctx.from?.id, ctx.from?.first_name, `${loggerTag} Tentando com caminho completo...`);
        return await attemptFix(ctx, toolName, {
          ...args,
          comando: `cmd /c "${comando}"`,
        }, originalResult, `Tentei executar com cmd /c`);
      }

      // Erro: permissão negada
      if (errorMsg.includes('permission') || errorMsg.includes('acesso negado') || errorMsg.includes('403')) {
        Logger.command(ctx.from?.id, ctx.from?.first_name, `${loggerTag} Tentando com powershell...`);
        return await attemptFix(ctx, toolName, {
          ...args,
          comando: `powershell -Command "${comando}"`,
        }, originalResult, `Tentei com PowerShell`);
      }

      // Erro: caminho não encontrado
      if (errorMsg.includes('no such file') || errorMsg.includes('caminho') || errorMsg.includes('path')) {
        Logger.command(ctx.from?.id, ctx.from?.first_name, `${loggerTag} Tentando com cd first...`);
        return await attemptFix(ctx, toolName, {
          ...args,
          comando: `cd /d "${args.caminho || '.'}" && ${comando}`,
        }, originalResult, `Tentei mudando de diretório`);
      }

      break;
    }

    // ==========================================
    // GIT_EXECUTAR
    // ==========================================
    case 'git_executar': {
      const comando = (args.comando || '').trim();

      // Erro: no upstream branch
      if (errorMsg.includes('no upstream') || errorMsg.includes('current branch') && errorMsg.includes('upstream')) {
        Logger.command(ctx.from?.id, ctx.from?.first_name, `${loggerTag} Configurando upstream...`);
        const branch = comando.split(' ').pop() || 'main';
        return await attemptFix(ctx, toolName, {
          comando: `push --set-upstream origin ${branch}`,
        }, originalResult, `Configurei upstream para origin ${branch} e fiz push`);
      }

      // Erro: merge conflict / would be overwritten
      if (errorMsg.includes('overwritten') || errorMsg.includes('merge')) {
        Logger.command(ctx.from?.id, ctx.from?.first_name, `${loggerTag} Tentando stash...`);
        // Primeiro stash, depois tenta de novo
        await executeTool(ctx, toolName, { comando: 'stash' }).catch(() => {});
        return await attemptFix(ctx, toolName, args, originalResult, `Fiz stash das alterações locais e tentei de novo`);
      }

      // Erro: not a git repository
      if (errorMsg.includes('not a git repository') || errorMsg.includes('git')) {
        Logger.command(ctx.from?.id, ctx.from?.first_name, `${loggerTag} Inicializando git...`);
        await executeTool(ctx, toolName, { comando: 'init' }).catch(() => {});
        return await attemptFix(ctx, toolName, args, originalResult, `Inicializei o repositório git e tentei de novo`);
      }

      // Erro: detached HEAD
      if (errorMsg.includes('detached')) {
        return await attemptFix(ctx, toolName, {
          comando: 'checkout main',
        }, originalResult, `Tentei voltar pra branch main`);
      }

      break;
    }

    // ==========================================
    // PESQUISAR_WEB
    // ==========================================
    case 'pesquisar_web': {
      const query = (args.query || '').trim();

      // Sem resultados ou poucos resultados
      if (errorMsg.includes('não encontrei') || errorMsg.includes('nenhum resultado') || originalResult.dados?.length === 0) {
        // Tenta em inglês
        const englishQuery = query
          .replace(/[àáâãä]/g, 'a').replace(/[èéêë]/g, 'e').replace(/[ìíîï]/g, 'i')
          .replace(/[òóôõö]/g, 'o').replace(/[ùúûü]/g, 'u').replace(/[ç]/g, 'c');

        Logger.command(ctx.from?.id, ctx.from?.first_name, `${loggerTag} Tentando em ingles: "${englishQuery}"`);
        const result = await executeTool(ctx, toolName, { ...args, query: englishQuery });

        if (result.sucesso && result.dados?.length > 0) {
          return { ...result, corrigido: true, tentativas: [`Busca em português falhou, tentei em inglês: "${englishQuery}"`] };
        }

        // Tenta com termos simplificados
        const simplified = query.split(' ').filter(w => w.length > 3).join(' ');
        if (simplified !== query) {
          Logger.command(ctx.from?.id, ctx.from?.first_name, `${loggerTag} Tentando simplificado: "${simplified}"`);
          const result2 = await executeTool(ctx, toolName, { ...args, query: simplified });
          if (result2.sucesso && result2.dados?.length > 0) {
            return { ...result2, corrigido: true, tentativas: [`Busca original falhou, tentei simplificada: "${simplified}"`] };
          }
        }

        // Tenta a primeira palavra-chave principal
        const mainWords = query.split(' ').filter(w => w.length > 4);
        if (mainWords.length > 0 && mainWords.join(' ') !== query) {
          Logger.command(ctx.from?.id, ctx.from?.first_name, `${loggerTag} Tentando palavras-chave: "${mainWords.join(' ')}"`);
          const result3 = await executeTool(ctx, toolName, { ...args, query: mainWords.join(' ') });
          if (result3.sucesso && result3.dados?.length > 0) {
            return { ...result3, corrigido: true, tentativas: [`Tentei com palavras-chave principais: "${mainWords.join(' ')}"`] };
          }
        }

        return {
          sucesso: false,
          mensagem: originalResult.mensagem,
          corrigido: false,
          tentativas: ['Inglês', 'Simplificado', 'Palavras-chave'],
        };
      }

      break;
    }

    // ==========================================
    // LER_PAGINA
    // ==========================================
    case 'ler_pagina': {
      const url = args.url || '';

      // Página dinâmica/JavaScript → tenta navegar_web
      if (errorMsg.includes('dinâmica') || errorMsg.includes('javascript') || errorMsg.includes('js') || errorMsg.includes('conteúdo') || errorMsg.includes('extrair')) {
        Logger.command(ctx.from?.id, ctx.from?.first_name, `${loggerTag} Pagina JS/dinamica, tentando navegar_web...`);
        const result = await executeTool(ctx, 'navegar_web', { url, acao: 'texto' });
        if (result.sucesso) {
          return { ...result, corrigido: true, tentativas: [`ler_pagina falhou (JS), usei navegar_web`] };
        }

        // Tenta screenshot ao menos
        Logger.command(ctx.from?.id, ctx.from?.first_name, `${loggerTag} navegar_web texto falhou, tentando screenshot...`);
        const screenshotResult = await executeTool(ctx, 'navegar_web', { url, acao: 'screenshot' });
        if (screenshotResult.sucesso) {
          return {
            sucesso: true,
            mensagem: `📸 Não consegui extrair texto, mas tirei um print da página.\n${screenshotResult.mensagem}`,
            corrigido: true,
            tentativas: [`ler_pagina e navegar_web (texto) falharam, tirei screenshot`],
          };
        }

        return {
          sucesso: false,
          mensagem: `Não foi possível acessar ${url}. Tentei ler_pagina, navegar_web, e screenshot, todos falharam.`,
          corrigido: false,
          tentativas: ['ler_pagina', 'navegar_web (texto)', 'navegar_web (screenshot)'],
        };
      }

      break;
    }

    // ==========================================
    // BAIXAR_DA_INTERNET
    // ==========================================
    case 'baixar_da_internet': {
      const url = args.url || '';

      // Erro 403 / proibido → tenta com headers diferentes
      if (errorMsg.includes('403') || errorMsg.includes('forbidden') || errorMsg.includes('proibido')) {
        Logger.command(ctx.from?.id, ctx.from?.first_name, `${loggerTag} 403, tentando com headers mobile...`);
        // A ferramenta já tem User-Agent, mas tenta sem HEAD request
        return await attemptFix(ctx, toolName, {
          ...args,
          url: url.replace('http://', 'https://'),
        }, originalResult, `Tentei com HTTPS`);
      }

      // Erro de timeout
      if (errorMsg.includes('timeout') || errorMsg.includes('esgotado') || errorMsg.includes('ETIMEDOUT')) {
        Logger.command(ctx.from?.id, ctx.from?.first_name, `${loggerTag} Timeout, tentando URL alternativa...`);
        // Tenta sem query params
        const cleanUrl = url.split('?')[0];
        if (cleanUrl !== url) {
          return await attemptFix(ctx, toolName, {
            ...args,
            url: cleanUrl,
          }, originalResult, `Tentei sem parâmetros na URL`);
        }

        // Tenta com protocolo diferente
        const altUrl = url.startsWith('https://') 
          ? url.replace('https://', 'http://')
          : url.replace('http://', 'https://');
        if (altUrl !== url) {
          return await attemptFix(ctx, toolName, {
            ...args,
            url: altUrl,
          }, originalResult, `Tentei com protocolo alternativo`);
        }

        return {
          sucesso: false,
          mensagem: `Download falhou por timeout. Tentei com URL alternativa, sem sucesso.`,
          corrigido: false,
          tentativas: ['URL limpa', 'Protocolo alternativo'],
        };
      }

      break;
    }

    // ==========================================
    // EXECUTAR_CODIGO
    // ==========================================
    case 'executar_codigo': {
      const codigo = (args.codigo || '').trim();

      // Erro de sintaxe
      if (errorMsg.includes('syntax') || errorMsg.includes('unexpected') || errorMsg.includes('reference')) {
        Logger.command(ctx.from?.id, ctx.from?.first_name, `${loggerTag} Erro de sintaxe, tentando corrigir...`);

        // Tenta envolver em try/catch
        const wrappedCode = `try {\n${codigo}\n} catch(e) {\n  console.log('Erro:', e.message);\n}`;
        const result = await executeTool(ctx, toolName, { codigo: wrappedCode });
        if (result.sucesso) {
          return { ...result, corrigido: true, tentativas: [`Envolvi o código em try/catch`] };
        }

        // Tenta adicionar ponto e vírgula no final
        const fixedCode = codigo.endsWith(';') || codigo.endsWith('}') ? codigo : codigo + ';';
        if (fixedCode !== codigo) {
          const result2 = await executeTool(ctx, toolName, { codigo: fixedCode });
          if (result2.sucesso) {
            return { ...result2, corrigido: true, tentativas: [`Adicionei ponto e vírgula`] };
          }
        }

        return {
          sucesso: false,
          mensagem: originalResult.mensagem,
          corrigido: false,
          tentativas: ['try/catch', 'ponto e vírgula'],
        };
      }

      // Timeout
      if (errorMsg.includes('time') || errorMsg.includes('limite')) {
        // Tenta simplificar (remover loops)
        const simplified = codigo
          .replace(/for\s*\([^)]+\)\s*\{[^}]*\}/g, 'console.log("loop removido")')
          .replace(/while\s*\([^)]+\)\s*\{[^}]*\}/g, 'console.log("loop removido")');
        if (simplified !== codigo) {
          Logger.command(ctx.from?.id, ctx.from?.first_name, `${loggerTag} Timeout, tentando sem loops...`);
          return await attemptFix(ctx, toolName, { codigo: simplified }, originalResult, `Removi loops que causaram timeout`);
        }
      }

      break;
    }

    // ==========================================
    // EXECUTAR_COMANDO (comandos do bot)
    // ==========================================
    case 'executar_comando': {
      const cmd = (args.comando || '').trim();
      const errorLc = originalResult.mensagem.toLowerCase();

      // Comando não reconhecido
      if (errorLc.includes('nao reconhecido') || errorLc.includes('não encontrado')) {
        // Tenta com underscore
        const withUnderscore = cmd.replace(/[-]/g, '_');
        if (withUnderscore !== cmd) {
          return await attemptFix(ctx, toolName, { comando: withUnderscore, argumentos: args.argumentos }, originalResult, `Tentei com underscore`);
        }

        // Tenta sem acentos
        const noAccents = cmd.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        if (noAccents !== cmd) {
          return await attemptFix(ctx, toolName, { comando: noAccents, argumentos: args.argumentos }, originalResult, `Tentei sem acentos`);
        }
      }

      break;
    }

    // ==========================================
    // PESQUISAR_GITHUB
    // ==========================================
    case 'pesquisar_github': {
      // Erro 403 (rate limit) → tenta pesquisar_web como fallback
      if (errorMsg.includes('403') || errorMsg.includes('limite') || errorMsg.includes('rate')) {
        Logger.command(ctx.from?.id, ctx.from?.first_name, `${loggerTag} Rate limit, tentando pesquisar_web como fallback...`);
        const query = (args.query || '');
        const result = await executeTool(ctx, 'pesquisar_web', { query: `${query} github repository`, quantidade: args.quantidade || 5 });
        if (result.sucesso && result.dados?.length > 0) {
          return {
            ...result,
            sucesso: true,
            mensagem: `🐙 *GitHub (via web)* - API rate limit atingido, usei pesquisa web:\n\n${result.mensagem}`,
            corrigido: true,
            tentativas: ['GitHub API rate limit, usei pesquisar_web'],
          };
        }
      }

      break;
    }

    // ==========================================
    // Navegar_web
    // ==========================================
    case 'navegar_web': {
      // Se navegador falhou por timeout, tenta ler_pagina como fallback
      if (errorMsg.includes('timeout') || errorMsg.includes('esgotado')) {
        Logger.command(ctx.from?.id, ctx.from?.first_name, `${loggerTag} Timeout, tentando ler_pagina como fallback...`);
        return await attemptFix(ctx, 'ler_pagina', { url: args.url }, originalResult, `navegar_web timeout, usei ler_pagina como fallback`);
      }
      break;
    }

    // ==========================================
    // CRIAR_PROJETO
    // ==========================================
    case 'criar_projeto': {
      // Erro de compactação → tenta com npm init primeiro ou método alternativo
      if (errorMsg.includes('compactar') || errorMsg.includes('powershell') || errorMsg.includes('zip')) {
        Logger.command(ctx.from?.id, ctx.from?.first_name, `${loggerTag} Erro de compactacao...`);
        return {
          sucesso: false,
          mensagem: `${originalResult.mensagem}\n\n💡 Dica: Os arquivos foram criados mas não consegui compactar. Tente /ia executar_comando_shell pra compactar manualmente.`,
          corrigido: false,
          tentativas: ['Compress-Archive', 'tar'],
        };
      }
      break;
    }

    // ==========================================
    // SPAWN_AGENTE
    // ==========================================
    case 'spawn_agente': {
      // Se sub-agente falhou, tenta executar a tarefa diretamente
      if (errorMsg.includes('erro') || errorMsg.includes('fail')) {
        const instrucao = (args.instrucao || '');
        Logger.command(ctx.from?.id, ctx.from?.first_name, `${loggerTag} Sub-agente falhou, tentando executar diretamente...`);

        // Tenta com pesquisar_web
        const result = await executeTool(ctx, 'pesquisar_web', { query: instrucao.slice(0, 100) });
        if (result.sucesso) {
          return { ...result, corrigido: true, tentativas: ['Sub-agente falhou, usei pesquisar_web diretamente'] };
        }
      }
      break;
    }
  }

  // Nenhuma correção encontrada, retorna original
  return {
    ...originalResult,
    corrigido: false,
    tentativas: [],
  };
}

/**
 * Helper: tenta uma correção e retorna resultado estruturado
 */
async function attemptFix(ctx, toolName, args, originalResult, correctionDescription) {
  try {
    const result = await executeTool(ctx, toolName, args);
    if (result.sucesso) {
      Logger.command(ctx.from?.id, ctx.from?.first_name, `[AUTOCORRECT] ✅ Correção bem-sucedida: ${correctionDescription}`);
      return {
        ...result,
        corrigido: true,
        tentativas: [correctionDescription],
      };
    }

    Logger.command(ctx.from?.id, ctx.from?.first_name, `[AUTOCORRECT] ❌ Correção falhou: ${correctionDescription}`);
    return {
      ...originalResult,
      corrigido: false,
      tentativas: [correctionDescription],
    };
  } catch (err) {
    Logger.warn(`[AUTOCORRECT] Erro na tentativa: ${err.message}`);
    return {
      ...originalResult,
      corrigido: false,
      tentativas: [correctionDescription],
    };
  }
}

module.exports = {
  autoCorrect,
};