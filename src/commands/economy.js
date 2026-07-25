/**
 * 💰 RAM TELEGRAM - COMANDOS DE ECONOMIA
 * Daily, work, mine com botões inline do Telegram
 */

const { Markup } = require('telegraf');
const levelingManager = require('../utils/levelingManager');
const { parseDuration, formatNumber, getRandom } = require('../utils/helpers');

/**
 * Handler do comando /daily
 */
async function dailyHandler(ctx) {
  const userId = ctx.from.id.toString();
  const result = levelingManager.claimDaily(userId);

  if (!result.success) {
    const remaining = parseDuration(Math.ceil(result.remaining / 1000));
    const profile = levelingManager.getProfile(userId);
    return ctx.replyWithMarkdown(
      `⏳ *Aguarde!*\n\nVocê já pegou seu daily hoje!\nPróximo daily em: *${remaining}*\n\n🔄 Streak: *${profile.dailyStreak} dias*`
    );
  }

  const streakEmoji = result.streak >= 7 ? '🔥' : result.streak >= 3 ? '⭐' : '🌱';

  const keyboard = Markup.inlineKeyboard([
    [
      Markup.button.callback('💼 Trabalhar', 'work_quick'),
      Markup.button.callback('⛏️ Minerar', 'mine_quick'),
    ],
    [Markup.button.callback('📊 Ver Perfil', 'perfil_quick')],
  ]);

  await ctx.replyWithMarkdown(`
╔══════════════════╗
║   🎁 *DAILY* 🎁     ║
╚══════════════════╝

*👤 ${ctx.from.first_name}*

💰 Recompensa: *+${formatNumber(result.reward)} 🪙*
📦 Base: ${formatNumber(result.baseReward)} 🪙
✨ Bônus streak: *+${formatNumber(result.streakBonus)} 🪙*

${streakEmoji} Streak: *${result.streak} dias*

📆 Volte amanhã para mais!
  `, keyboard);
}

/**
 * Handler do comando /work
 */
async function workHandler(ctx) {
  const userId = ctx.from.id.toString();
  const result = levelingManager.work(userId);

  if (!result.success) {
    const remaining = parseDuration(Math.ceil(result.remaining / 1000));
    return ctx.replyWithMarkdown(
      `⏳ *Cansado!*\n\nDescanse um pouco antes de trabalhar novamente.\nTempo restante: *${remaining}*`
    );
  }

  const workEmojis = {
    'Programador': '💻',
    'Médico': '🏥',
    'Professor': '📚',
    'Motorista': '🚗',
    'Garçom': '🍽️',
    'Segurança': '🔒',
    'Vendedor': '🛒',
    'Designer': '🎨',
  };

  const emoji = workEmojis[result.job] || '💼';

  const keyboard = Markup.inlineKeyboard([
    [
      Markup.button.callback('🎁 Daily', 'daily_quick'),
      Markup.button.callback('⛏️ Minerar', 'mine_quick'),
    ],
    [Markup.button.callback('📊 Ver Perfil', 'perfil_quick')],
  ]);

  await ctx.replyWithMarkdown(`
╔══════════════════╗
║   💼 *TRABALHO* 💼  ║
╚══════════════════╝

*👤 ${ctx.from.first_name}*

${emoji} Profissão: *${result.job}*
💰 Salário: *+${formatNumber(result.salary)} 🪙*
✨ Bônus: *+${formatNumber(result.bonus)} 🪙*

🤑 *Total: +${formatNumber(result.total)} 🪙*

⏰ Volte em 1 hora!
  `, keyboard);
}

/**
 * Handler do comando /mine
 */
async function mineHandler(ctx) {
  const userId = ctx.from.id.toString();
  const result = levelingManager.mine(userId);

  if (!result.success) {
    const remaining = parseDuration(Math.ceil(result.remaining / 1000));
    return ctx.replyWithMarkdown(
      `⏳ *Minério esgotado!*\n\nTempo restante: *${remaining}*`
    );
  }

  const quantityText = result.quantity > 1 ? ` (x${result.quantity} 💫)` : '';

  const keyboard = Markup.inlineKeyboard([
    [
      Markup.button.callback('💼 Trabalhar', 'work_quick'),
      Markup.button.callback('🎁 Daily', 'daily_quick'),
    ],
    [Markup.button.callback('📊 Ver Perfil', 'perfil_quick')],
  ]);

  await ctx.replyWithMarkdown(`
⛏️ *MINERAÇÃO!*

*👤 ${ctx.from.first_name}*

🔸 Minério: ${result.ore}${quantityText}
💰 Valor: *+${formatNumber(result.total)} 🪙*

⏰ Volte em 5 minutos!
  `, keyboard);
}

/**
 * Handler do comando /depositar
 */
async function depositarHandler(ctx) {
  const userId = ctx.from.id.toString();
  const args = ctx.message.text.split(' ');
  const amount = args[1]?.toLowerCase();

  if (!amount) {
    const profile = levelingManager.getProfile(userId);
    const keyboard = Markup.inlineKeyboard([
      [Markup.button.callback('💰 Depositar Tudo', `depositar_all_${profile.coins}`)],
    ]);
    return ctx.replyWithMarkdown(
      `⚠️ Uso: /depositar <quantidade | all>\n\n💳 Carteira: *${formatNumber(profile.coins)} 🪙*\n\nExemplo: /depositar 500`,
      keyboard
    );
  }

  const profile = levelingManager.getProfile(userId);

  let value;
  if (amount === 'all' || amount === 'tudo') {
    value = profile.coins;
  } else {
    value = parseInt(amount);
    if (isNaN(value) || value <= 0) {
      return ctx.reply('⚠️ Digite uma quantidade válida!');
    }
  }

  if (value <= 0) {
    return ctx.reply('❌ Você não tem coins para depositar!');
  }

  const result = levelingManager.addBank(userId, value);

  const keyboard = Markup.inlineKeyboard([
    [Markup.button.callback('💰 Sacar', 'sacar_quick')],
    [Markup.button.callback('📊 Perfil', 'perfil_quick')],
  ]);

  await ctx.replyWithMarkdown(
    `🏦 *Depósito realizado!*\n\n💳 Depositou: *+${formatNumber(value)} 🪙*\n💳 Carteira: *${formatNumber(result.coins)} 🪙*\n🏦 Banco: *${formatNumber(result.bank)} 🪙*`,
    keyboard
  );
}

/**
 * Handler do comando /sacar
 */
async function sacarHandler(ctx) {
  const userId = ctx.from.id.toString();
  const args = ctx.message.text.split(' ');
  const amount = args[1]?.toLowerCase();

  if (!amount) {
    const profile = levelingManager.getProfile(userId);
    const keyboard = Markup.inlineKeyboard([
      [Markup.button.callback('💰 Sacar Tudo', `sacar_all_${profile.bank}`)],
    ]);
    return ctx.replyWithMarkdown(
      `⚠️ Uso: /sacar <quantidade | all>\n\n🏦 Banco: *${formatNumber(profile.bank)} 🪙*\n\nExemplo: /sacar 500`,
      keyboard
    );
  }

  const profile = levelingManager.getProfile(userId);

  let value;
  if (amount === 'all' || amount === 'tudo') {
    value = profile.bank;
  } else {
    value = parseInt(amount);
    if (isNaN(value) || value <= 0) {
      return ctx.reply('⚠️ Digite uma quantidade válida!');
    }
  }

  if (value <= 0) {
    return ctx.reply('❌ Você não tem coins no banco!');
  }

  const result = levelingManager.withdrawBank(userId, value);

  const keyboard = Markup.inlineKeyboard([
    [Markup.button.callback('💰 Depositar', 'depositar_quick')],
    [Markup.button.callback('📊 Perfil', 'perfil_quick')],
  ]);

  await ctx.replyWithMarkdown(
    `🏦 *Saque realizado!*\n\n💰 Sacou: *+${formatNumber(value)} 🪙*\n💳 Carteira: *${formatNumber(result.coins)} 🪙*\n🏦 Banco: *${formatNumber(result.bank)} 🪙*`,
    keyboard
  );
}

/**
 * Handler do comando /roleta
 */
async function roletaHandler(ctx) {
  const userId = ctx.from.id.toString();
  const profile = levelingManager.getProfile(userId);

  const args = ctx.message.text.split(' ');
  const amount = args[1]?.toLowerCase();

  if (!amount) {
    // Mostrar sugestões com botões
    const sugestoes = [100, 500, 1000, 5000].filter(v => v <= profile.coins);
    const buttons = sugestoes.map(v => [
      Markup.button.callback(`🎲 ${formatNumber(v)} 🪙`, `roleta_${v}`),
    ]);
    return ctx.replyWithMarkdown(
      `⚠️ Uso: /roleta <quantidade>\n\n💳 Saldo: *${formatNumber(profile.coins)} 🪙*\n\nEscolha um valor:`,
      Markup.inlineKeyboard(buttons)
    );
  }

  let bet = parseInt(amount);
  if (isNaN(bet) || bet <= 0) {
    return ctx.reply('⚠️ Digite uma quantidade válida!');
  }

  if (bet > profile.coins) {
    return ctx.reply(`❌ Você só tem ${formatNumber(profile.coins)} 🪙!`);
  }

  // Roleta russa
  const chance = Math.random();
  let won = false;
  let multiplier = 1;
  let emoji_result = '';
  let resultText = '';

  if (chance < 0.4) { // 40% perder
    won = false;
    multiplier = 0;
    resultText = '💥 *BOOM!* Você perdeu tudo!';
    emoji_result = '💀';
    levelingManager.removeCoins(userId, bet);
  } else if (chance < 0.7) { // 30% 1.5x
    won = true;
    multiplier = 1.5;
    resultText = '🔫 *Click...* Você sobreviveu!';
    emoji_result = '😰';
    levelingManager.addCoins(userId, Math.floor(bet * 0.5));
  } else if (chance < 0.9) { // 20% 2x
    won = true;
    multiplier = 2;
    resultText = '🎯 *Sobreviveu com estilo!*';
    emoji_result = '😎';
    levelingManager.addCoins(userId, bet);
  } else if (chance < 0.97) { // 7% 3x
    won = true;
    multiplier = 3;
    resultText = '🌟 *Sortudo!*';
    emoji_result = '🤩';
    levelingManager.addCoins(userId, bet * 2);
  } else { // 3% 5x
    won = true;
    multiplier = 5;
    resultText = '👑 *JACKPOT!*';
    emoji_result = '🤯';
    levelingManager.addCoins(userId, bet * 4);
  }

  const newProfile = levelingManager.getProfile(userId);
  const profit = won ? Math.floor(bet * (multiplier - 1)) : -bet;

  const keyboard = Markup.inlineKeyboard([
    [Markup.button.callback('🎲 Jogar Novamente', `roleta_${bet}`)],
    [Markup.button.callback('📊 Ver Perfil', 'perfil_quick')],
  ]);

  await ctx.replyWithMarkdown(`${emoji_result} *ROLETA RUSSA* ${emoji_result}

👤 *${ctx.from.first_name}*
💰 Aposta: *${formatNumber(bet)} 🪙*

${resultText}
📈 Multiplicador: *${multiplier}x*
📊 Resultado: ${profit >= 0 ? '+' : ''}${formatNumber(profit)} 🪙

💳 Saldo: *${formatNumber(newProfile.coins)} 🪙*
  `, keyboard);
}

/**
 * Callbacks da economia
 */
const economyCallbacks = {
  daily_quick: async (ctx) => {
    await ctx.answerCbQuery('🎁 Coletando daily...');
    ctx.message.text = '/daily';
    await dailyHandler(ctx);
  },
  work_quick: async (ctx) => {
    await ctx.answerCbQuery('💼 Trabalhando...');
    ctx.message.text = '/work';
    await workHandler(ctx);
  },
  mine_quick: async (ctx) => {
    await ctx.answerCbQuery('⛏️ Minerando...');
    ctx.message.text = '/mine';
    await mineHandler(ctx);
  },
  perfil_quick: async (ctx) => {
    await ctx.answerCbQuery('📊 Carregando perfil...');
    ctx.message.text = '/perfil';
    const { perfilHandler } = require('./leveling');
    await perfilHandler(ctx);
  },
  depositar_quick: async (ctx) => {
    await ctx.answerCbQuery('🏦 Abrindo depósito...');
    ctx.message.text = '/depositar';
    await depositarHandler(ctx);
  },
  sacar_quick: async (ctx) => {
    await ctx.answerCbQuery('🏦 Abrindo saque...');
    ctx.message.text = '/sacar';
    await sacarHandler(ctx);
  },
};

module.exports = {
  dailyHandler,
  workHandler,
  mineHandler,
  depositarHandler,
  sacarHandler,
  roletaHandler,
  economyCallbacks,
};
