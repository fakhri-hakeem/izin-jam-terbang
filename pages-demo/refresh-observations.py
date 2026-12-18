"""Collect independently attributed public observations for the Pages build."""
import json
import os
import re
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

ADSB = "https://api.adsb.lol/v2/point/-6.1256/106.6558/60"
DJPU = "https://hubud.kemenhub.go.id/posko-nataru-2026"
OPEN_SKY = "https://opensky-network.org/api"
PUBLISHED = "https://fakhri-hakeem.github.io/izin-jam-terbang/data/observations.json"


def fetch(url, *, data=None, headers=None):
    request = Request(url, data=data, headers={
        "User-Agent": "IzinJamTerbang-WebGIS/1.0", **(headers or {}),
    })
    with urlopen(request, timeout=20) as response:
        body = response.read(8_000_001)
    if len(body) > 8_000_000:
        raise ValueError("Respons sumber terlalu besar")
    return body.decode("utf-8")


def now():
    return datetime.now(timezone.utc)


def collect_adsb():
    source = json.loads(fetch(ADSB))
    stamp = datetime.fromtimestamp(source["now"] / 1000, timezone.utc)
    if not -60 <= (now() - stamp).total_seconds() <= 300:
        raise ValueError("Waktu snapshot ADS-B di luar rentang")
    aircraft = {}
    for row in source["ac"]:
        aircraft_id = row.get("hex", "")
        lat, lon, age = row.get("lat"), row.get("lon"), row.get("seen_pos")
        if not re.fullmatch(r"~?[0-9a-f]{6}", aircraft_id) or not all(
            isinstance(value, (int, float)) for value in [lat, lon, age]
        ) or not (-90 <= lat <= 90 and -180 <= lon <= 180 and 0 <= age <= 60):
            continue
        if aircraft_id in aircraft and aircraft[aircraft_id]["age"] <= age:
            continue
        altitude = row.get("alt_baro")
        aircraft[aircraft_id] = {
            "id": aircraft_id, "lat": lat, "lon": lon, "age": age,
            "callsign": str(row.get("flight") or "").strip()[:12],
            "altitude": altitude if isinstance(altitude, int) or altitude == "ground" else None,
        }
    return {"observedAt": stamp.isoformat(), "aircraft": list(aircraft.values())}


def collect_djpu():
    match = re.search(r"^\s*const llauData = (\{.*\});\s*$", fetch(DJPU), re.MULTILINE)
    if not match:
        raise ValueError("Format realisasi DJPU berubah")
    source = json.loads(match[1])
    rows = {}
    for season, publication in [(2025, source["baseline"]), (2026, source["current"])]:
        for day in publication["daily"]:
            for kind, field in [("domestik", "flights_dom"), ("internasional", "flights_int")]:
                count = day[field]
                if isinstance(count, int) and count >= 0:
                    rows[day["date"], "ID", kind] = count
            ranking = source["top_daily_airports"].get(day["md"], {})
            for segment, kind in [("dom", "domestik"), ("int", "internasional")]:
                for airport in ranking.get("segments", {}).get(segment, []):
                    code = airport["iata"]
                    count = airport.get(f"flights_{season}")
                    # A missing ranking row is not proof of zero departures.
                    if re.fullmatch("[A-Z]{3}", code) and isinstance(count, int) and count > 0:
                        rows[day["date"], code, kind] = count
    return {
        "retrievedAt": now().isoformat(),
        "departures": [{"date": day, "airport": airport, "kind": kind, "count": count}
                       for (day, airport, kind), count in sorted(rows.items())],
    }


def collect_opensky(previous):
    if os.getenv("OPENSKY_PUBLICATION_AUTHORIZED") != "true":
        return None
    today = now().replace(hour=0, minute=0, second=0, microsecond=0)
    days = min(30, max(7, int(os.getenv("OPENSKY_HISTORY_DAYS") or 7)))
    # Leave time for OpenSky's nightly flight derivation before fetching a new day.
    if now().hour < 9:
        today -= timedelta(days=1)
    start = today - timedelta(days=days)
    if previous and previous["from"] == start.isoformat() and previous["until"] == today.isoformat():
        return previous
    client, secret = os.environ["OPENSKY_CLIENT_ID"], os.environ["OPENSKY_CLIENT_SECRET"]
    token = json.loads(fetch(
        "https://auth.opensky-network.org/auth/realms/opensky-network/protocol/openid-connect/token",
        data=urlencode({"grant_type": "client_credentials", "client_id": client,
                        "client_secret": secret}).encode(),
        headers={"Content-Type": "application/x-www-form-urlencoded"},
    ))["access_token"]
    records = {}
    for index in range(0, days, 2):
        begin = int((start + timedelta(days=index)).timestamp())
        end = min(int(today.timestamp()), begin + 2 * 86400) - 1
        for direction, relation in [("departure", "estDepartureAirport"), ("arrival", "estArrivalAirport")]:
            url = OPEN_SKY + "/flights/" + direction + "?" + urlencode(
                {"airport": "WIII", "begin": begin, "end": end},
            )
            try:
                flights = json.loads(fetch(url, headers={"Authorization": "Bearer " + token}))
            except HTTPError as error:
                if error.code == 404:
                    continue
                raise
            for flight in flights:
                if flight[relation] != "WIII":
                    continue
                key = (flight["icao24"], flight["firstSeen"], flight["lastSeen"])
                records[key] = {
                    "takeoff": flight["firstSeen"], "landing": flight["lastSeen"],
                    "origin": flight["estDepartureAirport"], "destination": flight["estArrivalAirport"],
                    "callsign": (flight.get("callsign") or "").strip(),
                }
    return {"from": start.isoformat(), "until": today.isoformat(),
            "retrievedAt": now().isoformat(), "flights": list(records.values())}


def main():
    target = Path(sys.argv[1])
    try:
        previous = json.loads(target.read_text(encoding="utf-8") if target.exists() else fetch(PUBLISHED))
    except (ValueError, OSError):
        previous = {}
    results = {}
    for name, collector in [("adsb", collect_adsb), ("djpu", collect_djpu),
                            ("opensky", lambda: collect_opensky(previous.get("opensky")))]:
        try:
            results[name] = collector()
        except (ValueError, KeyError, TypeError, OSError) as error:
            # Keep credentials and upstream response details out of logs.
            print(f"::warning::{name} tidak tersedia ({type(error).__name__})")
            if name != "opensky" or os.getenv("OPENSKY_PUBLICATION_AUTHORIZED") == "true":
                results[name] = previous.get(name)
    target.parent.mkdir(parents=True, exist_ok=True)
    temp = target.with_suffix(".tmp")
    temp.write_text(json.dumps(results, ensure_ascii=False, allow_nan=False), encoding="utf-8")
    temp.replace(target)
    for name, data in results.items():
        if data:
            rows = data.get("aircraft", data.get("departures", data.get("flights", [])))
            print(f"{name}: {len(rows)} entri")


if __name__ == "__main__":
    main()
