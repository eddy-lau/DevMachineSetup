# Shell layout

| File | Responsibility |
|---|---|
| `~/.zprofile` | Homebrew `shellenv`, tool installer pre/post blocks |
| `~/.zshenv` | Cargo environment (`~/.cargo/env`) |
| `~/.zshrc` | PATH additions, nvm/pyenv/jenv init, gcloud, aliases |

Load order is `.zshenv` → `.zprofile` → `.zshrc`. Keep the version-manager inits in
`.zshrc` after all PATH exports, otherwise `pyenv`/`jenv` shims lose priority.

Essential entries:

```bash
# Homebrew (in .zprofile)
eval "$(/opt/homebrew/bin/brew shellenv)"

# Xcode SDK path — fixes missing extension point errors
export SDKROOT=$(xcrun -sdk macosx --show-sdk-path)

# Node
export NVM_DIR="$HOME/.nvm"
[ -s "$NVM_DIR/nvm.sh" ] && . "$NVM_DIR/nvm.sh"

# Python
export PYENV_ROOT="$HOME/.pyenv"
export PATH="$PYENV_ROOT/bin:$PATH"
eval "$(pyenv init -)"

# Java
export PATH="$HOME/.jenv/bin:$PATH"
eval "$(jenv init -)"

# Ruby
export PATH="$PATH:$HOME/.rvm/bin"

# Android
export ANDROID_HOME="$HOME/Library/Android/sdk"
export ANDROID_SDK_ROOT="$ANDROID_HOME"
export PATH="$PATH:$ANDROID_HOME/emulator:$ANDROID_HOME/platform-tools:$ANDROID_HOME/tools/bin"

# Flutter
export PATH="$PATH:$HOME/SDKs/flutter/bin"
```

Aliases kept for convenience:

```bash
alias androidstudio='open -a "Android Studio"'
alias vlc='/Applications/VLC.app/Contents/MacOS/VLC'
alias tailscale='/Applications/Tailscale.app/Contents/MacOS/Tailscale'
alias zcode='open -a ZCode'
```

**No credentials in shell files.** API keys and tokens live in 1Password and are
exported per-session (or injected by the tool), never committed or written to
`~/.zshrc`.
