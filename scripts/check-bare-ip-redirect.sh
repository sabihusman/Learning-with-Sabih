#!/usr/bin/env bash
# Deploy-time check for the bare-IP redirect (decision 10, 2026-12-09).
#
# The study guide's canonical home is https://learnwithsabih.com. On the server's
# bare IP, nginx's default_server (sites-available/mba-vault) answers study-guide
# paths with a 301 to the domain, while its more specific locations keep proxying
# /wellmark, /vault, /baby and the OAuth .well-known endpoints exactly as before.
# This script asserts both halves, so a config change that breaks either fails CI.
#
# Usage: scripts/check-bare-ip-redirect.sh [ip] [domain]
# Runs anywhere with curl; the IP's certificate is publicly valid, so no -k.
set -u
IP="${1:-95.216.159.93}"
DOMAIN="${2:-learnwithsabih.com}"
fail=0

# expect URL CODE [LOCATION]  (LOCATION compared exactly when given)
expect() {
  local url="$1" want_code="$2" want_loc="${3:-}"
  local out code loc
  out=$(curl -s -o /dev/null --max-time 15 -w '%{http_code} %{redirect_url}' "$url")
  code="${out%% *}"
  loc="${out#* }"
  if [ "$code" = "$want_code" ] && { [ -z "$want_loc" ] || [ "$loc" = "$want_loc" ]; }; then
    echo "PASS $url -> $code ${loc}"
  else
    echo "FAIL $url -> got $code ${loc}; want $want_code ${want_loc}"
    fail=1
  fi
}

# Study-guide paths on the bare IP: permanent redirect to the domain, path and query kept.
expect "https://$IP/" 301 "https://$DOMAIN/"
expect "https://$IP/topics/sorting/" 301 "https://$DOMAIN/topics/sorting/"
expect "https://$IP/topics/sorting/?from=ip" 301 "https://$DOMAIN/topics/sorting/?from=ip"
expect "https://$IP/sitemap.xml" 301 "https://$DOMAIN/sitemap.xml"

# The proxies on the same server block: unchanged.
expect "https://$IP/wellmark" 301 "https://$IP/wellmark/"
expect "https://$IP/wellmark/" 401
expect "https://$IP/baby/" 401
expect "https://$IP/vault" 307 "https://$IP/vault/login"
expect "https://$IP/.well-known/oauth-authorization-server" 200

# The domain itself still serves the site.
expect "https://$DOMAIN/" 200
expect "https://$DOMAIN/topics/sorting/" 200

exit "$fail"
