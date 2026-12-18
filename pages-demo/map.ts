import { ArcLayer, ScatterplotLayer } from '@deck.gl/layers';
import { MapLibreOverlay } from '@deck.gl/maplibre';
import { FlowmapLayer, PickingType } from '@flowmap.gl/layers';
import {
  Map as MapLibreMap,
  NavigationControl,
  AttributionControl,
  LngLatBounds,
} from 'maplibre-gl';
import type { GeoJSONSource, StyleSpecification } from 'maplibre-gl';
import { airports, distanceKm } from './analysis';
import type { Airport, Filters, Flow, summarize } from './analysis';
import 'maplibre-gl/dist/maplibre-gl.css';
import { setWorkerUrl } from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';

setWorkerUrl(workerUrl);

const geometry = (
  lon: number,
  lat: number,
  km: number,
): GeoJSON.FeatureCollection<GeoJSON.Polygon> => {
  const rad = Math.PI / 180;
  const a = lat * rad;
  const d = km / 6371.0088;
  const ring = Array.from({ length: 73 }, (_, i) => {
    const bearing = ((i % 72) * Math.PI) / 36;
    const b = Math.asin(
      Math.sin(a) * Math.cos(d) + Math.cos(a) * Math.sin(d) * Math.cos(bearing),
    );
    return [
      lon +
        Math.atan2(
          Math.sin(bearing) * Math.sin(d) * Math.cos(a),
          Math.cos(d) - Math.sin(a) * Math.sin(b),
        ) /
          rad,
      b / rad,
    ];
  });
  return {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: {},
        geometry: { type: 'Polygon', coordinates: [ring] },
      },
    ],
  };
};
const position = (id: string): [number, number] => [
  airports[id]!.lon,
  airports[id]!.lat,
];
const empty: GeoJSON.FeatureCollection = {
  type: 'FeatureCollection',
  features: [],
};
const fallback: StyleSpecification = {
  version: 8,
  sources: {},
  layers: [
    {
      id: 'background',
      type: 'background',
      paint: { 'background-color': '#e5edf3' },
    },
  ],
};

export function createMap(options: {
  element: HTMLElement;
  message: HTMLElement;
  data: () => ReturnType<typeof summarize>;
  mode: () => 'flow' | 'network' | 'routes';
  filters: () => Filters;
  selectAirport: (id: string) => void;
  describe: (text: string) => void;
}) {
  const map = new MapLibreMap({
    container: options.element,
    style: fallback,
    center: [12, 40],
    zoom: 1.25,
    maxZoom: 15,
    attributionControl: false,
    locale: {
      'Map.Title': 'Peta penerbangan',
      'NavigationControl.ZoomIn': 'Perbesar peta',
      'NavigationControl.ZoomOut': 'Perkecil peta',
      'NavigationControl.ResetBearing': 'Arahkan peta ke utara',
      'AttributionControl.ToggleAttribution': 'Tampilkan atribusi',
    },
  });
  map.addControl(new NavigationControl({ showCompass: false }), 'top-right');
  map.addControl(new AttributionControl({ compact: true }), 'bottom-right');
  const overlay = new MapLibreOverlay({
    interleaved: true,
    layers: [],
    onError: () => {
      options.message.hidden = false;
      options.message.textContent =
        'Lapisan visual tidak dapat digambar. Gunakan tabel dan grafik.';
    },
  });
  map.addControl(overlay);

  let styleReady = false;
  const update = () => {
    if (!styleReady) return;
    const stats = options.data();
    const mode = options.mode();
    const filters = options.filters();
    const airport = airports[filters.airport];
    const range =
      airport && filters.radius
        ? geometry(airport.lon, airport.lat, filters.radius)
        : empty;
    const source = map.getSource<GeoJSONSource>('radius');
    if (source) void source.setData(range);
    else {
      map.addSource('radius', { type: 'geojson', data: range });
      map.addLayer({
        id: 'radius-fill',
        type: 'fill',
        source: 'radius',
        paint: { 'fill-color': '#085a91', 'fill-opacity': 0.13 },
      });
      map.addLayer({
        id: 'radius-line',
        type: 'line',
        source: 'radius',
        paint: { 'line-color': '#085a91', 'line-dasharray': [2, 2] },
      });
    }
    if (!stats.flows.length) {
      overlay.setProps({ layers: [] });
      return;
    }
    const describeFlow = (flow: Flow) =>
      options.describe(
        flow.origin +
          ' → ' +
          flow.dest +
          ' · ' +
          flow.count +
          ' penerbangan · ' +
          Math.round(flow.km).toLocaleString('id-ID') +
          ' km per rute',
      );
    if (mode === 'flow') {
      overlay.setProps({
        layers: [
          new FlowmapLayer<Airport, Flow>({
            id: 'flight-flows',
            data: { locations: stats.locations, flows: stats.flows },
            getLocationId: (entry) => entry.id,
            getLocationName: (entry) => entry.id,
            getLocationLat: (entry) => entry.lat,
            getLocationLon: (entry) => entry.lon,
            getFlowOriginId: (entry) => entry.origin,
            getFlowDestId: (entry) => entry.dest,
            getFlowMagnitude: (entry) => entry.count,
            clusteringEnabled: false,
            pickable: true,
            onClick: ({ object }) => {
              if (!object) return;
              if (object.type === PickingType.LOCATION && airports[object.id]) {
                options.selectAirport(String(object.id));
              } else if (object.type === PickingType.FLOW) {
                const origin = String(object.origin.id);
                const dest = String(object.dest.id);
                if (airports[origin] && airports[dest]) {
                  describeFlow({
                    origin,
                    dest,
                    count: object.count,
                    km: distanceKm(airports[origin], airports[dest]),
                  });
                }
              }
            },
          }),
        ],
      });
      return;
    }
    const degree = new Map(
      stats.hubs.map((hub) => [hub.id, hub.neighbors.size]),
    );
    overlay.setProps({
      layers: [
        new ArcLayer<Flow>({
          id: 'flight-arcs',
          data: stats.flows,
          greatCircle: true,
          getHeight: 0,
          getSourcePosition: (flow) => position(flow.origin),
          getTargetPosition: (flow) => position(flow.dest),
          getWidth: mode === 'network' ? 1 : 2,
          getSourceColor: [17, 87, 134, 155],
          getTargetColor: [10, 120, 127, 185],
          pickable: true,
          onClick: ({ object }) => {
            if (object) describeFlow(object);
          },
        }),
        new ScatterplotLayer<Airport>({
          id: 'flight-airports',
          data: stats.locations,
          getPosition: (airport) => [airport.lon, airport.lat],
          radiusUnits: 'pixels',
          getRadius: (airport) =>
            mode === 'network'
              ? 4 + Math.sqrt(degree.get(airport.id) ?? 0) * 2
              : 5,
          getFillColor: [0, 113, 128],
          stroked: true,
          lineWidthUnits: 'pixels',
          getLineWidth: 2,
          getLineColor: [255, 255, 255],
          pickable: true,
          onClick: ({ object }) => {
            if (object) options.selectAirport(object.id);
          },
        }),
      ],
    });
  };
  const fit = () => {
    const locations = options.data().locations;
    if (!locations.length) return;
    const bounds = new LngLatBounds();
    for (const airport of locations) bounds.extend([airport.lon, airport.lat]);
    map.fitBounds(bounds, { padding: 42, duration: 0, maxZoom: 6 });
  };
  map.on('style.load', () => {
    styleReady = true;
    update();
  });
  map.once('load', () => {
    options.message.hidden = true;
    update();
    fit();
  });
  void fetch('https://tiles.openfreemap.org/styles/positron')
    .then((response) => {
      if (!response.ok) throw Error('basemap');
      return response.json() as Promise<StyleSpecification>;
    })
    .then((style) => {
      styleReady = false;
      map.setStyle(style, { diff: false });
    })
    .catch(() =>
      options.describe(
        'Peta dasar sedang tidak tersedia. Lapisan analisis tetap dapat digunakan.',
      ),
    );
  return {
    update,
    fit,
    focus: (id: string) =>
      map.jumpTo({ center: position(id), zoom: Math.max(3, map.getZoom()) }),
  };
}
