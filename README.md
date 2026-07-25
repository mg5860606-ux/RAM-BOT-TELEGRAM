<div align="center">
  <img src="banner.svg" alt="RAM-BOT-TELEGRAM" width="100%">
</div>

# 🤖 RAM-BOT-TELEGRAM

Bot multifuncional para Telegram com arquitetura modular, menus administrativos, proteção de grupos e recursos extras como boas-vindas, anti-link, anti-porno e organização por pastas específicas em src.

## ✨ Recursos principais

- Menu principal e menu administrativo
- Comandos para gerenciar grupos e membros
- Proteções automáticas com anti-link e anti-porno
- Boas-vindas para novos participantes
- Estrutura organizada para expansão de comandos e utilidades

## 📋 Requisitos

- Node.js 16 ou superior
- npm ou yarn
- Token do bot obtido no [@BotFather](https://t.me/BotFather)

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

### 3. Configure o arquivo .env
```bash
cp .env.example .env
```

Edite o arquivo `.env` com suas credenciais:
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

Para desenvolvimento com reinicialização automática:
```bash
npm run dev
```

## 🔧 Variáveis de ambiente

| Variável | Descrição | Obrigatório |
|----------|-----------|------------|
| `BOT_TOKEN` | Token do bot gerado pelo BotFather | ✅ |
| `OWNER_ID` | ID do dono do bot | ✅ |
| `BOT_NAME` | Nome exibido para o bot | ❌ |
| `OWNER_NAME` | Nome do responsável pelo bot | ❌ |
| `PREFIX` | Prefixo de comandos (opcional) | ❌ |
| `CHANNEL_ID` | ID de canal opcional | ❌ |
| `GROUP_ID` | ID de grupo opcional | ❌ |

## 🗂️ Estrutura do projeto

- `src/bot.js` — inicialização e registro dos comandos
- `src/config.js` — leitura das variáveis de ambiente
- `src/adm/` — módulos de administração e proteção
- `src/menus/` — menus interativos do bot
- `src/utils/` — utilidades auxiliares

## 📝 Logs

Os logs são registrados com categoria e timestamp para facilitar o acompanhamento do funcionamento.

## 🤝 Contribuindo

Faça um fork, crie uma branch para sua alteração e envie um pull request.

```bash
git checkout -b feature/minha-feature
git commit -m "Adiciona minha feature"
git push origin feature/minha-feature
```

## 📄 Licença

MIT — consulte o arquivo LICENSE para detalhes.

## 👤 Autor

**CORVO DEV**

- GitHub: [@mg5860606-ux](https://github.com/mg5860606-ux)
- Telegram: [@corvo_dev](https://t.me/corvo_dev)

## ⚠️ Aviso de segurança

Nunca compartilhe seu `BOT_TOKEN` ou `OWNER_ID` em repositórios públicos. Mantenha as informações sensíveis em um arquivo `.env` local.

---

**Status:** 🟢 Ativo e funcional  
**Última atualização:** 25/07/2026  
**Versão:** 1.0.0
