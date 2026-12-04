#!/usr/bin/env bash
# Idempotent Cloud Agent bootstrap. Safe to rerun.
# Installs the CI toolchain into /usr/local, then the lockfile and Playwright Chromium.
set -euo pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"
cd "$root"

export PATH="/usr/local/bin:${PATH}"

NODE_VERSION="${NODE_VERSION:-24.23.0}"
NODE_SHA256="${NODE_SHA256:-2fc22187ff0f84142061112bb34fa8e1f5161172f0735b8aa98ba45917fa2369}"
PNPM_VERSION="${PNPM_VERSION:-11.25.0}"
TYPOS_VERSION="${TYPOS_VERSION:-1.51.1}"
TYPOS_SHA256="${TYPOS_SHA256:-93c301fd4120ff076e2cc2a6d6a61cab4a4bdb81899287c0938b452e56d1f454}"
BETTERLEAKS_VERSION="${BETTERLEAKS_VERSION:-1.9.0}"
BETTERLEAKS_SHA256="${BETTERLEAKS_SHA256:-f8b185a39ffcece2a1ca82bf3a4e7435cd81963ffd16b7a9128daf75f35f6de7}"

need_sudo() {
	if [ "$(id -u)" -eq 0 ]; then
		"$@"
	else
		sudo "$@"
	fi
}

install_node() {
	if /usr/local/bin/node -v 2>/dev/null | grep -q "^v${NODE_VERSION}\$"; then
		echo "node v${NODE_VERSION} already in /usr/local/bin"
		return
	fi
	local tmp
	tmp="$(mktemp -d)"
	curl -fsSL -o "${tmp}/node.tar.xz" \
		"https://nodejs.org/dist/v${NODE_VERSION}/node-v${NODE_VERSION}-linux-x64.tar.xz"
	echo "${NODE_SHA256}  ${tmp}/node.tar.xz" | sha256sum -c -
	need_sudo tar -xJf "${tmp}/node.tar.xz" -C /usr/local --strip-components=1 --no-same-owner
	rm -rf "${tmp}"
	echo "installed node $(/usr/local/bin/node -v)"
}

install_archive_bin() {
	local name="$1" version="$2" url="$3" sha="$4" archive_bin="$5"
	if command -v "${name}" >/dev/null 2>&1 && "${name}" --version 2>/dev/null | grep -q "${version}"; then
		echo "${name} ${version} already on PATH ($(command -v "${name}"))"
		return
	fi
	if [ "${name}" = "betterleaks" ] && command -v betterleaks >/dev/null 2>&1 \
		&& betterleaks version 2>/dev/null | grep -q "${version}"; then
		echo "betterleaks ${version} already on PATH ($(command -v betterleaks))"
		return
	fi
	local tmp
	tmp="$(mktemp -d)"
	curl -fsSL -o "${tmp}/tool.tar.gz" "${url}"
	echo "${sha}  ${tmp}/tool.tar.gz" | sha256sum -c -
	tar -xzf "${tmp}/tool.tar.gz" -C "${tmp}" "${archive_bin}"
	need_sudo install -m 755 "${tmp}/${archive_bin}" "/usr/local/bin/${name}"
	rm -rf "${tmp}"
	echo "installed ${name} ${version}"
}

install_node
hash -r
export PATH="/usr/local/bin:${PATH}"
need_sudo corepack enable
need_sudo corepack prepare "pnpm@${PNPM_VERSION}" --activate
echo "pnpm $(pnpm -v)"

install_archive_bin typos "${TYPOS_VERSION}" \
	"https://github.com/crate-ci/typos/releases/download/v${TYPOS_VERSION}/typos-v${TYPOS_VERSION}-x86_64-unknown-linux-musl.tar.gz" \
	"${TYPOS_SHA256}" ./typos
install_archive_bin betterleaks "${BETTERLEAKS_VERSION}" \
	"https://github.com/betterleaks/betterleaks/releases/download/v${BETTERLEAKS_VERSION}/betterleaks_${BETTERLEAKS_VERSION}_linux_x64.tar.gz" \
	"${BETTERLEAKS_SHA256}" betterleaks

export PUPPETEER_SKIP_CHROMIUM_DOWNLOAD=true
export PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1
pnpm install --frozen-lockfile
pnpm exec playwright install --with-deps chromium
echo "cloud-setup: ready (node $(/usr/local/bin/node -v), pnpm $(pnpm -v))"
