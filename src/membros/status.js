/**
 * 📊 RAM TELEGRAM - STATUS
 * /status - Mostra configuracoes ativas no grupo
 */

const config = require('../config');
const { loadJSON } = require('../utils/helpers');

/**
 * Carrega JSON com fallback
 */
function load(file) {
  try {
    return loadJSON(file, {});
  } catch (e) {
    return {};
  }
}

async function statusHandler(ctx) {
  const isGroup = ctx.chat?.type?.includes('group');
  const chatId = ctx.chat?.id;

  let texto = '📊 STATUS DO BOT\n\n';

  // Informacoes basicas
  texto += `🤖 Bot: ${config.botName}\n`;
  texto += `👤 Dono: ${config.ownerName}\n`;
  texto += `📦 Versao: ${config.version}\n\n`;

  if (!isGroup || !chatId) {
    texto += '💡 Envie em um grupo para ver os status do grupo.';
    return ctx.reply(texto);
  }

  // Anti-link
  const antilink = load('src/data/antilink.json');
  const alAtivo = antilink.enabledGroups?.includes(chatId);
  texto += alAtivo ? '✅ Anti-link\n' : '❌ Anti-link\n';

  // Anti-porno
  const antiporno = load('src/data/antiporno.json');
  const apAtivo = antiporno.enabledGroups?.includes(chatId);
  texto += apAtivo ? '✅ Anti-porno\n' : '❌ Anti-porno\n';

  // Bem-vindo
  const bemvindo = load('src/data/bemvindo.json');
  const bvAtivo = bemvindo.enabledGroups?.[chatId];
  texto += bvAtivo ? '✅ Boas-vindas\n' : '❌ Boas-vindas\n';

  // So Adm
  const soadm = load('src/data/soadm.json');
  const saAtivo = soadm.enabledGroups?.includes(chatId);
  texto += saAtivo ? '✅ Modo so adm\n' : '❌ Modo so adm\n';

  texto += '\n🔒 Grupo: ';

  texto += '\n\nUse /menu para ver todos os comandos.';

  return ctx.reply(texto);
}

module.exports = { statusHandler };
