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

# Xcode SDK path — fixes missing extension point errors.
# Use the unversioned MacOSX.sdk symlink so long-lived apps do not keep a stale
# versioned SDKROOT after an Xcode upgrade.
export SDKROOT="$(dirname "$(xcrun -sdk macosx --show-sdk-path)")/MacOSX.sdk"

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

Herdr wrapper for Hermes Agent (temporary, added 2026-12-16). Without it, `hermes`
started in a Herdr pane never reaches the Agents sidebar: Herdr 0.9.5 identifies
agents by process name, and the Hermes installer launcher execs `python3 -I -c`
(check with `herdr pane process-info --pane <id>`).

```bash
# Herdr 0.9.5 cannot recognise Hermes Agent: its launcher execs `python3 -I -c`, so
# the pane stays a plain terminal and never reaches the Agents sidebar. Hint Herdr
# from inside its panes only (fix merged upstream in herdrdev/herdr#5518; remove
# once `brew upgrade herdr` ships it).
hermes() {
  if [[ ${HERDR_ENV:-} == 1 ]]; then
    HERDR_AGENT=hermes command hermes "$@"
  else
    command hermes "$@"
  fi
}
```

Verify inside Herdr: start `hermes` in a pane, then `herdr agent list` shows a
`hermes` row. Shells opened before the wrapper was added need `exec zsh` first.

**No credentials in shell files.** API keys and tokens live in 1Password and are
exported per-session (or injected by the tool), never committed or written to
`~/.zshrc`.
