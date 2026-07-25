/**
 * 💻 RAM TELEGRAM - GERADOR AUTOMÁTICO DE PROJETOS
 * Usa Gemini pra gerar código completo de qualquer projeto
 * Recebe uma descrição, devolve array de arquivos [{caminho, conteudo}]
 */

const { GoogleGenerativeAI } = require('@google/generative-ai');
const config = require('../config');
const Logger = require('../middleware/logger');

/**
 * Gera um projeto completo usando Gemini
 * @param {string} descricao - Descrição do que o projeto deve fazer
 * @param {object} options - Opções adicionais
 * @param {string} options.linguagem - Linguagem preferida (opcional)
 * @param {string} options.tipo - Tipo: bot, site, script, api, dashboard (opcional)
 * @returns {Promise<{sucesso: boolean, arquivos: Array, nome: string, mensagem: string}>}
 */
async function generateProject(descricao, options = {}) {
  if (!config.geminiKey) {
    return { sucesso: false, arquivos: [], nome: 'projeto', mensagem: 'GEMINI_API_KEY não configurada!' };
  }

  const linguagem = options.linguagem || detectLanguage(descricao);
  const tipo = options.tipo || detectType(descricao);

  Logger.command(null, null, `[PROJECT] Gerando: "${descricao.slice(0, 80)}..." (${linguagem}, ${tipo})`);

  try {
    const genAI = new GoogleGenerativeAI(config.geminiKey);
    const model = genAI.getGenerativeModel({ model: 'models/gemini-2.5-flash' });

    const prompt = `Você é um desenvolvedor de software especialista. Gere um projeto COMPLETO baseado na descrição abaixo.

DESCRIÇÃO: "${descricao}"
LINGUAGEM: ${linguagem}
TIPO: ${tipo}

REGRAS:
1. Gere APENAS um JSON válido, sem explicações extras
2. O JSON deve ser um ARRAY de objetos: [{"caminho": "relativo/do/arquivo.ext", "conteudo": "código completo do arquivo"}]
3. Use CAMINHOS RELATIVOS (ex: "src/index.js", "index.html", "package.json")
4. Gere código COMPLETO e FUNCIONAL - não use "..." ou comentários de placeholder
5. Inclua TODOS os arquivos necessários: package.json, configs, README, etc.
6. O código deve ser o mais completo possível
7. Máximo de 20 arquivos
8. Para projetos Node.js, inclua package.json com as dependências necessárias
9. Para sites, inclua index.html com CSS inline ou arquivo separado
10. Para bots, inclua configuração básica

EXEMPLO DE FORMATO (para um site simples):
[{"caminho": "index.html", "conteudo": "<!DOCTYPE html>\\n<html>\\n<head>\\n<title>Meu Site</title>\\n</head>\\n<body>\\n<h1>Olá Mundo!</h1>\\n</body>\\n</html>"}, {"caminho": "style.css", "conteudo": "body { font-family: Arial; }"}]

IMPORTANTE: Retorne APENAS o JSON. Nada mais antes ou depois.`;

    Logger.command(null, null, `[PROJECT] Chamando Gemini pra gerar código...`);
    const result = await model.generateContent([{ text: prompt }]);
    const responseText = result.response.text();

    // Extrai JSON da resposta - tenta parse direto primeiro, fallback com regex
    let arquivos;
    try {
      arquivos = JSON.parse(responseText);
    } catch (e) {
      // Fallback: extrai entre primeiro [ e ultimo ]
      const start = responseText.indexOf('[');
      const end = responseText.lastIndexOf(']');
      if (start !== -1 && end > start) {
        try {
          arquivos = JSON.parse(responseText.slice(start, end + 1));
        } catch (e2) {
          Logger.warn(`[PROJECT] JSON invalido: ${responseText.slice(0, 100)}`);
          return { sucesso: false, arquivos: [], nome: 'projeto', mensagem: 'Nao foi possivel gerar o codigo. Tente ser mais especifico.' };
        }
      } else {
        Logger.warn(`[PROJECT] Sem JSON: ${responseText.slice(0, 100)}`);
        return { sucesso: false, arquivos: [], nome: 'projeto', mensagem: 'Nao foi possivel gerar o codigo.' };
      }
    }

    if (!Array.isArray(arquivos) || arquivos.length === 0) {
      return { sucesso: false, arquivos: [], nome: 'projeto', mensagem: 'Nenhum arquivo foi gerado.' };
    }

    // Valida tamanho dos arquivos (max 50KB cada, 5MB total)
    let totalSize = 0;
    for (const f of arquivos) {
      const size = String(f.conteudo || '').length;
      if (size > 50000) {
        Logger.warn(`[PROJECT] Arquivo grande demais: ${f.caminho} (${size} bytes)`);
        return { sucesso: false, arquivos: [], nome: 'projeto', mensagem: `Arquivo "${f.caminho || '?'}" muito grande (${(size/1024).toFixed(0)}KB). Max 50KB por arquivo.` };
      }
      totalSize += size;
    }
    if (totalSize > 5_000_000) {
      return { sucesso: false, arquivos: [], nome: 'projeto', mensagem: `Projeto muito grande (${(totalSize/1024/1024).toFixed(1)}MB). Max 5MB.` };
    }

    // Extrai nome do projeto da descrição ou do primeiro arquivo
    let nome = extractProjectName(descricao, arquivos);

    // Conta linhas
    let totalLinhas = 0;
    for (const f of arquivos) {
      if (f.conteudo) totalLinhas += String(f.conteudo).split('\n').length;
    }

    Logger.command(null, null, `[PROJECT] Gerado: ${arquivos.length} arquivos, ${totalLinhas} linhas`);
    return {
      sucesso: true,
      arquivos: arquivos,
      nome: nome,
      totalLinhas,
      totalArquivos: arquivos.length,
      mensagem: `Projeto "${nome}" gerado com ${arquivos.length} arquivos e ${totalLinhas} linhas!`,
    };
  } catch (err) {
    Logger.warn(`[PROJECT] Erro: ${err.message}`);
    return { sucesso: false, arquivos: [], nome: 'projeto', mensagem: `Erro ao gerar projeto: ${err.message}` };
  }
}

/**
 * Detecta a linguagem com base na descrição
 */
function detectLanguage(descricao) {
  const d = descricao.toLowerCase();
  if (d.includes('python') || d.includes('script')) return 'Python';
  if (d.includes('node') || d.includes('javascript') || d.includes('js') || d.includes('bot')) return 'Node.js';
  if (d.includes('react') || d.includes('vue') || d.includes('angular') || d.includes('site') || d.includes('html')) return 'HTML/CSS/JS';
  if (d.includes('php') || d.includes('laravel')) return 'PHP';
  if (d.includes('java') || d.includes('spring')) return 'Java';
  if (d.includes('c#') || d.includes('csharp') || d.includes('.net')) return 'C#';
  if (d.includes('go') || d.includes('golang')) return 'Go';
  if (d.includes('rust')) return 'Rust';
  if (d.includes('ruby') || d.includes('rails')) return 'Ruby';
  if (d.includes('dash') || d.includes('api')) return 'Node.js';
  // Default pra Node.js (mais comum)
  return 'Node.js';
}

/**
 * Detecta o tipo de projeto
 */
function detectType(descricao) {
  const d = descricao.toLowerCase();
  if (d.includes('bot') || d.includes('telegram') || d.includes('whatsapp') || d.includes('discord')) return 'bot';
  if (d.includes('site') || d.includes('pagina') || d.includes('landing') || d.includes('home')) return 'site';
  if (d.includes('api') || d.includes('rest') || d.includes('backend')) return 'api';
  if (d.includes('dashboard') || d.includes('painel') || d.includes('admin')) return 'dashboard';
  if (d.includes('script') || d.includes('automacao') || d.includes('automation')) return 'script';
  if (d.includes('app') || d.includes('aplicativo') || d.includes('mobile')) return 'app';
  if (d.includes('cli') || d.includes('terminal') || d.includes('linha de comando')) return 'cli';
  return 'site';
}

/**
 * Extrai nome do projeto da descrição ou dos arquivos gerados
 */
function extractProjectName(descricao, arquivos) {
  // Tenta extrair da descrição
  const palavras = descricao.split(/[\s,]+/).filter(p => p.length > 2);
  const palavrasImportantes = palavras.filter(p => !['um', 'uma', 'de', 'da', 'do', 'para', 'com', 'em', 'que', 'pra'].includes(p.toLowerCase()));
  if (palavrasImportantes.length > 0) {
    // Pega as primeiras 2-3 palavras importantes
    const nomeParts = palavrasImportantes.slice(0, 3);
    let nome = nomeParts.join('_').toLowerCase().replace(/[^a-z0-9_]/g, '');
    return nome.slice(0, 40) || 'projeto';
  }

  // Fallback: usa o nome do package.json se existir
  if (arquivos) {
    const pkg = arquivos.find(f => f.caminho === 'package.json');
    if (pkg) {
      try {
        const pkgJson = JSON.parse(pkg.conteudo);
        if (pkgJson.name) return pkgJson.name.replace(/[^a-zA-Z0-9-_]/g, '_');
      } catch (e) {}
    }
  }

  return 'projeto_gerado';
}

module.exports = { generateProject, detectLanguage, detectType };