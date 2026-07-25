/**
 * 📊 RAM TELEGRAM - COMANDO API STATUS
 * Mostra informações detalhadas do uso da API Gemini
 * Tokens, requisições, limites, cota
 */

const config = require('../config');
const Logger = require('../middleware/logger');
const { getUsageReport, getRawStats } = require('../ia/tokenTracker');

/**
 * Mascara a API key mostrando só os primeiros e últimos caracteres
 */
function maskApiKey(key) {
  if (!key || key.length < 8) return '❌ Não configurada';
  return key.slice(0, 3) + '•••' + key.slice(-3);
}

/**
 * Handler do comando /apistatus ou /token ou /apikey
 */
async function apistatusHandler(ctx) {
  const isOwner = ctx.from?.id === config.ownerId;

  try {
    // Pega os dados mascarados da API key
    const maskedKey = maskApiKey(config.geminiKey);

    // Gera o relatório de uso
    const report = getUsageReport(maskedKey);

    // Se for dono, mostra dados BRUTOS também
    let finalText = report;

    if (isOwner) {
      const raw = getRawStats();
      finalText += `\n\n╭━━ *🔧 RAW DATA* ━━╮\n`;
      finalText += `┃ 📁 Arquivo: \`src/data/token_usage.json\`\n`;
      finalText += `┃ 🔄 Total requests: \`${raw.total.requests}\`\n`;
      finalText += `┃ 📦 Total tokens: \`${raw.total.totalTokens}\`\n`;
      finalText += `┃ 🔑 Session: \`${raw.sessions}\`\n`;
      finalText += `┃ 📅 Último reset: \`${new Date(raw.lastReset).toLocaleString('pt-BR')}\`\n`;
      finalText += `╰━━━━━━━━━━━━━━━╯\n`;
    }

    await ctx.replyWithMarkdown(finalText);

  } catch (err) {
    Logger.warn(`[APISTATUS] Erro: ${err.message}`);
    await ctx.reply('❌ Erro ao gerar relatório de status da API.');
  }
}

module.exports = { apistatusHandler };