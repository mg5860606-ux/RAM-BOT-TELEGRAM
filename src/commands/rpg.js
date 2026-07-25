/**
 * ⚔️ RAM TELEGRAM - COMANDOS RPG
 * Sistema de RPG completo com botões inline do Telegram
 */

const { Markup } = require('telegraf');
const rpgEngine = require('../utils/rpgEngine');
const config = require('../config');
const { formatNumber } = require('../utils/helpers');
const { createProgressBar } = require('./leveling');

/**
 * Handler principal do /rpg
 */
async function rpgHandler(ctx) {
  const args = ctx.message.text.split(' ');
  const subCommand = args[1]?.toLowerCase();

  if (!subCommand) {
    // Menu principal do RPG com botões inline
    const userId = ctx.from.id.toString();
    const registered = rpgEngine.isRegistered(userId);

    let text;
    if (registered) {
      const profile = rpgEngine.getProfile(userId);
      text = `
╔══════════════════╗
║   ⚔️ *RPG - SOLO LEVELING* ⚔️ ║
╚══════════════════╝

${profile.classeEmoji} *${profile.nome}* — ${profile.classe}
📊 Nível: *${profile.level}* | 🪙 ${formatNumber(profile.ouro)}
❤️ ${profile.hp}/${profile.hpMax} | 💙 ${profile.mana}/${profile.manaMax}
      `;
    } else {
      text = `
╔══════════════════╗
║   ⚔️ *RPG - SOLO LEVELING* ⚔️ ║
╚══════════════════╝

❌ *Você não está registrado!*
Registre-se para começar sua jornada.
      `;
    }

    const keyboard = Markup.inlineKeyboard([
      [
        Markup.button.callback('⚔️ PVE', 'rpg_pve'),
        Markup.button.callback('📊 Perfil', 'rpg_perfil'),
      ],
      [
        Markup.button.callback('🏪 Loja', 'rpg_loja'),
        Markup.button.callback('📦 Inventário', 'rpg_inventario'),
      ],
      [
        Markup.button.callback('🏰 Guildas', 'rpg_guildas'),
        Markup.button.callback('💚 Curar', 'rpg_curar'),
      ],
    ]);

    // Se não registrado, botão de registro
    if (!registered) {
      keyboard.reply_markup.inline_keyboard.unshift([
        Markup.button.callback('📝 Registrar', 'rpg_registrar'),
      ]);
    }

    await ctx.replyWithMarkdown(text, keyboard);
    return;
  }

  // Rotear subcomandos
  switch (subCommand) {
    case 'registrar':
    case 'register':
      return registrarHandler(ctx, args.slice(2));
    case 'perfil':
    case 'profile':
      return rpgPerfilHandler(ctx);
    case 'curar':
    case 'heal':
      return curarHandler(ctx);
    case 'pve':
    case 'batalhar':
    case 'lutar':
      return pveHandler(ctx);
    case 'loja':
    case 'shop':
      return lojaHandler(ctx);
    case 'comprar':
    case 'buy':
      return comprarHandler(ctx, args[2]);
    case 'inventario':
    case 'inv':
    case 'inventory':
      return inventarioHandler(ctx);
    case 'equipar':
    case 'equip':
      return equiparHandler(ctx, args[2]);
    case 'usar':
    case 'use':
      return usarHandler(ctx, args[2]);
    case 'guilda':
    case 'guild':
      return guildaHandler(ctx, args.slice(2));
    case 'guildas':
      return guildasListHandler(ctx);
    default:
      ctx.reply(`❌ Subcomando desconhecido: ${subCommand}\nUse /rpg para ver os comandos disponíveis.`);
  }
}

/**
 * Registrar novo personagem - com botões de classe
 */
async function registrarHandler(ctx, args) {
  const userId = ctx.from.id.toString();

  if (rpgEngine.isRegistered(userId)) {
    return ctx.reply('❌ Você já está registrado no RPG!');
  }

  const nome = args[0] || ctx.from.first_name;

  if (!args[0] || !args[1]) {
    // Mostrar classes com botões inline
    const text = `
📝 *REGISTRO RPG*

👤 Nome: *${nome}*
⚔️ Escolha sua classe:
    `;

    const keyboard = Markup.inlineKeyboard([
      [
        Markup.button.callback('⚔️ Guerreiro', `rpg_classe_${nome}_Guerreiro`),
        Markup.button.callback('🗡️ Assassino', `rpg_classe_${nome}_Assassino`),
      ],
      [
        Markup.button.callback('🔮 Mago', `rpg_classe_${nome}_Mago`),
        Markup.button.callback('🏹 Arqueiro', `rpg_classe_${nome}_Arqueiro`),
      ],
      [
        Markup.button.callback('👑 Caçador das Sombras', `rpg_classe_${nome}_Caçador das Sombras (Raro)`),
      ],
    ]);

    return ctx.replyWithMarkdown(text, keyboard);
  }

  // Se veio com nome e classe direto nos args
  const classe = args.slice(1).join(' ');
  const classesValidas = Object.keys(config.rpg.classes);
  const classeEncontrada = classesValidas.find(c => c.toLowerCase().includes(classe.toLowerCase()));

  if (!classeEncontrada) {
    return ctx.replyWithMarkdown(`❌ *Classe inválida!*\n\nUse: /rpg registrar ${nome} <classe>\n\nClasses: ${classesValidas.join(', ')}`);
  }

  const result = rpgEngine.register(userId, nome, classeEncontrada);

  if (result.success) {
    const classData = config.rpg.classes[classeEncontrada];
    await ctx.replyWithMarkdown(`
✅ *REGISTRADO COM SUCESSO!*

⚔️ *${nome}*
👤 Classe: *${classeEncontrada}*
💪 Força: ${classData.forca}
🛡️ Defesa: ${classData.defesa}
⚡ Agilidade: ${classData.agilidade}
🔮 Magia: ${classData.magia}
🎯 Skill: ${classData.skill}
🪙 Ouro inicial: ${config.rpg.startGold}

Use /rpg pve para batalhar contra monstros!
    `);
  } else {
    await ctx.reply(`❌ ${result.msg}`);
  }
}

/**
 * Perfil RPG
 */
async function rpgPerfilHandler(ctx) {
  const userId = ctx.from.id.toString();
  const profile = rpgEngine.getProfile(userId);

  if (!profile) {
    return ctx.reply('❌ Você não está registrado no RPG!\nUse /rpg registrar <nome> <classe>');
  }

  const expBar = createProgressBar(profile.expProgress);

  const equipStr = profile.equip?.arma
    ? `⚔️ ${profile.equip.arma.nome}`
    : '⚔️ Nenhuma';
  const armaduraStr = profile.equip?.armadura
    ? `🛡️ ${profile.equip.armadura.nome}`
    : '🛡️ Nenhuma';

  const text = `
╔══════════════════╗
║   ⚔️ *PERFIL RPG* ⚔️  ║
╚══════════════════╝

${profile.classeEmoji} *${profile.nome}*
👤 Classe: *${profile.classe}*
📊 Nível: *${profile.level}*
⚡ EXP: \`${profile.exp} / ${profile.expNeeded}\`
${expBar} *${profile.expProgress}%*

❤️ HP: \`${profile.hp}/${profile.hpMax}\`
💙 Mana: \`${profile.mana}/${profile.manaMax}\`

💪 Força: ${profile.forca}
🛡️ Defesa: ${profile.defesa}
⚡ Agilidade: ${profile.agilidade}
🔮 Magia: ${profile.magia}
🎯 Poder: ${profile.poderTotal}

*Equip:* ${equipStr} | ${armaduraStr}
🪙 Ouro: \`${formatNumber(profile.ouro)}\`
🏰 Guilda: ${profile.guilda || 'Nenhuma'}
⚔️ Kills: ${profile.kills || 0} | 💀 Deaths: ${profile.deaths || 0}
  `;

  const keyboard = Markup.inlineKeyboard([
    [
      Markup.button.callback('⚔️ PVE', 'rpg_pve'),
      Markup.button.callback('💚 Curar', 'rpg_curar'),
    ],
    [Markup.button.callback('🔙 Voltar RPG', 'rpg_voltar')],
  ]);

  await ctx.replyWithMarkdown(text, keyboard);
}

/**
 * Curar personagem
 */
async function curarHandler(ctx) {
  const userId = ctx.from.id.toString();
  const result = rpgEngine.healPlayer(userId);

  if (result.success) {
    const keyboard = Markup.inlineKeyboard([
      [Markup.button.callback('⚔️ Batalhar PVE', 'rpg_pve')],
    ]);
    await ctx.replyWithMarkdown('💚 *Curado!* Sua vida e mana foram restauradas!', keyboard);
  } else {
    await ctx.reply(`❌ ${result.msg}`);
  }
}

/**
 * Batalha PVE com botões de ação
 */
async function pveHandler(ctx) {
  const userId = ctx.from.id.toString();

  if (!rpgEngine.isRegistered(userId)) {
    return ctx.reply('❌ Registre-se primeiro! Use: /rpg registrar <nome> <classe>');
  }

  const result = rpgEngine.pveAttack(userId);

  if (!result.success) {
    return ctx.reply(result.msg);
  }

  const hpBar = createProgressBar(Math.floor((result.playerHp / result.playerHpMax) * 100));

  if (result.vitoria) {
    const keyboard = Markup.inlineKeyboard([
      [Markup.button.callback('⚔️ Batalhar Novamente', 'rpg_pve')],
      [Markup.button.callback('📊 Ver Perfil', 'rpg_perfil')],
    ]);

    await ctx.replyWithMarkdown(`
⚔️ *VITÓRIA!* 🎉

🎯 Derrotou: *${result.monstro}*
📊 Turnos: ${result.turnos}

*Recompensas:*
⚡ EXP: *+${result.expGanha}*
🪙 Ouro: *+${result.goldGanha}*

❤️ ${hpBar} *${result.playerHp}/${result.playerHpMax}*
    `, keyboard);
  } else {
    const keyboard = Markup.inlineKeyboard([
      [Markup.button.callback('💚 Curar', 'rpg_curar')],
      [Markup.button.callback('📊 Ver Perfil', 'rpg_perfil')],
    ]);

    let logText = result.log.slice(0, 8).join('\n');
    if (result.log.length > 8) logText += `\n...`;

    await ctx.replyWithMarkdown(`
💀 *DERROTA!*

💥 Morreu para: *${result.monstro}*
📊 Turnos: ${result.turnos}

${logText}

❤️ ${hpBar} *${result.playerHp}/${result.playerHpMax}*

💡 Use poção ou /rpg curar para se recuperar!
    `, keyboard);
  }
}

/**
 * Loja com botões de compra
 */
async function lojaHandler(ctx) {
  const userId = ctx.from.id.toString();
  const profile = rpgEngine.getProfile(userId);
  const ouro = profile?.ouro || 0;

  let text = `
🏪 *LOJA RPG* 🏪
🪙 Saldo: *${formatNumber(ouro)}*
  `;

  // Criar botões para cada item da loja
  const buttons = [];
  for (const item of config.rpg.shop) {
    const emoji = item.tipo === 'consumivel' ? '🧪' : item.tipo === 'arma' ? '⚔️' : '🛡️';
    text += `\n${emoji} *${item.nome}* — ${item.preco}🪙\n└ ${item.desc}`;

    buttons.push([
      Markup.button.callback(`Comprar ${item.nome}`, `rpg_comprar_${item.id}`),
    ]);
  }

  text += `\n\n💡 Clique nos botões para comprar!`;

  buttons.push([Markup.button.callback('🔙 Voltar RPG', 'rpg_voltar')]);

  await ctx.replyWithMarkdown(text, Markup.inlineKeyboard(buttons));
}

/**
 * Comprar item
 */
async function comprarHandler(ctx, itemId) {
  if (!itemId) {
    return ctx.reply('⚠️ Use /rpg loja para ver os itens disponíveis.');
  }

  const userId = ctx.from.id.toString();
  const result = rpgEngine.buyItem(userId, itemId);

  const keyboard = Markup.inlineKeyboard([
    [Markup.button.callback('🏪 Ver Loja', 'rpg_loja')],
    [Markup.button.callback('📦 Inventário', 'rpg_inventario')],
  ]);

  if (result.success) {
    await ctx.replyWithMarkdown(`✅ ${result.msg}`, keyboard);
  } else {
    await ctx.replyWithMarkdown(result.msg, keyboard);
  }
}

/**
 * Inventário com botões de ação
 */
async function inventarioHandler(ctx) {
  const userId = ctx.from.id.toString();
  const inv = rpgEngine.getInventory(userId);

  if (!inv) {
    return ctx.reply('❌ Registre-se primeiro! Use: /rpg registrar <nome> <classe>');
  }

  if (inv.inventario.length === 0) {
    const keyboard = Markup.inlineKeyboard([
      [Markup.button.callback('🏪 Ir à Loja', 'rpg_loja')],
      [Markup.button.callback('🔙 Voltar RPG', 'rpg_voltar')],
    ]);

    return ctx.replyWithMarkdown(`
📦 *INVENTÁRIO VAZIO*

*Equipados:*
⚔️ Arma: ${inv.equip?.arma?.nome || 'Nenhuma'}
🛡️ Armadura: ${inv.equip?.armadura?.nome || 'Nenhuma'}

Compre itens na loja!
    `, keyboard);
  }

  let text = `
📦 *INVENTÁRIO* 📦
📊 Slots: ${inv.inventario.length}/${inv.slots}

*Equipados:*
⚔️ Arma: ${inv.equip?.arma?.nome || 'Nenhuma'}
🛡️ Armadura: ${inv.equip?.armadura?.nome || 'Nenhuma'}

*Itens:*
  `;

  const buttons = [];
  for (const item of inv.inventario) {
    const emoji = item.tipo === 'consumivel' ? '🧪' : item.tipo === 'arma' ? '⚔️' : '🛡️';
    text += `\n${emoji} ${item.nome} (\`${item.id}\`)`;

    if (item.tipo === 'arma' || item.tipo === 'armadura') {
      buttons.push([Markup.button.callback(`Equipar ${item.nome}`, `rpg_equipar_${item.id}`)]);
    } else {
      buttons.push([Markup.button.callback(`Usar ${item.nome}`, `rpg_usar_${item.id}`)]);
    }
  }

  buttons.push([Markup.button.callback('🔙 Voltar RPG', 'rpg_voltar')]);

  await ctx.replyWithMarkdown(text, Markup.inlineKeyboard(buttons));
}

/**
 * Equipar item
 */
async function equiparHandler(ctx, itemId) {
  if (!itemId) {
    return ctx.reply('⚠️ Use /rpg inventario para ver seus itens.');
  }

  const userId = ctx.from.id.toString();
  const result = rpgEngine.equipItem(userId, itemId);

  const keyboard = Markup.inlineKeyboard([
    [Markup.button.callback('📦 Inventário', 'rpg_inventario')],
    [Markup.button.callback('📊 Perfil', 'rpg_perfil')],
  ]);

  await ctx.replyWithMarkdown(result.msg, keyboard);
}

/**
 * Usar item
 */
async function usarHandler(ctx, itemId) {
  if (!itemId) {
    return ctx.reply('⚠️ Use /rpg inventario para ver seus itens.');
  }

  const userId = ctx.from.id.toString();
  const result = rpgEngine.useItem(userId, itemId);

  const keyboard = Markup.inlineKeyboard([
    [Markup.button.callback('📦 Inventário', 'rpg_inventario')],
    [Markup.button.callback('⚔️ PVE', 'rpg_pve')],
  ]);

  await ctx.replyWithMarkdown(result.msg, keyboard);
}

/**
 * Guildas
 */
async function guildaHandler(ctx, args) {
  const subCmd = args[0]?.toLowerCase();

  if (!subCmd) {
    return ctx.replyWithMarkdown(`
🏰 *COMANDOS DE GUILDA:*

/rpg guilda criar <nome> - Criar guilda
/rpg guilda entrar <nome> - Entrar em guilda
/rpg guilda sair - Sair da guilda
/rpg guilda info <nome> - Info da guilda
    `);
  }

  const userId = ctx.from.id.toString();

  switch (subCmd) {
    case 'criar':
    case 'create': {
      const nome = args.slice(1).join(' ');
      if (!nome) return ctx.reply('⚠️ Uso: /rpg guilda criar <nome>');
      const result = rpgEngine.createGuild(nome, userId);
      await ctx.replyWithMarkdown(result.msg);
      break;
    }
    case 'entrar':
    case 'join': {
      const nome = args.slice(1).join(' ');
      if (!nome) return ctx.reply('⚠️ Uso: /rpg guilda entrar <nome>');
      const result = rpgEngine.joinGuild(nome, userId);
      await ctx.replyWithMarkdown(result.msg);
      break;
    }
    case 'sair':
    case 'leave': {
      const result = rpgEngine.leaveGuild(userId);
      await ctx.replyWithMarkdown(result.msg);
      break;
    }
    case 'info': {
      const nome = args.slice(1).join(' ');
      if (!nome) return ctx.reply('⚠️ Uso: /rpg guilda info <nome>');
      const guild = rpgEngine.getGuildInfo(nome);
      if (!guild) return ctx.reply('❌ Guilda não encontrada!');
      await ctx.replyWithMarkdown(`
🏰 *${guild.nome}*
📊 Nível: ${guild.level}
👥 Membros: ${guild.membros.length}
👑 Líder: \`${guild.lider}\`
🪙 Ouro: ${formatNumber(guild.ouro || 0)}
      `);
      break;
    }
    default:
      ctx.reply('❌ Subcomando de guilda inválido!');
  }
}

/**
 * Listar guildas
 */
async function guildasListHandler(ctx) {
  const guilds = rpgEngine.listGuilds();

  if (guilds.length === 0) {
    return ctx.reply('❌ Nenhuma guilda criada ainda! Crie uma com: /rpg guilda criar <nome>');
  }

  const buttons = guilds.map(g => [
    Markup.button.callback(`🏰 ${g.nome} (${g.membros} membros)`, `rpg_guilda_info_${g.nome}`),
  ]);

  buttons.push([Markup.button.callback('🔙 Voltar RPG', 'rpg_voltar')]);

  await ctx.replyWithMarkdown('🏰 *GUILDAS DISPONÍVEIS*', Markup.inlineKeyboard(buttons));
}

/**
 * Callbacks do RPG
 */
const rpgCallbacks = {
  rpg_voltar: async (ctx) => {
    ctx.message.text = '/rpg';
    await rpgHandler(ctx);
  },
  rpg_pve: async (ctx) => {
    await ctx.answerCbQuery('⚔️ Iniciando batalha...');
    ctx.message.text = '/rpg pve';
    await pveHandler(ctx);
  },
  rpg_perfil: async (ctx) => {
    await ctx.answerCbQuery('📊 Carregando perfil...');
    ctx.message.text = '/rpg perfil';
    await rpgPerfilHandler(ctx);
  },
  rpg_loja: async (ctx) => {
    await ctx.answerCbQuery('🏪 Abrindo loja...');
    ctx.message.text = '/rpg loja';
    await lojaHandler(ctx);
  },
  rpg_inventario: async (ctx) => {
    await ctx.answerCbQuery('📦 Abrindo inventário...');
    ctx.message.text = '/rpg inventario';
    await inventarioHandler(ctx);
  },
  rpg_curar: async (ctx) => {
    await ctx.answerCbQuery('💚 Curando...');
    ctx.message.text = '/rpg curar';
    await curarHandler(ctx);
  },
  rpg_guildas: async (ctx) => {
    await ctx.answerCbQuery('🏰 Listando guildas...');
    ctx.message.text = '/rpg guildas';
    await guildasListHandler(ctx);
  },
  rpg_registrar: async (ctx) => {
    await ctx.answerCbQuery('📝 Iniciando registro...');
    const nome = ctx.from.first_name;
    ctx.message.text = `/rpg registrar ${nome}`;
    await registrarHandler(ctx, [nome]);
  },
};

module.exports = {
  rpgHandler,
  rpgCallbacks,
};
