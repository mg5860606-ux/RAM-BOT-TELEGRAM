/**
 * 🧹 RAM TELEGRAM - LIMPAR GRUPO
 * /limpar - Apaga MUITAS mensagens do grupo (até 500!)
 * Tambem apaga todas as mensagens que o bot rastreou
 * O bot precisa ser admin com permissao de deletar
 */

const config = require('../config');
const Logger = require('../middleware/logger');
const { getTrackedIds, clearTrackedIds } = require('../utils/messageTracker');

const warnedNoAdmin = new Set();

async function limparHandler(ctx) {
  if (!ctx.chat || !ctx.chat.type || !ctx.chat.type.includes('group')) {
    return ctx.reply('So funciona em grupos!');
  }

  // Verifica se o usuario eh admin
  try {
    const admins = await ctx.getChatAdministrators();
    const isAdmin = admins.some(a => a.user.id === ctx.from.id);
    if (!isAdmin && ctx.from.id !== config.ownerId) {
      return ctx.reply('So administradores podem usar este comando!');
    }
  } catch (e) {
    return ctx.reply('Erro ao verificar permissoes.');
  }

  // Verifica se o bot eh admin
  try {
    const botMember = await ctx.getChatMember(ctx.botInfo.id);
    if (botMember.status !== 'administrator' && botMember.status !== 'creator') {
      if (!warnedNoAdmin.has(ctx.chat.id)) {
        warnedNoAdmin.add(ctx.chat.id);
        await ctx.reply('Preciso ser admin do grupo para apagar mensagens!');
      }
      return;
    }
    if (!botMember.can_delete_messages) {
      return ctx.reply('Preciso de permissao para deletar mensagens!');
    }
  } catch (e) {
    return ctx.reply('Erro ao verificar permissoes do bot.');
  }

  // Pega a quantidade (padrao 200, max 500)
  const args = ctx.payload.trim();
  let quantidade = 200;
  if (args && !isNaN(args)) {
    quantidade = Math.min(Math.max(parseInt(args), 10), 500);
  }

  const chatId = ctx.chat.id;
  const msgInicial = ctx.message.message_id;
  const inicio = Date.now();
  const nome = ctx.from.first_name;

  // Envia status inicial
  const statusMsg = await ctx.reply('Limpando ' + quantidade + ' mensagens + rastreadas...');

  // ---- 1: Apaga mensagens RASTREADAS ----
  const trackedIds = getTrackedIds(chatId);
  let deletadasTracked = 0;

  for (const id of trackedIds) {
    try {
      await ctx.telegram.deleteMessage(chatId, id);
      deletadasTracked++;
    } catch (e) {}

    if (deletadasTracked % 20 === 0 && deletadasTracked > 0) {
      await new Promise(r => setTimeout(r, 100));
    }
  }
  clearTrackedIds(chatId);

  // ---- 2: Apaga mensagens SEQUENCIAIS ----
  let deletadasSeq = 0;
  let errosSeq = 0;
  const maxTentativas = quantidade * 2;

  for (let i = 0; i < maxTentativas; i++) {
    const targetId = msgInicial - i;
    if (targetId <= 0) break;
    if (deletadasSeq >= quantidade) break;

    if (i > 0 && i % 10 === 0) {
      await new Promise(r => setTimeout(r, 80));
    }

    try {
      await ctx.telegram.deleteMessage(chatId, targetId);
      deletadasSeq++;
    } catch (e) {
      const desc = e.description || e.message || '';
      if (!desc.includes('message to delete') && !desc.includes('not found')) {
        errosSeq++;
      }
    }
  }

  // ---- 3: Apaga mensagens do comando ----
  try { await ctx.telegram.deleteMessage(chatId, statusMsg.message_id); } catch (e) {}
  try { await ctx.telegram.deleteMessage(chatId, msgInicial); } catch (e) {}

  // ---- Estatisticas ----
  const total = deletadasTracked + deletadasSeq;
  const tempo = ((Date.now() - inicio) / 1000).toFixed(1);

  Logger.group(chatId, ctx.chat.title,
    total + ' msgs apagadas por ' + nome + ' (' + deletadasTracked + '+' + deletadasSeq + ') em ' + tempo + 's'
  );

  // Monta resultado (concatenacao simples, sem template literals)
  var resumo = '';
  resumo = resumo + 'LIMPEZA CONCLUIDA! (' + tempo + 's)';

  if (total > 0) {
    resumo = resumo + '\n';
    resumo = resumo + '\nTotal apagado: ' + total + ' mensagens';
    resumo = resumo + '\n  Rastreadas: ' + deletadasTracked;
    resumo = resumo + '\n  Sequenciais: ' + deletadasSeq + ' (' + errosSeq + ' gaps)';
    resumo = resumo + '\n';
    resumo = resumo + '\nUse /limpar de novo para apagar mais.';
  } else {
    resumo = resumo + '\n';
    resumo = resumo + '\nNenhuma mensagem foi apagada.';
    resumo = resumo + '\nMensagens com mais de 48h nao podem ser deletadas.';
    resumo = resumo + '\nDeixe o bot online para rastrear mensagens novas.';
  }

  await ctx.reply(resumo);
}

module.exports = { limparHandler };
