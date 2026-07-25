/**
 * 📢 RAM TELEGRAM - TOTAG / CITAR / HIDETAG
 * Marca todos os membros do grupo com menção invisível
 * /totag, /citar, /hidetag <texto> ou respondendo mensagem
 */

const config = require('../config');
const Logger = require('../middleware/logger');

const warnedNoAdmin = new Set();

async function totagHandler(ctx) {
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

  // Verifica se bot é admin
  try {
    const botMember = await ctx.getChatMember(ctx.botInfo.id);
    if (botMember.status !== 'administrator' && botMember.status !== 'creator') {
      if (!warnedNoAdmin.has(ctx.chat.id)) {
        warnedNoAdmin.add(ctx.chat.id);
        await ctx.reply('⚠️ Preciso ser admin do grupo para usar totag!');
      }
      return;
    }
  } catch (e) {
    return ctx.reply('❌ Erro ao verificar permissoes do bot.');
  }

  try {
    await ctx.replyWithChatAction('typing');

    const payload = ctx.payload.trim();
    const replyTo = ctx.message.reply_to_message;

    // Pega os admins do grupo (que sao os membros visiveis)
    const admins = await ctx.getChatAdministrators();
    const membros = admins.filter(a => !a.user.is_bot);

    if (membros.length === 0) {
      return ctx.reply('❌ Nenhum membro encontrado para marcar.');
    }

    // Texto que o usuario quer enviar (ou o texto da msg respondida)
    let textoVisivel = payload;
    if (!textoVisivel && replyTo) {
      textoVisivel = replyTo.text || replyTo.caption || '';
    }
    if (!textoVisivel) {
      textoVisivel = '📢';
    }

    // Cria as entidades de menção invisivel
    // Usa um caractere invisivel (zero-width space) + espaco
    // pra cada mencao, assim o texto fica limpo
    let textoFinal = textoVisivel;
    const entities = [];

    // Adiciona cada membro como mencao no final (invisivel)
    let invisiblePart = '';
    for (const m of membros) {
      const espaco = '\u200B'; // zero-width space
      invisiblePart += espaco;
    }

    textoFinal += invisiblePart;

    // Cria as entidades: cada membro mencionado em uma posicao
    // na parte invisivel
    for (let i = 0; i < membros.length; i++) {
      const offset = textoVisivel.length + i;
      const u = membros[i].user; // ChatMember.user = objeto User
      entities.push({
        type: 'text_mention',
        offset: offset,
        length: 1,
        user: {
          id: u.id,
          is_bot: u.is_bot || false,
          first_name: u.first_name || '',
          last_name: u.last_name || '',
          username: u.username || '',
          language_code: u.language_code || '',
        }
      });
    }

    // Se respondeu a uma msg, encaminha primeiro
    if (replyTo) {
      try {
        await ctx.telegram.sendCopy(ctx.chat.id, replyTo, {
          reply_to_message_id: ctx.message.message_id,
        });
      } catch (e) {}
    }

    // Envia o texto com as menções invisiveis
    await ctx.telegram.sendMessage(ctx.chat.id, textoFinal, {
      entities: entities,
      reply_to_message_id: replyTo ? undefined : ctx.message.message_id,
    });

    Logger.group(ctx.chat.id, ctx.chat.title, `Totag usado por ${ctx.from.first_name} (${membros.length} membros)`);

  } catch (e) {
    Logger.warn(`Erro no totag: ${e.message}`);
    return ctx.reply(`❌ Erro ao marcar membros: ${e.message}`);
  }
}

module.exports = { totagHandler };
