# Build the Gallery locally on Arch Linux

Build Gallery with `npm run gallery:tauri -- build --no-bundle`. Work in a fresh
directory outside this checkout. Copy the release executable from
`target/release/pleiades-gallery`, `PKGBUILD` and the desktop entry from this
directory, the SDK `LICENSE`, and the Gallery's 128px icon as
`dev.pleiades.gallery.png`.

Run `makepkg` on Arch as a regular user. The recipe consumes locally built
files. This recipe is for local verification. Public Arch releases belong in the
[T3 repository](https://github.com/T3-project/packages). Keep signing keys
and repository indexes there. Use checksums for all published sources.
