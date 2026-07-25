/**
 * 🎬 RAM TELEGRAM - COMANDO PLAYVID
 * /playvid <nome> - Busca video no YouTube e envia no chat
 * Usa yt-dlp direto via child_process (mais estavel que o wrapper)
 */

const ytSearch = require('yt-search');
const { execFile } = require('child_process');
const YOUTUBE_DL_PATH = require('youtube-dl-exec').constants.YOUTUBE_DL_PATH;
const path = require('path');
const fs = require('fs');
const os = require('os');
const Logger = require('../middleware/logger');

const YT_DLP = YOUTUBE_DL_PATH;

function execYtDlp(args) {
  return new Promise((resolve, reject) => {
    const child = execFile(YT_DLP, args, { timeout: 120000 }, (err, stdout, stderr) => {
      if (err) {
        const msg = stderr?.slice(0, 300) || err.message;
        reject(new Error(msg));
      } else {
        resolve(stdout);
      }
    });
  });
}

async function playvidHandler(ctx) {
  const query = ctx.payload.trim();

  if (!query) {
    return ctx.reply('🎬 Como usar: /playvid nome do video\n\nExemplo: /playvid eminem not afraid');
  }

  Logger.command(ctx.from.id, ctx.from.first_name, `[PLAYVID] Buscando: ${query}`);

  try {
    const searchResult = await ytSearch(query);
    const videos = searchResult.videos;
    if (!videos || videos.length === 0) {
      return ctx.reply('❌ Nenhum resultado encontrado para: ' + query);
    }

    const video = videos[0];
    Logger.command(ctx.from.id, ctx.from.first_name, `[PLAYVID] Video: ${video.title} (${video.url})`);

    if (video.duration && video.duration.seconds > 600) {
      return ctx.reply('⚠️ Video muito longo! Maximo de 10 minutos.');
    }

    const outputPath = path.join(os.tmpdir(), `video_${Date.now()}_${Math.random().toString(36).slice(2)}.mp4`);
    const ffmpegDir = path.dirname(require('ffmpeg-static'));

    await ctx.replyWithChatAction('upload_video');

    Logger.command(ctx.from.id, ctx.from.first_name, '[PLAYVID] Baixando...');

    // Chama yt-dlp direto sem o wrapper problemático
    await execYtDlp([
      video.url,
      '--output', outputPath,
      '--format', 'best[height<=720]/best',
      '--no-playlist',
      '--ffmpeg-location', ffmpegDir,
      '--extractor-args', 'youtube:player_client=android',
      '--no-warnings',
    ]);

    if (!fs.existsSync(outputPath)) {
      return ctx.reply('❌ Erro ao baixar video. Tente novamente.');
    }

    const stats = fs.statSync(outputPath);
    const sizeMB = stats.size / (1024 * 1024);
    Logger.command(ctx.from.id, ctx.from.first_name, `[PLAYVID] Baixado: ${sizeMB.toFixed(1)}MB`);

    // Tenta enviar como video primeiro (precisa ser admin em grupos restritos)
    try {
      await ctx.replyWithVideo(
        { source: outputPath },
        {
          title: video.title,
          duration: video.duration?.seconds || 0,
          supports_streaming: true,
        }
      );
    } catch (videoErr) {
      // Se nao tem permissao pra video, tenta como documento (funciona sem ser admin)
      if (videoErr.message?.includes('not enough rights')) {
        Logger.command(ctx.from.id, ctx.from.first_name, '[PLAYVID] Sem permissao pra video, enviando como documento...');
        await ctx.replyWithDocument(
          { source: outputPath },
          { caption: `🎬 ${video.title}` }
        );
      } else {
        throw videoErr;
      }
    }

    Logger.command(ctx.from.id, ctx.from.first_name, `[PLAYVID] Video enviado: ${video.title}`);

    // Limpa
    try { if (fs.existsSync(outputPath)) fs.unlinkSync(outputPath); } catch (e) {}

  } catch (err) {
    Logger.warn(`[PLAYVID] Erro: ${err.message}`);
    return ctx.reply('❌ Erro ao baixar video.\n\n' + String(err.message).slice(0, 300));
  }
}

module.exports = { playvidHandler };
