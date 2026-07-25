# 🤝 Guia de Contribuição - RAM-BOT-TELEGRAM

Obrigado por se interessar em contribuir para o **RAM-BOT-TELEGRAM**! Este documento descreve como você pode ajudar a melhorar o projeto.

## 📋 Sumário

- [Código de Conduta](#código-de-conduta)
- [Como Começar](#como-começar)
- [Processo de Contribuição](#processo-de-contribuição)
- [Padrões de Código](#padrões-de-código)
- [Mensagens de Commit](#mensagens-de-commit)
- [Pull Requests](#pull-requests)
- [Reportando Bugs](#reportando-bugs)
- [Sugestões de Funcionalidades](#sugestões-de-funcionalidades)

## 💬 Código de Conduta

Todos os contribuidores devem seguir este código de conduta:

- ✅ Seja respeitoso e inclusivo
- ✅ Aceite críticas construtivas
- ✅ Foco no que é melhor para a comunidade
- ❌ Sem assédio ou discriminação
- ❌ Sem linguagem ofensiva

## 🚀 Como Começar

### 1. Fork do Projeto

1. Clique em "Fork" no GitHub
2. Clone seu fork:
```bash
git clone https://github.com/SEU-USUARIO/RAM-BOT-TELEGRAM.git
cd ram-telegram
```

### 2. Configure o Ambiente

```bash
# Instale as dependências
npm install

# Crie um arquivo .env baseado no .env.example
cp .env.example .env

# Edite o .env com seu token
nano .env
```

### 3. Crie uma Branch

```bash
# Atualize a branch main
git checkout main
git pull origin main

# Crie uma nova branch para sua feature
git checkout -b feature/descricao-da-feature
```

## 📝 Processo de Contribuição

### Passo 1: Faça suas Alterações

```bash
# Edite os arquivos conforme necessário
# Teste suas mudanças localmente
npm start
```

### Passo 2: Teste o Código

```bash
# Verifique se o bot inicia sem erros
npm start

# Se houver testes disponíveis
npm test
```

### Passo 3: Commit das Mudanças

```bash
git add .
git commit -m "Descrição clara da mudança"
```

### Passo 4: Push para seu Fork

```bash
git push origin feature/descricao-da-feature
```

### Passo 5: Abra um Pull Request

1. Vá para GitHub
2. Clique em "New Pull Request"
3. Selecione sua branch
4. Descreva as mudanças em detalhes
5. Clique em "Create Pull Request"

## 💻 Padrões de Código

### JavaScript/Node.js

- Use **const** e **let**, não **var**
- Indentação: 2 espaços
- Adicione comentários em código complexo
- Use nomes descritivos para variáveis e funções

```javascript
// ✅ BOM
const handleUserMessage = async (ctx) => {
  const userId = ctx.from.id;
  const message = ctx.message.text;
  // ...
};

// ❌ RUIM
const handle = async (c) => {
  const u = c.from.id;
  const m = c.message.text;
};
```

### Estrutura de Arquivos

```
src/
├── commands/          # Comandos do bot
├── middleware/        # Middlewares (autenticação, logs)
├── utils/            # Funções utilitárias
└── data/             # Dados persistentes
```

### Comentários

```javascript
/**
 * Descrição da função
 * @param {type} param - Descrição do parâmetro
 * @returns {type} Descrição do retorno
 */
const myFunction = (param) => {
  // Implementação
};
```

## 📨 Mensagens de Commit

### Formato

```
<tipo>(<escopo>): <assunto>

<corpo>

<rodapé>
```

### Tipos

- **feat**: Nova funcionalidade
- **fix**: Correção de bug
- **docs**: Alterações em documentação
- **style**: Formatação de código
- **refactor**: Refatoração de código
- **perf**: Melhorias de performance
- **test**: Adição de testes
- **chore**: Outras mudanças

### Exemplos

```bash
# Adicionar nova funcionalidade
git commit -m "feat(rpg): adiciona sistema de guildas"

# Corrigir bug
git commit -m "fix(economy): corrige cálculo de juros"

# Atualizar documentação
git commit -m "docs: atualiza guia de instalação"

# Refatoração
git commit -m "refactor(commands): simplifica lógica de comandos"
```

## 🔄 Pull Requests

### Antes de Enviar

- ✅ Atualize sua branch com a main
- ✅ Teste todas as mudanças
- ✅ Adicione comentários quando necessário
- ✅ Verifique se não há conflitos
- ✅ Escreva uma descrição clara

### Título do PR

```
[TIPO] Descrição clara e concisa
```

Exemplos:
- `[FEAT] Adiciona sistema de customização de perfil`
- `[FIX] Corrige erro na roleta`
- `[DOCS] Atualiza README com novos comandos`

### Descrição do PR

```markdown
## Descrição
Breve descrição do que foi feito.

## Tipo de Mudança
- [ ] Novo recurso
- [ ] Correção de bug
- [ ] Mudança em documentação
- [ ] Refatoração

## Como Testar
Instruções para testar as mudanças.

## Screenshots (se aplicável)
Imagens ou logs relevantes.

## Checklist
- [ ] Testei a mudança localmente
- [ ] Atualizei a documentação
- [ ] Não quebrei nada existente
- [ ] Segui os padrões de código
```

## 🐛 Reportando Bugs

### Antes de Reportar

- ✅ Verifique se o bug já não foi reportado
- ✅ Verifique se está usando a versão mais recente
- ✅ Teste em um ambiente limpo

### Template de Bug

```markdown
## Descrição do Bug
Descrição clara e concisa do bug.

## Passos para Reproduzir
1. Faça isso
2. Depois isso
3. Veja o erro

## Comportamento Esperado
O que deveria acontecer.

## Comportamento Atual
O que realmente acontece.

## Ambiente
- Node.js: X.X.X
- Sistema: Windows/Linux/Mac
- Token do Bot: [NÃO COMPARTILHE!]

## Logs/Screenshots
Inclua relevantes.
```

## 💡 Sugestões de Funcionalidades

### Template de Sugestão

```markdown
## Descrição
Descrição clara da feature.

## Problema Resolvido
Qual problema esta feature resolve?

## Solução Proposta
Como esta feature deveria funcionar?

## Exemplos
Exemplos de uso.

## Contexto Adicional
Informações extras.
```

## 🎯 Áreas de Contribuição

### Fáceis (Iniciantes)
- 📝 Melhorar documentação
- 🐛 Corrigir typos
- ✨ Melhorar mensagens de erro
- 📋 Adicionar comentários

### Médias
- 🔧 Corrigir bugs conhecidos
- ⚡ Otimizar funções
- 🎨 Melhorar UX dos comandos

### Avançadas
- 🆕 Novas funcionalidades complexas
- 🔌 Integração com APIs
- 📊 Novos sistemas (leveling, RPG, etc.)

## 📚 Recursos Úteis

- [Documentação do Telegraf.js](https://telegraf.js.org/)
- [Documentação do Telegram Bot API](https://core.telegram.org/bots/api)
- [Node.js Best Practices](https://nodejs.org/en/docs/)
- [Git Flow](https://www.atlassian.com/git/tutorials/comparing-workflows/gitflow-workflow)

## 🎓 Estrutura do Projeto

```
ram-telegram/
├── src/
│   ├── bot.js                 # Inicialização e handlers
│   ├── config.js              # Configurações
│   ├── commands/              # Comandos organizados
│   │   ├── admin.js
│   │   ├── economy.js
│   │   ├── group.js
│   │   ├── leveling.js
│   │   ├── menu.js
│   │   └── rpg.js
│   ├── middleware/
│   │   └── logger.js          # Sistema de logs
│   ├── utils/
│   │   ├── helpers.js         # Funções úteis
│   │   ├── levelingManager.js
│   │   └── rpgEngine.js
│   └── data/
│       └── rpg/               # Dados do RPG
├── index.js                   # Entry point
├── package.json
├── .env.example
├── .gitignore
└── README.md
```

## 🚫 O que NÃO fazer

- ❌ Envie o arquivo `.env` ou tokens
- ❌ Não faça grandes mudanças sem discussão prévia
- ❌ Não remova funcionalidades existentes sem motivo
- ❌ Não ignore aviso de erros
- ❌ Não misture múltiplas features em um PR

## 🤔 Dúvidas?

- 📧 Abra uma issue com a tag `question`
- 💬 Pergunte nos comentários do PR
- 🐦 Contato: [@corvo_dev](https://t.me/corvo_dev)

## 🏆 Contribuidores

Todos os contribuidores serão reconhecidos! Obrigado por ajudar a melhorar o RAM-BOT-TELEGRAM! ❤️

---

**Feliz contribuindo!** 🚀
