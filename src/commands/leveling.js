/**
 * ⬆️ RAM TELEGRAM - COMANDOS DE LEVELING
 * Perfil, ranking e progressão do usuário
 */

const levelingManager = require('../utils/levelingManager');
const { getTime, getDate, formatNumber } = require('../utils/helpers');

/**
 * Handler do comando /perfil
 */
async function perfilHandler(ctx) {
  const targetUser = ctx.message.reply_to_message?.from || ctx.from;
  const userId = targetUser.id.toString();
  const profile = levelingManager.getProfile(userId);

  // Barra de progresso
  const progressBar = createProgressBar(profile.xpProgress);

  const perfilText = `
╔══════════════════╗
║    *📊 PERFIL* 📊     ║
╚══════════════════╝

👤 *${targetUser.first_name}* ${profile.badge}

╭━ *NÍVEL & XP* ━╮
┃ Nível: *${profile.level}*
┃ XP: \`${profile.xp} / ${profile.xpNeeded}\`
┃ ${progressBar} *${profile.xpProgress}%*
╰━━━━━━━━━━━╯

╭━ *💰 ECONOMIA* ━╮
┃ 🪙 Coins: \`${formatNumber(profile.coins)}\`
┃ 🏦 Banco: \`${formatNumber(profile.bank)}\`
╰━━━━━━━━━━━╯

╭━ *📊 ESTATÍSTICAS* ━╮
┃ 💬 Mensagens: \`${formatNumber(profile.mensagens)}\`
┃ ⚡ Comandos: \`${formatNumber(profile.comandos)}\`
┃ ⭐ Reputação: \`${profile.reputacao}\`
┃ 📅 Streak: \`${profile.dailyStreak} dias\`
╰━━━━━━━━━━━╯

📆 ${getDate()} ⏰ ${getTime()}
  `.trim();

  await ctx.replyWithMarkdown(perfilText);
}

/**
 * Handler do comando /rank ou /ranking
 */
async function rankingHandler(ctx) {
  const args = ctx.message.text.split(' ');
  const tipo = args[1]?.toLowerCase() || 'level';

  const tiposValidos = ['level', 'coins', 'bank', 'reputacao', 'mensagens'];
  if (!tiposValidos.includes(tipo)) {
    return ctx.replyWithMarkdown(`
⚠️ *Tipos de ranking válidos:*
/ranking level - Por nível
/ranking coins - Por coins
/ranking bank - Por banco
/ranking reputacao - Por reputação
/ranking mensagens - Por mensagens
    `);
  }

  const ranking = levelingManager.getRanking(tipo);

  if (ranking.length === 0) {
    return ctx.reply('❌ Nenhum usuário encontrado no ranking!');
  }

  const medals = ['🥇', '🥈', '🥉'];
  let rankText = `
╔══════════════════╗
║    🏆 *RANKING* 🏆     ║
╚══════════════════╝
📊 *Categoria:* ${getTipoLabel(tipo)}
╭━━━━━━━━━━━━━━━━━━━╮
`;

  for (const user of ranking) {
    const medal = medals[user.rank - 1] || `#${user.rank}`;
    const value = getTipoValue(tipo, user);
    rankText += `┃ ${medal} ${user.nome} — *${formatNumber(value)}*
`;
  }

  rankText += `╰━━━━━━━━━━━━━━━━━━━╯`;

  await ctx.replyWithMarkdown(rankText);
}

function getTipoLabel(tipo) {
  const labels = {
    level: 'Nível',
    coins: 'Coins',
    bank: 'Banco',
    reputacao: 'Reputação',
    mensagens: 'Mensagens',
  };
  return labels[tipo] || 'Nível';
}

function getTipoValue(tipo, user) {
  const values = {
    level: user.level,
    coins: user.coins,
    bank: user.bank,
    reputacao: user.reputacao,
    mensagens: user.mensagens,
  };
  return values[tipo] || user.level;
}

function createProgressBar(percent, size = 12) {
  const filled = Math.round((percent / 100) * size);
  const empty = size - filled;
  return '█'.repeat(filled) + '░'.repeat(empty);
}

/**
 * Handler do comando /reputacao
 */
async function reputacaoHandler(ctx) {
  const targetUser = ctx.message.reply_to_message?.from;

  if (!targetUser) {
    return ctx.reply('⚠️ Responda a mensagem de quem deseja dar reputação!\n\nUso: /reputacao (respondendo a mensagem)');
  }

  if (targetUser.id === ctx.from.id) {
    return ctx.reply('❌ Você não pode dar reputação a si mesmo!');
  }

  const userRep = levelingManager.addReputation(ctx.from.id.toString(), targetUser.id.toString());

  await ctx.replyWithMarkdown(
    `⭐ *${ctx.from.first_name}* deu reputação para *${targetUser.first_name}*!\n\n📊 Total de reputação: *${userRep}*`
  );
}

module.exports = {
  perfilHandler,
  rankingHandler,
  reputacaoHandler,
  createProgressBar,
};
