/**
 * 🎮 RAM TELEGRAM - JOGO DA VELHA
 * /jogov @user - Desafiar para uma partida
 * /rv - Resetar partida
 */

const { Markup } = require('telegraf');
const fs = require('fs');
const path = require('path');
const { loadJSON, saveJSON } = require('../utils/helpers');
const config = require('../config');
const Logger = require('../middleware/logger');

const DATA_DIR = path.join(__dirname, '..', 'data', 'jogovelha');
const DB_FILE = path.join(DATA_DIR, 'partidas.json');

// Garante que o diretorio existe
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

/**
 * Carrega partidas
 */
function loadPartidas() {
  return loadJSON(DB_FILE, {});
}

function savePartidas(data) {
  return saveJSON(DB_FILE, data);
}

/**
 * Cria um tabuleiro vazio
 */
function createBoard() {
  return [
    ['⬜', '⬜', '⬜'],
    ['⬜', '⬜', '⬜'],
    ['⬜', '⬜', '⬜'],
  ];
}

/**
 * Verifica se alguem ganhou
 */
function checkWin(board, player) {
  const symbol = player === 'X' ? '❌' : '⭕';
  // Linhas
  for (let i = 0; i < 3; i++) {
    if (board[i][0] === symbol && board[i][1] === symbol && board[i][2] === symbol) return true;
  }
  // Colunas
  for (let i = 0; i < 3; i++) {
    if (board[0][i] === symbol && board[1][i] === symbol && board[2][i] === symbol) return true;
  }
  // Diagonais
  if (board[0][0] === symbol && board[1][1] === symbol && board[2][2] === symbol) return true;
  if (board[0][2] === symbol && board[1][1] === symbol && board[2][0] === symbol) return true;
  return false;
}

/**
 * Verifica se deu velha (empate)
 */
function checkDraw(board) {
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      if (board[i][j] === '⬜') return false;
    }
  }
  return true;
}

/**
 * Monta o teclado do tabuleiro
 */
function buildBoardKeyboard(board, chatId) {
  const buttons = [];
  for (let i = 0; i < 3; i++) {
    const row = [];
    for (let j = 0; j < 3; j++) {
      const idx = i * 3 + j + 1;
      const cell = board[i][j];
      // Se ja foi jogado, botao disabled (sem callback)
      if (cell !== '⬜') {
        row.push(Markup.button.callback(cell, `velha_noop_${chatId}`));
      } else {
        row.push(Markup.button.callback(`⬜`, `velha_${idx}_${chatId}`));
      }
    }
    buttons.push(row);
  }
  return buttons;
}

/**
 * Monta texto do tabuleiro
 */
function boardToString(board) {
  let txt = '';
  for (let i = 0; i < 3; i++) {
    txt += board[i].join(' ') + '\n';
  }
  return txt;
}

/**
 * Cria uma nova partida
 */
function createGame(chatId, playerX, playerO, playerXName, playerOName) {
  const partidas = loadPartidas();
  partidas[chatId] = {
    board: createBoard(),
    X: playerX,
    O: playerO,
    XName: playerXName,
    OName: playerOName,
    turn: 'X',
    status: 'aguardando', // aguardando, jogando, finalizado
    msgId: null, // message_id da mensagem do jogo
  };
  savePartidas(partidas);
  return partidas[chatId];
}

/**
 * Faz uma jogada
 */
function makeMove(chatId, pos) {
  const partidas = loadPartidas();
  const game = partidas[chatId];
  if (!game || game.status !== 'jogando') return null;

  const idx = pos - 1;
  const row = Math.floor(idx / 3);
  const col = idx % 3;

  if (game.board[row][col] !== '⬜') return null;

  const symbol = game.turn === 'X' ? '❌' : '⭕';
  game.board[row][col] = symbol;

  // Verifica vitoria
  if (checkWin(game.board, game.turn)) {
    game.status = 'finalizado';
    game.winner = game.turn;
    savePartidas(partidas);
    return { game, result: 'win' };
  }

  // Verifica empate
  if (checkDraw(game.board)) {
    game.status = 'finalizado';
    game.winner = null;
    savePartidas(partidas);
    return { game, result: 'draw' };
  }

  // Troca turno
  game.turn = game.turn === 'X' ? 'O' : 'X';
  savePartidas(partidas);
  return { game, result: 'continue' };
}

/**
 * Handler do /jogov e /jogodavelha
 */
async function jogovHandler(ctx) {
  if (!ctx.chat?.type?.includes('group')) {
    return ctx.reply('❌ Este comando so funciona em grupos!');
  }

  const partidas = loadPartidas();
  const chatId = ctx.chat.id;

  // Verifica se ja tem partida ativa
  if (partidas[chatId] && partidas[chatId].status !== 'finalizado') {
    const g = partidas[chatId];
    return ctx.replyWithMarkdown(
      `🎮 *JA EXISTE UMA PARTIDA EM ANDAMENTO!*\n\n` +
      `👥 ${g.XName} (❌) VS ${g.OName} (⭕)\n\n` +
      `Aguardem o fim desta rodada antes de iniciar outra.\n` +
      `Use /rv para cancelar.`
    );
  }

  // Pega @menção
  let targetUser = null;
  let targetName = '';

  if (ctx.message.reply_to_message?.from) {
    targetUser = ctx.message.reply_to_message.from;
    targetName = targetUser.first_name || targetUser.username || 'Usuário';
  } else {
    const args = ctx.message.text.split(' ');
    const mention = args[1];
    if (mention?.startsWith('@')) {
      const username = mention.slice(1).toLowerCase();
      try {
        const admins = await ctx.getChatAdministrators();
        const found = admins.find(a => a.user.username?.toLowerCase() === username);
        if (found) {
          targetUser = found.user;
          targetName = targetUser.first_name || targetUser.username || 'Usuário';
        }
      } catch (e) {}
    }
  }

  if (!targetUser) {
    return ctx.replyWithMarkdown(
      '🎮 *JOGO DA VELHA*\n\n' +
      'Marque junto com o comando o @ do usuário que deseja desafiar:\n\n' +
      `/jogov @usuario\n` +
      `ou responda a mensagem da pessoa com /jogov`
    );
  }

  if (targetUser.id === ctx.from.id) {
    return ctx.reply('❌ Você não pode desafiar a si mesmo!');
  }

  const playerX = ctx.from.id.toString();
  const playerXName = ctx.from.first_name || ctx.from.username || 'Jogador X';
  const playerO = targetUser.id.toString();
  const playerOName = targetName;

  // Cria partida como "aguardando"
  createGame(chatId, playerX, playerO, playerXName, playerOName);

  const keyboard = Markup.inlineKeyboard([
    [
      Markup.button.callback('✅ Aceitar', `velha_accept_${chatId}`),
      Markup.button.callback('❌ Rejeitar', `velha_reject_${chatId}`),
    ],
  ]);

  Logger.group(chatId, ctx.chat.title, `${playerXName} desafiou ${playerOName} para jogo da velha`);

  return ctx.replyWithMarkdown(
    `*🎮 JOGO DA VELHA* 🕹️\n\n` +
    `• *_「 ${playerXName} (❌) 」_* Está te convidando para jogar um jogo da velha!\n\n` +
    `• *_「 ${playerOName} (⭕) 」_* Use *✅ Aceitar* pra jogar ou *❌ Rejeitar* pra recusar.\n\n` +
    `> Caso queira cancelar use /rv`,
    keyboard
  );
}

/**
 * Handler do /rv, /resetarvelha, etc
 */
async function rvHandler(ctx) {
  if (!ctx.chat?.type?.includes('group')) {
    return ctx.reply('❌ Este comando so funciona em grupos!');
  }

  const chatId = ctx.chat.id;
  const partidas = loadPartidas();
  const game = partidas[chatId];

  if (!game || game.status === 'finalizado') {
    return ctx.reply('Não há nenhuma partida em andamento neste grupo.');
  }

  // Só quem iniciou ou admins podem resetar
  const isOwner = game.X === ctx.from.id.toString();
  const isAdmin = await isGroupAdmin(ctx);
  if (!isOwner && !isAdmin && ctx.from.id !== config.ownerId) {
    return ctx.reply('❌ Apenas quem iniciou o jogo ou um admin pode resetar.');
  }

  delete partidas[chatId];
  savePartidas(partidas);

  Logger.group(chatId, ctx.chat.title, `Jogo da velha resetado por ${ctx.from.first_name}`);
  return ctx.reply('✅ Jogo da velha resetado com sucesso neste grupo!');
}

/**
 * Verifica se usuario é admin do grupo
 */
async function isGroupAdmin(ctx) {
  try {
    const admins = await ctx.getChatAdministrators();
    return admins.some(a => a.user.id === ctx.from.id);
  } catch (e) {
    return false;
  }
}

/**
 * Callbacks do jogo da velha
 */
const jogovCallbacks = {
  /**
   * Aceitar desafio
   */
  velha_accept: async (ctx) => {
    const data = ctx.callbackQuery.data;
    const chatId = parseInt(data.replace('velha_accept_', ''));
    const userId = ctx.from.id.toString();

    const partidas = loadPartidas();
    const game = partidas[chatId];

    if (!game || game.status !== 'aguardando') {
      return ctx.answerCbQuery('Partida não encontrada ou já iniciada.');
    }

    if (userId !== game.O) {
      return ctx.answerCbQuery('Você não foi desafiado(a)!');
    }

    game.status = 'jogando';
    savePartidas(partidas);

    const boardKeys = buildBoardKeyboard(game.board, chatId);

    const keyboard = Markup.inlineKeyboard([
      ...boardKeys,
      [Markup.button.callback('🔄 Atualizar', `velha_refresh_${chatId}`)],
      [Markup.button.callback('🚫 Cancelar (rv)', `velha_reject_${chatId}`)],
    ]);

    await ctx.editMessageText(
      `*🎮 JOGO DA VELHA* 🕹️\n\n` +
      `👥 ${game.XName} (❌) VS ${game.OName} (⭕)\n\n` +
      `Vez de: *${game.XName}* (❌)\n\n` +
      `╔══════════╗\n║ ${game.board[0].join(' ║ ')} ║\n║ ${game.board[1].join(' ║ ')} ║\n║ ${game.board[2].join(' ║ ')} ║\n╚══════════╝\n\n` +
      `Clique em um ⬜ para jogar!`,
      { parse_mode: 'Markdown', ...keyboard }
    );

    return ctx.answerCbQuery('Partida iniciada! 🎮');
  },

  /**
   * Rejeitar desafio / cancelar
   * No desafio (aguardando): qualquer um pode rejeitar
   * Durante o jogo: só os jogadores ou admins podem cancelar
   */
  velha_reject: async (ctx) => {
    const data = ctx.callbackQuery.data;
    const chatId = parseInt(data.replace('velha_reject_', ''));
    const userId = ctx.from.id.toString();

    const partidas = loadPartidas();
    const game = partidas[chatId];
    if (!game) {
      return ctx.answerCbQuery('Partida não encontrada.');
    }

    // Se ja esta jogando, verifica permissao
    if (game.status === 'jogando') {
      const isPlayerX = userId === game.X;
      const isPlayerO = userId === game.O;
      let isAdmin = false;
      try {
        const admins = await ctx.getChatAdministrators();
        isAdmin = admins.some(a => a.user.id === ctx.from.id);
      } catch (e) {}
      if (!isPlayerX && !isPlayerO && !isAdmin && ctx.from.id !== config.ownerId) {
        return ctx.answerCbQuery('Apenas os jogadores ou admins podem cancelar.');
      }
    }

    delete partidas[chatId];
    savePartidas(partidas);

    await ctx.editMessageText('❌ Jogo da velha cancelado!');
    return ctx.answerCbQuery('Partida cancelada.');
  },

  /**
   * Jogada
   */
  velha_move: async (ctx) => {
    const data = ctx.callbackQuery.data;
    // Formato: velha_{pos}_{chatId}
    const match = data.match(/^velha_(\d+)_(\d+)$/);
    if (!match) return ctx.answerCbQuery('Erro na jogada.');

    const pos = parseInt(match[1]);
    if (pos < 1 || pos > 9) return ctx.answerCbQuery('Jogada invalida!');
    const chatId = parseInt(match[2]);
    const userId = ctx.from.id.toString();

    const partidas = loadPartidas();
    const game = partidas[chatId];

    if (!game || game.status !== 'jogando') {
      return ctx.answerCbQuery('Partida não está ativa.');
    }

    // Verifica se é o turno do jogador
    const jogadorAtual = game.turn === 'X' ? game.X : game.O;
    const nomeAtual = game.turn === 'X' ? game.XName : game.OName;
    if (userId !== jogadorAtual) {
      return ctx.answerCbQuery(`Agora é a vez de ${nomeAtual}!`);
    }

    const result = makeMove(chatId, pos);
    if (!result) {
      return ctx.answerCbQuery('Jogada inválida!');
    }

    const updatedGame = result.game;
    const boardKeys = buildBoardKeyboard(updatedGame.board, chatId);

    let text = '';
    if (result.result === 'win') {
      const vencedor = updatedGame.winner === 'X' ? updatedGame.XName : updatedGame.OName;
      text = `*🎮 JOGO DA VELHA* 🕹️\n\n` +
        `👥 ${updatedGame.XName} (❌) VS ${updatedGame.OName} (⭕)\n\n` +
        `╔══════════╗\n║ ${updatedGame.board[0].join(' ║ ')} ║\n║ ${updatedGame.board[1].join(' ║ ')} ║\n║ ${updatedGame.board[2].join(' ║ ')} ║\n╚══════════╝\n\n` +
        `🏆 *${vencedor} VENCEU!* 🏆`;

      // Remove botoes de jogada, deixa so um de reset
      const finalKeyboard = Markup.inlineKeyboard([
        [Markup.button.callback('🔄 Novo jogo', `velha_novo_${chatId}`)],
      ]);

      await ctx.editMessageText(text, { parse_mode: 'Markdown', ...finalKeyboard });
      Logger.group(chatId, ctx.chat.title, `${vencedor} venceu o jogo da velha!`);
      return ctx.answerCbQuery(`${vencedor} venceu! 🏆`);
    }

    if (result.result === 'draw') {
      text = `*🎮 JOGO DA VELHA* 🕹️\n\n` +
        `👥 ${updatedGame.XName} (❌) VS ${updatedGame.OName} (⭕)\n\n` +
        `╔══════════╗\n║ ${updatedGame.board[0].join(' ║ ')} ║\n║ ${updatedGame.board[1].join(' ║ ')} ║\n║ ${updatedGame.board[2].join(' ║ ')} ║\n╚══════════╝\n\n` +
        `🤝 *DEU VELHA!* 🤝`;

      const finalKeyboard = Markup.inlineKeyboard([
        [Markup.button.callback('🔄 Novo jogo', `velha_novo_${chatId}`)],
      ]);

      await ctx.editMessageText(text, { parse_mode: 'Markdown', ...finalKeyboard });
      return ctx.answerCbQuery('Empate! 🤝');
    }

    // CONTINUA - troca turno
    const proxNome = updatedGame.turn === 'X' ? updatedGame.XName : updatedGame.OName;
    text = `*🎮 JOGO DA VELHA* 🕹️\n\n` +
      `👥 ${updatedGame.XName} (❌) VS ${updatedGame.OName} (⭕)\n\n` +
      `Vez de: *${proxNome}* (${updatedGame.turn === 'X' ? '❌' : '⭕'})\n\n` +
      `╔══════════╗\n║ ${updatedGame.board[0].join(' ║ ')} ║\n║ ${updatedGame.board[1].join(' ║ ')} ║\n║ ${updatedGame.board[2].join(' ║ ')} ║\n╚══════════╝\n\n` +
      `Clique em um ⬜ para jogar!`;

    const keyboard = Markup.inlineKeyboard([
      ...boardKeys,
      [Markup.button.callback('🔄 Atualizar', `velha_refresh_${chatId}`)],
      [Markup.button.callback('🚫 Cancelar (rv)', `velha_reject_${chatId}`)],
    ]);

    await ctx.editMessageText(text, { parse_mode: 'Markdown', ...keyboard });
    return ctx.answerCbQuery(`Vez de ${proxNome}`);
  },

  /**
   * Atualizar tabuleiro
   */
  velha_refresh: async (ctx) => {
    const data = ctx.callbackQuery.data;
    const chatId = parseInt(data.replace('velha_refresh_', ''));

    const partidas = loadPartidas();
    const game = partidas[chatId];

    if (!game || game.status === 'finalizado') {
      return ctx.answerCbQuery('Partida finalizada ou não encontrada.');
    }

    const proxNome = game.turn === 'X' ? game.XName : game.OName;
    const boardKeys = buildBoardKeyboard(game.board, chatId);

    const text = `*🎮 JOGO DA VELHA* 🕹️\n\n` +
      `👥 ${game.XName} (❌) VS ${game.OName} (⭕)\n\n` +
      `Vez de: *${proxNome}* (${game.turn === 'X' ? '❌' : '⭕'})\n\n` +
      `╔══════════╗\n║ ${game.board[0].join(' ║ ')} ║\n║ ${game.board[1].join(' ║ ')} ║\n║ ${game.board[2].join(' ║ ')} ║\n╚══════════╝\n\n` +
      `Clique em um ⬜ para jogar!`;

    const keyboard = Markup.inlineKeyboard([
      ...boardKeys,
      [Markup.button.callback('🔄 Atualizar', `velha_refresh_${chatId}`)],
      [Markup.button.callback('🚫 Cancelar (rv)', `velha_reject_${chatId}`)],
    ]);

    await ctx.editMessageText(text, { parse_mode: 'Markdown', ...keyboard });
    return ctx.answerCbQuery('Tabuleiro atualizado!');
  },

  /**
   * Novo jogo (apos finalizar)
   */
  velha_novo: async (ctx) => {
    const data = ctx.callbackQuery.data;
    const chatId = parseInt(data.replace('velha_novo_', ''));

    const partidas = loadPartidas();
    delete partidas[chatId];
    savePartidas(partidas);

    await ctx.editMessageText(
      '🔄 *Novo jogo?*\n\nUse /jogov @usuario para iniciar uma nova partida!',
      { parse_mode: 'Markdown' }
    );
    return ctx.answerCbQuery('Use /jogov para nova partida!');
  },

  /**
   * Noop (botao desativado)
   */
  velha_noop: async (ctx) => {
    return ctx.answerCbQuery('Esta posição já foi jogada!');
  },
};

module.exports = { jogovHandler, rvHandler, jogovCallbacks };
