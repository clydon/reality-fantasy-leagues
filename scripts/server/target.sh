# Where the app runs: read by every script here (docs/DEPLOY.md). When the Arm machine replaces the small one, change the
# address and the processor here, and nothing else. Each value can also be set for one run: GYS_SERVER=... bash scripts/server/....
GYS_SERVER="${GYS_SERVER:-ubuntu@141.148.59.22}"          # gys-app-micro (Oracle, x86, 1 GB)
GYS_ARCH="${GYS_ARCH:-x64}"                               # arm64 on the Arm machine
GYS_KEY="${GYS_KEY:-$HOME/.ssh/oracle-gys-app}"
GYS_SITE="${GYS_SITE:-https://www.gameyourshow.com}"
GYS_BUILD_SETTINGS="${GYS_BUILD_SETTINGS:-$HOME/.gys/build.env}"   # the NEXT_PUBLIC_* values only (public)
GYS_OUT="${GYS_OUT:-$HOME/.gys/releases}"                 # built releases and their logs, on this machine
gys_ssh() { ssh -i "$GYS_KEY" -o BatchMode=yes -o ConnectTimeout=20 "$GYS_SERVER" "$@"; }
