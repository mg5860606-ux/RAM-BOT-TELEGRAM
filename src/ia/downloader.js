/**
 * ⬇️ RAM TELEGRAM - DOWNLOADER TURBINADO
 * Baixa arquivos de QUALQUER site e prepara para enviar no Telegram
 * Suporta: Mediafire, Google Drive, links diretos, sites JS, Pinterest, Imgur, etc.
 */

const axios = require('axios');
const cheerio = require('cheerio');
const puppeteer = require('puppeteer');
const path = require('path');
const Logger = require('../middleware/logger');

// ========== UTILITÁRIOS ==========

/**
 * Extrai nome do arquivo da URL + headers
 */
function getFilename(url, headers) {
  // Content-Disposition header: attachment; filename="arquivo.jpg"
  const cd = headers?.['content-disposition'] || '';
  const cdMatch = cd.match(/filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/);
  if (cdMatch) return cdMatch[1].replace(/['"]/g, '').trim();

  // Última parte da URL sem query string
  const last = url.split('/').pop()?.split('?')[0]?.split('#')[0];
  if (last && last.length > 2 && last.length < 100) return decodeURIComponent(last);

  return 'arquivo';
}

/**
 * Verifica o tamanho do arquivo via HEAD request
 */
async function checkFileSize(url) {
  try {
    const head = await axios.head(url, {
      timeout: 8000,
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
    });
    const size = parseInt(head.headers['content-length'] || '0');
    const mimeType = (head.headers['content-type'] || '').toLowerCase();
    const filename = getFilename(url, head.headers);
    return { size, mimeType, filename };
  } catch (e) {
    return { size: 0, mimeType: '', filename: '' };
  }
}

// ========== DETECTAR TIPO DE SITE ==========

function detectSite(url) {
  const u = url.toLowerCase();
  if (u.includes('mediafire.com')) return 'mediafire';
  if (u.includes('drive.google.com') || u.includes('docs.google.com')) return 'googledrive';
  if (u.includes('github.com')) return 'github';
  if (u.includes('pinterest.com') || u.includes('pin.it')) return 'pinterest';
  if (u.includes('imgur.com')) return 'imgur';
  if (u.includes('flickr.com')) return 'flickr';
  if (u.includes('instagram.com') || u.includes('instagr.am')) return 'instagram';
  if (u.includes('x.com') || u.includes('twitter.com')) return 'twitter';
  if (u.includes('youtube.com') || u.includes('youtu.be') || u.includes('yt.be')) return 'youtube';
  if (u.includes('tiktok.com')) return 'tiktok';
  if (u.includes('archive.org')) return 'archive';
  if (u.includes('dropbox.com')) return 'dropbox';
  if (u.includes('mega.nz')) return 'mega';
  if (u.includes('soundcloud.com')) return 'soundcloud';
  if (u.includes('spotify.com')) return 'spotify';
  if (u.startsWith('data:')) return 'dataurl';
  return 'direct';
}

// ========== MEDIAFIRE ==========

async function downloadMediafire(url) {
  Logger.info(`[DOWNLOADER] Mediafire: ${url.slice(0, 80)}...`);

  const { data } = await axios.get(url, {
    headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
    timeout: 15000,
  });

  const $ = cheerio.load(data);
  let downloadUrl = '';

  // Tenta 5 métodos pra achar o link de download real
  const btnLink = $('#downloadButton').attr('href');
  if (btnLink) downloadUrl = btnLink;

  if (!downloadUrl) {
    $('a[href*="download"]').each((i, el) => {
      const h = $(el).attr('href');
      if (h && h.startsWith('http')) { downloadUrl = h; return false; }
    });
  }

  if (!downloadUrl) {
    const match = data.match(/href=["'](https?:\/\/download[^"']+)["']/);
    if (match) downloadUrl = match[1];
  }

  if (!downloadUrl) {
    const match = data.match(/k__noIp\s*=\s*["']([^"']+)["']/);
    if (match) {
      const fileId = url.split('/').pop()?.split('?')[0];
      downloadUrl = `https://download${Math.floor(Math.random() * 4) + 1}.mediafire.com/${match[1]}/${fileId}/${fileId}`;
    }
  }

  if (!downloadUrl) {
    $('a').each((i, el) => {
      const h = $(el).attr('href');
      if (h && (h.includes('download') || h.includes('mediafire.com')) && h.startsWith('http')) {
        downloadUrl = h;
        return false;
      }
    });
  }

  if (!downloadUrl) {
    throw new Error('Não consegui encontrar o link de download do Mediafire. O site pode ter mudado o layout.');
  }

  const nome = $('.filename').text().trim() || $('[class*="file"]').first().text().trim() || 'arquivo_mediafire';
  Logger.info(`[DOWNLOADER] Mediafire: link extraido, baixando ${downloadUrl.slice(0, 60)}...`);

  return await downloadDirect(downloadUrl, nome);
}

// ========== GOOGLE DRIVE ==========

async function downloadGoogleDrive(url) {
  Logger.info(`[DOWNLOADER] Google Drive: ${url.slice(0, 80)}...`);

  let fileId = '';

  const m1 = url.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (m1) fileId = m1[1];

  const m2 = url.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (m2 && !fileId) fileId = m2[1];

  if (!fileId) {
    throw new Error('Não consegui extrair o ID do arquivo do Google Drive. Use o link de compartilhamento normal.');
  }

  // Tenta download com confirmação automática
  const urls = [
    `https://drive.google.com/uc?export=download&id=${fileId}&confirm=t`,
    `https://docs.google.com/uc?export=download&id=${fileId}&confirm=t`,
    `https://drive.usercontent.google.com/download?id=${fileId}&export=download&confirm=t`,
  ];

  let lastErr = '';
  for (const tryUrl of urls) {
    try {
      const response = await axios.get(tryUrl, {
        responseType: 'arraybuffer',
        timeout: 60000,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
          'Accept': '*/*',
        },
        maxContentLength: 50 * 1024 * 1024,
        maxRedirects: 5,
      });

      const buffer = Buffer.from(response.data);
      const ct = response.headers['content-type'] || '';

      // Se veio HTML, precisa do cookie de confirmação
      if (ct.includes('text/html') || buffer.length < 1000) {
        const html = buffer.toString();
        const conf = html.match(/confirm=([a-zA-Z0-9_-]+)/);
        if (conf) {
          const confUrl = `${tryUrl.split('?')[0]}?export=download&id=${fileId}&confirm=${conf[1]}&uuid=${Date.now()}`;
          const r2 = await axios.get(confUrl, {
            responseType: 'arraybuffer',
            timeout: 60000,
            headers: {
              'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
              'Cookie': `DRIVE_STREAM=${conf[1]}`,
            },
            maxContentLength: 50 * 1024 * 1024,
          });
          return { buffer: Buffer.from(r2.data), mimeType: r2.headers['content-type'] || 'application/octet-stream' };
        }
      }

      return { buffer, mimeType: ct || 'application/octet-stream' };
    } catch (err) {
      lastErr = err.message;
      continue;
    }
  }

  throw new Error(`Google Drive: ${lastErr}`);
}

// ========== DOWNLOAD DIRETO ==========

async function downloadDirect(url, nomeArquivo) {
  try {
    const response = await axios.get(url, {
      responseType: 'arraybuffer',
      timeout: 60000,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Accept': '*/*',
        'Accept-Language': 'pt-BR,pt;q=0.9,en;q=0.8',
        'Referer': url,
      },
      maxContentLength: 50 * 1024 * 1024,
      maxRedirects: 5,
      decompress: true,
    });

    const buffer = Buffer.from(response.data);
    const mimeType = response.headers['content-type'] || detectMimeByMagic(buffer);
    const filename = nomeArquivo || getFilename(url, response.headers);

    return { buffer, mimeType, filename, size: buffer.length };
  } catch (err) {
    if (err.message?.includes('maxContentLength')) {
      throw new Error('Arquivo maior que 50MB. O Telegram não aceita arquivos tão grandes.');
    }
    if (err.code === 'ENOTFOUND' || err.code === 'ECONNREFUSED') {
      throw new Error('Site não encontrado ou recusou a conexão. Verifique a URL.');
    }
    if (err.code === 'ECONNABORTED' || err.message?.includes('timeout')) {
      throw new Error('Tempo esgotado ao baixar. O servidor pode estar lento ou o arquivo é muito grande.');
    }
    throw err;
  }
}

// ========== IMGUR ==========

async function downloadImgur(url) {
  Logger.info(`[DOWNLOADER] Imgur: ${url.slice(0, 80)}...`);

  if (url.match(/\.(jpg|jpeg|png|gif|webp)(\?|$)/i)) {
    return await downloadDirect(url);
  }

  const match = url.match(/imgur\.com\/([a-zA-Z0-9]+)/);
  const imgurId = match ? match[1] : '';
  if (!imgurId) throw new Error('Não consegui extrair o ID do Imgur');

  // Tenta PNG, JPG, GIF
  for (const ext of ['png', 'jpg', 'gif']) {
    try {
      return await downloadDirect(`https://i.imgur.com/${imgurId}.${ext}`);
    } catch (e) { continue; }
  }

  throw new Error('Imgur: não encontrei imagem com esse ID');
}

// ========== PINTEREST ==========

async function downloadPinterest(url) {
  Logger.info(`[DOWNLOADER] Pinterest: ${url.slice(0, 80)}...`);

  try {
    const { data } = await axios.get(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Accept': 'text/html,application/xhtml+xml',
      },
      timeout: 15000,
    });

    // Tenta meta tags primeiro
    const $ = cheerio.load(data);
    let imgUrl = '';

    for (const sel of [
      'meta[property="og:image"]',
      'meta[name="twitter:image"]',
      'link[rel="image_src"]',
      'meta[property="og:image:url"]',
      'meta[property="og:image:secure_url"]',
    ]) {
      const content = $(sel).attr('content') || $(sel).attr('href') || '';
      if (content && content.startsWith('http')) { imgUrl = content; break; }
    }

    if (imgUrl) return await downloadDirect(imgUrl);

    // JSON-LD
    $('script[type="application/ld+json"]').each((i, el) => {
      try {
        const json = JSON.parse($(el).html() || '{}');
        const img = json?.image?.url || json?.image || '';
        if (img) { imgUrl = img; return false; }
      } catch (e) {}
    });
    if (imgUrl) return await downloadDirect(imgUrl);

  } catch (e) { /* fallback */ }

  return await downloadWithPuppeteer(url);
}

// ========== PUPPETEER FALLBACK ==========

async function downloadWithPuppeteer(url) {
  Logger.info(`[DOWNLOADER] Puppeteer fallback: ${url.slice(0, 80)}...`);

  let browser;
  try {
    browser = await puppeteer.launch({
      headless: true,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-gpu',
      ],
      timeout: 15000,
    });

    const page = await browser.newPage();
    await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
    await page.setDefaultNavigationTimeout(20000);
    await page.goto(url, { waitUntil: 'networkidle2', timeout: 20000 });
    await new Promise(r => setTimeout(r, 3000));

    // Extrai URLs de mídia da página renderizada
    const mediaUrls = await page.evaluate(() => {
      const urls = [];

      document.querySelectorAll(
        'meta[property="og:image"], meta[property="og:video"], meta[property="og:video:url"], ' +
        'meta[name="twitter:image"], meta[property="og:image:secure_url"]'
      ).forEach(el => {
        const c = el.getAttribute('content');
        if (c?.startsWith('http')) urls.push(c);
      });

      document.querySelectorAll('img[src*="http"]').forEach(el => {
        const src = el.getAttribute('src') || el.getAttribute('data-src') || '';
        const w = el.naturalWidth || el.width || 0;
        if (src.startsWith('http') && w >= 100) urls.push(src);
      });

      document.querySelectorAll('video source, video[src]').forEach(el => {
        const src = el.getAttribute('src') || '';
        if (src.startsWith('http')) urls.push(src);
      });

      document.querySelectorAll('a[download], a[href*="download"]').forEach(el => {
        const href = el.getAttribute('href');
        if (href?.startsWith('http')) urls.push(href);
      });

      return [...new Set(urls)].slice(0, 10);
    });

    await browser.close();

    for (const mediaUrl of mediaUrls) {
      try {
        const result = await downloadDirect(mediaUrl);
        if (result.buffer.length > 1000) {
          Logger.info(`[DOWNLOADER] Puppeteer OK: ${mediaUrl.slice(0, 60)} (${result.buffer.length} bytes)`);
          return result;
        }
      } catch (e) { continue; }
    }

    throw new Error('Não encontrei mídia para baixar na página. Tente enviar o link direto do arquivo.');
  } catch (err) {
    if (browser) await browser.close().catch(() => {});
    throw err;
  }
}

// ========== GITHUB ZIP ==========

async function downloadGithubZip(url) {
  Logger.info(`[DOWNLOADER] GitHub: ${url.slice(0, 80)}...`);

  if (url.includes('/zipball/') || url.includes('/archive/')) {
    return await downloadDirect(url);
  }

  const match = url.match(/github\.com\/([^/]+\/[^/]+?)(?:\/|$)/);
  if (match) {
    const repo = match[1].replace(/\.git$/, '');
    for (const branch of ['main', 'master']) {
      try {
        return await downloadDirect(`https://github.com/${repo}/archive/refs/heads/${branch}.zip`);
      } catch (e) { continue; }
    }
    // Fallback: API
    try {
      const resp = await axios.get(`https://api.github.com/repos/${repo}/zipball`, {
        responseType: 'arraybuffer',
        timeout: 60000,
        headers: { 'User-Agent': 'RamBot-Telegram/1.0', 'Accept': 'application/vnd.github.v3+json' },
        maxContentLength: 50 * 1024 * 1024,
      });
      return { buffer: Buffer.from(resp.data), mimeType: 'application/zip', filename: `${repo.split('/')[1] || 'repo'}.zip` };
    } catch (e) {
      throw new Error(`GitHub: não encontrei o repositório "${repo}". Verifique se o nome está correto.`);
    }
  }

  throw new Error('URL do GitHub não reconhecida. Use: https://github.com/usuario/repositorio');
}

// ========== INSTAGRAM/TWITTER ==========

async function downloadSocialMedia(url, site) {
  Logger.info(`[DOWNLOADER] ${site}: ${url.slice(0, 80)}...`);

  try {
    const { data } = await axios.get(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
      timeout: 15000,
    });

    // og:image
    const ogImg = data.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i);
    if (ogImg) {
      try { return await downloadDirect(ogImg[1]); } catch (e) {}
    }

    // og:video
    const ogVid = data.match(/<meta[^>]+property=["']og:video["'][^>]+content=["']([^"']+)["']/i);
    if (ogVid) {
      try { return await downloadDirect(ogVid[1]); } catch (e) {}
    }

    // JSON-LD
    const jsonMatch = data.match(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/i);
    if (jsonMatch) {
      try {
        const json = JSON.parse(jsonMatch[1]);
        const urlTarget = json?.contentUrl || json?.thumbnailUrl || json?.image || '';
        const target = Array.isArray(urlTarget) ? urlTarget[0] : urlTarget;
        if (target) return await downloadDirect(target);
      } catch (e) {}
    }
  } catch (e) { /* fallback */ }

  return await downloadWithPuppeteer(url);
}

// ========== DATA URL ==========

function downloadDataUrl(url) {
  // data:image/png;base64,iVBOR...
  const match = url.match(/^data:([^;]+);base64,(.+)$/);
  if (match) {
    const mimeType = match[1];
    const buffer = Buffer.from(match[2], 'base64');
    return { buffer, mimeType, filename: `arquivo${getExtension(mimeType)}`, size: buffer.length };
  }
  throw new Error('Data URL inválida. Use: data:mime/type;base64,conteudo');
}

// ========== FUNÇÃO PRINCIPAL ==========

async function downloadFile(url) {
  const site = detectSite(url);
  Logger.info(`[DOWNLOADER] Site detectado: ${site}`);

  // Data URL - processa direto sem download
  if (site === 'dataurl') {
    return downloadDataUrl(url);
  }

  // YouTube - erro informativo
  if (site === 'youtube') {
    const hasYtDlp = await checkYtDlp();
    if (hasYtDlp) {
      return await downloadYouTube(url);
    }
    throw new Error('YouTube: use /play <musica> para baixar audio ou /playvid <video> para baixar video. (yt-dlp nao instalado no servidor)');
  }

  // Verifica tamanho antes de baixar
  const { size } = await checkFileSize(url);
  if (size > 50 * 1024 * 1024) {
    throw new Error('Arquivo maior que 50MB. O Telegram não aceita arquivos tão grandes.');
  }

  let result;

  switch (site) {
    case 'mediafire':
      result = await downloadMediafire(url);
      break;
    case 'googledrive':
      result = await downloadGoogleDrive(url);
      break;
    case 'github':
      result = await downloadGithubZip(url);
      break;
    case 'imgur':
      result = await downloadImgur(url);
      break;
    case 'pinterest':
      result = await downloadPinterest(url);
      break;
    case 'instagram':
    case 'twitter':
    case 'tiktok':
      result = await downloadSocialMedia(url, site);
      break;
    case 'mega':
      throw new Error('MEGA.nz: não é possível baixar diretamente sem a biblioteca mega.');
    case 'dropbox':
      // Converte link compartilhado pra download direto
      const dlUrl = url.replace('?dl=0', '?dl=1').replace('www.dropbox.com', 'dl.dropbox.com');
      result = await downloadDirect(dlUrl);
      break;
    default:
      // Tenta download direto, fallback puppeteer
      try {
        result = await downloadDirect(url);
      } catch (directErr) {
        Logger.info(`[DOWNLOADER] Direct falhou, puppeteer: ${directErr.message}`);
        result = await downloadWithPuppeteer(url);
      }
      break;
  }

  if (!result || !result.buffer || result.buffer.length < 100) {
    throw new Error('Arquivo baixado parece estar vazio ou corrompido (menos de 100 bytes).');
  }

  // Detecta MIME se não veio
  if (!result.mimeType || result.mimeType === 'application/octet-stream') {
    result.mimeType = detectMimeByMagic(result.buffer);
  }
  if (!result.filename) {
    result.filename = `arquivo${getExtension(result.mimeType)}`;
  }

  Logger.info(`[DOWNLOADER] OK: ${(result.buffer.length / 1024).toFixed(0)}KB, ${result.mimeType}, ${result.filename}`);
  return result;
}

/**
 * Verifica se yt-dlp está instalado
 */
async function checkYtDlp() {
  try {
    const { execSync } = require('child_process');
    execSync('yt-dlp --version', { timeout: 3000, stdio: 'pipe' });
    return true;
  } catch (e) {
    return false;
  }
}

/**
 * Baixa do YouTube usando yt-dlp (se instalado)
 */
async function downloadYouTube(url) {
  Logger.info(`[DOWNLOADER] YouTube: baixando ${url.slice(0, 60)}...`);
  const { execSync } = require('child_process');
  const fs = require('fs');
  const os = require('os');
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'yt-'));
  const outputPath = path.join(tmpDir, '%(title)s.%(ext)s');

  try {
    // Baixa o melhor audio+video disponível
    execSync(
      `yt-dlp -f "best[height<=720]" --merge-output-format mp4 -o "${outputPath}" "${url}"`,
      { timeout: 120000, stdio: 'pipe' }
    );

    // Encontra o arquivo baixado
    const files = fs.readdirSync(tmpDir);
    const videoFile = files.find(f => f.endsWith('.mp4') || f.endsWith('.mkv') || f.endsWith('.webm'));
    if (!videoFile) throw new Error('YouTube: não consegui baixar o vídeo.');

    const fullPath = path.join(tmpDir, videoFile);
    const buffer = fs.readFileSync(fullPath);
    const mimeType = videoFile.endsWith('.mp4') ? 'video/mp4' : (videoFile.endsWith('.webm') ? 'video/webm' : 'video/mp4');

    // Limpa temporários
    fs.rmSync(tmpDir, { recursive: true, force: true });

    return {
      buffer,
      mimeType,
      filename: videoFile,
      size: buffer.length,
    };
  } catch (err) {
    if (fs.existsSync(tmpDir)) fs.rmSync(tmpDir, { recursive: true, force: true });
    if (err.message?.includes('yt-dlp')) {
      throw new Error('YouTube: yt-dlp não encontrado. Use /play ou /playvid para baixar.');
    }
    throw new Error(`YouTube: erro ao baixar: ${err.message}`);
  }
}

// ========== ENVIAR NO TELEGRAM ==========

async function sendToTelegram(ctx, buffer, mimeType, caption = '', result) {
  const source = { source: buffer };
  // Usa o filename real extraido do download, ou gera um generico
  const nome = result?.filename || `arquivo${getExtension(mimeType)}`;

  if (mimeType.startsWith('image/')) {
    await ctx.replyWithChatAction('upload_photo');
    if (mimeType === 'image/gif') {
      await ctx.replyWithDocument(source, { caption, filename: 'animacao.gif' });
    } else {
      await ctx.replyWithPhoto(source, { caption });
    }
  } else if (mimeType.startsWith('video/')) {
    await ctx.replyWithChatAction('upload_video');
    await ctx.replyWithVideo(source, { caption });
  } else if (mimeType.startsWith('audio/')) {
    await ctx.replyWithChatAction('upload_audio');
    await ctx.replyWithAudio(source, { caption });
  } else {
    await ctx.replyWithChatAction('upload_document');
    await ctx.replyWithDocument(source, { caption, filename: nome });
  }
}

// ========== DETECTAR MIME PELO CONTEÚDO (BYTES MÁGICOS) ==========

function detectMimeByMagic(buffer) {
  if (!buffer || buffer.length < 4) return 'application/octet-stream';

  const b0 = buffer[0], b1 = buffer[1], b2 = buffer[2], b3 = buffer[3];

  // === IMAGENS ===
  if (b0 === 0x89 && b1 === 0x50 && b2 === 0x4E && b3 === 0x47) return 'image/png';
  if (b0 === 0xFF && b1 === 0xD8 && b2 === 0xFF) return 'image/jpeg';
  if (b0 === 0x47 && b1 === 0x49 && b2 === 0x46) return 'image/gif';
  if (b0 === 0x42 && b1 === 0x4D) return 'image/bmp';

  // RIFF: WEBP / AVI / WAV
  if (b0 === 0x52 && b1 === 0x49 && b2 === 0x46 && b3 === 0x46) {
    const fourCC = buffer.length > 12 ? String.fromCharCode(buffer[8], buffer[9], buffer[10], buffer[11]) : '';
    if (fourCC === 'WEBP') return 'image/webp';
    if (fourCC === 'AVI ') return 'video/x-msvideo';
    if (fourCC === 'WAVE') return 'audio/wav';
    return 'application/octet-stream';
  }

  // SVG
  if (b0 === 0x3C && (b1 === 0x73 || b1 === 0x3F)) return 'image/svg+xml';

  // === ISOBMFF (MP4, MOV, HEIC, etc) ===
  // TODOS começam com box size (4 bytes) + 'ftyp' (4 bytes) + brand (4 bytes)
  if (buffer.length > 12 &&
      buffer[4] === 0x66 && buffer[5] === 0x74 && buffer[6] === 0x79 && buffer[7] === 0x70) {
    const brand = buffer.toString('ascii', 8, 12).toLowerCase();
    if (['mp42', 'mp41', 'isom', 'iso2', 'avc1', 'dash', 'msnv', 'mp71'].includes(brand)) return 'video/mp4';
    if (['qt  ', 'moov', 'm4v '].includes(brand)) return 'video/quicktime';
    if (['heic', 'heix', 'mif1', 'msf1'].includes(brand)) return 'image/heic';
    if (['3gp4', '3gp5', '3gp6', '3gp7'].includes(brand)) return 'video/3gpp';
    return 'video/mp4'; // fallback genérico
  }

  // === COMPACTADOS ===
  if (b0 === 0x50 && b1 === 0x4B && b2 === 0x03 && b3 === 0x04) return 'application/zip';
  if (b0 === 0x52 && b1 === 0x61 && b2 === 0x72) return 'application/x-rar-compressed';
  if (b0 === 0x1F && b1 === 0x8B) return 'application/gzip';
  if (b0 === 0x37 && b1 === 0x7A && b2 === 0xBC && b3 === 0xAF) return 'application/x-7z-compressed';
  if (b0 === 0x75 && b1 === 0x73 && b2 === 0x74 && b3 === 0x61) return 'application/x-tar'; // 'ustar'

  // === PDF ===
  if (b0 === 0x25 && b1 === 0x50 && b2 === 0x44 && b3 === 0x46) return 'application/pdf';

  // === ÁUDIO ===
  if (b0 === 0x49 && b1 === 0x44 && b2 === 0x33) return 'audio/mpeg';
  if (b0 === 0xFF && (b1 === 0xFB || b1 === 0xF3 || b1 === 0xE3)) return 'audio/mpeg';
  if (b0 === 0x66 && b1 === 0x4C && b2 === 0x61 && b3 === 0x43) return 'audio/flac';
  if (b0 === 0x4F && b1 === 0x67 && b2 === 0x67 && b3 === 0x53) return 'audio/ogg';

  // WEBM (audio ou video)
  if (b0 === 0x1A && b1 === 0x45 && b2 === 0xDF && b3 === 0xA3) {
    return 'video/webm'; // Telegram aceita como video, cobre audio tb
  }

  // === TIFF ===
  if ((b0 === 0x49 && b1 === 0x49 && b2 === 0x2A && b3 === 0x00) ||
      (b0 === 0x4D && b1 === 0x4D && b2 === 0x00 && b3 === 0x2A)) return 'image/tiff';

  return 'application/octet-stream';
}

function getExtension(mimeType) {
  const map = {
    'image/jpeg': '.jpg', 'image/png': '.png', 'image/gif': '.gif',
    'image/webp': '.webp', 'image/bmp': '.bmp', 'image/svg+xml': '.svg',
    'image/heic': '.heic', 'image/tiff': '.tiff',
    'video/mp4': '.mp4', 'video/webm': '.webm', 'video/x-msvideo': '.avi',
    'video/quicktime': '.mov', 'video/3gpp': '.3gp',
    'audio/mpeg': '.mp3', 'audio/flac': '.flac', 'audio/ogg': '.ogg',
    'audio/wav': '.wav', 'audio/webm': '.webm',
    'application/pdf': '.pdf', 'application/zip': '.zip',
    'application/x-rar-compressed': '.rar', 'application/gzip': '.gz',
    'application/x-7z-compressed': '.7z', 'application/x-tar': '.tar',
  };
  return map[mimeType] || '.bin';
}

module.exports = {
  downloadFile,
  sendToTelegram,
  detectSite,
  detectMimeByMagic,
};
