#!/usr/bin/env python3
"""Build a Jellyfin-compatible plugin zip (DLL + meta.json in archive root)."""

import argparse
import datetime
import hashlib
import json
import pathlib
import zipfile

PLUGIN_GUID = "7c9e2b14-6a3f-4d28-9b1e-5f8a0c3d2e41"
DLL_NAME = "Jellyfin.Plugin.WatchChat.dll"

DESCRIPTION = (
    "Built-in shared chat for Jellyfin web interface and video player (RU/EN). "
    "Встроенный чат прямо в интерфейсе и плеере Jellyfin (RU/EN)."
)
OVERVIEW = "Chat right inside Jellyfin and over the video player. Чат прямо в Jellyfin и поверх плеера."


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--dll", required=True, help="Path to compiled Jellyfin.Plugin.WatchChat.dll")
    parser.add_argument("--version", required=True, help="Plugin version, e.g. 1.0.0.0")
    parser.add_argument("--target-abi", default="12.0.0.0")
    parser.add_argument("--out", default="dist", help="Output directory")
    parser.add_argument("--zip-name", default=None, help="Output zip file name")
    parser.add_argument("--changelog", default="See release notes on GitHub.")
    parser.add_argument("--timestamp", default=None, help="UTC ISO-8601 timestamp")
    args = parser.parse_args()

    dll = pathlib.Path(args.dll)
    if not dll.is_file():
        raise SystemExit(f"DLL not found: {dll}")

    timestamp = args.timestamp or (
        datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.%f") + "Z"
    )
    meta = {
        "category": "General",
        "changelog": args.changelog,
        "description": DESCRIPTION,
        "guid": PLUGIN_GUID,
        "name": "WatchChat",
        "overview": OVERVIEW,
        "owner": "zqwy01",
        "targetAbi": args.target_abi,
        "timestamp": timestamp,
        "version": args.version,
        "status": "Active",
        "autoUpdate": True,
        "assemblies": [],
    }

    out_dir = pathlib.Path(args.out)
    out_dir.mkdir(parents=True, exist_ok=True)
    short_ver = args.version[:-2] if args.version.endswith(".0") and args.version.count(".") == 3 else args.version
    zip_name = args.zip_name or f"watchchat-{short_ver}.zip"
    zip_path = out_dir / zip_name

    with zipfile.ZipFile(zip_path, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        zf.write(dll, DLL_NAME)
        zf.writestr("meta.json", json.dumps(meta, ensure_ascii=False, indent=2) + "\n")

    md5 = hashlib.md5(zip_path.read_bytes()).hexdigest()
    print(zip_path)
    print(md5)


if __name__ == "__main__":
    main()
