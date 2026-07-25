/**
 * 🔇 RAM TELEGRAM - MUTE / DESMUTE
 * /mute - Silencia membro (por tempo ou permanente)
 * /desmute - Tira o mute do membro
 */

const config = require('../config');
const Logger = require('../middleware/logger');

const warnedNoAdmin = new Set();

/**
 * Tenta encontrar o usuario alvo (reply ou @mencao)
 */
function findTarget(ctx, admins) {
  if (ctx.message.reply_to_message?.from) {
    return { user: ctx.message.reply_to_message.from, found: true };
  }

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
 * Permissoes normais de membro (pode tudo)
 */
const memberPermissions = {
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
 * Permissoes mute (nao pode mandar nada)
 */
const mutePermissions = {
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
 * Verifica se o bot pode restringir membros
 */
async function checkBotCanRestrict(ctx) {
  try {
    const botMember = await ctx.getChatMember(ctx.botInfo.id);
    if (botMember.status !== 'administrator' && botMember.status !== 'creator') {
      if (!warnedNoAdmin.has(ctx.chat.id)) {
        warnedNoAdmin.add(ctx.chat.id);
        await ctx.reply('⚠️ Preciso ser admin do grupo para mutar/desmutar membros!');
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

/**
 * Converte tempo tipo "10m", "1h", "2d" em segundos
 */
function parseTime(text) {
  if (!text) return 0;
  const match = text.toLowerCase().match(/^(\d+)(m|h|d|s)?$/);
  if (!match) return 0;
  const val = parseInt(match[1]);
  const unit = match[2] || 'm';
  const multipliers = { s: 1, m: 60, h: 3600, d: 86400 };
  return val * (multipliers[unit] || 60);
}

async function muteHandler(ctx) {
  if (!ctx.chat?.type?.includes('group')) {
    return ctx.reply('❌ Este comando so funciona em grupos!');
  }

  // Verifica se usuario é admin
  try {
    const admins = await ctx.getChatAdministrators();
    const isAdmin = admins.some(a => a.user.id === ctx.from.id);
    if (!isAdmin && ctx.from.id !== config.ownerId) {
      return ctx.reply('❌ So administradores do grupo podem usar este comando!');
    }
  } catch (e) {
    return ctx.reply('❌ Erro ao verificar permissoes.');
  }

  // Verifica se o bot pode restringir
  const canDo = await checkBotCanRestrict(ctx);
  if (!canDo) return;

  const admins = await ctx.getChatAdministrators();
  const target = findTarget(ctx, admins);

  if (!target.found) {
    if (target.notFound) {
      return ctx.reply(
        '❌ Usuario nao encontrado! A @mencao so funciona com administradores do grupo.\n\nResponda a mensagem da pessoa com /mute.'
      );
    }
    return ctx.reply(
      '🔇 MUTE\n\nUse uma das formas:\n1️⃣ Responda a mensagem com /mute (permanente)\n2️⃣ /mute @usuario (so para admins)\n3️⃣ /mute 10m (muta por 10 minutos)\n4️⃣ /mute @usuario 30m\n\nExemplos:\n/mute (respondendo mensagem)\n/mute 10m\n/mute @joao 1h'
    );
  }

  if (target.user.id === ctx.from.id) {
    return ctx.reply('❌ Voce nao pode mutar a si mesmo!');
  }

  // Verifica se o alvo é admin
  const isTargetAdmin = admins.some(a => a.user.id === target.user.id);
  if (isTargetAdmin && ctx.from.id !== config.ownerId) {
    return ctx.reply('❌ Voce nao pode mutar outro administrador!');
  }

  // Pega o tempo se foi passado
  const args = ctx.message.text.split(' ');
  const timeStr = args.find(a => /^\d+(m|h|d|s)?$/i.test(a)) || '';
  const durationSec = parseTime(timeStr);
  const untilDate = durationSec > 0 ? Math.floor(Date.now() / 1000) + durationSec : undefined;

  try {
    await ctx.restrictChatMember(target.user.id, {
      permissions: mutePermissions,
      until_date: untilDate,
    });

    const duracao = durationSec > 0
      ? ` por ${durationSec >= 86400 ? Math.floor(durationSec/86400)+'d' : durationSec >= 3600 ? Math.floor(durationSec/3600)+'h' : Math.floor(durationSec/60)+'m'}`
      : ' (permanente)';

    Logger.group(ctx.chat.id, ctx.chat.title, `${target.user.first_name} (${target.user.id}) mutado${duracao} por ${ctx.from.first_name}`);
    return ctx.reply(`🔇 ${target.user.first_name} foi silenciado${duracao}.`);
  } catch (e) {
    if (e.description?.includes('not enough rights')) {
      if (!warnedNoAdmin.has(ctx.chat.id)) {
        warnedNoAdmin.add(ctx.chat.id);
        await ctx.reply('⚠️ Preciso ser admin do grupo para mutar membros!');
      }
    } else {
      return ctx.reply(`❌ Erro ao mutar: ${e.message}`);
    }
  }
}

async function desmuteHandler(ctx) {
  if (!ctx.chat?.type?.includes('group')) {
    return ctx.reply('❌ Este comando so funciona em grupos!');
  }

  // Verifica se usuario é admin
  try {
    const admins = await ctx.getChatAdministrators();
    const isAdmin = admins.some(a => a.user.id === ctx.from.id);
    if (!isAdmin && ctx.from.id !== config.ownerId) {
      return ctx.reply('❌ So administradores do grupo podem usar este comando!');
    }
  } catch (e) {
    return ctx.reply('❌ Erro ao verificar permissoes.');
  }

  // Verifica se o bot pode restringir
  const canDo = await checkBotCanRestrict(ctx);
  if (!canDo) return;

  const admins = await ctx.getChatAdministrators();
  const target = findTarget(ctx, admins);

  if (!target.found) {
    if (target.notFound) {
      return ctx.reply(
        '❌ Usuario nao encontrado! A @mencao so funciona com administradores do grupo.\n\nResponda a mensagem da pessoa com /desmute.'
      );
    }
    return ctx.reply(
      '🔊 DESMUTE\n\nUse uma das formas:\n1️⃣ Responda a mensagem com /desmute\n2️⃣ /desmute @usuario\n\nExemplos:\n/desmute (respondendo mensagem)\n/desmute @joao'
    );
  }

  try {
    await ctx.restrictChatMember(target.user.id, {
      permissions: memberPermissions,
    });

    Logger.group(ctx.chat.id, ctx.chat.title, `${target.user.first_name} (${target.user.id}) desmutado por ${ctx.from.first_name}`);
    return ctx.reply(`🔊 ${target.user.first_name} foi desmutado(a) e pode falar novamente!`);
  } catch (e) {
    if (e.description?.includes('not enough rights')) {
      if (!warnedNoAdmin.has(ctx.chat.id)) {
        warnedNoAdmin.add(ctx.chat.id);
        await ctx.reply('⚠️ Preciso ser admin do grupo para desmutar membros!');
      }
    } else {
      return ctx.reply(`❌ Erro ao desmutar: ${e.message}`);
    }
  }
}

module.exports = { muteHandler, desmuteHandler };
