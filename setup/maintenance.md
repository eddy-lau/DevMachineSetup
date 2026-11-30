# Maintenance

Run from the repository root:

```bash
brew update && brew upgrade
brew cleanup --prune=all
brew bundle check --file=Brewfile
nvm install --lts --reinstall-packages-from=default
gem update cocoapods fastlane
uv self update
```

Review this README and the `setup/` docs whenever a runtime major version changes,
and bump the matching section plus the Brewfile in the same commit.
