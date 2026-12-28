#!/usr/bin/env bash
# Adds the E2E skill to your coding agents and installs e2ectl, the command-line tool it uses.
# Run it again to update.
#
#   curl -fsSL https://raw.githubusercontent.com/e2enetworks-oss/skills/main/scripts/install.sh | bash
#
# Options, after "bash -s --":
#   --yes       do not ask questions
#   --status    show what is installed and whether you are signed in
#   --remove    take the skill out again

set -euo pipefail

SKILL="use-e2e-cloud"
REF="${E2E_SKILLS_REF:-main}" # another branch, to try a change before it is merged
CLAUDE_FOLDER="${CLAUDE_CONFIG_DIR:-$HOME/.claude}"
BACKUPS="$HOME/.e2e/backups/$(date +%Y-%m-%dT%H-%M-%S)"

ASK=true
ACTION=install
AGENTS=all # or "claude", or "others"
DOWNLOAD=""

say() { printf '%s\n' "$*"; }
stop() { printf '\n%s\n' "$*" >&2; exit 1; }

show_help() {
  say "Adds the E2E skill to your coding agents and installs e2ectl. Run it again to update."
  say ""
  say "  --yes       Do not ask questions"
  say "  --status    Show what is installed and whether you are signed in"
  say "  --remove    Take the skill out again"
  say "  --help      Show this help"
}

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
  if [ "$AGENTS" != claude ]; then say "$HOME/.agents/skills"; fi
  if [ "$AGENTS" != others ] && has_claude; then say "$CLAUDE_FOLDER/skills"; fi
}

has_claude() { [ -d "$CLAUDE_FOLDER" ] || command -v claude >/dev/null; }

choose_agents() {
  say "This adds the E2E skill to your coding agents and installs e2ectl, the tool it uses."
  say ""
  say "Which agents should have the skill?"
  say "  1) All of them"
  say "  2) Claude Code"
  say "  3) Codex, Cursor, OpenCode, Copilot and Antigravity"
  say "  4) None, stop here"
  case "$(ask "Choose [1]:")" in
    "" | 1) ;;
    2) AGENTS=claude; mkdir -p "$CLAUDE_FOLDER" ;;
    3) AGENTS=others ;;
    *) say "Nothing was changed."; exit ;;
  esac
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

# Tries the saved key, because an old one may no longer work.
works_on_tir() { e2ectl project list </dev/null >/dev/null 2>&1; }
works_on_myaccount() { e2ectl myaccount project list </dev/null >/dev/null 2>&1; }

show_sign_in() {
  if works_on_tir; then say "TIR: signed in"; else say "TIR: not signed in"; fi
  if works_on_myaccount; then say "MyAccount: signed in"; else say "MyAccount: not signed in"; fi
}

show_how_to_make_a_key() {
  say ""
  say "First, make an API key and token:"
  if [ "$1" = myaccount ]; then
    say "  1. Open https://myaccount.e2enetworks.com and select API in the sidebar"
    say "  2. Select Create new Token, type a name and tick Write"
    say "  3. Select Generate, and copy the API Key and the Auth Token"
  else
    say "  1. Open https://tir.e2enetworks.com and go into your project"
    say "  2. Select Account settings, then Project Management, then Personal Access Tokens"
    say "  3. Select Create Token, and copy the API key and the Auth token"
  fi
  say ""
  say "Then paste them here. Nothing shows while you paste."
}

sign_in() {
  local platforms=""
  say ""
  if works_on_tir || works_on_myaccount; then
    show_sign_in
    say "To change it: e2ectl configure --platform tir myaccount"
    return
  fi
  if "$ASK"; then
    say "Sign in to E2E. Which do you use?"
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
  if [ -n "$platforms" ]; then
    show_how_to_make_a_key "$platforms"
    # shellcheck disable=SC2086 # two platforms are two words
    if e2ectl configure --platform $platforms </dev/tty; then return; fi
    say ""
  fi
  say "To sign in later, ask your agent to set up E2E, or run:"
  say "  e2ectl configure                         for TIR"
  say "  e2ectl configure --platform myaccount    for MyAccount"
}

show_status() {
  local folder found=false
  while read -r folder; do
    if [ -f "$folder/$SKILL/VERSION" ]; then
      say "Skill $(cat "$folder/$SKILL/VERSION") in $folder"
      found=true
    fi
  done <<<"$(skill_folders)"
  if ! "$found"; then say "The skill is not installed."; fi

  if ! command -v e2ectl >/dev/null; then
    say "e2ectl is not installed."
    return
  fi
  say "e2ectl $(e2ectl --version)"
  show_sign_in
}

remove_skill() {
  if "$ASK"; then
    case "$(ask "Remove the E2E skill from your agents? [Y/n]")" in
      "" | [Yy]*) ;;
      *) say "Nothing was changed."; return ;;
    esac
  fi
  put_away_old_copies
  if [ ! -d "$BACKUPS" ]; then say "The skill is not installed."; return; fi
  say "Removed the skill. A copy is in $BACKUPS. To remove e2ectl too:"
  say "  npm uninstall --global @e2enetworks-oss/e2ectl"
}

install_all() {
  require_node
  if "$ASK"; then choose_agents; fi
  download_skill
  add_skill
  install_cli
  sign_in
  say ""
  say "Ready. Start a new session in your agent and ask: What am I running on E2E?"
}

main() {
  local option
  for option in "$@"; do
    case "$option" in
      --yes | -y) ASK=false ;;
      --status) ACTION=status ;;
      --remove) ACTION=remove ;;
      --help | -h) show_help; return ;;
      *) stop "There is no option $option. Use --help to see them." ;;
    esac
  done
  # An agent or a script has no terminal, so there is nobody to ask.
  if ! has_terminal; then ASK=false; fi

  case "$ACTION" in
    status) show_status ;;
    remove) remove_skill ;;
    install) install_all ;;
  esac
}

# Keep this on the last line: if the download is cut short, nothing runs.
main "$@"
