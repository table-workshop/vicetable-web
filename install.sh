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

SCRIPT_VERSION="1.2.3"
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
    if ! mv "$OUTPUT_BACKUP" "$APP_DIR/.output"; then
      warn "恢复上一份 .output 失败，备份仍在：$OUTPUT_BACKUP"
    fi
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
  --update       拉取 Git 更新；要求目标目录是干净的 Git 仓库
  -V, --version  显示版本号
  -h, --help     显示帮助

脚本会做什么：
  - 检查 CentOS 7/8/9、架构、磁盘和内存
  - 只检测 Nginx，不安装、不修改 Nginx 配置
  - 检测 Docker / Docker Compose / Buildx；缺失时由你选择脚本安装或自行安装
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
  - curl、tar、grep、awk、sed、od、tr、df、tee
  - ss 或 netstat（检查端口占用）
  - python3（仅配置 Docker 镜像加速时需要）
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

for cmd in curl tar grep awk sed mktemp od tr df tee seq date uname id dirname ls rmdir chmod cp mv rm mkdir touch cat sleep; do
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
  CENTOS_MAJOR=$(sed -nE 's/.*release ([0-9]+).*/\1/p' /etc/centos-release | sed -n '1p')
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
  [ -n "$path" ] || die "磁盘检查路径不能为空。"
  while [ ! -e "$path" ]; do
    path="$(dirname "$path")"
  done
  avail="$(df -Pk "$path" | awk 'NR==2 {print $4}')" \
    || die "无法读取 $path 的磁盘空间。"
  [ -n "$avail" ] || die "无法解析 $path 的磁盘空间。"
  if [ "$avail" -lt 5242880 ]; then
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
      CHOICE=$((10#$n))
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
  local tmp_dir archive src candidate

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

  src=""
  for candidate in "$tmp_dir"/*; do
    if [ -f "$candidate/package.json" ]; then
      src="$candidate"
      break
    fi
  done
  if [ -z "$src" ]; then
    rm -rf "$tmp_dir"
    die "源码压缩包结构不符合预期：没有找到 package.json。"
  fi

  if [ -d "$APP_DIR" ]; then
    rmdir "$APP_DIR" || {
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

  if [ "$UPDATE_CODE" = "1" ] && [ ! -d "$APP_DIR/.git" ]; then
    die "--update 需要已有 Git 项目：$APP_DIR"
  fi

  if [ -f "$APP_DIR/package.json" ] && [ -f "$APP_DIR/docker-compose.yml" ]; then
    info "项目目录：$APP_DIR"
    if [ "$UPDATE_CODE" = "1" ]; then
      command -v git >/dev/null 2>&1 || die "--update 需要 git，请先安装 git。"
      [ -d "$APP_DIR/.git" ] || die "--update 只能用于 Git 仓库：$APP_DIR"
      local dirty=""
      dirty="$(cd "$APP_DIR" && git status --porcelain)" \
        || die "无法读取 $APP_DIR 的 Git 状态，拒绝 --update。"
      [ -z "$dirty" ] \
        || die "项目目录有未提交改动，拒绝 --update。请先提交或清理后再运行。"
      info "更新代码：git pull --ff-only"
      (cd "$APP_DIR" && git pull --ff-only) \
        || die "git pull --ff-only 失败，未继续构建或部署。"
    fi
    return 0
  fi

  if [ -d "$APP_DIR" ]; then
    local existing=""
    existing="$(ls -A "$APP_DIR")" || die "无法读取目录 $APP_DIR，未继续安装。"
    [ -z "$existing" ] \
      || die "目录 $APP_DIR 已存在且不是有效项目目录。请清理后重试，或设置 APP_DIR 指向其他目录。"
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
    NGINX_VERSION="$("$NGINX_BIN" -v 2>&1)" \
      || die "检测到 Nginx，但无法执行 $NGINX_BIN -v。"
    NGINX_VERSION="$(printf '%s\n' "$NGINX_VERSION" | sed -n '1p')"
  fi

  log ""
  log "${C_BOLD}Nginx 检测（只读）${C_RESET}"
  if [ -n "$NGINX_BIN" ]; then
    log "  安装：是"
    log "  路径：$NGINX_BIN"
    log "  版本：${NGINX_VERSION:-未知}"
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
# CentOS 7 yum 失效时切换 Vault 官方归档源
# ---------------------------------------------------------------------------
restore_centos7_repos() {
  local backup_dir="$1" repo
  rm -f /etc/yum.repos.d/CentOS-Vault.repo \
    || die "恢复 CentOS 仓库失败：无法删除 CentOS-Vault.repo"
  shopt -s nullglob
  for repo in "$backup_dir"/*.repo; do
    mv "$repo" /etc/yum.repos.d/ \
      || die "恢复 CentOS 仓库失败：$repo；备份目录：$backup_dir"
  done
  shopt -u nullglob
}

configure_centos7_vault() {
  local stamp backup_dir
  stamp="$(date +%Y%m%d%H%M%S)"
  backup_dir="/etc/yum.repos.d/backup-${stamp}"
  mkdir -p "$backup_dir"

  shopt -s nullglob
  for repo in /etc/yum.repos.d/CentOS-*.repo; do
    if ! mv "$repo" "$backup_dir/"; then
      restore_centos7_repos "$backup_dir"
      die "备份旧仓库 $repo 失败，已恢复已移动的仓库。"
    fi
  done
  shopt -u nullglob

  if ! cat > /etc/yum.repos.d/CentOS-Vault.repo <<'EOF'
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
  then
    restore_centos7_repos "$backup_dir"
    die "写入 CentOS Vault 仓库失败，已恢复原仓库配置。"
  fi

  info "旧仓库文件已备份到：$backup_dir"
  if ! "$PKG_MGR" makecache -y; then
    restore_centos7_repos "$backup_dir"
    die "CentOS Vault 源不可用，已恢复原仓库配置。"
  fi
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
  command -v docker >/dev/null 2>&1 && docker --version >/dev/null 2>&1
}

docker_daemon_ready() {
  docker_cli_installed && docker info >/dev/null 2>&1
}

wait_docker_daemon() {
  local attempt
  for attempt in $(seq 1 30); do
    if docker_daemon_ready; then
      return 0
    fi
    sleep 1
  done
  return 1
}

compose_ready() {
  COMPOSE_CMD=()
  if docker_cli_installed && docker compose version >/dev/null 2>&1; then
    COMPOSE_CMD=(docker compose)
    return 0
  fi
  return 1
}

buildx_ready() {
  docker_cli_installed && docker buildx version >/dev/null 2>&1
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
  local backup=""

  info "使用 Docker CE 源：${DOCKER_REPO_NAME}"
  curl -fsSL --retry 3 --connect-timeout 15 --max-time 60 "$DOCKER_REPO_URL" -o "$tmp" || {
    rm -f "$tmp"
    die "下载 Docker CE 仓库文件失败：$DOCKER_REPO_URL"
  }
  grep -q 'docker-ce-stable' "$tmp" || {
    rm -f "$tmp"
    die "下载到的文件不是有效的 Docker CE 仓库配置。"
  }

  if [ -f "$old" ]; then
    backup="${old}.bak.$(date +%Y%m%d%H%M%S)"
    cp -a "$old" "$backup" || die "备份现有 Docker CE 仓库配置失败。"
  fi
  mv "$tmp" "$old" || die "写入 Docker CE 仓库配置失败。"
  if ! "$PKG_MGR" makecache -y >/dev/null 2>&1; then
    if [ -n "$backup" ]; then
      cp -a "$backup" "$old" || die "Docker CE 仓库元数据不可用，且恢复原仓库失败：$backup"
    else
      rm -f "$old"
    fi
    die "Docker CE 仓库元数据不可用，已恢复原仓库配置。"
  fi
}

install_docker_ce() {
  prepare_yum
  choose_docker_repo
  install_docker_repo_file

  info "安装 Docker Engine、Compose 和 Buildx 插件……"
  "$PKG_MGR" install -y docker-ce docker-ce-cli containerd.io docker-compose-plugin docker-buildx-plugin \
    || die "Docker 安装失败，请检查上面的 yum/dnf 错误。"

  systemctl enable --now docker || die "Docker 服务启动失败，请执行 systemctl status docker 查看原因。"
  wait_docker_daemon || die "Docker 已启动，但 30 秒内守护进程仍不可用。"
  compose_ready || die "Docker Compose 插件仍不可用，请检查 docker compose version。"
  buildx_ready || die "Docker Buildx 插件仍不可用，请检查 docker buildx version。"
  ok "Docker 安装完成。"
}

install_compose_plugin() {
  prepare_yum
  choose_docker_repo
  install_docker_repo_file
  info "安装 Docker Compose 和 Buildx 插件……"
  "$PKG_MGR" install -y docker-compose-plugin docker-buildx-plugin \
    || die "Docker Compose/Buildx 插件安装失败。"
  compose_ready || die "Docker Compose 插件安装后仍不可用。"
  buildx_ready || die "Docker Buildx 插件安装后仍不可用。"
  ok "Docker Compose 和 Buildx 插件安装完成。"
}

wait_for_self_docker() {
  local answer
  log ""
  log "请自行安装 Docker Engine、Docker Compose 和 Buildx 插件。"
  log "安装完成后回到这里，脚本只重新检测，不会替你安装。"
  while true; do
    if docker_cli_installed && docker_daemon_ready && compose_ready && buildx_ready; then
      ok "已检测到可用的 Docker、Docker Compose 和 Buildx。"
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
    info "已安装 Docker：$(docker --version)"
    if ! docker_daemon_ready; then
      info "Docker 服务未运行，正在启动……"
      systemctl enable --now docker || die "Docker 启动失败，请执行 systemctl status docker。"
      wait_docker_daemon || die "Docker 已启动，但 30 秒内守护进程仍不可用。"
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
      "由脚本安装 Compose 和 Buildx 插件" \
      "我已自行安装，重新检测" \
      "退出"
    case "$CHOICE" in
      1) install_compose_plugin ;;
      2) wait_for_self_docker ;;
      3) die "已退出。" ;;
    esac
  fi

  if ! buildx_ready; then
    warn "Docker 已安装，但没有找到 Buildx 插件。"
    choose_one "请选择 Docker Buildx 的处理方式" \
      "由脚本安装 Buildx 和 Compose 插件" \
      "我已自行安装，重新检测" \
      "退出"
    case "$CHOICE" in
      1) install_compose_plugin ;;
      2) wait_for_self_docker ;;
      3) die "已退出。" ;;
    esac
  fi

  local buildx_version
  buildx_version="$(docker buildx version)" \
    || die "Docker Buildx 不可用，请检查 docker buildx version。"
  ok "Docker：$(docker --version)"
  ok "Compose：${COMPOSE_CMD[*]}"
  ok "Buildx：$(printf '%s\n' "$buildx_version" | sed -n '1p')"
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
  validate_http_origin "Docker 镜像地址" "$DOCKER_REGISTRY_MIRROR"

  local running=""
  running="$(docker ps -q)" || die "无法读取 Docker 容器列表，未修改镜像配置。"
  if [ -n "$running" ]; then
    warn "修改镜像加速会重启 Docker，当前有运行中的容器。"
    if ! confirm "确认现在重启 Docker？"; then
      info "未修改 Docker 镜像加速。"
      return 0
    fi
  fi

  local daemon_file="/etc/docker/daemon.json"
  local backup=""
  command -v python3 >/dev/null 2>&1 \
    || die "需要 python3 来安全合并 daemon.json；请先安装 python3。"

  mkdir -p /etc/docker
  if [ -f "$daemon_file" ]; then
    backup="${daemon_file}.bak.$(date +%Y%m%d%H%M%S)"
    cp -a "$daemon_file" "$backup" \
      || die "备份 $daemon_file 失败，未修改 Docker 配置。"
  fi

  if ! python3 - "$daemon_file" "$DOCKER_REGISTRY_MIRROR" <<'PY'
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
    raise SystemExit("registry-mirrors must be an array")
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
    if [ -n "$backup" ]; then
      cp -a "$backup" "$daemon_file" \
        || die "daemon.json 合并失败，且恢复原配置失败：$backup"
    else
      rm -f "$daemon_file"
    fi
    die "daemon.json 合并失败，已恢复原配置。"
  fi

  chmod 644 "$daemon_file"
  if ! systemctl restart docker; then
    if [ -n "$backup" ]; then
      cp -a "$backup" "$daemon_file" \
        || die "Docker 重启失败，且恢复原配置失败：$backup"
    else
      rm -f "$daemon_file"
    fi
    systemctl restart docker \
      || die "Docker 重启失败，且恢复原配置后仍无法启动。请检查 systemctl status docker。"
    die "Docker 重启失败，已恢复原配置。"
  fi

  if ! wait_docker_daemon; then
    warn "Docker 镜像加速配置后守护进程 30 秒内仍不可用，正在恢复原配置……"
    if [ -n "$backup" ]; then
      cp -a "$backup" "$daemon_file" \
        || die "Docker 镜像加速不可用，且恢复原配置失败：$backup"
    else
      rm -f "$daemon_file"
    fi
    systemctl restart docker \
      || die "恢复原 Docker 配置后仍无法启动，请检查 systemctl status docker。"
    die "Docker 镜像加速不可用，已恢复原配置。"
  fi
  ok "Docker 镜像加速已配置：$DOCKER_REGISTRY_MIRROR"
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
  [[ "$NPM_REGISTRY" =~ ^https?://[A-Za-z0-9.-]+(:[0-9]+)?(/[^[:space:]?#]*)?$ ]] \
    || die "npm registry 地址无效，必须是 http(s) URL，不能包含空白。"
  info "npm 源：$NPM_REGISTRY"
}

# ---------------------------------------------------------------------------
# 配置 .env
# ---------------------------------------------------------------------------
generate_session_secret() {
  local secret
  secret="$(od -An -N32 -tx1 /dev/urandom | tr -d ' \n')" \
    || die "读取 /dev/urandom 生成会话密钥失败。"
  [[ "$secret" =~ ^[0-9a-f]{64}$ ]] \
    || die "生成的会话密钥格式不正确。"
  printf '%s' "$secret"
}

validate_env_value() {
  local name="$1" value="$2"
  [ -n "$value" ] || die "$name 不能为空。"
  if [[ "$value" == *$'\n'* || "$value" == *$'\r'* || "$value" == *'`'* ]] \
    || [[ "$value" =~ [[:space:]#\"\'\\$] ]]; then
    die "$name 包含空白、引号、反斜杠、#、反引号或 \$，无法安全写入 .env。"
  fi
}

port_in_use() {
  local port="$1" output
  if command -v ss >/dev/null 2>&1; then
    output="$(ss -lnt)" || die "无法通过 ss 读取监听端口。"
    printf '%s\n' "$output" | awk 'NR > 1 {print $4}' | grep -E "[:.]${port}$" >/dev/null
  elif command -v netstat >/dev/null 2>&1; then
    output="$(netstat -lnt)" || die "无法通过 netstat 读取监听端口。"
    printf '%s\n' "$output" | awk 'NR > 2 {print $4}' | grep -E "[:.]${port}$" >/dev/null
  else
    die "需要 ss 或 netstat 检查端口占用，请先安装 iproute 或 net-tools。"
  fi
}

ensure_web_port_free() {
  if command -v ss >/dev/null 2>&1; then
    ss -lnt >/dev/null || die "无法通过 ss 读取监听端口，未继续安装。"
  elif command -v netstat >/dev/null 2>&1; then
    netstat -lnt >/dev/null || die "无法通过 netstat 读取监听端口，未继续安装。"
  else
    die "需要 ss 或 netstat 检查端口占用，请先安装 iproute 或 net-tools。"
  fi
  port_in_use "$WEB_PORT" || return 0
  local names="" name="" found=0
  names="$(docker ps --format '{{.Names}}')" \
    || die "端口 $WEB_PORT 已被占用，但无法读取 Docker 容器列表。"
  while IFS= read -r name; do
    if [ "$name" = "vicetable-web" ]; then
      found=1
      break
    fi
  done <<< "$names"
  if [ "$found" = "1" ]; then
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

prompt_admin_origin() {
  local label="${1:-后台域名（例如 admin.example.com 或 https://admin.example.com）}"
  while true; do
    read -r -p "${label}： " ADMIN_ORIGIN || exit 1
    if [[ "$ADMIN_ORIGIN" == *[[:space:]]* ]]; then
      warn "后台域名不能包含空格。"
      continue
    fi
    ADMIN_ORIGIN="${ADMIN_ORIGIN%/}"
    [[ "$ADMIN_ORIGIN" == http://* || "$ADMIN_ORIGIN" == https://* ]] \
      || ADMIN_ORIGIN="https://$ADMIN_ORIGIN"
    if valid_http_origin "$ADMIN_ORIGIN"; then
      break
    fi
    warn "后台域名只能填 origin，例如 admin.example.com 或 https://admin.example.com，不能带路径。"
  done
}

valid_http_origin() {
  local value="$1"
  local port
  [[ "$value" =~ ^https?://[A-Za-z0-9.-]+(:([0-9]+))?$ ]] || return 1
  port="${BASH_REMATCH[2]}"
  if [ -n "$port" ]; then
    [[ "$port" =~ ^[1-9][0-9]{0,4}$ ]] && [ "$port" -le 65535 ] || return 1
  fi
  return 0
}

validate_http_origin() {
  local name="$1" value="$2"
  valid_http_origin "$value" \
    || die "$name 必须是 http(s)://host[:port]（端口 1-65535），不能带路径、查询或片段。"
}

validate_admin_origin() {
  validate_http_origin "NUXT_ADMIN_ORIGIN" "$1"
}

write_env_file() {
  local tmp="${ENV_FILE}.tmp.$$"
  if ! (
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
  ); then
    rm -f "$tmp"
    die "写入临时 .env 失败。"
  fi
  chmod 600 "$tmp" || { rm -f "$tmp"; die "无法设置临时 .env 权限。"; }
  if ! mv "$tmp" "$ENV_FILE"; then
    rm -f "$tmp"
    die "写入 .env 失败，未替换原配置。"
  fi
  chmod 600 "$ENV_FILE" || die "无法设置 $ENV_FILE 权限为 600。"
}

collect_env() {
  ENV_FILE="$APP_DIR/.env"

  if [ -f "$ENV_FILE" ]; then
    log ""
    log "${C_BOLD}检测到已有 .env${C_RESET}"
    if confirm "保留现有 .env，不重新填写？"; then
      local key
      for key in NUXT_SESSION_SECRET NUXT_CLAIM_SECRET NUXT_API_HOST NUXT_API_ORIGIN NUXT_ADMIN_ORIGIN NUXT_PUBLIC_MULTI_APP_KEY WEB_PORT; do
        [ -n "$(env_value "$key")" ] \
          || die "现有 .env 缺少 $key；请重新运行并选择重新生成。"
      done

      WEB_PORT="$(env_value WEB_PORT)"
      API_HOST="$(env_value NUXT_API_HOST)"
      API_ORIGIN="$(env_value NUXT_API_ORIGIN)"
      ADMIN_ORIGIN="$(env_value NUXT_ADMIN_ORIGIN)"
      APP_KEY="$(env_value NUXT_PUBLIC_MULTI_APP_KEY)"
      SESSION_SECRET="$(env_value NUXT_SESSION_SECRET)"
      CLAIM_SECRET="$(env_value NUXT_CLAIM_SECRET)"

      [[ "$WEB_PORT" =~ ^[1-9][0-9]{0,4}$ ]] && [ "$WEB_PORT" -le 65535 ] \
        || die "现有 .env 的 WEB_PORT 不是 1-65535 的端口。"
      [[ "$API_HOST" =~ ^[A-Za-z0-9.-]+$ ]] \
        || die "现有 .env 的 NUXT_API_HOST 格式不正确。"
      validate_http_origin "现有 .env 的 NUXT_API_ORIGIN" "$API_ORIGIN"
      validate_http_origin "现有 .env 的 NUXT_ADMIN_ORIGIN" "$ADMIN_ORIGIN"
      [[ "$APP_KEY" =~ ^[A-Za-z0-9._-]+$ ]] \
        || die "现有 .env 的 NUXT_PUBLIC_MULTI_APP_KEY 格式不正确。"
      [ "${#SESSION_SECRET}" -ge 32 ] \
        || die "现有 .env 的 NUXT_SESSION_SECRET 少于 32 个字符，请选择重新生成。"
      [[ "$CLAIM_SECRET" =~ ^[A-Za-z0-9._~+/=:@-]+$ ]] \
        || die "现有 .env 的 NUXT_CLAIM_SECRET 格式不正确。"
      validate_env_value "NUXT_SESSION_SECRET" "$SESSION_SECRET"
      validate_env_value "NUXT_API_HOST" "$API_HOST"
      validate_env_value "NUXT_API_ORIGIN" "$API_ORIGIN"
      validate_env_value "NUXT_ADMIN_ORIGIN" "$ADMIN_ORIGIN"
      validate_env_value "NUXT_PUBLIC_MULTI_APP_KEY" "$APP_KEY"
      validate_env_value "NUXT_CLAIM_SECRET" "$CLAIM_SECRET"

      chmod 600 "$ENV_FILE"
      ok "保留现有 .env。"
      return 0
    fi

    local backup
    backup="$(mktemp "${ENV_FILE}.bak.XXXXXX")" \
      || die "无法创建 .env 备份文件，未覆盖原配置。"
    cp -a "$ENV_FILE" "$backup" || die "备份现有 .env 失败，未覆盖原配置。"
    chmod 600 "$backup" || die "无法收紧备份 .env 的权限：$backup"
    info "原 .env 已备份到：$backup"
  fi

  log ""
  log "${C_BOLD}填写网页端配置${C_RESET}"
  log "这些值来自你的 API 与后台环境，不是脚本生成的。"
  log ""

  while true; do
    read -r -p "API 授权域名（只填域名，例如 api.example.com）： " API_HOST || exit 1
    [[ "$API_HOST" =~ ^[A-Za-z0-9.-]+$ ]] && [ -n "$API_HOST" ] && break
    warn "只填域名，不要带 http://、https://、端口或路径。"
  done

  while true; do
    read -r -p "API Origin（默认 https://${API_HOST}）： " API_ORIGIN || exit 1
    API_ORIGIN="${API_ORIGIN:-https://$API_HOST}"
    API_ORIGIN="${API_ORIGIN%/}"
    valid_http_origin "$API_ORIGIN" && break
    warn "Origin 必须是 http(s)://host[:port]（端口 1-65535），不能带路径、查询或片段。"
  done

  prompt_admin_origin "StarPro 后台域名（例如 admin.example.com 或 https://admin.example.com）"

  while true; do
    read -r -p "多应用 V2 appKey： " APP_KEY || exit 1
    [[ "$APP_KEY" =~ ^[A-Za-z0-9._-]+$ ]] && break
    warn "appKey 不能为空，且只能包含字母、数字、点、下划线、短横线，不能有空格。"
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
    [[ "$WEB_PORT" =~ ^[1-9][0-9]{0,4}$ ]] && [ "$WEB_PORT" -le 65535 ] && break
    warn "端口必须是 1-65535 之间的数字。"
  done

  validate_env_value "NUXT_API_HOST" "$API_HOST"
  validate_env_value "NUXT_API_ORIGIN" "$API_ORIGIN"
  validate_env_value "NUXT_ADMIN_ORIGIN" "$ADMIN_ORIGIN"
  validate_env_value "NUXT_PUBLIC_MULTI_APP_KEY" "$APP_KEY"
  validate_env_value "NUXT_CLAIM_SECRET" "$CLAIM_SECRET"

  [[ "$API_HOST" =~ ^[A-Za-z0-9.-]+$ ]] || die "API Host 格式不正确。"
  validate_http_origin "NUXT_API_ORIGIN" "$API_ORIGIN"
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

  OUTPUT_BACKUP="$APP_DIR/.output.installer-backup"
  if [ -e "$OUTPUT_BACKUP" ]; then
    if [ -e "$APP_DIR/.output" ]; then
      die "发现未清理的构建备份，且 .output 同时存在：$OUTPUT_BACKUP。请手动确认后清理，未覆盖任何文件。"
    fi
    mv "$OUTPUT_BACKUP" "$APP_DIR/.output" \
      || die "恢复上次未完成构建的 .output 失败：$OUTPUT_BACKUP"
    info "已恢复上次未完成构建的 .output。"
  fi

  if [ -d "$APP_DIR/.output" ]; then
    HAD_OUTPUT=1
    mv "$APP_DIR/.output" "$OUTPUT_BACKUP" \
      || die "备份现有 .output 失败，未开始构建。"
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
    -e NODE_COMPILE_CACHE=/tmp/node-compile-cache \
    node:22-bookworm bash -lc '
      set -e
      npm install -g pnpm@9.15.0 --no-audit --no-fund --registry="$NPM_CONFIG_REGISTRY"
      pnpm config set registry "$NPM_CONFIG_REGISTRY"
      pnpm install --store-dir /tmp/pnpm-store --frozen-lockfile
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

  if [ "$HAD_OUTPUT" = "1" ]; then
    BUILD_BACKUP_ACTIVE=0
    rm -rf "$OUTPUT_BACKUP" \
      || die "构建成功，但无法删除旧 .output 备份：$OUTPUT_BACKUP。请手动清理后再部署。"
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
    if curl -fsS --max-time 3 "http://127.0.0.1:${WEB_PORT}/" >/dev/null 2>&1 \
      && curl -fsS --max-time 3 "http://127.0.0.1:${WEB_PORT}/vice/site-logo.webp" >/dev/null 2>&1; then
      healthy=1
      break
    fi
    sleep 2
  done

  if [ "$healthy" != "1" ]; then
    warn "健康检查失败，以下是最近日志："
    if ! "${COMPOSE_CMD[@]}" logs --tail 120 web; then
      warn "无法读取 vicetable-web 容器日志。"
    fi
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
  log "安装目录：$APP_DIR"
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
  fi

  log "查看日志："
  log "  cd \"$APP_DIR\" && ${COMPOSE_CMD[*]} logs -f web"
  log "更新代码后重新部署："
  log "  cd \"$APP_DIR\" && bash install.sh --update"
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
