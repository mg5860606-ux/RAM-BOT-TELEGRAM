/**
 * 🛠️ RAM TELEGRAM - FERRAMENTAS DO AGENTE
 * Registro central de ferramentas que a IA pode usar
 * Cada ferramenta tem: definição (pro Gemini) + handler (execução)
 */

const config = require('../config');
const Logger = require('../middleware/logger');
const axios = require('axios');
const cheerio = require('cheerio');
const vm = require('vm');
const path = require('path');
const fs = require('fs');
const { exec } = require('child_process');
const puppeteer = require('puppeteer');
const { agendar, cancelar, listar } = require('./scheduler');
const { addLesson } = require('./feedback');

// ===== CONSTANTES DE SEGURANÇA =====
const PROJECT_ROOT = path.resolve(__dirname, '../..'); // C:\ram-telegram
const OWNER_ID = config.ownerId;

// ========== DEFINIÇÕES DAS FERRAMENTAS (para o Gemini) ==========

const TOOLS = {
  functionDeclarations: [
    {
      name: 'banir_usuario',
      description: 'Bane um usuário do grupo permanentemente. Requer ser admin do grupo.',
      parameters: {
        type: 'OBJECT',
        properties: {
          user_id: { type: 'INTEGER', description: 'ID numérico do usuário a ser banido' },
          motivo: { type: 'STRING', description: 'Motivo do banimento (opcional)' },
        },
        required: ['user_id'],
      },
    },
    {
      name: 'mutar_usuario',
      description: 'Silencia um usuário no grupo (impede de enviar mensagens). Requer ser admin.',
      parameters: {
        type: 'OBJECT',
        properties: {
          user_id: { type: 'INTEGER', description: 'ID numérico do usuário' },
          tempo: { type: 'INTEGER', description: 'Tempo em minutos (padrão 60, use 0 para indefinido)' },
        },
        required: ['user_id'],
      },
    },
    {
      name: 'desmutar_usuario',
      description: 'Remove o silêncio de um usuário no grupo. Requer ser admin.',
      parameters: {
        type: 'OBJECT',
        properties: {
          user_id: { type: 'INTEGER', description: 'ID numérico do usuário' },
        },
        required: ['user_id'],
      },
    },
    {
      name: 'promover_usuario',
      description: 'Promove um usuário a administrador do grupo. Requer ser dono ou admin com permissão.',
      parameters: {
        type: 'OBJECT',
        properties: {
          user_id: { type: 'INTEGER', description: 'ID numérico do usuário' },
        },
        required: ['user_id'],
      },
    },
    {
      name: 'rebaixar_usuario',
      description: 'Rebaixa um administrador a membro comum. Requer ser dono ou admin com permissão.',
      parameters: {
        type: 'OBJECT',
        properties: {
          user_id: { type: 'INTEGER', description: 'ID numérico do usuário' },
        },
        required: ['user_id'],
      },
    },
    {
      name: 'apagar_mensagem',
      description: 'Apaga uma mensagem específica do grupo. Requer ser admin.',
      parameters: {
        type: 'OBJECT',
        properties: {
          message_id: { type: 'INTEGER', description: 'ID da mensagem a ser apagada' },
        },
        required: ['message_id'],
      },
    },
    {
      name: 'fechar_grupo',
      description: 'Fecha o grupo — apenas administradores podem enviar mensagens. Requer ser admin.',
      parameters: { type: 'OBJECT', properties: {} },
    },
    {
      name: 'abrir_grupo',
      description: 'Abre o grupo — todos os membros podem enviar mensagens. Requer ser admin.',
      parameters: { type: 'OBJECT', properties: {} },
    },
    {
      name: 'advertir_usuario',
      description: 'Dá uma advertência a um usuário (3 advertências = ban automático). Requer ser admin.',
      parameters: {
        type: 'OBJECT',
        properties: {
          user_id: { type: 'INTEGER', description: 'ID numérico do usuário' },
          motivo: { type: 'STRING', description: 'Motivo da advertência (opcional)' },
        },
        required: ['user_id'],
      },
    },
    {
      name: 'marcar_todos',
      description: 'Marca/notifica todos os membros do grupo com uma mensagem (totag/hidetag). Requer ser admin.',
      parameters: {
        type: 'OBJECT',
        properties: {
          mensagem: { type: 'STRING', description: 'Texto da mensagem que marcará todos' },
        },
        required: ['mensagem'],
      },
    },
    {
      name: 'buscar_usuario',
      description: 'Busca um usuário no grupo por nome ou @username. Retorna ID e informações do usuário.',
      parameters: {
        type: 'OBJECT',
        properties: {
          termo: { type: 'STRING', description: 'Nome ou @username (sem @) para buscar' },
        },
        required: ['termo'],
      },
    },
    {
      name: 'listar_admins',
      description: 'Lista os administradores do grupo com nomes e IDs.',
      parameters: { type: 'OBJECT', properties: {} },
    },
    {
      name: 'enviar_mensagem',
      description: 'Envia uma mensagem no chat atual.',
      parameters: {
        type: 'OBJECT',
        properties: {
          texto: { type: 'STRING', description: 'Texto da mensagem a ser enviada' },
        },
        required: ['texto'],
      },
    },
        // ===== FERRAMENTAS DE COMANDOS =====
    {
      name: 'executar_comando',
      description: 'EXECUTA QUALQUER COMANDO DO BOT. Use para: /play (baixar musica), /clima (clima), /encurtar (encurtar link), /avisar (avisar membro), /s (fazer figurinha), /toimg (converter figurinha), /ping, /perfil, /channel, /status, /rankativo, /dono, /eununca, /enquete, etc. Passe o nome do comando SEM a barra e os argumentos.',
      parameters: {
        type: 'OBJECT',
        properties: {
          comando: { type: 'STRING', description: 'Nome do comando SEM a barra (ex: play, clima, encurtar, perfil, ping)' },
          argumentos: { type: 'STRING', description: 'Argumentos do comando (ex: "alone" para /play alone, "São Paulo" para /clima São Paulo)' },
        },
        required: ['comando'],
      },
    },
    {
      name: 'listar_comandos',
      description: 'Lista TODOS os comandos disponíveis no bot, agrupados por categoria. Use para saber o que o bot pode fazer.',
      parameters: { type: 'OBJECT', properties: { categoria: { type: 'STRING', description: 'Categoria opcional para filtrar: admin, membros, jogos, todos (padrão)' } } },
    },
    // ===== FERRAMENTAS AUTÔNOMAS =====
    {
      name: 'baixar_da_internet',
      description: 'BAIXA QUALQUER TIPO DE ARQUIVO da internet e ENVIA no chat. Use para QUALQUER COISA: fotos, videos, musicas, audios, PDFs, livros, documentos, ZIPs, executaveis, programas, scripts, arquivos de sites, GitHub, Mediafire, Google Drive (publico), imgur, flickr, qualquer URL publica. O bot detecta automaticamente o tipo e envia do jeito certo.',
      parameters: {
        type: 'OBJECT',
        properties: {
          url: { type: 'STRING', description: 'URL completa do arquivo para baixar (qualquer site, qualquer tipo de arquivo)' },
          legenda: { type: 'STRING', description: 'Legenda opcional (ex: o nome do arquivo ou descricao)' },
        },
        required: ['url'],
      },
    },
    // ===== GERAÇÃO DE IMAGEM =====
    {
      name: 'gerar_imagem',
      description: 'Gera uma IMAGEM a partir de uma descrição textual. Use quando pedirem: "desenha", "cria uma imagem", "gera uma foto", "faz um desenho". A imagem é gerada e enviada no chat.',
      parameters: {
        type: 'OBJECT',
        properties: {
          descricao: { type: 'STRING', description: 'Descrição detalhada do que desenhar/gerar (em português ou inglês)' },
        },
        required: ['descricao'],
      },
    },
    // ===== EXECUÇÃO DE CÓDIGO =====
    {
      name: 'executar_codigo',
      description: 'EXECUTA código JavaScript em ambiente seguro (sandbox). Use para: cálculos, transformar dados, scripts rápidos, testar lógica. NÃO use para acessar arquivos ou rede.',
      parameters: {
        type: 'OBJECT',
        properties: {
          codigo: { type: 'STRING', description: 'Código JavaScript para executar. Pode usar: console.log, Math, JSON, Date, Array, String, Number, Boolean, Object, RegExp, Map, Set, Promise, parseInt, parseFloat, isNaN, isFinite, Error, setTimeout (limitado), clearTimeout, setInterval, clearInterval' },
        },
        required: ['codigo'],
      },
    },
    // ===== AÇÕES AGENDADAS =====
    {
      name: 'agendar_acao',
      description: 'AGENDA uma mensagem/lembrete para ser enviado no futuro. Use quando pedirem: "me lembre", "agenda", "daqui a X minutos", "amanhã", "mais tarde". O bot envia a mensagem automaticamente quando o tempo acabar.',
      parameters: {
        type: 'OBJECT',
        properties: {
          texto: { type: 'STRING', description: 'Texto do lembrete/mensagem a ser enviado quando o tempo acabar' },
          minutos: { type: 'INTEGER', description: 'Quantos minutos no futuro agendar (mínimo 1, máximo 43200 = 30 dias)' },
          recorrente: { type: 'BOOLEAN', description: 'Se deve repetir (true = repete a cada X minutos, false = uma vez só)' },
        },
        required: ['texto', 'minutos'],
      },
    },
    {
      name: 'listar_agendadas',
      description: 'Lista todas as tarefas agendadas/lembretes pendentes neste chat.',
      parameters: { type: 'OBJECT', properties: {} },
    },
    {
      name: 'cancelar_agendada',
      description: 'Cancela uma tarefa agendada pelo ID. Use listar_agendadas primeiro para ver os IDs.',
      parameters: {
        type: 'OBJECT',
        properties: {
          id: { type: 'INTEGER', description: 'ID numérico da tarefa a cancelar' },
        },
        required: ['id'],
      },
    },
    // ===== FEEDBACK =====
    {
      name: 'aprender_feedback',
      description: 'ARMAZENA uma correção/aprendizado para não repetir o mesmo erro. Use quando o usuário te corrigir sobre algo. Salva o contexto e a correção pra você lembrar na próxima.',
      parameters: {
        type: 'OBJECT',
        properties: {
          contexto: { type: 'STRING', description: 'O que foi perguntado ou feito que gerou a correção' },
          correcao: { type: 'STRING', description: 'A correção que o usuário deu - o que deveria ter sido feito/resposta' },
        },
        required: ['contexto', 'correcao'],
      },
    },
    // ===== GITHUB =====
    {
      name: 'pesquisar_github',
      description: 'Pesquisa REPOSITÓRIOS no GitHub usando a API oficial. Use quando pedirem: "busca no GitHub", "acha um repo", "encontra um projeto no GitHub", "baixa um bot do GitHub". Retorna repos com stars, descricao e link pra baixar o ZIP.',
      parameters: {
        type: 'OBJECT',
        properties: {
          query: { type: 'STRING', description: 'Termo de busca (ex: "whatsapp bot", "telegram bot", "node js bot"). Pode ser em ingles ou portugues.' },
          quantidade: { type: 'INTEGER', description: 'Quantidade de resultados (1-8, padrao 5)' },
          baixar_primeiro: { type: 'BOOLEAN', description: 'Se true, baixa automaticamente o primeiro resultado como ZIP e envia no chat. Se false, so lista os resultados (padrao: false)' },
        },
        required: ['query'],
      },
    },
    {
      name: 'pesquisar_web',
      description: 'Pesquisa na internet sobre qualquer assunto e retorna resultados atuais. Use quando precisar de informações atualizadas, notícias, ou algo que você não sabe.',
      parameters: {
        type: 'OBJECT',
        properties: {
          query: { type: 'STRING', description: 'Termo de busca (em português ou inglês)' },
          quantidade: { type: 'INTEGER', description: 'Quantidade de resultados (1-5, padrão 3)' },
        },
        required: ['query'],
      },
    },
    {
      name: 'ler_pagina',
      description: 'Lê o conteúdo completo de uma página da web e retorna o texto principal. Use depois de pesquisar_web para obter detalhes de um resultado.',
      parameters: {
        type: 'OBJECT',
        properties: {
          url: { type: 'STRING', description: 'URL completa da página para ler' },
        },
        required: ['url'],
      },
    },
    // ===== BROWSER AUTOMATION (PUPPETEER) =====
    {
      name: 'navegar_web',
      description: '🌐 ABRE UM SITE COM NAVEGADOR REAL (Puppeteer/Chrome). Use quando ler_pagina nao conseguir extrair conteúdo (sites com JavaScript pesado, React, Vue, Angular). Navega até a URL, espera o JS renderizar, e retorna o texto da página ou uma screenshot.',
      parameters: {
        type: 'OBJECT',
        properties: {
          url: { type: 'STRING', description: 'URL completa do site para navegar (ex: "https://exemplo.com")' },
          acao: { type: 'STRING', description: 'Ação opcional: "texto" (padrão, extrai texto), "screenshot" (tira print da tela e envia), "titulo" (só o título da página)' },
          esperar: { type: 'INTEGER', description: 'Tempo em segundos para esperar APÓS o carregamento antes de executar a ação. Útil para sites com animações ou carregamento lento (padrão: 2, máx: 15)' },
        },
        required: ['url'],
      },
    },
    // ===== FERRAMENTAS DE SISTEMA (NÍVEL FREEUFF) =====
    {
      name: 'executar_comando_shell',
      description: '⚠️ EXECUTA COMANDOS NO TERMINAL/SHELL DO PC INTEIRO. Use para rodar scripts, npm, git, ffmpeg, criar pastas, acessar QUALQUER pasta do computador. APENAS o dono pode usar. O comando roda na pasta que o bot está (C:\\ram-telegram), mas pode acessar qualquer lugar com cd.',
      parameters: {
        type: 'OBJECT',
        properties: {
          comando: { type: 'STRING', description: 'Comando shell para executar (ex: "npm install", "dir C:\\Users", "type C:\\Users\\Desktop\\arquivo.txt"). Máximo 500 caracteres.' },
          tempo_maximo: { type: 'INTEGER', description: 'Tempo máximo em segundos (1-60, padrão 15). Para comandos demorados como instalação, use 30 ou 60.' },
        },
        required: ['comando'],
      },
    },
    {
      name: 'ler_arquivo',
      description: 'Lê o conteúdo de QUALQUER arquivo do PC INTEIRO. Use para mostrar logs, configs, documentos, códigos, fotos (em base64), qualquer arquivo. Retorna o conteúdo do arquivo (máx 5MB).',
      parameters: {
        type: 'OBJECT',
        properties: {
          caminho: { type: 'STRING', description: 'CAMINHO COMPLETO no PC (ex: "C:\\Users\\CORVO\\Desktop\\arquivo.txt", "C:\\Users\\CORVO\\Documents\\foto.jpg"). Use \\\\ ou / para separar pastas.' },
        },
        required: ['caminho'],
      },
    },
    {
      name: 'escrever_arquivo',
      description: '⚠️ CRIA OU SOBRESCREVE um arquivo em QUALQUER LUGAR do PC. APENAS o dono pode usar. Use para criar scripts, editar documentos, salvar conversas, baixar arquivos no PC. CUIDADO: sobrescreve arquivos existentes!',
      parameters: {
        type: 'OBJECT',
        properties: {
          caminho: { type: 'STRING', description: 'CAMINHO COMPLETO para salvar (ex: "C:\\Users\\CORVO\\Desktop\\novo_arquivo.txt"). Use \\\\ ou / para separar pastas.' },
          conteudo: { type: 'STRING', description: 'Conteúdo completo do arquivo a ser escrito' },
        },
        required: ['caminho', 'conteudo'],
      },
    },
    {
      name: 'listar_diretorio',
      description: 'Lista arquivos e pastas de QUALQUER diretório do PC. Use para ver estrutura de pastas, navegar no computador, encontrar arquivos.',
      parameters: {
        type: 'OBJECT',
        properties: {
          caminho: { type: 'STRING', description: 'CAMINHO COMPLETO da pasta (ex: "C:\\Users\\CORVO\\Desktop", "C:\\Windows", "D:\\"))' },
        },
        required: ['caminho'],
      },
    },
    // ===== FERRAMENTAS DE PC (ACESSO TOTAL) =====
    {
      name: 'pesquisar_pc',
      description: '🔍 PROCURA ARQUIVOS EM TODO O PC pelo nome. Use para achar fotos, videos, documentos, musicas, programas no computador inteiro. Retorna os caminhos completos dos arquivos encontrados.',
      parameters: {
        type: 'OBJECT',
        properties: {
          nome: { type: 'STRING', description: 'Nome do arquivo ou parte do nome pra buscar (ex: "foto", "documento", "instagram", "*.pdf"). Não precisa ser o nome exato.' },
          pasta: { type: 'STRING', description: 'Pasta para iniciar a busca (ex: "C:\\Users\\CORVO\\Desktop", "D:\\", "C:\\Users\\CORVO\\Pictures"). Padrão: C:\\Users (documentos do usuário)' },
          maximo: { type: 'INTEGER', description: 'Máximo de resultados (1-30, padrão 10)' },
        },
        required: ['nome'],
      },
    },
    {
      name: 'enviar_do_pc',
      description: '📤 ENVIA UM ARQUIVO DO PC DIRETO PRO CHAT. Use para mandar fotos, videos, documentos, PDFs, ZIPs, programas que estão no computador. O arquivo é enviado como documento no Telegram.',
      parameters: {
        type: 'OBJECT',
        properties: {
          caminho: { type: 'STRING', description: 'CAMINHO COMPLETO do arquivo no PC para enviar (ex: "C:\\Users\\CORVO\\Desktop\\foto.jpg"). Máximo 50MB.' },
        },
        required: ['caminho'],
      },
    },
    {
      name: 'salvar_no_pc',
      description: '💾 SALVA CONTEÚDO NO PC. Use para salvar textos, códigos, listas, qualquer coisa que o usuário quiser guardar no computador. Cria o arquivo no caminho especificado.',
      parameters: {
        type: 'OBJECT',
        properties: {
          caminho: { type: 'STRING', description: 'CAMINHO COMPLETO onde salvar (ex: "C:\\Users\\CORVO\\Desktop\\anotacoes.txt"). Cria pastas se necessário.' },
          conteudo: { type: 'STRING', description: 'Conteúdo para salvar no arquivo' },
        },
        required: ['caminho', 'conteudo'],
      },
    },
    {
      name: 'pesquisar_codigo',
      description: 'Pesquisa texto dentro de arquivos do projeto (grep/findstr). Use para buscar funções, variáveis, imports, erros, qualquer texto no código. Retorna as linhas que contêm o termo.',
      parameters: {
        type: 'OBJECT',
        properties: {
          termo: { type: 'STRING', description: 'Texto para buscar (ex: "banHandler", "Logger", "token")' },
          extensao: { type: 'STRING', description: 'Extensão opcional para filtrar (ex: "js", "json", "md"). Deixe vazio para buscar em todos.' },
          maximo: { type: 'INTEGER', description: 'Máximo de resultados (1-50, padrão 15)' },
        },
        required: ['termo'],
      },
    },
    {
      name: 'git_executar',
      description: '⚠️ EXECUTA COMANDOS GIT no repositório do projeto. APENAS o dono pode usar. Use para git status, git add, git commit, git push, git pull, git log, etc.',
      parameters: {
        type: 'OBJECT',
        properties: {
          comando: { type: 'STRING', description: 'Comando git completo sem o "git" (ex: "status", "add .", "commit -m \"mensagem\"", "push origin main")' },
        },
        required: ['comando'],
      },
    },
    // ===== PROGRAMAÇÃO =====
    {
      name: 'criar_projeto',
      description: '💻 CRIA UM PROJETO DE SOFTWARE COMPLETO AUTOMATICAMENTE! Site, bot, script, app, API, dashboard — QUALQUER COISA. A IA gera TODO o codigo, cria os arquivos, zip e envia. Use quando pedirem: "cria um bot", "faz um site", "desenvolve um sistema", "cria um script", etc. BASTA DESCREVER O QUE QUER e a IA gera tudo! Opcionalmente pode passar JSON manual para projetos especificos.',
      parameters: {
        type: 'OBJECT',
        properties: {
          nome: { type: 'STRING', description: 'Nome do projeto (ex: "meu-bot", "site-dashboard"). Se nao informado, a IA extrai da descricao.' },
          descricao: { type: 'STRING', description: 'DESCREVA o que o projeto deve fazer. Ex: "um bot de telegram que envia piadas", "uma landing page para uma cafeteria", "uma API de previsao do tempo". A IA gera o codigo automaticamente baseado nessa descricao.' },
          linguagem: { type: 'STRING', description: 'Linguagem/framework preferido (opcional). Ex: "Python", "Node.js", "HTML/CSS", "React", "PHP". Se nao informar, a IA detecta automaticamente.' },
          salvar_no_pc: { type: 'BOOLEAN', description: 'Se true, salva o ZIP no Desktop do dono (C:\\Users\\CORVO\\Desktop\\{nome}.zip) TAMBEM. Se false, so envia no chat.' },
        },
        required: ['descricao'],
      },
    },
    // ===== SUB-AGENTES =====
    {
      name: 'spawn_agente',
      description: '👥 SPAWN UM SUB-AGENTE AUTÔNOMO para executar uma tarefa ESPECÍFICA de forma INDEPENDENTE. Use quando precisar fazer MÚLTIPLAS tarefas ao mesmo tempo. Ex: pesquisar clima + baixar música simultaneamente. O sub-agente roda com suas próprias ferramentas e retorna o resultado. Spawn MULTIPLOS agentes para tarefas em PARALELO!',
      parameters: {
        type: 'OBJECT',
        properties: {
          instrucao: { type: 'STRING', description: 'Instrução clara do que o sub-agente deve fazer (ex: "pesquisa o clima em São Paulo", "baixa a música do momento no YouTube")' },
          ferramentas: { type: 'STRING', description: 'Lista de ferramentas permitidas separadas por vírgula (ex: "pesquisar_web,ler_pagina,baixar_da_internet"). Deixe vazio para permitir todas.' },
        },
        required: ['instrucao'],
      },
    },
  ],
};

// ========== HANDLERS DAS FERRAMENTAS ==========

const toolHandlers = {
  'banir_usuario': async (ctx, args) => {
    const { user_id, motivo } = args;
    await ctx.banChatMember(user_id);
    Logger.group(ctx.chat?.id, ctx.chat?.title, `${user_id} banido via IA por ${ctx.from?.first_name}`);
    return {
      sucesso: true,
      mensagem: motivo
        ? `🚫 Usuário ${user_id} banido! Motivo: ${motivo}`
        : `🚫 Usuário ${user_id} banido!`,
    };
  },

  'mutar_usuario': async (ctx, args) => {
    const { user_id, tempo } = args;
    const until = tempo ? Math.floor(Date.now() / 1000) + (tempo * 60) : undefined;
    await ctx.restrictChatMember(user_id, {
      can_send_messages: false,
      can_send_media_messages: false,
      can_send_other_messages: false,
      can_add_web_page_previews: false,
      until_date: until,
    });
    return {
      sucesso: true,
      mensagem: tempo
        ? `🔇 Usuário ${user_id} silenciado por ${tempo} minuto(s)!`
        : `🔇 Usuário ${user_id} silenciado!`,
    };
  },

  'desmutar_usuario': async (ctx, args) => {
    const { user_id } = args;
    await ctx.restrictChatMember(user_id, {
      can_send_messages: true,
      can_send_media_messages: true,
      can_send_other_messages: true,
      can_add_web_page_previews: true,
    });
    return { sucesso: true, mensagem: `🔊 Usuário ${user_id} desmutado!` };
  },

  'promover_usuario': async (ctx, args) => {
    const { user_id } = args;
    await ctx.promoteChatMember(user_id, {
      can_change_info: true, can_delete_messages: true, can_invite_users: true,
      can_restrict_members: true, can_pin_messages: true, can_promote_members: false, can_manage_video_chats: true,
    });
    return { sucesso: true, mensagem: `🆙 Usuário ${user_id} promovido a administrador!` };
  },

  'rebaixar_usuario': async (ctx, args) => {
    const { user_id } = args;
    await ctx.promoteChatMember(user_id, {
      can_change_info: false, can_delete_messages: false, can_invite_users: false,
      can_restrict_members: false, can_pin_messages: false, can_promote_members: false, can_manage_video_chats: false,
    });
    return { sucesso: true, mensagem: `🔽 Usuário ${user_id} rebaixado a membro!` };
  },

  'apagar_mensagem': async (ctx, args) => {
    const { message_id } = args;
    await ctx.telegram.deleteMessage(ctx.chat.id, message_id);
    return { sucesso: true, mensagem: `🗑️ Mensagem ${message_id} apagada!` };
  },

  'fechar_grupo': async (ctx) => {
    await ctx.setChatPermissions({
      can_send_messages: false, can_send_media_messages: false,
      can_send_other_messages: false, can_add_web_page_previews: false,
    });
    return { sucesso: true, mensagem: '🔒 Grupo fechado! Apenas administradores podem enviar mensagens.' };
  },

  'abrir_grupo': async (ctx) => {
    await ctx.setChatPermissions({
      can_send_messages: true, can_send_media_messages: true,
      can_send_other_messages: true, can_add_web_page_previews: true,
    });
    return { sucesso: true, mensagem: '🔓 Grupo aberto! Todos podem enviar mensagens.' };
  },

  'advertir_usuario': async (ctx, args) => {
    const { user_id, motivo } = args;
    const { addWarn } = require('../adm/advertencia');
    const warns = addWarn(ctx.chat.id, user_id);
    const restantes = 3 - warns;

    if (warns >= 3) {
      try {
        await ctx.banChatMember(user_id);
        Logger.group(ctx.chat?.id, ctx.chat?.title, `${user_id} banido por 3 advertências via IA`);
        return { sucesso: true, mensagem: `🚫 Usuário ${user_id} BANIDO após 3 advertências!${motivo ? ` Motivo: ${motivo}` : ''}` };
      } catch (e) {
        return { sucesso: true, mensagem: `⚠️ Usuário ${user_id} atingiu 3 advertências, mas erro ao banir: ${e.message}` };
      }
    }
    Logger.group(ctx.chat?.id, ctx.chat?.title, `${user_id} advertido via IA (${warns}/3)`);
    return { sucesso: true, mensagem: `⚠️ Advertência para ${user_id} (${warns}/3). Restam ${restantes} antes do ban.${motivo ? ` Motivo: ${motivo}` : ''}` };
  },

  'marcar_todos': async (ctx, args) => {
    const { mensagem } = args;
    try {
      const { totagHandler } = require('../adm/totag');
      ctx.message.text = `/totag ${mensagem}`;
      await totagHandler(ctx);
      return { sucesso: true, mensagem: `📢 Mensagem enviada marcando todos com: "${mensagem.slice(0, 50)}"` };
    } catch (e) {
      await ctx.reply(mensagem);
      return { sucesso: true, mensagem: '📢 Mensagem enviada (sem menção individual).' };
    }
  },

  'buscar_usuario': async (ctx, args) => {
    const { termo } = args;
    const busca = termo.toLowerCase();
    const admins = await ctx.getChatAdministrators();
    for (const a of admins) {
      const u = a.user;
      if (u.id.toString() === busca || u.first_name?.toLowerCase().includes(busca) || u.username?.toLowerCase() === busca.replace('@', '')) {
        return { sucesso: true, mensagem: `Usuário encontrado: ${u.first_name} (ID: ${u.id})`, dados: { id: u.id, nome: u.first_name, username: u.username } };
      }
    }
    return { sucesso: false, mensagem: `Usuário "${termo}" não encontrado entre os administradores.` };
  },

  'listar_admins': async (ctx) => {
    const admins = await ctx.getChatAdministrators();
    const lista = admins.filter(a => !a.user.is_bot).map(a => `${a.user.first_name} (ID: ${a.user.id})${a.user.username ? ` @${a.user.username}` : ''}`);
    return { sucesso: true, mensagem: `📋 Administradores (${lista.length}):\n${lista.join('\n')}`, dados: lista };
  },

  'enviar_mensagem': async (ctx, args) => {
    const { texto } = args;
    await ctx.reply(texto);
    return { sucesso: true, mensagem: '✅ Mensagem enviada!' };
  },

  // ===== COMANDOS =====
  'executar_comando': async (ctx, args) => {
    const { comando, argumentos } = args;
    const cmd = comando.toLowerCase().replace(/^\//, '').trim();
    const texto = argumentos ? argumentos.trim() : '';

    Logger.command(ctx.from?.id, ctx.from?.first_name, `[IA->CMD] /${cmd} ${texto}`);

    // Mapeamento de comandos para handlers
    try {
      // Comandos de membros (mais comuns)
      const memberHandlers = {
        'play': () => {
          const h = require('../membros/play');
          ctx.message.text = `/play ${texto}`;
          return h.playHandler(ctx);
        },
        'clima': () => {
          const h = require('../membros/clima');
          ctx.message.text = `/clima ${texto}`;
          return h.climaHandler(ctx);
        },
        'encurtar': () => {
          const h = require('../membros/encurtar');
          ctx.message.text = `/encurtar ${texto}`;
          return h.encurtarHandler(ctx);
        },
        'avisar': () => {
          const h = require('../membros/avisar');
          ctx.message.text = `/avisar ${texto}`;
          return h.avisarHandler(ctx);
        },
        'perfil': () => {
          const h = require('../membros/perfil');
          ctx.message.text = `/perfil ${texto}`;
          return h.perfilHandler(ctx);
        },
        'status': () => {
          const h = require('../membros/status');
          ctx.message.text = `/status ${texto}`;
          return h.statusHandler(ctx);
        },
        'channel': () => {
          const h = require('../membros/channel');
          ctx.message.text = `/channel ${texto}`;
          return h.channelHandler(ctx);
        },
        'dono': () => {
          const h = require('../membros/dono');
          ctx.message.text = `/dono ${texto}`;
          return h.donoHandler(ctx);
        },
        's': () => {
          const h = require('../membros/sticker');
          ctx.message.text = `/s ${texto}`;
          return h.stickerHandler(ctx);
        },
        'ping': () => {
          const h = require('../membros/ping');
          ctx.message.text = `/ping ${texto}`;
          return h.pingHandler(ctx);
        },
        'rankativo': () => {
          const h = require('../membros/rankativo');
          ctx.message.text = `/rankativo ${texto}`;
          return h.rankativoHandler(ctx);
        },
        'menu': () => {
          const h = require('../menus/menu');
          return h.menuHandler(ctx);
        },
        'eununca': () => {
          const h = require('../membros/eununca');
          ctx.message.text = `/eununca ${texto}`;
          return h.eununcaHandler(ctx);
        },
        'enquete': () => {
          const h = require('../membros/enquete');
          ctx.message.text = `/enquete ${texto}`;
          return h.enqueteHandler(ctx);
        },
        'toimg': () => {
          const h = require('../membros/toimg');
          ctx.message.text = `/toimg ${texto}`;
          return h.toimgHandler(ctx);
        },
        'playvid': () => {
          const h = require('../membros/playvid');
          ctx.message.text = `/playvid ${texto}`;
          return h.playvidHandler(ctx);
        },
        'jogov': () => {
          const h = require('../membros/jogovelha');
          ctx.message.text = `/jogov ${texto}`;
          return h.jogovHandler(ctx);
        },
        'alugar': () => {
          const h = require('../membros/alugar');
          ctx.message.text = `/alugar ${texto}`;
          return h.alugarHandler(ctx);
        },
      };

      if (memberHandlers[cmd]) {
        await memberHandlers[cmd]();
        return { sucesso: true, mensagem: `✅ Comando /${cmd} executado${texto ? ' com: ' + texto.slice(0, 40) : ''}!` };
      }

      // Comandos admin
      const adminHandlers = {
        'menuadm': () => {
          const h = require('../menus/menuadm');
          return h.menuadmHandler(ctx);
        },
        'soadm': () => {
          const h = require('../adm/soadm');
          ctx.message.text = `/soadm ${texto}`;
          return h.soadmHandler(ctx);
        },
        'bemvindo': () => {
          const h = require('../adm/bemvindo');
          ctx.message.text = `/bemvindo ${texto}`;
          return h.bemvindoHandler(ctx);
        },
        'legendabv': () => {
          const h = require('../adm/bemvindo');
          ctx.message.text = `/legendabv ${texto}`;
          return h.legendabvHandler(ctx);
        },
        'antilink': () => {
          const h = require('../adm/antilink');
          ctx.message.text = `/antilink ${texto}`;
          return h.antilinkHandler(ctx);
        },
        'antiporno': () => {
          const h = require('../adm/antiporno');
          ctx.message.text = `/antiporno ${texto}`;
          return h.antiPornoHandler(ctx);
        },
        'listanegra': () => {
          const h = require('../adm/listanegra');
          ctx.message.text = `/listanegra ${texto}`;
          return h.listanegraHandler(ctx);
        },
        'rmlistanegra': () => {
          const h = require('../adm/listanegra');
          ctx.message.text = `/rmlistanegra ${texto}`;
          return h.rmlistanegraHandler(ctx);
        },
        'adverter': () => {
          const h = require('../adm/advertencia');
          ctx.message.text = `/adverter ${texto}`;
          return h.adverterHandler(ctx);
        },
        'rmadverter': () => {
          const h = require('../adm/advertencia');
          ctx.message.text = `/rmadverter ${texto}`;
          return h.rmadverterHandler(ctx);
        },
        'limpar': () => {
          const h = require('../adm/limpar');
          ctx.message.text = `/limpar ${texto || '30'}`;
          return h.limparHandler(ctx);
        },
        'x9': () => {
          const h = require('../adm/x9');
          ctx.message.text = `/x9 ${texto}`;
          return h.x9Handler(ctx);
        },
      };

      if (adminHandlers[cmd]) {
        await adminHandlers[cmd]();
        return { sucesso: true, mensagem: `✅ Comando /${cmd} executado!` };
      }

      return { sucesso: false, mensagem: `Comando "${cmd}" nao reconhecido. Use /ia listar_comandos para ver todos.` };
    } catch (err) {
      Logger.warn(`[IA->CMD] Erro ao executar /${cmd}: ${err.message}`);
      return { sucesso: false, mensagem: `❌ Erro ao executar /${cmd}: ${err.message}` };
    }
  },

  'listar_comandos': async (ctx, args) => {
    const categoria = (args?.categoria || 'todos').toLowerCase();

    const comandos = {
      '🎮 DIVERSÃO': {
        condicao: true,
        lista: [
          ['/s', 'Criar figurinha (responda foto)', false],
          ['/toimg', 'Converter figurinha em foto', false],
          ['/play', 'Baixar musica do YouTube', false],
          ['/playvid', 'Baixar video do YouTube', false],
          ['/eununca', 'Jogo Eu Nunca', false],
          ['/enquete', 'Criar enquete', false],
          ['/jogov', 'Jogo da Velha (desafie alguem)', false],
          ['/rv', 'Resetar Jogo da Velha', false],
        ],
      },
      '🛡️ ADMINISTRAÇÃO': {
        condicao: true,
        lista: [
          ['/ban', 'Banir membro (responda ou @)', 'admin'],
          ['/promover', 'Promover a admin', 'admin'],
          ['/rebaixar', 'Rebaixar admin a membro', 'admin'],
          ['/d', 'Apagar mensagem (responda)', 'admin'],
          ['/mute', 'Silenciar membro', 'admin'],
          ['/desmute', 'Tirar mute', 'admin'],
          ['/adverter', 'Dar advertência (3 = ban)', 'admin'],
          ['/rmadverter', 'Remover advertência', 'admin'],
          ['/listanegra', 'Lista negra', 'admin'],
          ['/rmlistanegra', 'Remover da lista negra', 'admin'],
          ['/limpar', 'Limpar mensagens', 'admin'],
          ['/soadm', 'Só admins usam comandos', 'admin'],
          ['/fechar', 'Fechar grupo (so admins falam)', 'admin'],
          ['/abrir', 'Abrir grupo', 'admin'],
          ['/totag', 'Marcar todos (responda msg)', 'admin'],
          ['/antilink', 'Ativar anti-link', 'admin'],
          ['/antiporno', 'Ativar anti-porno', 'admin'],
          ['/bemvindo', 'Configurar boas-vindas', 'admin'],
          ['/legendabv', 'Mensagem de boas-vindas', 'admin'],
          ['/menuadm', 'Menu de administração', 'admin'],
          ['/x9', 'Cagueta (avisa msgs apagadas)', 'admin'],
        ],
      },
      '🔧 UTILITÁRIOS': {
        condicao: true,
        lista: [
          ['/clima', 'Clima de qualquer cidade', false],
          ['/encurtar', 'Encurtar link', false],
          ['/avisar', 'Enviar aviso no privado', false],
          ['/perfil', 'Seu perfil com estatisticas', false],
          ['/ping', 'Latencia do bot', false],
          ['/channel', 'Canal do bot', false],
          ['/status', 'Status do grupo e ativacoes', false],
          ['/rankativo', 'Ranking de atividade', false],
          ['/dono', 'Info do dono do bot', false],
          ['/alugar', 'Alugar o bot', false],
        ],
      },
    };

    let texto = '╔═══════◥◣🤖◢◤═══════╗\n';
    texto += '║   *COMANDOS DO RAMBOT*  ║\n';
    texto += '╚═══════◥◣🤖◢◤═══════╝\n\n';

    for (const [cat, data] of Object.entries(comandos)) {
      if (categoria !== 'todos' && !cat.toLowerCase().includes(categoria)) continue;
      texto += `╭── ${cat} ──╮\n`;
      for (const [cmd, desc, req] of data.lista) {
        const requer = req ? ' [ADMIN]' : '';
        texto += `┃ ${cmd}${' '.repeat(Math.max(1, 12 - cmd.length))}${desc}${requer}\n`;
      }
      texto += '╰──────────────╯\n\n';
    }

    texto += '💡 *Use /ia para falar com a IA que executa comandos!';

    return { sucesso: true, mensagem: texto.trim() };
  },

  // ===== BAIXAR DA INTERNET =====
  'baixar_da_internet': async (ctx, args) => {
    const { url, legenda } = args;

    if (!url || (!url.startsWith('http://') && !url.startsWith('https://'))) {
      return { sucesso: false, mensagem: '❌ URL invalida. Forneça uma URL completa começando com http:// ou https://' };
    }

    Logger.command(ctx.from?.id, ctx.from?.first_name, `[DOWNLOAD TURBO] ${url.slice(0, 80)}...`);

    try {
      // Mostra que ta baixando
      await ctx.replyWithChatAction('upload_document');

      // Usa o downloader turbinado que detecta o site e escolhe a melhor estrategia
      const { downloadFile, sendToTelegram } = require('./downloader');

      const result = await downloadFile(url);
      const caption = legenda || '';

      await sendToTelegram(ctx, result.buffer, result.mimeType, caption, result);

      Logger.command(ctx.from?.id, ctx.from?.first_name, `[DOWNLOAD TURBO] OK: ${result.buffer.length} bytes, ${result.mimeType}`);
      return {
        sucesso: true,
        mensagem: `✅ Arquivo baixado e enviado! (${(result.buffer.length / 1024).toFixed(0)}KB, ${result.mimeType})`,
      };
    } catch (err) {
      Logger.warn(`[DOWNLOAD TURBO] Erro: ${err.message}`);
      if (err.message?.includes('YouTube')) {
        return { sucesso: false, mensagem: '🎵 Use /play <musica> ou /playvid <video> para baixar do YouTube!' };
      }
      if (err.message?.includes('MEGA')) {
        return { sucesso: false, mensagem: '❌ MEGA.nz nao e suportado diretamente. Tente baixar o arquivo e enviar manualmente.' };
      }
      if (err.message?.includes('timeout') || err.message?.includes('ETIMEDOUT')) {
        return { sucesso: false, mensagem: '❌ Tempo esgotado ao baixar. A URL pode ser muito lenta.' };
      }
      return { sucesso: false, mensagem: `❌ Erro ao baixar: ${err.message}` };
    }
  },

  // ===== PESQUISAR NA WEB =====
  // Usa BING como motor principal (HTML scraping, gratuito, sem API key)
  // Fallback: DuckDuckGo HTML search
  'pesquisar_web': async (ctx, args) => {
    const { query, quantidade } = args;
    const qtd = Math.min(Math.max(quantidade || 3, 1), 5);
    Logger.command(ctx.from?.id, ctx.from?.first_name, `[WEB] Pesquisando: "${query}" (${qtd} resultados)`);

    async function searchBing(q, maxRes) {
      const url = `https://www.bing.com/search?q=${encodeURIComponent(q)}&cc=br&setlang=pt-br`;
      const { data } = await axios.get(url, {
        headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36', 'Accept-Language': 'pt-BR,pt;q=0.9,en;q=0.8' },
        timeout: 15000,
      });
      const $ = cheerio.load(data);
      const res = [];
      $('li.b_algo').each((i, el) => {
        if (i >= maxRes) return false;
        const t = $(el).find('h2 a').text().trim();
        const l = $(el).find('h2 a').attr('href');
        const s = $(el).find('.b_caption p').text().trim();
        if (t && l) res.push({ titulo: t.replace(/s+/g, ' '), link: l, descricao: (s || 'Sem descricao').replace(/s+/g, ' ') });
      });
      return res;
    }

    async function searchDuck(q, maxRes) {
      try {
        const url = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(q)}`;
        const { data } = await axios.get(url, { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' }, timeout: 10000 });
        const $ = cheerio.load(data);
        const res = [];
        for (const sel of ['.result', '.web-result', '.nrn__result', 'article', '[class*=result]']) {
          $(sel).each((i, el) => {
            if (i >= maxRes) return false;
            const t = $(el).find('a').first().text().trim() || $(el).find('h2').text().trim();
            const l = $(el).find('a').first().attr('href');
            if (t && l && !res.find(r => r.titulo === t)) {
              const cl = l.match(/uddg=(https?[^&]+)/) ? decodeURIComponent(l.match(/uddg=(https?[^&]+)/)[1]) : l;
              res.push({ titulo: t.replace(/s+/g, ' '), link: cl, descricao: 'Sem descricao' });
            }
          });
          if (res.length > 0) break;
        }
        return res;
      } catch (e) { return []; }
    }

    let resultados = [];
    let origem = '';
    try {
      resultados = await searchBing(query, qtd);
      if (resultados.length > 0) { origem = 'Bing'; }
    } catch (e) { Logger.warn(`[WEB] Bing falhou: ${e.message}`); }
    if (resultados.length === 0) {
      try {
        resultados = await searchDuck(query, qtd);
        if (resultados.length > 0) { origem = 'DuckDuckGo'; }
      } catch (e) { Logger.warn(`[WEB] DuckDuckGo falhou: ${e.message}`); }
    }
    if (resultados.length === 0) {
      return { sucesso: false, mensagem: `Nao encontrei resultados para "${query}". Tente reformular a busca.` };
    }
    let texto = `🌐 *Resultados (${origem}):* "${query}"

`;
    for (let i = 0; i < resultados.length; i++) {
      texto += `*${i + 1}. ${resultados[i].titulo}*
📎 ${resultados[i].link}
${resultados[i].descricao.slice(0, 200)}

`;
    }
    Logger.command(ctx.from?.id, ctx.from?.first_name, `[WEB] Encontrados ${resultados.length} resultados (${origem})`);
    return { sucesso: true, mensagem: texto, dados: resultados };
  },

  // ===== LER PÁGINA =====
  'ler_pagina': async (ctx, args) => {
    const { url } = args;
    Logger.command(ctx.from?.id, ctx.from?.first_name, `[WEB] Lendo: ${url.slice(0, 80)}...`);

    try {
      const { data } = await axios.get(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
          'Accept-Language': 'pt-BR,pt;q=0.9,en;q=0.8',
        },
        timeout: 20000,
        responseType: 'text',
      });

      const $ = cheerio.load(data);

      // Remove scripts, estilos, navegação
      $('script, style, nav, footer, header, aside, iframe, noscript').remove();

      // Tenta pegar o título
      const titulo = $('title').text().trim() || 'Sem título';

      // Pega o texto principal
      let texto = '';

      // Tenta article ou main primeiro
      let mainContent = $('article').text().trim() || $('main').text().trim() || '';
      if (mainContent.length < 100) {
        mainContent = $('.content').text().trim() || $('.post-content').text().trim() || $('.entry-content').text().trim() || '';
      }

      if (mainContent.length > 100) {
        texto = mainContent;
      } else {
        // Pega o body inteiro e limpa
        texto = $('body').text().trim();
      }

      // Limpa espaços extras
      texto = texto.replace(/\s+/g, ' ').trim();

      // Limita o tamanho (máx 5000 caracteres)
      if (texto.length > 5000) {
        texto = texto.slice(0, 5000) + '... [conteúdo truncado]';
      }

      if (!texto || texto.length < 50) {
        return { sucesso: false, mensagem: `Não foi possível extrair conteúdo de ${url}. A página pode ser dinâmica (JavaScript).` };
      }

      Logger.command(ctx.from?.id, ctx.from?.first_name, `[WEB] Página lida: ${titulo} (${texto.length} chars)`);
      return {
        sucesso: true,
        mensagem: `📄 *${titulo}*\n\n${texto.slice(0, 4000)}`,
        dados: { titulo, texto: texto.slice(0, 5000) },
      };
    } catch (err) {
      Logger.warn(`[WEB] Erro ao ler página: ${err.message}`);
      return { sucesso: false, mensagem: `❌ Erro ao ler página: ${err.message}` };
    }
  },

  // ===== BROWSER AUTOMATION (PUPPETEER) =====
  'navegar_web': async (ctx, args) => {
    const { url, acao, esperar } = args;
    const action = (acao || 'texto').toLowerCase();
    const waitTime = Math.min(Math.max(esperar || 2, 0), 15) * 1000;

    Logger.command(ctx.from?.id, ctx.from?.first_name, `[NAVEGAR] Abrindo: ${url.slice(0, 80)}... (acao: ${action})`);

    if (!url || (!url.startsWith('http://') && !url.startsWith('https://'))) {
      return { sucesso: false, mensagem: '❌ URL invalida. Forneça uma URL completa começando com http:// ou https://' };
    }

    let browser;
    try {
      // Mostra que ta carregando
      await ctx.replyWithChatAction('typing');

      // Inicia o Chrome headless
      browser = await puppeteer.launch({
        headless: true,
        args: [
          '--no-sandbox',
          '--disable-setuid-sandbox',
          '--disable-dev-shm-usage',
          '--disable-gpu',
          '--window-size=1280,720',
        ],
        timeout: 30000,
      });

      const page = await browser.newPage();

      // Configura timeout e user-agent
      await page.setDefaultNavigationTimeout(25000);
      await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');

      // Navega ate a URL
      Logger.command(ctx.from?.id, ctx.from?.first_name, `[NAVEGAR] Navegando para: ${url.slice(0, 80)}...`);
      await page.goto(url, {
        waitUntil: 'networkidle2',
        timeout: 25000,
      });

      Logger.command(ctx.from?.id, ctx.from?.first_name, `[NAVEGAR] Pagina carregada! URL atual: ${page.url().slice(0, 80)}`);

      // === ESPERA PERSONALIZADA (pra renderizar JS, animacoes, etc) ===
      if (waitTime > 0) {
        Logger.command(ctx.from?.id, ctx.from?.first_name, `[NAVEGAR] Aguardando ${waitTime/1000}s...`);
        await new Promise(r => setTimeout(r, waitTime));
      }

      // === AÇÃO: SCREENSHOT ===
      if (action === 'screenshot') {
        await ctx.replyWithChatAction('upload_photo');
        const screenshot = await page.screenshot({ type: 'png', fullPage: false });
        await ctx.replyWithPhoto(
          { source: screenshot },
          { caption: `📸 Screenshot de: ${page.url().slice(0, 100)}` }
        );

        await browser.close();
        Logger.command(ctx.from?.id, ctx.from?.first_name, `[NAVEGAR] Screenshot enviado!`);
        return { sucesso: true, mensagem: `✅ Screenshot de ${page.url().slice(0, 80)} enviado!` };
      }

      // === AÇÃO: TÍTULO ===
      if (action === 'titulo') {
        const titulo = await page.title();
        await browser.close();
        return { sucesso: true, mensagem: `📄 Titulo da pagina: ${titulo}` };
      }

      // === AÇÃO PADRÃO: EXTRAIR TEXTO ===
      // Já esperou acima pelo waitTime

      // Extrai o texto principal da pagina
      const textContent = await page.evaluate(() => {
        // Tenta pegar o conteudo principal
        const selectors = [
          'article', 'main', '.content', '.post-content', '.entry-content',
          '#content', '#main', '.article-body', '.post-body',
        ];

        for (const sel of selectors) {
          const el = document.querySelector(sel);
          if (el && el.textContent.trim().length > 200) {
            return el.textContent.trim();
          }
        }

        // Fallback: pega o body inteiro
        const body = document.querySelector('body');
        if (!body) return 'Sem conteudo';

        // Remove scripts, styles, navegacao
        const clone = body.cloneNode(true);
        const removeTags = ['script', 'style', 'nav', 'footer', 'header', 'aside', 'noscript', 'iframe'];
        for (const tag of removeTags) {
          clone.querySelectorAll(tag).forEach(el => el.remove());
        }

        return clone.textContent.trim();
      });

      const titulo = await page.title();
      const currentUrl = page.url(); // captura URL antes de fechar
      await browser.close();

      if (!textContent || textContent.length < 30) {
        return { sucesso: false, mensagem: `Nao foi possivel extrair conteudo de ${url}. A pagina pode estar em branco ou protegida.` };
      }

      // Limita o tamanho
      const textoFinal = textContent.length > 5000
        ? textContent.slice(0, 5000) + '\n\n... [conteudo truncado, use screenshot para ver a pagina]'
        : textContent;

      Logger.command(ctx.from?.id, ctx.from?.first_name, `[NAVEGAR] Texto extraido: ${textContent.length} chars de "${titulo}"`);
      return {
        sucesso: true,
        mensagem: `🌐 *${titulo}*\n📎 ${currentUrl || url}\n\n${textoFinal.slice(0, 4000)}`,
        dados: { titulo, texto: textContent.slice(0, 5000), url: currentUrl || url },
      };
    } catch (err) {
      if (browser) await browser.close().catch(() => {});
      Logger.warn(`[NAVEGAR] Erro: ${err.message}`);
      if (err.message?.includes('timeout') || err.message?.includes('Navigation timeout')) {
        return { sucesso: false, mensagem: '❌ Tempo esgotado ao carregar a pagina. O site pode ser muito lento ou pesado.' };
      }
      if (err.message?.includes('net::ERR_NAME_NOT_RESOLVED')) {
        return { sucesso: false, mensagem: '❌ URL nao encontrada (DNS). Verifique se o endereco esta correto.' };
      }
      if (err.message?.includes('net::ERR_CONNECTION_REFUSED')) {
        return { sucesso: false, mensagem: '❌ Conexao recusada. O site pode estar offline.' };
      }
      return { sucesso: false, mensagem: `❌ Erro ao navegar: ${err.message}` };
    }
  },

  // ===== GITHUB =====
  'pesquisar_github': async (ctx, args) => {
    const { query, quantidade, baixar_primeiro } = args;
    const qtd = Math.min(Math.max(quantidade || 5, 1), 8);

    Logger.command(ctx.from?.id, ctx.from?.first_name, `[GITHUB] Buscando: "${query}" (${qtd} resultados)`);

    // Gera variacoes de busca caso a primeira falhe
    function gerarVariacoes(q) {
      const variacoes = [q];
      const qLower = q.toLowerCase();

      // Mapeamento de termos PT-BR para EN (comuns em repos)
      const traducoes = {
        'biblioteca': ['library', 'lib'],
        'bailes': ['baileys'],
        'bot': ['bot'],
        'base': ['base', 'template', 'starter'],
        'de': [''],
        'para': ['for', 'with'],
        'whatsapp': ['whatsapp', 'wa'],
        'whats': ['whatsapp'],
        'celular': ['whatsapp', 'phone'],
        'app': ['app', 'application'],
        'ferramenta': ['tool', 'utility'],
        'gerenciar': ['manage', 'manager'],
        'envio': ['send', 'sender', 'mass'],
        'disparo': ['send', 'sender', 'mass', 'broadcast'],
        'mensagem': ['message', 'messages', 'msg'],
        'musica': ['music', 'song', 'audio', 'mp3'],
        'video': ['video', 'mp4', 'download'],
        'canal': ['channel', 'youtube'],
        'jogo': ['game', 'tictactoe', 'fun'],
        'figurinha': ['sticker'],
        'foto': ['image', 'photo', 'picture'],
        'administrar': ['admin', 'manage', 'management'],
        'grupo': ['group', 'groups'],
        'moderar': ['moderate', 'moderation', 'admin'],
        'ia': ['ai', 'artificial intelligence', 'chatbot', 'bot'],
        'inteligencia': ['ai', 'artificial'],
        'api': ['api', 'rest'],
        'node': ['node', 'nodejs', 'javascript'],
        'python': ['python'],
        'php': ['php'],
        'dados': ['data', 'database', 'json'],
        'usuario': ['user', 'users', 'member'],
        'comando': ['command', 'commands', 'cmd'],
        'painel': ['panel', 'dashboard', 'web'],
        'web': ['web', 'website', 'online'],
      };

      // Gera versao 1: tira acentos e palavras comuns em PT
      const palavras = qLower.split(/[\s,]+/).filter(p => p.length > 1);
      const soIngles = palavras.map(p => {
        const traducao = traducoes[p];
        if (traducao) return traducao[0];
        return p;
      }).filter(p => p && p.length > 1).join(' ');
      if (soIngles !== qLower) variacoes.push(soIngles);

      // Gera versao 2: tenta variacoes de combinacoes
      if (palavras.length >= 2) {
        // Tenta o ultimo termo + primeiro (as vezes o nome da lib vem no final)
        const invertida = [...palavras].reverse().join(' ');
        variacoes.push(invertida);

        // So os termos mais curtos/importantes
        const importantes = palavras.filter(p => p.length > 3 && !['de', 'da', 'do', 'para', 'com', 'uma', 'um'].includes(p));
        if (importantes.length > 1 && importantes.length < palavras.length) {
          variacoes.push(importantes.join(' '));
        }
      }

      // Remove duplicatas
      return [...new Set(variacoes)].slice(0, 4);
    }

    const queriesToTry = gerarVariacoes(query);
    Logger.command(ctx.from?.id, ctx.from?.first_name, `[GITHUB] Variacoes: ${JSON.stringify(queriesToTry)}`);

    let lastError = '';
    let repos = [];
    let usedQuery = query;

    for (const tryQuery of queriesToTry) {
      Logger.command(ctx.from?.id, ctx.from?.first_name, `[GITHUB] Tentando: "${tryQuery}"`);

      try {
        const apiUrl = `https://api.github.com/search/repositories?q=${encodeURIComponent(tryQuery)}&sort=stars&order=desc&per_page=${qtd}`;
        const { data } = await axios.get(apiUrl, {
          headers: { 'User-Agent': 'RamBot-Telegram/1.0', 'Accept': 'application/vnd.github.v3+json' },
          timeout: 15000,
        });

        if (data.items && data.items.length > 0) {
          repos = data.items;
          usedQuery = tryQuery;
          break; // Achou! Sai do loop
        }
      } catch (err) {
        lastError = err.message;
      }
    }

    if (repos.length === 0) {
      Logger.command(ctx.from?.id, ctx.from?.first_name, `[GITHUB] Nenhum resultado encontrado em nenhuma variacao`);
      const msg = lastError.includes('403')
        ? '❌ Limite da API do GitHub atingido (60 req/h). Aguarde alguns minutos.'
        : `Nao encontrei repositorios no GitHub para "${query}". Tente termos diferentes.`;
      return { sucesso: false, mensagem: msg };
    }

    Logger.command(ctx.from?.id, ctx.from?.first_name, `[GITHUB] Encontrados ${repos.length} repos (query: "${usedQuery}")`);

    // Mapeia os dados dos repos
    const repoList = repos.slice(0, qtd).map(r => ({
      nome: r.full_name,
      descricao: (r.description || 'Sem descricao').slice(0, 100),
      stars: r.stargazers_count,
      linguagem: r.language || 'N/A',
      url: r.html_url,
      zip_url: `${r.html_url}/archive/refs/heads/${r.default_branch || 'main'}.zip`,
      forks: r.forks_count,
    }));

    // Se pediu pra baixar o primeiro
    if (baixar_primeiro && repoList.length > 0) {
      const primeiro = repoList[0];
      Logger.command(ctx.from?.id, ctx.from?.first_name, `[GITHUB] Baixando: ${primeiro.nome}`);

      try {
        await ctx.reply(`📦 Baixando *${primeiro.nome}*...`, { parse_mode: 'Markdown' });
        await ctx.replyWithChatAction('upload_document');

        const zipResp = await axios.get(primeiro.zip_url, {
          responseType: 'arraybuffer',
          timeout: 120000,
          headers: { 'User-Agent': 'Mozilla/5.0' },
          maxContentLength: 50 * 1024 * 1024,
        });

        const buffer = Buffer.from(zipResp.data);
        const nomeArquivo = `${primeiro.nome.replace('/', '-')}.zip`;

        await ctx.replyWithDocument(
          { source: buffer, filename: nomeArquivo },
          { caption: `📦 *${primeiro.nome}*\n⭐ ${primeiro.stars} estrelas\n📝 ${primeiro.descricao}` }
        );

        Logger.command(ctx.from?.id, ctx.from?.first_name, `[GITHUB] ZIP enviado: ${(buffer.length / 1024 / 1024).toFixed(1)}MB`);

        // Monta lista dos outros resultados
        let resto = '';
        if (repoList.length > 1) {
          resto = '\n\n📋 *Outros resultados:*';
          for (let i = 1; i < repoList.length; i++) {
            resto += `\n${i}. ${repoList[i].nome} (⭐${repoList[i].stars})`;
          }
        }

        return {
          sucesso: true,
          mensagem: `✅ *${primeiro.nome}* baixado e enviado!\n📦 ${(buffer.length / 1024 / 1024).toFixed(1)}MB${resto}`,
          dados: repoList,
        };
      } catch (zipErr) {
        Logger.warn(`[GITHUB] Erro ao baixar ZIP: ${zipErr.message}`);
        // Se falhou baixar, ao menos lista
      }
    }

    // Só lista os resultados
    let texto = `🐙 *GitHub — ${query}*\n\n`;
    for (let i = 0; i < repoList.length; i++) {
      const r = repoList[i];
      texto += `*${i + 1}. ${r.nome}*\n`;
      texto += `📝 ${r.descricao}\n`;
      texto += `⭐ ${r.stars} | 🍴 ${r.forks} | 🔤 ${r.linguagem}\n`;
      texto += `📎 ${r.url}\n\n`;
    }
    texto += `💡 *Use /ia baixa o ${repoList[0].nome} do GitHub* para baixar o ZIP!`;

    return {
      sucesso: true,
      mensagem: texto.trim(),
      dados: repoList,
    };
  },

  // ===== GERAR IMAGEM =====
  'gerar_imagem': async (ctx, args) => {
    const { descricao } = args;
    Logger.command(ctx.from?.id, ctx.from?.first_name, `[IMAGEM] Gerando: "${descricao.slice(0, 60)}..."`);

    try {
      // Mostra ação
      await ctx.replyWithChatAction('upload_photo');

      // Usa Pollinations.ai (gratuito, sem API key)
      const prompt = encodeURIComponent(descricao);
      const url = `https://image.pollinations.ai/prompt/${prompt}?width=1024&height=1024&nologo=true`;

      // Baixa a imagem
      const response = await axios.get(url, {
        responseType: 'arraybuffer',
        timeout: 30000,
        headers: { 'User-Agent': 'Mozilla/5.0' },
      });

      const buffer = Buffer.from(response.data);

      // Envia no chat
      await ctx.replyWithPhoto(
        { source: buffer },
        { caption: `🎨 *${descricao.slice(0, 200)}*` }
      );

      Logger.command(ctx.from?.id, ctx.from?.first_name, `[IMAGEM] Imagem gerada e enviada (${(buffer.length / 1024).toFixed(0)}KB)`);
      return {
        sucesso: true,
        mensagem: `✅ Imagem gerada com sucesso! Prompt: "${descricao.slice(0, 100)}"`,
        dados: { descricao, tamanho: buffer.length },
      };
    } catch (err) {
      Logger.warn(`[IMAGEM] Erro: ${err.message}`);
      if (err.message?.includes('timedout') || err.message?.includes('ETIMEDOUT') || err.message?.includes('timeout')) {
        return { sucesso: false, mensagem: '❌ Tempo esgotado ao gerar imagem. Tente uma descrição mais simples.' };
      }
      return { sucesso: false, mensagem: `❌ Erro ao gerar imagem: ${err.message}` };
    }
  },

  // ===== EXECUTAR CÓDIGO =====
  'executar_codigo': async (ctx, args) => {
    const { codigo } = args;
    Logger.command(ctx.from?.id, ctx.from?.first_name, `[CODIGO] Executando código (${codigo.length} chars)`);

    try {
      // Sandbox seguro — apenas JS puro
      const sandbox = {
        console: {
          log: (...args) => { sandbox._output.push(args.map(String).join(' ')); },
          error: (...args) => { sandbox._output.push('❌ ' + args.map(String).join(' ')); },
          warn: (...args) => { sandbox._output.push('⚠️ ' + args.map(String).join(' ')); },
        },
        Math, JSON, Date, Array, String, Number, Boolean, Object, RegExp, Map, Set, Promise,
        parseInt, parseFloat, isNaN, isFinite, Error, TypeError, RangeError, SyntaxError,
        setTimeout: (fn, ms) => setTimeout(fn, Math.min(ms || 0, 3000)),
        clearTimeout,
        setInterval: (fn, ms) => setInterval(fn, Math.min(ms || 0, 3000)),
        clearInterval,
        Buffer: {
          from: (data, enc) => Buffer.from(data, enc),
          isBuffer: (obj) => Buffer.isBuffer(obj),
        },
        _output: [],
      };

      const context = vm.createContext(sandbox);

      // Executa com timeout de 5 segundos
      const result = vm.runInContext(codigo, context, {
        timeout: 5000,
        filename: 'ia-sandbox.js',
      });

      let output = sandbox._output.join('\n');
      if (result !== undefined && !output.includes(String(result))) {
        if (output) output += '\n';
        output += String(result);
      }

      if (!output) output = 'Código executado sem saída (undefined)';
      if (output.length > 1500) output = output.slice(0, 1500) + '\n... [truncado]';

      Logger.command(ctx.from?.id, ctx.from?.first_name, `[CODIGO] Resultado: ${output.slice(0, 80)}`);
      return {
        sucesso: true,
        mensagem: `💻 *Resultado:*\n\n\`\`\`\n${output}\n\`\`\``,
        dados: { output },
      };
    } catch (err) {
      Logger.warn(`[CODIGO] Erro: ${err.message}`);
      const erro = err.message?.includes('timeout')
        ? '❌ Código excedeu o tempo limite (5s). Pode ter um loop infinito.'
        : `❌ Erro: ${err.message}`;
      return { sucesso: false, mensagem: erro };
    }
  },

  // ===== AÇÕES AGENDADAS =====
  'agendar_acao': async (ctx, args) => {
    const { texto, minutos, recorrente } = args;
    const delay = Math.max(1, Math.min(minutos || 1, 43200)) * 60 * 1000;

    Logger.command(ctx.from?.id, ctx.from?.first_name, `[AGENDAR] "${texto.slice(0, 40)}..." em ${minutos}min`);

    try {
      const result = agendar(ctx.chat.id, ctx.from.id, texto, delay, !!recorrente, recorrente ? delay : 0);

      const quando = new Date(result.executeAt).toLocaleString('pt-BR', {
        timeZone: config.timezone || 'America/Sao_Paulo',
        hour: '2-digit',
        minute: '2-digit',
        day: '2-digit',
        month: '2-digit',
      });

      Logger.command(ctx.from?.id, ctx.from?.first_name, `[AGENDAR] Tarefa #${result.id} para ${quando}`);
      return {
        sucesso: true,
        mensagem: `⏰ *Lembrete agendado!*\n\n📝 ${texto.slice(0, 200)}\n🕐 ${quando}\n🆔 ID: ${result.id}${recorrente ? '\n🔁 Recorrente: Sim' : ''}`,
        dados: { id: result.id, executeAt: result.executeAt },
      };
    } catch (err) {
      return { sucesso: false, mensagem: `❌ Erro ao agendar: ${err.message}` };
    }
  },

  'listar_agendadas': async (ctx) => {
    try {
      const tasks = listar(ctx.chat.id);
      if (tasks.length === 0) {
        return { sucesso: true, mensagem: '📭 Nenhum lembrete agendado neste chat.' };
      }

      let texto = '⏰ *LEMBRETES AGENDADOS*\n\n';
      for (const t of tasks) {
        const quando = new Date(t.executeAt).toLocaleString('pt-BR', {
          timeZone: config.timezone || 'America/Sao_Paulo',
          hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit',
        });
        texto += `#${t.id} 🕐 ${quando}\n📝 ${t.texto.slice(0, 80)}${t.recorrente ? ' 🔁' : ''}\n\n`;
      }

      return { sucesso: true, mensagem: texto.trim() };
    } catch (err) {
      return { sucesso: false, mensagem: `❌ Erro: ${err.message}` };
    }
  },

  'cancelar_agendada': async (ctx, args) => {
    const { id } = args;
    try {
      const ok = cancelar(id);
      if (ok) {
        Logger.command(ctx.from?.id, ctx.from?.first_name, `[AGENDAR] Tarefa #${id} cancelada`);
        return { sucesso: true, mensagem: `✅ Lembrete #${id} cancelado!` };
      }
      return { sucesso: false, mensagem: `❌ Lembrete #${id} não encontrado.` };
    } catch (err) {
      return { sucesso: false, mensagem: `❌ Erro: ${err.message}` };
    }
  },

  // ===== FEEDBACK =====
  'aprender_feedback': async (ctx, args) => {
    const { contexto, correcao } = args;
    try {
      addLesson(contexto, correcao, ctx.from?.id, ctx.from?.first_name);
      return {
        sucesso: true,
        mensagem: `📚 Anotado! Não vou repetir esse erro. Correção salva: "${correcao.slice(0, 100)}"`,
      };
    } catch (err) {
      return { sucesso: false, mensagem: `❌ Erro ao salvar feedback: ${err.message}` };
    }
  },

  // ===== SISTEMA: EXECUTAR COMANDO SHELL =====
  'executar_comando_shell': async (ctx, args) => {
    const { comando, tempo_maximo } = args;

    // SEGURANÇA: Apenas o dono pode executar comandos shell
    if (ctx.from?.id !== OWNER_ID) {
      return { sucesso: false, mensagem: '❌ Apenas o DONO do bot pode executar comandos no terminal. Nem admin consegue.' };
    }

    if (!comando || comando.length > 500) {
      return { sucesso: false, mensagem: '❌ Comando muito longo (máx 500 caracteres).' };
    }

    const timeout = Math.min(Math.max(tempo_maximo || 15, 1), 60);

    Logger.command(ctx.from?.id, ctx.from?.first_name, `[SHELL] Executando: ${comando.slice(0, 100)}...`);

    return new Promise((resolve) => {
      const child = exec(comando, {
        cwd: PROJECT_ROOT,
        timeout: timeout * 1000,
        maxBuffer: 100 * 1024, // 100KB de output
        windowsHide: true,
      }, (error, stdout, stderr) => {
        let output = '';
        if (stdout) output += stdout;
        if (stderr) output += stderr;
        if (error && !stdout && !stderr) output = error.message;

        // Limita tamanho do output
        if (output.length > 3000) {
          output = output.slice(0, 3000) + '\n... [output truncado]';
        }

        if (!output.trim()) {
          output = '(sem output)';
        }

        Logger.command(ctx.from?.id, ctx.from?.first_name, `[SHELL] OK (${(output.length / 1024).toFixed(1)}KB)`);
        resolve({
          sucesso: true,
          mensagem: `💻 *Comando executado:* \`${comando}\`\n\n\`\`\`\n${output}\n\`\`\``,
          dados: { stdout: stdout || '', stderr: stderr || '' },
        });
      });
    });
  },

  // ===== SISTEMA: LER ARQUIVO =====
  'ler_arquivo': async (ctx, args) => {
    const { caminho } = args;

    // SEGURANÇA: Apenas o dono pode ler arquivos do servidor
    if (ctx.from?.id !== OWNER_ID) {
      return { sucesso: false, mensagem: '❌ Apenas o DONO pode ler arquivos do servidor.' };
    }

    const fullPath = path.resolve(caminho);
    // Permite QUALQUER caminho no PC. Só o dono pode usar.

    Logger.command(ctx.from?.id, ctx.from?.first_name, `[FILE] Lendo: ${caminho}`);

    try {
      if (!fs.existsSync(fullPath)) {
        return { sucesso: false, mensagem: `❌ Arquivo não encontrado: ${caminho}` };
      }

      const stats = fs.statSync(fullPath);
      if (stats.isDirectory()) {
        return { sucesso: false, mensagem: `❌ ${caminho} é um diretório. Use listar_diretorio para listar pastas.` };
      }

      // Limite de 5MB para leitura de texto
      if (stats.size > 5 * 1024 * 1024) {
        return { sucesso: false, mensagem: `❌ Arquivo muito grande (${(stats.size / 1024 / 1024).toFixed(1)}MB). Máximo 5MB para leitura de texto.` };
      }

      const conteudo = fs.readFileSync(fullPath, 'utf-8');

      Logger.command(ctx.from?.id, ctx.from?.first_name, `[FILE] OK: ${conteudo.length} chars`);
      return {
        sucesso: true,
        mensagem: `📄 *${caminho}* (${(stats.size / 1024).toFixed(1)}KB)\n\n\`\`\`\n${conteudo.slice(0, 3500)}\n\`\`\``,
        dados: { conteudo, tamanho: stats.size },
      };
    } catch (err) {
      Logger.warn(`[FILE] Erro ao ler ${caminho}: ${err.message}`);
      return { sucesso: false, mensagem: `❌ Erro ao ler arquivo: ${err.message}` };
    }
  },

  // ===== SISTEMA: ESCREVER ARQUIVO =====
  'escrever_arquivo': async (ctx, args) => {
    const { caminho, conteudo } = args;

    // SEGURANÇA: Apenas dono
    if (ctx.from?.id !== OWNER_ID) {
      return { sucesso: false, mensagem: '❌ Apenas o DONO pode criar ou editar arquivos no servidor.' };
    }

    if (!caminho || !conteudo) {
      return { sucesso: false, mensagem: '❌ Forneça caminho e conteúdo.' };
    }

    const fullPath = path.resolve(caminho);
    // Permite QUALQUER caminho no PC. Só o dono pode usar.

    // Segurança: limite de tamanho (max 10MB)
    if (conteudo.length > 10 * 1024 * 1024) {
      return { sucesso: false, mensagem: '❌ Conteúdo muito grande (máximo 10MB).' };
    }

    Logger.command(ctx.from?.id, ctx.from?.first_name, `[FILE] Escrevendo: ${caminho} (${conteudo.length} chars)`);

    try {
      // Cria diretório se não existir
      const dir = path.dirname(fullPath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }

      fs.writeFileSync(fullPath, conteudo, 'utf-8');

      Logger.command(ctx.from?.id, ctx.from?.first_name, `[FILE] Escrito: ${caminho} OK`);
      return {
        sucesso: true,
        mensagem: `✅ Arquivo criado/atualizado: ${caminho} (${conteudo.length} caracteres)`,
      };
    } catch (err) {
      Logger.warn(`[FILE] Erro ao escrever ${caminho}: ${err.message}`);
      return { sucesso: false, mensagem: `❌ Erro ao escrever arquivo: ${err.message}` };
    }
  },

  // ===== SISTEMA: LISTAR DIRETÓRIO =====
  'listar_diretorio': async (ctx, args) => {
    const { caminho } = args;

    // SEGURANÇA: Apenas dono pode navegar no servidor
    if (ctx.from?.id !== OWNER_ID) {
      return { sucesso: false, mensagem: '❌ Apenas o DONO pode listar diretórios do servidor.' };
    }

    const dirPath = caminho || '.';
    const fullPath = path.resolve(dirPath);
    // Permite QUALQUER caminho no PC. Só o dono pode usar.

    Logger.command(ctx.from?.id, ctx.from?.first_name, `[DIR] Listando: ${dirPath}`);

    try {
      if (!fs.existsSync(fullPath)) {
        return { sucesso: false, mensagem: `❌ Diretório não encontrado: ${dirPath}` };
      }

      const stats = fs.statSync(fullPath);
      if (!stats.isDirectory()) {
        return { sucesso: false, mensagem: `❌ ${dirPath} é um arquivo. Use ler_arquivo para ler.` };
      }

      const items = fs.readdirSync(fullPath);
      const pastas = [];
      const arquivos = [];

      for (const item of items) {
        const itemPath = path.join(fullPath, item);
        try {
          const itemStats = fs.statSync(itemPath);
          if (itemStats.isDirectory()) {
            pastas.push(`📁 ${item}/`);
          } else {
            const sizeKB = (itemStats.size / 1024).toFixed(1);
            arquivos.push(`📄 ${item} (${sizeKB}KB)`);
          }
        } catch {}
      }

      let texto = `📂 *${dirPath}/*\n\n`;
      texto += `📁 *Pastas (${pastas.length}):*\n`;
      texto += pastas.slice(0, 30).join('\n') || '(nenhuma)';
      texto += `\n\n📄 *Arquivos (${arquivos.length}):*\n`;
      texto += arquivos.slice(0, 30).join('\n') || '(nenhum)';

      Logger.command(ctx.from?.id, ctx.from?.first_name, `[DIR] OK: ${pastas.length} pastas, ${arquivos.length} arquivos`);
      return {
        sucesso: true,
        mensagem: texto,
        dados: { pastas, arquivos },
      };
    } catch (err) {
      Logger.warn(`[DIR] Erro: ${err.message}`);
      return { sucesso: false, mensagem: `❌ Erro ao listar diretório: ${err.message}` };
    }
  },

  // ===== SISTEMA: PESQUISAR CÓDIGO (GREP) =====
  'pesquisar_codigo': async (ctx, args) => {
    const { termo, extensao, maximo } = args;

    // SEGURANÇA: Apenas dono pode pesquisar no código
    if (ctx.from?.id !== OWNER_ID) {
      return { sucesso: false, mensagem: '❌ Apenas o DONO pode pesquisar no código do servidor.' };
    }

    Logger.command(ctx.from?.id, ctx.from?.first_name, `[GREP] Buscando: "${termo}"`);

    try {
      // Sanitiza o termo de busca: remove caracteres perigosos pra shell
      const sanitized = (termo || '').replace(/[<>"'&|`$(){}[\]!\\;]/g, '').trim();
      if (!sanitized) {
        return { sucesso: false, mensagem: '❌ Termo de busca inválido após sanitização.' };
      }

      const qtd = Math.min(maximo || 15, 50);
      const ext = extensao || '';

      // Usa Node.js fs recursivo assíncrono (com setImmediate pra não travar o bot)
      const results = [];
      const projectPath = PROJECT_ROOT;
      let fileCount = 0;

      async function searchDir(dir) {
        if (results.length >= qtd) return;
        try {
          const items = await fs.promises.readdir(dir);
          for (const item of items) {
            if (results.length >= qtd) return;
            const full = path.join(dir, item);
            try {
              const stat = await fs.promises.stat(full);
              if (stat.isDirectory()) {
                // Pula node_modules, .git e pastas ocultas
                if (item !== 'node_modules' && item !== '.git' && !item.startsWith('.')) {
                  await searchDir(full);
                }
              } else if (stat.isFile() && stat.size < 1024 * 1024) {
                // Filtra por extensão se especificado
                if (ext && !item.endsWith(`.${ext}`)) continue;
                // Pula binários
                const binExts = ['.exe', '.dll', '.zip', '.png', '.jpg', '.jpeg', '.gif', '.mp3', '.mp4', '.webp', '.ico', '.woff', '.ttf', '.dat', '.bin', '.pyc', '.o', '.obj'];
                if (binExts.some(e => item.endsWith(e))) continue;

                // A cada 50 arquivos, dá um respiro pro event loop
                fileCount++;
                if (fileCount % 50 === 0) {
                  await new Promise(r => setImmediate(r));
                }

                const content = await fs.promises.readFile(full, 'utf-8');
                const lines = content.split('\n');
                for (let i = 0; i < lines.length; i++) {
                  if (results.length >= qtd) return;
                  if (lines[i].toLowerCase().includes(sanitized.toLowerCase())) {
                    const relative = path.relative(projectPath, full);
                    const lineNum = i + 1;
                    const lineContent = lines[i].slice(0, 120).trim();
                    results.push(`${relative}:${lineNum}: ${lineContent}`);
                  }
                }
              }
            } catch {}
          }
        } catch {}
      }

      await searchDir(projectPath);

      if (results.length === 0) {
        return { sucesso: false, mensagem: `Nao encontrei "${sanitized}" no codigo.` };
      }

      let texto = `🔎 *Resultados para "${sanitized}":* (${results.length})\n\n`;
      for (const r of results) {
        texto += r + '\n';
      }

      if (texto.length > 3500) {
        texto = texto.slice(0, 3500) + '\n... [truncado]';
      }

      Logger.command(ctx.from?.id, ctx.from?.first_name, `[GREP] OK: ${results.length} resultados`);
      return {
        sucesso: true,
        mensagem: texto,
        dados: results,
      };
    } catch (err) {
      Logger.warn(`[GREP] Erro: ${err.message}`);
      return { sucesso: false, mensagem: `❌ Erro na busca: ${err.message}` };
    }
  },

  // ===== PC: PESQUISAR ARQUIVOS NO PC INTEIRO =====
  'pesquisar_pc': async (ctx, args) => {
    const { nome, pasta, maximo } = args;

    if (ctx.from?.id !== OWNER_ID) {
      return { sucesso: false, mensagem: '❌ Apenas o DONO pode pesquisar arquivos no PC.' };
    }

    const searchDir = pasta || 'C:\\Users';
    const qtd = Math.min(maximo || 10, 30);

    Logger.command(ctx.from?.id, ctx.from?.first_name, `[PC] Pesquisando: "${nome}" em "${searchDir}"`);

    try {
      const results = [];

      async function searchFolder(folder, depth) {
        if (results.length >= qtd || depth > 5) return;
        try {
          const items = await fs.promises.readdir(folder);
          for (const item of items) {
            if (results.length >= qtd) return;
            const full = path.join(folder, item);
            try {
              const stat = await fs.promises.stat(full);
              if (stat.isDirectory()) {
                // Pula pastas de sistema
                if (!item.startsWith('$') && item !== 'System32' && item !== 'System' && item !== 'Windows' && !item.startsWith('.')) {
                  await searchFolder(full, depth + 1);
                }
              } else if (stat.isFile()) {
                // Verifica se o nome corresponde (case insensitive)
                const itemLower = item.toLowerCase();
                const searchLower = nome.toLowerCase();
                if (itemLower.includes(searchLower) || itemLower.endsWith(searchLower.replace('*', ''))) {
                  const size = (stat.size / 1024 / 1024).toFixed(1);
                  results.push({ caminho: full, nome: item, tamanho: `${size}MB`, modificado: stat.mtime });
                }
              }
            } catch {}
          }
        } catch {}
      }

      await searchFolder(searchDir, 0);

      if (results.length === 0) {
        return { sucesso: false, mensagem: `Nao encontrei arquivos com "${nome}" em ${searchDir}. Tente outra pasta ou nome.` };
      }

      let texto = `🔍 *Arquivos encontrados com "${nome}":* (${results.length})\n\n`;
      for (let i = 0; i < Math.min(results.length, qtd); i++) {
        const r = results[i];
        texto += `${i + 1}. 📄 ${r.nome}\n`;
        texto += `   📁 ${r.caminho}\n`;
        texto += `   📦 ${r.tamanho} | 🕐 ${r.modificado.toLocaleDateString()}\n\n`;
      }
      texto += `💡 *Quer que eu envie algum?* Fala o numero ou o caminho.`;

      if (texto.length > 3500) texto = texto.slice(0, 3500) + '\n... [truncado]';

      Logger.command(ctx.from?.id, ctx.from?.first_name, `[PC] OK: ${results.length} arquivos encontrados`);
      return {
        sucesso: true,
        mensagem: texto,
        dados: results.slice(0, qtd),
      };
    } catch (err) {
      Logger.warn(`[PC] Erro: ${err.message}`);
      return { sucesso: false, mensagem: `❌ Erro ao pesquisar PC: ${err.message}` };
    }
  },

  // ===== PC: ENVIAR ARQUIVO DO PC PRO TELEGRAM =====
  'enviar_do_pc': async (ctx, args) => {
    const { caminho } = args;

    if (ctx.from?.id !== OWNER_ID) {
      return { sucesso: false, mensagem: '❌ Apenas o DONO pode enviar arquivos do PC.' };
    }

    if (!caminho) {
      return { sucesso: false, mensagem: '❌ Forneça o caminho do arquivo no PC.' };
    }

    const fullPath = path.resolve(caminho);
    Logger.command(ctx.from?.id, ctx.from?.first_name, `[PC] Enviando: ${fullPath}`);

    try {
      if (!fs.existsSync(fullPath)) {
        return { sucesso: false, mensagem: `❌ Arquivo não encontrado: ${fullPath}` };
      }

      const stats = fs.statSync(fullPath);

      if (stats.size > 50 * 1024 * 1024) {
        return { sucesso: false, mensagem: `❌ Arquivo muito grande (${(stats.size / 1024 / 1024).toFixed(1)}MB). Máximo 50MB.` };
      }

      await ctx.replyWithChatAction('upload_document');

      // Lê o arquivo e envia
      const buffer = fs.readFileSync(fullPath);
      const nome = path.basename(fullPath);

      // Detecta tipo pelo MIME
      const mime = detectMime(buffer);

      if (mime.startsWith('image/') && mime !== 'image/webp' && mime !== 'image/gif') {
        await ctx.replyWithPhoto({ source: buffer }, { caption: `🖼️ ${nome}` });
      } else if (mime.startsWith('video/')) {
        await ctx.replyWithVideo({ source: buffer }, { caption: `🎬 ${nome}` });
      } else if (mime.startsWith('audio/')) {
        await ctx.replyWithAudio({ source: buffer }, { caption: `🎵 ${nome}` });
      } else {
        await ctx.replyWithDocument({ source: buffer, filename: nome }, { caption: `📄 ${nome}` });
      }

      Logger.command(ctx.from?.id, ctx.from?.first_name, `[PC] Enviado: ${nome} (${(buffer.length / 1024 / 1024).toFixed(1)}MB)`);
      return {
        sucesso: true,
        mensagem: `✅ Arquivo enviado do PC: ${nome} (${(stats.size / 1024 / 1024).toFixed(1)}MB)`,
        dados: { caminho: fullPath, nome, tamanho: stats.size },
      };
    } catch (err) {
      Logger.warn(`[PC] Erro ao enviar: ${err.message}`);
      return { sucesso: false, mensagem: `❌ Erro ao enviar arquivo do PC: ${err.message}` };
    }
  },

  // ===== PC: SALVAR CONTEÚDO/ARQUIVO NO PC =====
  'salvar_no_pc': async (ctx, args) => {
    const { caminho, conteudo } = args;

    if (ctx.from?.id !== OWNER_ID) {
      return { sucesso: false, mensagem: '❌ Apenas o DONO pode salvar arquivos no PC.' };
    }

    if (!caminho) {
      return { sucesso: false, mensagem: '❌ Forneça o caminho onde salvar no PC.' };
    }

    const fullPath = path.resolve(caminho);

    // Se forneceu CONTEÚDO (texto), salva como texto
    if (conteudo) {
      if (conteudo.length > 50 * 1024 * 1024) {
        return { sucesso: false, mensagem: '❌ Conteúdo muito grande (máximo 50MB).' };
      }

      Logger.command(ctx.from?.id, ctx.from?.first_name, `[PC] Salvando texto: ${fullPath} (${conteudo.length} chars)`);

      try {
        const dir = path.dirname(fullPath);
        if (!fs.existsSync(dir)) {
          fs.mkdirSync(dir, { recursive: true });
        }
        fs.writeFileSync(fullPath, conteudo, 'utf-8');

        Logger.command(ctx.from?.id, ctx.from?.first_name, `[PC] Salvo: ${fullPath} OK`);
        return {
          sucesso: true,
          mensagem: `✅ Texto salvo no PC: ${caminho} (${conteudo.length} caracteres)`,
          dados: { caminho: fullPath, tamanho: conteudo.length },
        };
      } catch (err) {
        Logger.warn(`[PC] Erro ao salvar texto: ${err.message}`);
        return { sucesso: false, mensagem: `❌ Erro ao salvar no PC: ${err.message}` };
      }
    }

    // Se NÃO forneceu conteúdo, tenta baixar a MÍDIA da mensagem respondida
    const replyTo = ctx.message?.reply_to_message;
    if (!replyTo) {
      return { sucesso: false, mensagem: '❌ Para salvar texto, forneca o conteudo. Para salvar midia, responda a uma foto/video/documento.' };
    }

    Logger.command(ctx.from?.id, ctx.from?.first_name, `[PC] Salvando midia do Telegram: ${fullPath}`);

    try {
      // Pega o file_id da mídia respondida
      let fileId = null;
      let ext = '.bin';

      if (replyTo.photo) {
        // Foto tem várias resoluções, pega a maior
        fileId = replyTo.photo[replyTo.photo.length - 1].file_id;
        ext = '.jpg';
      } else if (replyTo.video) {
        fileId = replyTo.video.file_id;
        ext = '.mp4';
      } else if (replyTo.document) {
        fileId = replyTo.document.file_id;
        ext = path.extname(replyTo.document.file_name) || '.bin';
      } else if (replyTo.audio) {
        fileId = replyTo.audio.file_id;
        ext = '.mp3';
      } else if (replyTo.voice) {
        fileId = replyTo.voice.file_id;
        ext = '.ogg';
      } else if (replyTo.video_note) {
        fileId = replyTo.video_note.file_id;
        ext = '.mp4';
      } else if (replyTo.sticker) {
        fileId = replyTo.sticker.file_id;
        ext = '.webp';
      } else if (replyTo.animation) {
        fileId = replyTo.animation.file_id;
        ext = '.gif';
      }

      if (!fileId) {
        return { sucesso: false, mensagem: '❌ A mensagem respondida nao tem midia para salvar. Mande uma foto, video, audio ou documento.' };
      }

      // Garante extensão no caminho
      let savePath = fullPath;
      if (!path.extname(savePath)) {
        savePath += ext;
      }

      // Baixa o arquivo do Telegram
      const fileLink = await ctx.telegram.getFileLink(fileId);
      const response = await axios.get(fileLink.href, { responseType: 'arraybuffer', timeout: 60000 });
      const buffer = Buffer.from(response.data);

      // Salva no PC
      const dir = path.dirname(savePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.writeFileSync(savePath, buffer);

      Logger.command(ctx.from?.id, ctx.from?.first_name, `[PC] Midia salva: ${savePath} (${(buffer.length / 1024 / 1024).toFixed(1)}MB)`);
      return {
        sucesso: true,
        mensagem: `✅ Midia salva no PC: ${savePath} (${(buffer.length / 1024).toFixed(0)}KB)`,
        dados: { caminho: savePath, tamanho: buffer.length },
      };
    } catch (err) {
      Logger.warn(`[PC] Erro ao salvar midia: ${err.message}`);
      return { sucesso: false, mensagem: `❌ Erro ao salvar midia no PC: ${err.message}` };
    }
  },

  // ===== GIT =====
  'git_executar': async (ctx, args) => {
    const { comando } = args;

    // SEGURANÇA: Apenas dono
    if (ctx.from?.id !== OWNER_ID) {
      return { sucesso: false, mensagem: '❌ Apenas o DONO pode executar comandos Git.' };
    }

    if (!comando || comando.length > 500) {
      return { sucesso: false, mensagem: '❌ Comando muito longo (máx 500 caracteres).' };
    }

    Logger.command(ctx.from?.id, ctx.from?.first_name, `[GIT] git ${comando.slice(0, 100)}`);

    return new Promise((resolve) => {
      exec(`git ${comando}`, {
        cwd: PROJECT_ROOT,
        timeout: 30000,
        maxBuffer: 100 * 1024,
        windowsHide: true,
      }, (error, stdout, stderr) => {
        let output = stdout || '';
        if (stderr) output += stderr;
        if (error && !stdout) output = error.message;

        if (output.length > 3000) {
          output = output.slice(0, 3000) + '\n... [truncado]';
        }

        if (!output.trim()) {
          output = '(sem output)';
        }

        Logger.command(ctx.from?.id, ctx.from?.first_name, `[GIT] OK`);
        resolve({
          sucesso: true,
          mensagem: `🐙 *git ${comando}*\n\n\`\`\`\n${output}\n\`\`\``,
        });
      });
    });
  },

  // ===== PROGRAMAÇÃO =====
  'criar_projeto': async (ctx, args) => {
    const { nome, descricao, linguagem, salvar_no_pc } = args;

    // Verifica owner
    if (ctx.from?.id !== OWNER_ID) {
      return { sucesso: false, mensagem: 'Só o dono pode criar projetos no servidor.' };
    }

    let arquivos = [];
    let projectName = nome || 'projeto';
    let totalLinhas = 0;

    if (descricao) {
      // MODO AUTOMATICO: IA gera o projeto
      Logger.command(ctx.from?.id, ctx.from?.first_name, `[CRIAR] IA gerando: "${descricao.slice(0, 80)}..."`);
      await ctx.reply(`Gerando projeto: "${descricao.slice(0, 60)}..."`);

      const { generateProject } = require('./projectGenerator');
      const result = await generateProject(descricao, { linguagem });

      if (!result.sucesso || !result.arquivos || result.arquivos.length === 0) {
        return { sucesso: false, mensagem: result.mensagem };
      }

      arquivos = result.arquivos;
      projectName = result.nome || nome || 'projeto_gerado';

      // Recalcula totalLinhas pra garantir que nao vem 0
      totalLinhas = 0;
      for (const f of arquivos) {
        if (f.conteudo) totalLinhas += String(f.conteudo).split('\n').length;
      }

      // Valida tamanho (fallback de seguranca)
      let totalSize = 0;
      for (const f of arquivos) {
        totalSize += String(f.conteudo || '').length;
      }
      if (totalSize > 5_000_000) {
        return { sucesso: false, mensagem: 'Projeto muito grande (>5MB). Tente algo menor.' };
      }
    } else {
      return { sucesso: false, mensagem: 'Informe uma descricao. Ex: "cria um bot de telegram", "faz uma landing page"' };
    }

    const safeName = projectName.replace(/[^a-zA-Z0-9-_]/g, '_').toLowerCase().slice(0, 50);
    const timestamp = Date.now();
    const tempDir = path.resolve(PROJECT_ROOT, 'temp_projetos', `${safeName}_${timestamp}`);
    const zipPath = path.resolve(PROJECT_ROOT, 'temp_projetos', `${safeName}_${timestamp}.zip`);

    try {
      await ctx.reply(`Criando ${arquivos.length} arquivo(s)...`);
      await ctx.replyWithChatAction('upload_document');

      fs.mkdirSync(tempDir, { recursive: true });

      for (const file of arquivos) {
        if (!file.caminho || file.conteudo === undefined) continue;
        const filePath = path.resolve(tempDir, file.caminho);
        const fileDir = path.dirname(filePath);
        if (!filePath.startsWith(tempDir)) continue;
        fs.mkdirSync(fileDir, { recursive: true });
        fs.writeFileSync(filePath, String(file.conteudo), 'utf8');
      }

      await ctx.reply(`Compactando ${arquivos.length} arquivos...`);

      await new Promise((resolve, reject) => {
        const psCmd = `Compress-Archive -Path "${tempDir}\\*" -DestinationPath "${zipPath}" -Force`;
        exec(`powershell -Command "${psCmd}"`, { timeout: 60000 }, (error) => {
          if (error || !fs.existsSync(zipPath)) {
            reject(new Error('Falha ao compactar (PowerShell).'));
          } else resolve();
        });
      });

      const stats = fs.statSync(zipPath);
      const zipSizeMB = (stats.size / 1024 / 1024).toFixed(1);
      const zipBuffer = fs.readFileSync(zipPath);
      const nomeArquivo = `${safeName}.zip`;

      await ctx.replyWithDocument(
        { source: zipBuffer, filename: nomeArquivo },
        { caption: `Projeto: ${projectName} (${arquivos.length} arquivos, ${totalLinhas} linhas, ${zipSizeMB}MB)`, parse_mode: 'Markdown' }
      );

      if (salvar_no_pc) {
        try {
          fs.copyFileSync(zipPath, `C:\\Users\\CORVO\\Desktop\\${nomeArquivo}`);
          await ctx.reply(`Salvo no Desktop como: ${nomeArquivo}`);
        } catch (e) {}
      }

      try { fs.rmSync(tempDir, { recursive: true, force: true }); fs.rmSync(zipPath, { force: true }); } catch (e) {}

      Logger.command(ctx.from?.id, ctx.from?.first_name, `[CRIAR] OK: ${safeName} (${arquivos.length} arquivos, ${zipSizeMB}MB)`);
      return { sucesso: true, mensagem: `Projeto criado! ${arquivos.length} arquivos, ${totalLinhas} linhas, ${zipSizeMB}MB.` };
    } catch (err) {
      try { if (fs.existsSync(tempDir)) fs.rmSync(tempDir, { recursive: true, force: true }); if (fs.existsSync(zipPath)) fs.rmSync(zipPath, { force: true }); } catch (e) {}
      Logger.warn(`[CRIAR] Erro: ${err.message}`);
      return { sucesso: false, mensagem: `Erro ao criar projeto: ${err.message}` };
    }
  },

  // ===== SUB-AGENTES =====
  'spawn_agente': async (ctx, args) => {
    const { instrucao, ferramentas } = args;

    Logger.command(ctx.from?.id, ctx.from?.first_name, `[SPAWN] Instrucao: "${(instrucao || '').slice(0, 80)}..."`);

    if (!instrucao || instrucao.trim().length < 3) {
      return { sucesso: false, mensagem: '❌ Instrucao muito curta. Seja especifico.' };
    }

    // Permite qualquer pessoa usar (nao precisa ser dono)
    // Mas bloqueia ferramentas de sistema (só dono pode)
    const allowedTools = ferramentas
      ? ferramentas.split(',').map(f => f.trim()).filter(Boolean)
      : [];

    // Ferramentas proibidas para não-donos
    const systemTools = ['executar_comando_shell', 'escrever_arquivo', 'git_executar', 'criar_projeto', 'enviar_do_pc', 'salvar_no_pc', 'pesquisar_pc'];
    if (ctx.from?.id !== OWNER_ID) {
      for (const st of systemTools) {
        if (allowedTools.includes(st) || allowedTools.length === 0) {
          // Remove system tools se não for dono
          const idx = allowedTools.indexOf(st);
          if (idx > -1) allowedTools.splice(idx, 1);
        }
      }
    }

    try {
      const { runSubAgent } = require('./subagent');
      const result = await runSubAgent(instrucao, ctx, allowedTools);

      Logger.command(ctx.from?.id, ctx.from?.first_name, `[SPAWN] Resultado: ${(result.resultado || '').slice(0, 60)}...`);

      return {
        sucesso: result.sucesso,
        mensagem: result.sucesso
          ? `👥 *Sub-agente concluiu:*\n\n${(result.resultado || '').slice(0, 1500)}`
          : `❌ Sub-agente falhou: ${result.resultado}`,
        dados: { resultado: result.resultado },
      };
    } catch (err) {
      Logger.warn(`[SPAWN] Erro: ${err.message}`);
      return { sucesso: false, mensagem: `❌ Erro ao spawnar agente: ${err.message}` };
    }
  },
};

// ========== DETECTOR DE MIME TYPE ==========

/**
 * Detecta MIME type pelo header do buffer
 */
function detectMime(buffer) {
  if (!buffer || buffer.length < 4) return 'application/octet-stream';
  const magic = buffer.slice(0, 8).toString('hex').toLowerCase();

  // RIFF — pode ser WEBP ou WAV
  if (magic.startsWith('52494646') && buffer.length >= 12) {
    const riffType = buffer.slice(8, 12).toString('ascii');
    if (riffType === 'WEBP') return 'image/webp';
    if (riffType.startsWith('WAVE')) return 'audio/wav';
  }

  const signatures = {
    '89504e47': 'image/png',
    '47494638': 'image/gif',
    'ffd8ffe0': 'image/jpeg',
    'ffd8ffe1': 'image/jpeg',
    'ffd8ffdb': 'image/jpeg',
    'ffd8ffee': 'image/jpeg',
    '424d': 'image/bmp',
    '494433': 'audio/mpeg', // ID3 tag
    'fffb': 'audio/mpeg',
    'fff3': 'audio/mpeg',
    'fff2': 'audio/mpeg',
    '664c6143': 'audio/flac', // fLaC
    '4f676753': 'audio/ogg', // OggS
    '25504446': 'application/pdf', // %PDF
    '504b0304': 'application/zip', // PK
    '1f8b': 'application/gzip',
  };

  for (const [sig, mime] of Object.entries(signatures)) {
    if (magic.startsWith(sig)) return mime;
  }

  // MP4 / MOV / video — "ftyp" at bytes 4-7 = hex chars 8-15
  if (magic.slice(8, 16) === '66747970') return 'video/mp4';
  if (magic.startsWith('1a45dfa3')) return 'video/webm';

  return 'application/octet-stream';
}

// ========== EXECUTOR ==========

/**
 * Executa uma ferramenta pelo nome com os argumentos fornecidos
 */
async function executeTool(ctx, toolName, args) {
  const log = (msg) => Logger.command(ctx.from?.id, ctx.from?.first_name, `[TOOL:${toolName}] ${msg}`);
  log(`Executando com args: ${JSON.stringify(args)}`);

  const handler = toolHandlers[toolName];
  if (!handler) {
    log(`Ferramenta desconhecida`);
    return { sucesso: false, mensagem: `Ferramenta "${toolName}" não reconhecida.` };
  }

  try {
    const result = await handler(ctx, args || {});
    log(`Resultado: ${result.mensagem.slice(0, 60)}`);
    return result;
  } catch (err) {
    log(`❌ Erro: ${err.message}`);

    if (err.message?.includes('not enough rights')) {
      return { sucesso: false, mensagem: '❌ Não tenho permissão! Preciso ser administrador do grupo.' };
    }
    if (err.message?.includes('user is an administrator')) {
      return { sucesso: false, mensagem: '❌ Não posso fazer isso com outro administrador.' };
    }
    if (err.message?.includes('user_not_participant')) {
      return { sucesso: false, mensagem: '❌ Usuário não está mais no grupo.' };
    }
    if (err.message?.includes('CHAT_ADMIN_REQUIRED')) {
      return { sucesso: false, mensagem: '❌ Você precisa ser administrador do grupo para isso.' };
    }

    return { sucesso: false, mensagem: `❌ Erro: ${err.message}` };
  }
}

module.exports = {
  TOOLS,
  executeTool,
  toolHandlers,
};
