/**
 * 🏆 RAM TELEGRAM - RANK ATIVO
 * /rankativo - Mostra o top 5 membros mais ativos do grupo
 */

const { getRanking } = require('../adm/atividade');

async function rankativoHandler(ctx) {
  if (!ctx.chat?.type?.includes('group')) {
    return ctx.reply('❌ Este comando so funciona em grupos!');
  }

  const ranking = getRanking(ctx.chat.id, 5);

  if (ranking.length === 0) {
    return ctx.reply('📊 Nenhum dado de atividade encontrado para este grupo ainda.\n\nEnvie mensagens no grupo para começar a contar!');
  }

  const medals = ['🥇', '🥈', '🥉', '4️⃣', '5️⃣'];
  let texto = `🏆 *RANK ATIVOS DO CHAT* 🏆\n━━━━━━━━━━━━━━━\n\n`;

  for (let i = 0; i < ranking.length; i++) {
    const u = ranking[i];
    const medal = medals[i] || `#${i + 1}`;
    const nome = u.username ? `@${u.username}` : u.nome || `ID: ${u.id}`;

    texto += `${medal} *${i + 1}º LUGAR*\n`;
    texto += `├ 👤 Usuario: ${nome}\n`;
    texto += `├ 💬 Msg: ${u.messages || 0}\n`;
    texto += `├ ⚡ Cmd: ${u.cmd_messages || 0}\n`;
    texto += `├ 🧸 Fig: ${u.figus || 0}\n`;
    texto += `├ 🖼️ Img: ${u.imagens || 0}\n`;
    texto += `├ 🎥 Vid: ${u.videos || 0}\n`;
    texto += `├ 🎧 Aud: ${u.audios || 0}\n`;
    texto += `├ 📄 Doc: ${u.documentos || 0}\n`;
    texto += `├ 📊 Total: ${u.total}\n`;
    texto += `╰━━━━━━━━━━━━━━━\n\n`;
  }

  return ctx.replyWithMarkdown(texto);
}

module.exports = { rankativoHandler };
