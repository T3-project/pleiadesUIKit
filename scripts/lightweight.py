"""Independent Slint release tags. A version-only child never modifies main."""
import os
from pathlib import Path
import re
import subprocess
import tomllib

from release import SEMVER, git, require

ROOT = "crates/pleiades-lightweight/"
MANIFEST = ROOT + "Cargo.toml"
PREFIX = "lightweight-v"


def bump(base, messages):
    major, minor, patch = map(int, base.split("."))
    if re.search(r"^(?:\w+(?:\([^)]*\))?!:|BREAKING[ -]CHANGE:)", messages, re.M):
        return f"{major + 1}.0.0" if major else f"0.{minor+1}.0"
    if re.search(r"^feat(?:\([^)]*\))?:", messages, re.M):
        return f"{major}.{minor+1}.0"
    return f"{major}.{minor}.{patch+1}"


def plan():
    base = tomllib.loads(Path(MANIFEST).read_text())["package"]["version"]
    require(re.fullmatch(SEMVER, base), "Invalid crate version")
    tags = [t for t in git("tag", "--sort=-version:refname").splitlines()
            if re.fullmatch(PREFIX + SEMVER, t)]
    if not tags:
        return base
    tag = tags[0]
    previous = tag.removeprefix(PREFIX)
    require(tomllib.loads(git("show", f"{tag}:{MANIFEST}"))["package"]["version"] == previous,
            "Tag and manifest disagree")
    source = tag
    if git("log", "-1", "--format=%s", tag) == "Release " + tag:
        source += "^"
    git("merge-base", "--is-ancestor", source, "HEAD")
    paths = git("diff", "--name-only", source, "HEAD", "--",
                MANIFEST, ROOT + "src/", "core/window/").splitlines()
    if not paths:
        return ""
    return bump(previous, git("--literal-pathspecs", "log", "--no-merges", "--format=%B",
                              source + "..HEAD", "--", *paths))


def stamp(version):
    require(re.fullmatch(SEMVER, version), "Invalid version")
    path = Path(MANIFEST)
    text = path.read_text()
    revised, count = re.subn('^version = "' + SEMVER + '"$', f'version = "{version}"', text, flags=re.M)
    require(count == 1, "Expected one version")
    if revised == text:
        return
    path.write_text(revised)
    date = git("show", "-s", "--format=%cI", "HEAD")
    subprocess.run(["git", "-c", "user.name=github-actions[bot]",
                    "-c", "user.email=41898282+github-actions[bot]@users.noreply.github.com",
                    "commit", "-m", "Release " + PREFIX + version, "--", MANIFEST],
                   env=dict(os.environ, GIT_AUTHOR_DATE=date, GIT_COMMITTER_DATE=date), check=True)


if __name__ == "__main__":
    target = plan()
    if target:
        stamp(target)
    with open(os.environ["GITHUB_OUTPUT"], "a") as out:
        print("version=" + target, file=out)
        print("commit=" + git("rev-parse", "HEAD"), file=out)
