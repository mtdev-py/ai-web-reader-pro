<div align="center">

# 🧠 AI Web Reader Pro

### Extensão Chrome com IA para leitura inteligente de qualquer página web

[![Chrome Extension](https://img.shields.io/badge/Chrome-Extension-4285F4?style=for-the-badge&logo=googlechrome&logoColor=white)](https://developer.chrome.com/docs/extensions/)
[![TypeScript](https://img.shields.io/badge/TypeScript-007ACC?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)](https://react.dev/)
[![TailwindCSS](https://img.shields.io/badge/Tailwind_CSS-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)
[![Manifest V3](https://img.shields.io/badge/Manifest-V3-green?style=for-the-badge)](https://developer.chrome.com/docs/extensions/mv3/)

<br/>

**Extraia conteúdo de qualquer página** · **Leia texto dentro de imagens (OCR)** · **Resuma com IA** · **Ouça com voz humana natural**

</div>

---

## ✨ Funcionalidades

### 📄 Extração Inteligente de Conteúdo
- Algoritmo híbrido de extração DOM com **scoring por densidade textual**
- Remoção automática de ruído: ads, menus, footers, popups, cookies, sidebars
- Preservação de headings, listas, tabelas e blockquotes
- Detecção de idioma e cálculo de tempo de leitura

### 👁 OCR Vision — Leitura de Imagens
- **Scan de página completa** com scroll automático + screenshots
- Lê texto de **imagens, questões de cursos, conteúdo anti-cópia**
- Usa **GPT-4o Vision** ou **Gemini Vision** para OCR de alta precisão
- Deduplicação inteligente de conteúdo sobreposto entre capturas

### 🤖 IA Avançada
| Ação | Descrição |
|------|-----------|
| **Summarize** | Resume o conteúdo mantendo informações essenciais |
| **Explain** | Explica de forma didática como um professor |
| **Simplify** | Reescreve em linguagem simples e objetiva |
| **Ask Page** | Chat interativo — faça perguntas sobre o conteúdo |

### 🔊 Text-to-Speech (ElevenLabs)
- Voz humana natural via **ElevenLabs API**
- Controles completos: play, pause, stop, volume, velocidade (0.5x–2x), seek
- **Áudio persiste quando o popup fecha** (offscreen document)
- Cache de áudio local para reprodução instantânea

### 💾 Persistência de Estado
- Resultados de extração e respostas IA **sobrevivem ao fechar/reabrir** o popup
- Histórico de leituras (últimas 100 entradas)
- Configurações salvas permanentemente

---

## 🚀 Instalação

### Pré-requisitos
- [Node.js](https://nodejs.org/) 18+
- [Google Chrome](https://www.google.com/chrome/) ou Chromium

### 1. Clonar e buildar

```bash
git clone https://github.com/mtdev-py/ai-web-reader-pro.git
cd ai-web-reader-pro
npm install
npm run build
```

### 2. Carregar no Chrome

1. Abra `chrome://extensions/`
2. Ative o **Modo do desenvolvedor** (canto superior direito)
3. Clique em **"Carregar sem compactação"**
4. Selecione a pasta **`dist/`** do projeto

### 3. Fixar na barra

Clique no ícone 🧩 → encontre **AI Web Reader Pro** → clique no 📌

---

## ⚙️ Configuração

Clique no ícone da extensão → **⚙️** ou acesse a página de opções.

### API Keys

| Serviço | Para quê | Onde obter | Custo |
|---------|----------|------------|-------|
| **OpenAI** | Resumo, explicação, OCR | [platform.openai.com/api-keys](https://platform.openai.com/api-keys) | Pago |
| **Google Gemini** | Resumo, explicação, OCR | [aistudio.google.com/apikey](https://aistudio.google.com/apikey) | **Gratuito** ✨ |
| **ElevenLabs** | Voz humana (TTS) | [elevenlabs.io](https://elevenlabs.io) | Free tier |

> 💡 **Dica:** Use **Gemini** para começar — API key gratuita com suporte a Vision/OCR.

### Opções disponíveis

| Campo | Descrição |
|-------|-----------|
| AI Provider | OpenAI (GPT-4o Mini) ou Google Gemini (2.0 Flash) |
| API Key | Chave do provider selecionado |
| ElevenLabs Key | Para funcionalidade de voz |
| Voice ID | ID da voz ElevenLabs desejada |
| Model | Modelo TTS (Multilingual v2, Turbo v2.5) |
| Theme | Light / Dark / System |
| Backend Proxy | URL do proxy opcional para proteger API keys |

---

## 📖 Como Usar

### Modo Rápido — Texto HTML
1. Abra qualquer página (artigo, blog, documentação)
2. Clique no ícone da extensão
3. Clique **Extract Text**
4. Escolha: **Summarize**, **Explain**, **Simplify** ou **Ask**
5. Clique **Speak** para ouvir

### Modo OCR — Texto em Imagens
1. Abra uma página com conteúdo em imagem (cursos, e-books protegidos)
2. Clique **Scan Page** (botão amarelo)
3. Aguarde o processamento (10-30s)
4. Clique **Speak** e faça outra coisa enquanto ouve 🎧

---

## 🏗️ Arquitetura

```
src/
├── types/index.ts            # Tipos TypeScript
├── utils/
│   ├── logger.ts             # Logger estruturado
│   ├── errorHandler.ts       # Erros + retry exponencial
│   └── rateLimiter.ts        # Rate limiting sliding window
├── services/
│   ├── storageService.ts     # Chrome Storage wrapper
│   ├── aiProvider.ts         # Abstração IA + prompts
│   ├── openaiService.ts      # OpenAI GPT-4o
│   ├── geminiService.ts      # Google Gemini 2.0 Flash
│   ├── elevenlabsService.ts  # ElevenLabs TTS
│   └── ocrService.ts         # OCR via Vision AI
├── content/
│   ├── domExtractor.ts       # Extração DOM inteligente
│   ├── readabilityEngine.ts  # Limpeza e normalização
│   └── contentScript.ts      # Script injetado on-demand
├── background/
│   └── background.ts         # Service worker central
├── offscreen/
│   └── offscreen.ts          # Player de áudio persistente
├── hooks/                    # React hooks customizados
├── components/               # Componentes UI React
├── popup/                    # UI principal
└── options/                  # Página de configurações
```

---

## 🔒 Segurança

- API keys armazenadas localmente no `chrome.storage.local`
- Suporte a backend proxy para ocultar keys
- Permissões mínimas: `activeTab`, `scripting`, `storage`, `offscreen`
- Rate limiting e request timeout em todas as chamadas

---

## 🛠️ Desenvolvimento

```bash
npm install    # Instalar dependências
npm run build  # Build para produção
npm run dev    # Build com watch
```

---

## 📄 Licença

MIT © [mtdev-py](https://github.com/mtdev-py)
