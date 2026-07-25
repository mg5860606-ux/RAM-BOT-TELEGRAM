/**
 * 📢 RAM TELEGRAM - X9 (CAGUETA)
 * /x9 - Liga/desliga o modo cagueta
 * Detecta mensagens apagadas e mostra quem apagou e o conteudo
 */

const { loadJSON, saveJSON } = require('../utils/helpers');
const config = require('../config');
const Logger = require('../middleware/logger');

const X9_PATH = 'src/data/x9.json';
const CACHE_PATH = 'src/data/msgcache.json';

/**
 * Carrega X9 config
 */
function loadX9() {
  return loadJSON(X9_PATH, { enabledGroups: [] });
}

function saveX9(data) {
  return saveJSON(X9_PATH, data);
}

/**
 * Carrega cache de mensagens
 */
function loadCache() {
  return loadJSON(CACHE_PATH, { chats: {} });
}

function saveCache(data) {
  return saveJSON(CACHE_PATH, data);
}

/**
 * Verifica se X9 ta ativo no grupo
 */
function isX9Enabled(chatId) {
  const data = loadX9();
  return data.enabledGroups.includes(chatId);
}

/**
 * Handler do /x9 (toggle)
 */
async function x9Handler(ctx) {
  if (!ctx.chat?.type?.includes('group')) {
    return ctx.reply('❌ Este comando so funciona em grupos!');
  }

  try {
    const admins = await ctx.getChatAdministrators();
    const isAdmin = admins.some(a => a.user.id === ctx.from.id);
    if (!isAdmin && ctx.from.id !== config.ownerId) {
      return ctx.reply('❌ So administradores do grupo podem usar este comando!');
    }
  } catch (e) {
    return ctx.reply('❌ Erro ao verificar permissoes.');
  }

  const data = loadX9();
  const chatId = ctx.chat.id;
  const index = data.enabledGroups.indexOf(chatId);

  if (index === -1) {
    data.enabledGroups.push(chatId);
    saveX9(data);
    Logger.group(ctx.chat.id, ctx.chat.title, `X9 ativado por ${ctx.from.first_name}`);
    return ctx.reply('✅ X9 ativado! Agora vou caguetar quem apagar mensagem.');
  } else {
    data.enabledGroups.splice(index, 1);
    saveX9(data);
    Logger.group(ctx.chat.id, ctx.chat.title, `X9 desativado por ${ctx.from.first_name}`);
    return ctx.reply('❌ X9 desativado! Nao vou mais caguetar.');
  }
}

/**
 * Middleware: cacheia mensagens e detecta deleções
 * Deve rodar em todo update de mensagem em grupos com X9 ativo
 */
async function x9Middleware(ctx, next) {
  // So processa mensagens em grupos
  if (!ctx.chat?.type?.includes('group') || !ctx.message) {
    return next();
  }

  const chatId = ctx.chat.id;

  // Se X9 nao ta ativo nesse grupo, só passa
  if (!isX9Enabled(chatId)) {
    return next();
  }

  const msgId = ctx.message.message_id;
  const cache = loadCache();

  // Garante que o chat existe no cache
  if (!cache.chats[chatId]) {
    cache.chats[chatId] = {
      ultimoMsgId: 0,
      messages: {},
    };
  }

  const chatCache = cache.chats[chatId];
  const ultimoId = chatCache.ultimoMsgId || 0;

  // Cacheia a mensagem atual
  const conteudo = montaConteudo(ctx.message);
  if (conteudo) {
    chatCache.messages[msgId] = conteudo;
  }

  // Detecta se houve delecao (gap no message_id)
  if (ultimoId > 0 && msgId > ultimoId + 1) {
    // Tem mensagens apagadas entre ultimoId+1 e msgId-1
    for (let id = ultimoId + 1; id < msgId; id++) {
      const cached = chatCache.messages[id];
      if (cached && !cached.reportado) {
        cached.reportado = true;

        const nome = cached.nome || 'Desconhecido';
        const username = cached.username ? ` (@${cached.username})` : '';
        const data = new Date(cached.data * 1000).toLocaleString('pt-BR');
        let texto = `🚨 *X9 - MENSAGEM APAGADA!* 🚨\n\n`;
        texto += `👤 *Quem enviou:* ${nome}${username}\n`;
        texto += `🆔 ID: \`${cached.userId}\`\n`;
        texto += `📅 Data: ${data}\n`;
        texto += `━━━━━━━━━━━━━━━\n`;

        if (cached.tipo === 'texto') {
          texto += `💬 *Mensagem:*\n${cached.texto}\n`;
        } else if (cached.tipo === 'foto') {
          texto += `🖼️ *Foto*${cached.legenda ? `:\n${cached.legenda}` : ''}\n`;
        } else if (cached.tipo === 'video') {
          texto += `🎥 *Video*${cached.legenda ? `:\n${cached.legenda}` : ''}\n`;
        } else if (cached.tipo === 'audio') {
          texto += `🎧 *Audio*\n`;
        } else if (cached.tipo === 'figurinha') {
          texto += `🧸 *Figurinha*\n`;
        } else if (cached.tipo === 'documento') {
          texto += `📄 *Documento*${cached.legenda ? `:\n${cached.legenda}` : ''}\n`;
        } else if (cached.tipo === 'sticker') {
          texto += `🧸 *Sticker*\n`;
        } else {
          texto += `📝 *Tipo:* ${cached.tipo}\n`;
        }

        try {
          await ctx.replyWithMarkdown(texto);
          Logger.group(chatId, ctx.chat.title, `X9: Mensagem ${id} apagada por ${nome}`);
        } catch (e) {
          Logger.warn(`X9 erro ao reportar: ${e.message}`);
        }
      }
    }
  }

  // Atualiza ultimo message_id visto
  chatCache.ultimoMsgId = msgId;

  // Limpa mensagens antigas (mais de 100 por chat pra nao encher)
  const ids = Object.keys(chatCache.messages).map(Number).sort((a, b) => b - a);
  if (ids.length > 100) {
    const toDelete = ids.slice(100);
    for (const id of toDelete) {
      delete chatCache.messages[id];
    }
  }

  saveCache(cache);

  return next();
}

/**
 * Monta o conteudo pra cachear baseado no tipo de mensagem
 */
function montaConteudo(msg) {
  if (!msg || !msg.from) return null;

  const base = {
    userId: msg.from.id,
    nome: msg.from.first_name || 'Desconhecido',
    username: msg.from.username || '',
    data: msg.date || Math.floor(Date.now() / 1000),
    reportado: false,
  };

  if (msg.text) {
    return {
      ...base,
      tipo: 'texto',
      texto: msg.text,
    };
  }

  if (msg.sticker) {
    return {
      ...base,
      tipo: 'figurinha',
      emoji: msg.sticker.emoji || '',
    };
  }

  if (msg.photo) {
    return {
      ...base,
      tipo: 'foto',
      legenda: msg.caption || '',
      fileId: msg.photo[msg.photo.length - 1]?.file_id,
    };
  }

  if (msg.video) {
    return {
      ...base,
      tipo: 'video',
      legenda: msg.caption || '',
      fileId: msg.video.file_id,
    };
  }

  if (msg.audio || msg.voice) {
    return {
      ...base,
      tipo: 'audio',
      duracao: (msg.audio?.duration || msg.voice?.duration || 0),
    };
  }

  if (msg.document) {
    return {
      ...base,
      tipo: 'documento',
      nome: msg.document.file_name || 'arquivo',
      legenda: msg.caption || '',
    };
  }

  // Outros tipos
  return {
    ...base,
    tipo: 'outro',
  };
}

module.exports = { x9Handler, x9Middleware };
