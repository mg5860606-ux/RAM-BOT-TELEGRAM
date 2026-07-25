/**
 * 🤖 RAM TELEGRAM - CONFIGURAÇÃO DO BOT
 * Inicialização e registro de todos os handlers
 */

const { Telegraf } = require('telegraf');
const config = require('./config');
const Logger = require('./middleware/logger');

// Commands
const { menuHandler, pingHandler, infoHandler, avatarHandler, menuCallbacks } = require('./commands/menu');
const { banHandler, unbanHandler, broadcastHandler, sayHandler, evalHandler, isOwner, isBanned, adminCallbacks } = require('./commands/admin');
const { bemvindoHandler, antilinkHandler, listaHandler, antiLinkMiddleware } = require('./commands/group');
const { perfilHandler, rankingHandler, reputacaoHandler } = require('./commands/leveling');
const { dailyHandler, workHandler, mineHandler, depositarHandler, sacarHandler, roletaHandler, economyCallbacks } = require('./commands/economy');
const { rpgHandler, rpgCallbacks } = require('./commands/rpg');

/**
 * Inicializa o bot com todos os handlers
 */
function createBot() {
  // Verificar token
  if (!config.botToken) {
    Logger.error('BOT_TOKEN não configurado! Crie um arquivo .env baseado no .env.example');
    process.exit(1);
  }

  const bot = new Telegraf(config.botToken);

  // ========== MIDDLEWARE GLOBAL ==========

  // Logger de comandos
  bot.use(async (ctx, next) => {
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

  // Verificar banimento
  bot.use(async (ctx, next) => {
    if (ctx.from && isBanned(ctx.from.id)) {
      return; // Usuário banido, ignorar mensagem
    }
    return next();
  });

  // Anti-link middleware para grupos
  bot.use(antiLinkMiddleware);

  // ========== COMANDOS PRINCIPAIS ==========

  bot.start((ctx) => menuHandler(ctx));
  bot.help((ctx) => menuHandler(ctx));

  // Comandos de menu
  bot.command('menu', (ctx) => menuHandler(ctx));
  bot.command('ping', (ctx) => pingHandler(ctx));
  bot.command('info', (ctx) => infoHandler(ctx));
  bot.command('avatar', (ctx) => avatarHandler(ctx));

  // Comandos de admin
  bot.command('ban', (ctx) => banHandler(ctx));
  bot.command('unban', (ctx) => unbanHandler(ctx));
  bot.command('broadcast', (ctx) => broadcastHandler(ctx));
  bot.command('say', (ctx) => sayHandler(ctx));
  bot.command('eval', (ctx) => evalHandler(ctx));

  // Comandos de grupo
  bot.command('bemvindo', (ctx) => bemvindoHandler(ctx));
  bot.command('antilink', (ctx) => antilinkHandler(ctx));
  bot.command('lista', (ctx) => listaHandler(ctx));

  // Comandos de leveling
  bot.command('perfil', (ctx) => perfilHandler(ctx));
  bot.command('ranking', (ctx) => rankingHandler(ctx));
  bot.command('rank', (ctx) => rankingHandler(ctx));
  bot.command('reputacao', (ctx) => reputacaoHandler(ctx));
  bot.command('rep', (ctx) => reputacaoHandler(ctx));

  // Comandos de economia
  bot.command('daily', (ctx) => dailyHandler(ctx));
  bot.command('work', (ctx) => workHandler(ctx));
  bot.command('mine', (ctx) => mineHandler(ctx));
  bot.command('depositar', (ctx) => depositarHandler(ctx));
  bot.command('dep', (ctx) => depositarHandler(ctx));
  bot.command('sacar', (ctx) => sacarHandler(ctx));
  bot.command('roleta', (ctx) => roletaHandler(ctx));

  // Comandos de RPG
  bot.command('rpg', (ctx) => rpgHandler(ctx));

  // ========== CALLBACK QUERIES (BOTÕES INLINE) ==========

  bot.on('callback_query', async (ctx) => {
    try {
      const data = ctx.callbackQuery.data;
      await ctx.answerCbQuery(); // Evitar loading no botão

      Logger.command(ctx.from.id, ctx.from.first_name, `[BUTTON] ${data}`);

      // === MENU CALLBACKS ===
      if (menuCallbacks[data]) {
        return await menuCallbacks[data](ctx);
      }

      // === RPG CALLBACKS ===
      if (rpgCallbacks[data]) {
        return await rpgCallbacks[data](ctx);
      }

      // === ECONOMY CALLBACKS ===
      if (economyCallbacks[data]) {
        return await economyCallbacks[data](ctx);
      }

      // === ADMIN CALLBACKS ===
      // Ban confirm: ban_confirm_<id>
      if (data.startsWith('ban_confirm_')) {
        const targetId = parseInt(data.replace('ban_confirm_', ''));
        return await adminCallbacks.ban_confirm(ctx, targetId);
      }

      // Unban confirm: unban_confirm_<id>
      if (data.startsWith('unban_confirm_')) {
        const targetId = parseInt(data.replace('unban_confirm_', ''));
        return await adminCallbacks.unban_confirm(ctx, targetId);
      }

      // Cancel action
      if (data === 'ban_cancel') {
        return await adminCallbacks.ban_cancel(ctx);
      }

      // Broadcast confirm
      if (data === 'broadcast_confirm') {
        return await adminCallbacks.broadcast_confirm(ctx);
      }

      // === RPG CLASSE CALLBACK ===
      // Formato: rpg_classe_<nome>_<classe>
      if (data.startsWith('rpg_classe_')) {
        const parts = data.split('_');
        const nome = parts[2];
        const classeRaw = parts.slice(3).join('_');
        const classe = classeRaw.replace(/_/g, ' ');

        // Simular o comando de registro
        const { rpgEngine } = require('../utils/rpgEngine');
        const config = require('./config');
        const userId = ctx.from.id.toString();

        const classesValidas = Object.keys(config.rpg.classes);
        const classeEncontrada = classesValidas.find(c => c.toLowerCase() === classe.toLowerCase());

        if (!classeEncontrada) {
          return ctx.editMessageText('❌ Classe inválida!');
        }

        const result = rpgEngine.register(userId, nome, classeEncontrada);

        if (result.success) {
          const classData = config.rpg.classes[classeEncontrada];
          await ctx.editMessageText(`
✅ *REGISTRADO COM SUCESSO!*

⚔️ *${nome}*
👤 Classe: *${classeEncontrada}*
💪 Força: ${classData.forca}
🛡️ Defesa: ${classData.defesa}
⚡ Agilidade: ${classData.agilidade}
🔮 Magia: ${classData.magia}
🎯 Skill: ${classData.skill}
🪙 Ouro inicial: ${config.rpg.startGold}

Use /rpg pve para batalhar contra monstros!
          `, { parse_mode: 'Markdown' });
        } else {
          await ctx.editMessageText(`❌ ${result.msg}`);
        }
        return;
      }

      // === RPG COMPRAR/EQUIPAR/USAR CALLBACKS ===
      if (data.startsWith('rpg_comprar_')) {
        const itemId = data.replace('rpg_comprar_', '');
        ctx.message.text = `/rpg comprar ${itemId}`;
        const { rpgHandler: rpgCmd } = require('./commands/rpg');
        return await rpgCmd(ctx);
      }

      if (data.startsWith('rpg_equipar_')) {
        const itemId = data.replace('rpg_equipar_', '');
        ctx.message.text = `/rpg equipar ${itemId}`;
        const { rpgHandler: rpgCmd } = require('./commands/rpg');
        return await rpgCmd(ctx);
      }

      if (data.startsWith('rpg_usar_')) {
        const itemId = data.replace('rpg_usar_', '');
        ctx.message.text = `/rpg usar ${itemId}`;
        const { rpgHandler: rpgCmd } = require('./commands/rpg');
        return await rpgCmd(ctx);
      }

      // RPG guilda info
      if (data.startsWith('rpg_guilda_info_')) {
        const guildName = data.replace('rpg_guilda_info_', '').replace(/_/g, ' ');
        ctx.message.text = `/rpg guilda info ${guildName}`;
        const { rpgHandler: rpgCmd } = require('./commands/rpg');
        return await rpgCmd(ctx);
      }

      // === ROULETTE CALLBACKS ===
      if (data.startsWith('roleta_')) {
        const bet = data.replace('roleta_', '');
        ctx.message.text = `/roleta ${bet}`;
        const { roletaHandler: roletaCmd } = require('./commands/economy');
        return await roletaCmd(ctx);
      }

      // === DEPOSITAR/SAQUES CALLBACKS ===
      if (data.startsWith('depositar_all_')) {
        const amount = data.replace('depositar_all_', '');
        ctx.message.text = `/depositar all ${amount}`;
        const { depositarHandler: depCmd } = require('./commands/economy');
        return await depCmd(ctx);
      }

      if (data.startsWith('sacar_all_')) {
        const amount = data.replace('sacar_all_', '');
        ctx.message.text = `/sacar all ${amount}`;
        const { sacarHandler: sacarCmd } = require('./commands/economy');
        return await sacarCmd(ctx);
      }

      // Callback não reconhecido
      await ctx.answerCbQuery('❌ Comando não encontrado');
      Logger.warn(`Callback não reconhecido: ${data}`);

    } catch (err) {
      Logger.error('Erro no callback query', err);
      try {
        await ctx.answerCbQuery('❌ Erro ao processar');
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
    // Obter informações do bot
    const botInfo = await bot.telegram.getMe();
    Logger.startInfo(botInfo);

    // Configurar comandos do menu do Telegram
    await bot.telegram.setMyCommands([
      { command: 'menu', description: '📋 Menu principal' },
      { command: 'perfil', description: '📊 Seu perfil' },
      { command: 'rpg', description: '⚔️ Sistema RPG' },
      { command: 'daily', description: '🎁 Recompensa diária' },
      { command: 'work', description: '💼 Trabalhar' },
      { command: 'mine', description: '⛏️ Minerar' },
      { command: 'roleta', description: '🎲 Roleta Russa' },
      { command: 'ranking', description: '🏆 Ranking do bot' },
      { command: 'depositar', description: '🏦 Depositar coins' },
      { command: 'sacar', description: '🏦 Sacar coins' },
      { command: 'ping', description: '🏓 Latência do bot' },
      { command: 'info', description: 'ℹ️ Informações do bot' },
      { command: 'avatar', description: '🖼️ Avatar do usuário' },
      { command: 'lista', description: '👥 Listar membros' },
      { command: 'reputacao', description: '⭐ Dar reputação' },
      { command: 'help', description: '❓ Ajuda' },
    ]);

    // Iniciar bot
    await bot.launch();
    Logger.success(`Bot @${botInfo.username} está online! 🚀`);

    // Log de dono
    if (config.ownerId) {
      Logger.info(`Dono configurado: ${config.ownerId}`);
    } else {
      Logger.warn('OWNER_ID não configurado! Use /eval para configurar.');
    }

    // Enable graceful stop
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
