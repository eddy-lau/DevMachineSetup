# VPN alongside Tailscale

NordVPN runs through macOS's built-in IKEv2 client, not the NordVPN app, and Tailscale's
DNS handling stays off. The NordVPN app and Tailscale together break DNS on this Mac; the
setup below was verified with the IKEv2 tunnel and Tailscale up at the same time
(NordVPN app 10.17.0, Tailscale 1.104.7, macOS 27.2.1, 2026-12-07).

## Why the NordVPN app does not work here

| | NordVPN app (NordLynx) | IKEv2 (this setup) |
|---|---|---|
| Tunnel | made by NordVPN's helper: a `utun` that is not a network service | `ipsec0`, the primary network service |
| Resolver order with MagicDNS on | MagicDNS first, NordVPN's DNS fourth, never queried | MagicDNS first, NordVPN's DNS second |
| Tailscale while connected | offline: its underlay is captured by the tunnel | online |
| Result | every lookup on the Mac stalls; the app reports "no internet" | works |

With IKEv2 and MagicDNS on, public lookups still leave the tunnel: Tailscale forwards
them to the router (Google Public DNS answered the test below) instead of NordVPN's
resolvers. So Tailscale DNS handling stays off and tailnet names come from a static
resolver file that points only `ts.net` at MagicDNS.

## What is configured

| Piece | Where |
|---|---|
| VPN configurations `NordVPN IKEv2 HK` (`hk338.nordvpn.com`) and `NordVPN IKEv2 US-Seattle` (`us13392.nordvpn.com`) | System Settings → VPN, installed from the profile below |
| Profile, generator, NordVPN Root CA | `~/Library/Application Support/nordvpn-ikev2/` |
| Service credentials | login keychain, service `nordvpn-ikev2-service-credentials` |
| Tailscale DNS handling | off (`tailscale set --accept-dns=false`) |
| Tailnet names | `/etc/resolver/ts.net` → `100.100.100.100` |

## Day to day

- Connect: System Settings → VPN → choose a configuration → Connect. For the menu bar,
  enable System Settings → Control Center → VPN → Show in Menu Bar. There is no
  command-line switch: `scutil --nc` does not list profile-installed VPNs on this macOS.
- Do not connect the NordVPN app on this Mac; keep it disconnected while IKEv2 is up. It
  is still useful for account login and updates.
- IKEv2 has no kill switch and no Threat Protection; those are app-only features.
- The tailnet stays reachable while the VPN is up: by IP always, by name through the
  resolver file.

## Verify

```bash
# 1. Egress goes through NordVPN: the server's country and city, "protected": true
curl -s https://api.nordvpn.com/v1/helpers/ips/insights

# 2. DNS takes the tunnel. The TXT record is the resolver Google sees, printed as hex
#    bytes; decode it and compare with the IP from step 1 (same NordVPN range, not Google's)
dns-sd -q o-o.myaddr.l.google.com TXT

# 3. Tailscale is up and the tailnet is reachable
/Applications/Tailscale.app/Contents/MacOS/Tailscale status
/Applications/Tailscale.app/Contents/MacOS/Tailscale ping --c 2 100.64.26.43

# 4. ts.net names resolve and the kanban Serve URL answers (needs /etc/resolver/ts.net;
#    installed 2026-12-08 — before that, accept-dns=false left *.ts.net unresolvable)
dscacheutil -q host -a name eddies-mac-mini.tail767f6b.ts.net
curl -sS https://eddies-mac-mini.tail767f6b.ts.net/healthz

# 4. Tailnet names resolve
dscacheutil -q host -a name eddies-mac-mini.tail767f6b.ts.net
```

`dig` and `nslookup` bypass the system resolver; use `dscacheutil` to test what apps see.

## Rebuild

1. Tailnet names and Tailscale DNS handling:

```bash
/Applications/Tailscale.app/Contents/MacOS/Tailscale set --accept-dns=false
sudo mkdir -p /etc/resolver
printf 'nameserver 100.100.100.100\n' | sudo tee /etc/resolver/ts.net
```

2. Service credentials: Nord Account → NordVPN → Set up NordVPN manually → Service
   credentials (email verification code). They are not the account login. Store them in
   the login keychain; the command prompts for the password:

```bash
security add-generic-password -U -s nordvpn-ikev2-service-credentials -a <service-username> -w
```

3. NordVPN Root CA from NordVPN's CDN; check the fingerprint:

```bash
mkdir -p -m 700 ~/Library/Application\ Support/nordvpn-ikev2
curl -fsS -o ~/Library/Application\ Support/nordvpn-ikev2/nordvpn-root.der \
  https://downloads.nordcdn.com/certificates/root.der
openssl x509 -inform der -in ~/Library/Application\ Support/nordvpn-ikev2/nordvpn-root.der \
  -noout -subject -fingerprint -sha256
# subject=C=PA, O=NordVPN, CN=NordVPN Root CA
# sha256 Fingerprint=8B:5A:49:5D:B4:98:A6:C2:C8:CA:7A:F6:AE:4A:5C:DF:65:E6:89:D0:6C:BE:CC:B0:24:53:C9:1C:31:91:E2:FF
```

4. Pick a server: lowest load, online, with IKEv2. Country ids: HK 97, US 228, JP 108,
   SG 195, TW 211; the IKEv2 technology id is 1. Nord's API ignores JSON filters; only
   the bracket form works:

```bash
curl -s 'https://api.nordvpn.com/v1/servers?filters%5Bcountry_id%5D=97' | jq -r '
  .[] | select(.status == "online") | select(any(.technologies[]; .id == 1))
  | "\(.load)\t\(.hostname)"' | sort -n | head -5
```

5. Save the generator below as `~/Library/Application Support/nordvpn-ikev2/nord-ikev2-profile.py`,
   then generate and install:

```bash
python3 ~/Library/Application\ Support/nordvpn-ikev2/nord-ikev2-profile.py \
  HK=hk338.nordvpn.com US-Seattle=us13392.nordvpn.com \
  --out ~/Library/Application\ Support/nordvpn-ikev2/NordVPN-IKEv2.mobileconfig
open ~/Library/Application\ Support/nordvpn-ikev2/NordVPN-IKEv2.mobileconfig
```

System Settings → Privacy & Security → Profiles → install, with the administrator
password. The profile embeds the service password in plaintext and is written mode 600;
never copy it into a repository. Disconnect the NordVPN app before testing. Re-running
with the same labels replaces the configurations instead of duplicating them.

### Generator

```python
#!/usr/bin/env python3
"""Generate a macOS configuration profile (.mobileconfig) with NordVPN IKEv2 VPN
configurations plus the NordVPN Root CA, so NordVPN runs through macOS's built-in
IKEv2 client instead of the NordVPN app (whose tunnel fights Tailscale over DNS).

Service credentials are read from the login keychain item
    service: nordvpn-ikev2-service-credentials   account: <service username>
They come from Nord Account -> NordVPN -> Set up NordVPN manually -> Service credentials
(NOT the Nord Account email/password). Store them with (prompts for the password):
    security add-generic-password -U -s nordvpn-ikev2-service-credentials -a <service-username> -w

Usage:
    nord-ikev2-profile.py HK=hk338.nordvpn.com 'US-Seattle=us13392.nordvpn.com' --out NordVPN-IKEv2.mobileconfig
Without --out the profile is written to stdout.

Payload UUIDs are fixed per label, so regenerating and reinstalling REPLACES the
existing configurations instead of duplicating them. The profile embeds the service
password in plaintext (Apple's profile format has no encryption for AuthPassword):
--out always writes mode 600; keep it that way and never commit it.
"""
import argparse
import os
import plistlib
import re
import subprocess
import sys
import uuid
from pathlib import Path

KEYCHAIN_SERVICE = "nordvpn-ikev2-service-credentials"
BASE_IDENTIFIER = "local.eddie.nordvpn-ikev2"
DISPLAY_NAME = "NordVPN IKEv2"
HOSTNAME = re.compile(r"[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9]))+")


def service_credentials():
    info = subprocess.run(["security", "find-generic-password", "-s", KEYCHAIN_SERVICE],
                          capture_output=True, text=True)
    account = re.search(r'"acct"<blob>="([^"]+)"', info.stdout)
    secret = subprocess.run(["security", "find-generic-password", "-s", KEYCHAIN_SERVICE, "-w"],
                            capture_output=True, text=True).stdout.rstrip("\n")
    if info.returncode != 0 or not account or not secret:
        sys.exit(f"service credentials not found in the login keychain (service {KEYCHAIN_SERVICE})")
    return account.group(1), secret


def stable_uuid(*parts):
    return str(uuid.uuid5(uuid.NAMESPACE_URL, "/".join((BASE_IDENTIFIER, *parts))))


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("servers", nargs="+", metavar="LABEL=host.nordvpn.com")
    parser.add_argument("--out", help="write here (mode 600) instead of stdout")
    parser.add_argument("--ca", default=str(Path(__file__).with_name("nordvpn-root.der")),
                        help="NordVPN Root CA in DER form")
    args = parser.parse_args()

    username, password = service_credentials()
    root_ca = Path(args.ca).read_bytes()
    payloads = []
    for spec in args.servers:
        label, sep, host = spec.partition("=")
        if not sep or not label or not HOSTNAME.fullmatch(host):
            sys.exit(f"expected LABEL=host.nordvpn.com, got {spec!r}")
        name = f"{DISPLAY_NAME} {label}"
        payloads.append({
            "PayloadType": "com.apple.vpn.managed",
            "PayloadVersion": 1,
            "PayloadIdentifier": f"{BASE_IDENTIFIER}.{label}.vpn",
            "PayloadUUID": stable_uuid(label, "vpn"),
            "PayloadEnabled": True,
            "PayloadDisplayName": name,
            "UserDefinedName": name,
            "VPNType": "IKEv2",
            # EAP-only auth: AuthenticationMethod None + ExtendedAuthEnabled 1 (Apple's documented
            # combination), identity = service credentials. On-demand stays off on purpose.
            "IKEv2": {
                "RemoteAddress": host,
                "RemoteIdentifier": host,
                "LocalIdentifier": username,
                "AuthenticationMethod": "None",
                "ExtendedAuthEnabled": 1,
                "AuthName": username,
                "AuthPassword": password,
                "OnDemandEnabled": 0,
            },
        })
    payloads.append({
        "PayloadType": "com.apple.security.root",
        "PayloadVersion": 1,
        "PayloadIdentifier": f"{BASE_IDENTIFIER}.root",
        "PayloadUUID": stable_uuid("root"),
        "PayloadDisplayName": "NordVPN Root CA",
        "PayloadContent": root_ca,
    })
    profile = {
        "PayloadContent": payloads,
        "PayloadDisplayName": DISPLAY_NAME,
        "PayloadIdentifier": BASE_IDENTIFIER,
        "PayloadType": "Configuration",
        "PayloadUUID": stable_uuid("profile"),
        "PayloadVersion": 1,
        "PayloadRemovalDisallowed": False,
    }
    data = plistlib.dumps(profile)
    if not args.out:
        sys.stdout.buffer.write(data)
        return
    fd = os.open(args.out, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "wb") as handle:
        handle.write(data)
    print(f"wrote {args.out} ({len(payloads) - 1} VPN configuration(s) + root CA)")


if __name__ == "__main__":
    main()
```

## Undo

```bash
sudo rm -f /etc/resolver/ts.net
/Applications/Tailscale.app/Contents/MacOS/Tailscale set --accept-dns=true
# Remove the VPN configurations: System Settings → Privacy & Security → Profiles → NordVPN IKEv2 → remove
security delete-generic-password -s nordvpn-ikev2-service-credentials
rm -rf ~/Library/Application\ Support/nordvpn-ikev2
```
