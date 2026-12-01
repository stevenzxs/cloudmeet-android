import base64
import hashlib
import json
import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[2]
ARCHIVE = "vendor/strophe.js-1.5.0.tgz"
EXPECTED_INTEGRITY = "sha512-LNtsu2qioXofCESHqEmLF12DuIK7itMMjxe9aSeQOENz8rCXBY/khV8OKO2xaWBy0QxpQs7nyb7RHefVu9ZlfA=="
RELEASE_URL = "github.com/jitsi/strophejs/releases/download/"


class StropheVendorContractTest(unittest.TestCase):
    def test_vendor_archive_has_expected_sha512(self):
        digest = base64.b64encode(hashlib.sha512((ROOT / ARCHIVE).read_bytes()).digest()).decode()
        self.assertEqual(f"sha512-{digest}", EXPECTED_INTEGRITY)

    def test_root_and_lib_jitsi_meet_resolve_to_vendor_archive(self):
        lock = json.loads((ROOT / "package-lock.json").read_text())
        self.assertEqual(lock["packages"]["node_modules/strophe.js"]["resolved"], f"file:{ARCHIVE}")
        self.assertEqual(lock["packages"]["node_modules/lib-jitsi-meet"]["dependencies"]["strophe.js"], f"file:{ARCHIVE}")
        self.assertEqual(lock["packages"]["node_modules/strophe.js"]["version"], "1.5.0")
        self.assertEqual(lock["packages"]["node_modules/strophe.js"]["integrity"], EXPECTED_INTEGRITY)

    def test_manifests_contain_no_strophe_release_url(self):
        for name in ("package.json", "package-lock.json"):
            self.assertNotIn(RELEASE_URL, (ROOT / name).read_text())


if __name__ == "__main__":
    unittest.main()
