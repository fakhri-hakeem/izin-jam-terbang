"""Refresh public airport reference and factual route listings from their publishers."""
import csv
import html
import io
import json
import math
import re
import sys
from datetime import datetime, timezone
from pathlib import Path
from urllib.request import Request, urlopen

HUBUD = "https://hubud.kemenhub.go.id/bandara/222"
OUR = "https://davidmegginson.github.io/ourairports-data/airports.csv"
TARGET = Path(__file__).parent / "data" / "indonesia.json"


def download(url, cap):
    with urlopen(Request(url, headers={"User-Agent": "IzinJamTerbang-WebGIS/1.0"}), timeout=35) as response:
        data = response.read(cap + 1)
        if len(data) > cap:
            raise ValueError("Ukuran data sumber melebihi batas.")
        return data.decode("utf-8-sig")


def clean(value):
    return " ".join(html.unescape(re.sub(r"<[^>]*>", "", value)).split())


def airports_from_csv(source):
    records = []
    for row in csv.DictReader(io.StringIO(source)):
        if row["type"] not in {"small_airport", "medium_airport", "large_airport"}:
            continue
        iata = row["iata_code"]
        icao = row["icao_code"] or row["gps_code"]
        if not iata and not icao:
            continue
        records.append({
            "iata": iata, "icao": icao, "name": row["name"],
            "country": row["iso_country"], "lon": float(row["longitude_deg"]),
            "lat": float(row["latitude_deg"]), "scheduled": row["scheduled_service"] == "yes",
        })
    return records


def distance(a, b):
    lon, lat = a
    x, y = b
    avg = math.radians((lat + y) / 2)
    return math.hypot((lon - x) * math.cos(avg), lat - y) * 111.195


def routes_from_portal(source, reference):
    points = {}
    # Parse only the literal fields of the publisher's map objects, without
    # executing scripts or treating coordinates as proof of operations.
    pattern = (
        r'geometry:\s*\{\s*type:\s*[\x27"]Point[\x27"],\s*coordinates:\s*\[\s*'
        r'(-?[\d.]+),\s*(-?[\d.]+)\s*\]\s*\}\s*,\s*data:\s*\{\s*'
        r"""origin:\s*(['"])(.*?)\3\s*,\s*destination:\s*(['"])(.*?)\5\s*,\s*maskapai:\s*(['"])(.*?)\7"""
    )
    for lon, lat, _, origin, _, dest, _, airline in re.findall(pattern, source):
        if clean(origin).casefold() == "soekarno hatta":
            points.setdefault((clean(dest), clean(airline)), set()).add((float(lon), float(lat)))

    combined = {}
    for section, kind in [("Domestik", "domestik"), ("Internasional", "internasional")]:
        part = source.split(f"Daftar Rute {section}", 1)[1].split("</ul>", 1)[0]
        cards = re.findall(r"<li\b[^>]*>(.*?)</li>", part, re.S)
        if not cards:
            raise ValueError(f"Bagian {section} tidak berisi rute.")
        for card in cards:
            spans = [clean(value) for value in re.findall(r"<span\b[^>]*>(.*?)</span>", card, re.S)]
            if len(spans) < 7 or spans[0] != "Tujuan" or spans[5] != "Frekuensi":
                raise ValueError("Struktur daftar rute DJPU berubah.")
            dest, airline, frequency = spans[1], spans[2], spans[6]
            entries = points.get((dest, airline), set())
            coordinate = next(iter(entries)) if len(entries) == 1 else None
            candidates = reference
            if coordinate:
                candidates = [
                    a for a in reference if a["id"] != "CGK"
                    and (a["country"] == "ID") == (kind == "domestik")
                    and abs(a["lat"] - coordinate[1]) < .15
                    and distance(coordinate, (a["lon"], a["lat"])) < 5
                ]
                candidates.sort(key=lambda a: distance(coordinate, (a["lon"], a["lat"])))
            else:
                candidates = []
            match = candidates[0] if candidates and (
                len(candidates) == 1 or
                distance(coordinate, (candidates[1]["lon"], candidates[1]["lat"])) >
                distance(coordinate, (candidates[0]["lon"], candidates[0]["lat"])) + 1
            ) else None
            key = (kind, dest, airline)
            record = combined.setdefault(key, {
                "airport": match["id"] if match else None,
                "coordinates": coordinate, "destination": dest,
                "airline": airline, "kind": kind, "frequency": [],
            })
            if frequency not in record["frequency"]:
                record["frequency"].append(frequency)
    return sorted(combined.values(), key=lambda r: (r["kind"], r["destination"], r["airline"]))


def main():
    if len(sys.argv) == 3:
        portal = Path(sys.argv[1]).read_text(encoding="utf-8-sig")
        csv_source = Path(sys.argv[2]).read_text(encoding="utf-8-sig")
    else:
        portal, csv_source = download(HUBUD, 2_000_000), download(OUR, 25_000_000)
    reference = airports_from_csv(csv_source)
    for record in reference:
        record["id"] = record["iata"] or record["icao"]
    cgk = next(a for a in reference if a["iata"] == "CGK" and a["icao"] == "WIII")
    routes = routes_from_portal(portal, reference)
    if not (100 <= len(routes) <= 600):
        raise ValueError("Jumlah rute sumber perlu diperiksa sebelum memperbarui data.")
    for kind in ("domestik", "internasional"):
        section = [r for r in routes if r["kind"] == kind]
        if not section or sum(bool(r["airport"]) for r in section) < .9 * len(section):
            raise ValueError(f"Pencocokan bandara {kind} di bawah 90%; snapshot dipertahankan.")
    destinations = {r["airport"] for r in routes}
    catalog = {
        a["id"]: a for a in reference if
        (a["country"] == "ID" and a["scheduled"] and a["iata"]) or a["id"] in destinations
    }
    catalog["CGK"] = cgk
    result = {
        "retrievedAt": datetime.now(timezone.utc).replace(microsecond=0).isoformat(),
        "sources": {"routes": HUBUD, "airports": OUR},
        "airports": dict(sorted(catalog.items())), "routes": routes,
    }
    TARGET.parent.mkdir(parents=True, exist_ok=True)
    temp = TARGET.with_suffix(".tmp")
    temp.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    temp.replace(TARGET)
    print(f"{len(routes)} entri DJPU; {sum(bool(r['coordinates']) for r in routes)} koordinat portal.")


if __name__ == "__main__":
    main()
