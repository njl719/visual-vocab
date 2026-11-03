from __future__ import annotations

import hashlib
import shutil
import stat
import zipfile
from pathlib import Path, PurePosixPath, PureWindowsPath
from typing import Any

REQUIRED_MEMBERS = ("collection.anki21b", "media")
EXPECTED_PACKAGE_BYTES = 287_185_119
EXPECTED_PACKAGE_SHA256 = "fb1756f2c37dc332b1a5bf7f015d969297be2976db6d3aca8869091e8f91ee58"


def sha256_file(path: str | Path) -> str:
    digest = hashlib.sha256()
    with Path(path).open("rb") as source:
        for chunk in iter(lambda: source.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def _is_unsafe_member(info: zipfile.ZipInfo) -> bool:
    name = info.filename
    normalized = name.replace("\\", "/")
    posix = PurePosixPath(normalized)
    windows = PureWindowsPath(name)

    if (
        not normalized
        or normalized.startswith("/")
        or windows.is_absolute()
        or bool(windows.drive)
        or any(part == ".." for part in posix.parts)
        or "\x00" in name
    ):
        return True

    mode = (info.external_attr >> 16) & 0xFFFF
    return stat.S_ISLNK(mode)


def audit_archive(
    archive_path: str | Path,
    *,
    expected_size: int | None = None,
    expected_sha256: str | None = None,
) -> dict[str, Any]:
    """Validate the APKG's integrity and member paths before extracting anything."""
    path = Path(archive_path)
    if not path.is_file():
        raise FileNotFoundError(f"APKG not found: {path}")

    actual_size = path.stat().st_size
    if expected_size is not None and actual_size != expected_size:
        raise ValueError(
            f"byte size mismatch: expected {expected_size}, got {actual_size}"
        )

    actual_sha256 = sha256_file(path)
    if expected_sha256 is not None and actual_sha256.lower() != expected_sha256.lower():
        raise ValueError(
            f"SHA-256 mismatch: expected {expected_sha256}, got {actual_sha256}"
        )

    try:
        with zipfile.ZipFile(path) as archive:
            infos = archive.infolist()
            seen: dict[str, str] = {}
            required: dict[str, dict[str, int]] = {}

            for info in infos:
                if _is_unsafe_member(info):
                    raise ValueError(f"unsafe archive path or symlink: {info.filename!r}")

                normalized = info.filename.replace("\\", "/").rstrip("/")
                key = normalized.casefold()
                if key in seen:
                    raise ValueError(
                        f"duplicate archive member after Windows normalization: "
                        f"{seen[key]!r} and {info.filename!r}"
                    )
                seen[key] = info.filename

                if info.filename in REQUIRED_MEMBERS:
                    required[info.filename] = {
                        "bytes": info.file_size,
                        "compressed_bytes": info.compress_size,
                        "crc32": info.CRC,
                    }

            missing = [name for name in REQUIRED_MEMBERS if name not in required]
            if missing:
                raise ValueError(f"missing required members: {', '.join(missing)}")

            return {
                "archive": str(path),
                "archive_bytes": actual_size,
                "sha256": actual_sha256,
                "member_count": len(infos),
                "uncompressed_bytes": sum(info.file_size for info in infos),
                "required_members": required,
            }
    except zipfile.BadZipFile as exc:
        raise ValueError(f"invalid APKG ZIP archive: {exc}") from exc


def extract_core_members(
    archive_path: str | Path,
    output_dir: str | Path,
    *,
    expected_size: int | None = None,
    expected_sha256: str | None = None,
) -> dict[str, str]:
    """Extract only the SQLite database and media manifest, never the full media corpus."""
    audit_archive(
        archive_path,
        expected_size=expected_size,
        expected_sha256=expected_sha256,
    )

    output = Path(output_dir)
    targets = {name: output / name for name in REQUIRED_MEMBERS}
    existing = [str(path) for path in targets.values() if path.exists()]
    if existing:
        raise FileExistsError(
            "refusing to overwrite existing core files: " + ", ".join(existing)
        )

    output.mkdir(parents=True, exist_ok=True)
    created: list[Path] = []
    temporary: list[Path] = []

    try:
        with zipfile.ZipFile(archive_path) as archive:
            for name in REQUIRED_MEMBERS:
                target = targets[name]
                partial = target.with_name(target.name + ".partial")
                temporary.append(partial)
                with archive.open(name, "r") as source, partial.open("wb") as sink:
                    shutil.copyfileobj(source, sink, length=1024 * 1024)
                partial.replace(target)
                temporary.remove(partial)
                created.append(target)
    except Exception:
        for path in temporary + created:
            path.unlink(missing_ok=True)
        raise

    return {name: str(targets[name]) for name in REQUIRED_MEMBERS}
