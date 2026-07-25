/**
 * 📝 RAM TELEGRAM - LOGGER
 * Sistema de logging para monitorar o bot
 */

const chalk = require('chalk');
const moment = require('moment-timezone');
const config = require('../config');

class Logger {
  static timestamp() {
    return moment().tz(config.timezone).format('HH:mm:ss');
  }

  static date() {
    return moment().tz(config.timezone).format('DD/MM/YYYY');
  }

  static info(message, data = null) {
    const prefix = chalk.cyan(`[${this.timestamp()}]`);
    const label = chalk.blue('ℹ INFO');
    console.log(`${prefix} ${label} ${message}`);
    if (data) console.log(chalk.gray(JSON.stringify(data, null, 2)));
  }

  static success(message) {
    const prefix = chalk.cyan(`[${this.timestamp()}]`);
    const label = chalk.green('✅ OK');
    console.log(`${prefix} ${label} ${message}`);
  }

  static warn(message, data = null) {
    const prefix = chalk.cyan(`[${this.timestamp()}]`);
    const label = chalk.yellow('⚠ WARN');
    console.log(`${prefix} ${label} ${message}`);
    if (data) console.log(chalk.gray(JSON.stringify(data, null, 2)));
  }

  static error(message, error = null) {
    const prefix = chalk.cyan(`[${this.timestamp()}]`);
    const label = chalk.red('❌ ERROR');
    console.error(`${prefix} ${label} ${message}`);
    if (error) {
      if (error.stack) console.error(chalk.red(error.stack));
      else console.error(chalk.red(JSON.stringify(error, null, 2)));
    }
  }

  static command(userId, userName, command) {
    const prefix = chalk.cyan(`[${this.timestamp()}]`);
    const user = chalk.magenta(`${userName || 'Desconhecido'} (${userId})`);
    const cmd = chalk.green(command);
    console.log(`${prefix} ${user} ➜ ${cmd}`);
  }

  static group(groupId, groupName, action) {
    const prefix = chalk.cyan(`[${this.timestamp()}]`);
    const group = chalk.yellow(`${groupName || groupId}`);
    const act = chalk.blue(action);
    console.log(`${prefix} [GRUPO] ${group} ➜ ${act}`);
  }

  static connection(status) {
    const prefix = chalk.cyan(`[${this.timestamp()}]`);
    const colors = {
      connected: chalk.green,
      disconnected: chalk.red,
      connecting: chalk.yellow,
      reconnecting: chalk.yellow,
    };
    const color = colors[status] || chalk.white;
    console.log(`${prefix} ${color('🔌')} ${color(status.toUpperCase())}`);
  }

  static banner() {
    console.clear();
    const art = chalk.cyan(`
╔═══════════════════════════════════════════════╗
║      🌫️ RAM BOT — TELEGRAM EDITION 🌫️        ║
║         © CORVO DEV - Version ${config.version}          ║
╚═══════════════════════════════════════════════╝
    `);
    console.log(art);
  }

  static startInfo(botInfo) {
    this.banner();
    console.log(chalk.cyan(`📅 Data: ${this.date()}`));
    console.log(chalk.cyan(`⏰ Hora: ${this.timestamp()}`));
    console.log('');
    this.success(`Bot: ${chalk.white(botInfo.username || 'Desconhecido')}`);
    this.success(`ID: ${chalk.white(botInfo.id)}`);
    this.success(`Nome: ${chalk.white(botInfo.first_name || 'RamBot')}`);
    if (config.ownerId) {
      this.success(`Dono: ${chalk.white(config.ownerId)}`);
    }
    console.log('');
    this.info(`${chalk.yellow('Aguardando mensagens...')}`);
  }
}

module.exports = Logger;
