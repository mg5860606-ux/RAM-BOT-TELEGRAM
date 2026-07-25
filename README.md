<div align="center">
  <img src="banner.svg" alt="RAM BOT - TELEGRAM" width="100%">
</div>

<br>

<div align="center">
  
  ![Version](https://img.shields.io/badge/vers%C3%A3o-1.0.0-ff6b9d?style=for-the-badge&labelColor=1a0a2e)
  ![Status](https://img.shields.io/badge/status-ativo-00d4ff?style=for-the-badge&labelColor=1a0a2e)
  ![Node](https://img.shields.io/badge/Node.js-18%2B-7b2ff7?style=for-the-badge&labelColor=1a0a2e)
  ![License](https://img.shields.io/badge/licen%C3%A7a-MIT-c44dff?style=for-the-badge&labelColor=1a0a2e)

  <p align="center">
    <b>🤖 RAM BOT — Telegram Edition</b><br>
    <i>Bot multifuncional com moderação, diversão, IA e proteção para seu grupo! 🌸</i>
  </p>
</div>

---

## 🌟 Sobre

O **RAM BOT** é um bot completo para Telegram focado em **segurança, diversão e praticidade**. Com módulos de moderação automática, anti-link, anti-porno, economia, RPG, IA integrada e muito mais — tudo em uma estrutura organizada e fácil de expandir.

> 🎯 Inspirado no Ram-MD WhatsApp Bot, agora poderoso no Telegram!

---

## ✨ Funcionalidades

### 🛡️ Moderação & Segurança
| Comando | Descrição |
|---------|-----------|
| `/ban` | Banir membro do grupo |
| `/antilink` | Bloqueia links automaticamente |
| `/antiporno` | Detecta e apaga conteúdo NSFW (IA Gemini) |
| `/mute` / `/desmute` | Silenciar / reativar membro |
| `/promover` / `/rebaixar` | Gerenciar administradores |
| `/adverter` | Sistema de advertências (3 = ban) |
| `/fechar` / `/abrir` | Fechar / abrir grupo |
| `/soadm` | Modo apenas administradores |
| `/x9` | Detecta mensagens apagadas |
| `/d` | Apagar mensagem (admin) |
| `/totag` | Marcar todos do grupo |
| `/avisar` | Enviar aviso no privado do membro |

### 🎮 Diversão & Entretenimento
| Comando | Descrição |
|---------|-----------|
| `/ia` | Converse com a IA Gemini 🧠 |
| `/play` | Baixar música do YouTube 🎵 |
| `/playvid` | Baixar vídeo do YouTube 🎬 |
| `/jogov` | Jogo da Velha multiplayer 👾 |
| `/eununca` | Enquete "Eu Nunca" 🍸 |
| `/enquete` | Enquete aleatória 📊 |
| `/perfil` | Seu perfil com nível e estatísticas 👤 |
| `/rankativo` | Ranking de atividade do grupo 🏆 |

### 🛠️ Utilitários
| Comando | Descrição |
|---------|-----------|
| `/clima` | Clima de qualquer cidade 🌤️ |
| `/encurtar` | Encurtador de links 🔗 |
| `/s` | Criar figurinha a partir de foto 🖼️ |
| `/toimg` | Converter figurinha de volta em foto |
| `/ping` | Latência do bot 🏓 |
| `/menu` | Menu principal 📋 |
| `/dono` | Informações do criador 👑 |
| `/alugar` | Planos de aluguel do bot 💎 |
| `/channel` | Canal oficial do bot 📢 |
| `/status` | Status das configurações do grupo 📊 |

---

## 🚀 Instalação

### Pré-requisitos
- **Node.js** 18 ou superior
- **npm** ou **yarn**
- Token do bot ([@BotFather](https://t.me/BotFather))

### Passo a passo

```bash
# 1. Clone o repositório
git clone https://github.com/mg5860606-ux/RAM-BOT-TELEGRAM.git
cd ram-telegram

# 2. Instale as dependências
npm install

# 3. Configure o ambiente
cp .env.example .env
```

### ⚙️ Configuração (.env)

Edite o arquivo `.env` com suas credenciais:

```env
# ─── OBRIGATÓRIO ───
BOT_TOKEN=seu_token_aqui
OWNER_ID=seu_id_do_telegram

# ─── OPCIONAL ───
BOT_NAME=RamBot
OWNER_NAME=SeuNome
GEMINI_API_KEY=chave_para_ia_e_anti_porno
CHANNEL_LINK=https://t.me/seucanal
GROUP_LINK=https://t.me/seugrupo
```

> 💡 Para obter a **GEMINI_API_KEY** (necessária para `/ia` e `/antiporno`):
> 1. Acesse [aistudio.google.com](https://aistudio.google.com)
> 2. Crie sua chave gratuitamente
> 3. Cole no .env

### ▶️ Iniciar

```bash
# Produção
npm start

# Desenvolvimento (com nodemon - reinicia automático)
npm run dev
```

---

## 🏗️ Estrutura do Projeto

```
📁 ram-telegram/
├── 📄 index.js              # Ponto de entrada
├── 📄 banner.svg            # Banner animado
├── 📁 src/
│   ├── 📄 bot.js            # Configuração e registro de comandos
│   ├── 📄 config.js          # Variáveis de ambiente
│   │
│   ├── 📁 adm/               # 📋 Comandos de administração
│   │   ├── antilink.js       # Bloqueio de links
│   │   ├── antiporno.js      # Detecção NSFW (Gemini)
│   │   ├── ban.js            # Sistema de ban
│   │   ├── mute.js           # Silenciar membros
│   │   ├── promover.js       # Promover/rebaixar admins
│   │   ├── delete.js         # Apagar mensagens
│   │   ├── grupo.js          # Fechar/abrir grupo
│   │   ├── soadm.js          # Modo só admin
│   │   ├── totag.js          # Marcar todos
│   │   ├── bemvindo.js       # Mensagens de boas-vindas
│   │   ├── advertencia.js    # Sistema de advertências
│   │   ├── x9.js             # Detector de msgs apagadas
│   │   └── atividade.js      # Rastreio de atividade
│   │
│   ├── 📁 membros/           # 👥 Comandos para membros
│   │   ├── ia.js             # Inteligência artificial (Gemini)
│   │   ├── play.js           # Download de música
│   │   ├── playvid.js        # Download de vídeo
│   │   ├── jogovelha.js      # Jogo da velha
│   │   ├── eununca.js        # Eu nunca
│   │   ├── enquete.js        # Enquetes aleatórias
│   │   ├── perfil.js         # Perfil do usuário
│   │   ├── rankativo.js      # Ranking de atividade
│   │   ├── clima.js          # Clima por cidade
│   │   ├── ping.js           # Latência do bot
│   │   ├── sticker.js        # Criar figurinhas
│   │   ├── toimg.js          # Figurinha → foto
│   │   ├── encurtar.js       # Encurtar links
│   │   ├── channel.js        # Canal do bot
│   │   ├── dono.js           # Info do criador
│   │   ├── alugar.js         # Planos de aluguel
│   │   ├── avisar.js         # Avisar membro no PV
│   │   └── status.js         # Status do grupo
│   │
│   ├── 📁 menus/             # 📋 Menus interativos
│   │   ├── menu.js           # Menu principal (/menu)
│   │   └── menuadm.js        # Menu admin (/menuadm)
│   │
│   ├── 📁 utils/             # 🔧 Utilitários
│   │   ├── helpers.js        # Funções auxiliares
│   │   └── usernameCache.js  # Cache de @usernames
│   │
│   ├── 📁 middleware/        # 🛡️ Middlewares
│   │   └── logger.js         # Sistema de logging
│   │
│   ├── 📁 data/              # 💾 Dados persistentes
│   │   ├── banned.json       # Usuários banidos
│   │   ├── users.json        # Dados de usuários
│   │   └── atividade.json    # Registro de atividade
│   │
│   └── 📁 media/             # 🖼️ Mídias
│       └── menu.jpg          # Imagem do menu
│
├── 📄 .env                   # Credenciais (não versionar!)
├── 📄 .env.example           # Exemplo de configuração
├── 📄 package.json
└── 📄 README.md              # Você está aqui
```

---

## 🧠 Inteligência Artificial

O bot conta com **Google Gemini 2.5 Flash** integrado para:

| Recurso | Descrição | Precisa de chave? |
|---------|-----------|:---:|
| `/ia` | Chat com IA sarcástica e divertida | ✅ |
| `/antiporno` | Detecção de conteúdo NSFW em imagens | ✅ |

> 🔑 Obtenha sua chave gratuita em [aistudio.google.com](https://aistudio.google.com)

---

## 📸 Demonstração

<div align="center">
  
| Menu Principal | Perfil do Usuário | IA |
|:---:|:---:|:---:|
| 🌸 Menu estilizado com foto | 👤 Níveis, stats e progresso | 🤖 Converse com a IA |
| `/play` Música | `/clima` Clima | `/jogov` Jogo da Velha |
</div>

---

## 🤝 Contribuindo

Contribuições são bem-vindas! Siga os passos:

```bash
# 1. Fork o projeto
# 2. Crie sua branch
git checkout -b feature/minha-feature

# 3. Commit suas mudanças
git commit -m "✨ Adiciona: minha incrível feature"

# 4. Push para a branch
git push origin feature/minha-feature

# 5. Abra um Pull Request
```

---

## 👤 Autor

<div align="center">
  
**CORVO291** 🦇

[![GitHub](https://img.shields.io/badge/GitHub-@mg5860606--ux-1a0a2e?style=for-the-badge&logo=github&logoColor=ff6b9d)](https://github.com/mg5860606-ux)
[![Telegram](https://img.shields.io/badge/Telegram-@CORVO291-1a0a2e?style=for-the-badge&logo=telegram&logoColor=00d4ff)](https://t.me/CORVO291)

</div>

---

## ⚠️ Aviso de Segurança

> 🔒 **NUNCA** compartilhe seu `BOT_TOKEN`, `OWNER_ID` ou `GEMINI_API_KEY` publicamente!
>
> Mantenha todas as credenciais no arquivo `.env` (que está no `.gitignore`).

---

## 📄 Licença

Este projeto está sob a licença **MIT** — veja o arquivo `LICENSE` para detalhes.

---

<div align="center">
  
**🌸 RAM BOT — Telegram Edition 🌸**  
*Feito com 💜 e ☕ por CORVO291*

![Animação](https://img.shields.io/badge/🚀%20Sempre%20em%20evolução-ff6b9d?style=flat-square&labelColor=1a0a2e)

</div>
