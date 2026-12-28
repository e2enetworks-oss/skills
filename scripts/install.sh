#!/usr/bin/env bash
# Sets up your coding agents for E2E Networks:
#   1. adds the E2E skill and the docs and pricing MCP servers to the agents it finds
#      (Claude Code, Codex, Cursor and others)
#   2. installs the latest e2ectl, the command-line tool the skill uses
#
# It asks before each step, never uses sudo, and is safe to run again.
#
#   curl -fsSL https://raw.githubusercontent.com/e2enetworks-oss/skills/main/scripts/install.sh | bash
#
# Without questions, for scripts:   ... | bash -s -- --yes
# See what is installed:            ... | bash -s -- --status
# Undo:                             ... | bash -s -- --remove

set -euo pipefail

PACKAGE="@e2enetworks-oss/e2ectl"
MINIMUM_NODE=24
# Another branch or tag, to try a change before it is merged.
SKILLS_REF="${E2E_SKILLS_REF:-main}"
SKILLS_ARCHIVE="https://codeload.github.com/e2enetworks-oss/skills/tar.gz/$SKILLS_REF"
SETUP_PARTLY_DONE=3

ASSUME_YES=false
INSTALL_CLI=true
DOWNLOAD_FOLDER=""

say() { printf '%s\n' "$*"; }

stop() {
  printf '\n%s\n' "$*" >&2
  exit 1
}

print_help() {
  say "Usage: install.sh [options]"
  say ""
  say "Adds the E2E skill and the docs and pricing MCP servers to your coding agents,"
  say "then installs the latest e2ectl, which the skill uses."
  say ""
  say "  --yes           Do not ask any questions"
  say "  --agent <name>  Set up this agent. Repeat for more. Default: those found here"
  say "  --no-mcp        Leave the MCP servers alone"
  say "  --dry-run       Show what would change in your agents, and stop"
  say "  --status        Show what is installed in your agents, and stop"
  say "  --remove        Take the skill and the MCP servers out again. Keeps e2ectl"
  say "  --help          Show this help"
}

# With "curl | bash" the script itself is on stdin, so answers are read from the terminal.
has_terminal() { { : </dev/tty; } 2>/dev/null; }

confirm() {
  "$ASSUME_YES" && return 0
  local answer
  printf '%s [Y/n] ' "$1" >/dev/tty
  read -r answer </dev/tty || return 1
  case "$answer" in "" | y | Y | yes | Yes | YES) return 0 ;; *) return 1 ;; esac
}

require_node() {
  local major=0
  if command -v node >/dev/null 2>&1; then
    major="$(node -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0)"
  fi
  if [ "$major" -ge "$MINIMUM_NODE" ] && command -v npm >/dev/null 2>&1; then
    return 0
  fi

  local found="Node.js was not found."
  if [ "$major" -gt 0 ]; then found="You have Node.js $major."; fi
  stop "This needs Node.js $MINIMUM_NODE or later. $found Nothing was changed.

Install it from https://nodejs.org, or with a version manager you already use:
  nvm install $MINIMUM_NODE      or      fnm install $MINIMUM_NODE
Then run this installer again.

Only Claude Code, without the command-line tool? This adds the skill and MCP servers:
  claude plugin marketplace add e2enetworks-oss/skills
  claude plugin install e2e@e2enetworks"
}

install_cli() {
  say "Installing the latest e2ectl..."
  if ! npm install --global --no-fund --no-audit --loglevel=error "$PACKAGE@latest"; then
    stop "npm could not install e2ectl. The reason is above. Your agents are set up, but the
skill needs e2ectl to work.

If it says EACCES, npm's global folder belongs to the system. Do not use sudo. Use a
folder of your own instead, then run this installer again:
  npm config set prefix \"\$HOME/.local\"
  export PATH=\"\$HOME/.local/bin:\$PATH\"     (add this line to your shell profile too)"
  fi

  # npm's folder may not be on PATH yet in this shell.
  PATH="$(npm prefix --global)/bin:$PATH"
  export PATH
  hash -r
  command -v e2ectl >/dev/null 2>&1 || stop "e2ectl was installed but cannot be found.
Add npm's folder to your PATH: $(npm prefix --global)/bin"
  say "Installed e2ectl $(e2ectl --version)."
}

remove_download() {
  if [ -n "$DOWNLOAD_FOLDER" ]; then rm -r "$DOWNLOAD_FOLDER"; fi
}

download_skill() {
  DOWNLOAD_FOLDER="$(mktemp -d)"
  trap remove_download EXIT
  if ! curl -fsSL "$SKILLS_ARCHIVE" | tar -xz -C "$DOWNLOAD_FOLDER" --strip-components 1; then
    stop "The skill could not be downloaded from GitHub. The reason is above.
Nothing was changed. Check your connection, then run this installer again."
  fi
}

# Returns what the setup script returned.
set_up_agents() {
  local answers=/dev/null
  if has_terminal; then answers=/dev/tty; fi
  node "$DOWNLOAD_FOLDER/scripts/setup/index.mjs" "$@" <"$answers"
}

offer_sign_in() {
  if [ -f "$HOME/.e2e/config.json" ] || [ -n "${E2E_API_KEY:-}" ]; then return 0; fi
  say ""
  if ! "$ASSUME_YES" && confirm "Sign in to E2E now?"; then
    e2ectl configure </dev/tty || say "Sign-in did not finish."
  fi
  if [ ! -f "$HOME/.e2e/config.json" ]; then
    say "To sign in later, run: e2ectl configure"
  fi
}

main() {
  local argument
  for argument in "$@"; do
    case "$argument" in
      -h | --help) print_help; exit 0 ;;
      -y | --yes) ASSUME_YES=true ;;
      --status | --remove | --dry-run) INSTALL_CLI=false ;;
    esac
  done

  require_node
  if ! "$INSTALL_CLI"; then
    download_skill
    set_up_agents "$@"
    exit
  fi

  if ! "$ASSUME_YES" && ! has_terminal; then
    stop "This installer asks before it changes anything, and there is no terminal to ask in.
Nothing was changed. Run it in your own terminal, or add --yes to accept everything:
  curl -fsSL https://raw.githubusercontent.com/e2enetworks-oss/skills/main/scripts/install.sh | bash -s -- --yes"
  fi

  say "This sets up your coding agents for E2E Networks:"
  say "  1. add the E2E skill and the docs and pricing MCP servers to your agents"
  say "  2. install the latest e2ectl from npm, which the skill uses"
  if ! confirm "Continue?"; then
    say "Nothing was changed."
    exit 0
  fi

  download_skill
  local setup_result=0
  set_up_agents "$@" || setup_result=$?
  if [ "$setup_result" -ne 0 ] && [ "$setup_result" -ne "$SETUP_PARTLY_DONE" ]; then
    exit "$setup_result"
  fi
  say ""
  install_cli
  offer_sign_in
  exit "$setup_result"
}

# Keep this on the last line: if the download is cut short, nothing runs.
main "$@"
