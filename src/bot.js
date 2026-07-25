/**
 * 🤖 RAM TELEGRAM - CONFIGURAÇÃO DO BOT
 */

const { Telegraf } = require('telegraf');
const config = require('./config');
const Logger = require('./middleware/logger');

const { menuHandler } = require('./menus/menu');
const { menuadmHandler } = require('./menus/menuadm');
const { antiLinkMiddleware, antilinkHandler } = require('./adm/antilink');
const { banHandler } = require('./adm/ban');
const { bemvindoMiddleware, bemvindoHandler, legendabvHandler } = require('./adm/bemvindo');
const { antiPornoMiddleware, antiPornoHandler } = require('./adm/antiporno');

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

  // Middleware anti-link (grupos)
  bot.use(antiLinkMiddleware);

  // ========== EVENTOS ==========

  // Boas-vindas para novos membros
  bot.on('new_chat_members', bemvindoMiddleware);

  // Anti-porno (verifica fotos)
  bot.use(antiPornoMiddleware);

  // ========== COMANDOS ==========

  bot.start((ctx) => menuHandler(ctx));
  bot.help((ctx) => menuHandler(ctx));
  bot.command('menu', (ctx) => menuHandler(ctx));
  bot.command('menuadm', (ctx) => menuadmHandler(ctx));
  bot.command('antilink', (ctx) => antilinkHandler(ctx));
  bot.command('ban', (ctx) => banHandler(ctx));
  bot.command('bemvindo', (ctx) => bemvindoHandler(ctx));
  bot.command('legendabv', (ctx) => legendabvHandler(ctx));
  bot.command('antiporno', (ctx) => antiPornoHandler(ctx));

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
      { command: 'help', description: '❓ Ajuda' },
    ]);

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
