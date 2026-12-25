"""Plan and stamp a single Balanced SDK version in a disposable Actions checkout."""
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tarfile
import tomllib

PACKAGES = ("design", "theme", "ui", "desktop", "editor")
SEMVER = r"(?:0|[1-9][0-9]*)\.(?:0|[1-9][0-9]*)\.(?:0|[1-9][0-9]*)"
SOURCE = ("core/", "crates/pleiades-desktop/", "packages/", "scripts/generate-tokens.mjs",
          "scripts/build-sdk.mjs", "scripts/create-app.mjs", "templates/", "Cargo.lock",
          "package-lock.json", "tsconfig.base.json", "LICENSE")


def require(value, message):
    if not value:
        raise ValueError(message)


def git(*args):
    return subprocess.check_output(["git", *args], text=True).strip()


def sdk_paths(paths):
    return [p for p in paths if p.startswith(SOURCE) and
            not (p.endswith(".md") or ".test." in p or "/tests/" in p)]


def bump(base, paths, messages):
    require(re.fullmatch(SEMVER, base), "Invalid base version")
    if not sdk_paths(paths):
        return ""
    major, minor, patch = map(int, base.split("."))
    if re.search(r"^(?:\w+(?:\([^)]*\))?!:|BREAKING[ -]CHANGE:)", messages, re.M):
        return f"{major + 1}.0.0" if major else f"0.{minor + 1}.0"
    if re.search(r"^feat(?:\([^)]*\))?:", messages, re.M):
        return f"{major}.{minor + 1}.0"
    return f"{major}.{minor}.{patch + 1}"


def plan():
    base = json.loads(Path("package.json").read_text())["version"]
    tags = [t for t in git("tag", "--merged", "HEAD", "--sort=-version:refname").splitlines()
            if re.fullmatch("v" + SEMVER, t)]
    if not tags:
        # Bootstrap the first versioned Core release from the untagged 0.1.0 SDK.
        require(base == "0.1.0", "Unexpected untagged SDK")
        return "0.2.0"
    require(tags[0] == "v" + base, "Source version differs from latest SDK tag")
    paths = sdk_paths(git("diff", "--name-only", tags[0], "HEAD").splitlines())
    if not paths:
        return ""
    # A feat or breaking marker in CI or documentation must not promote a later SDK fix.
    messages = git("--literal-pathspecs", "log", "--no-merges", "--format=%B",
                   tags[0] + "..HEAD", "--", *paths)
    return bump(base, paths, messages)


def stamp(version):
    require(re.fullmatch(SEMVER, version), "Invalid SDK version")
    base = json.loads(Path("package.json").read_text())["version"]
    require(tuple(map(int, version.split("."))) > tuple(map(int, base.split("."))), "Version regression")
    def update(item, own=True):
        if own:
            require(item["version"] == base, "Inconsistent workspace versions")
            item["version"] = version
        for name, value in item.get("dependencies", {}).items():
            if name.startswith("@pleiades/"):
                require(value == base, "Inconsistent internal dependency")
                item["dependencies"][name] = version

    def write(path, value):
        path.write_text(json.dumps(value, indent=2, ensure_ascii=False) + "\n")

    lock = json.loads(Path("package-lock.json").read_text())
    update(lock)
    for folder in ("", "examples/gallery", *("packages/" + name for name in PACKAGES)):
        path = Path(folder) / "package.json"
        data = json.loads(path.read_text())
        update(data)
        update(lock["packages"][folder])
        write(path, data)
    write(Path("package-lock.json"), lock)
    starter = Path("templates/tauri-react/package.json")
    data = json.loads(starter.read_text())
    update(data, own=False)
    write(starter, data)
    config = Path("examples/gallery/src-tauri/tauri.conf.json")
    data = json.loads(config.read_text())
    update(data)
    write(config, data)

    def replace(file, pattern):
        path = Path(file)
        source, count = re.subn(pattern + re.escape(base) + r'(?="|$)', lambda m: m[1] + version,
                                path.read_text(), flags=re.M)
        require(count == 1, f"Version marker missing or duplicated in {file}")
        path.write_text(source)
    for name, folder in (("pleiades-desktop", "crates/pleiades-desktop"),
                         ("pleiades-gallery", "examples/gallery/src-tauri")):
        replace(folder + "/Cargo.toml", r'^(version = ")')
        replace("Cargo.lock", rf'^(name = "{name}"\nversion = ")')
    replace("examples/gallery/src-tauri/Cargo.toml", r'^(pleiades-desktop = \{ version = ")')
    replace("templates/tauri-react/src-tauri/Cargo.toml", r'^(pleiades-desktop = ")')
    replace("distribution/arch/PKGBUILD", r'^(pkgver=)')
    log = Path("CHANGELOG.md")
    text = log.read_text()
    require(text.count("## Unreleased") == 1, "Missing changelog heading")
    text = text.replace("## Unreleased", f"## Unreleased\n\n## {version}\n\n"
                        f"- [Thay đổi trong mã nguồn](https://github.com/T3-project/pleiadesUIKit/commit/{git('rev-parse', 'HEAD')}).", 1)
    log.write_text(text)
    # All three runners must produce the same commit (including Cargo's VCS metadata).
    date = git("show", "-s", "--format=%cI", "HEAD")
    subprocess.run(["git", "-c", "user.name=github-actions[bot]", "-c",
                    "user.email=41898282+github-actions[bot]@users.noreply.github.com",
                    "commit", "-am", "chore: release Balanced SDK v" + version],
                   env=dict(os.environ, GIT_AUTHOR_DATE=date, GIT_COMMITTER_DATE=date), check=True)


def bundle(version):
    root = Path("bundle")
    files = {f"pleiades-{name}-{version}.tgz": "@pleiades/" + name for name in PACKAGES}
    files[f"pleiades-desktop-{version}.crate"] = "pleiades-desktop"
    require({p.name for p in root.iterdir()} == files.keys(), "Incorrect SDK artifacts")
    manifest = {"schema": 1, "tier": "balanced", "version": version, "commit": git("rev-parse", "HEAD"),
                "source": git("rev-parse", "HEAD^"), "artifacts": {}}
    def digest(path):
        return hashlib.sha256(path.read_bytes()).hexdigest()
    for file, name in files.items():
        path = root / file
        with tarfile.open(path, "r:gz") as archive:
            if file.endswith(".tgz"):
                package = json.load(archive.extractfile("package/package.json"))
                license_path = "package/dist/LICENSE"
            else:
                prefix = f"pleiades-desktop-{version}/"
                package = tomllib.loads(archive.extractfile(prefix + "Cargo.toml").read().decode())["package"]
                require(json.load(archive.extractfile(prefix + ".cargo_vcs_info.json"))["git"]["sha1"]
                        == manifest["commit"], "Crate built from another commit")
                license_path = prefix + "LICENSE"
            require(archive.extractfile(license_path).read() == Path("LICENSE").read_bytes(), "License mismatch")
            require(package["name"] == name and package["version"] == version and
                    package["license"] == "Apache-2.0", "Invalid SDK metadata")
        manifest["artifacts"][name] = dict(name=file, sha256=digest(path), bytes=path.stat().st_size)
    (root / "release-manifest.json").write_text(json.dumps(manifest, sort_keys=True, indent=2) + "\n")
    (root / "CHANGELOG.md").write_bytes(Path("CHANGELOG.md").read_bytes())
    sums = "".join(f"{digest(p)}  {p.name}\n" for p in sorted(root.iterdir()))
    (root / "SHA256SUMS").write_text(sums)


def verify(version):
    release = json.load(sys.stdin)
    require(not release["draft"] and not release["prerelease"] and release["tag_name"] == "v" + version,
            "Unexpected release")
    expected = {path.name: "sha256:" + hashlib.sha256(path.read_bytes()).hexdigest()
                for path in Path("bundle").iterdir()}
    remote = {a["name"]: a["digest"] for a in release["assets"] if a["state"] == "uploaded"}
    require(remote == expected and len(remote) == 9, "Remote SDK differs from checked build")


if __name__ == "__main__":
    if sys.argv[1:] == ["plan"]:
        print("version=" + plan())
    elif len(sys.argv) == 3:
        {"stamp": stamp, "bundle": bundle, "verify": verify}[sys.argv[1]](sys.argv[2])
    else:
        raise SystemExit("Expected plan, stamp VERSION or bundle VERSION")
