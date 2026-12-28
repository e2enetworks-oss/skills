#!/usr/bin/env bash
# Adds the E2E skill to your coding agents and installs e2ectl, the command-line tool it uses.
# Run it again to update.
#
#   curl -fsSL https://raw.githubusercontent.com/e2enetworks-oss/skills/main/scripts/install.sh | bash
#
# Options, after "bash -s --":
#   --yes       do not ask questions
#   --remove    take the skill out again

set -euo pipefail

SKILL="use-e2e-cloud"
REF="${E2E_SKILLS_REF:-main}" # another branch, to try a change before it is merged
CLAUDE_FOLDER="${CLAUDE_CONFIG_DIR:-$HOME/.claude}"
BACKUPS="$HOME/.e2e/backups/$(date +%Y-%m-%dT%H-%M-%S)"

ASK=true
REMOVE=false
DOWNLOAD=""

say() { printf '%s\n' "$*"; }
stop() { printf '\n%s\n' "$*" >&2; exit 1; }

# With "curl | bash" the script itself is on stdin, so answers come from the terminal.
has_terminal() { { : </dev/tty; } 2>/dev/null; }

ask() {
  local reply=""
  printf '%s ' "$1" >/dev/tty
  read -r reply </dev/tty || reply="no"
  printf '%s' "$reply"
}

require_node() {
  local version="0"
  if command -v node >/dev/null && command -v npm >/dev/null; then
    version="$(node -p 'process.versions.node.split(".")[0]')"
  fi
  if [ "$version" -lt 24 ]; then
    stop "This needs Node.js 24 or later, with npm. Install it from https://nodejs.org, then run this again.
Nothing was changed."
  fi
}

# Claude Code reads its own folder. Codex, Cursor, OpenCode, Copilot and Antigravity share one.
skill_folders() {
  say "$HOME/.agents/skills"
  if [ -d "$CLAUDE_FOLDER" ] || command -v claude >/dev/null; then say "$CLAUDE_FOLDER/skills"; fi
}

# Moves every copy of the skill to the backups, from where this and earlier versions put it.
put_away_old_copies() {
  local folder name
  for folder in "$HOME/.agents/skills" "$CLAUDE_FOLDER/skills" "${CODEX_HOME:-$HOME/.codex}/skills" \
    "$HOME/.cursor/skills" "${XDG_CONFIG_HOME:-$HOME/.config}/opencode/skills"; do
    for name in "$SKILL" use-e2e; do
      if grep -qs e2ectl "$folder/$name/SKILL.md"; then
        mkdir -p "$BACKUPS"
        mv "$folder/$name" "$(mktemp -d "$BACKUPS/$name.XXXX")/"
      fi
    done
  done
}

download_skill() {
  DOWNLOAD="$(mktemp -d)"
  trap 'rm -r "$DOWNLOAD"' EXIT
  curl -fsSL "https://codeload.github.com/e2enetworks-oss/skills/tar.gz/$REF" |
    tar -xz -C "$DOWNLOAD" --strip-components 1 ||
    stop "The skill could not be downloaded. Check your connection, then run this again. Nothing was changed."
}

add_skill() {
  local folder
  put_away_old_copies
  skill_folders | while read -r folder; do
    mkdir -p "$folder"
    cp -R "$DOWNLOAD/plugins/e2e/skills/$SKILL" "$folder/"
    say "Added the skill to $folder"
  done
}

install_cli() {
  say "Installing e2ectl..."
  npm install --global --no-fund --no-audit --loglevel=error @e2enetworks-oss/e2ectl@latest ||
    stop "npm could not install e2ectl. The reason is above.
If it says EACCES, let npm use a folder of your own, then run this again:
  npm config set prefix \"\$HOME/.local\""

  local programs
  programs="$(npm prefix --global)/bin"
  case ":$PATH:" in
    *":$programs:"*) ;;
    *)
      say "Add this line to your shell profile, so that e2ectl is found:"
      say "  export PATH=\"$programs:\$PATH\""
      export PATH="$programs:$PATH"
      ;;
  esac
  say "Installed e2ectl $(e2ectl --version)"
}

sign_in() {
  if [ -f "$HOME/.e2e/config.json" ] || [ -n "${E2E_API_KEY:-}" ]; then return; fi
  local platforms=""
  if "$ASK"; then
    say ""
    say "Which part of E2E do you use?"
    say "  1) TIR: AI models, GPUs and new servers"
    say "  2) MyAccount: nodes you already have"
    say "  3) Both"
    say "  4) Sign in later"
    case "$(ask "Choose [1]:")" in
      "" | 1) platforms="tir" ;;
      2) platforms="myaccount" ;;
      3) platforms="tir myaccount" ;;
    esac
  fi
  # shellcheck disable=SC2086 # two platforms are two words
  if [ -n "$platforms" ] && e2ectl configure --platform $platforms </dev/tty; then return; fi
  say ""
  say "To sign in later: e2ectl configure"
  say "For MyAccount:    e2ectl configure --platform myaccount"
}

main() {
  local option
  for option in "$@"; do
    case "$option" in
      --yes | -y) ASK=false ;;
      --remove) REMOVE=true ;;
      *) stop "There is no option $option. Use --yes or --remove." ;;
    esac
  done
  # An agent or a script has no terminal, so there is nobody to ask.
  if ! has_terminal; then ASK=false; fi

  if "$REMOVE"; then
    put_away_old_copies
    if [ ! -d "$BACKUPS" ]; then say "The skill is not installed."; return; fi
    say "Removed the skill. A copy is in $BACKUPS. To remove e2ectl too:"
    say "  npm uninstall --global @e2enetworks-oss/e2ectl"
    return
  fi

  require_node
  if "$ASK"; then
    say "This adds the E2E skill to your coding agents and installs e2ectl, the tool it uses."
    case "$(ask "Continue? [Y/n]")" in
      "" | [Yy]*) ;;
      *) say "Nothing was changed."; return ;;
    esac
  fi

  download_skill
  add_skill
  install_cli
  sign_in
  say ""
  say "Ready. Start a new session in your agent and ask: What am I running on E2E?"
}

# Keep this on the last line: if the download is cut short, nothing runs.
main "$@"
