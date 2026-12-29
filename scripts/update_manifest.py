#!/usr/bin/env python3
"""Create or update the Jellyfin plugin repository manifest.json."""

import argparse
import datetime
import json
import pathlib

PLUGIN_GUID = "7c9e2b14-6a3f-4d28-9b1e-5f8a0c3d2e41"


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--manifest", default="manifest.json")
    parser.add_argument("--version", required=True, help="Full version x.y.z.w, e.g. 1.0.0.0")
    parser.add_argument("--md5", required=True)
    parser.add_argument("--source-url", required=True)
    parser.add_argument("--target-abi", default="12.0.0.0")
    parser.add_argument("--changelog", default="See GitHub release notes for details.")
    parser.add_argument("--timestamp", default=None)
    args = parser.parse_args()

    path = pathlib.Path(args.manifest)
    if path.exists():
        data = json.loads(path.read_text(encoding="utf-8"))
    else:
        data = []

    plugin = None
    for item in data:
        if str(item.get("guid", "")).lower() == PLUGIN_GUID:
            plugin = item
            break

    if plugin is None:
        plugin = {
            "guid": PLUGIN_GUID,
            "name": "WatchChat",
            "versions": [],
        }
        data.insert(0, plugin)

    plugin["name"] = "WatchChat"
    plugin["description"] = (
        "Built-in shared chat for Jellyfin web interface and video player (RU/EN). "
        "Встроенный чат прямо в интерфейсе и плеере Jellyfin (RU/EN)."
    )
    plugin["overview"] = (
        "Chat right inside Jellyfin and over the video player — no SyncPlay required. "
        "Общий чат прямо в Jellyfin и поверх плеера."
    )
    plugin["owner"] = "zqwy01"
    plugin["category"] = "General"

    timestamp = args.timestamp or datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    versions = [v for v in plugin.get("versions", []) if v.get("version") != args.version]
    versions.insert(
        0,
        {
            "version": args.version,
            "changelog": args.changelog,
            "targetAbi": args.target_abi,
            "sourceUrl": args.source_url,
            "checksum": args.md5.lower(),
            "timestamp": timestamp,
        },
    )
    plugin["versions"] = versions[:5]

    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Updated {path}")


if __name__ == "__main__":
    main()
