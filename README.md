<div align="center">
  <img src="banner.svg" alt="RAM-BOT-TELEGRAM" width="100%">
</div>

# 🤖 RAM-BOT-TELEGRAM

Um bot multifuncional para Telegram baseado no projeto **Ram-MD WhatsApp Bot**, com sistema de leveling, RPG, economia, comandos de admin e muito mais!

## 📋 Requisitos

- **Node.js** 16.0.0 ou superior
- **npm** ou **yarn**
- **Token do Bot** do Telegram (obtenha em [@BotFather](https://t.me/BotFather))

## 🚀 Instalação

### 1. Clone o repositório
```bash
git clone https://github.com/mg5860606-ux/RAM-BOT-TELEGRAM.git
cd ram-telegram
```

### 2. Instale as dependências
```bash
npm install
```

### 3. Configure o arquivo `.env`
```bash
cp .env.example .env
```

Edite o arquivo `.env` e preencha:
```env
BOT_TOKEN=seu_token_do_botfather_aqui
OWNER_ID=seu_id_do_telegram
BOT_NAME=RamBot
OWNER_NAME=CORVO DEV
```

### 4. Inicie o bot
```bash
npm start
```

Para desenvolvimento com auto-reload:
```bash
npm run dev
```

## 📱 Funcionalidades

### 🎮 Sistema de Leveling
- Ganhe XP por mensagens
- Suba de nível e ganhe reputação
- `ranking` - Veja o ranking do servidor
- `perfil` - Veja seu perfil e estatísticas
- `reputacao` - Dê reputação para membros

### 💰 Sistema de Economia
- `daily` - Colete recompensa diária
- `work` - Trabalhe e ganhe ouro
- `mine` - Minere e ganhe ouro
- `roleta` - Jogue na roleta
- `depositar/dep` - Deposite ouro
- `sacar` - Saque ouro

### 🗡️ Sistema de RPG
- Escolha uma classe (Guerreiro, Assassino, Mago, Arqueiro, Caçador das Sombras)
- Explore dungeons e combata monstros
- Equipe armas e armaduras
- Forme guildas com outros jogadores
- `rpg` - Acesse o menu principal do RPG

### 👑 Comandos de Admin
- `ban` - Banir usuário
- `unban` - Desbanir usuário
- `broadcast` - Enviar mensagem para todos
- `say` - Fazer o bot falar
- `eval` - Executar código JavaScript (apenas dono)

### 📊 Utilitários
- `ping` - Veja a latência do bot
- `info` - Informações do bot
- `avatar` - Veja o avatar de um usuário
- `menu` - Menu principal do bot

### 🛡️ Proteção de Grupos
- **Anti-Link** automático
- `antilink` - Configurar proteção de links
- `lista` - Listar membros do grupo
- `bemvindo` - Mensagem de boas-vindas

## 📁 Estrutura do Projeto

```
ram-telegram/
├── src/
│   ├── bot.js                 # Inicialização do bot
│   ├── config.js              # Configurações
│   ├── commands/
│   │   ├── admin.js           # Comandos de admin
│   │   ├── economy.js         # Sistema de economia
│   │   ├── group.js           # Proteção de grupos
│   │   ├── leveling.js        # Sistema de leveling
│   │   ├── menu.js            # Menu principal
│   │   └── rpg.js             # Sistema de RPG
│   ├── middleware/
│   │   └── logger.js          # Sistema de logs
│   └── utils/
│       ├── helpers.js         # Funções auxiliares
│       ├── levelingManager.js # Gerenciador de leveling
│       └── rpgEngine.js       # Motor do RPG
├── index.js                   # Entry point
├── package.json
├── .env.example
└── README.md
```

## ⚙️ Configuração Avançada

### Classes do RPG

| Classe | HP | Força | Defesa | Agilidade | Magia |
|--------|----|----|--------|-----------|-------|
| Guerreiro | 120 | 12 | 7 | 4 | 2 |
| Assassino | 95 | 10 | 4 | 11 | 3 |
| Mago | 85 | 4 | 3 | 5 | 13 |
| Arqueiro | 100 | 9 | 5 | 9 | 4 |
| Caçador das Sombras | 130 | 13 | 8 | 10 | 10 |

### Monstros

- **Goblin Sombrio** - HP: 85, ATK: 12, DEF: 4, EXP: 35, Ouro: 60
- **Lobo de Presas** - HP: 95, ATK: 14, DEF: 5, EXP: 40, Ouro: 70
- **Esqueleto Guerreiro** - HP: 110, ATK: 16, DEF: 7, EXP: 55, Ouro: 90
- **Orc Berserker** - HP: 140, ATK: 20, DEF: 8, EXP: 75, Ouro: 120

### Cooldowns

```javascript
{
  command: 3000,        // 3 segundos
  daily: 86400000,      // 24 horas
  work: 3600000,        // 1 hora
  mine: 300000,         // 5 minutos
  fight: 60000          // 1 minuto
}
```

## 🔧 Variáveis de Ambiente

| Variável | Descrição | Obrigatório |
|----------|-----------|------------|
| `BOT_TOKEN` | Token do BotFather | ✅ |
| `OWNER_ID` | ID do dono do bot | ✅ |
| `BOT_NAME` | Nome do bot | ❌ |
| `OWNER_NAME` | Nome do dono | ❌ |
| `CHANNEL_ID` | ID do canal (opcional) | ❌ |
| `GROUP_ID` | ID do grupo (opcional) | ❌ |

## 📝 Logs

Os logs são salvos com timestamp e categorização:
- ✅ OK - Operação bem-sucedida
- ⚠️ WARN - Aviso
- ❌ ERROR - Erro
- ℹ️ INFO - Informação
- 🔗 CONNECTION - Conexão

## 🤝 Contribuindo

Faça um fork do projeto, crie uma branch para sua feature e envie um pull request!

```bash
git checkout -b feature/MinhaFeature
git commit -am 'Adiciona MinhaFeature'
git push origin feature/MinhaFeature
```

## 📄 Licença

MIT - Veja o arquivo LICENSE para detalhes

## 👤 Autor

**CORVO DEV**

- GitHub: [@mg5860606-ux](https://github.com/mg5860606-ux)
- Telegram: [@corvo_dev](https://t.me/corvo_dev)

## 🙏 Agradecimentos

- Baseado no projeto [Ram-MD WhatsApp Bot](https://github.com/ramdanks/Ram-MD)
- Desenvolvido com ❤️ usando [Telegraf.js](https://telegraf.js.org/)

## ⚠️ Aviso de Segurança

**NUNCA** compartilhe seu `BOT_TOKEN` ou `OWNER_ID` em repositórios públicos. Use um arquivo `.env` local e adicione à `.gitignore`.

---

**Status:** 🟢 Ativo e Funcional  
**Última Atualização:** 25/07/2026  
**Versão:** 1.0.0
