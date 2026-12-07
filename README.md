# Dev Machine Setup

Setup notes for my primary development machine. Guides document the machine as it
actually runs today; [`Brewfile`](Brewfile) restores every Homebrew package, cask, VS
Code extension, and global npm/uv tool.

| | |
|---|---|
| Model | Mac mini (`Mac16,11`) |
| Chip | Apple M4 Pro, 14 cores (10 performance / 4 efficiency) |
| Memory | 48 GB |
| OS | macOS 27.2.1 (build 26B131) |
| Architecture | arm64 (Apple Silicon) |
| Homebrew prefix | `/opt/homebrew` |
| Shell | zsh |

## Contents

- [Bootstrap](#bootstrap)
- [Base OS and Xcode](setup/base-os.md)
- [Shell layout](setup/shell.md)
- [Runtimes](setup/runtimes.md)
- [Tools and applications](setup/tools.md)
- [Cloud, remote access, and identity](setup/services.md)
- [VPN alongside Tailscale](setup/vpn.md)
- [Restore from Brewfile](#restore-from-brewfile)
- [OpenCode](opencode/README.md)
- [Maintenance](setup/maintenance.md)

## Bootstrap

```bash
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
echo 'eval "$(/opt/homebrew/bin/brew shellenv)"' >> ~/.zprofile
eval "$(/opt/homebrew/bin/brew shellenv)"
```

Verify: `brew --version` → 7.0.11, `brew --prefix` → `/opt/homebrew`.

Then install everything from the Brewfile — see [Restore from Brewfile](#restore-from-brewfile).

## Restore from Brewfile

```bash
git clone git@github.com:eddy-lau/DevMachineSetup.git
cd DevMachineSetup
brew bundle install --file=Brewfile
```

Check what is missing without changing anything:

```bash
brew bundle check --file=Brewfile --verbose
```

Refresh the Brewfile after installing new tools:

```bash
brew bundle dump --file=Brewfile --force
```

## OpenCode

Portable global OpenCode configuration for the MacBook Air lives in
[`opencode/`](opencode/README.md): V2 config, TUI settings, global instructions, and an
install script. Secrets stay out of the repo: run `opencode auth login` and export the
provider keys listed in `opencode/env.example`.
