#!/bin/zsh
# Builds the slide-work layout in the iTerm2 tab that runs this script:
#
#   +---------+---------+
#   | Agent   |         |   Agent  = the pane this script is started from
#   +---------+ Browser |   Dev    = Slidev dev server for one deck
#   | Dev     |         |   Browser = iTerm2 browser pane on that server
#   +---------+---------+
#
# usage: scripts/iterm-slides-layout.zsh <deck-directory> [--port N]
#
# Exit codes: 0 done, 1 error, 2 wrong usage, 69 iTerm2 API not reachable,
# 75 port already in use (nothing was changed). Rules and limits: AGENTS.md,
# section "iTerm Layout for Slide Work".
setopt err_exit no_unset pipe_fail

deck=${1:-}
port=3031
[[ ${2:-} == --port ]] && port=${3:?--port needs a number}
[[ -n $deck && -f ${deck%/}/slides.md ]] || { print -u2 "usage: $0 <deck-directory> [--port N]  (<deck>/slides.md must exist)"; exit 2 }
deck=${deck%/}
[[ $port == <-> ]] || { print -u2 "port must be a number: $port"; exit 2 }
(( $+commands[+iterm2] )) || { print -u2 "+iterm2 not found (skill iterm2)"; exit 69 }
[[ -n ${ITERM_SESSION_ID:-} ]] || { print -u2 "ITERM_SESSION_ID is empty: run this from an iTerm2 pane"; exit 1 }

repo=$(git rev-parse --show-toplevel)
agent=${ITERM_SESSION_ID#*:}   # "w1t0p0:<GUID>" -> "<GUID>"

# 1. The port must be free. Never stop a foreign server from here: report it, let the caller decide.
if pid=$(lsof -nP -iTCP:$port -sTCP:LISTEN -t 2>/dev/null | head -n 1) && [[ -n $pid ]]; then
  cwd=$(lsof -a -p $pid -d cwd -Fn 2>/dev/null | perl -ne 'print $1 if /^n(.*)/')
  print -u2 "port $port in use: pid=$pid cwd=${cwd:-?} cmd=$(ps -o command= -p $pid)"
  [[ -d ${cwd:-/nonexistent} ]] || print -u2 "its working directory no longer exists (deleted worktree): stop it"
  exit 75
fi

# 2. Right column first, so it keeps the full height. Then the dev pane under the agent.
right=$(+iterm2 split $agent --vertical --cwd $repo | perl -ne 'print $1 if /"session_id": "([^"]+)"/')
dev=$(+iterm2 split $agent --horizontal --cwd $repo | perl -ne 'print $1 if /"session_id": "([^"]+)"/')
[[ -n $right && -n $dev ]] || { print -u2 "split failed"; exit 1 }

# 3. Start the server and wait until it prints its URL.
+iterm2 send $dev "bun run dev -- --port $port ./$deck/slides.md" >/dev/null
+iterm2 wait $dev --pattern "localhost:$port|[Ee]rror" --timeout 120 >/dev/null
curl -s -o /dev/null -m 5 -w '' --fail http://localhost:$port/ || { print -u2 "dev server does not answer on port $port; see pane $dev"; exit 1 }

# 4. Browser: `browse --split` divides the placeholder, so close the placeholder afterwards;
#    the browser then fills the whole right column. The first load of localhost makes iTerm2 ask
#    "A script wants to load a URL": answer OK and tick "Remember my choice".
browser=$(+iterm2 browse http://localhost:$port/ --split $right | perl -ne 'print $1 if /"session_id": "([^"]+)"/')
+iterm2 close $right >/dev/null
print -r -- "{\"agent\": \"$agent\", \"dev\": \"$dev\", \"browser\": \"$browser\", \"port\": $port}"
