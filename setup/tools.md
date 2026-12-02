# Tools and applications

## CLI toolset

Installed with Homebrew (52 formulae, top-level only — see [Brewfile](../Brewfile)).

<details>
<summary>Full list by category</summary>

**Version control and GitHub**

`git-filter-repo`, `gh`

**Languages and build tools**

`node`, `bun`, `ruby` (unlinked; RVM owns `ruby`), `pyenv-virtualenv`,
`python@3.11`, `python@3.12`, `python-tk@3.13`, `openjdk@11`, `openjdk@17`, `jenv`,
`gradle`, `cmake`, `automake`, `binutils`, `patchelf`, `zlib`, `libngtcp2`, `swift-sh`

**Apple and mobile**

`xcodegen`, `ios-deploy`, `watchman`, `librsvg`

**Media and documents**

`ffmpeg`, `imagemagick`, `poppler`, `ghostscript`, `pandoc`, `yt-dlp`, `qrencode`,
`abcm2ps`

**Network and remote**

`openconnect`, `cloudflared`, `socat`, `sshpass`, `wget`, `ngrok` (cask)

**Terminal and productivity**

`neovim`, `tmux`, `yazi`, `ripgrep`, `tree`, `btop`, `mactop`, `mole`, `cliclick`

**AI and local inference**

`llama.cpp`, `whisper.cpp`, `llmfit`, `rtk`

Local models are served by **Ollama** only (see `setup/services.md`). Kapitsa
was uninstalled 2026-12-02; LM Studio was removed the same day (unused: no
models ever downloaded, server never enabled) — do not reinstall either for
agent fallbacks.

**Cloud**

`awscli`, `gcloud-cli` + `google-cloud-sdk` (casks)

**Typesetting**

`basictex` (cask)

</details>

## GUI applications

### Development

| App | Source |
|---|---|
| Xcode 27.2, Xcode 26.6, Xcode 27.1 | App Store (27.2), DMG |
| Android Studio | DMG |
| Visual Studio Code | DMG |
| Cursor | DMG |
| Antigravity | DMG |
| Ghostty | Homebrew cask |
| iTerm2 | DMG |
| Sourcetree | DMG |
| Docker Desktop | Homebrew cask |
| ZCode, OpenCode, OpenChamber, CodexBar, Freebuff | DMG |
| OpenCode Bar | Homebrew cask (opgginc/tap) |
| BBEdit, Figma | DMG |

### Browsers

| App | Source |
|---|---|
| Safari | System |
| Firefox, Google Chrome, Zen | DMG |

### Communication

| App | Source |
|---|---|
| Microsoft Teams, Outlook | DMG |
| Zoom, Telegram, QQ | DMG |
| WhatsApp | DMG |
| LINE, WeChat | App Store |

### Productivity and office

| App | Source |
|---|---|
| Microsoft Word, Excel, PowerPoint, OneNote | DMG |
| LibreOffice | Homebrew cask |
| Google Drive, Docs, Sheets, Slides | DMG |
| Dropbox | DMG |
| OneDrive | App Store |
| Goodnotes | App Store |
| calibre, iMovie, VLC, GIMP, Audacity | mixed |
| Audio Hijack | DMG |
| Yahoo! KeyKey 2 (Cangjie/Simplex input) | Homebrew cask (teddychan/tap) |

### Remote access and networking

| App | Source |
|---|---|
| AnyDesk | DMG |
| Jump Desktop, Jump Desktop Connect | App Store / DMG |
| Tailscale | App Store |
| Cloudflare WARP | DMG |
| ProtonVPN, Shadowrocket, VPN cat, Nextin, 一云梯机场 | mixed |
| Finicky | DMG |
| Steam Link | App Store |
| ngrok | Homebrew cask |

### AI and local models

| App | Source |
|---|---|
| LM Studio | Homebrew cask |
| Ollama, oMLX, ChatGPT, QClaw, Thor Launcher, SpokeLatch | DMG / App Store |

### Utilities

| App | Source |
|---|---|
| Raycast | DMG |
| Magnet, DaisyDisk, Dropover, The Unarchiver, TestFlight | App Store |
| BetterDisplay, DisplayWidget Center, AmorphousDiskMark, Blackmagic Disk Speed Test | mixed |
| CleanMyMac X, BuhoCleaner | DMG |
| logioptionsplus | DMG |
| Yam Air Desk, Yam Display | App Store / DMG |

Fonts installed via Homebrew: JetBrains Mono, JetBrains Mono Nerd Font, Sarasa Gothic.
