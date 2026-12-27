#!/bin/sh
# Make native/rayon-core: the crate rayon-core of crates.io, with the
# change of native/rayon-core.patch.
#
# Usage: sh scripts/rayon-core.sh
#
# The patch file tells the reason for the change. The workspace uses the
# copy in place of the crate ([patch.crates-io] in Cargo.toml). The job
# "test" of .github/workflows/build.yml runs this script and compares the
# result with the repository. So each other line of the copy is a line of
# the crate.
#
# For a new version of the crate, change VERSION and SHA256 (the checksum
# is in the index of crates.io), run this script, then run
# "cargo update -p rayon-core". The script fails when Cargo.lock does not
# use the copy.
set -eu
VERSION=1.13.0
SHA256=22e18b0f0062d30d4230b2e85ff77fdfe4326feb054b9783a3460d8435c8ab91
root=$(cd "$(dirname "$0")/.." && pwd)
cd "$root"
log() { echo "rayon-core.sh: $*" >&2; }

work=$(mktemp -d "${TMPDIR:-/tmp}/rayon-core.XXXXXX")
trap 'rm -rf "${work:?}"' EXIT
curl -fsSL --retry 3 -o "$work/crate" "https://static.crates.io/crates/rayon-core/rayon-core-$VERSION.crate"
sum=$(sha256sum "$work/crate" | cut -d' ' -f1)
if [ "$sum" != "$SHA256" ]; then
    log "the crate has the SHA-256 $sum, not $SHA256"
    exit 1
fi
tar -xzf "$work/crate" -C "$work"
new=$work/rayon-core-$VERSION
rm -f "$new/.cargo_vcs_info.json" "$new/Cargo.lock" "$new/Cargo.toml.orig"
patch -s -d "$new" -p1 < native/rayon-core.patch
rm -rf "${root:?}/native/rayon-core"
cp -R "$new" native/rayon-core

# With another version in Cargo.lock, cargo does not use the copy and
# gives only a warning.
if ! grep -A 2 '^name = "rayon-core"$' Cargo.lock | grep -qx "version = \"$VERSION\"" ||
    grep -A 2 '^name = "rayon-core"$' Cargo.lock | grep -q '^source'; then
    log "Cargo.lock does not use native/rayon-core $VERSION"
    exit 1
fi
log "native/rayon-core is rayon-core $VERSION with native/rayon-core.patch"
