"""Check the bundled minicard gallery and replay matches without a device."""

import json
import os
from pathlib import Path
from unittest.mock import Mock

import numpy as np
from autowsgr.vision.ship_card_recognizer import WsgNccShipCardRecognizer
from cascade_ncc import CascadeRecognizer


def check_gallery() -> None:
    library = Path(os.environ["AUTOWSGR_SHIP_LIBRARY"]) / "manifest.json"
    gallery = Path(os.environ["AUTOWSGR_WSG_NCC_DATA"]) / "gallery_meta.json"
    manifest = json.loads(library.read_text(encoding="utf-8"))
    ships = {ship["id"]: ship for ship in manifest["ships"]}
    entries = json.loads(gallery.read_text(encoding="utf-8"))
    codebook = CascadeRecognizer(gallery.parent / "codebooks/cascade.npz", use_gpu=False)
    keys = [key.replace("\\", "/") for key in codebook.keys]
    assert len(keys) == len(entries) and set(keys) == entries.keys(), "Mismatched WSG-NCC assets"

    cases = {}
    collisions = 0
    for key, entry in entries.items():
        base, separator, _ = Path(key).parent.name.partition("_")
        if separator:
            cases[key] = ships.get(int(base))
            collisions += entry["shipIndex"] in ships
    assert collisions > 0, "Expected costume indexes that are also other ships' IDs"
    costume_count = len(cases)
    # Include both versions of each new card in the same batch as the colliding costumes.
    for ship_id in (652, 653, 654, 655):
        for folder, state in (("1", "NORMAL"), ("1EB", "BROKEN")):
            key = f"{folder}/{ship_id}/XM_{state}_{ship_id}.png"
            assert entries[key]["shipIndex"] == ship_id, key
            cases[key] = ships[ship_id]

    # Only replace the visual matches. The backend resolves IDs, names and types.
    engine = Mock()
    engine.recognize.side_effect = [
        [[(None, 0.99, key)] for key in cases],
        [[] for ship in cases.values() if ship is None],  # masked retry
    ]
    recognizer = WsgNccShipCardRecognizer("", gallery, manifest_path=library, engine=engine)
    cards = [np.zeros((2, 2, 3), dtype=np.uint8)] * len(cases)
    identities = recognizer.recognize(cards)
    for (key, ship), actual in zip(cases.items(), identities, strict=True):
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
    print(f"WSG-NCC verified {len(keys)} codebook keys and {len(cases) - costume_count} new cards")
    print(f"WSG-NCC verified {costume_count} costumes including {collisions} colliding keys")


def check_tied_ships() -> None:
    library = Path(os.environ["AUTOWSGR_SHIP_LIBRARY"]) / "manifest.json"
    gallery = Path(os.environ["AUTOWSGR_WSG_NCC_DATA"]) / "gallery_meta.json"
    # These pairs share the same card features but belong to distinct canonical ships.
    pairs = [
        (("1/248_2/XM_NORMAL_248_2.png", 248), ("1/1248/XM_NORMAL_1248.png", 1248)),
        (("1EB/248_2/XM_BROKEN_248_2.png", 248), ("1EB/1248/XM_BROKEN_1248.png", 1248)),
        (("1EB/6_2/XM_BROKEN_6_2.png", 6), ("1EB/1006/XM_BROKEN_1006.png", 1006)),
    ]
    singles = {key: ship_id for pair in pairs for key, ship_id in pair}
    tied = [
        [(None, 0.91, key) for key, _ in order] for pair in pairs for order in (pair, pair[::-1])
    ]
    engine = Mock()
    engine.recognize.side_effect = [
        [[(None, 0.91, key)] for key in singles] + tied + [[] for _ in tied],
        tied,  # only empty results enter the masked retry
    ]
    recognizer = WsgNccShipCardRecognizer("", gallery, manifest_path=library, engine=engine)
    results = recognizer.recognize(
        [np.zeros((2, 2, 3), dtype=np.uint8)] * (len(singles) + 2 * len(tied))
    )
    # Verify each key on its own so a missing entry cannot masquerade as a rejected tie.
    for (key, ship_id), actual in zip(singles.items(), results[: len(singles)], strict=True):
        assert actual is not None and actual.ship_id == ship_id, (key, actual)
    assert results[len(singles) :] == [None] * (2 * len(tied)), results[len(singles) :]
    print(f"WSG-NCC rejected {2 * len(tied)} cross-ship ties")


if __name__ == "__main__":
    check_gallery()
    check_tied_ships()
