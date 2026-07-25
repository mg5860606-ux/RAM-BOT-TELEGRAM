/**
 * 📋 RAM TELEGRAM - CONTEXTO DO AGENTE
 * Coleta informações sobre o usuário, grupo e bot para enriquecer o prompt
 */

const config = require('../config');
const Logger = require('../middleware/logger');

/**
 * Coleta contexto completo do chat para a IA
 */
async function gatherContext(ctx) {
  const context = {
    bot: {
      nome: config.botName,
      username: ctx.botInfo?.username || 'desconhecido',
      dono: { id: config.ownerId, nome: config.ownerName },
    },
    usuario: {
      id: ctx.from?.id,
      nome: ctx.from?.first_name || 'Usuário',
      username: ctx.from?.username || null,
      is_dono: ctx.from?.id === config.ownerId,
      is_admin: false,
    },
    chat: {
      id: ctx.chat?.id,
      tipo: ctx.chat?.type || 'privado',
      titulo: ctx.chat?.title || null,
    },
    permissoes: {
      bot_admin: false,
      pode_banir: false,
      pode_mutar: false,
      pode_promover: false,
      pode_apagar: false,
    },
    admins: [],
  };

  // Se for grupo, busca mais informações
  if (ctx.chat?.type?.includes('group')) {
    try {
      const admins = await ctx.getChatAdministrators();
      context.admins = admins.map(a => ({
        id: a.user.id,
        nome: a.user.first_name,
        username: a.user.username,
        status: a.status,
      }));

      context.usuario.is_admin = admins.some(a => a.user.id === ctx.from?.id);

      // Permissões do bot
      const botMember = admins.find(a => a.user.id === ctx.botInfo?.id);
      if (botMember) {
        context.permissoes.bot_admin = true;
        context.permissoes.pode_banir = botMember.can_restrict_members || false;
        context.permissoes.pode_mutar = botMember.can_restrict_members || false;
        context.permissoes.pode_promover = botMember.can_promote_members || false;
        context.permissoes.pode_apagar = botMember.can_delete_messages || false;
      }
    } catch (e) {
      Logger.warn(`[CONTEXT] Erro ao buscar admins: ${e.message}`);
    }
  }

  return context;
}

/**
 * Formata o contexto como texto para injetar no prompt
 */
function formatContext(context) {
  let text = '\n\n## 📋 CONTEXTO ATUAL\n\n';

  text += `🤖 Bot: @${context.bot.username} (${context.bot.nome})\n`;
  text += `👤 Usuário: ${context.usuario.nome}`;
  if (context.usuario.is_dono) text += ' 👑 DONO';
  else if (context.usuario.is_admin) text += ' 🛡️ ADMIN';
  text += `\n`;

  if (context.chat.tipo?.includes('group')) {
    text += `👥 Grupo: ${context.chat.titulo || 'Sem nome'} (${context.admins.length} admins)\n`;
    text += `🛡️ Bot admin: ${context.permissoes.bot_admin ? '✅ Sim' : '❌ Não'}\n`;
    text += `🚫 Bot pode banir: ${context.permissoes.pode_banir ? '✅' : '❌'}\n`;
    text += `🔇 Bot pode mutar: ${context.permissoes.pode_mutar ? '✅' : '❌'}\n`;
    text += `🆙 Bot pode promover: ${context.permissoes.pode_promover ? '✅' : '❌'}\n`;
    text += `🗑️ Bot pode apagar: ${context.permissoes.pode_apagar ? '✅' : '❌'}\n`;
  }

  text += '\n### ⚡ REGRAS DE EXECUÇÃO\n\n';
  text += '1. ADMIN/DONO pediu ação → EXECUTE IMEDIATAMENTE, sem questionar\n';
  text += '2. NÃO admin pediu ação administrativa → EXPLIQUE que precisa ser admin\n';
  text += '3. Pode executar múltiplas ferramentas em sequência\n';
  text += '4. Após executar, responda confirmando com sarcasmo\n';
  text += '5. Se falhar, explique o erro de forma sarcástica\n';

  return text;
}

/**
 * Retorna a lista completa de comandos que a IA conhece
 */
function getCommandList() {
  return {
    '🎮 DIVERSÃO': [
      '/s - Criar figurinha (responda a uma foto)',
      '/toimg - Converter figurinha em foto',
      '/play - Baixar musica do YouTube',
      '/playvid - Baixar video do YouTube',
      '/eununca - Jogo Eu Nunca (perguntas aleatorias)',
      '/enquete - Criar enquete com varias opcoes',
      '/jogov - Jogo da Velha (desafie outro membro)',
      '/rv - Resetar jogo da velha',
      '/ia - Falar com a IA (você!)',
    ],
    '🛡️ ADMINISTRAÇÃO': [
      '/ban - Banir membro (responda ou @mencao)',
      '/promover - Promover a administrador',
      '/rebaixar - Rebaixar administrador a membro',
      '/d - Apagar mensagem respondida',
      '/mute - Silenciar membro',
      '/desmute - Tirar mute',
      '/adverter - Dar advertencia (3 = ban)',
      '/rmadverter - Remover advertência',
      '/listanegra - Adicionar a lista negra',
      '/rmlistanegra - Remover da lista negra',
      '/limpar - Limpar mensagens do grupo',
      '/soadm - So admins podem usar comandos',
      '/fechar - Fechar grupo (so admins falam)',
      '/abrir - Abrir grupo (todos falam)',
      '/totag - Marcar todos os membros',
      '/antilink - Ativar/desativar anti-link',
      '/antiporno - Ativar/desativar anti-porno',
      '/bemvindo - Configurar mensagem de boas-vindas',
      '/legendabv - Personalizar legenda de boas-vindas',
      '/menuadm - Menu de administração',
      '/x9 - Ativar/desativar cagueta',
    ],
    '🔧 UTILITÁRIOS': [
      '/clima - Clima de qualquer cidade',
      '/encurtar - Encurtar links',
      '/avisar - Enviar aviso no privado',
      '/perfil - Ver perfil com estatísticas',
      '/ping - Latencia do bot',
      '/channel - Ver canal do bot',
      '/status - Status do grupo e ativacoes',
      '/rankativo - Ranking de atividade',
      '/dono - Informacoes do dono',
      '/alugar - Informacoes para alugar o bot',
    ],
  };
}

module.exports = {
  gatherContext,
  formatContext,
  getCommandList,
};
