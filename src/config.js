/**
 * ⚙️ RAM TELEGRAM - CONFIGURAÇÃO
 * Baseado no Ram-MD WhatsApp Bot
 */

require('dotenv').config();

const config = {
  // Bot
  botToken: process.env.BOT_TOKEN || '',
  botName: process.env.BOT_NAME || 'RamBot',
  prefix: process.env.PREFIX || '/',
  ownerId: Number(process.env.OWNER_ID) || 0,
  ownerName: process.env.OWNER_NAME || 'CORVO DEV',

  // Canais
  channelId: process.env.CHANNEL_ID || '',
  groupId: process.env.GROUP_ID || '',

  // Links
  channelLink: process.env.CHANNEL_LINK || '',
  groupLink: process.env.GROUP_LINK || '',

  // Sistema
  version: '1.0.0',
  timezone: 'America/Sao_Paulo',

  // Google Gemini (NSFW detection / AI)
  geminiKey: process.env.GEMINI_API_KEY || '',

  // MongoDB (opcional - se quiser usar no futuro)
  mongodbUri: process.env.MONGODB_URI || '',

  // Cooldowns (em ms)
  cooldowns: {
    command: 3000,
    fight: 60000,    // 1min
  },

  // RPG
  rpg: {
    maxInventory: 20,
    startGold: 100,
    classes: {
      Guerreiro: { hpMax: 120, manaMax: 40, forca: 12, defesa: 7, agilidade: 4, magia: 2, skill: 'Golpe Pesado' },
      Assassino: { hpMax: 95, manaMax: 45, forca: 10, defesa: 4, agilidade: 11, magia: 3, skill: 'Corte Sombrio' },
      Mago: { hpMax: 85, manaMax: 95, forca: 4, defesa: 3, agilidade: 5, magia: 13, skill: 'Bola de Mana' },
      Arqueiro: { hpMax: 100, manaMax: 55, forca: 9, defesa: 5, agilidade: 9, magia: 4, skill: 'Flecha Crítica' },
      'Caçador das Sombras (Raro)': { hpMax: 130, manaMax: 80, forca: 13, defesa: 8, agilidade: 10, magia: 10, skill: 'Domínio das Sombras' },
    },
    monsters: [
      { nome: 'Goblin Sombrio', hp: 85, atk: 12, def: 4, exp: 35, gold: 60 },
      { nome: 'Lobo de Presas', hp: 95, atk: 14, def: 5, exp: 40, gold: 70 },
      { nome: 'Esqueleto Guerreiro', hp: 110, atk: 16, def: 7, exp: 55, gold: 90 },
      { nome: 'Orc Berserker', hp: 140, atk: 20, def: 8, exp: 75, gold: 120 },
    ],
    dungeonRanks: {
      D: { stages: 3, bonusGold: 120, bonusExp: 70, mult: 1.0 },
      C: { stages: 4, bonusGold: 200, bonusExp: 120, mult: 1.25 },
      B: { stages: 5, bonusGold: 350, bonusExp: 220, mult: 1.55 },
      A: { stages: 6, bonusGold: 600, bonusExp: 420, mult: 1.85 },
      S: { stages: 7, bonusGold: 1000, bonusExp: 900, mult: 2.3 },
    },
    shop: [
      { id: 'pocao_hp', nome: 'Poção de Vida', tipo: 'consumivel', preco: 120, desc: '+60 HP' },
      { id: 'pocao_mana', nome: 'Poção de Mana', tipo: 'consumivel', preco: 120, desc: '+50 Mana' },
      { id: 'espada_d', nome: 'Espada Rank D', tipo: 'arma', preco: 300, forca: 6, desc: '+6 Força' },
      { id: 'arco_d', nome: 'Arco Rank D', tipo: 'arma', preco: 300, agilidade: 6, desc: '+6 Agilidade' },
      { id: 'cajado_d', nome: 'Cajado Rank D', tipo: 'arma', preco: 300, magia: 6, desc: '+6 Magia' },
      { id: 'armadura_d', nome: 'Armadura Rank D', tipo: 'armadura', preco: 320, defesa: 6, desc: '+6 Defesa' },
      { id: 'espada_c', nome: 'Espada Rank C', tipo: 'arma', preco: 700, forca: 12, desc: '+12 Força' },
      { id: 'armadura_c', nome: 'Armadura Rank C', tipo: 'armadura', preco: 750, defesa: 12, desc: '+12 Defesa' },
    ],
  },

  // Leveling
  leveling: {
    xpPerMessage: 5,
    xpCooldown: 60000, // 1 minuto por mensagem
    levelMultiplier: 40, // XP necessário = 40 * level
  },
};

module.exports = config;
