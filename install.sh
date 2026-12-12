#!/usr/bin/env bash
# ============================================================================
# ViceTable Web 一键部署脚本
#
# 只做这些事：
#   1. 检查 CentOS 环境
#   2. 检查 Nginx / Docker / Docker Compose
#   3. Docker 缺失时，由用户选择脚本安装或自行安装
#   4. 收集网页端配置，生成 .env
#   5. 在 Node 22 容器里构建 .output
#   6. 启动 vicetable-web 容器并做本机健康检查
#
# 不安装、不配置、不 reload Nginx；不创建宝塔站点；不处理域名和证书。
# 网站、反向代理、SSL 全部由用户在宝塔面板或其他面板自行完成。
# ============================================================================
set -Eeuo pipefail
IFS=$' \n\t'

SCRIPT_VERSION="1.1.2"
REPO_URL="${REPO_URL:-https://github.com/table-workshop/vicetable-web.git}"
ARCHIVE_URL="${ARCHIVE_URL:-https://github.com/table-workshop/vicetable-web/archive/refs/heads/main.tar.gz}"
DEFAULT_APP_DIR="/www/wwwroot/vicetable-web"
LOG_FILE="${LOG_FILE:-/var/log/vicetable-web-install.log}"

APP_DIR=""
CENTOS_MAJOR=""
ARCH=""
PKG_MGR=""
CHOICE=""
DOCKER_REPO_URL=""
DOCKER_REPO_NAME=""
NPM_REGISTRY="https://registry.npmmirror.com"
DOCKER_REGISTRY_MIRROR=""
COMPOSE_CMD=()
NGINX_BIN=""
NGINX_VERSION=""
NGINX_ACTIVE=""
NGINX_PORTS=""
NGINX_CONFIGS=""
BT_PANEL=0
ENV_FILE=""
WEB_PORT="3000"
API_HOST=""
API_ORIGIN=""
ADMIN_ORIGIN=""
APP_KEY=""
SESSION_SECRET=""
CLAIM_SECRET=""
UPDATE_CODE=0
OUTPUT_BACKUP=""
HAD_OUTPUT=0
BUILD_BACKUP_ACTIVE=0

# ---------------------------------------------------------------------------
# 输出与错误处理
# ---------------------------------------------------------------------------
if [ -t 1 ]; then
  C_RESET=$'\033[0m'
  C_BOLD=$'\033[1m'
  C_BLUE=$'\033[34m'
  C_GREEN=$'\033[32m'
  C_YELLOW=$'\033[33m'
  C_RED=$'\033[31m'
else
  C_RESET=""
  C_BOLD=""
  C_BLUE=""
  C_GREEN=""
  C_YELLOW=""
  C_RED=""
fi

log()  { printf '%s\n' "$*"; }
info() { printf '%s[信息]%s %s\n' "$C_BLUE" "$C_RESET" "$*"; }
ok()   { printf '%s[完成]%s %s\n' "$C_GREEN" "$C_RESET" "$*"; }
warn() { printf '%s[注意]%s %s\n' "$C_YELLOW" "$C_RESET" "$*" >&2; }
die()  { printf '%s[失败]%s %s\n' "$C_RED" "$C_RESET" "$*" >&2; exit 1; }

on_exit() {
  local rc=$?
  trap - EXIT
  if [ "${BUILD_BACKUP_ACTIVE:-0}" = "1" ] && [ -n "${OUTPUT_BACKUP:-}" ] && [ -d "$OUTPUT_BACKUP" ]; then
    warn "构建未完成，正在恢复上一份 .output……"
    rm -rf "$APP_DIR/.output"
    mv "$OUTPUT_BACKUP" "$APP_DIR/.output" || true
  fi
  exit "$rc"
}

on_error() {
  local rc=$?
  warn "安装在第 ${BASH_LINENO[0]:-?} 行中断（退出码 ${rc}）。日志：$LOG_FILE"
}

trap on_exit EXIT
trap on_error ERR

# ---------------------------------------------------------------------------
# 帮助
# ---------------------------------------------------------------------------
usage() {
  cat <<EOF
ViceTable Web 一键部署脚本 ${SCRIPT_VERSION}

用法：
  sudo bash install.sh [选项]

默认安装目录：/www/wwwroot/vicetable-web（在项目目录内运行时使用当前目录）

选项：
  --update       如果当前目录是 Git 仓库，先执行 git pull --ff-only
  -V, --version  显示版本号
  -h, --help     显示帮助

脚本会做什么：
  - 检查 CentOS 7/8/9、架构、磁盘和内存
  - 只检测 Nginx，不安装、不修改 Nginx 配置
  - 检测 Docker / Docker Compose；缺失时由你选择脚本安装或自行安装
  - 让你填写 API 域名、API Origin、后台域名、appKey、claimSecret、网页端口
  - 自动生成 NUXT_SESSION_SECRET
  - 在 node:22-bookworm 容器中构建 .output
  - 启动 vicetable-web，并检查 http://127.0.0.1:端口/

脚本不会做什么：
  - 不安装 Nginx
  - 不创建宝塔网站
  - 不绑定域名
  - 不配置反向代理
  - 不申请或安装 SSL 证书
  - 不修改 /www/server/panel 或 /etc/nginx 下的站点配置

依赖：
  - root 权限
  - curl、tar、grep、awk
  - 初始安装不强制要求 git；没有 git 时脚本会下载 GitHub 源码压缩包
  - 使用 --update 自动拉取更新时需要 git
EOF
}

for arg in "$@"; do
  case "$arg" in
    -h|--help) usage; exit 0 ;;
    -V|--version) printf '%s\n' "$SCRIPT_VERSION"; exit 0 ;;
    --update) UPDATE_CODE=1 ;;
    *) die "未知参数：$arg（使用 --help 查看帮助）" ;;
  esac
done

# ---------------------------------------------------------------------------
# 基础检查
# ---------------------------------------------------------------------------
if [ "$(id -u)" -ne 0 ]; then
  die "请使用 root 运行：sudo bash install.sh"
fi

mkdir -p "$(dirname "$LOG_FILE")"
touch "$LOG_FILE"
chmod 600 "$LOG_FILE"
umask 022
exec > >(tee -a "$LOG_FILE") 2>&1

log ""
log "${C_BOLD}ViceTable Web 一键部署${C_RESET}  v${SCRIPT_VERSION}"
log "日志：$LOG_FILE"
log ""

for cmd in curl tar grep awk sed mktemp; do
  command -v "$cmd" >/dev/null 2>&1 || die "缺少命令：$cmd。脚本不会替你安装这些基础工具。"
done

if [ -r /etc/os-release ]; then
  # shellcheck disable=SC1091
  . /etc/os-release
fi

if [ "${ID:-}" != "centos" ] && [ "${ID_LIKE:-}" != "centos" ] && [ ! -f /etc/centos-release ]; then
  die "当前系统不是 CentOS。本脚本只支持 CentOS 7/8/9。"
fi

CENTOS_MAJOR="${VERSION_ID:-}"
CENTOS_MAJOR="${CENTOS_MAJOR%%.*}"
if [ -z "$CENTOS_MAJOR" ] && [ -f /etc/centos-release ]; then
  CENTOS_MAJOR=$(sed -nE 's/.*release ([0-9]+).*/\1/p' /etc/centos-release | head -n1)
fi
case "$CENTOS_MAJOR" in
  7|8|9) ;;
  *) die "检测到 CentOS ${CENTOS_MAJOR:-未知版本}，本脚本只支持 7/8/9。" ;;
esac

ARCH="$(uname -m)"
case "$ARCH" in
  x86_64|aarch64) ;;
  *) die "当前架构 $ARCH 未验证，本脚本只支持 x86_64 / aarch64。" ;;
esac

if command -v dnf >/dev/null 2>&1; then
  PKG_MGR="dnf"
else
  PKG_MGR="yum"
fi

info "系统：CentOS ${CENTOS_MAJOR} / ${ARCH}"

check_disk_space() {
  local path="$1" avail
  [ -n "$path" ] || return 0
  avail=$(df -Pk "$path" 2>/dev/null | awk 'NR==2 {print $4}')
  if [ -n "$avail" ] && [ "$avail" -lt 5242880 ]; then
    warn "目录 $path 可用空间少于 5GB，Docker 镜像和构建产物可能放不下。"
  fi
}

if [ -r /proc/meminfo ]; then
  MEM_TOTAL_KB=$(awk '/^MemTotal:/ {print $2}' /proc/meminfo)
  if [ "${MEM_TOTAL_KB:-0}" -lt 1800000 ]; then
    warn "内存小于 2GB，Node 构建可能失败。建议至少 2GB，推荐 4GB。"
  fi
fi

check_disk_space "$PWD"

if ! command -v systemctl >/dev/null 2>&1; then
  die "未检测到 systemd。本脚本需要 systemctl 管理 Docker 服务。"
fi

# ---------------------------------------------------------------------------
# 选择函数
# ---------------------------------------------------------------------------
choose_one() {
  local title="$1"
  shift
  local -a options=("$@")
  local i n
  log ""
  log "${C_BOLD}${title}${C_RESET}"
  for i in "${!options[@]}"; do
    printf '  %d) %s\n' "$((i + 1))" "${options[$i]}"
  done
  while true; do
    read -r -p "请选择 [1-${#options[@]}]: " n || exit 1
    if [[ "$n" =~ ^[0-9]+$ ]] && [ "$n" -ge 1 ] && [ "$n" -le "${#options[@]}" ]; then
      CHOICE="$n"
      return 0
    fi
    warn "请输入 1-${#options[@]} 之间的数字。"
  done
}

confirm() {
  local answer
  read -r -p "$1 [y/N]: " answer || exit 1
  [[ "$answer" =~ ^[Yy]$ ]]
}

# ---------------------------------------------------------------------------
# 项目目录
# ---------------------------------------------------------------------------
download_source_archive() {
  local tmp_dir archive src

  tmp_dir="$(mktemp -d "${TMPDIR:-/tmp}/vicetable-web.XXXXXX")"
  archive="$tmp_dir/source.tar.gz"

  info "未找到 Git，改用 GitHub 源码压缩包。"
  if ! curl -fL --retry 3 --connect-timeout 15 --max-time 300 "$ARCHIVE_URL" -o "$archive"; then
    rm -rf "$tmp_dir"
    die "下载源码压缩包失败：$ARCHIVE_URL"
  fi

  if ! tar -xzf "$archive" -C "$tmp_dir"; then
    rm -rf "$tmp_dir"
    die "解压源码压缩包失败。"
  fi

  src="$tmp_dir/vicetable-web-main"
  if [ ! -f "$src/package.json" ]; then
    rm -rf "$tmp_dir"
    die "源码压缩包结构不符合预期。"
  fi

  if [ -d "$APP_DIR" ]; then
    rmdir "$APP_DIR" 2>/dev/null || {
      rm -rf "$tmp_dir"
      die "目录 $APP_DIR 不是空目录，无法解压源码。"
    }
  fi
  mv "$src" "$APP_DIR"
  rm -rf "$tmp_dir"
}

resolve_app_dir() {
  local script_dir
  script_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)"

  if [ -n "${APP_DIR:-}" ]; then
    APP_DIR="${APP_DIR%/}"
  elif [ -f "$script_dir/package.json" ] && [ -f "$script_dir/docker-compose.yml" ]; then
    APP_DIR="$script_dir"
  elif [ -f "$PWD/package.json" ] && [ -f "$PWD/docker-compose.yml" ] && [ -f "$PWD/install.sh" ]; then
    # 允许从 /tmp 下载脚本后，在已有项目目录内直接更新安装。
    APP_DIR="$PWD"
  else
    APP_DIR="$DEFAULT_APP_DIR"
  fi

  [[ "$APP_DIR" = /* ]] || APP_DIR="$PWD/$APP_DIR"
  check_disk_space "$(dirname "$APP_DIR")"

  if [ -f "$APP_DIR/package.json" ] && [ -f "$APP_DIR/docker-compose.yml" ]; then
    info "项目目录：$APP_DIR"
    if [ "$UPDATE_CODE" = "1" ]; then
      if ! command -v git >/dev/null 2>&1; then
        warn "系统没有 git，跳过 --update。"
      elif [ -d "$APP_DIR/.git" ]; then
        if [ -n "$(git -C "$APP_DIR" status --porcelain 2>/dev/null)" ]; then
          warn "项目目录有未提交改动，跳过 git pull。"
        else
          info "更新代码：git pull --ff-only"
          git -C "$APP_DIR" pull --ff-only || warn "git pull 失败，继续使用当前代码。"
        fi
      else
        warn "项目目录不是 Git 仓库，跳过 --update。"
      fi
    fi
    return 0
  fi

  if [ -d "$APP_DIR" ] && [ -n "$(ls -A "$APP_DIR" 2>/dev/null || true)" ]; then
    die "目录 $APP_DIR 已存在且不是有效项目目录。请清理后重试，或设置 APP_DIR 指向其他目录。"
  fi

  mkdir -p "$(dirname "$APP_DIR")"

  if command -v git >/dev/null 2>&1; then
    info "未在脚本目录找到项目，克隆到：$APP_DIR"
    git clone --depth 1 "$REPO_URL" "$APP_DIR" || die "克隆仓库失败：$REPO_URL"
  else
    info "未在脚本目录找到项目，下载到：$APP_DIR"
    download_source_archive
  fi

  [ -f "$APP_DIR/package.json" ] || die "源码准备完成，但没有找到 package.json。"
  info "项目目录：$APP_DIR"
}

# ---------------------------------------------------------------------------
# Nginx：只读检测，绝不安装 / 修改 / reload
# ---------------------------------------------------------------------------
detect_nginx() {
  if command -v nginx >/dev/null 2>&1; then
    NGINX_BIN="$(command -v nginx)"
  elif [ -x /www/server/nginx/sbin/nginx ]; then
    NGINX_BIN="/www/server/nginx/sbin/nginx"
  fi

  [ -d /www/server/panel ] && BT_PANEL=1

  if [ -n "$NGINX_BIN" ]; then
    NGINX_VERSION="$("$NGINX_BIN" -v 2>&1 | head -n1 || true)"
    NGINX_ACTIVE="$(systemctl is-active nginx 2>/dev/null || true)"
    if [ "$NGINX_ACTIVE" != "active" ] && command -v pgrep >/dev/null 2>&1 && pgrep -f '[n]ginx: master process' >/dev/null 2>&1; then
      NGINX_ACTIVE="active"
    fi
  fi

  if command -v ss >/dev/null 2>&1; then
    for port in 80 443; do
      if ss -lnt 2>/dev/null | awk 'NR > 1 {print $4}' | grep -Eq "[:.]${port}$"; then
        NGINX_PORTS="${NGINX_PORTS}${NGINX_PORTS:+, }${port}"
      fi
    done
  elif command -v netstat >/dev/null 2>&1; then
    for port in 80 443; do
      if netstat -lnt 2>/dev/null | awk 'NR > 2 {print $4}' | grep -Eq "[:.]${port}$"; then
        NGINX_PORTS="${NGINX_PORTS}${NGINX_PORTS:+, }${port}"
      fi
    done
  fi

  for conf in /etc/nginx/nginx.conf /www/server/nginx/conf/nginx.conf; do
    if [ -r "$conf" ]; then
      NGINX_CONFIGS="${NGINX_CONFIGS}${NGINX_CONFIGS:+, }${conf}"
    fi
  done

  log ""
  log "${C_BOLD}Nginx 检测（只读）${C_RESET}"
  if [ -n "$NGINX_BIN" ]; then
    log "  安装：是"
    log "  路径：$NGINX_BIN"
    log "  版本：${NGINX_VERSION:-未知}"
    log "  状态：${NGINX_ACTIVE:-未知}"
    log "  监听：${NGINX_PORTS:-未检测到 80/443}"
    log "  配置：${NGINX_CONFIGS:-未读到配置路径}"
  else
    log "  安装：否"
    log "  脚本不会安装 Nginx。"
    if [ "$BT_PANEL" = "1" ]; then
      warn "检测到宝塔面板。请先在宝塔「软件商店」安装 Nginx，再用宝塔新建站点。"
    else
      warn "未检测到 Nginx。请自行安装 Nginx 或使用宝塔面板，脚本不会代装。"
    fi
  fi
  if [ "$BT_PANEL" = "1" ]; then
    log "  宝塔面板：已检测到"
  fi
}

# ---------------------------------------------------------------------------
# CentOS 7 yum 失效时的 Vault 兜底
# ---------------------------------------------------------------------------
configure_centos7_vault() {
  local stamp backup_dir
  stamp="$(date +%Y%m%d%H%M%S)"
  backup_dir="/etc/yum.repos.d/backup-${stamp}"
  mkdir -p "$backup_dir"

  shopt -s nullglob
  for repo in /etc/yum.repos.d/CentOS-*.repo; do
    mv "$repo" "$backup_dir/"
  done
  shopt -u nullglob

  cat > /etc/yum.repos.d/CentOS-Vault.repo <<'EOF'
[base]
name=CentOS-7.9.2009 - Base
baseurl=https://vault.centos.org/7.9.2009/os/$basearch/
gpgcheck=1
gpgkey=file:///etc/pki/rpm-gpg/RPM-GPG-KEY-CentOS-7
enabled=1

[updates]
name=CentOS-7.9.2009 - Updates
baseurl=https://vault.centos.org/7.9.2009/updates/$basearch/
gpgcheck=1
gpgkey=file:///etc/pki/rpm-gpg/RPM-GPG-KEY-CentOS-7
enabled=1

[extras]
name=CentOS-7.9.2009 - Extras
baseurl=https://vault.centos.org/7.9.2009/extras/$basearch/
gpgcheck=1
gpgkey=file:///etc/pki/rpm-gpg/RPM-GPG-KEY-CentOS-7
enabled=1
EOF

  info "旧仓库文件已备份到：$backup_dir"
  "$PKG_MGR" clean all >/dev/null 2>&1 || true
  "$PKG_MGR" makecache -y || die "CentOS Vault 源仍不可用，请检查服务器网络或 DNS。"
}

prepare_yum() {
  if ! "$PKG_MGR" makecache -y >/dev/null 2>&1; then
    if [ "$CENTOS_MAJOR" = "7" ]; then
      warn "CentOS 7 基础 yum 源不可用，通常是 CentOS 7 已 EOL 导致。"
      if confirm "是否切换到 CentOS Vault 官方归档源后继续？"; then
        configure_centos7_vault
      else
        die "请先修复 yum 源，或自行安装 Docker 后重新运行脚本。"
      fi
    else
      die "yum/dnf 元数据不可用，请先修复系统软件源。"
    fi
  fi
}

# ---------------------------------------------------------------------------
# Docker
# ---------------------------------------------------------------------------
docker_cli_installed() {
  command -v docker >/dev/null 2>&1
}

docker_daemon_ready() {
  docker_cli_installed && docker info >/dev/null 2>&1
}

compose_ready() {
  COMPOSE_CMD=()
  if docker_cli_installed && docker compose version >/dev/null 2>&1; then
    COMPOSE_CMD=(docker compose)
    return 0
  fi
  if command -v docker-compose >/dev/null 2>&1; then
    COMPOSE_CMD=(docker-compose)
    return 0
  fi
  return 1
}

choose_docker_repo() {
  choose_one "选择 Docker CE 软件源" \
    "阿里云" \
    "腾讯云" \
    "华为云" \
    "清华 TUNA" \
    "Docker 官方源"

  case "$CHOICE" in
    1) DOCKER_REPO_NAME="阿里云"; DOCKER_REPO_URL="https://mirrors.aliyun.com/docker-ce/linux/centos/docker-ce.repo" ;;
    2) DOCKER_REPO_NAME="腾讯云"; DOCKER_REPO_URL="https://mirrors.cloud.tencent.com/docker-ce/linux/centos/docker-ce.repo" ;;
    3) DOCKER_REPO_NAME="华为云"; DOCKER_REPO_URL="https://repo.huaweicloud.com/docker-ce/linux/centos/docker-ce.repo" ;;
    4) DOCKER_REPO_NAME="清华 TUNA"; DOCKER_REPO_URL="https://mirrors.tuna.tsinghua.edu.cn/docker-ce/linux/centos/docker-ce.repo" ;;
    5) DOCKER_REPO_NAME="Docker 官方源"; DOCKER_REPO_URL="https://download.docker.com/linux/centos/docker-ce.repo" ;;
  esac
}

install_docker_repo_file() {
  local tmp="/etc/yum.repos.d/.docker-ce.repo.tmp.$$"
  local old="/etc/yum.repos.d/docker-ce.repo"

  info "使用 Docker CE 源：${DOCKER_REPO_NAME}"
  curl -fsSL "$DOCKER_REPO_URL" -o "$tmp" || {
    rm -f "$tmp"
    die "下载 Docker CE 仓库文件失败：$DOCKER_REPO_URL"
  }
  grep -q 'docker-ce-stable' "$tmp" || die "下载到的文件不是有效的 Docker CE 仓库配置。"

  if [ -f "$old" ]; then
    cp -a "$old" "${old}.bak.$(date +%Y%m%d%H%M%S)"
  fi
  mv "$tmp" "$old"
  "$PKG_MGR" makecache -y >/dev/null 2>&1 || true
}

install_docker_ce() {
  prepare_yum
  choose_docker_repo
  install_docker_repo_file

  info "安装 Docker Engine 和 Compose 插件……"
  if ! "$PKG_MGR" install -y docker-ce docker-ce-cli containerd.io docker-compose-plugin docker-buildx-plugin; then
    warn "带 buildx 的安装失败，尝试不单独安装 buildx 再试一次。"
    "$PKG_MGR" install -y docker-ce docker-ce-cli containerd.io docker-compose-plugin || die "Docker 安装失败，请检查上面的 yum/dnf 错误。"
  fi

  systemctl enable --now docker || die "Docker 服务启动失败，请执行 systemctl status docker 查看原因。"
  sleep 2
  docker info >/dev/null 2>&1 || die "Docker 已安装，但守护进程不可用。"
  compose_ready || die "Docker Compose 插件仍不可用，请检查 docker compose version。"
  ok "Docker 安装完成。"
}

install_compose_plugin() {
  prepare_yum
  choose_docker_repo
  install_docker_repo_file
  info "安装 Docker Compose 插件……"
  "$PKG_MGR" install -y docker-compose-plugin || die "Docker Compose 插件安装失败。"
  compose_ready || die "Docker Compose 插件安装后仍不可用。"
  ok "Docker Compose 插件安装完成。"
}

wait_for_self_docker() {
  local answer
  log ""
  log "请自行安装 Docker Engine 和 Docker Compose 插件。"
  log "安装完成后回到这里，脚本只重新检测，不会替你安装。"
  while true; do
    if docker_cli_installed && docker_daemon_ready && compose_ready; then
      ok "已检测到可用的 Docker 和 Docker Compose。"
      return 0
    fi
    read -r -p "安装完成后按 Enter 重新检测，输入 q 退出：" answer || exit 1
    [ "$answer" = "q" ] && die "已退出。安装 Docker 后重新运行脚本即可。"
  done
}

ensure_docker() {
  log ""
  log "${C_BOLD}Docker 检测${C_RESET}"

  if docker_cli_installed; then
    info "已安装 Docker：$(docker --version 2>/dev/null || echo '版本未知')"
    if ! docker_daemon_ready; then
      info "Docker 服务未运行，正在启动……"
      systemctl enable --now docker || die "Docker 启动失败，请执行 systemctl status docker。"
      sleep 2
      docker_daemon_ready || die "Docker 已启动但不可用。"
    fi
  else
    choose_one "未检测到 Docker，请选择处理方式" \
      "由脚本安装 Docker（可选择软件源）" \
      "我已自行安装，重新检测" \
      "退出"
    case "$CHOICE" in
      1) install_docker_ce ;;
      2) wait_for_self_docker ;;
      3) die "已退出。" ;;
    esac
  fi

  if ! compose_ready; then
    warn "Docker 已安装，但没有找到 Docker Compose。"
    choose_one "请选择 Docker Compose 的处理方式" \
      "由脚本安装 Compose 插件" \
      "我已自行安装，重新检测" \
      "退出"
    case "$CHOICE" in
      1) install_compose_plugin ;;
      2) wait_for_self_docker ;;
      3) die "已退出。" ;;
    esac
  fi

  ok "Docker：$(docker --version 2>/dev/null || echo '已安装')"
  ok "Compose：${COMPOSE_CMD[*]}"
}

# ---------------------------------------------------------------------------
# 可选：Docker 镜像加速
# ---------------------------------------------------------------------------
setup_registry_mirror() {
  choose_one "是否配置 Docker 镜像加速？" \
    "不配置，直接使用当前 Docker 配置" \
    "腾讯云内网镜像（仅腾讯云 CVM 可用）" \
    "阿里云镜像加速（需要你自己的专属地址）" \
    "自定义镜像地址"

  case "$CHOICE" in
    1) return 0 ;;
    2) DOCKER_REGISTRY_MIRROR="https://mirror.ccs.tencentyun.com" ;;
    3)
      read -r -p "请输入阿里云镜像加速器地址（https://xxxx.mirror.aliyuncs.com）： " DOCKER_REGISTRY_MIRROR || exit 1
      ;;
    4)
      read -r -p "请输入镜像加速地址（https://...）： " DOCKER_REGISTRY_MIRROR || exit 1
      ;;
  esac

  DOCKER_REGISTRY_MIRROR="${DOCKER_REGISTRY_MIRROR%/}"
  [[ "$DOCKER_REGISTRY_MIRROR" =~ ^https?://[^/]+$ ]] || die "镜像地址必须是 http(s) origin，不能带路径。"

  if [ -n "$(docker ps -q 2>/dev/null || true)" ]; then
    warn "修改镜像加速会重启 Docker，当前有运行中的容器。"
    confirm "确认现在重启 Docker？" || return 0
  fi

  local daemon_file="/etc/docker/daemon.json"
  local backup=""
  local python_bin=""
  command -v python3 >/dev/null 2>&1 && python_bin="python3"
  [ -z "$python_bin" ] && command -v python >/dev/null 2>&1 && python_bin="python"
  if [ -z "$python_bin" ]; then
    warn "未找到 python/python3，无法安全合并 daemon.json。请手动配置 registry-mirrors。"
    return 0
  fi

  mkdir -p /etc/docker
  if [ -f "$daemon_file" ]; then
    backup="${daemon_file}.bak.$(date +%Y%m%d%H%M%S)"
    cp -a "$daemon_file" "$backup"
  fi

  if ! "$python_bin" - "$daemon_file" "$DOCKER_REGISTRY_MIRROR" <<'PY'
import json
import os
import sys

path, mirror = sys.argv[1], sys.argv[2]
data = {}
if os.path.exists(path) and os.path.getsize(path) > 0:
    with open(path, "r", encoding="utf-8") as f:
        data = json.load(f)
if not isinstance(data, dict):
    raise SystemExit("daemon.json root must be an object")
mirrors = data.get("registry-mirrors", [])
if not isinstance(mirrors, list):
    mirrors = []
if mirror not in mirrors:
    mirrors.insert(0, mirror)
data["registry-mirrors"] = mirrors
tmp = path + ".tmp"
with open(tmp, "w", encoding="utf-8") as f:
    json.dump(data, f, ensure_ascii=False, indent=2)
    f.write("\n")
os.replace(tmp, path)
PY
  then
    warn "daemon.json 合并失败，未修改 Docker 配置。"
    [ -n "$backup" ] && cp -a "$backup" "$daemon_file"
    return 0
  fi

  chmod 644 "$daemon_file"
  if ! systemctl restart docker; then
    warn "Docker 重启失败，正在恢复原来的 daemon.json。"
    if [ -n "$backup" ]; then
      cp -a "$backup" "$daemon_file"
    else
      rm -f "$daemon_file"
    fi
    systemctl restart docker || true
    return 0
  fi

  sleep 2
  if docker info >/dev/null 2>&1; then
    ok "Docker 镜像加速已配置：$DOCKER_REGISTRY_MIRROR"
  else
    warn "Docker 重启后未就绪，请检查 systemctl status docker。"
  fi
}

# ---------------------------------------------------------------------------
# npm 源
# ---------------------------------------------------------------------------
choose_npm_registry() {
  choose_one "选择构建时使用的 npm 源" \
    "npmmirror（阿里云，推荐国内服务器）" \
    "华为云" \
    "npm 官方源" \
    "自定义地址"

  case "$CHOICE" in
    1) NPM_REGISTRY="https://registry.npmmirror.com" ;;
    2) NPM_REGISTRY="https://repo.huaweicloud.com/repository/npm/" ;;
    3) NPM_REGISTRY="https://registry.npmjs.org/" ;;
    4)
      read -r -p "请输入 npm registry 地址（https://...）： " NPM_REGISTRY || exit 1
      ;;
  esac
  NPM_REGISTRY="${NPM_REGISTRY%/}"
  [[ "$NPM_REGISTRY" =~ ^https?://[^/]+ ]] || die "npm registry 地址无效。"
  info "npm 源：$NPM_REGISTRY"
}

# ---------------------------------------------------------------------------
# 配置 .env
# ---------------------------------------------------------------------------
generate_session_secret() {
  if command -v openssl >/dev/null 2>&1; then
    openssl rand -hex 32
  else
    od -An -N32 -tx1 /dev/urandom | tr -d ' \n'
  fi
}

validate_env_value() {
  local name="$1" value="$2"
  [ -n "$value" ] || die "$name 不能为空。"
  if [[ "$value" == *$'\n'* || "$value" == *$'\r'* ]] || [[ "$value" =~ [[:space:]#\"\'\\$] ]]; then
    die "$name 包含空白、引号、反斜杠、# 或 \$，无法安全写入 .env。"
  fi
}

port_in_use() {
  local port="$1"
  if command -v ss >/dev/null 2>&1; then
    ss -lnt 2>/dev/null | awk 'NR > 1 {print $4}' | grep -Eq "[:.]${port}$"
  elif command -v netstat >/dev/null 2>&1; then
    netstat -lnt 2>/dev/null | awk 'NR > 2 {print $4}' | grep -Eq "[:.]${port}$"
  else
    return 1
  fi
}

ensure_web_port_free() {
  port_in_use "$WEB_PORT" || return 0
  if docker ps --format '{{.Names}}' 2>/dev/null | grep -qx 'vicetable-web'; then
    info "端口 $WEB_PORT 当前由旧 vicetable-web 容器使用，稍后会重建。"
    return 0
  fi
  die "端口 $WEB_PORT 已被其他程序占用，请换一个端口。"
}

env_value() {
  local key="$1"
  [ -f "$ENV_FILE" ] || return 0
  awk -v key="$key" '
    $0 ~ "^" key "=" {
      sub(/^[^=]*=/, "", $0)
      gsub(/^"|"$/, "", $0)
      print
      exit
    }
  ' "$ENV_FILE"
}

set_env_value() {
  local key="$1" value="$2" tmp="${ENV_FILE}.tmp.$$"
  [ -f "$ENV_FILE" ] || die "找不到 .env，无法写入 $key。"
  (
    umask 077
    awk -v key="$key" -v value="$value" '
      BEGIN { done = 0 }
      index($0, key "=") == 1 { print key "=" value; done = 1; next }
      { print }
      END { if (!done) print key "=" value }
    ' "$ENV_FILE" > "$tmp"
  )
  chmod 600 "$tmp"
  mv "$tmp" "$ENV_FILE"
  chmod 600 "$ENV_FILE"
}

prompt_admin_origin() {
  local label="${1:-后台域名（例如 admin.example.com 或 https://admin.example.com）}"
  while true; do
    read -r -p "${label}： " ADMIN_ORIGIN || exit 1
    ADMIN_ORIGIN="${ADMIN_ORIGIN//[[:space:]]/}"
    ADMIN_ORIGIN="${ADMIN_ORIGIN%/}"
    [[ "$ADMIN_ORIGIN" == http://* || "$ADMIN_ORIGIN" == https://* ]] \
      || ADMIN_ORIGIN="https://$ADMIN_ORIGIN"
    if [[ "$ADMIN_ORIGIN" =~ ^https?://[A-Za-z0-9.-]+(:[0-9]+)?$ ]]; then
      break
    fi
    warn "后台域名只能填 origin，例如 admin.example.com 或 https://admin.example.com，不能带路径。"
  done
}

validate_admin_origin() {
  [[ "$1" =~ ^https?://[A-Za-z0-9.-]+(:[0-9]+)?$ ]] \
    || die "NUXT_ADMIN_ORIGIN 必须是 http(s)://host[:port]，不能带路径。"
}

write_env_file() {
  local tmp="${ENV_FILE}.tmp.$$"
  (
    umask 077
    cat > "$tmp" <<EOF
# ViceTable Web 运行配置
# 由 install.sh 生成。不要提交到 Git。
NUXT_SESSION_SECRET=${SESSION_SECRET}
NUXT_CLAIM_SECRET=${CLAIM_SECRET}
NUXT_API_HOST=${API_HOST}
NUXT_API_ORIGIN=${API_ORIGIN}
NUXT_ADMIN_ORIGIN=${ADMIN_ORIGIN}
NUXT_PUBLIC_MULTI_APP_KEY=${APP_KEY}
WEB_PORT=${WEB_PORT}
TZ=Asia/Shanghai
EOF
  )
  chmod 600 "$tmp"
  mv "$tmp" "$ENV_FILE"
  chmod 600 "$ENV_FILE"
}

collect_env() {
  ENV_FILE="$APP_DIR/.env"

  if [ -f "$ENV_FILE" ]; then
    log ""
    log "${C_BOLD}检测到已有 .env${C_RESET}"
    if confirm "保留现有 .env，不重新填写？"; then
      local missing=0 key
      for key in NUXT_SESSION_SECRET NUXT_CLAIM_SECRET NUXT_API_HOST NUXT_PUBLIC_MULTI_APP_KEY WEB_PORT; do
        if [ -z "$(env_value "$key")" ]; then
          warn ".env 缺少 $key"
          missing=1
        fi
      done
      [ "$missing" = "0" ] || die "现有 .env 不完整，请选择重新生成。"
      WEB_PORT="$(env_value WEB_PORT)"
      WEB_PORT="${WEB_PORT:-3000}"
      API_HOST="$(env_value NUXT_API_HOST)"
      API_ORIGIN="$(env_value NUXT_API_ORIGIN)"
      if [ -z "$API_ORIGIN" ]; then
        API_ORIGIN="https://$API_HOST"
        set_env_value NUXT_API_ORIGIN "$API_ORIGIN"
      fi
      APP_KEY="$(env_value NUXT_PUBLIC_MULTI_APP_KEY)"
      SESSION_SECRET="$(env_value NUXT_SESSION_SECRET)"
      CLAIM_SECRET="$(env_value NUXT_CLAIM_SECRET)"
      ADMIN_ORIGIN="$(env_value NUXT_ADMIN_ORIGIN)"

      if [ -z "$ADMIN_ORIGIN" ] || [[ ! "$ADMIN_ORIGIN" =~ ^https?://[A-Za-z0-9.-]+(:[0-9]+)?$ ]]; then
        warn "现有 .env 缺少有效的 NUXT_ADMIN_ORIGIN（后台域名）。"
        local admin_backup="${ENV_FILE}.bak.$(date +%Y%m%d%H%M%S)"
        cp -a "$ENV_FILE" "$admin_backup"
        info "原 .env 已备份到：$admin_backup"
        prompt_admin_origin "请补填后台域名（例如 admin.example.com）"
        validate_env_value "NUXT_ADMIN_ORIGIN" "$ADMIN_ORIGIN"
        set_env_value NUXT_ADMIN_ORIGIN "$ADMIN_ORIGIN"
        ok "已把后台域名写入现有 .env。"
      fi

      [[ "$WEB_PORT" =~ ^[0-9]+$ ]] && [ "$WEB_PORT" -ge 1 ] && [ "$WEB_PORT" -le 65535 ] \
        || die "现有 .env 的 WEB_PORT 不是 1-65535 的端口。"
      [[ "$API_HOST" =~ ^[A-Za-z0-9.-]+$ ]] \
        || die "现有 .env 的 NUXT_API_HOST 格式不正确。"
      [[ "$API_ORIGIN" =~ ^https?://[^/]+$ ]] \
        || die "现有 .env 的 NUXT_API_ORIGIN 必须是 http(s)://host[:port]，不能带路径。"
      [[ "$APP_KEY" =~ ^[A-Za-z0-9._-]+$ ]] \
        || die "现有 .env 的 NUXT_PUBLIC_MULTI_APP_KEY 格式不正确。"
      [ "${#SESSION_SECRET}" -ge 32 ] \
        || die "现有 .env 的 NUXT_SESSION_SECRET 少于 32 个字符，请选择重新生成。"
      [[ "$CLAIM_SECRET" =~ ^[A-Za-z0-9._~+/=:@-]+$ ]] \
        || die "现有 .env 的 NUXT_CLAIM_SECRET 格式不正确。"
      validate_env_value "NUXT_SESSION_SECRET" "$SESSION_SECRET"
      validate_env_value "NUXT_CLAIM_SECRET" "$CLAIM_SECRET"
      validate_admin_origin "$ADMIN_ORIGIN"

      chmod 600 "$ENV_FILE"
      ok "保留现有 .env。"
      return 0
    fi

    local backup="${ENV_FILE}.bak.$(date +%Y%m%d%H%M%S)"
    cp -a "$ENV_FILE" "$backup"
    info "原 .env 已备份到：$backup"
  fi

  log ""
  log "${C_BOLD}填写网页端配置${C_RESET}"
  log "这些值来自你的 API 与后台环境，不是脚本生成的。"
  log ""

  while true; do
    read -r -p "API 授权域名（只填域名，例如 api.example.com）： " API_HOST || exit 1
    API_HOST="${API_HOST#http://}"
    API_HOST="${API_HOST#https://}"
    API_HOST="${API_HOST%%/*}"
    [[ "$API_HOST" =~ ^[A-Za-z0-9.-]+$ ]] && [ -n "$API_HOST" ] && break
    warn "域名格式不正确，不要带协议和路径。"
  done

  while true; do
    read -r -p "API Origin（默认 https://${API_HOST}）： " API_ORIGIN || exit 1
    API_ORIGIN="${API_ORIGIN:-https://$API_HOST}"
    API_ORIGIN="${API_ORIGIN%/}"
    [[ "$API_ORIGIN" =~ ^https?://[^/]+$ ]] && break
    warn "Origin 必须是 http(s)://host[:port]，不能带路径。"
  done

  prompt_admin_origin "StarPro 后台域名（例如 admin.example.com 或 https://admin.example.com）"

  while true; do
    read -r -p "多应用 V2 appKey： " APP_KEY || exit 1
    APP_KEY="${APP_KEY//[[:space:]]/}"
    [[ "$APP_KEY" =~ ^[A-Za-z0-9._-]+$ ]] && break
    warn "appKey 不能为空，且只能包含字母、数字、点、下划线、短横线。"
  done

  while true; do
    IFS= read -r -s -p "签到/领奖 claimSecret（输入不显示）： " CLAIM_SECRET || exit 1
    printf '\n'
    [[ "$CLAIM_SECRET" =~ ^[A-Za-z0-9._~+/=:@-]+$ ]] && break
    warn "claimSecret 不能为空，且不能包含空白、引号或反斜杠。"
  done

  while true; do
    read -r -p "容器映射端口（默认 3000，只监听 127.0.0.1）： " WEB_PORT || exit 1
    WEB_PORT="${WEB_PORT:-3000}"
    [[ "$WEB_PORT" =~ ^[0-9]+$ ]] && [ "$WEB_PORT" -ge 1 ] && [ "$WEB_PORT" -le 65535 ] && break
    warn "端口必须是 1-65535 之间的数字。"
  done

  validate_env_value "NUXT_API_HOST" "$API_HOST"
  validate_env_value "NUXT_API_ORIGIN" "$API_ORIGIN"
  validate_env_value "NUXT_ADMIN_ORIGIN" "$ADMIN_ORIGIN"
  validate_env_value "NUXT_PUBLIC_MULTI_APP_KEY" "$APP_KEY"
  validate_env_value "NUXT_CLAIM_SECRET" "$CLAIM_SECRET"

  [[ "$API_HOST" =~ ^[A-Za-z0-9.-]+$ ]] || die "API Host 格式不正确。"
  [[ "$API_ORIGIN" =~ ^https?://[^/]+$ ]] || die "API Origin 必须是 http(s)://host[:port]，不能带路径。"
  validate_admin_origin "$ADMIN_ORIGIN"
  [[ "$APP_KEY" =~ ^[A-Za-z0-9._-]+$ ]] || die "appKey 格式不正确。"

  SESSION_SECRET="$(generate_session_secret)"
  [ "${#SESSION_SECRET}" -ge 32 ] || die "生成 NUXT_SESSION_SECRET 失败。"
  write_env_file

  ok "配置已写入 $ENV_FILE（权限 600）。"
  log "  API Host：$API_HOST"
  log "  API Origin：$API_ORIGIN"
  log "  后台域名：$ADMIN_ORIGIN"
  log "  appKey：$APP_KEY"
  log "  网页端口：$WEB_PORT"
  log "  NUXT_SESSION_SECRET：已自动生成（不显示）"
}

# ---------------------------------------------------------------------------
# 构建 .output
# ---------------------------------------------------------------------------
build_web() {
  [ -f "$APP_DIR/pnpm-lock.yaml" ] || die "缺少 pnpm-lock.yaml，无法锁定依赖版本。"
  [ -f "$APP_DIR/docker-compose.yml" ] || die "缺少 docker-compose.yml。"

  if ! (cd "$APP_DIR" && "${COMPOSE_CMD[@]}" config >/dev/null); then
    die "docker compose 配置校验失败，请检查 .env 中是否缺少必填项。"
  fi

  # public 是运行时静态资源，必须允许容器内 node 用户读取。
  # 兼容旧版本 umask 077 留下的 600 文件。
  if [ -d "$APP_DIR/public" ]; then
    chmod -R a+rX "$APP_DIR/public"
  fi

  if [ -d "$APP_DIR/.output" ]; then
    HAD_OUTPUT=1
    OUTPUT_BACKUP="$APP_DIR/.output.installer-backup"
    rm -rf "$OUTPUT_BACKUP"
    mv "$APP_DIR/.output" "$OUTPUT_BACKUP"
    BUILD_BACKUP_ACTIVE=1
  else
    HAD_OUTPUT=0
    OUTPUT_BACKUP=""
    rm -rf "$APP_DIR/.output"
  fi

  rm -rf "$APP_DIR/.nuxt"

  log ""
  log "${C_BOLD}构建网页端${C_RESET}"
  info "使用 node:22-bookworm 容器构建，不污染 CentOS 宿主机。"
  info "首次构建需要下载依赖，可能持续几分钟。"

  if ! docker run --rm \
    -v "$APP_DIR:/app" \
    -v /app/node_modules \
    -w /app \
    -e NPM_CONFIG_REGISTRY="$NPM_REGISTRY" \
    -e NODE_OPTIONS="--max-old-space-size=2048" \
    node:22-bookworm bash -lc '
      set -e
      npm install -g pnpm@9.15.0 --no-audit --no-fund --registry="$NPM_CONFIG_REGISTRY"
      pnpm config set registry "$NPM_CONFIG_REGISTRY"
      pnpm install --frozen-lockfile
      pnpm build
    '; then
    if [ "$HAD_OUTPUT" = "1" ] && [ -d "$OUTPUT_BACKUP" ]; then
      rm -rf "$APP_DIR/.output"
      mv "$OUTPUT_BACKUP" "$APP_DIR/.output"
      BUILD_BACKUP_ACTIVE=0
    else
      rm -rf "$APP_DIR/.output"
    fi
    die "构建失败。请检查上面的日志；没有修改现有 .output 以外的配置。"
  fi

  if [ ! -f "$APP_DIR/.output/server/index.mjs" ]; then
    if [ "$HAD_OUTPUT" = "1" ] && [ -d "$OUTPUT_BACKUP" ]; then
      rm -rf "$APP_DIR/.output"
      mv "$OUTPUT_BACKUP" "$APP_DIR/.output"
      BUILD_BACKUP_ACTIVE=0
    else
      rm -rf "$APP_DIR/.output"
    fi
    die "构建结束，但没有生成 .output/server/index.mjs。"
  fi

  # 兼容旧版本留下的 600 权限产物；构建前已规范 public。
  chmod -R a+rX "$APP_DIR/.output"

  if [ "$HAD_OUTPUT" = "1" ]; then
    rm -rf "$OUTPUT_BACKUP"
    BUILD_BACKUP_ACTIVE=0
  fi
  ok "构建完成：$APP_DIR/.output"
}

# ---------------------------------------------------------------------------
# 启动与验收
# ---------------------------------------------------------------------------
deploy_web() {
  cd "$APP_DIR"

  log ""
  log "${C_BOLD}启动容器${C_RESET}"
  info "校验 docker compose 配置……"
  "${COMPOSE_CMD[@]}" config >/dev/null || die "docker compose 配置校验失败。"

  info "构建运行镜像并启动 vicetable-web……"
  "${COMPOSE_CMD[@]}" up -d --build || die "容器启动失败。"

  info "等待本机 $WEB_PORT 端口响应……"
  local healthy=0 i
  for i in $(seq 1 30); do
    if curl -fsS --max-time 3 "http://127.0.0.1:${WEB_PORT}/" >/dev/null 2>&1; then
      healthy=1
      break
    fi
    sleep 2
  done

  if [ "$healthy" != "1" ]; then
    warn "健康检查失败，以下是最近日志："
    "${COMPOSE_CMD[@]}" logs --tail 120 web || true
    die "容器已启动，但 http://127.0.0.1:${WEB_PORT}/ 没有正常响应。"
  fi

  ok "容器健康检查通过。"
  "${COMPOSE_CMD[@]}" ps
}

print_summary() {
  local proxy_url="http://127.0.0.1:${WEB_PORT}"

  log ""
  log "${C_GREEN}${C_BOLD}部署完成${C_RESET}"
  log "----------------------------------------"
  log "网页端容器：vicetable-web"
  log "本机地址：${proxy_url}"
  log "配置目录：$APP_DIR"
  log "环境文件：$APP_DIR/.env"
  log ""
  log "接下来请在宝塔面板自行完成（脚本不碰这些）："
  log "  1. 新建网站，域名按你的实际域名填写"
  log "  2. 站点设置 → 反向代理 → 目标 ${proxy_url}"
  log "  3. 在宝塔申请 SSL，并开启强制 HTTPS"
  log "  4. 确认反向代理保留 Host 和 X-Forwarded-Proto"
  log ""

  if [ -z "$NGINX_BIN" ]; then
    warn "当前没有检测到 Nginx。容器已经跑起来，但公网访问要等你安装 Nginx 并配置反向代理。"
    if [ "$BT_PANEL" = "1" ]; then
      log "  已检测到宝塔面板，请优先在宝塔「软件商店」安装 Nginx。"
    fi
  elif [ "$NGINX_ACTIVE" != "active" ]; then
    warn "检测到 Nginx，但当前不是 active 状态；请自行检查，脚本不会启动或 reload 它。"
  fi

  log "查看日志："
  log "  cd $APP_DIR && ${COMPOSE_CMD[*]} logs -f web"
  log "更新代码后重新部署："
  log "  cd $APP_DIR && bash install.sh --update"
  log ""
  log "安装日志：$LOG_FILE"
}

# ---------------------------------------------------------------------------
# 主流程
# ---------------------------------------------------------------------------
resolve_app_dir
detect_nginx
ensure_docker
setup_registry_mirror
choose_npm_registry
collect_env
ensure_web_port_free
build_web
deploy_web
print_summary
