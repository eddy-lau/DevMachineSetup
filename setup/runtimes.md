# Runtimes

## Node

| Item | Version |
|---|---|
| nvm-managed default | Node 24.20.0 |
| Retained versions | Node 22.20.0, Node 20.19.5 |
| npm | 11.19.0 |
| bun | 1.4.3 |

```bash
nvm install 24
nvm alias default 24
npm install -g @openai/codex clawhub corepack firebase-tools freebuff mcporter pinchtab pptxgenjs yarn
```

## Ruby

| Item | Version |
|---|---|
| RVM default | Ruby 3.2.2 |
| Retained | Ruby 2.7.5, Ruby 2.7.7 |
| CocoaPods | 1.16.2 |
| xcpretty | 0.4.1 |
| Fastlane | 2.234.0 |

```bash
rvm install 3.2
rvm --default use 3.2
gem install cocoapods xcpretty fastlane
```

## Python

| Item | Version |
|---|---|
| pyenv default | Python 3.12.7 |
| Retained | 3.11.10, 3.10.18, 3.10.17, 3.10.4, 3.10.0, 2.7.18 |
| uv | 0.9.24 |
| Homebrew pythons | python@3.11, python@3.12, python@3.13, python-tk@3.13 |

```bash
pyenv install 3.12
pyenv global 3.12.7
uv tool install graphifyy tavily-cli
```

## Java

| Item | Version |
|---|---|
| jenv active | 17.0.14 |
| Also installed | 11.0.26 |

```bash
brew install openjdk@11 openjdk@17 jenv
jenv add /opt/homebrew/opt/openjdk@11/libexec/openjdk.jdk/Contents/Home
jenv add /opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home
jenv global 17.0.14
```

## Mobile and graphics SDKs

| SDK | Location | Version |
|---|---|---|
| Flutter | `~/SDKs/flutter` | 3.35.4 (stable) |
| Emscripten | `~/SDKs/emsdk` | current |
| Android SDK | `~/Library/Android/sdk` | platforms 26–36, build-tools 28.0.3–36.0.0 |
| Android NDK | `~/Library/Android/sdk/ndk` | 26.1.10909125, 27.x, 28.0.12674087, 29.0.13113456 |
| Android CMake | `~/Library/Android/sdk/cmake` | 3.10.2, 3.18.1, 3.22.1, 3.31.0 |

Install NDK and CMake through Android Studio → SDK Manager. `xcodegen`, `ios-deploy`,
`swift-sh`, and `watchman` come from the [Brewfile](../Brewfile).

## Docker

Docker Desktop 29.1.3, with the `docker` CLI cask installed alongside.
