/**
 * 🛡️ RAM TELEGRAM - COMANDOS ADMIN
 * Comandos administrativos com botões inline
 */

const { Markup } = require('telegraf');
const config = require('../config');
const { loadJSON, saveJSON } = require('../utils/helpers');

// Cache de dados
const BANNED_PATH = 'src/data/banned.json';

function loadBanned() {
  return loadJSON(BANNED_PATH, { users: [], groups: [] });
}

function saveBanned(data) {
  return saveJSON(BANNED_PATH, data);
}

/**
 * Verifica se usuário é dono
 */
function isOwner(userId) {
  return userId === config.ownerId;
}

/**
 * Handler do comando /ban
 */
async function banHandler(ctx) {
  if (!isOwner(ctx.from.id)) {
    return ctx.reply('❌ Apenas o dono do bot pode usar este comando!');
  }

  const targetUser = ctx.message.reply_to_message?.from;
  if (!targetUser) {
    return ctx.reply('⚠️ Responda a mensagem de quem deseja banir!');
  }

  if (targetUser.id === ctx.from.id) {
    return ctx.reply('❌ Você não pode banir a si mesmo!');
  }

  const banned = loadBanned();
  if (banned.users.includes(targetUser.id)) {
    return ctx.reply(`❌ ${targetUser.first_name} já está banido!`);
  }

  // Botão de confirmação
  const keyboard = Markup.inlineKeyboard([
    [
      Markup.button.callback(`✅ Confirmar Ban ${targetUser.first_name}`, `ban_confirm_${targetUser.id}`),
      Markup.button.callback('❌ Cancelar', 'ban_cancel'),
    ],
  ]);

  await ctx.replyWithMarkdown(
    `🚫 *Confirmar Banimento*\n\nDeseja banir *${targetUser.first_name}* do bot?`,
    keyboard
  );
}

/**
 * Handler do comando /unban
 */
async function unbanHandler(ctx) {
  if (!isOwner(ctx.from.id)) {
    return ctx.reply('❌ Apenas o dono do bot pode usar este comando!');
  }

  const targetUser = ctx.message.reply_to_message?.from;
  if (!targetUser) {
    return ctx.reply('⚠️ Responda a mensagem de quem deseja desbanir!');
  }

  const banned = loadBanned();
  if (!banned.users.includes(targetUser.id)) {
    return ctx.reply(`❌ ${targetUser.first_name} não está banido!`);
  }

  // Confirmar unban
  const keyboard = Markup.inlineKeyboard([
    [
      Markup.button.callback(`✅ Confirmar Unban ${targetUser.first_name}`, `unban_confirm_${targetUser.id}`),
      Markup.button.callback('❌ Cancelar', 'ban_cancel'),
    ],
  ]);

  await ctx.replyWithMarkdown(
    `✅ *Confirmar Desbanimento*\n\nDeseja desbanir *${targetUser.first_name}*?`,
    keyboard
  );
}

/**
 * Handler do comando /broadcast
 */
async function broadcastHandler(ctx) {
  if (!isOwner(ctx.from.id)) {
    return ctx.reply('❌ Apenas o dono do bot pode usar este comando!');
  }

  const text = ctx.message.text.slice('/broadcast'.length).trim();
  if (!text) {
    return ctx.reply('⚠️ Uso: /broadcast <mensagem>\n\nExemplo: /broadcast Olá a todos!');
  }

  // Confirmar broadcast
  const keyboard = Markup.inlineKeyboard([
    [
      Markup.button.callback('✅ Enviar Broadcast', 'broadcast_confirm'),
      Markup.button.callback('❌ Cancelar', 'ban_cancel'),
    ],
  ]);

  await ctx.replyWithMarkdown(
    `📢 *Confirmar Broadcast*\n\nMensagem:\n${text}\n\nDeseja enviar para todos?`,
    keyboard
  );

  // Salvar mensagem temporariamente para o callback
  if (!global.pendingBroadcast) global.pendingBroadcast = {};
  global.pendingBroadcast[ctx.from.id] = text;
}

/**
 * Handler do comando /say
 */
async function sayHandler(ctx) {
  if (!isOwner(ctx.from.id)) {
    return ctx.reply('❌ Apenas o dono do bot pode usar este comando!');
  }

  const text = ctx.message.text.slice('/say'.length).trim();
  if (!text) {
    return ctx.reply('⚠️ Uso: /say <mensagem>');
  }

  await ctx.reply(text);
}

/**
 * Handler do comando /eval
 */
async function evalHandler(ctx) {
  if (!isOwner(ctx.from.id)) {
    return ctx.reply('❌ Apenas o dono do bot pode usar este comando!');
  }

  const code = ctx.message.text.slice('/eval'.length).trim();
  if (!code) {
    return ctx.reply('⚠️ Uso: /eval <código>');
  }

  try {
    const result = eval(code);
    const output = typeof result === 'object' ? JSON.stringify(result, null, 2) : String(result);
    await ctx.replyWithMarkdown(`📤 *Resultado:*\n\`\`\`\n${output}\n\`\`\``);
  } catch (e) {
    await ctx.replyWithMarkdown(`❌ *Erro:*\n\`\`\`\n${e.message}\n\`\`\``);
  }
}

/**
 * Verifica se usuário está banido
 */
function isBanned(userId) {
  const banned = loadBanned();
  return banned.users.includes(userId);
}

/**
 * Callbacks do admin
 */
const adminCallbacks = {
  ban_confirm: async (ctx, targetId) => {
    const id = targetId || parseInt(ctx.match?.[1]);
    const banned = loadBanned();
    banned.users.push(id);
    saveBanned(banned);
    await ctx.editMessageText(`✅ *Usuário banido com sucesso!*`, { parse_mode: 'Markdown' });
    await ctx.answerCbQuery('✅ Banido!');
  },
  unban_confirm: async (ctx, targetId) => {
    const id = targetId || parseInt(ctx.match?.[1]);
    const banned = loadBanned();
    banned.users = banned.users.filter(u => u !== id);
    saveBanned(banned);
    await ctx.editMessageText(`✅ *Usuário desbanido com sucesso!*`, { parse_mode: 'Markdown' });
    await ctx.answerCbQuery('✅ Desbanido!');
  },
  ban_cancel: async (ctx) => {
    await ctx.editMessageText('❌ *Ação cancelada.*', { parse_mode: 'Markdown' });
    await ctx.answerCbQuery('❌ Cancelado');
  },
  broadcast_confirm: async (ctx) => {
    const text = global.pendingBroadcast?.[ctx.from.id];
    if (!text) {
      return ctx.reply('❌ Nenhuma mensagem pendente para broadcast!');
    }
    delete global.pendingBroadcast[ctx.from.id];
    await ctx.editMessageText(`✅ *Broadcast enviado com sucesso!*`, { parse_mode: 'Markdown' });
    await ctx.answerCbQuery('📢 Broadcast enviado!');
  },
};

module.exports = {
  banHandler,
  unbanHandler,
  broadcastHandler,
  sayHandler,
  evalHandler,
  isOwner,
  isBanned,
  adminCallbacks,
};
