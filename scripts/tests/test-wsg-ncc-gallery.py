"""Replay bundled costume keys through the backend without needing a device."""

import json
import os
from pathlib import Path
from unittest.mock import Mock

import numpy as np
from autowsgr.vision.ship_card_recognizer import WsgNccShipCardRecognizer


def check_costumes() -> None:
    library = Path(os.environ["AUTOWSGR_SHIP_LIBRARY"]) / "manifest.json"
    gallery = Path(os.environ["AUTOWSGR_WSG_NCC_DATA"]) / "gallery_meta.json"
    manifest = json.loads(library.read_text(encoding="utf-8"))
    ships = {ship["id"]: ship for ship in manifest["ships"]}
    entries = json.loads(gallery.read_text(encoding="utf-8"))
    costumes = {}
    collisions = 0
    for key, entry in entries.items():
        base, separator, _ = Path(key).parent.name.partition("_")
        if separator:
            costumes[key] = ships.get(int(base))
            collisions += entry["shipIndex"] in ships
    assert collisions > 0, "Expected costume indexes that are also other ships' IDs"

    # Only replace the visual matches. The backend resolves IDs, names and types.
    engine = Mock()
    engine.recognize.side_effect = [
        [[(None, 0.99, key)] for key in costumes],
        [[] for ship in costumes.values() if ship is None],  # masked retry
    ]
    recognizer = WsgNccShipCardRecognizer("", gallery, manifest_path=library, engine=engine)
    cards = [np.zeros((2, 2, 3), dtype=np.uint8)] * len(costumes)
    identities = recognizer.recognize(cards)
    for (key, ship), actual in zip(costumes.items(), identities, strict=True):
        if ship is None:
            assert actual is None, (key, actual)
            continue
        assert actual is not None, key
        expected_type = manifest["labels"]["ship_types"][ship["ship_type"]]
        assert (actual.ship_id, actual.name, actual.ship_type.value) == (
            ship["id"],
            ship["name"],
            expected_type,
        ), (key, actual)
    print(f"WSG-NCC verified {len(costumes)} costumes including {collisions} colliding keys")


if __name__ == "__main__":
    check_costumes()
