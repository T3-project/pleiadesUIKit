#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
demo=$(mktemp -d)
trap 'rm -rf "$demo"' EXIT
mkdir "$demo/src"
cd "$demo"
{
  printf '[package]\nname="demo"\nversion="0.1.0"\nedition="2024"\n'
  sed -n '/^```toml$/,/^```$/p' "$here/README.md" | sed '1d;$d' | sed "s|../pleiadesUIKit/crates/pleiades-lightweight|$here|"
} > Cargo.toml
sed -n '/^```slint$/,/^```$/p' "$here/README.md" | sed '1d;$d' > src/app.slint
echo 'fn main() { pleiades_lightweight::compile("src/app.slint"); }' > build.rs
echo 'slint::include_modules!(); use slint::ComponentHandle; fn main(){ Demo::new().unwrap().run().unwrap() }' > src/main.rs
CARGO_PROFILE_DEV_DEBUG=0 cargo build
