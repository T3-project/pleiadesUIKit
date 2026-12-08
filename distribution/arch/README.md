# Local Pacman repository

Build Gallery with `npm run gallery:tauri -- build --no-bundle`. Work in a fresh
directory outside this checkout. Copy the release executable from
`target/release/pleiades-gallery`, `PKGBUILD` and the desktop entry from this
directory, the SDK `LICENSE`, and the Gallery's 128px icon as
`dev.pleiades.gallery.png`.

Run `makepkg` on Arch as a regular user. The recipe consumes locally built
files. Before distributing elsewhere, replace the local source checksums with
the checksums for the files you publish and sign your packages and repository
database. An authorized release can upload the bundle and package to GitHub
Releases and serve the Pacman database via a custom repository.

```sh
repo-add pleiades.db.tar.gz pleiades-gallery-0.1.0-1-x86_64.pkg.tar.zst
```

Follow your Pacman repository signing policy when adding its server entry.
