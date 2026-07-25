/**
 * 🛠️ RAM TELEGRAM - FUNÇÕES AUXILIARES
 * Baseado no exports.js do Ram-MD
 */

const fs = require('fs-extra');
const path = require('path');
const moment = require('moment-timezone');
const config = require('../config');

// ========== DATA & HORA ==========

const getTime = () => moment.tz(config.timezone).format('HH:mm:ss');
const getDate = () => moment.tz(config.timezone).format('DD/MM/YYYY');
const getDateTime = () => moment.tz(config.timezone).format('DD/MM/YYYY HH:mm:ss');

// ========== JSON DATABASE ==========

function loadJSON(filePath, fallback = {}) {
  try {
    const fullPath = path.join(__dirname, '../..', filePath);
    // Garantir que o diretório existe
    const dir = path.dirname(fullPath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    
    if (!fs.existsSync(fullPath)) {
      fs.writeJsonSync(fullPath, fallback, { spaces: 2 });
      return fallback;
    }
    
    const data = fs.readJsonSync(fullPath);
    return data || fallback;
  } catch (e) {
    console.error(`[HELPERS] Erro ao carregar ${filePath}:`, e.message);
    return fallback;
  }
}

function saveJSON(filePath, data) {
  try {
    const fullPath = path.join(__dirname, '../..', filePath);
    const dir = path.dirname(fullPath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    
    // Salvamento atômico para evitar corrupção
    const tmpPath = fullPath + '.tmp';
    fs.writeJsonSync(tmpPath, data, { spaces: 2 });
    fs.renameSync(tmpPath, fullPath);
    return true;
  } catch (e) {
    console.error(`[HELPERS] Erro ao salvar ${filePath}:`, e.message);
    return false;
  }
}

// ========== FORMATADORES ==========

function formatNumber(number) {
  if (number >= 1e9) return (number / 1e9).toFixed(1) + 'B';
  if (number >= 1e6) return (number / 1e6).toFixed(1) + 'M';
  if (number >= 1e3) return (number / 1e3).toFixed(1) + 'K';
  return number.toString();
}

function formatNumberDecimal(num) {
  return num.toLocaleString('pt-BR');
}

function capitalizeFirstLetter(string) {
  if (!string) return '';
  return string.charAt(0).toUpperCase() + string.slice(1);
}

function shuffle(array) {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function getRandom(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function parseDuration(seconds) {
  if (!seconds || seconds <= 0) return '0 segundos';
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  
  const parts = [];
  if (days > 0) parts.push(`${days}d`);
  if (hours > 0) parts.push(`${hours}h`);
  if (minutes > 0) parts.push(`${minutes}m`);
  if (secs > 0) parts.push(`${secs}s`);
  
  return parts.join(' ');
}

// ========== MENÇÕES & FORMATAÇÃO DE TEXTO ==========

function mentionUser(userId, name) {
  return `[${name}](tg://user?id=${userId})`;
}

function escapeMarkdown(text) {
  if (!text) return '';
  return text
    .replace(/_/g, '\\_')
    .replace(/\*/g, '\\*')
    .replace(/`/g, '\\`')
    .replace(/\[/g, '\\[');
}

function bold(text) {
  return `*${text}*`;
}

function italic(text) {
  return `_${text}_`;
}

function code(text) {
  return `\`${text}\``;
}

function pre(text) {
  return '```' + text + '```';
}

function link(text, url) {
  return `[${text}](${url})`;
}

// ========== MENU ==========

function getMenuText(ctx, config) {
  const time = getTime();
  const date = getDate();
  const userName = ctx.from.first_name || 'Usuário';
  
  return `
╔══════════════════╗
║    🌫️ *${config.botName}* 🌫️    ║
╚══════════════════╝

*Olá, ${userName}!* 👋
*Data:* ${date}
*Hora:* ${time}

╭━━━━━━━━━━━━━━━━╮
┃ *📋 COMANDOS DISPONÍVEIS* ┃
╰━━━━━━━━━━━━━━━━╯

*🎮 DIVERSÃO*
╭━━━━━━━━━━━━━━╮
┃ /rpg - Sistema RPG completo
┃ /perfil - Seu perfil
┃ /daily - Recompensa diária
┃ /work - Trabalhar
┃ /mine - Minerar
┃ /roleta - Roleta Russa
╰━━━━━━━━━━━━━━╯

*👥 GRUPO*
╭━━━━━━━━━━━━━━╮
┃ /bemvindo - Configurar bem-vindo
┃ /antilink - Anti-link
┃ /lista - Listar membros
╰━━━━━━━━━━━━━━╯

*⚙️ UTILITÁRIOS*
╭━━━━━━━━━━━━━━╮
┃ /ping - Latência do bot
┃ /info - Informações do bot
┃ /avatar - Avatar do usuário
╰━━━━━━━━━━━━━━╯

*🛡️ ADMIN*
╭━━━━━━━━━━━━━━╮
┃ /ban - Banir usuário
┃ /unban - Desbanir
┃ /broadcast - Mensagem global
╰━━━━━━━━━━━━━━╯

> *© ${config.ownerName}*
  `.trim();
}

module.exports = {
  getTime,
  getDate,
  getDateTime,
  loadJSON,
  saveJSON,
  formatNumber,
  formatNumberDecimal,
  capitalizeFirstLetter,
  shuffle,
  sleep,
  getRandom,
  parseDuration,
  mentionUser,
  escapeMarkdown,
  bold,
  italic,
  code,
  pre,
  link,
  getMenuText,
};
