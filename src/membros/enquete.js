/**
 * 📊 RAM TELEGRAM - ENQUETE
 * /enquete - Cria enquete aleatoria com multiplas opcoes
 */

const { loadJSON } = require('../utils/helpers');

const ENQUETES_PATH = 'src/data/enquetes.json';

async function enqueteHandler(ctx) {
  if (!ctx.chat?.type?.includes('group')) {
    return ctx.reply('❌ Este comando so funciona em grupos!');
  }

  const enquetes = loadJSON(ENQUETES_PATH, []);
  if (!enquetes || enquetes.length === 0) {
    return ctx.reply('❌ Nenhuma enquete encontrada no banco de dados.');
  }

  // Verifica se o bot e admin do grupo (obrigatorio para enquetes no Telegram)
  try {
    const botMember = await ctx.getChatMember(ctx.botInfo.id);
    if (botMember.status !== 'administrator' && botMember.status !== 'creator') {
      return ctx.replyWithMarkdown(
        `❌ *Sem permissao para criar enquetes!*\n\n` +
        `No Telegram, apenas administradores do grupo podem criar enquetes.\n\n` +
        `👉 Adicione o bot como *admin* do grupo e tente novamente.`
      );
    }
  } catch (e) {
    // Se nao conseguir verificar, tenta enviar mesmo assim
  }

  const escolhida = enquetes[Math.floor(Math.random() * enquetes.length)];

  try {
    await ctx.replyWithPoll(
      `📊 *ENQUETE* 📊\n\n${escolhida.q}`,
      escolhida.o,
      {
        parse_mode: 'Markdown',
        is_anonymous: false,
        allows_multiple_answers: false,
      }
    );
  } catch (err) {
    if (err.message.includes('not enough rights') || err.message.includes('rights to send polls')) {
      return ctx.replyWithMarkdown(
        `❌ *Sem permissao para criar enquetes!*\n\n` +
        `No Telegram, apenas administradores do grupo podem criar enquetes.\n\n` +
        `👉 Adicione o bot como *admin* do grupo e tente novamente.`
      );
    }
    return ctx.reply(`❌ Erro ao criar enquete: ${err.message}`);
  }
}

module.exports = { enqueteHandler };
