from __future__ import annotations

import argparse
import hashlib
import os
import zipfile
from pathlib import Path

EXPECTED_APKG_SHA256 = "fb1756f2c37dc332b1a5bf7f015d969297be2976db6d3aca8869091e8f91ee58"
MEMBER = "collection.anki21b"


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(4 * 1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def extract_raw_member(apkg: Path, output: Path) -> None:
    actual_apkg_hash = sha256_file(apkg)
    if actual_apkg_hash != EXPECTED_APKG_SHA256:
        raise SystemExit(
            f"APKG SHA-256 mismatch: expected {EXPECTED_APKG_SHA256}, got {actual_apkg_hash}"
        )

    output.parent.mkdir(parents=True, exist_ok=True)
    temporary = output.with_suffix(output.suffix + ".tmp")
    try:
        with zipfile.ZipFile(apkg, "r") as archive:
            info = archive.getinfo(MEMBER)
            if info.compress_type != zipfile.ZIP_STORED:
                raise SystemExit(
                    f"{MEMBER} must be a raw ZIP-stored Zstandard frame; "
                    f"got ZIP compression method {info.compress_type}"
                )
            written = 0
            with archive.open(info, "r") as source, temporary.open("wb") as target:
                for chunk in iter(lambda: source.read(4 * 1024 * 1024), b""):
                    target.write(chunk)
                    written += len(chunk)
            if written != info.file_size:
                raise SystemExit(
                    f"raw member size mismatch: expected {info.file_size}, got {written}"
                )
        os.replace(temporary, output)
        print(f"APKG_SHA256={actual_apkg_hash}")
        print(f"MEMBER={MEMBER}")
        print(f"ZIP_METHOD=STORED")
        print(f"RAW_ZSTD_BYTES={written}")
        print(f"RAW_ZSTD_PATH={output}")
        print("ZIP_MEMBER_CRC=PASS")
    finally:
        temporary.unlink(missing_ok=True)


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Extract only the raw collection.anki21b Zstandard member."
    )
    parser.add_argument("--apkg", required=True)
    parser.add_argument("--output", required=True)
    args = parser.parse_args()
    extract_raw_member(Path(args.apkg), Path(args.output))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
