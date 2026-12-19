# /// script
# requires-python = ">=3.11"
# dependencies = ["bleak>=1,<2"]
# ///
"""Passive BLE scan (master §5.1 step 2). Never connects, never writes.

Prints only redacted advertising data: name, RSSI, advertised service UUIDs and
manufacturer company IDs. Addresses (MAC on Android/Linux, CoreBluetooth UUID on
macOS) are identifiers and are never printed.

Usage: uv run tools/ble-diagnostic/scan.py [seconds] [--all]
"""

import asyncio
import re
import sys

from bleak import BleakScanner

BAND_NAME = re.compile(r"huawei band 10-", re.IGNORECASE)  # Gadgetbridge HuaweiConstants.HU_BAND10_NAME


async def main() -> None:
    seconds = float(next((a for a in sys.argv[1:] if not a.startswith("--")), 15))
    show_all = "--all" in sys.argv

    found = await BleakScanner.discover(timeout=seconds, return_adv=True)
    rows = []
    for _device, adv in found.values():
        name = adv.local_name or ""
        if show_all or BAND_NAME.match(name):
            # The suffix after "-" is usually derived from the MAC: mask it.
            rows.append((re.sub(r"-\w+$", "-***", name) or "(sin nombre)", adv.rssi, sorted(adv.service_uuids),
                         sorted(f"0x{cid:04X}" for cid in adv.manufacturer_data)))

    print(f"scan {seconds:.0f}s: {len(found)} dispositivos, {len(rows)} mostrados")
    for name, rssi, uuids, companies in sorted(rows, key=lambda r: -r[1]):
        print(f"- {name} | rssi {rssi} | servicios {uuids or '-'} | fabricante {companies or '-'}")


asyncio.run(main())
