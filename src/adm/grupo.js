/**
 * 🔒 RAM TELEGRAM - FECHAR / ABRIR GRUPO
 * /gpf, /fechar - Fecha o grupo (so admins falam)
 * /gpa, /abrir - Abre o grupo (todos falam)
 */

const config = require('../config');
const Logger = require('../middleware/logger');

const warnedNoAdmin = new Set();

/**
 * Permissoes de grupo FECHADO (so admins falam)
 */
const permissoesFechado = {
  can_send_messages: false,
  can_send_audios: false,
  can_send_documents: false,
  can_send_photos: false,
  can_send_videos: false,
  can_send_video_notes: false,
  can_send_voice_notes: false,
  can_send_polls: false,
  can_send_other_messages: false,
  can_add_web_page_previews: false,
  can_change_info: false,
  can_invite_users: false,
  can_pin_messages: false,
};

/**
 * Permissoes de grupo ABERTO (todos falam)
 */
const permissoesAberto = {
  can_send_messages: true,
  can_send_audios: true,
  can_send_documents: true,
  can_send_photos: true,
  can_send_videos: true,
  can_send_video_notes: true,
  can_send_voice_notes: true,
  can_send_polls: true,
  can_send_other_messages: true,
  can_add_web_page_previews: true,
  can_change_info: false,
  can_invite_users: true,
  can_pin_messages: false,
};

/**
 * Verifica se o bot pode restringir
 */
async function checkBotCan(ctx) {
  try {
    const botMember = await ctx.getChatMember(ctx.botInfo.id);
    if (botMember.status !== 'administrator' && botMember.status !== 'creator') {
      if (!warnedNoAdmin.has(ctx.chat.id)) {
        warnedNoAdmin.add(ctx.chat.id);
        await ctx.reply('⚠️ Preciso ser admin do grupo para fechar/abrir!');
      }
      return false;
    }
    if (!botMember.can_restrict_members) {
      if (!warnedNoAdmin.has(ctx.chat.id)) {
        warnedNoAdmin.add(ctx.chat.id);
        await ctx.reply('⚠️ Preciso de permissao para restringir membros!');
      }
      return false;
    }
    return true;
  } catch (e) {
    return false;
  }
}

async function fecharHandler(ctx) {
  if (!ctx.chat?.type?.includes('group')) {
    return ctx.reply('❌ Este comando so funciona em grupos!');
  }

  try {
    const admins = await ctx.getChatAdministrators();
    const isAdmin = admins.some(a => a.user.id === ctx.from.id);
    if (!isAdmin && ctx.from.id !== config.ownerId) {
      return ctx.reply('❌ So administradores do grupo podem usar este comando!');
    }
  } catch (e) {
    return ctx.reply('❌ Erro ao verificar permissoes.');
  }

  const canDo = await checkBotCan(ctx);
  if (!canDo) return;

  try {
    await ctx.setChatPermissions(permissoesFechado);
    Logger.group(ctx.chat.id, ctx.chat.title, `Grupo FECHADO por ${ctx.from.first_name}`);
    return ctx.reply('🔒 Grupo fechado! Apenas administradores podem enviar mensagens.');
  } catch (e) {
    if (e.description?.includes('not enough rights')) {
      if (!warnedNoAdmin.has(ctx.chat.id)) {
        warnedNoAdmin.add(ctx.chat.id);
        await ctx.reply('⚠️ Preciso ser admin do grupo para fechar!');
      }
    } else {
      return ctx.reply(`❌ Erro ao fechar grupo: ${e.message}`);
    }
  }
}

async function abrirHandler(ctx) {
  if (!ctx.chat?.type?.includes('group')) {
    return ctx.reply('❌ Este comando so funciona em grupos!');
  }

  try {
    const admins = await ctx.getChatAdministrators();
    const isAdmin = admins.some(a => a.user.id === ctx.from.id);
    if (!isAdmin && ctx.from.id !== config.ownerId) {
      return ctx.reply('❌ So administradores do grupo podem usar este comando!');
    }
  } catch (e) {
    return ctx.reply('❌ Erro ao verificar permissoes.');
  }

  const canDo = await checkBotCan(ctx);
  if (!canDo) return;

  try {
    await ctx.setChatPermissions(permissoesAberto);
    Logger.group(ctx.chat.id, ctx.chat.title, `Grupo ABERTO por ${ctx.from.first_name}`);
    return ctx.reply('🔓 Grupo aberto! Todos podem enviar mensagens novamente.');
  } catch (e) {
    if (e.description?.includes('not enough rights')) {
      if (!warnedNoAdmin.has(ctx.chat.id)) {
        warnedNoAdmin.add(ctx.chat.id);
        await ctx.reply('⚠️ Preciso ser admin do grupo para abrir!');
      }
    } else {
      return ctx.reply(`❌ Erro ao abrir grupo: ${e.message}`);
    }
  }
}

module.exports = { fecharHandler, abrirHandler };
