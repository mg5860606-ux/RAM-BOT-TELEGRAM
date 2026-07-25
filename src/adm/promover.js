/**
 * 🆙 RAM TELEGRAM - PROMOVER / REBAIXAR
 * /promover - Promove um membro a admin
 * /rebaixar - Remove poderes de admin
 */

const config = require('../config');
const Logger = require('../middleware/logger');

// Cache pra avisar 1x por grupo
const warnedNoAdmin = new Set();

/**
 * Tenta encontrar o usuário alvo (reply ou @menção)
 */
function findTarget(ctx, admins) {
  // Reply
  if (ctx.message.reply_to_message?.from) {
    return { user: ctx.message.reply_to_message.from, found: true };
  }

  // @menção
  const args = ctx.message.text.split(' ');
  const mention = args[1];
  if (mention?.startsWith('@')) {
    const username = mention.slice(1).toLowerCase();
    const found = admins.find(a => a.user.username?.toLowerCase() === username);
    if (found) return { user: found.user, found: true };
    return { user: null, found: false, notFound: true };
  }

  return { user: null, found: false };
}

/**
 * Verifica se o bot pode promover/rebaixar
 */
async function checkBotCanPromote(ctx) {
  try {
    const botMember = await ctx.getChatMember(ctx.botInfo.id);
    if (botMember.status !== 'administrator' && botMember.status !== 'creator') {
      if (!warnedNoAdmin.has(ctx.chat.id)) {
        warnedNoAdmin.add(ctx.chat.id);
        await ctx.reply('⚠️ Preciso ser admin do grupo para promover/rebaixar membros!');
      }
      return false;
    }
    // Verifica se tem permissão pra promover
    if (!botMember.can_promote_members) {
      if (!warnedNoAdmin.has(ctx.chat.id)) {
        warnedNoAdmin.add(ctx.chat.id);
        await ctx.reply('⚠️ Preciso de permissao para promover/rebaixar membros!');
      }
      return false;
    }
    return true;
  } catch (e) {
    return false;
  }
}

async function promoverHandler(ctx) {
  if (!ctx.chat?.type?.includes('group')) {
    return ctx.reply('❌ Este comando so funciona em grupos!');
  }

  // Verifica se usuario é admin
  try {
    const admins = await ctx.getChatAdministrators();
    const isAdmin = admins.some(a => a.user.id === ctx.from.id);
    if (!isAdmin && ctx.from.id !== config.ownerId) {
      return ctx.reply('❌ Apenas administradores do grupo podem usar este comando!');
    }
  } catch (e) {
    return ctx.reply('❌ Erro ao verificar permissoes.');
  }

  // Verifica se o bot pode promover
  const canDo = await checkBotCanPromote(ctx);
  if (!canDo) return;

  const admins = await ctx.getChatAdministrators();
  const target = findTarget(ctx, admins);

  if (!target.found) {
    if (target.notFound) {
      return ctx.reply(
        '❌ Usuario nao encontrado! A @mencao so funciona com administradores do grupo.\n\n👉 Responda a mensagem da pessoa com /promover.'
      );
    }
    return ctx.reply(
      '🆙 PROMOVER\n\nUse uma das formas:\n1️⃣ Responda a mensagem de quem promover com /promover\n2️⃣ /promover @username (so para admins do grupo)\n\nExemplos:\n/promover (respondendo mensagem)\n/promover @joao'
    );
  }

  if (target.user.id === ctx.from.id) {
    return ctx.reply('❌ Voce nao pode promover a si mesmo!');
  }

  try {
    await ctx.promoteChatMember(target.user.id, {
      can_change_info: true,
      can_delete_messages: true,
      can_invite_users: true,
      can_restrict_members: true,
      can_pin_messages: true,
      can_promote_members: false,
      can_manage_video_chats: true,
    });
    Logger.group(ctx.chat.id, ctx.chat.title, `${target.user.first_name} (${target.user.id}) promovido por ${ctx.from.first_name}`);
    return ctx.reply(`🆙 ${target.user.first_name} foi promovido a administrador!`);
  } catch (e) {
    return ctx.reply(`❌ Erro ao promover: ${e.message}`);
  }
}

async function rebaixarHandler(ctx) {
  if (!ctx.chat?.type?.includes('group')) {
    return ctx.reply('❌ Este comando so funciona em grupos!');
  }

  // Verifica se usuario é admin
  try {
    const admins = await ctx.getChatAdministrators();
    const isAdmin = admins.some(a => a.user.id === ctx.from.id);
    if (!isAdmin && ctx.from.id !== config.ownerId) {
      return ctx.reply('❌ Apenas administradores do grupo podem usar este comando!');
    }
  } catch (e) {
    return ctx.reply('❌ Erro ao verificar permissoes.');
  }

  // Verifica se o bot pode rebaixar
  const canDo = await checkBotCanPromote(ctx);
  if (!canDo) return;

  const admins = await ctx.getChatAdministrators();
  const target = findTarget(ctx, admins);

  if (!target.found) {
    if (target.notFound) {
      return ctx.reply(
        '❌ Usuario nao encontrado! A @mencao so funciona com administradores do grupo.\n\n👉 Responda a mensagem da pessoa com /rebaixar.'
      );
    }
    return ctx.reply(
      '🔽 REBAIXAR\n\nUse uma das formas:\n1️⃣ Responda a mensagem de quem rebaixar com /rebaixar\n2️⃣ /rebaixar @username (so para admins do grupo)\n\nExemplos:\n/rebaixar (respondendo mensagem)\n/rebaixar @joao'
    );
  }

  if (target.user.id === ctx.from.id) {
    return ctx.reply('❌ Voce nao pode rebaixar a si mesmo!');
  }

  // Verifica se o alvo é admin
  const isTargetAdmin = admins.some(a => a.user.id === target.user.id);
  if (!isTargetAdmin) {
    return ctx.reply(`❌ ${target.user.first_name} nao e administrador.`);
  }

  try {
    await ctx.promoteChatMember(target.user.id, {
      can_change_info: false,
      can_delete_messages: false,
      can_invite_users: false,
      can_restrict_members: false,
      can_pin_messages: false,
      can_promote_members: false,
      can_manage_video_chats: false,
    });
    Logger.group(ctx.chat.id, ctx.chat.title, `${target.user.first_name} (${target.user.id}) rebaixado por ${ctx.from.first_name}`);
    return ctx.reply(`🔽 ${target.user.first_name} foi rebaixado(a) de administrador.`);
  } catch (e) {
    return ctx.reply(`❌ Erro ao rebaixar: ${e.message}`);
  }
}

module.exports = {
  promoverHandler,
  rebaixarHandler,
};
