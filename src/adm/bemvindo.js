/**
 * 👋 RAM TELEGRAM - BEM-VINDO
 * Avisa quando alguém entra no grupo
 * /bemvindo - toggle on/off
 * /legendabv <texto> - personalizar mensagem
 */

const config = require('../config');
const Logger = require('../middleware/logger');
const { loadJSON, saveJSON } = require('../utils/helpers');

const DATA_PATH = 'src/data/bemvindo.json';

const DEFAULT_MSG = '👋 *Bem-vindo(a) ao grupo,* {nome}!';

function loadData() {
  return loadJSON(DATA_PATH, { enabledGroups: {}, messages: {} });
}

function saveData(data) {
  return saveJSON(DATA_PATH, data);
}

/**
 * Middleware: detecta novos membros e envia boas-vindas
 */
async function bemvindoMiddleware(ctx, next) {
  if (!ctx.message?.new_chat_members) {
    return next();
  }

  const data = loadData();
  if (!data.enabledGroups[ctx.chat.id]) {
    return next();
  }

  const msgTemplate = data.messages[ctx.chat.id] || DEFAULT_MSG;

  for (const member of ctx.message.new_chat_members) {
    // Não dar boas-vindas pro próprio bot
    if (member.id === ctx.botInfo?.id) continue;

    const nome = member.first_name || 'Usuário';
    const texto = msgTemplate.replace(/{nome}/g, nome).replace(/{grupo}/g, ctx.chat.title);

    try {
      await ctx.replyWithMarkdown(texto);
      Logger.group(ctx.chat.id, ctx.chat.title, `${nome} entrou no grupo`);
    } catch (e) {
      Logger.warn(`Erro ao enviar boas-vindas: ${e.message}`);
    }
  }

  return next();
}

/**
 * Handler do /bemvindo (toggle on/off)
 */
async function bemvindoHandler(ctx) {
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
    return ctx.reply('❌ Erro ao verificar permissões.');
  }

  const data = loadData();
  const ativo = !!data.enabledGroups[ctx.chat.id];

  if (ativo) {
    delete data.enabledGroups[ctx.chat.id];
    saveData(data);
    Logger.group(ctx.chat.id, ctx.chat.title, 'Bem-vindo DESATIVADO');
    return ctx.reply('❌ *Bem-vindo desativado.*', { parse_mode: 'Markdown' });
  } else {
    data.enabledGroups[ctx.chat.id] = true;
    saveData(data);
    Logger.group(ctx.chat.id, ctx.chat.title, 'Bem-vindo ATIVADO');
    return ctx.reply('✅ *Bem-vindo ativado!* Usuários que entrarem serão recebidos.', { parse_mode: 'Markdown' });
  }
}

/**
 * Handler do /legendabv (personalizar mensagem)
 */
async function legendabvHandler(ctx) {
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
    return ctx.reply('❌ Erro ao verificar permissões.');
  }

  const args = ctx.message.text.split(' ');
  args.shift(); // remove /legendabv
  const novaMsg = args.join(' ').trim();

  if (!novaMsg) {
    const data = loadData();
    const atual = data.messages[ctx.chat.id] || DEFAULT_MSG;
    return ctx.replyWithMarkdown(`
📝 *LEGENDA DE BEM-VINDO*

*Atual:* ${atual}

*Uso:* /legendabv <mensagem>

*Variáveis disponíveis:*
{nome} — Nome do usuário
{grupo} — Nome do grupo

*Exemplo:*
/legendabv Seja bem-vindo(a), {nome}! 🎉
    `);
  }

  const data = loadData();
  data.messages[ctx.chat.id] = novaMsg;
  saveData(data);

  Logger.group(ctx.chat.id, ctx.chat.title, `Legenda de bem-vindo alterada`);

  const preview = novaMsg.replace(/{nome}/g, ctx.from.first_name).replace(/{grupo}/g, ctx.chat.title);
  return ctx.replyWithMarkdown(
    `✅ *Legenda atualizada!*\n\n*Preview:* ${preview}`
  );
}

module.exports = {
  bemvindoMiddleware,
  bemvindoHandler,
  legendabvHandler,
};
