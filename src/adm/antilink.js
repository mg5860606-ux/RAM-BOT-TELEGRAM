/**
 * 🔗 RAM TELEGRAM - ANTI-LINK
 * Detecta, apaga links e avisa o usuário
 */

const config = require('../config');
const Logger = require('../middleware/logger');
const { loadJSON, saveJSON } = require('../utils/helpers');

const DATA_PATH = 'src/data/antilink.json';

const LINK_REGEX = /(https?:\/\/[^\s]+|t\.me\/[^\s]+|www\.[^\s]+|[a-z0-9.-]+\.(com|br|org|net|io|app|xyz|info|me|dev|gov|edu|tv|cc|co|uk|de|jp|fr|au|ru|cn|in|git|discord|gg)\b[^\s]*)/i;

// Cache de grupos que ja avisamos sobre precisar ser admin
const warnedNoAdmin = new Set();

function loadData() {
  return loadJSON(DATA_PATH, { enabledGroups: [] });
}

function saveData(data) {
  return saveJSON(DATA_PATH, data);
}

function isEnabled(chatId) {
  const data = loadData();
  return data.enabledGroups.includes(chatId);
}

async function antiLinkMiddleware(ctx, next) {
  if (!ctx.chat || !ctx.chat.type || !ctx.chat.type.includes('group')) {
    return next();
  }

  if (!isEnabled(ctx.chat.id)) {
    return next();
  }

  if (!ctx.message || (!ctx.message.text && !ctx.message.caption)) {
    return next();
  }

  // Anti-link afeta TODO MUNDO, inclusive admins e dono

  const text = ctx.message.text || ctx.message.caption || '';
  if (LINK_REGEX.test(text)) {
    try {
      // Verifica se o bot é admin antes de tentar deletar
      const botMember = await ctx.getChatMember(ctx.botInfo.id);
      if (botMember.status !== 'administrator' && botMember.status !== 'creator') {
        if (!warnedNoAdmin.has(ctx.chat.id)) {
          warnedNoAdmin.add(ctx.chat.id);
          await ctx.reply('⚠️ *Preciso ser admin do grupo* para apagar links!');
        }
        return next();
      }

      await ctx.deleteMessage();
      const warning = await ctx.reply(
        `⚠️ *${ctx.from.first_name}*, links não são permitidos neste grupo!`,
        { parse_mode: 'Markdown' }
      );
      setTimeout(async () => {
        try { await ctx.deleteMessage(warning.message_id); } catch (e) {}
      }, 5000);
      Logger.group(ctx.chat.id, ctx.chat.title, `Link bloqueado de ${ctx.from.first_name} (${ctx.from.id})`);
      return;
    } catch (e) {
      if (e.description?.includes('not enough rights')) {
        if (!warnedNoAdmin.has(ctx.chat.id)) {
          warnedNoAdmin.add(ctx.chat.id);
          await ctx.reply('⚠️ *Preciso ser admin do grupo* para apagar links!');
        }
      } else {
        Logger.warn(`Erro ao deletar link no grupo ${ctx.chat.id}: ${e.message}`);
      }
    }
  }

  return next();
}

async function antilinkHandler(ctx) {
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
    return ctx.reply('❌ Erro ao verificar permissões. Certifique-se de que o bot é admin do grupo.');
  }

  const ativo = isEnabled(ctx.chat.id);
  const data = loadData();

  if (ativo) {
    data.enabledGroups = data.enabledGroups.filter(id => id !== ctx.chat.id);
    saveData(data);
    Logger.group(ctx.chat.id, ctx.chat.title, 'Anti-link DESATIVADO');
    return ctx.reply('❌ *Anti-link desativado.* Links serão permitidos.', { parse_mode: 'Markdown' });
  } else {
    data.enabledGroups.push(ctx.chat.id);
    saveData(data);
    Logger.group(ctx.chat.id, ctx.chat.title, 'Anti-link ATIVADO');
    return ctx.reply('✅ *Anti-link ativado!* Links serão automaticamente removidos.', { parse_mode: 'Markdown' });
  }
}

module.exports = {
  antiLinkMiddleware,
  antilinkHandler,
};
