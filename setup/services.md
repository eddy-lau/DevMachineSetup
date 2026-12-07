# Cloud, remote access, and identity

## Cloud and remote access

| Tool | Version / notes |
|---|---|
| AWS CLI | 2.36.49 (source install, arm64) |
| Google Cloud SDK | 504.0.1 |
| Docker | 29.1.3 |
| Tailscale | App Store app + CLI alias; DNS handling off, see [VPN alongside Tailscale](vpn.md) |
| AnyDesk | Unattended access with ACL |
| Jump Desktop | Remote desktop client |
| ngrok | Tunnel client |

Configure AWS with SSO or short-lived credentials — never store long-lived access keys:

```bash
aws configure sso
aws sso login --profile <profile>
```

## Identity and keys

| Item | Value |
|---|---|
| Git name | Eddie Lau |
| Git email | `eddie@touchutility.com` |
| GitHub CLI | authenticated as `eddy-lau` (HTTPS, keyring) |
| SSH key | `~/.ssh/id_ed25519` |
| Git protocol | HTTPS via `gh` credential helper |

```bash
git config --global user.name "Eddie Lau"
git config --global user.email "eddie@touchutility.com"
gh auth login
ssh-keygen -t ed25519 -C "eddie@touchutility.com"
ssh-add --apple-use-keychain ~/.ssh/id_ed25519
```

Restore SSH and signing material from an encrypted backup (1Password or an encrypted
disk image). Certificates and private keys are never stored in this repository.
