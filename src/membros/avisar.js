/**
 * 📨 RAM TELEGRAM - COMANDO AVISAR
 * /avisar @usuario <mensagem> - Envia aviso no privado da pessoa
 * Ou responda a mensagem da pessoa com /avisar <mensagem>
 *
 * Funciona com:
 * 1. Menção inline do Telegram (@ + escolher da lista) → text_mention
 * 2. Respondendo a mensagem da pessoa
 * 3. @username (só encontra admins do grupo)
 */

const config = require('../config');
const Logger = require('../middleware/logger');

async function avisarHandler(ctx) {
  const args = ctx.message.text.split(' ');
  args.shift(); // Remove o comando /avisar

  let targetUser = null;
  let message = '';

  // Verifica permissão: dono ou admin do grupo
  if (ctx.from.id !== config.ownerId) {
    if (!ctx.chat?.type?.includes('group')) {
      return ctx.reply('❌ Este comando só funciona em grupos!');
    }
    try {
      const admins = await ctx.getChatAdministrators();
      const isAdmin = admins.some(a => a.user.id === ctx.from.id);
      if (!isAdmin) {
        return ctx.reply('❌ Apenas administradores do grupo ou o dono podem usar este comando!');
      }
    } catch (e) {
      return ctx.reply('❌ Erro ao verificar permissões.');
    }
  }

  await ctx.replyWithChatAction('typing');

  // Tenta detectar o usuário alvo
  const entities = ctx.message.entities || [];

  for (const entity of entities) {
    // text_mention → Telegram já fornece o objeto user (menção inline)
    if (entity.type === 'text_mention' && entity.user) {
      targetUser = entity.user;
      break;
    }
    // mention → @username texto puro (sem objeto user)
    if (entity.type === 'mention') {
      const mentionText = ctx.message.text.slice(entity.offset, entity.offset + entity.length);
      const username = mentionText.replace('@', '').toLowerCase();

      // Tenta encontrar entre os admins do grupo
      try {
        const admins = await ctx.getChatAdministrators();
        for (const admin of admins) {
          if (admin.user.username?.toLowerCase() === username) {
            targetUser = admin.user;
            break;
          }
        }
      } catch (e) {}
      break;
    }
  }

  // Se não achou por menção, tenta pelo reply
  if (!targetUser && ctx.message.reply_to_message) {
    targetUser = ctx.message.reply_to_message.from;
  }

  // Se não achou ninguém
  if (!targetUser) {
    return ctx.replyWithMarkdown(
      '📨 *Como usar o /avisar:*\n\n' +
      '1️⃣ *Marque a pessoa* (use @ e escolha da lista):\n' +
      '`/avisar @usuario Sua mensagem`\n\n' +
      '2️⃣ *Responda a mensagem* dela:\n' +
      '`/avisar Sua mensagem aqui`\n\n' +
      '💡 *Dica:* use @ e selecione da lista do Telegram!'
    );
  }

  // Não pode avisar a si mesmo
  if (targetUser.id === ctx.from.id) {
    return ctx.reply('❌ Você não pode enviar aviso para si mesmo!');
  }

  // Extrai a mensagem: remove @menções do texto
  let textParts = [];
  let lastEnd = 0;
  for (const entity of entities) {
    if (entity.type === 'mention' || entity.type === 'text_mention') {
      if (entity.offset > lastEnd) {
        textParts.push(ctx.message.text.slice(lastEnd, entity.offset));
      }
      lastEnd = entity.offset + entity.length;
    }
  }
  if (lastEnd < ctx.message.text.length) {
    textParts.push(ctx.message.text.slice(lastEnd));
  }

  message = textParts.join('').trim();

  // Se não tiver mensagem mas tiver reply com texto, copia o texto do reply
  if (!message && ctx.message.reply_to_message) {
    message = ctx.message.reply_to_message.text || ctx.message.reply_to_message.caption || '';
  }

  if (!message) {
    return ctx.replyWithMarkdown(
      '📝 *Escreva uma mensagem para enviar!*\n\n' +
      'Exemplo:\n' +
      '`/avisar @usuario Não mande links no grupo!`'
    );
  }

  const nomeRemetente = ctx.from.first_name || 'Admin';
  const grupoNome = ctx.chat?.title || 'Chat';

  // Envia no privado da pessoa
  try {
    await ctx.telegram.sendMessage(
      targetUser.id,
      `╔═══════◥◣📨◢◤═══════╗\n` +
      `║       *AVISO*        ║\n` +
      `╚═══════◥◣📨◢◤═══════╝\n\n` +
      `👤 *Enviado por:* ${nomeRemetente}\n` +
      `💬 *Grupo:* ${grupoNome}\n\n` +
      `${message}\n\n` +
      `_Não responda esta mensagem, fale no grupo._`,
      { parse_mode: 'Markdown' }
    );

    await ctx.replyWithMarkdown(
      `✅ *Aviso enviado para* ${targetUser.first_name}!`
    );

    Logger.command(ctx.from.id, ctx.from.first_name, `[AVISAR] Para ${targetUser.first_name} (${targetUser.id}): ${message.slice(0, 60)}`);
  } catch (err) {
    Logger.warn(`[AVISAR] Erro ao enviar para ${targetUser.id}: ${err.message}`);
    if (err.message?.includes('blocked') || err.message?.includes('chat not found') || err.message?.includes('bot was blocked')) {
      return ctx.reply(`❌ *${targetUser.first_name}* bloqueou o bot ou não iniciou conversa.\n\nPeça para ele me mandar uma mensagem no privado primeiro.`);
    }
    return ctx.reply(`❌ Erro ao enviar aviso para ${targetUser.first_name}.`);
  }
}

module.exports = { avisarHandler };
