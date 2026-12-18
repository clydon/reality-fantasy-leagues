#!/usr/bin/env bash
# Sets up an Ubuntu 24.04 server on Oracle Cloud for the app (docs/HOSTING.md, "Oracle"): swap, the firewall Oracle's images ship
# (it rejects everything but SSH), Node 24, Caddy for HTTPS, the app's user and folders, journald's limits and automatic security
# updates. Safe to run again: each step checks first. Run as root from the folder holding this file and its neighbours:
#
#   scp -r scripts/server ubuntu@<ip>:/tmp/gys-server && ssh ubuntu@<ip> 'sudo bash /tmp/gys-server/setup.sh'
#
# Secrets never pass through here: /etc/gys/app.env is put there by its own step (deploy.md).
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
export DEBIAN_FRONTEND=noninteractive

# Swap: the small machine has 1 GB of memory; the Arm one 4. Two GB of swap keeps a spike from killing the app.
if ! swapon --show | grep -q .; then
  fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile >/dev/null && swapon /swapfile
  grep -q '^/swapfile ' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi
echo 'vm.swappiness=10' > /etc/sysctl.d/99-gys.conf && sysctl -q -p /etc/sysctl.d/99-gys.conf

# Firewall: web traffic in, ahead of the image's closing REJECT rule, kept across reboots. (Oracle's network has its own rules too:
# the gys-web security group opens 80 and 443 to this machine only.)
for port in 80 443; do
  iptables -C INPUT -p tcp -m state --state NEW -m tcp --dport "$port" -j ACCEPT 2>/dev/null ||
    iptables -I INPUT "$(iptables -L INPUT --line-numbers | awk '/REJECT/ {print $1; exit}')" -p tcp -m state --state NEW -m tcp --dport "$port" -j ACCEPT
done
command -v netfilter-persistent >/dev/null && netfilter-persistent save >/dev/null

apt-get update -q
apt-get -yq -o Dpkg::Options::=--force-confold upgrade
apt-get -yq install curl ca-certificates gnupg debian-keyring debian-archive-keyring apt-transport-https unattended-upgrades jq

# Node 24, what the app is built and tested with.
if ! node -v 2>/dev/null | grep -q '^v24\.'; then
  curl -fsSL https://deb.nodesource.com/setup_24.x | bash - >/dev/null
  apt-get -yq install nodejs
fi

# Caddy: HTTPS certificates by itself (Let's Encrypt), in front of the app on 127.0.0.1:3000.
if ! command -v caddy >/dev/null; then
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | gpg --batch --yes --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' > /etc/apt/sources.list.d/caddy-stable.list
  apt-get update -q && apt-get -yq install caddy
fi

# The app runs as its own user, from /opt/gys/current (a link to the release in /opt/gys/releases), its settings in /etc/gys.
id gys >/dev/null 2>&1 || useradd --system --home-dir /opt/gys --shell /usr/sbin/nologin gys
install -d -o gys -g gys /opt/gys /opt/gys/releases
install -d -m 750 -o root -g gys /etc/gys

# Logs: the app's and Caddy's go to journald, kept 30 days and at most 1 GB.
mkdir -p /etc/systemd/journald.conf.d
printf '[Journal]\nSystemMaxUse=1G\nMaxRetentionSec=30day\n' > /etc/systemd/journald.conf.d/gys.conf
systemctl restart systemd-journald

# Security updates install themselves.
printf 'APT::Periodic::Update-Package-Lists "1";\nAPT::Periodic::Unattended-Upgrade "1";\n' > /etc/apt/apt.conf.d/20auto-upgrades

install -m 644 "$here/gys-app.service" /etc/systemd/system/gys-app.service
systemctl daemon-reload
systemctl enable gys-app >/dev/null 2>&1 || true

echo "set up: $(node -v), $(caddy version | cut -d' ' -f1), swap $(swapon --show --noheadings --bytes | awk '{s+=$3} END {print int(s/1048576)" MB"}')"
