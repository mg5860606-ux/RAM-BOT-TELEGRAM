/**
 * ⚠️ RAM TELEGRAM - ADVERTENCIA
 * /adverter - Dá advertencia (3 = ban)
 * /rmadverter - Remove advertencia
 */

const config = require('../config');
const Logger = require('../middleware/logger');
const { loadJSON, saveJSON } = require('../utils/helpers');
const { findByUsername } = require('../utils/usernameCache');

const DATA_PATH = 'src/data/advertencias.json';
const MAX_WARN = 3;

const warnedNoAdmin = new Set();

function loadData() {
  return loadJSON(DATA_PATH, {});
}

function saveData(data) {
  return saveJSON(DATA_PATH, data);
}

function getWarns(chatId, userId) {
  const data = loadData();
  const key = `${chatId}:${userId}`;
  return data[key] || 0;
}

function addWarn(chatId, userId) {
  const data = loadData();
  const key = `${chatId}:${userId}`;
  data[key] = (data[key] || 0) + 1;
  saveData(data);
  return data[key];
}

function removeWarn(chatId, userId) {
  const data = loadData();
  const key = `${chatId}:${userId}`;
  if (!data[key]) return 0;
  data[key] = Math.max(0, data[key] - 1);
  saveData(data);
  return data[key];
}

function findTarget(ctx, admins) {
  if (ctx.message.reply_to_message?.from) {
    return { user: ctx.message.reply_to_message.from, found: true };
  }
  const args = ctx.message.text.split(' ');
  const mention = args[1];
  if (mention?.startsWith('@')) {
    const username = mention.slice(1).toLowerCase();
    // Procura entre admins primeiro
    const foundAdmin = admins.find(a => a.user.username?.toLowerCase() === username);
    if (foundAdmin) return { user: foundAdmin.user, found: true };
    // Se nao achou entre admins, tenta no cache de usernames
    const cached = findByUsername(username);
    if (cached) {
      return { user: { id: cached.id, first_name: cached.first_name, username: cached.username }, found: true };
    }
    return { user: null, found: false, notFound: true };
  }
  return { user: null, found: false };
}

async function checkBotCanRestrict(ctx) {
  try {
    const botMember = await ctx.getChatMember(ctx.botInfo.id);
    if (botMember.status !== 'administrator' && botMember.status !== 'creator') {
      if (!warnedNoAdmin.has(ctx.chat.id)) {
        warnedNoAdmin.add(ctx.chat.id);
        await ctx.reply('⚠️ Preciso ser admin do grupo para dar advertências!');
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

async function adverterHandler(ctx) {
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

  const canDo = await checkBotCanRestrict(ctx);
  if (!canDo) return;

  const admins = await ctx.getChatAdministrators();
  const target = findTarget(ctx, admins);

  if (!target.found) {
    if (target.notFound) {
      return ctx.reply('❌ Usuario nao encontrado! Responda a mensagem da pessoa com /adverter.');
    }
    return ctx.reply('⚠️ ADVERTENCIA\n\nResponda a mensagem de quem quer advertir com /adverter');
  }

  if (target.user.id === ctx.from.id) {
    return ctx.reply('❌ Voce nao pode se autoadvertir!');
  }

  const isTargetAdmin = admins.some(a => a.user.id === target.user.id);
  if (isTargetAdmin && ctx.from.id !== config.ownerId) {
    return ctx.reply('❌ Voce nao pode advertir outro administrador!');
  }

  const warns = addWarn(ctx.chat.id, target.user.id);
  const restantes = MAX_WARN - warns;

  if (warns >= MAX_WARN) {
    // Bane
    try {
      await ctx.banChatMember(target.user.id);
      // Remove as warns depois de banir
      const data = loadData();
      const key = `${ctx.chat.id}:${target.user.id}`;
      delete data[key];
      saveData(data);

      Logger.group(ctx.chat.id, ctx.chat.title, `${target.user.first_name} BANIDO por ${MAX_WARN} advertencias`);
      return ctx.reply(`🚫 ${target.user.first_name} foi banido(a) apos ${MAX_WARN} advertencias!`);
    } catch (e) {
      return ctx.reply(`❌ Erro ao banir: ${e.message}`);
    }
  }

  Logger.group(ctx.chat.id, ctx.chat.title, `${target.user.first_name} advertido (${warns}/${MAX_WARN}) por ${ctx.from.first_name}`);
  return ctx.reply(`⚠️ ${target.user.first_name} recebeu advertencia! (${warns}/${MAX_WARN})\nRestam ${restantes} antes do ban.`);
}

async function rmadverterHandler(ctx) {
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

  const admins = await ctx.getChatAdministrators();
  const target = findTarget(ctx, admins);

  if (!target.found) {
    if (target.notFound) {
      return ctx.reply('❌ Usuario nao encontrado! Responda a mensagem com /rmadverter.');
    }
    return ctx.reply('📝 REMOVER ADVERTENCIA\n\nResponda a mensagem da pessoa com /rmadverter');
  }

  const atual = getWarns(ctx.chat.id, target.user.id);
  if (atual === 0) {
    return ctx.reply(`✅ ${target.user.first_name} nao tem advertencias.`);
  }

  const restantes = removeWarn(ctx.chat.id, target.user.id);
  Logger.group(ctx.chat.id, ctx.chat.title, `Advertencia de ${target.user.first_name} removida por ${ctx.from.first_name} (agora ${restantes})`);
  return ctx.reply(`✅ Advertencia removida! ${target.user.first_name} agora tem ${restantes} advertencia(s).`);
}

module.exports = { adverterHandler, rmadverterHandler, addWarn, getWarns };
