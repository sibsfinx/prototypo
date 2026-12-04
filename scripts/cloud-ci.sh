#!/usr/bin/env bash
# Run .github/workflows/ci.yml in this environment. Reuses scripts/cloud-setup.sh.
set -u

root="$(cd "$(dirname "$0")/.." && pwd)"
cd "$root"
export PATH="/usr/local/bin:${PATH}"

bash "${root}/scripts/cloud-setup.sh"

fail=0
run() {
	local name="$1"
	shift
	echo "=== ${name} ==="
	if "$@"; then
		echo "${name}:0"
	else
		local code=$?
		echo "${name}:${code}"
		fail=1
	fi
}

run unit pnpm test:unit

echo "=== lint ==="
if pnpm lint; then
	echo "lint:0"
else
	echo "lint:$?"
	echo "lint is continue-on-error in .github/workflows/ci.yml"
fi

run build pnpm build
run bdd env CI=true pnpm test:bdd

echo "=== docker ==="
if command -v docker >/dev/null 2>&1; then
	if docker build -t prototypo:latest .; then
		echo "docker:0"
	else
		echo "docker:$?"
		fail=1
	fi
else
	echo "docker: missing"
	fail=1
fi

exit "${fail}"
