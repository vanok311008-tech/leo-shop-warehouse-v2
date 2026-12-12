from __future__ import annotations

import argparse
import csv
import mimetypes
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from dataclasses import dataclass
from pathlib import Path

USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"
RETRYABLE_STATUS_CODES = frozenset({429, 500, 502, 503, 504})
ALLOWED_EXTENSIONS = frozenset({".jpg", ".jpeg", ".png", ".webp", ".gif", ".bmp"})
UNSAFE_FILENAME_RE = re.compile(r"[^A-Za-z0-9._-]+")

type CsvRow = dict[str, str]


@dataclass(frozen=True, slots=True)
class DownloadConfig:
    csv_path: Path
    images_dir_name: str
    workers: int
    timeout: float
    retries: int
    limit: int | None


@dataclass(frozen=True, slots=True)
class DownloadResult:
    row_index: int
    local_path: str | None
    status: str
    error: str | None = None


def sanitize_stem(raw_id: str, fallback_index: int) -> str:
    cleaned = UNSAFE_FILENAME_RE.sub("_", raw_id.strip()).strip("._")
    return cleaned or f"product_{fallback_index}"


def guess_extension_from_url(url: str) -> str | None:
    suffix = Path(urllib.parse.urlparse(url).path).suffix.lower()
    if suffix in ALLOWED_EXTENSIONS:
        return suffix
    return None


def guess_extension_from_content_type(content_type: str | None) -> str:
    if not content_type:
        return ".jpg"
    mime = content_type.split(";", maxsplit=1)[0].strip().lower()
    if mime == "image/jpeg":
        return ".jpg"
    guessed = mimetypes.guess_extension(mime)
    if guessed in ALLOWED_EXTENSIONS:
        return guessed
    return ".jpg"


def find_existing_image(images_dir: Path, stem: str) -> Path | None:
    for ext in ALLOWED_EXTENSIONS:
        candidate = images_dir / f"{stem}{ext}"
        if candidate.is_file() and candidate.stat().st_size > 0:
            return candidate
    return None


def fetch_image_bytes(
    url: str,
    timeout: float,
    retries: int,
) -> tuple[bytes, str | None]:
    last_error: Exception | None = None
    request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})

    for attempt in range(retries + 1):
        try:
            with urllib.request.urlopen(request, timeout=timeout) as response:
                data = response.read()
                content_type = response.headers.get("Content-Type")
                return data, content_type
        except urllib.error.HTTPError as exc:
            last_error = exc
            if exc.code not in RETRYABLE_STATUS_CODES or attempt == retries:
                raise
        except (urllib.error.URLError, TimeoutError, OSError) as exc:
            last_error = exc
            if attempt == retries:
                raise

        time.sleep(min(2.0**attempt, 10.0))

    raise RuntimeError(f"Failed to download {url}") from last_error


def download_row_image(
    row_index: int,
    row: CsvRow,
    csv_dir: Path,
    images_dir: Path,
    timeout: float,
    retries: int,
) -> DownloadResult:
    url = row.get("image_link", "").strip()
    if not url:
        return DownloadResult(row_index=row_index, local_path=None, status="empty")

    stem = sanitize_stem(row.get("id", ""), row_index + 1)
    existing = find_existing_image(images_dir, stem)
    if existing is not None:
        rel_path = existing.relative_to(csv_dir).as_posix()
        return DownloadResult(
            row_index=row_index, local_path=rel_path, status="skipped"
        )

    try:
        data, content_type = fetch_image_bytes(url, timeout=timeout, retries=retries)
    except (
        urllib.error.URLError,
        TimeoutError,
        OSError,
        RuntimeError,
        ValueError,
    ) as exc:
        return DownloadResult(
            row_index=row_index,
            local_path=None,
            status="failed",
            error=f"{type(exc).__name__}: {exc}",
        )

    if not data:
        return DownloadResult(
            row_index=row_index,
            local_path=None,
            status="failed",
            error="Empty response body",
        )

    ext = guess_extension_from_url(url) or guess_extension_from_content_type(
        content_type
    )
    target_path = images_dir / f"{stem}{ext}"
    temp_path = images_dir / f".{stem}{ext}.part"

    temp_path.write_bytes(data)
    temp_path.replace(target_path)

    rel_path = target_path.relative_to(csv_dir).as_posix()
    return DownloadResult(row_index=row_index, local_path=rel_path, status="downloaded")


def read_csv_rows(csv_path: Path) -> tuple[list[str], list[CsvRow]]:
    with csv_path.open("r", encoding="utf-8-sig", newline="") as file:
        reader = csv.DictReader(file)
        if reader.fieldnames is None:
            raise ValueError(f"CSV file has no header: {csv_path}")
        fieldnames = list(reader.fieldnames)
        rows = list(reader)
    return fieldnames, rows


def write_csv_rows(csv_path: Path, fieldnames: list[str], rows: list[CsvRow]) -> None:
    temp_path = csv_path.with_suffix(f"{csv_path.suffix}.tmp")
    with temp_path.open("w", encoding="utf-8-sig", newline="") as file:
        writer = csv.DictWriter(file, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(rows)
    temp_path.replace(csv_path)


def ensure_local_image_column(fieldnames: list[str]) -> list[str]:
    if "local_image" in fieldnames:
        return fieldnames
    updated = list(fieldnames)
    if "image_link" in updated:
        insert_at = updated.index("image_link") + 1
        updated.insert(insert_at, "local_image")
    else:
        updated.append("local_image")
    return updated


def run(config: DownloadConfig) -> int:
    csv_path = config.csv_path.resolve()
    if not csv_path.is_file():
        print(f"CSV file not found: {csv_path}", file=sys.stderr)
        return 1

    csv_dir = csv_path.parent
    images_dir = (csv_dir / config.images_dir_name).resolve()
    if csv_dir not in images_dir.parents and images_dir != csv_dir:
        print(
            f"Images directory must stay inside the CSV folder ({csv_dir}): {images_dir}",
            file=sys.stderr,
        )
        return 1
    images_dir.mkdir(parents=True, exist_ok=True)

    fieldnames, rows = read_csv_rows(csv_path)
    fieldnames = ensure_local_image_column(fieldnames)

    target_count = len(rows) if config.limit is None else min(len(rows), config.limit)
    downloaded = 0
    skipped = 0
    failed = 0
    empty = 0

    with ThreadPoolExecutor(max_workers=config.workers) as executor:
        futures = [
            executor.submit(
                download_row_image,
                index,
                rows[index],
                csv_dir,
                images_dir,
                config.timeout,
                config.retries,
            )
            for index in range(target_count)
        ]

        for completed, future in enumerate(as_completed(futures), start=1):
            result = future.result()
            if result.local_path is not None:
                rows[result.row_index]["local_image"] = result.local_path

            if result.status == "downloaded":
                downloaded += 1
            elif result.status == "skipped":
                skipped += 1
            elif result.status == "empty":
                empty += 1
            else:
                failed += 1
                product_id = rows[result.row_index].get(
                    "id", f"row_{result.row_index + 1}"
                )
                print(f"[FAILED] {product_id}: {result.error}", file=sys.stderr)

            if completed % 100 == 0 or completed == target_count:
                print(
                    f"Progress: {completed}/{target_count} "
                    f"(downloaded={downloaded}, skipped={skipped}, failed={failed})"
                )

    write_csv_rows(csv_path, fieldnames, rows)
    print(
        f"Done. CSV updated: {csv_path}\n"
        f"Images folder: {images_dir}\n"
        f"Summary: downloaded={downloaded}, skipped={skipped}, empty={empty}, failed={failed}"
    )
    return 0 if failed == 0 else 2


def parse_args(argv: list[str] | None = None) -> DownloadConfig:
    default_csv = Path(__file__).resolve().parent / "products.csv"
    parser = argparse.ArgumentParser(
        description="Download product images from CSV and save relative paths into local_image."
    )
    parser.add_argument(
        "--csv",
        type=Path,
        default=default_csv,
        help="Path to the products CSV file (default: products.csv next to this script).",
    )
    parser.add_argument(
        "--images-dir",
        type=str,
        default="images",
        help="Subfolder inside the CSV directory for images (use '.' for flat storage).",
    )
    parser.add_argument(
        "--workers",
        type=int,
        default=8,
        help="Number of concurrent download workers (default: 8).",
    )
    parser.add_argument(
        "--timeout",
        type=float,
        default=20.0,
        help="Per-request timeout in seconds (default: 20.0).",
    )
    parser.add_argument(
        "--retries",
        type=int,
        default=3,
        help="Retry count for transient network/HTTP errors (default: 3).",
    )
    parser.add_argument(
        "--limit",
        type=int,
        default=None,
        help="Optional max number of rows to process (useful for a test run).",
    )
    args = parser.parse_args(argv)
    return DownloadConfig(
        csv_path=args.csv,
        images_dir_name=args.images_dir,
        workers=max(1, args.workers),
        timeout=max(1.0, args.timeout),
        retries=max(0, args.retries),
        limit=args.limit,
    )


if __name__ == "__main__":
    raise SystemExit(run(parse_args()))
