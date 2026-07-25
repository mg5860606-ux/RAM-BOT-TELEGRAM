/**
 * 🌤️ RAM TELEGRAM - COMANDO CLIMA
 * /clima <cidade> - Mostra o clima atual de qualquer cidade
 * Usa a API gratuita wttr.in (sem necessidade de chave)
 */

const axios = require('axios');
const Logger = require('../middleware/logger');

function getEmoji(desc) {
  const d = desc.toLowerCase();
  if (d.includes('sunny') || d.includes('clear')) return '☀️';
  if (d.includes('cloudy') || d.includes('overcast')) return '☁️';
  if (d.includes('rain') || d.includes('drizzle') || d.includes('shower')) return '🌧️';
  if (d.includes('thunder') || d.includes('storm')) return '⛈️';
  if (d.includes('snow') || d.includes('sleet') || d.includes('blizzard')) return '❄️';
  if (d.includes('fog') || d.includes('mist') || d.includes('haze')) return '🌫️';
  if (d.includes('wind') || d.includes('breeze')) return '💨';
  if (d.includes('partly cloudy')) return '⛅';
  return '🌡️';
}

async function climaHandler(ctx) {
  const query = ctx.payload.trim();

  if (!query) {
    return ctx.replyWithMarkdown(
      '🌤️ *Como usar o /clima:*\n\n' +
      '`/clima São Paulo`\n' +
      '`/clima Rio de Janeiro`\n' +
      '`/clima London`\n' +
      '`/clima Tokyo`'
    );
  }

  await ctx.replyWithChatAction('typing');

  try {
    Logger.command(ctx.from.id, ctx.from.first_name, `[CLIMA] Buscando: ${query}`);

    const response = await axios.get(`https://wttr.in/${encodeURIComponent(query)}?format=j1`, {
      timeout: 10000,
      headers: {
        'User-Agent': 'curl/7.68.0',
        'Accept': 'application/json',
      }
    });

    const data = response.data;

    if (!data?.current_condition?.[0] || !data?.nearest_area?.[0]) {
      return ctx.reply(`❌ Cidade não encontrada: "${query}".\nTente o nome em português ou inglês.`);
    }

    const current = data.current_condition[0];
    const area = data.nearest_area[0];
    const cidade = area.areaName?.[0]?.value || query;
    const regiao = area.region?.[0]?.value || '';
    const pais = area.country?.[0]?.value || '';

    const temp = current.temp_C || '--';
    const feels = current.FeelsLikeC || '--';
    const desc = current.weatherDesc?.[0]?.value || 'Indisponível';
    const umidade = current.humidity || '--';
    const vento = current.windspeedKmph || '--';
    const direcao = current.winddir16Point || '';
    const pressao = current.pressure || '--';
    const precipitacao = current.precipMM || '0';
    const visibilidade = current.visibility || '--';
    const uvIndex = current.uvIndex || '--';

    const emoji = getEmoji(desc);
    const localizacao = [cidade, regiao, pais].filter(Boolean).join(', ');

    // Determina se está quente, frio ou agradável
    let sensacao = '😊 Agradável';
    const tempNum = parseInt(temp);
    if (tempNum > 35) sensacao = '🥵 Muito quente!';
    else if (tempNum > 30) sensacao = '🔥 Quente';
    else if (tempNum > 25) sensacao = '☀️ Morno';
    else if (tempNum < 10) sensacao = '🥶 Frio';
    else if (tempNum < 5) sensacao = '🧊 Muito frio!';

    const texto = `
╔═══════◥◣🌤️◢◤═══════╗
║      *CLIMA AGORA*      ║
╚═══════◥◣🌤️◢◤═══════╝

📍 *${localizacao}*

${emoji} ${desc} — ${temp}°C

╭━━━━ *📊 DETALHES* ━━━━╮
┃ 🌡️ Temperatura: *${temp}°C*
┃ 🤔 Sensação: *${feels}°C* ${sensacao}
┃ 💧 Umidade: *${umidade}%*
┃ 🌧️ Precipitação: *${precipitacao}mm*
┃ 💨 Vento: *${vento} km/h* ${direcao ? `(${direcao})` : ''}
┃ 🔵 Pressão: *${pressao} hPa*
┃ 👁️ Visibilidade: *${visibilidade} km*
┃ ☀️ UV Index: *${uvIndex}*
╰━━━━━━━━━━━━━━━━╯
`.trim();

    await ctx.replyWithMarkdown(texto);
    Logger.command(ctx.from.id, ctx.from.first_name, `[CLIMA] ${cidade}: ${temp}°C, ${desc}`);

  } catch (err) {
    Logger.warn(`[CLIMA] Erro: ${err.message}`);
    if (err.code === 'ECONNABORTED') {
      return ctx.reply('⏳ Tempo limite excedido. Tente novamente mais tarde.');
    }
    if (err.response?.status === 404) {
      return ctx.reply(`❌ Cidade "${query}" não encontrada.`);
    }
    return ctx.reply('❌ Erro ao buscar clima. Tente novamente mais tarde.');
  }
}

module.exports = { climaHandler };
