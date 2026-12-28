#!/usr/bin/env bash
# Installs (or reinstalls) a macOS LaunchAgent that dumps the Railway database every Sunday at 12:00 into
# ~/Backups/fit-tracker, keeping 8 weeks. If the Mac is asleep then, launchd runs it on wake; if it is off, that week
# is skipped. The job never touches the repo: macOS blocks launchd from ~/Documents, so the dump command lives in the
# plist and names the Railway project instead of relying on the repo's link. Log: ~/Backups/fit-tracker/backup.log.
# Check a copy: pnpm db:restore:check ~/Backups/fit-tracker/<file>.dump
# Remove: launchctl bootout gui/$(id -u)/com.fittracker.backup-railway && rm ~/Library/LaunchAgents/com.fittracker.backup-railway.plist
set -euo pipefail
cd "$(dirname "$0")/../../.."
label=com.fittracker.backup-railway
plist="$HOME/Library/LaunchAgents/$label.plist"
dir="$HOME/Backups/fit-tracker"
project="$(railway status --json | jq -r .id)"
mkdir -p "$dir" && chmod 700 "$dir"
# Same pg_dump as `backup.sh railway`; a failed dump leaves no file behind.
job='umask 077; date; f="'"$dir"'/fit-tracker-railway-$(date +%Y-%m-%dT%H%M%S).dump"
railway ssh -p '"$project"' -e production -s Postgres -- pg_dump --format=custom --no-owner > "$f" || { rm -f "$f"; exit 1; }
find "'"$dir"'" -name "fit-tracker-railway-*.dump" -mtime +56 -delete; echo "$f"'
cat > "$plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>$label</string>
  <key>ProgramArguments</key>
  <array><string>/bin/bash</string><string>-c</string><string>$(printf '%s' "$job" | sed 's/&/\&amp;/g; s/</\&lt;/g; s/>/\&gt;/g')</string></array>
  <key>WorkingDirectory</key><string>$dir</string>
  <key>EnvironmentVariables</key><dict><key>PATH</key><string>$(dirname "$(command -v railway)"):/usr/bin:/bin</string></dict>
  <key>StartCalendarInterval</key><dict><key>Weekday</key><integer>0</integer><key>Hour</key><integer>12</integer><key>Minute</key><integer>0</integer></dict>
  <key>StandardOutPath</key><string>$dir/backup.log</string>
  <key>StandardErrorPath</key><string>$dir/backup.log</string>
</dict>
</plist>
PLIST
plutil -lint -s "$plist"
launchctl bootout "gui/$(id -u)/$label" 2>/dev/null || true
launchctl bootstrap "gui/$(id -u)" "$plist"
echo "$plist"
