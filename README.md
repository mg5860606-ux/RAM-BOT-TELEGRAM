<div align="center">
  <img src="banner.svg" alt="RAM BOT - TELEGRAM" width="100%">
</div>

<br>

<div align="center">
  <img src="https://img.shields.io/badge/vers%C3%A3o-1.0.0-ff6b9d?style=for-the-badge&labelColor=1a0a2e" alt="Version" />
  <img src="https://img.shields.io/badge/status-ativo-00d4ff?style=for-the-badge&labelColor=1a0a2e" alt="Status" />
  <img src="https://img.shields.io/badge/Node.js-18%2B-7b2ff7?style=for-the-badge&labelColor=1a0a2e" alt="Node.js" />
  <img src="https://img.shields.io/badge/licen%C3%A7a-MIT-c44dff?style=for-the-badge&labelColor=1a0a2e" alt="License" />
</div>

<h1 align="center">🤖 RAM BOT — Telegram Edition</h1>
<p align="center">
  <strong>Um bot poderoso, elegante e cheio de recursos para transformar seu grupo em uma experiência completa.</strong>
</p>

<p align="center">
  🔥 Moderação inteligente • 🎮 Entretenimento • 🧠 IA • 🛡️ Segurança • ⚡ Automação
</p>

---

## 🌟 O que é esse projeto?

O RAM BOT é um bot multifuncional para Telegram pensado para trazer uma combinação perfeita de:

- segurança para grupos;
- automações úteis para administradores;
- comandos divertidos para membros;
- integração com IA para interação e proteção.

Ele nasceu para ser modular, expansível e com uma identidade forte, já pronto para crescer com novas funções.

> 🎯 Inspirado no Bochecha-ia WhatsApp Bot, agora com uma versão robusta e moderna no Telegram.

---

## ✨ Recursos principais

### 🛡️ Moderação e proteção
- `/ban` — bane membros do grupo
- `/antilink` — bloqueia links automaticamente
- `/antiporno` — detecta conteúdo NSFW com IA
- `/mute` / `/desmute` — controla silêncio de membros
- `/promover` / `/rebaixar` — gerencia administradores
- `/advertencia` — sistema de advertências
- `/fechar` / `/abrir` — controla o acesso ao grupo
- `/soadm` — limita o uso a administradores
- `/x9` — detecta mensagens apagadas
- `/totag` — marca todos do grupo
- `/avisar` — envia aviso direto no privado

### 🎮 Diversão e interação
- `/ia` — conversa com a IA Gemini
- `/play` — baixa música do YouTube
- `/playvid` — baixa vídeo do YouTube
- `/jogov` — jogo da velha multiplayer
- `/eununca` — enquete divertida
- `/enquete` — cria enquetes rápidas
- `/perfil` — perfil com nível e estatísticas
- `/rankativo` — ranking de atividade do grupo

### ⚙️ Utilitários
- `/clima` — clima de qualquer cidade
- `/encurtar` — encurta links
- `/s` — cria sticker a partir de imagem
- `/toimg` — transforma sticker em imagem
- `/ping` — mede a latência do bot
- `/menu` — abre o menu principal
- `/dono` — informações do criador
- `/alugar` — planos de aluguel
- `/channel` — canal oficial
- `/status` — status do grupo

---

## 🚀 Instalação rápida

### Pré-requisitos
- Node.js 18 ou superior
- npm ou yarn
- Token de bot no [@BotFather](https://t.me/BotFather)

### Passo a passo

```bash
git clone https://github.com/mg5860606-ux/RAM-BOT-TELEGRAM.git
cd ram-telegram
npm install
cp .env.example .env
```

### Configuração do arquivo .env

```env
BOT_TOKEN=seu_token_aqui
OWNER_ID=seu_id_do_telegram
BOT_NAME=RamBot
OWNER_NAME=CORVO291
GEMINI_API_KEY=sua_chave_google
CHANNEL_LINK=https://t.me/seucanal
GROUP_LINK=https://t.me/seugrupo
```

### Iniciar

```bash
npm start
```

Para desenvolvimento com reinicialização automática:

```bash
npm run dev
```

> 💡 A variável `GEMINI_API_KEY` é necessária para os recursos de IA e anti-porno.

---

## 🧠 IA integrada

O projeto conta com integração com o Google Gemini para recursos como:

| Recurso | Descrição |
|---------|-----------|
| `/ia` | chat com IA inteligente e divertida |
| `/antiporno` | análise de imagens para detectar conteúdo NSFW |

Obtenha a chave gratuita em [aistudio.google.com](https://aistudio.google.com).

---

## 🏗️ Estrutura do projeto

```text
ram-telegram/
├── index.js
├── banner.svg
├── package.json
├── package-lock.json
├── .env.example
├── .gitignore
├── README.md
├── src/
│   ├── bot.js
│   ├── config.js
│   ├── adm/
│   ├── data/
│   ├── dono/
│   ├── ia/
│   ├── media/
│   ├── membros/
│   ├── menus/
│   ├── middleware/
│   └── utils/
```

---

## 🤝 Contribuindo

Contribuições são bem-vindas. Se quiser melhorar o bot, siga o fluxo:

```bash
git checkout -b feature/minha-feature
git commit -m "✨ Adiciona: minha feature"
git push origin feature/minha-feature
```

Depois abra um Pull Request.

---

## 👤 Autor

<div align="center">
  <strong>CORVO291</strong><br>
  <a href="https://github.com/mg5860606-ux">GitHub</a> • <a href="https://t.me/CORVO291">Telegram</a>
</div>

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
