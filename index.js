/**
 * 🌫️ RAM TELEGRAM - ENTRY POINT
 * Baseado no Ram-MD WhatsApp Bot
 * © CORVO DEV
 */

// Configurar dotenv primeiro
require('dotenv').config();

const Logger = require('./src/middleware/logger');

// Tratamento global de erros
process.on('uncaughtException', (err) => {
  Logger.error('UNCAUGHT EXCEPTION', err);
});

process.on('unhandledRejection', (reason, promise) => {
  Logger.error('UNHANDLED REJECTION', { reason, promise });
});

// Iniciar o bot
async function main() {
  try {
    Logger.connection('connecting');
    const { startBot } = require('./src/bot');
    await startBot();
    Logger.connection('connected');
  } catch (err) {
    Logger.error('Falha ao iniciar o bot', err);
    process.exit(1);
  }
}

main();
