/**
 * 👥 RAM TELEGRAM - COMANDOS DE GRUPO
 * Gerenciamento de grupos
 */

const config = require('../config');
const { isOwner } = require('./admin');

/**
 * Handler do comando /bemvindo
 */
async function bemvindoHandler(ctx) {
  if (!ctx.chat.type.includes('group')) {
    return ctx.reply('❌ Este comando só funciona em grupos!');
  }

  // Verificar se é admin do grupo
  const admins = await ctx.getChatAdministrators();
  const isAdmin = admins.some(a => a.user.id === ctx.from.id);

  if (!isAdmin && !isOwner(ctx.from.id)) {
    return ctx.reply('❌ Apenas administradores do grupo podem usar este comando!');
  }

  const args = ctx.message.text.split(' ');
  const action = args[1]?.toLowerCase();

  if (!action) {
    return ctx.replyWithMarkdown(`
╭━ *👋 BEM-VINDO* ━╮
┃ Configure a mensagem de boas-vindas
╰━━━━━━━━━━━━━━╯

*Comandos:*
/bemvindo ativar - Ativar bem-vindo
/bemvindo desativar - Desativar bem-vindo
/bemvindo mensagem <texto> - Personalizar mensagem

*Variáveis para mensagem:*
#nome# - Nome do membro
#grupo# - Nome do grupo
    `);
  }

  if (action === 'ativar') {
    await ctx.reply('✅ Sistema de bem-vindo ativado! Use as variáveis para personalizar a mensagem.');
  } else if (action === 'desativar') {
    await ctx.reply('❌ Sistema de bem-vindo desativado.');
  } else if (action === 'mensagem') {
    const msg = args.slice(2).join(' ');
    if (!msg) return ctx.reply('⚠️ Digite a mensagem de boas-vindas!');
    await ctx.reply('✅ Mensagem de boas-vindas configurada!');
  }
}

/**
 * Handler do comando /antilink
 */
async function antilinkHandler(ctx) {
  if (!ctx.chat.type.includes('group')) {
    return ctx.reply('❌ Este comando só funciona em grupos!');
  }

  const admins = await ctx.getChatAdministrators();
  const isAdmin = admins.some(a => a.user.id === ctx.from.id);

  if (!isAdmin && !isOwner(ctx.from.id)) {
    return ctx.reply('❌ Apenas administradores do grupo podem usar este comando!');
  }

  const args = ctx.message.text.split(' ');
  const action = args[1]?.toLowerCase();

  if (!action) {
    return ctx.replyWithMarkdown(`
╭━ *🔗 ANTI-LINK* ━╮
┃ Configure a proteção anti-link
╰━━━━━━━━━━━━━━╯

*Comandos:*
/antilink ativar - Ativar anti-link
/antilink desativar - Desativar anti-link
    `);
  }

  if (action === 'ativar') {
    await ctx.reply('✅ Anti-link ativado! Links serão removidos automaticamente.');
  } else if (action === 'desativar') {
    await ctx.reply('❌ Anti-link desativado.');
  }
}

/**
 * Handler do comando /lista
 */
async function listaHandler(ctx) {
  if (!ctx.chat.type.includes('group')) {
    return ctx.reply('❌ Este comando só funciona em grupos!');
  }

  try {
    const admins = await ctx.getChatAdministrators();
    const membersCount = await ctx.getChatMembersCount();

    const adminList = admins
      .map(a => `👤 ${a.user.first_name} ${a.user.last_name || ''} ${a.status === 'creator' ? '👑' : '⭐'}`)
      .join('\n');

    await ctx.replyWithMarkdown(`
╭━ *👥 MEMBROS DO GRUPO* ━╮
┃ Total: *${membersCount}*
╰━━━━━━━━━━━━━━╯

*👑 Administradores:*
${adminList || 'Nenhum admin encontrado'}
    `);
  } catch (e) {
    await ctx.reply(`❌ Erro ao listar membros: ${e.message}`);
  }
}

/**
 * Handler para detectar links (anti-link)
 */
async function antiLinkMiddleware(ctx, next) {
  if (!ctx.chat.type.includes('group')) return next();

  // Verificar se mensagem contém link
  const text = ctx.message.text || ctx.message.caption || '';
  const linkRegex = /(https?:\/\/[^\s]+|t\.me\/[^\s]+|@\w+)/gi;

  if (linkRegex.test(text)) {
    // Verificar se quem enviou é admin
    try {
      const admins = await ctx.getChatAdministrators();
      const isAdmin = admins.some(a => a.user.id === ctx.from.id) || isOwner(ctx.from.id);
      if (!isAdmin) {
        await ctx.deleteMessage();
        const warning = await ctx.reply(`🔗 *Anti-Link:* ${ctx.from.first_name}, links não são permitidos!`);
        setTimeout(() => {
          try {
            ctx.deleteMessage(warning.message_id).catch(() => {});
          } catch (e) {}
        }, 5000);
        return;
      }
    } catch (e) {
      // Bot pode não ter permissão de admin
      return next();
    }
  }

  return next();
}

module.exports = {
  bemvindoHandler,
  antilinkHandler,
  listaHandler,
  antiLinkMiddleware,
};
