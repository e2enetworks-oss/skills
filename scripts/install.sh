#!/usr/bin/env bash
# Sets up your coding agents for E2E Networks:
#   1. installs the latest e2ectl command-line tool from npm
#   2. runs "e2ectl setup agent", which adds the E2E skill and the docs and pricing
#      MCP servers to the agents it finds (Claude Code, Codex, Cursor and others)
#
# It asks before each step, never uses sudo, and is safe to run again.
#
#   curl -fsSL https://raw.githubusercontent.com/e2enetworks-oss/e2enetworks-skills/main/scripts/install.sh | bash
#
# Without questions, for scripts:   ... | bash -s -- --yes
# Other options go to "e2ectl setup agent", for example --agent claude-code or --no-mcp.
# Undo:   e2ectl setup agent --remove

set -euo pipefail

PACKAGE="@e2enetworks-oss/e2ectl"
MINIMUM_NODE=24
ASSUME_YES=false

say() { printf '%s\n' "$*"; }

stop() {
  printf '\n%s\n' "$*" >&2
  exit 1
}

print_help() {
  say "Usage: install.sh [--yes] [options for \"e2ectl setup agent\"]"
  say ""
  say "Installs the latest e2ectl, then adds the E2E skill and the docs and pricing"
  say "MCP servers to your coding agents."
  say ""
  say "  --yes      Do not ask any questions"
  say "  --help     Show this help"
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
  stop "e2ectl needs Node.js $MINIMUM_NODE or later. $found Nothing was changed.

Install it from https://nodejs.org, or with a version manager you already use:
  nvm install $MINIMUM_NODE      or      fnm install $MINIMUM_NODE
Then run this installer again.

Only Claude Code, without the command-line tool? This adds the skill and MCP servers:
  claude plugin marketplace add e2enetworks-oss/e2enetworks-skills
  claude plugin install e2e@e2enetworks"
}

install_cli() {
  say "Installing the latest e2ectl..."
  if ! npm install --global --no-fund --no-audit --loglevel=error "$PACKAGE@latest"; then
    stop "npm could not install e2ectl. The reason is above.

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

set_up_agents() {
  if ! e2ectl setup agent --help >/dev/null 2>&1; then
    stop "This release of e2ectl does not have \"setup agent\" yet, so the skill was not added.
Your agents were not changed. Try again after the next e2ectl release."
  fi

  if "$ASSUME_YES"; then
    e2ectl setup agent --yes "$@" </dev/null
  else
    e2ectl setup agent "$@" </dev/tty
  fi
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
    esac
    # --yes is added back in set_up_agents.
    shift
    case "$argument" in -y | --yes) ;; *) set -- "$@" "$argument" ;; esac
  done

  require_node
  if ! "$ASSUME_YES" && ! has_terminal; then
    stop "This installer asks before it changes anything, and there is no terminal to ask in.
Nothing was changed. Run it in your own terminal, or add --yes to accept everything:
  curl -fsSL https://raw.githubusercontent.com/e2enetworks-oss/e2enetworks-skills/main/scripts/install.sh | bash -s -- --yes"
  fi

  say "This sets up your coding agents for E2E Networks:"
  say "  1. install the latest e2ectl from npm"
  say "  2. add the E2E skill and the docs and pricing MCP servers to your agents"
  if ! confirm "Continue?"; then
    say "Nothing was changed."
    exit 0
  fi

  install_cli
  set_up_agents "$@"
  offer_sign_in
}

# Keep this on the last line: if the download is cut short, nothing runs.
main "$@"
