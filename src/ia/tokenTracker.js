/**
 * 📊 RAM TELEGRAM - RASTREADOR DE TOKENS DA GEMINI API
 * Monitora o uso da API: tokens, requisições, estimativas de cota
 * Salva em src/data/token_usage.json
 */

const fs = require('fs');
const path = require('path');
const Logger = require('../middleware/logger');

const DATA_PATH = path.resolve(__dirname, '../data/token_usage.json');

// Limites da Gemini 2.5 Flash FREE tier (Google AI Studio)
// Fonte: https://ai.google.dev/pricing
const LIMITS = {
  FREE_TIER: {
    maxTokens: 1_000_000,       // 1M tokens por minuto
    maxRequestsPerDay: 1500,     // 1500 requisições por dia
    maxRequestsPerMinute: 60,    // 60 RPM
  },
  INPUT_TOKEN_COST: 0,           // Free tier = grátis
  OUTPUT_TOKEN_COST: 0,          // Free tier = grátis
};

/**
 * Carrega os dados de uso do arquivo JSON
 */
function loadUsage() {
  try {
    if (fs.existsSync(DATA_PATH)) {
      const raw = fs.readFileSync(DATA_PATH, 'utf-8').trim();
      if (raw) return JSON.parse(raw);
    }
  } catch (err) {
    Logger.warn(`[TOKEN] Erro ao carregar dados: ${err.message}`);
  }
  return getDefaultUsage();
}

/**
 * Estrutura padrão de dados
 */
function getDefaultUsage() {
  return {
    total: {
      requests: 0,
      promptTokens: 0,
      completionTokens: 0,
      totalTokens: 0,
    },
    daily: {},       // daily["2026-07-25"] = { requests, promptTokens, completionTokens, totalTokens }
    monthly: {},     // monthly["2026-07"] = { requests, promptTokens, completionTokens, totalTokens }
    lastReset: new Date().toISOString(),
    startDate: new Date().toISOString(),
    sessions: 0,
    currentSession: {
      requests: 0,
      promptTokens: 0,
      completionTokens: 0,
      totalTokens: 0,
    },
  };
}

/**
 * Salva os dados de uso no arquivo JSON
 */
function saveUsage(data) {
  try {
    const dir = path.dirname(DATA_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(DATA_PATH, JSON.stringify(data, null, 2), 'utf-8');
  } catch (err) {
    Logger.warn(`[TOKEN] Erro ao salvar dados: ${err.message}`);
  }
}

/**
 * Formata data como YYYY-MM-DD
 */
function getDateStr(date = new Date()) {
  return date.toISOString().split('T')[0];
}

/**
 * Formata data como YYYY-MM
 */
function getMonthStr(date = new Date()) {
  return date.toISOString().split('T')[0].slice(0, 7);
}

/**
 * Formata número com separadores
 */
function formatNum(n) {
  if (typeof n !== 'number') return '0';
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + 'M';
  if (n >= 1_000) return (n / 1_000).toFixed(1) + 'K';
  return n.toLocaleString('pt-BR');
}

/**
 * CRIA BARRA DE PROGRESSO VISUAL
 * Usa blocos cheios/vazios tipo ▰▰▰▰▰▰▰▰▰▰
 * @param {number} percent - Porcentagem (0-100)
 * @param {number} size - Tamanho da barra (padrão 10)
 * @returns {string} - Barra formatada
 */
function createProgressBar(percent, size = 10) {
  const pct = Math.min(Math.max(percent || 0, 0), 100);
  // Garante pelo menos 1 bloco preenchido se tiver uso > 0
  let filled = Math.round((pct / 100) * size);
  if (filled === 0 && pct > 0) filled = 1;
  const empty = Math.max(size - filled, 0);
  const bar = '▰'.repeat(filled) + '▱'.repeat(empty);
  
  // Cor baseada na porcentagem
  let color = '🟢'; // safe
  if (pct > 80) color = '🔴'; // critical
  else if (pct > 50) color = '🟡'; // warning
  
  return `${color} \`${bar}\` ${pct.toFixed(1)}%`;
}

/**
 * REGISTRA o uso de tokens de uma requisição à API Gemini
 * @param {number} promptTokens - Tokens de entrada (prompt)
 * @param {number} completionTokens - Tokens de saída (resposta)
 * @param {number} totalTokens - Total de tokens
 */
function recordUsage(promptTokens = 0, completionTokens = 0, totalTokens = 0) {
  const data = loadUsage();
  const today = getDateStr();
  const thisMonth = getMonthStr();

  // Totais globais
  data.total.requests += 1;
  data.total.promptTokens += promptTokens || 0;
  data.total.completionTokens += completionTokens || 0;
  data.total.totalTokens += totalTokens || 0;

  // Sessão atual
  data.currentSession.requests += 1;
  data.currentSession.promptTokens += promptTokens || 0;
  data.currentSession.completionTokens += completionTokens || 0;
  data.currentSession.totalTokens += totalTokens || 0;

  // Diário
  if (!data.daily[today]) {
    data.daily[today] = { requests: 0, promptTokens: 0, completionTokens: 0, totalTokens: 0 };
  }
  data.daily[today].requests += 1;
  data.daily[today].promptTokens += promptTokens || 0;
  data.daily[today].completionTokens += completionTokens || 0;
  data.daily[today].totalTokens += totalTokens || 0;

  // Mensal
  if (!data.monthly[thisMonth]) {
    data.monthly[thisMonth] = { requests: 0, promptTokens: 0, completionTokens: 0, totalTokens: 0 };
  }
  data.monthly[thisMonth].requests += 1;
  data.monthly[thisMonth].promptTokens += promptTokens || 0;
  data.monthly[thisMonth].completionTokens += completionTokens || 0;
  data.monthly[thisMonth].totalTokens += totalTokens || 0;

  // Calcula sessão
  data.sessions = Math.floor(data.total.requests / 100) + 1;

  saveUsage(data);
}

/**
 * Incrementa o contador de sessão (chamado na inicialização do bot)
 */
function incrementSession() {
  const data = loadUsage();
  data.currentSession = { requests: 0, promptTokens: 0, completionTokens: 0, totalTokens: 0 };
  data.sessions = (data.sessions || 0) + 1;
  data.lastReset = new Date().toISOString();
  saveUsage(data);
}

/**
 * RETORNA estatísticas detalhadas formatadas pra exibição
 * @param {object} geminiKey - { key: string, masked: string } 
 * @returns {string} - Texto formatado com Markdown
 */
function getUsageReport(geminiKeyMasked) {
  const data = loadUsage();
  const today = getDateStr();
  const thisMonth = getMonthStr();
  const now = new Date();
  const limits = LIMITS.FREE_TIER;

  // Dados de hoje
  const todayData = data.daily[today] || { requests: 0, promptTokens: 0, completionTokens: 0, totalTokens: 0 };
  
  // Dados do mês
  const monthData = data.monthly[thisMonth] || { requests: 0, promptTokens: 0, completionTokens: 0, totalTokens: 0 };

  // Calcula porcentagens
  const dailyRequestsPctNum = limits.maxRequestsPerDay > 0
    ? Math.min(100, (todayData.requests / limits.maxRequestsPerDay) * 100)
    : 0;
  const dailyRequestsPct = dailyRequestsPctNum.toFixed(1);
  
  // Tokens de hoje vs limite por minuto (1M)
  const dailyTokensPctNum = limits.maxTokens > 0
    ? Math.min(100, (todayData.totalTokens / limits.maxTokens) * 100)
    : 0;
  
  // Mensal (estimativa: 30 * maxTokens como teto mensal)
  const monthlyLimit = limits.maxTokens * 30;
  const monthlyTokensPctNum = monthlyLimit > 0
    ? Math.min(100, (monthData.totalTokens / monthlyLimit) * 100)
    : 0;
  const monthlyTokensPct = monthlyTokensPctNum.toFixed(1);

  // Barras de progresso
  const barRequisicoes = createProgressBar(dailyRequestsPctNum);
  const barTokensHoje = createProgressBar(dailyTokensPctNum);
  const barTokensMes = createProgressBar(monthlyTokensPctNum);

  // Última atividade
  const lastActive = data.lastReset
    ? Math.floor((now - new Date(data.lastReset)) / 1000 / 60)
    : 0;
  const lastActiveStr = lastActive < 1
    ? 'Agora mesmo'
    : lastActive < 60
      ? `Há ${lastActive} min`
      : `Há ${Math.floor(lastActive / 60)}h`;

  // Data de início
  const startDate = data.startDate
    ? new Date(data.startDate).toLocaleDateString('pt-BR')
    : 'N/A';

  // Sessão atual
  const sess = data.currentSession;

  // Duração da sessão atual
  const sessionDuration = lastActive < 60 
    ? `${lastActive} min`
    : `${Math.floor(lastActive / 60)}h ${lastActive % 60}min`;

  const report = `
╔═══════◥◣📊◢◤═══════╗
║  *STATUS DA API GEMINI*  ║
╚═══════◥◣📊◢◤═══════╝

🔑 *API Key:* \`${geminiKeyMasked}\`
🤖 *Modelo:* Gemini 2.5 Flash
💵 *Plano:* Free Tier (Grátis)
📅 *Início:* ${startDate}

╭━━━━ *📊 USO HOJE* ━━━━╮
┃
┃ 🔄 Requisições: \`${formatNum(todayData.requests)}\` / ${formatNum(limits.maxRequestsPerDay)}
┃ ${barRequisicoes}
┃
┃ 📝 Input: \`${formatNum(todayData.promptTokens)}\` tokens
┃ 💬 Output: \`${formatNum(todayData.completionTokens)}\` tokens
┃ 📦 Total: \`${formatNum(todayData.totalTokens)}\` tokens
┃ ${barTokensHoje}
┃
╰━━━━━━━━━━━━━━━━━━╯

╭━━━━ *📆 USO DO MÊS* ━━━━╮
┃
┃ 🔄 Requisições: \`${formatNum(monthData.requests)}\`
┃ 📦 Total: \`${formatNum(monthData.totalTokens)}\` tokens
┃ ${barTokensMes}
┃
╰━━━━━━━━━━━━━━━━━━╯

╭━━━━ *💻 ESTA SESSÃO* ━━━╮
┃
┃ 🔄 Requisições: \`${sess.requests}\`
┃ 📦 Tokens: \`${formatNum(sess.totalTokens)}\`
┃ ⏱️ Duração: ${sessionDuration}
┃
╰━━━━━━━━━━━━━━━━━━╯

╭━━━━ *📈 TOTAIS GLOBAIS* ━━━╮
┃
┃ 🔄 Total de requisições: \`${formatNum(data.total.requests)}\`
┃ 📦 Total de tokens: \`${formatNum(data.total.totalTokens)}\`
┃ 🛠️ Ferramentas: 37 registradas
┃ 🔑 Sessões: \`${data.sessions}\`
┃
╰━━━━━━━━━━━━━━━━━━━━╯

${dailyRequestsPctNum > 80 ? '⚠️ *Atenção:* Uso próximo do limite diário (1500 req/dia)!' : ''}
${dailyTokensPctNum > 80 ? '⚠️ *Atenção:* Tokens próximos do limite (1M/min)!' : ''}
`.trim();

  return report;
}

/**
 * Retorna dados brutos de uso
 */
function getRawStats() {
  return loadUsage();
}

module.exports = {
  recordUsage,
  getUsageReport,
  getRawStats,
  incrementSession,
};