/**
 * 🍸 RAM TELEGRAM - EU NUNCA
 * /eununca - Cria enquete "Eu Nunca" com pergunta aleatoria
 */

const { loadJSON } = require('../utils/helpers');

const QUESTIONS_PATH = 'src/data/eununca.json';

async function eununcaHandler(ctx) {
  if (!ctx.chat?.type?.includes('group')) {
    return ctx.reply('❌ Este comando so funciona em grupos!');
  }

  const perguntas = loadJSON(QUESTIONS_PATH, []);
  if (!perguntas || perguntas.length === 0) {
    return ctx.reply('❌ Nenhuma pergunta encontrada no banco de dados.');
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

  const pergunta = perguntas[Math.floor(Math.random() * perguntas.length)];

  try {
    await ctx.replyWithPoll(
      `❓ *EU NUNCA* ❓\n\n${pergunta}`,
      ['✰ EU JA 😳 ✰', '✰ EU NUNCA 👀 ✰'],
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

module.exports = { eununcaHandler };
