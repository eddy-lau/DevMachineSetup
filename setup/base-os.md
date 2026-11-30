# Base OS and Xcode

## macOS

1. Clean install the latest macOS, then run updates until none remain:

   ```bash
   softwareupdate --install --all --restart
   ```

2. Install the Command Line Tools:

   ```bash
   xcode-select --install
   ```

3. System settings on this machine:

   | Setting | Value |
   |---|---|
   | FileVault | On |
   | Firewall | Off (intentional; endpoint firewall handled elsewhere) |
   | Dock position | Left |
   | Dock icon size | 53 |
   | Desktop icons | 96×96 |

4. Optional preferences (not currently enabled on this build):

   - Wallpaper rotation every 30 minutes, random order
   - Scheduled startup/shutdown under **Energy Saver** (`pmset repeat`)

## Xcode

- Active toolchain: **Xcode 27.2** (build 27B52) at `/Applications/Xcode.app`
- `xcode-select -p` → `/Applications/Xcode.app/Contents/Developer`
- Side-by-side installs kept: `Xcode-26.6.app`, `Xcode-27.1.app`

```bash
sudo xcodebuild -license accept
xcodebuild -runFirstLaunch
```

Signing setup:

1. Export certificates and provisioning profiles from another Mac (Keychain Access →
   export `.p12`).
2. Import on this machine, then verify with `security find-identity -v -p codesigning`.
3. Sign in with the Apple ID used for the developer team in Xcode → Settings → Accounts.

Apple Silicon runs arm64 natively. Rosetta is only needed for legacy Intel tooling:

```bash
/usr/sbin/softwareupdate --install-rosetta --agree-to-license
```
