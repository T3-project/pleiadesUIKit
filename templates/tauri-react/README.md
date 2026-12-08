# Pleiades Starter

Install npm dependencies and build on a system with the Tauri 2 prerequisites
and WebKitGTK 4.1 development libraries. When created with `--local`, Node uses
the pinned SDK tarballs and Cargo uses a local plugin patch.

```sh
npm ci
npm run tauri -- dev
npm run tauri -- build --debug --no-bundle
```

If the app was created for published packages without a lockfile, use
`npm install` on first setup and commit the generated lockfiles.

The starter includes a draft that saves to app storage. The Save button and
window-close guard share a save function. Replace the document surface and
storage with the new application's own features.
