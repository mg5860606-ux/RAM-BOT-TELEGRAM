/**
 * 👤 RAM TELEGRAM - COMANDO PERFIL
 * /perfil - Mostra perfil com foto, stats, nivel e progresso
 * /perfil (respondendo alguem) - Perfil da pessoa
 */

const { loadJSON } = require('../utils/helpers');
const axios = require('axios');
const config = require('../config');
const Logger = require('../middleware/logger');
const { findByUsername } = require('../utils/usernameCache');

const DATA_PATH = 'src/data/atividade.json';

/**
 * Calcula nivel baseado em atividade total
 */
function calcLevel(total) {
  if (total >= 10000) return { level: 10, title: '👑 Lenda', xp: total, next: total + 5000, progress: 100 };
  if (total >= 5000) return { level: 9, title: '💎 Elite', xp: total, next: 10000, progress: Math.floor((total / 10000) * 100) };
  if (total >= 2500) return { level: 8, title: '🌟 Veterano', xp: total, next: 5000, progress: Math.floor((total / 5000) * 100) };
  if (total >= 1000) return { level: 7, title: '🔥 Ativo', xp: total, next: 2500, progress: Math.floor((total / 2500) * 100) };
  if (total >= 500) return { level: 6, title: '⚡ Membro', xp: total, next: 1000, progress: Math.floor((total / 1000) * 100) };
  if (total >= 200) return { level: 5, title: '💬 Presente', xp: total, next: 500, progress: Math.floor((total / 500) * 100) };
  if (total >= 100) return { level: 4, title: '📢 Participante', xp: total, next: 200, progress: Math.floor((total / 200) * 100) };
  if (total >= 50) return { level: 3, title: '👋 Novato', xp: total, next: 100, progress: Math.floor((total / 100) * 100) };
  if (total >= 10) return { level: 2, title: '🆕 Iniciante', xp: total, next: 50, progress: Math.floor((total / 50) * 100) };
  return { level: 1, title: '🌱 Novo', xp: total, next: 10, progress: Math.floor((total / 10) * 100) };
}

function makeProgressBar(percent, size = 10) {
  const filled = Math.min(Math.round((percent / 100) * size), size);
  return '▓'.repeat(filled) + '░'.repeat(size - filled);
}

async function perfilHandler(ctx) {
  // Detecta alvo: @mention, reply, ou o proprio usuario
  let alvo = ctx.from;

  // Tenta @mention no payload
  const payload = ctx.payload.trim();
  if (payload.startsWith('@')) {
    const username = payload.slice(1).toLowerCase();
    const cached = findByUsername(username);
    if (cached) {
      // Usa o id do cache pra buscar info completa do Telegram
      try {
        const chatMember = await ctx.telegram.getChatMember(ctx.chat.id, cached.id);
        alvo = chatMember.user;
      } catch (e) {
        // Se nao achar no grupo, usa dados do cache
        alvo = { id: cached.id, first_name: cached.first_name, username: cached.username };
      }
    }
  }

  // Se nao achou por @mention, tenta reply
  if (alvo === ctx.from && ctx.message.reply_to_message?.from) {
    alvo = ctx.message.reply_to_message.from;
  }

  await ctx.replyWithChatAction('typing');

  const userId = alvo.id.toString();
  const nome = alvo.first_name || 'Usuário';
  const username = alvo.username ? `@${alvo.username}` : '';

  // Pega foto do perfil (se tiver)
  let fotoUrl = null;
  try {
    const fotos = await ctx.telegram.getUserProfilePhotos(alvo.id, { limit: 1 });
    if (fotos.total_count > 0) {
      const fileId = fotos.photos[0][fotos.photos[0].length - 1].file_id;
      const link = await ctx.telegram.getFileLink(fileId);
      fotoUrl = link.href;
    }
  } catch (e) {
    // Sem foto de perfil
  }

  // Calcula stats do usuario
  const data = loadJSON(DATA_PATH, { grupos: {} });
  let totalMensagens = 0;
  let totalComandos = 0;
  let totalFigus = 0;
  let totalImagens = 0;
  let totalVideos = 0;
  let totalAudios = 0;
  let totalDocs = 0;
  let ultimaAtividade = 0;

  // Soma stats de todos os grupos que o usuario participa
  for (const [chatId, grupo] of Object.entries(data.grupos || {})) {
    const userData = grupo.numbers?.[userId];
    if (userData) {
      totalMensagens += userData.messages || 0;
      totalComandos += userData.cmd_messages || 0;
      totalFigus += userData.figus || 0;
      totalImagens += userData.imagens || 0;
      totalVideos += userData.videos || 0;
      totalAudios += userData.audios || 0;
      totalDocs += userData.documentos || 0;
      if (userData.ultima_atividade > ultimaAtividade) {
        ultimaAtividade = userData.ultima_atividade;
      }
    }
  }

  const totalGeral = totalMensagens + totalComandos + totalFigus + totalImagens + totalVideos + totalAudios + totalDocs;
  const lvl = calcLevel(totalGeral);
  const progressBar = makeProgressBar(lvl.progress);

  // Calcula tempo desde ultima atividade
  let tempoOnline = 'Desconhecido';
  if (ultimaAtividade > 0) {
    const diff = Date.now() - ultimaAtividade;
    const mins = Math.floor(diff / 60000);
    const hours = Math.floor(mins / 60);
    const days = Math.floor(hours / 24);
    if (mins < 1) tempoOnline = 'Agora mesmo 🟢';
    else if (mins < 60) tempoOnline = `Há ${mins} min 🟢`;
    else if (hours < 24) tempoOnline = `Há ${hours}h 🟡`;
    else if (days < 7) tempoOnline = `Há ${days}d 🟠`;
    else tempoOnline = `Há ${days}d 🔴`;
  }

  // Se tiver foto, envia com foto
  if (fotoUrl) {
    const caption = [
      '',
      '╔═══════◥◣👤◢◤═══════╗',
      '║      *PERFIL*        ║',
      '╚═══════◥◣👤◢◤═══════╝',
      '',
      `👤 *${nome}* ${username}`,
      `🆔 \\\`${userId}\\\``,
      '',
      '╭━━━━ *📊 ESTATÍSTICAS* ━━━━╮',
      `┃ 📊 Nível *${lvl.level}* — ${lvl.title}`,
      `┃ 📈 XP: \\\`${lvl.xp}/${lvl.next}\\\``,
      `┃ ${progressBar} *${lvl.progress}%*`,
      '┃',
      `┃ 💬 Mensagens: \\\`${totalMensagens}\\\``,
      `┃ ⚡ Comandos: \\\`${totalComandos}\\\``,
      `┃ 🧸 Figurinhas: \\\`${totalFigus}\\\``,
      `┃ 🖼️ Fotos: \\\`${totalImagens}\\\``,
      `┃ 🎥 Videos: \\\`${totalVideos}\\\``,
      `┃ 🎧 Audios: \\\`${totalAudios}\\\``,
      `┃ 📄 Docs: \\\`${totalDocs}\\\``,
      '╰━━━━━━━━━━━━━━━━━━╯',
      '',
      `🕒 *Última atividade:* ${tempoOnline}`,
    ].join('\n');

    try {
      // Tenta baixar a foto e reenviar junto com caption
      const response = await axios.get(fotoUrl, { responseType: 'arraybuffer', timeout: 5000 });
      const buffer = Buffer.from(response.data);
      await ctx.replyWithPhoto(
        { source: buffer },
        { caption, parse_mode: 'Markdown' }
      );
      return;
    } catch (e) {
      // Se falhar, cai no fallback de texto
      Logger.warn(`[PERFIL] Erro ao baixar foto: ${e.message}`);
    }
  }

  // Fallback: texto sem foto
  const texto = [
    '',
    '╔═══════◥◣👤◢◤═══════╗',
    '║      *PERFIL*        ║',
    '╚═══════◥◣👤◢◤═══════╝',
    '',
    `👤 *${nome}* ${username}`,
    `🆔 \\\`${userId}\\\``,
    '',
    '╭━━━━ *📊 ESTATÍSTICAS* ━━━━╮',
    `┃ 📊 Nível *${lvl.level}* — ${lvl.title}`,
    `┃ 📈 XP: \\\`${lvl.xp}/${lvl.next}\\\``,
    `┃ ${progressBar} *${lvl.progress}%*`,
    '┃',
    `┃ 💬 Mensagens: \\\`${totalMensagens}\\\``,
    `┃ ⚡ Comandos: \\\`${totalComandos}\\\``,
    `┃ 🧸 Figurinhas: \\\`${totalFigus}\\\``,
    `┃ 🖼️ Fotos: \\\`${totalImagens}\\\``,
    `┃ 🎥 Videos: \\\`${totalVideos}\\\``,
    `┃ 🎧 Audios: \\\`${totalAudios}\\\``,
    `┃ 📄 Docs: \\\`${totalDocs}\\\``,
    '╰━━━━━━━━━━━━━━━━━━╯',
    '',
    `🕒 *Última atividade:* ${tempoOnline}`,
  ].join('\n');

  await ctx.replyWithMarkdown(texto);
}

module.exports = { perfilHandler };
