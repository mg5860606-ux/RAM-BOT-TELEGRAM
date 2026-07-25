/**
 * 🛡️ RAM TELEGRAM - SO ADM
 * /soadm - Quando ativo, so admins do grupo podem usar o bot
 */

const config = require('../config');
const Logger = require('../middleware/logger');
const { loadJSON, saveJSON } = require('../utils/helpers');

const DATA_PATH = 'src/data/soadm.json';

function loadData() {
  return loadJSON(DATA_PATH, { enabledGroups: [] });
}

function saveData(data) {
  return saveJSON(DATA_PATH, data);
}

function isEnabled(chatId) {
  return loadData().enabledGroups.includes(chatId);
}

/**
 * Middleware que bloqueia comandos de nao-admins
 */
async function soadmMiddleware(ctx, next) {
  // So funciona em grupos
  if (!ctx.chat?.type?.includes('group')) {
    return next();
  }

  // So bloqueia comandos (mensagens com /)
  if (!ctx.message?.text?.startsWith('/')) {
    return next();
  }

  // Verifica se o modo soadm ta ativo no grupo
  if (!isEnabled(ctx.chat.id)) {
    return next();
  }

  // Comandos que podem ser usados por qualquer um mesmo no modo soadm
  const comandosPublicos = ['/menu', '/start', '/help'];
  const cmd = ctx.message.text.split(' ')[0].split('@')[0];
  if (comandosPublicos.includes(cmd)) {
    return next();
  }

  // Verifica se quem enviou é admin ou dono
  try {
    const admins = await ctx.getChatAdministrators();
    const isAdmin = admins.some(a => a.user.id === ctx.from.id);
    if (isAdmin || ctx.from.id === config.ownerId) {
      return next();
    }
  } catch (e) {
    return next();
  }

  // Nao é admin, bloqueia
  Logger.group(ctx.chat.id, ctx.chat.title, `Comando ${ctx.message.text} bloqueado de ${ctx.from.first_name} (modo soadm)`);
  await ctx.reply('🛡️ Modo so adm ativo! So administradores do grupo podem usar comandos.');
  return;
}

async function soadmHandler(ctx) {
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

  const ativo = isEnabled(ctx.chat.id);
  const data = loadData();

  if (ativo) {
    data.enabledGroups = data.enabledGroups.filter(id => id !== ctx.chat.id);
    saveData(data);
    Logger.group(ctx.chat.id, ctx.chat.title, 'Modo soadm DESATIVADO');
    return ctx.reply('❌ Modo so adm desativado. Todos podem usar comandos.');
  }

  data.enabledGroups.push(ctx.chat.id);
  saveData(data);
  Logger.group(ctx.chat.id, ctx.chat.title, 'Modo soadm ATIVADO');
  return ctx.reply('✅ Modo so adm ativado! Apenas admins podem usar comandos.');
}

module.exports = {
  soadmMiddleware,
  soadmHandler,
};
