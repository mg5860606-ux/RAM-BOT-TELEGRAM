/**
 * 🚫 RAM TELEGRAM - LISTA NEGRA
 * /listanegra - Adiciona membro a lista negra (ban)
 * /rmlistanegra - Remove membro da lista negra
 * Funciona respondendo a mensagem ou por @menção
 */

const config = require('../config');
const Logger = require('../middleware/logger');
const { loadJSON, saveJSON } = require('../utils/helpers');
const { findByUsername } = require('../utils/usernameCache');

const DATA_PATH = 'src/data/listanegra.json';

const warnedNoAdmin = new Set();

function loadData() {
  return loadJSON(DATA_PATH, {});
}

function saveData(data) {
  return saveJSON(DATA_PATH, data);
}

function isBlacklisted(chatId, userId) {
  const data = loadData();
  const key = `${chatId}:${userId}`;
  return !!data[key];
}

function addBlacklist(chatId, userId, userInfo) {
  const data = loadData();
  const key = `${chatId}:${userId}`;
  data[key] = {
    id: userId,
    nome: userInfo.first_name,
    username: userInfo.username || '',
    added_by: userInfo.added_by || 0,
    data: new Date().toISOString(),
  };
  saveData(data);
}

function removeBlacklist(chatId, userId) {
  const data = loadData();
  const key = `${chatId}:${userId}`;
  if (data[key]) {
    delete data[key];
    saveData(data);
    return true;
  }
  return false;
}

function getBlacklist(chatId) {
  const data = loadData();
  const users = [];
  for (const key of Object.keys(data)) {
    if (key.startsWith(`${chatId}:`)) {
      users.push(data[key]);
    }
  }
  return users;
}

function findTarget(ctx, admins) {
  // Respondeu a mensagem
  if (ctx.message.reply_to_message?.from) {
    return { user: ctx.message.reply_to_message.from, found: true };
  }

  // @menção no texto
  const args = ctx.message.text.split(' ');
  const mention = args[1];
  if (mention?.startsWith('@')) {
    const username = mention.slice(1).toLowerCase();

    // Procura entre admins primeiro
    const foundAdmin = admins.find(a => a.user.username?.toLowerCase() === username);
    if (foundAdmin) return { user: foundAdmin.user, found: true };

    // Tenta no cache de usernames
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
        await ctx.reply('⚠️ Preciso ser admin do grupo para usar lista negra!');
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
 * /listanegra - Adiciona à lista negra e bane do grupo
 */
async function listanegraHandler(ctx) {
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

  const canDo = await checkBotCanRestrict(ctx);
  if (!canDo) return;

  const admins = await ctx.getChatAdministrators();
  const target = findTarget(ctx, admins);

  if (!target.found) {
    if (target.notFound) {
      return ctx.reply('❌ Usuario nao encontrado! Responda a mensagem da pessoa com /listanegra.');
    }
    return ctx.reply('🚫 LISTA NEGRA\n\nResponda a mensagem de quem quer adicionar com /listanegra\nOu use: /listanegra @username');
  }

  if (target.user.id === ctx.from.id) {
    return ctx.reply('❌ Voce nao pode se adicionar a lista negra!');
  }

  const isTargetAdmin = admins.some(a => a.user.id === target.user.id);
  if (isTargetAdmin && ctx.from.id !== config.ownerId) {
    return ctx.reply('❌ Voce nao pode adicionar outro administrador a lista negra!');
  }

  // Verifica se ja esta na lista negra
  if (isBlacklisted(ctx.chat.id, target.user.id)) {
    return ctx.reply(`⚠️ ${target.user.first_name} ja esta na lista negra deste grupo!`);
  }

  // Adiciona a lista negra
  addBlacklist(ctx.chat.id, target.user.id, {
    first_name: target.user.first_name,
    username: target.user.username,
    added_by: ctx.from.id,
  });

  // Bane do grupo
  try {
    await ctx.banChatMember(target.user.id);
  } catch (e) {
    // Se o ban falhar, ainda assim remove da lista negra pra nao ficar inconsistente
    removeBlacklist(ctx.chat.id, target.user.id);
    return ctx.reply(`❌ Erro ao banir: ${e.message}`);
  }

  Logger.group(ctx.chat.id, ctx.chat.title, `${target.user.first_name} adicionado a lista negra por ${ctx.from.first_name}`);
  return ctx.reply(`🚫 ${target.user.first_name} foi adicionado a lista negra e banido do grupo!`);
}

/**
 * /rmlistanegra - Remove da lista negra (desbane)
 */
async function rmlistanegraHandler(ctx) {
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

  const canDo = await checkBotCanRestrict(ctx);
  if (!canDo) return;

  const admins = await ctx.getChatAdministrators();
  const target = findTarget(ctx, admins);

  if (!target.found) {
    if (target.notFound) {
      return ctx.reply('❌ Usuario nao encontrado! Responda a mensagem com /rmlistanegra.');
    }
    return ctx.reply('🚫 REMOVER DA LISTA NEGRA\n\nResponda a mensagem da pessoa com /rmlistanegra\nOu use: /rmlistanegra @username');
  }

  // Verifica se esta na lista negra
  if (!isBlacklisted(ctx.chat.id, target.user.id)) {
    return ctx.reply(`✅ ${target.user.first_name} nao esta na lista negra deste grupo.`);
  }

  // Remove da lista negra
  removeBlacklist(ctx.chat.id, target.user.id);

  // Desbane (unban) pra pessoa poder entrar de novo
  try {
    await ctx.unbanChatMember(target.user.id);
  } catch (e) {
    // Se falhar, tranquilo - pelo menos removeu da lista
  }

  Logger.group(ctx.chat.id, ctx.chat.title, `${target.user.first_name} removido da lista negra por ${ctx.from.first_name}`);
  return ctx.reply(`✅ ${target.user.first_name} foi removido da lista negra!`);
}

module.exports = {
  listanegraHandler,
  rmlistanegraHandler,
  isBlacklisted,
};
