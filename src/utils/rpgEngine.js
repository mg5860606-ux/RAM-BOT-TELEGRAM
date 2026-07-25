/**
 * ⚔️ RAM TELEGRAM - RPG ENGINE
 * Sistema de RPG completo baseado no Ram.js
 */

const config = require('../config');
const { loadJSON, saveJSON, getRandom } = require('./helpers');

class RPGEngine {
  constructor() {
    this.playersPath = 'src/data/rpg/players.json';
    this.guildsPath = 'src/data/rpg/guilds.json';
  }

  // ========== PLAYERS ==========

  _loadPlayers() {
    return loadJSON(this.playersPath, {});
  }

  _savePlayers(data) {
    return saveJSON(this.playersPath, data);
  }

  _loadGuilds() {
    return loadJSON(this.guildsPath, {});
  }

  _saveGuilds(data) {
    return saveJSON(this.guildsPath, data);
  }

  _getPlayer(userId) {
    const players = this._loadPlayers();
    if (!players[userId]) return null;
    return players[userId];
  }

  _createDefaultPlayer(userId, nome, classe) {
    const classData = config.rpg.classes[classe];
    if (!classData) return null;

    return {
      id: userId,
      nome,
      classe,
      level: 1,
      exp: 0,
      ouro: config.rpg.startGold,
      hp: classData.hpMax,
      hpMax: classData.hpMax,
      mana: classData.manaMax,
      manaMax: classData.manaMax,
      forca: classData.forca,
      defesa: classData.defesa,
      agilidade: classData.agilidade,
      magia: classData.magia,
      skill: classData.skill,
      inventario: [],
      equip: { arma: null, armadura: null },
      guilda: null,
      kills: 0,
      deaths: 0,
      dungeonAtual: null,
      pveTurno: null,
      pvpBatalha: null,
      createdAt: Date.now(),
      lastFight: 0,
    };
  }

  /**
   * Registrar novo jogador
   */
  register(userId, nome, classe) {
    const players = this._loadPlayers();
    if (players[userId]) return { success: false, msg: 'Você já está registrado!' };

    const player = this._createDefaultPlayer(userId, nome, classe);
    if (!player) return { success: false, msg: 'Classe inválida!' };

    players[userId] = player;
    this._savePlayers(players);
    return {
      success: true,
      msg: `✅ Registrado como *${classe}*!`,
      player,
    };
  }

  /**
   * Verificar se está registrado
   */
  isRegistered(userId) {
    return !!this._getPlayer(userId);
  }

  /**
   * Obter perfil do jogador
   */
  getProfile(userId) {
    const p = this._getPlayer(userId);
    if (!p) return null;

    const expNeeded = this._expNeeded(p.level);
    const expProgress = Math.floor((p.exp / expNeeded) * 100);

    return {
      ...p,
      expNeeded,
      expProgress,
      classeEmoji: this._getClassEmoji(p.classe),
      poderTotal: this._calcPoder(p),
    };
  }

  _getClassEmoji(classe) {
    const emojis = {
      Guerreiro: '⚔️',
      Assassino: '🗡️',
      Mago: '🔮',
      Arqueiro: '🏹',
      'Caçador das Sombras (Raro)': '🌑',
    };
    return emojis[classe] || '❓';
  }

  _calcPoder(p) {
    const atk = p.forca || 0;
    const def = p.defesa || 0;
    const agi = p.agilidade || 0;
    const mag = p.magia || 0;
    return atk + def + agi + mag;
  }

  _expNeeded(level) {
    return 80 + level * 40;
  }

  /**
   * Adicionar EXP
   */
  addExp(userId, amount) {
    const players = this._loadPlayers();
    const p = players[userId];
    if (!p) return { success: false, msg: 'Não registrado.' };

    p.exp += amount;
    let leveledUp = false;

    while (p.exp >= this._expNeeded(p.level)) {
      p.exp -= this._expNeeded(p.level);
      p.level += 1;
      leveledUp = true;

      // Atributos por level
      p.hpMax += 15;
      p.manaMax += 8;
      p.forca += 2;
      p.defesa += 1;
      p.agilidade += 1;
      p.magia += 1;

      // Cura no level up
      p.hp = Math.min(p.hpMax, (p.hp || p.hpMax) + 30);
      p.mana = Math.min(p.manaMax, (p.mana || p.manaMax) + 15);
    }

    players[userId] = p;
    this._savePlayers(players);

    return {
      success: true,
      expGained: amount,
      leveledUp,
      currentExp: p.exp,
      expNeeded: this._expNeeded(p.level),
      level: p.level,
      player: p,
    };
  }

  /**
   * Adicionar ouro
   */
  addGold(userId, amount) {
    const players = this._loadPlayers();
    const p = players[userId];
    if (!p) return false;

    p.ouro = Math.max(0, (p.ouro || 0) + amount);
    players[userId] = p;
    this._savePlayers(players);
    return p.ouro;
  }

  /**
   * Pegar monstro aleatório
   */
  getMonster(mult = 1.0) {
    const monsters = config.rpg.monsters;
    const base = monsters[Math.floor(Math.random() * monsters.length)];
    return {
      nome: base.nome,
      hp: Math.floor(base.hp * mult),
      hpMax: Math.floor(base.hp * mult),
      atk: Math.floor(base.atk * mult),
      def: Math.floor(base.def * mult),
      exp: Math.floor(base.exp * mult),
      gold: Math.floor(base.gold * mult),
    };
  }

  /**
   * Calcular dano
   */
  calcDamage(atk, def) {
    const raw = atk - Math.floor(def * 0.6);
    return Math.max(1, raw + Math.floor(Math.random() * 6));
  }

  /**
   * Atacar monstro (PVE)
   */
  pveAttack(userId) {
    const now = Date.now();
    if (now - (global.rpg?.lastFight?.[userId] || 0) < config.cooldowns.fight) {
      return { success: false, msg: '⏳ Aguarde para batalhar novamente!' };
    }

    const p = this._getPlayer(userId);
    if (!p) return { success: false, msg: '❌ Registre-se primeiro com /rpg registrar' };

    if (p.hp <= 0) return { success: false, msg: '💀 Você está morto! Espere ser curado ou use poção.' };

    const monstro = this.getMonster();
    let monsterHp = monstro.hp;
    let playerHp = p.hp;

    // Calcular ataque do jogador
    const playerAtk = this._playerAtk(p);
    const playerDef = this._playerDef(p);

    // Turnos de batalha
    let log = [];
    let turno = 0;
    const maxTurnos = 15;

    while (playerHp > 0 && monsterHp > 0 && turno < maxTurnos) {
      turno++;

      // Jogador ataca
      const dmg = this.calcDamage(playerAtk, monstro.def);
      monsterHp = Math.max(0, monsterHp - dmg);
      log.push(`🎯 Turno ${turno}: Você causou *${dmg}* de dano!`);

      if (monsterHp <= 0) break;

      // Monstro ataca
      const mdmg = this.calcDamage(monstro.atk, playerDef);
      playerHp = Math.max(0, playerHp - mdmg);
      log.push(`💥 O ${monstro.nome} causou *${mdmg}* de dano em você!`);
    }

    // Resultado
    if (monsterHp <= 0) {
      // Vitória
      const expGanha = monstro.exp + getRandom(0, 10);
      const goldGanha = monstro.gold + getRandom(0, 20);

      p.hp = playerHp;
      this.addExp(userId, expGanha);
      this.addGold(userId, goldGanha);
      p.kills = (p.kills || 0) + 1;

      if (!global.rpg) global.rpg = {};
      if (!global.rpg.lastFight) global.rpg.lastFight = {};
      global.rpg.lastFight[userId] = now;

      const players = this._loadPlayers();
      players[userId] = p;
      this._savePlayers(players);

      return {
        success: true,
        vitoria: true,
        monstro: monstro.nome,
        log,
        turnos: turno,
        expGanha,
        goldGanha,
        playerHp,
        playerHpMax: p.hpMax,
      };
    } else {
      // Derrota
      p.hp = Math.max(1, Math.floor(playerHp * 0.3)); // Fica com 30% de HP
      p.deaths = (p.deaths || 0) + 1;

      if (!global.rpg) global.rpg = {};
      if (!global.rpg.lastFight) global.rpg.lastFight = {};
      global.rpg.lastFight[userId] = now;

      const players = this._loadPlayers();
      players[userId] = p;
      this._savePlayers(players);

      return {
        success: true,
        vitoria: false,
        monstro: monstro.nome,
        log,
        turnos: turno,
        playerHp: p.hp,
        playerHpMax: p.hpMax,
      };
    }
  }

  _playerAtk(p) {
    let a = p.forca || 0;
    if (p.equip?.arma?.forca) a += p.equip.arma.forca;
    if (p.equip?.arma?.agilidade) a += Math.floor(p.equip.arma.agilidade * 0.5);
    if (p.equip?.arma?.magia) a += Math.floor(p.equip.arma.magia * 0.4);
    return Math.max(1, a);
  }

  _playerDef(p) {
    let d = p.defesa || 0;
    if (p.equip?.armadura?.defesa) d += p.equip.armadura.defesa;
    return Math.max(0, d);
  }

  /**
   * Inventário
   */
  getInventory(userId) {
    const p = this._getPlayer(userId);
    if (!p) return null;
    return {
      inventario: p.inventario || [],
      equip: p.equip || { arma: null, armadura: null },
      slots: config.rpg.maxInventory,
    };
  }

  /**
   * Comprar item da loja
   */
  buyItem(userId, itemId) {
    const p = this._getPlayer(userId);
    if (!p) return { success: false, msg: '❌ Registre-se primeiro!' };

    const item = config.rpg.shop.find(i => i.id === itemId);
    if (!item) return { success: false, msg: '❌ Item não encontrado na loja!' };

    if (p.ouro < item.preco) return { success: false, msg: `❌ Você precisa de *${item.preco}🪙* ouro!` };

    if ((p.inventario || []).length >= config.rpg.maxInventory) {
      return { success: false, msg: '❌ Inventário cheio!' };
    }

    p.ouro -= item.preco;
    if (!p.inventario) p.inventario = [];
    p.inventario.push({ id: item.id, nome: item.nome, tipo: item.tipo, ...item });

    const players = this._loadPlayers();
    players[userId] = p;
    this._savePlayers(players);

    return { success: true, msg: `✅ Comprou *${item.nome}* por *${item.preco}🪙*`, item };
  }

  /**
   * Equipar item
   */
  equipItem(userId, itemId) {
    const players = this._loadPlayers();
    const p = players[userId];
    if (!p) return { success: false, msg: '❌ Registre-se primeiro!' };

    const inv = p.inventario || [];
    const item = inv.find(i => i.id === itemId);
    if (!item) return { success: false, msg: '❌ Item não encontrado!' };

    if (!item.tipo || (item.tipo !== 'arma' && item.tipo !== 'armadura')) {
      return { success: false, msg: '❌ Só é possível equipar armas e armaduras!' };
    }

    if (!p.equip) p.equip = { arma: null, armadura: null };

    if (item.tipo === 'arma') p.equip.arma = { id: item.id, nome: item.nome, forca: item.forca || 0, agilidade: item.agilidade || 0, magia: item.magia || 0 };
    else if (item.tipo === 'armadura') p.equip.armadura = { id: item.id, nome: item.nome, defesa: item.defesa || 0 };

    players[userId] = p;
    this._savePlayers(players);

    return { success: true, msg: `✅ Equipou *${item.nome}*` };
  }

  /**
   * Usar item consumível
   */
  useItem(userId, itemId) {
    const players = this._loadPlayers();
    const p = players[userId];
    if (!p) return { success: false, msg: '❌ Registre-se primeiro!' };

    const inv = p.inventario || [];
    const idx = inv.findIndex(i => i.id === itemId);
    if (idx === -1) return { success: false, msg: '❌ Item não encontrado!' };

    const item = inv[idx];

    if (item.id === 'pocao_hp') {
      p.hp = Math.min(p.hpMax, (p.hp || 0) + 60);
    } else if (item.id === 'pocao_mana') {
      p.mana = Math.min(p.manaMax, (p.mana || 0) + 50);
    } else {
      return { success: false, msg: '❌ Este item não é consumível!' };
    }

    inv.splice(idx, 1);
    p.inventario = inv;
    players[userId] = p;
    this._savePlayers(players);

    return { success: true, msg: `✅ Usou *${item.nome}*!` };
  }

  /**
   * Curar jogador (por admin ou sistema)
   */
  healPlayer(userId) {
    const players = this._loadPlayers();
    const p = players[userId];
    if (!p) return { success: false, msg: '❌ Não registrado!' };

    p.hp = p.hpMax;
    p.mana = p.manaMax;

    players[userId] = p;
    this._savePlayers(players);

    return { success: true, msg: '✅ Totalmente curado!' };
  }

  // ========== GUILDAS ==========

  createGuild(name, leaderId) {
    const guilds = this._loadGuilds();
    if (guilds[name]) return { success: false, msg: '❌ Já existe uma guilda com esse nome!' };

    const p = this._getPlayer(leaderId);
    if (!p) return { success: false, msg: '❌ Registre-se primeiro!' };
    if (p.guilda) return { success: false, msg: '❌ Você já está em uma guilda!' };

    guilds[name] = {
      nome: name,
      lider: leaderId,
      membros: [leaderId],
      level: 1,
      exp: 0,
      ouro: 0,
      createdAt: Date.now(),
    };

    this._saveGuilds(guilds);

    const players = this._loadPlayers();
    players[leaderId].guilda = name;
    this._savePlayers(players);

    return { success: true, msg: `✅ Guilda *${name}* criada com sucesso!` };
  }

  joinGuild(name, userId) {
    const guilds = this._loadGuilds();
    const g = guilds[name];
    if (!g) return { success: false, msg: '❌ Guilda não encontrada!' };

    const p = this._getPlayer(userId);
    if (!p) return { success: false, msg: '❌ Registre-se primeiro!' };
    if (p.guilda) return { success: false, msg: '❌ Você já está em uma guilda!' };

    g.membros.push(userId);
    guilds[name] = g;
    this._saveGuilds(guilds);

    const players = this._loadPlayers();
    players[userId].guilda = name;
    this._savePlayers(players);

    return { success: true, msg: `✅ Entrou na guilda *${name}*!` };
  }

  leaveGuild(userId) {
    const p = this._getPlayer(userId);
    if (!p) return { success: false, msg: '❌ Registre-se primeiro!' };
    if (!p.guilda) return { success: false, msg: '❌ Você não está em nenhuma guilda!' };

    const guilds = this._loadGuilds();
    const g = guilds[p.guilda];
    if (!g) return { success: false, msg: '❌ Guilda não encontrada!' };

    if (g.lider === userId) {
      // Líder saindo → guilda é desfeita
      for (const mem of g.membros) {
        const players = this._loadPlayers();
        if (players[mem]) {
          players[mem].guilda = null;
          this._savePlayers(players);
        }
      }
      delete guilds[p.guilda];
      this._saveGuilds(guilds);
      return { success: true, msg: '⚔️ Você era líder. A guilda foi desfeita.' };
    }

    g.membros = g.membros.filter(x => x !== userId);
    guilds[p.guilda] = g;
    this._saveGuilds(guilds);

    const players = this._loadPlayers();
    players[userId].guilda = null;
    this._savePlayers(players);

    return { success: true, msg: '✅ Você saiu da guilda.' };
  }

  getGuildInfo(name) {
    const guilds = this._loadGuilds();
    return guilds[name] || null;
  }

  listGuilds() {
    const guilds = this._loadGuilds();
    return Object.values(guilds)
      .sort((a, b) => b.membros.length - a.membros.length)
      .map(g => ({
        nome: g.nome,
        lider: g.lider,
        membros: g.membros.length,
        level: g.level,
      }));
  }
}

module.exports = new RPGEngine();
