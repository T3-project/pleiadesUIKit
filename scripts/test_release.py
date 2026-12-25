import unittest

from unittest.mock import patch

from release import bump, plan


class VersionPolicy(unittest.TestCase):
    def test_ci_docs_and_tests_do_not_publish(self):
        self.assertEqual(bump("0.2.0", ["README.md", ".github/workflows/ci.yml",
                                        "packages/ui/src/menu.test.ts", "core/README.md"], "feat: example"), "")

    def test_ci_feature_before_desktop_fix_stays_patch(self):
        source = "packages/desktop/src/WindowFrame.tsx"
        files = [".github/workflows/notify-consumers.yml", "core/README.md",
                 "packages/desktop/src/layout.test.ts", source]

        def history(*args):
            if args[0] == "tag":
                return "v0.2.0"
            if args[0] == "diff":
                return "\n".join(files)
            if "--" not in args or args[args.index("--") + 1:] != (source,):
                return "feat: notify consumers\nfix: window drag"
            return "fix: window drag"

        with patch("release.git", side_effect=history), patch("release.Path.read_text", return_value='{"version":"0.2.0"}'):
            self.assertEqual(plan(), "0.2.1")

    def test_core_always_reaches_consumers(self):
        paths = ["core/window/titlebar.json"]
        for message, version in [("fix: window", "0.2.1"), ("feat(core): new", "0.3.0"),
                                 ("refactor!: changed", "0.3.0"), ("style: header", "0.2.1")]:
            self.assertEqual(bump("0.2.0", paths, message), version)
        self.assertEqual(bump("1.2.3", paths, "feat: new\nBREAKING CHANGE: old API"), "2.0.0")


if __name__ == "__main__":
    unittest.main()
