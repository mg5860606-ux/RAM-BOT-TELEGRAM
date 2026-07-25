/**
 * 🔍 RAM TELEGRAM - CACHE DE USERNAMES
 * Mapeia @username -> userId em memória
 * Permite encontrar usuarios por @menção mesmo sem ser admin
 */

const usernameCache = new Map();

/**
 * Adiciona um usuario ao cache (chamar no middleware global)
 */
function cacheUsername(ctx) {
  if (ctx.from?.username && ctx.from?.id) {
    usernameCache.set(ctx.from.username.toLowerCase(), {
      id: ctx.from.id,
      first_name: ctx.from.first_name,
      username: ctx.from.username,
    });
  }
}

/**
 * Busca um usuario pelo @username (sem @)
 * Retorna { id, first_name, username } ou undefined
 */
function findByUsername(username) {
  return usernameCache.get(username.toLowerCase());
}

/**
 * Retorna estatisticas do cache
 */
function getCacheStats() {
  return {
    size: usernameCache.size,
    usernames: Array.from(usernameCache.keys()),
  };
}

module.exports = { cacheUsername, findByUsername, getCacheStats };
