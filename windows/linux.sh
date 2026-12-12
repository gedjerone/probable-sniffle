#!/usr/bin/env bash
set -euo pipefail
dir=/data/coolify/source
if [[ $1 == prepare ]]; then
    if ! grep -Eq '^systemd[ ]*=[ ]*true' /etc/wsl.conf 2>/dev/null; then
        touch /etc/wsl.conf
        sed -i '/^systemd[ ]*=/d' /etc/wsl.conf
        if grep -qx '\[boot\]' /etc/wsl.conf; then
            sed -i '/^\[boot\]$/a systemd=true' /etc/wsl.conf
        else
            printf '\n[boot]\nsystemd=true\n' >> /etc/wsl.conf
        fi
    fi
    exit
fi
[[ -d /run/systemd/system ]] || { echo "WSL: systemd required. Update WSL."; exit 1; }
if [[ $1 == install && ! -f /var/lib/vibekit-installed ]]; then
    export DEBIAN_FRONTEND=noninteractive
    apt-get update
    apt-get install -y ca-certificates curl openssh-server procps
    ssh-keygen -A
    printf 'PasswordAuthentication no\nPermitRootLogin prohibit-password\n' > /etc/ssh/sshd_config.d/00-vibekit.conf
    systemctl enable --now ssh
    systemctl restart ssh
    mkdir -p "$dir"
    cat > "$dir/docker-compose.custom.yml" <<'YAML'
services:
  coolify:
    ports: !override
      - "127.0.0.1:8000:8080"
      - "127.0.0.1:6001:6001"
      - "127.0.0.1:6002:6002"
YAML
    curl --proto '=https' --proto-redir '=https' -fsSL --retry 3 https://cdn.coollabs.io/coolify/install.sh -o /root/coolify-install.sh
    bash /root/coolify-install.sh
    docker inspect coolify >/dev/null
    touch /var/lib/vibekit-installed
fi
systemctl start docker ssh
cd "$dir"
if ! docker ps --format '{{.Names}}' | grep -x coolify >/dev/null; then
    docker compose --env-file .env -f docker-compose.yml -f docker-compose.prod.yml -f docker-compose.custom.yml up -d
fi
docker port coolify 8080/tcp | grep -Fx '127.0.0.1:8000'
curl --retry 20 --retry-delay 3 --retry-all-errors --max-time 8 -fsS http://127.0.0.1:8000/ -o /dev/null
