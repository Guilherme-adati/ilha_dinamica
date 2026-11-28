# 🏝️ Ilha Dinâmica Studio (Windows & Linux)

![Platform](https://img.shields.io/badge/Plataforma-Windows%20%7C%20Linux-7c3aed?style=for-the-badge)
![Stack](https://img.shields.io/badge/Stack-Electron%20%2B%20React%2019%20%2B%20TypeScript-0ea5e9?style=for-the-badge)
![Native](https://img.shields.io/badge/Bridge%20Nativa-.NET%208%20WinRT%20%7C%20D--Bus-10b981?style=for-the-badge)
![Animation](https://img.shields.io/badge/F%C3%ADsica-Framer%20Motion%2060%2F120%20FPS-f43f5e?style=for-the-badge)

Uma **Ilha Dinâmica (*Dynamic Island*)** multiplataforma para **Windows e Linux**, construída com animações de física de mola (*spring physics*) a 60/120 FPS, integração nativa profunda com o sistema operacional e um **Estúdio Visual Totalmente Personalizável** com *preview* em tempo real.

O aplicativo roda de forma leve e silenciosa na **Bandeja do Sistema (*System Tray*)**, oferecendo controle rápido de músicas, volume, **mute/desmute do microfone** e central de mensagens dos aplicativos que você escolher — sem atrapalhar as janelas e abas do seu computador graças ao **Modo Fantasma Atravessável (*Smart Ghost Click-Through*)**.

---

## ✨ Principais Recursos

### 🎭 4 Formatos & 3 Estágios Elásticos (`Compacta -> Hover -> Expandida`)
- **Pílula Flutuante (Estilo iPhone)**: Cápsula arredondada com brilho ambiente extraído da capa da música.
- **Ilha "Bolinha" (*Floating Bubble*)**: Círculo compacto flutuante com capa do álbum girando, ondas sonoras no centro, anel luminoso de status do microfone (verde ativo / vermelho mutado) e badge numérico de notificações, que se estica organicamente no painel completo ao interagir.
- **Notch de Topo (Estilo MacBook Pro)**: Encaixado no topo do monitor com cantos superiores retos.
- **Card Moderno**: Painel flutuante estilo widget desktop.

### 👻 Modo Fantasma Atravessável Inteligente (*Ghost Click-Through*)
- **Não bloqueia suas abas e menus**: Em repouso, a Ilha fica translúcida (`30%` de opacidade padrão, ajustável) e mantém o *click-through* ativo mesmo sobre o corpo da ilha. Se você mover o mouse rápido e clicar em uma aba do navegador que está **exatamente atrás da ilha**, o clique passa 100% direto para a aba!
- **Despertar Híbrido**:
  - **Com Tecla `Alt`**: Passe o mouse segurando `Alt` para acordar a ilha instantaneamente (`0ms`).
  - **Estacionando o Mouse (`0.6s`)**: Pare o cursor no centro da ilha por `0.6s` (tempo configurável) para preenchimento da barra luminosa e ativação completa dos controles.
- **Acender em Eventos**: Quando chega uma mensagem ou o volume/microfone muda, a opacidade sobe automaticamente para leitura clara, mantendo o clique atravessável.
- **Política Inteligente**: Pode ficar **Sempre Ativo**, **Ativo Apenas Quando Houver Janela Maximizada** (detectado via Win32 `IsZoomed` / X11 `_NET_WM_STATE_MAXIMIZED`) ou **Desativado**.

### 🖱️ Arraste Livre com o Mouse (*Free Drag & Drop* a 120 FPS)
- **Posicione onde quiser**: Clique, segure e arraste a pílula ou a bolinha para qualquer ponto da tela ou entre múltiplos monitores.
- **Adaptação Inteligente de Borda**: Se posicionada na metade inferior da tela, a ilha passa automaticamente a **expandir para cima** para nunca cortar na borda do monitor.
- **Trava de Posição & Reset**: Botão de cadeado para travar a posição atual e botão *"Centralizar no Topo"* com 1 clique.

### 🎵 Mídia, Volume no Scroll & Controle de Microfone
- **Sincronização Nativa de Mídia**: Compatível com Spotify, YouTube (Chrome/Edge/Brave/Firefox), Apple Music, VLC e qualquer player via `SMTC` (Windows) ou `MPRIS2` (Linux).
- **Cor Dinâmica da Capa**: Extrai automaticamente a cor vibrante da capa do álbum para iluminar as ondas sonoras (*waveform*), barra de progresso e brilho externo (*ambient glow*).
- **Volume no Scroll & Teclado**: Gire o scroll do mouse sobre a ilha para alterar o volume instantaneamente ou use as teclas multimídia do teclado para acionar o mini-OSD na ilha.
- **Mute/Desmute do Microfone**: Controle nativo do microfone padrão do sistema (`CoreAudio eCapture` no Windows / `PipeWire & PulseAudio Source` no Linux) via botão rápido na ilha, ícone na bandeja ou atalho global `Ctrl+Shift+M`.

### 💬 Central de Mensagens & Modo Privacidade
- **Filtro Inteligente por Aplicativo**: Escolha quais apps podem exibir mensagens na ilha (**WhatsApp, Discord, Telegram, Slack, Microsoft Teams, Outlook, Navegadores**), com **auto-descoberta** de novos aplicativos que emitirem notificações no sistema e filtro opcional por palavra-chave/remetente.
- **Modo Privacidade**: Borra o conteúdo das mensagens com *blur* e só revela o texto quando você passa o mouse por cima.

### 🎨 Estúdio de Personalização & Simulador Ao Vivo
- **Edição em Tempo Real**: Altere larguras, alturas, arredondamento, monitor, cores, opacidade, intensidade do *backdrop blur* (`px`), física da mola (`Stiffness` e `Damping`), JSON Import/Export e CSS customizado vendo a Ilha reagir na hora.
- **Simulador Integrado**: Dispare músicas com diferentes paletas de cores e notificações simuladas para testar seus temas sem esperar mensagens reais.

---

## 🏗️ Arquitetura Técnica

| Camada | Tecnologia | Responsabilidade |
| :--- | :--- | :--- |
| **Frontend UI** | React 19 + TypeScript + Tailwind CSS + Framer Motion | Renderização da Ilha Dinâmica (`#island`) e do Estúdio de Personalização (`#settings`) com física de molas e extração de cor via Canvas. |
| **Desktop Core** | Electron (Main + Preload IPC + System Tray) | Gerenciamento de janela transparente *always-on-top*, *click-through* com `{ forward: true }`, arraste a 120Hz, bandeja do sistema e atalhos globais. |
| **Windows Bridge** | C# / .NET 8 (`native/win-bridge/WinBridge.csproj`) | Daemon nativo comunicando via `stdio` JSON Lines com acesso direto a `WinRT SMTC`, `CoreAudio COM` (`eRender` e `eCapture`), `UserNotificationListener` e `Win32 user32.dll` (`IsZoomed` / Fullscreen). |
| **Linux Bridge** | TypeScript (`electron/bridges/linuxBridge.ts`) | Integração com `D-Bus MPRIS2` (`playerctl`), `PipeWire / PulseAudio` (`pactl`), `org.freedesktop.Notifications` (`dbus-monitor`) e `X11` (`xprop`). |

---

## 🚀 Como Executar e Gerar o Instalador

### Pré-requisitos
- **Node.js** `v18+` (ou `v20+` / `v24+`)
- **No Windows**: **.NET 8 SDK** (para compilar o daemon nativo `WinBridge.exe`)
- **No Linux**: `playerctl`, `pulseaudio-utils` (`pactl`) e `x11-utils` (`xprop`)

### 1. Instalar Dependências
```bash
npm install
```

### 2. Rodar em Modo Desenvolvimento
```bash
npm run dev
```

### 3. Compilar e Executar em Produção
```bash
npm start
```

### 4. Gerar Instalador Windows (`.exe` NSIS Setup + Portátil)
```bash
npm run dist:win
```
Os executáveis são gerados na pasta `release/`:
- `release/Ilha-Dinamica-Setup-1.0.0.exe` — Instalador completo com criação de atalhos na Área de Trabalho e Menu Iniciar.
- `release/Ilha-Dinamica-Portable-1.0.0.exe` — Executável portátil único.

### 5. Gerar Pacotes Linux (`AppImage` e `.deb`)
```bash
npm run dist:linux
```

---

## ⌨️ Atalhos e Comandos Rápidos

| Atalho / Ação | Função |
| :--- | :--- |
| `Ctrl + Shift + I` | Abre o **Estúdio de Personalização** |
| `Ctrl + Shift + M` | Alterna **Mute / Desmute do Microfone** de qualquer lugar |
| `Segurar Alt + Mouse na Ilha` | Acorda a Ilha instantaneamente do **Modo Fantasma** |
| `Parar o Mouse na Ilha (0.6s)` | Acorda a Ilha suavemente do **Modo Fantasma** |
| `Scroll do Mouse na Ilha` | Aumenta ou diminui o **Volume do Sistema** |
| `Segurar e Arrastar a Ilha` | Move a Pílula ou Bolinha livremente pela tela / monitores |
| `Clique Direito na Ilha` | Abre o **Estúdio de Personalização** |

---

## 📂 Estrutura de Diretórios

```text
ilha_dinamica/
├── electron/
│   ├── bridges/
│   │   ├── linuxBridge.ts       # Integração nativa Linux (D-Bus, MPRIS2, PulseAudio/PipeWire)
│   │   └── osBridgeManager.ts   # Orquestrador multiplataforma, filtro de apps e simulador
│   ├── configStore.ts           # Persistência de configurações e presets em JSON
│   ├── iconGenerator.ts         # Gerador dinâmico de ícones PNG/ICO para a Bandeja e Instalador
│   ├── main.ts                  # Processo principal Electron, Tray, Atalhos e Arraste 120Hz
│   └── preload.ts               # Ponte segura IPC (window.islandApi)
├── native/
│   └── win-bridge/
│       ├── Program.cs           # Daemon nativo Windows (.NET 8 WinRT SMTC, CoreAudio, Notificações)
│       └── WinBridge.csproj
├── src/
│   ├── island/
│   │   ├── IslandOverlay.tsx    # Componente da Ilha (Pílula, Bolinha, Notch, Modo Fantasma)
│   │   ├── WaveformBars.tsx     # Equalizador animado de ondas sonoras
│   │   └── useAlbumAccent.ts    # Extração de cor vibrante da capa do álbum via Canvas
│   ├── settings/
│   │   └── SettingsStudio.tsx   # Estúdio de Personalização Visual com Preview em Tempo Real
│   └── shared/
│       ├── defaultThemes.ts     # Temas prontos (Apple Pill, Bolinha, MacBook Notch, Glass, Cyberpunk)
│       └── types.ts             # Tipagens compartilhadas
├── electron-builder.yml         # Configuração do instalador Windows (NSIS/Portable) e Linux (AppImage/deb)
└── package.json
```
