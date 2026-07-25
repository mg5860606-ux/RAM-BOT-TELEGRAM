/**
 * 💎 RAM TELEGRAM - ALUGAR
 * /alugar - Mostra planos de aluguel do bot
 */

const { Markup } = require('telegraf');
const config = require('../config');

async function alugarHandler(ctx) {
  const texto = `╔═══════ೋೋ═══════╗
      💎 *ALUGUE O BOT* 💎
╚═══════ೋೋ═══════╝

╭──────────────╮
│ 📋 *PLANOS DISPONIVEIS*
│
│ 💠 *15 dias* → R$10,00
│    Ativacao rapida apos pagamento
│
│ 💠 *30 dias* → R$25,00
│    Ativacao rapida apos pagamento
╰──────────────╯

╭──────────────╮
│ ❓ *Duvidas frequentes*
│
│ *O que posso fazer com o bot alugado?*
│ Seu grupo tera acesso ao bot completo.
│ Todos poderao usar os comandos.
│
│ *Posso remover o bot depois de alugar?*
│ Sim, mas precisara alugar novamente
│ se quiser colocar de volta.
│
│ *Posso colocar em quantos grupos?*
│ Quantos quiser, cada grupo e um valor.
│
│ *Tem reembolso?*
│ Nao ha reembolso apos a ativacao.
╰──────────────╯

> 💠 ${config.botName} — by [${config.ownerName}](tg://user?id=${config.ownerId})`;

  const keyboard = Markup.inlineKeyboard([
    [Markup.button.url('💎 Falar com o Dono', `tg://user?id=${config.ownerId}`)],
  ]);

  try {
    return await ctx.replyWithMarkdown(texto, keyboard);
  } catch (err) {
    return ctx.reply(texto);
  }
}

module.exports = { alugarHandler };
