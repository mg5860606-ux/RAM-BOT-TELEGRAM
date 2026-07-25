/**
 * 🗑️ RAM TELEGRAM - DELETAR MENSAGEM
 * /d, /del, /deleta - Apaga mensagem respondida (só admins)
 */

const config = require('../config');
const Logger = require('../middleware/logger');

const warnedNoAdmin = new Set();

async function deleteHandler(ctx) {
  if (!ctx.chat?.type?.includes('group')) {
    return ctx.reply('❌ Este comando so funciona em grupos!');
  }

  // Verifica se o usuario é admin
  try {
    const admins = await ctx.getChatAdministrators();
    const isAdmin = admins.some(a => a.user.id === ctx.from.id);
    if (!isAdmin && ctx.from.id !== config.ownerId) {
      return ctx.reply('❌ So administradores do grupo podem usar este comando!');
    }
  } catch (e) {
    return ctx.reply('❌ Erro ao verificar permissoes.');
  }

  // Verifica se respondeu a uma mensagem
  if (!ctx.message.reply_to_message) {
    return ctx.reply('❌ Responda a mensagem que deseja apagar com /d');
  }

  // Verifica se o bot é admin
  try {
    const botMember = await ctx.getChatMember(ctx.botInfo.id);
    if (botMember.status !== 'administrator' && botMember.status !== 'creator') {
      if (!warnedNoAdmin.has(ctx.chat.id)) {
        warnedNoAdmin.add(ctx.chat.id);
        await ctx.reply('⚠️ Preciso ser admin do grupo para apagar mensagens!');
      }
      return;
    }
  } catch (e) {
    return ctx.reply('❌ Erro ao verificar permissoes do bot.');
  }

  try {
    // Apaga a mensagem respondida
    await ctx.deleteMessage(ctx.message.reply_to_message.message_id);
    // Apaga o proprio comando /d tambem
    await ctx.deleteMessage(ctx.message.message_id).catch(() => {});
    Logger.group(ctx.chat.id, ctx.chat.title, `Mensagem de ${ctx.message.reply_to_message.from?.first_name || 'desconhecido'} apagada por ${ctx.from.first_name}`);
  } catch (e) {
    if (e.description?.includes('not enough rights')) {
      if (!warnedNoAdmin.has(ctx.chat.id)) {
        warnedNoAdmin.add(ctx.chat.id);
        await ctx.reply('⚠️ Preciso ser admin do grupo para apagar mensagens!');
      }
    } else {
      ctx.reply(`❌ Erro ao apagar: ${e.message}`);
    }
  }
}

module.exports = { deleteHandler };
