/**
 * 📋 RAM TELEGRAM - COMANDO MENU
 * Menu principal com botões inline do Telegram
 */

const { Markup } = require('telegraf');
const config = require('../config');
const { getTime, getDate, formatNumber } = require('../utils/helpers');
const levelingManager = require('../utils/levelingManager');

/**
 * Handler do comando /menu e /start
 */
async function menuHandler(ctx) {
  const user = ctx.from;
  const profile = levelingManager.getProfile(user.id.toString());

  const menuText = `
╔══════════════════╗
║    🌫️ *${config.botName}* 🌫️    ║
╠══════════════════╣
║  *${config.ownerName}*     ║
╚══════════════════╝

*👋 Olá, ${user.first_name || 'Usuário'}!*
📅 ${getDate()} ⏰ ${getTime()}

╭━ *📊 SEU PERFIL* ━╮
┃ ${profile.badge} Nível: *${profile.level}*
┃ ⚡ XP: \`${profile.xp}/${profile.xpNeeded}\`
┃ 🪙 Coins: \`${formatNumber(profile.coins)}\`
╰━━━━━━━━━━━━━╯

> © ${config.ownerName} • v${config.version}
  `.trim();

  // Menu com botões inline do Telegram
  const keyboard = Markup.inlineKeyboard([
    [
      Markup.button.callback('🎮 Diversão', 'menu_diversao'),
      Markup.button.callback('💰 Economia', 'menu_economia'),
    ],
    [
      Markup.button.callback('⚔️ RPG', 'menu_rpg'),
      Markup.button.callback('👥 Grupo', 'menu_grupo'),
    ],
    [
      Markup.button.callback('ℹ️ Info', 'menu_info'),
      Markup.button.callback('🏆 Ranking', 'menu_ranking'),
    ],
  ]);

  await ctx.replyWithMarkdown(menuText, keyboard);
}

/**
 * Submenu de Diversão
 */
async function menuDiversaoHandler(ctx) {
  const text = `
🎮 *DIVERSÃO*

╭━━━━━━━━━━━━━━╮
┃ /roleta - Roleta Russa 🎲
┃ /reputacao - Dar reputação ⭐
┃ /avatar - Ver avatar 🖼️
╰━━━━━━━━━━━━━━╯
  `;

  const keyboard = Markup.inlineKeyboard([
    [Markup.button.callback('🔙 Voltar', 'menu_voltar')],
  ]);

  await ctx.editMessageText(text, {
    parse_mode: 'Markdown',
    ...keyboard,
  });
}

/**
 * Submenu de Economia
 */
async function menuEconomiaHandler(ctx) {
  const text = `
💰 *ECONOMIA*

╭━━━━━━━━━━━━━━╮
┃ /daily - Recompensa diária 🎁
┃ /work - Trabalhar 💼
┃ /mine - Minerar ⛏️
┃ /depositar - Depositar 🏦
┃ /sacar - Sacar 🏦
╰━━━━━━━━━━━━━━╯
  `;

  const keyboard = Markup.inlineKeyboard([
    [Markup.button.callback('🎁 Daily', 'daily_quick')],
    [Markup.button.callback('🔙 Voltar', 'menu_voltar')],
  ]);

  await ctx.editMessageText(text, {
    parse_mode: 'Markdown',
    ...keyboard,
  });
}

/**
 * Submenu de RPG
 */
async function menuRpgHandler(ctx) {
  const text = `
⚔️ *RPG - SOLO LEVELING*

╭━━━━━━━━━━━━━━╮
┃ /rpg registrar - Criar personagem
┃ /rpg perfil - Seu perfil RPG
┃ /rpg pve - Batalhar 🎯
┃ /rpg loja - Comprar itens 🏪
┃ /rpg inventario - Seus itens 📦
┃ /rpg guilda criar - Criar guilda 🏰
╰━━━━━━━━━━━━━━╯
  `;

  const keyboard = Markup.inlineKeyboard([
    [Markup.button.callback('⚔️ Batalhar PVE', 'rpg_pve')],
    [Markup.button.callback('🔙 Voltar', 'menu_voltar')],
  ]);

  await ctx.editMessageText(text, {
    parse_mode: 'Markdown',
    ...keyboard,
  });
}

/**
 * Submenu de Grupo
 */
async function menuGrupoHandler(ctx) {
  const text = `
👥 *COMANDOS DE GRUPO*

╭━━━━━━━━━━━━━━╮
┃ /bemvindo - Configurar bem-vindo
┃ /antilink - Anti-link
┃ /lista - Listar membros
╰━━━━━━━━━━━━━━╯

*🛡️ ADMIN*
╭━━━━━━━━━━━━━━╮
┃ /ban - Banir usuário 🚫
┃ /unban - Desbanir ✅
┃ /broadcast - Mensagem global 📢
╰━━━━━━━━━━━━━━╯
  `;

  const keyboard = Markup.inlineKeyboard([
    [Markup.button.callback('🔙 Voltar', 'menu_voltar')],
  ]);

  await ctx.editMessageText(text, {
    parse_mode: 'Markdown',
    ...keyboard,
  });
}

/**
 * Submenu de Info
 */
async function menuInfoHandler(ctx) {
  const uptime = process.uptime();
  const hours = Math.floor(uptime / 3600);
  const minutes = Math.floor((uptime % 3600) / 60);
  const seconds = Math.floor(uptime % 60);

  const text = `
ℹ️ *INFORMAÇÕES*

🤖 Bot: ${config.botName}
👤 Dono: ${config.ownerName}
📦 Versão: ${config.version}
⏰ Uptime: ${hours}h ${minutes}m ${seconds}s
⚙️ Node.js: ${process.version}
💾 RAM: ${(process.memoryUsage().heapUsed / 1024 / 1024).toFixed(1)}MB
📅 ${getDate()} 🕒 ${getTime()}
  `;

  const keyboard = Markup.inlineKeyboard([
    [Markup.button.callback('🔙 Voltar', 'menu_voltar')],
  ]);

  await ctx.editMessageText(text, {
    parse_mode: 'Markdown',
    ...keyboard,
  });
}

/**
 * Handler do comando /ping
 */
async function pingHandler(ctx) {
  const start = Date.now();
  const msg = await ctx.reply('🏓 *Pong!*', { parse_mode: 'Markdown' });
  const latency = Date.now() - start;

  await ctx.telegram.editMessageText(
    ctx.chat.id,
    msg.message_id,
    null,
    `🏓 *Pong!*\n\n📶 Latência: *${latency}ms*\n🤖 API Telegram: *${latency}ms*`,
    { parse_mode: 'Markdown' }
  );
}

/**
 * Handler do comando /info
 */
async function infoHandler(ctx) {
  const uptime = process.uptime();
  const hours = Math.floor(uptime / 3600);
  const minutes = Math.floor((uptime % 3600) / 60);
  const seconds = Math.floor(uptime % 60);

  const text = `
╔══════════════════╗
║   ℹ️ *INFORMAÇÕES*   ║
╚══════════════════╝

🤖 *Bot:* ${config.botName}
👤 *Dono:* ${config.ownerName}
📦 *Versão:* ${config.version}
⏰ *Uptime:* ${hours}h ${minutes}m ${seconds}s
⚙️ *Node.js:* ${process.version}
💾 *Memória:* ${(process.memoryUsage().heapUsed / 1024 / 1024).toFixed(1)}MB
📅 *Data:* ${getDate()}
🕒 *Hora:* ${getTime()}

*© ${config.ownerName}*
  `.trim();

  await ctx.replyWithMarkdown(text);
}

/**
 * Handler do comando /avatar
 */
async function avatarHandler(ctx) {
  const targetUser = ctx.message.reply_to_message?.from || ctx.from;
  const photos = await ctx.telegram.getUserProfilePhotos(targetUser.id);

  if (photos.total_count === 0) {
    return ctx.reply('❌ Este usuário não tem foto de perfil!');
  }

  const fileId = photos.photos[0][photos.photos[0].length - 1].file_id;
  await ctx.replyWithPhoto(fileId, {
    caption: `🖼️ *Avatar de ${targetUser.first_name}*`,
    parse_mode: 'Markdown',
  });
}

/**
 * Callback query handlers para o menu
 */
const menuCallbacks = {
  menu_voltar: menuHandler,
  menu_diversao: menuDiversaoHandler,
  menu_economia: menuEconomiaHandler,
  menu_rpg: menuRpgHandler,
  menu_grupo: menuGrupoHandler,
  menu_info: menuInfoHandler,
  menu_ranking: async (ctx) => {
    // Redireciona para o comando /ranking
    await ctx.answerCbQuery('🏆 Abrindo ranking...');
    const { rankingHandler } = require('./leveling');
    // Simula um contexto de comando
    ctx.message = ctx.update.callback_query.message;
    await rankingHandler(ctx);
  },
  daily_quick: async (ctx) => {
    await ctx.answerCbQuery('🎁 Coletando daily...');
    const { dailyHandler } = require('./economy');
    await dailyHandler(ctx);
  },
  rpg_pve: async (ctx) => {
    await ctx.answerCbQuery('⚔️ Iniciando batalha...');
    const { rpgHandler } = require('./rpg');
    // Simula o comando /rpg pve
    ctx.message.text = '/rpg pve';
    await rpgHandler(ctx);
  },
};

module.exports = {
  menuHandler,
  pingHandler,
  infoHandler,
  avatarHandler,
  menuCallbacks,
};
