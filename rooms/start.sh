#!/bin/sh
# Starts the game server if it is not running yet, then opens the game. Used by the desktop icon.
cd "$(dirname "$(readlink -f "$0")")/.." || exit 1
up() { curl -s -o /dev/null --max-time 2 http://localhost:8080/room.js; }
if ! up; then
  mkdir -p /tmp/opencode
  # As its own service, so closing the terminal or app that started it does not stop the game.
  systemctl --user reset-failed cricket 2>/dev/null
  systemd-run --user --quiet --collect --unit=cricket --working-directory="$PWD" -p Restart=on-failure -p RestartSec=2 \
    -p StandardOutput=append:/tmp/opencode/cricket.log -p StandardError=append:/tmp/opencode/cricket.log "$(command -v node)" rooms/server.js
  for _ in 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15; do up && break; sleep 1; done
fi
[ "$1" = --quiet ] && up && exit 0
if up; then exec xdg-open http://localhost:8080; fi
notify-send 'DM Cricket' 'The game could not start. See /tmp/opencode/cricket.log' 2>/dev/null
exit 1
