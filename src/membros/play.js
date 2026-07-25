/**
 * 🎵 RAM TELEGRAM - COMANDO PLAY
 * /play <nome> - Busca musica no YouTube e envia no chat
 */

const ytSearch = require('yt-search');
const youtubedl = require('youtube-dl-exec');
const path = require('path');
const fs = require('fs');
const os = require('os');
const ffmpegPath = require('ffmpeg-static');
const Logger = require('../middleware/logger');

async function playHandler(ctx) {
  // Extrai a query: primeiro tenta ctx.payload (comando normal), depois ctx.message.text (chamado via IA)
  const query = (ctx.payload || (ctx.message.text || '').replace(/^\/\w+@?\w*\s*/, '')).trim();

  if (!query) {
    return ctx.reply('🎵 Como usar: /play nome da musica\n\nExemplo: /play alone');
  }

  await ctx.replyWithChatAction('upload_audio');

  try {
    // Busca no YouTube
    Logger.command(ctx.from.id, ctx.from.first_name, `[PLAY] Buscando: ${query}`);
    const searchResult = await ytSearch(query);
    const videos = searchResult.videos;

    if (!videos || videos.length === 0) {
      return ctx.reply('❌ Nenhum resultado encontrado para: ' + query);
    }

    const video = videos[0];
    Logger.command(ctx.from.id, ctx.from.first_name, `[PLAY] Video encontrado: ${video.title} (${video.url})`);

    // Caminho temporario para o audio
    const outputPath = path.join(os.tmpdir(), `audio_${Date.now()}_${Math.random().toString(36).slice(2)}.mp3`);

    try {
      // Baixa o audio usando yt-dlp (mais estavel que ytdl-core)
      await youtubedl(video.url, {
        output: outputPath,
        extractAudio: true,
        audioFormat: 'mp3',
        audioQuality: 0,
        format: 'bestaudio/best',
        noPlaylist: true,
        ffmpegLocation: path.dirname(ffmpegPath),
        jsRuntimes: 'node:' + process.execPath,
      });

      const stats = fs.statSync(outputPath);
      Logger.command(ctx.from.id, ctx.from.first_name, `[PLAY] Audio baixado: ${(stats.size / 1024 / 1024).toFixed(1)}MB`);

      // Envia o audio
      await ctx.replyWithAudio(
        { source: outputPath },
        {
          title: video.title,
          performer: video.author?.name || 'Desconhecido',
          duration: video.duration?.seconds || 0,
        }
      );

      Logger.command(ctx.from.id, ctx.from.first_name, `[PLAY] Audio enviado: ${video.title}`);
    } finally {
      // Limpa o arquivo temporario
      try {
        if (fs.existsSync(outputPath)) fs.unlinkSync(outputPath);
      } catch (e) {}
    }

  } catch (err) {
    Logger.warn(`[PLAY] Erro: ${err.message}`);
    return ctx.reply('❌ Erro ao baixar musica. Tente novamente.\n\n' + err.message);
  }
}

module.exports = { playHandler };
