import unittest

from release import bump


class VersionPolicy(unittest.TestCase):
    def test_ci_docs_and_tests_do_not_publish(self):
        self.assertEqual(bump("0.2.0", ["README.md", ".github/workflows/ci.yml",
                                        "packages/ui/src/menu.test.ts", "core/README.md"], "feat: example"), "")

    def test_core_always_reaches_consumers(self):
        paths = ["core/window/titlebar.json"]
        for message, version in [("fix: window", "0.2.1"), ("feat(core): new", "0.3.0"),
                                 ("refactor!: changed", "0.3.0"), ("style: header", "0.2.1")]:
            self.assertEqual(bump("0.2.0", paths, message), version)
        self.assertEqual(bump("1.2.3", paths, "feat: new\nBREAKING CHANGE: old API"), "2.0.0")


if __name__ == "__main__":
    unittest.main()
