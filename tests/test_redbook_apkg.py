from __future__ import annotations

import hashlib
import stat
import tempfile
import unittest
import warnings
import zipfile
from pathlib import Path

from scripts.redbook_apkg import audit_archive, extract_core_members


def make_archive(path: Path, members: list[tuple[str, bytes, int | None]] | None = None) -> Path:
    if members is None:
        members = [
            ("meta", b"2", None),
            ("collection.anki21b", b"\x28\xb5\x2f\xfdcompressed-db", None),
            ("media", b"{}", None),
            ("0", b"unused-audio", None),
        ]
    with warnings.catch_warnings():
        warnings.simplefilter("ignore", UserWarning)
        with zipfile.ZipFile(path, "w", compression=zipfile.ZIP_STORED) as archive:
            for name, payload, mode in members:
                info = zipfile.ZipInfo(name)
                if mode is not None:
                    info.external_attr = mode << 16
                archive.writestr(info, payload)
    return path


class RedbookApkgAuditTests(unittest.TestCase):
    def test_accepts_safe_archive_with_required_core_members(self):
        with tempfile.TemporaryDirectory() as directory:
            path = make_archive(Path(directory) / "deck.apkg")
            result = audit_archive(path)
            self.assertEqual(result["member_count"], 4)
            self.assertEqual(result["required_members"]["collection.anki21b"]["bytes"], 17)
            self.assertEqual(result["required_members"]["media"]["bytes"], 2)

    def test_rejects_path_traversal_before_extraction(self):
        with tempfile.TemporaryDirectory() as directory:
            path = make_archive(
                Path(directory) / "deck.apkg",
                [
                    ("collection.anki21b", b"db", None),
                    ("media", b"{}", None),
                    ("../outside.txt", b"escape", None),
                ],
            )
            with self.assertRaisesRegex(ValueError, "unsafe archive path"):
                audit_archive(path)

    def test_rejects_windows_absolute_paths(self):
        with tempfile.TemporaryDirectory() as directory:
            path = make_archive(
                Path(directory) / "deck.apkg",
                [
                    ("collection.anki21b", b"db", None),
                    ("media", b"{}", None),
                    ("C:\\outside.txt", b"escape", None),
                ],
            )
            with self.assertRaisesRegex(ValueError, "unsafe archive path"):
                audit_archive(path)

    def test_rejects_duplicate_names_after_windows_casefold(self):
        with tempfile.TemporaryDirectory() as directory:
            path = make_archive(
                Path(directory) / "deck.apkg",
                [
                    ("collection.anki21b", b"db", None),
                    ("media", b"{}", None),
                    ("MEDIA", b"shadow", None),
                ],
            )
            with self.assertRaisesRegex(ValueError, "duplicate archive member"):
                audit_archive(path)

    def test_rejects_symlink_members(self):
        with tempfile.TemporaryDirectory() as directory:
            path = make_archive(
                Path(directory) / "deck.apkg",
                [
                    ("collection.anki21b", b"db", None),
                    ("media", b"{}", None),
                    ("link", b"target", stat.S_IFLNK | 0o777),
                ],
            )
            with self.assertRaisesRegex(ValueError, "symlink"):
                audit_archive(path)

    def test_rejects_archive_missing_required_members(self):
        with tempfile.TemporaryDirectory() as directory:
            path = make_archive(
                Path(directory) / "deck.apkg",
                [("collection.anki21b", b"db", None)],
            )
            with self.assertRaisesRegex(ValueError, "missing required members"):
                audit_archive(path)

    def test_extracts_only_database_and_media_manifest_atomically(self):
        with tempfile.TemporaryDirectory() as directory:
            source = make_archive(Path(directory) / "deck.apkg")
            output = Path(directory) / "core"
            extracted = extract_core_members(source, output)
            self.assertEqual(set(extracted), {"collection.anki21b", "media"})
            self.assertEqual((output / "collection.anki21b").read_bytes(), b"\x28\xb5\x2f\xfdcompressed-db")
            self.assertEqual((output / "media").read_bytes(), b"{}")
            self.assertFalse((output / "0").exists())
            self.assertFalse(list(output.glob("*.partial")))

    def test_rejects_wrong_size_or_sha_before_writing_anything(self):
        with tempfile.TemporaryDirectory() as directory:
            source = make_archive(Path(directory) / "deck.apkg")
            output = Path(directory) / "core"
            with self.assertRaisesRegex(ValueError, "byte size mismatch"):
                extract_core_members(source, output, expected_size=1)
            self.assertFalse(output.exists())
            with self.assertRaisesRegex(ValueError, "SHA-256 mismatch"):
                extract_core_members(source, output, expected_sha256="0" * 64)
            self.assertFalse(output.exists())


if __name__ == "__main__":
    unittest.main()
