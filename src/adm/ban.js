/**
 * 🚫 RAM TELEGRAM - COMANDO BAN
 * Bane usuário respondendo a mensagem ou por @menção
 */

const config = require('../config');
const Logger = require('../middleware/logger');

async function banHandler(ctx) {
  if (!ctx.chat || !ctx.chat.type || !ctx.chat.type.includes('group')) {
    return ctx.reply('❌ Este comando só funciona em grupos!');
  }

  try {
    const admins = await ctx.getChatAdministrators();
    const isAdmin = admins.some(a => a.user.id === ctx.from.id);
    if (!isAdmin && ctx.from.id !== config.ownerId) {
      return ctx.reply('❌ Apenas administradores do grupo podem usar este comando!');
    }
  } catch (e) {
    return ctx.reply('❌ Erro ao verificar permissões.');
  }

  let targetUser = null;
  let targetName = '';
  let mentionNotFound = false;

  if (ctx.message.reply_to_message?.from) {
    targetUser = ctx.message.reply_to_message.from;
    targetName = targetUser.first_name;
  }

  if (!targetUser && ctx.message.text) {
    const args = ctx.message.text.split(' ');
    const mention = args[1];

    if (mention?.startsWith('@')) {
      const username = mention.slice(1).toLowerCase();
      try {
        const admins = await ctx.getChatAdministrators();
        const found = admins.find(a => a.user.username?.toLowerCase() === username);
        if (found) {
          targetUser = found.user;
          targetName = targetUser.first_name;
        } else {
          mentionNotFound = true;
        }
      } catch (e) {}
    }
  }

  if (!targetUser) {
    if (mentionNotFound) {
      return ctx.replyWithMarkdown(
        '❌ Usuário não encontrado! A @menção só funciona com administradores do grupo.\n\n👉 *Responda a mensagem* da pessoa com /ban para banir.'
      );
    }
    return ctx.replyWithMarkdown(`
🚫 *BAN*

Use uma das formas:
1️⃣ Responda a mensagem de quem quer banir com /ban
2️⃣ /ban @username (só para admins do grupo)

*Exemplos:*
/ban (respondendo mensagem)
/ban @joao
    `);
  }

  if (targetUser.id === ctx.from.id) {
    return ctx.reply('❌ Você não pode banir a si mesmo!');
  }

  try {
    const admins = await ctx.getChatAdministrators();
    const isTargetAdmin = admins.some(a => a.user.id === targetUser.id);
    if (isTargetAdmin && ctx.from.id !== config.ownerId) {
      return ctx.reply('❌ Você não pode banir outro administrador!');
    }
  } catch (e) {}

  try {
    await ctx.banChatMember(targetUser.id);
    Logger.group(ctx.chat.id, ctx.chat.title, `${targetName} (${targetUser.id}) foi banido por ${ctx.from.first_name}`);
    return ctx.replyWithMarkdown(`🚫 *${targetName}* foi banido do grupo!`);
  } catch (e) {
    return ctx.replyWithMarkdown(`❌ Erro ao banir: ${e.message}\n\nCertifique-se de que o bot é administrador do grupo.`);
  }
}

module.exports = {
  banHandler,
};
