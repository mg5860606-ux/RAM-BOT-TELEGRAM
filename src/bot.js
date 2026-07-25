/**
 * 🤖 RAM TELEGRAM - CONFIGURAÇÃO DO BOT
 */

const { Telegraf } = require('telegraf');
const config = require('./config');
const Logger = require('./middleware/logger');

const { menuHandler } = require('./menus/menu');
const { stickerHandler } = require('./membros/sticker');
const { toimgHandler } = require('./membros/toimg');
const { playHandler } = require('./membros/play');
const { playvidHandler } = require('./membros/playvid');
const { channelHandler } = require('./membros/channel');
const { statusHandler } = require('./membros/status');
const { adverterHandler, rmadverterHandler } = require('./adm/advertencia');
const { listanegraHandler, rmlistanegraHandler } = require('./adm/listanegra');
const { menuadmHandler } = require('./menus/menuadm');
const { antiLinkMiddleware, antilinkHandler } = require('./adm/antilink');
const { banHandler } = require('./adm/ban');
const { promoverHandler, rebaixarHandler } = require('./adm/promover');
const { deleteHandler } = require('./adm/delete');
const { muteHandler, desmuteHandler } = require('./adm/mute');
const { soadmMiddleware, soadmHandler } = require('./adm/soadm');
const { fecharHandler, abrirHandler } = require('./adm/grupo');
const { limparHandler } = require('./adm/limpar');
const { totagHandler } = require('./adm/totag');
const { bemvindoMiddleware, bemvindoHandler, legendabvHandler } = require('./adm/bemvindo');
const { antiPornoMiddleware, antiPornoHandler } = require('./adm/antiporno');
const { x9Middleware, x9Handler } = require('./adm/x9');
const { cacheUsername } = require('./utils/usernameCache');
const { trackMessage } = require('./utils/messageTracker');
const { rankativoHandler } = require('./membros/rankativo');
const { donoHandler } = require('./membros/dono');
const { jogovHandler, rvHandler, jogovCallbacks } = require('./membros/jogovelha');
const { eununcaHandler } = require('./membros/eununca');
const { enqueteHandler } = require('./membros/enquete');
const { pingHandler } = require('./membros/ping');
const { iaHandler } = require('./ia/ia');
const { initScheduler } = require('./ia/agent');
const { incrementSession } = require('./ia/tokenTracker');
const { climaHandler } = require('./membros/clima');
const { avisarHandler } = require('./membros/avisar');
const { encurtarHandler } = require('./membros/encurtar');
const { perfilHandler } = require('./membros/perfil');
const { alugarHandler } = require('./membros/alugar');
const { apistatusHandler } = require('./membros/apistatus');
const { addMessage, addCommand, addSticker, addImage, addVideo, addAudio, addDocument } = require('./adm/atividade');

/**
 * Inicializa o bot
 */
function createBot() {
  if (!config.botToken) {
    Logger.error('BOT_TOKEN não configurado! Crie um arquivo .env baseado no .env.example');
    process.exit(1);
  }

  const bot = new Telegraf(config.botToken);

  // ========== MIDDLEWARE GLOBAL ==========

  bot.use(async (ctx, next) => {
    // Cacheia @username de quem enviou mensagem
    cacheUsername(ctx);

    // Rastreia IDs de mensagens (pra poder deletar depois)
    if (ctx.chat?.type?.includes('group') && ctx.message?.message_id) {
      trackMessage(ctx.chat.id, ctx.message.message_id);
    }

    // Rastreia atividade do usuario (so em grupos)
    if (ctx.chat?.type?.includes('group') && ctx.from?.id && ctx.message) {
      const chatId = ctx.chat.id;
      const userId = ctx.from.id.toString();
      const userInfo = { first_name: ctx.from.first_name, username: ctx.from.username };

      if (ctx.message.text?.startsWith('/')) {
        addCommand(chatId, userId, userInfo);
      } else if (ctx.message.sticker) {
        addSticker(chatId, userId, userInfo);
      } else if (ctx.message.photo) {
        addImage(chatId, userId, userInfo);
      } else if (ctx.message.video) {
        addVideo(chatId, userId, userInfo);
      } else if (ctx.message.audio || ctx.message.voice) {
        addAudio(chatId, userId, userInfo);
      } else if (ctx.message.document) {
        addDocument(chatId, userId, userInfo);
      } else if (ctx.message.text) {
        addMessage(chatId, userId, userInfo);
      }
    }

    const start = Date.now();
    try {
      await next();
      const ms = Date.now() - start;
      if (ctx.message?.text?.startsWith('/')) {
        Logger.command(ctx.from.id, ctx.from.first_name, `${ctx.message.text} (${ms}ms)`);
      }
    } catch (err) {
      Logger.error(`Erro no comando ${ctx.message?.text || 'desconhecido'}`, err);
      try {
        await ctx.reply('❌ Ocorreu um erro interno. Tente novamente mais tarde.');
      } catch (e) {}
    }
  });

  // Middleware modo soadm (grupos)
  bot.use(soadmMiddleware);

  // Middleware anti-link (grupos)
  bot.use(antiLinkMiddleware);

  // ========== EVENTOS ==========

  // Boas-vindas para novos membros
  bot.on('new_chat_members', bemvindoMiddleware);

  // X9 - detecta mensagens apagadas
  bot.use(x9Middleware);

  // Anti-porno (verifica fotos)
  bot.use(antiPornoMiddleware);

  // ========== COMANDOS ==========

  bot.start((ctx) => menuHandler(ctx));
  bot.help((ctx) => menuHandler(ctx));
  bot.command('menu', (ctx) => menuHandler(ctx));
  bot.command('menuadm', (ctx) => menuadmHandler(ctx));
  bot.command('antilink', (ctx) => antilinkHandler(ctx));
  bot.command('ban', (ctx) => banHandler(ctx));
  bot.hears(/^(ban|b)$/i, (ctx) => banHandler(ctx));
  bot.command('promover', (ctx) => promoverHandler(ctx));
  bot.command('rebaixar', (ctx) => rebaixarHandler(ctx));
  bot.command('d', (ctx) => deleteHandler(ctx));
  bot.command('del', (ctx) => deleteHandler(ctx));
  bot.command('deleta', (ctx) => deleteHandler(ctx));
  // So 'd' ou 'D' sem prefixo tb funciona
  bot.hears(/^[dD]$/, (ctx) => deleteHandler(ctx));
  bot.command('bemvindo', (ctx) => bemvindoHandler(ctx));
  bot.command('legendabv', (ctx) => legendabvHandler(ctx));
  bot.command('antiporno', (ctx) => antiPornoHandler(ctx));
  bot.command('s', (ctx) => stickerHandler(ctx));
  bot.command('f', (ctx) => stickerHandler(ctx));
  bot.command('sticker', (ctx) => stickerHandler(ctx));
  bot.command('toimg', (ctx) => toimgHandler(ctx));
  bot.command('play', (ctx) => playHandler(ctx));
  bot.command('playvid', (ctx) => playvidHandler(ctx));
  bot.command('playvd', (ctx) => playvidHandler(ctx));
  bot.command('playvideo', (ctx) => playvidHandler(ctx));
  bot.command('channel', (ctx) => channelHandler(ctx));
  bot.command('status', (ctx) => statusHandler(ctx));
  bot.command('rankativo', (ctx) => rankativoHandler(ctx));
  bot.command('rankativos', (ctx) => rankativoHandler(ctx));
  bot.command('rank', (ctx) => rankativoHandler(ctx));
  bot.command('dono', (ctx) => donoHandler(ctx));
  bot.command('infobot', (ctx) => donoHandler(ctx));
  bot.command('infodono', (ctx) => donoHandler(ctx));
  bot.command('criador', (ctx) => donoHandler(ctx));
  bot.command('jogov', (ctx) => jogovHandler(ctx));
  bot.command('jogodavelha', (ctx) => jogovHandler(ctx));
  bot.command('eununca', (ctx) => eununcaHandler(ctx));
  bot.command('enquete', (ctx) => enqueteHandler(ctx));
  bot.command('enquet', (ctx) => enqueteHandler(ctx));
  bot.command('ping', (ctx) => pingHandler(ctx));
  bot.command('ia', (ctx) => iaHandler(ctx));

  // ===== TRIGGERS DA IA =====
  // Privado: responde a QUALQUER mensagem (menos comandos)
  // Grupo: responde se reply ao bot ou se começar com "ia"/"rambot"/"ram"
  bot.on('text', (ctx, next) => {
    const text = ctx.message.text || '';
    const replyTo = ctx.message.reply_to_message;
    const isPrivate = ctx.chat?.type === 'private';

    // Pula se for comando (já tratado por bot.command)
    if (text.startsWith('/')) return next();

    // PRIVADO: qualquer mensagem vai pra IA
    if (isPrivate) {
      return iaHandler(ctx);
    }

    // GRUPO: só se responder o bot ou chamar pelo nome
    const botId = ctx.botInfo?.id;
    if (replyTo && botId && replyTo.from?.id === botId) {
      return iaHandler(ctx);
    }

    if (/^(ia|rambot|ram)[\s,:;]|^ia$/i.test(text)) {
      return iaHandler(ctx);
    }

    return next();
  });

  bot.command('clima', (ctx) => climaHandler(ctx));
  bot.command('avisar', (ctx) => avisarHandler(ctx));
  bot.command('encurtar', (ctx) => encurtarHandler(ctx));
  bot.command('perfil', (ctx) => perfilHandler(ctx));
  bot.command('alugar', (ctx) => alugarHandler(ctx));
  bot.command('alugarbot', (ctx) => alugarHandler(ctx));
  bot.command('apistatus', (ctx) => apistatusHandler(ctx));
  bot.command('token', (ctx) => apistatusHandler(ctx));
  bot.command('tokenstatus', (ctx) => apistatusHandler(ctx));
  bot.command('rv', (ctx) => rvHandler(ctx));
  bot.command('resetarvelha', (ctx) => rvHandler(ctx));
  bot.command('resetavelha', (ctx) => rvHandler(ctx));
  bot.command('resetarv', (ctx) => rvHandler(ctx));
  bot.command('resetav', (ctx) => rvHandler(ctx));
  bot.command('resetvelha', (ctx) => rvHandler(ctx));
  bot.command('adverter', (ctx) => adverterHandler(ctx));
  bot.command('rmadverter', (ctx) => rmadverterHandler(ctx));
  bot.command('rmadvertencia', (ctx) => rmadverterHandler(ctx));
  bot.command('listanegra', (ctx) => listanegraHandler(ctx));
  bot.command('rmlistanegra', (ctx) => rmlistanegraHandler(ctx));
  bot.command('mute', (ctx) => muteHandler(ctx));
  bot.command('desmute', (ctx) => desmuteHandler(ctx));
  bot.command('soadm', (ctx) => soadmHandler(ctx));
  bot.command('gpf', (ctx) => fecharHandler(ctx));
  bot.command('fechar', (ctx) => fecharHandler(ctx));
  bot.command('gpa', (ctx) => abrirHandler(ctx));
  bot.command('abrir', (ctx) => abrirHandler(ctx));
  bot.command('x9', (ctx) => x9Handler(ctx));
  bot.command('limpar', (ctx) => limparHandler(ctx));
  bot.command('totag', (ctx) => totagHandler(ctx));
  bot.command('citar', (ctx) => totagHandler(ctx));
  bot.command('hidetag', (ctx) => totagHandler(ctx));
  bot.command('grupo', (ctx) => {
    const sub = ctx.payload.trim().toLowerCase();
    if (sub === 'f') return fecharHandler(ctx);
    if (sub === 'a') return abrirHandler(ctx);
    return ctx.reply('Use: /grupo f (fechar) ou /grupo a (abrir)');
  });

  // ========== CALLBACK QUERIES ==========

  bot.on('callback_query', async (ctx) => {
    try {
      const data = ctx.callbackQuery.data;

      // Callbacks do jogo da velha
      if (data.startsWith('velha_')) {
        // velha_move: velha_{pos}_{chatId}
        if (data.startsWith('velha_accept_')) {
          return await jogovCallbacks.velha_accept(ctx);
        }
        if (data.startsWith('velha_reject_')) {
          return await jogovCallbacks.velha_reject(ctx);
        }
        if (data.startsWith('velha_refresh_')) {
          return await jogovCallbacks.velha_refresh(ctx);
        }
        if (data.startsWith('velha_novo_')) {
          return await jogovCallbacks.velha_novo(ctx);
        }
        if (data.startsWith('velha_noop_')) {
          return await jogovCallbacks.velha_noop(ctx);
        }
        // velha_move cai aqui (velha_{pos}_{chatId})
        return await jogovCallbacks.velha_move(ctx);
      }

      // Callback nao reconhecido
      await ctx.answerCbQuery();
    } catch (err) {
      Logger.error('Erro no callback_query', err);
      try {
        await ctx.answerCbQuery('Erro ao processar.');
      } catch (e) {}
    }
  });

  // ========== TRATAMENTO DE ERROS ==========

  bot.catch((err, ctx) => {

    Logger.error(`Erro não tratado no bot`, err);
  });

  return bot;
}

/**
 * Inicia o bot
 */
async function startBot() {
  const bot = createBot();

  try {
    const botInfo = await bot.telegram.getMe();
    Logger.startInfo(botInfo);

    await bot.telegram.setMyCommands([
      { command: 'menu', description: '📋 Menu principal' },
      { command: 'menuadm', description: '🛡️ Menu admin' },
      { command: 'ban', description: '🚫 Banir membro' },
      { command: 'antilink', description: '🔗 Anti-link (grupos)' },
      { command: 'bemvindo', description: '👋 Boas-vindas (grupos)' },
      { command: 'legendabv', description: '📝 Legenda de boas-vindas' },
      { command: 'antiporno', description: '🔞 Anti-porno (grupos)' },
      { command: 'promover', description: '🆙 Promover a admin' },
      { command: 'rebaixar', description: '🔽 Rebaixar admin' },
      { command: 'd', description: '🗑️ Apagar mensagem (responda)' },
      { command: 's', description: '🖼️ Criar figurinha (responda a foto)' },
      { command: 'toimg', description: '🖼️ Figurinha para foto' },
      { command: 'play', description: '🎵 Baixar musica (YouTube)' },
      { command: 'playvid', description: '🎬 Baixar video (YouTube)' },
      { command: 'ping', description: '🏓 Latência do bot' },
      { command: 'ia', description: '🤖 Perguntar à IA (Gemini)' },
      { command: 'clima', description: '🌤️ Clima de qualquer cidade' },
      { command: 'avisar', description: '📨 Enviar aviso no privado' },
      { command: 'encurtar', description: '🔗 Encurtar link' },
      { command: 'perfil', description: '👤 Seu perfil com stats e nivel' },
      { command: 'channel', description: '📢 Canal do bot' },
      { command: 'rankativo', description: '🏆 Ranking de atividade' },
      { command: 'status', description: '📊 Status do grupo' },
      { command: 'listanegra', description: '🚫 Lista negra (banir membros)' },
      { command: 'rmlistanegra', description: '✅ Remover da lista negra' },
      { command: 'adverter', description: '⚠️ Dar advertencia (3 = ban)' },
      { command: 'mute', description: '🔇 Silenciar membro' },
      { command: 'desmute', description: '🔊 Tirar mute' },
      { command: 'limpar', description: '🧹 Limpar mensagens recentes do grupo' },
      { command: 'soadm', description: '🛡️ So admins podem usar comandos' },
      { command: 'fechar', description: '🔒 Fechar grupo' },
      { command: 'abrir', description: '🔓 Abrir grupo' },
      { command: 'totag', description: '📢 Marcar todos (responda msg)' },
      { command: 'apistatus', description: '📊 Status da API Gemini' },
      { command: 'help', description: '❓ Ajuda' },
    ]);

    // Remove qualquer webhook existente (força polling)
    const webhookInfo = await bot.telegram.getWebhookInfo();
    if (webhookInfo.url) {
      Logger.info(`Webhook detectado: ${webhookInfo.url} — removendo...`);
      await bot.telegram.deleteWebhook({ drop_pending_updates: true });
      Logger.success('Webhook removido! Usando polling.');
    } else {
      Logger.info('Nenhum webhook configurado. Usando polling.');
    }

    // Inicializa o agendador de tarefas da IA
    initScheduler(bot);
    Logger.info('Agendador de tarefas IA iniciado!');

    // Inicializa o rastreador de tokens (marca nova sessão)
    incrementSession();

    await bot.launch();
    Logger.success(`Bot @${botInfo.username} está online! 🚀`);

    if (config.ownerId) {
      Logger.info(`Dono configurado: ${config.ownerId}`);
    } else {
      Logger.warn('OWNER_ID não configurado!');
    }

    process.once('SIGINT', () => {
      Logger.warn('Recebido SIGINT. Desligando...');
      bot.stop('SIGINT');
    });
    process.once('SIGTERM', () => {
      Logger.warn('Recebido SIGTERM. Desligando...');
      bot.stop('SIGTERM');
    });

  } catch (err) {
    Logger.error('Erro ao iniciar o bot', err);
    process.exit(1);
  }

  return bot;
}

module.exports = { createBot, startBot };
