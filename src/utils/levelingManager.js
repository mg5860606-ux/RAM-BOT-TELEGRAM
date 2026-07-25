/**
 * ⬆️ RAM TELEGRAM - SISTEMA DE LEVELING
 * Gerenciamento de XP e níveis dos usuários
 */

const config = require('../config');
const { loadJSON, saveJSON, formatNumber } = require('./helpers');

class LevelingManager {
  constructor() {
    this.dataPath = 'src/data/users.json';
  }

  /**
   * Carrega dados dos usuários
   */
  _load() {
    return loadJSON(this.dataPath, {});
  }

  /**
   * Salva dados dos usuários
   */
  _save(data) {
    return saveJSON(this.dataPath, data);
  }

  /**
   * Obtém dados de um usuário, criando se não existir
   */
  _getUser(userId) {
    const data = this._load();
    if (!data[userId]) {
      data[userId] = this._createDefaultUser(userId);
      this._save(data);
    }
    return data[userId];
  }

  /**
   * Salva alterações de um usuário específico
   */
  _saveUser(userId, userData) {
    const data = this._load();
    data[userId] = userData;
    return this._save(data);
  }

  /**
   * Cria usuário padrão
   */
  _createDefaultUser(userId) {
    return {
      id: userId,
      nome: '',
      xp: 0,
      level: 1,
      coins: 0,
      bank: 0,
      lastXpTime: 0,
      lastDaily: 0,
      lastWork: 0,
      lastMine: 0,
      mensagens: 0,
      comandos: 0,
      reputacao: 0,
      joinedAt: Date.now(),
      dailyStreak: 0,
      badge: '🌱',
    };
  }

  /**
   * Calcula XP necessário para subir de nível
   */
  _xpNeeded(level) {
    return config.leveling.levelMultiplier * level * level;
  }

  /**
   * Adiciona XP ao usuário
   */
  addXp(userId, amount = config.leveling.xpPerMessage) {
    const user = this._getUser(userId);
    const now = Date.now();

    // Cooldown de XP
    if (now - user.lastXpTime < config.leveling.xpCooldown) {
      return { xpGained: 0, leveledUp: false, currentXp: user.xp, level: user.level };
    }

    user.xp += amount;
    user.lastXpTime = now;
    user.mensagens += 1;

    let leveledUp = false;

    // Verificar se subiu de nível
    while (user.xp >= this._xpNeeded(user.level)) {
      user.xp -= this._xpNeeded(user.level);
      user.level += 1;
      leveledUp = true;

      // Bônus por level up
      const bonus = user.level * 50;
      user.coins += bonus;

      // Atualizar badge
      user.badge = this._getBadge(user.level);
    }

    this._saveUser(userId, user);

    return {
      xpGained: amount,
      leveledUp,
      currentXp: user.xp,
      xpNeeded: this._xpNeeded(user.level),
      level: user.level,
    };
  }

  /**
   * Retorna badge baseado no nível
   */
  _getBadge(level) {
    if (level >= 100) return '👑';
    if (level >= 75) return '💎';
    if (level >= 50) return '🌟';
    if (level >= 30) return '⭐';
    if (level >= 20) return '🔥';
    if (level >= 10) return '💫';
    if (level >= 5) return '🌱';
    return '🪴';
  }

  /**
   * Obtém perfil completo do usuário
   */
  getProfile(userId) {
    const user = this._getUser(userId);
    const xpNeeded = this._xpNeeded(user.level);
    const xpProgress = Math.floor((user.xp / xpNeeded) * 100);
    const totalXp = user.xp + (user.level > 1 ? this._xpNeeded(user.level - 1) : 0);

    return {
      ...user,
      xpNeeded,
      xpProgress,
      totalXp,
      badge: this._getBadge(user.level),
    };
  }

  /**
   * Adiciona coins ao usuário
   */
  addCoins(userId, amount) {
    const user = this._getUser(userId);
    user.coins += amount;
    if (user.coins < 0) user.coins = 0;
    this._saveUser(userId, user);
    return user.coins;
  }

  /**
   * Remove coins do usuário
   */
  removeCoins(userId, amount) {
    return this.addCoins(userId, -amount);
  }

  /**
   * Adiciona coins ao banco
   */
  addBank(userId, amount) {
    const user = this._getUser(userId);
    const valor = Math.min(amount, user.coins);
    user.coins -= valor;
    user.bank += valor;
    this._saveUser(userId, user);
    return { coins: user.coins, bank: user.bank };
  }

  /**
   * Saca coins do banco
   */
  withdrawBank(userId, amount) {
    const user = this._getUser(userId);
    const valor = Math.min(amount, user.bank);
    user.bank -= valor;
    user.coins += valor;
    this._saveUser(userId, user);
    return { coins: user.coins, bank: user.bank };
  }

  /**
   * Verifica e processa daily
   */
  claimDaily(userId) {
    const user = this._getUser(userId);
    const now = Date.now();
    const oneDay = config.cooldowns.daily;

    if (now - user.lastDaily < oneDay) {
      const remaining = oneDay - (now - user.lastDaily);
      return { success: false, remaining };
    }

    // Verificar streak
    if (user.lastDaily && now - user.lastDaily < oneDay * 2) {
      user.dailyStreak += 1;
    } else {
      user.dailyStreak = 1;
    }

    // Bônus baseado no streak
    const streakBonus = Math.min(user.dailyStreak, 7) * 50;
    const baseReward = 200 + (user.level * 10);
    const totalReward = baseReward + streakBonus;

    user.coins += totalReward;
    user.lastDaily = now;

    this._saveUser(userId, user);

    return {
      success: true,
      reward: totalReward,
      streak: user.dailyStreak,
      streakBonus,
      baseReward,
    };
  }

  /**
   * Processa comando de trabalho
   */
  work(userId) {
    const user = this._getUser(userId);
    const now = Date.now();
    const oneHour = config.cooldowns.work;

    if (now - user.lastWork < oneHour) {
      const remaining = oneHour - (now - user.lastWork);
      return { success: false, remaining };
    }

    const jobs = [
      { nome: 'Programador', pagamento: 300 },
      { nome: 'Médico', pagamento: 350 },
      { nome: 'Professor', pagamento: 200 },
      { nome: 'Motorista', pagamento: 250 },
      { nome: 'Garçom', pagamento: 150 },
      { nome: 'Segurança', pagamento: 180 },
      { nome: 'Vendedor', pagamento: 220 },
      { nome: 'Designer', pagamento: 280 },
    ];
    const job = jobs[Math.floor(Math.random() * jobs.length)];
    const bonus = Math.floor(Math.random() * 50);
    const total = job.pagamento + bonus;

    user.coins += total;
    user.lastWork = now;

    this._saveUser(userId, user);

    return {
      success: true,
      job: job.nome,
      salary: job.pagamento,
      bonus,
      total,
    };
  }

  /**
   * Processa comando de mineração
   */
  mine(userId) {
    const user = this._getUser(userId);
    const now = Date.now();
    const fiveMin = config.cooldowns.mine;

    if (now - user.lastMine < fiveMin) {
      const remaining = fiveMin - (now - user.lastMine);
      return { success: false, remaining };
    }

    const ores = [
      { nome: '⚪ Pedra', valor: 10, chance: 40 },
      { nome: '🟤 Ferro', valor: 30, chance: 25 },
      { nome: '🟡 Ouro', valor: 80, chance: 15 },
      { nome: '💎 Diamante', valor: 150, chance: 10 },
      { nome: '🔮 Rubi', valor: 300, chance: 5 },
      { nome: '🌟 Esmeralda', valor: 500, chance: 3 },
    ];

    // Sorteio baseado em chance
    let random = Math.floor(Math.random() * 100) + 1;
    let cumulative = 0;
    let mined = { nome: '⚪ Pedra', valor: 10 };

    for (const ore of ores) {
      cumulative += ore.chance;
      if (random <= cumulative) {
        mined = ore;
        break;
      }
    }

    // Raridade extra (5% chance de drop duplo)
    const quantity = Math.random() < 0.05 ? 2 : 1;
    const totalValue = mined.valor * quantity;

    user.coins += totalValue;
    user.lastMine = now;

    this._saveUser(userId, user);

    return {
      success: true,
      ore: mined.nome,
      valor: mined.valor,
      quantity,
      total: totalValue,
    };
  }

  /**
   * Obtém ranking dos usuários
   */
  getRanking(tipo = 'level', limit = 10) {
    const data = this._load();
    const users = Object.values(data);

    const sorted = users.sort((a, b) => {
      if (tipo === 'level') return b.level - a.level || b.xp - a.xp;
      if (tipo === 'coins') return b.coins - a.coins;
      if (tipo === 'bank') return b.bank - a.bank;
      if (tipo === 'reputacao') return b.reputacao - a.reputacao;
      if (tipo === 'mensagens') return b.mensagens - a.mensagens;
      return b.level - a.level;
    });

    return sorted.slice(0, limit).map((user, index) => ({
      rank: index + 1,
      id: user.id,
      nome: user.nome || 'Desconhecido',
      level: user.level,
      badge: this._getBadge(user.level),
      coins: user.coins,
      bank: user.bank,
      mensagens: user.mensagens,
      reputacao: user.reputacao,
    }));
  }

  /**
   * Incrementa contagem de comandos
   */
  addCommand(userId) {
    const user = this._getUser(userId);
    user.comandos += 1;
    this._saveUser(userId, user);
  }

  /**
   * Dá reputação para um usuário
   */
  addReputation(userId, targetId) {
    const data = this._load();
    if (!data[targetId]) {
      data[targetId] = this._createDefaultUser(targetId);
    }
    data[targetId].reputacao += 1;
    this._save(data);
    return data[targetId].reputacao;
  }
}

module.exports = new LevelingManager();
