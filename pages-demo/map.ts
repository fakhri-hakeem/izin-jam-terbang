import { ArcLayer, ScatterplotLayer } from '@deck.gl/layers';
import { MapLibreOverlay } from '@deck.gl/maplibre';
import { routeArcAlpha, routeArcWidth } from '../src/lib/map/route-arc-style';
import { PreciseArcEndpointsExtension } from '../src/lib/map/precise-arc-endpoints';
import { GlobeOcclusionExtension } from '../src/lib/map/globe-occlusion';
import {
  Map as MapLibreMap,
  NavigationControl,
  AttributionControl,
  LngLatBounds,
  Popup,
} from 'maplibre-gl';
import type { GeoJSONSource, StyleSpecification } from 'maplibre-gl';
import { airports } from './analysis';
import type { Airport, Filters, Flow, summarize } from './analysis';
import type { officialNetwork } from './indonesia';
import type { AircraftPosition } from './observations';
import 'maplibre-gl/dist/maplibre-gl.css';
import { setWorkerUrl } from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';

setWorkerUrl(workerUrl);

const arcExtensions = [
  new PreciseArcEndpointsExtension(),
  new GlobeOcclusionExtension(),
];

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
  mode: () => 'flow' | 'network' | 'routes' | 'official' | 'adsb';
  official: () => ReturnType<typeof officialNetwork> | undefined;
  aircraft: () => AircraftPosition[];
  filters: () => Filters;
  selectAirport: (id: string) => void;
  describe: (text: string) => void;
  dark: () => boolean;
}) {
  const map = new MapLibreMap({
    container: options.element,
    style: fallback,
    center: [118, -3],
    zoom: 2.15,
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
  const tooltip = new Popup({
    closeButton: false,
    closeOnClick: false,
    offset: 12,
    className: 'route-tooltip',
  });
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
    tooltip.remove();
    const mode = options.mode();
    const official = mode === 'official' ? options.official() : undefined;
    const stats = official ?? options.data();
    const officialLocations = new Map(
      official?.locations.map((airport) => [airport.id, airport]),
    );
    const endpoint = (id: string): [number, number] => {
      const airport = officialLocations.get(id);
      return airport ? [airport.lon, airport.lat] : position(id);
    };
    const filters = options.filters();
    const airport =
      official || mode === 'adsb' ? undefined : airports[filters.airport];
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
    if (mode === 'adsb') {
      overlay.setProps({
        layers: [
          new ScatterplotLayer<AircraftPosition>({
            id: 'adsb-aircraft',
            data: options.aircraft(),
            getPosition: (aircraft) => [aircraft.lon, aircraft.lat],
            radiusUnits: 'pixels',
            getRadius: 5,
            getFillColor: options.dark() ? [255, 206, 100] : [157, 80, 11],
            stroked: true,
            lineWidthUnits: 'pixels',
            getLineWidth: 1.5,
            getLineColor: options.dark() ? [14, 32, 50] : [255, 255, 255],
            pickable: true,
            onHover: ({ object, x, y }) => {
              if (!object) return void tooltip.remove();
              const altitude =
                object.altitude === 'ground'
                  ? 'di darat'
                  : typeof object.altitude === 'number'
                    ? object.altitude.toLocaleString('id-ID') + ' kaki'
                    : 'ketinggian tidak tersedia';
              tooltip
                .setLngLat(map.unproject([x, y]))
                .setText(
                  (object.callsign || object.id) +
                    ' · ' +
                    altitude +
                    ' · posisi ADS-B.lol',
                )
                .addTo(map);
            },
          }),
        ],
      });
      return;
    }
    if (!stats.locations.length) {
      overlay.setProps({ layers: [] });
      return;
    }
    const flowText = (flow: Flow) =>
      official
        ? 'CGK → ' +
          flow.dest +
          ' · ' +
          official.labels.get(flow.dest) +
          ' · rute terdaftar DJPU · estimasi lingkaran besar'
        : flow.origin +
          ' → ' +
          flow.dest +
          ' · ' +
          flow.count +
          ' penerbangan · ' +
          Math.round(flow.km).toLocaleString('id-ID') +
          ' km · estimasi lingkaran besar';
    const degree = new Map(
      stats.hubs.map((hub) => [hub.id, hub.neighbors.size]),
    );
    const dark = options.dark();
    const maxCount = Math.max(1, ...stats.flows.map((flow) => flow.count));
    const endpointDegree = (flow: Flow) =>
      Math.max(degree.get(flow.origin) ?? 1, degree.get(flow.dest) ?? 1);
    const densityScale = (flow: Flow) =>
      1 / Math.max(1, Math.pow(endpointDegree(flow) / 8, 0.19));
    const alpha = (flow: Flow) =>
      Math.round(
        routeArcAlpha(endpointDegree(flow), dark) * densityScale(flow),
      );
    overlay.setProps({
      layers: [
        new ArcLayer<Flow>({
          id: 'flight-arcs',
          data: stats.flows,
          greatCircle: true,
          getHeight: 0,
          numSegments: 128,
          extensions: arcExtensions,
          parameters: { depthCompare: 'always' },
          antialiasing: true,
          widthMinPixels: 0.85,
          getSourcePosition: (flow) => endpoint(flow.origin),
          getTargetPosition: (flow) => endpoint(flow.dest),
          getWidth: (flow) =>
            routeArcWidth(flow.count, maxCount) *
            (mode === 'network' ? 0.8 : 1) *
            densityScale(flow),
          getSourceColor: (flow) =>
            dark ? [111, 194, 250, alpha(flow)] : [17, 87, 134, alpha(flow)],
          getTargetColor: (flow) =>
            mode === 'flow'
              ? dark
                ? [100, 240, 204, alpha(flow)]
                : [10, 120, 127, alpha(flow)]
              : dark
                ? [111, 194, 250, alpha(flow)]
                : [10, 120, 127, alpha(flow)],
          updateTriggers: {
            getWidth: [maxCount, mode, degree],
            getSourceColor: [stats, dark],
            getTargetColor: [stats, dark, mode],
          },
          pickable: true,
          autoHighlight: true,
          highlightColor: dark ? [255, 219, 125, 220] : [173, 77, 0, 190],
          onHover: ({ object, x, y }) => {
            if (object)
              tooltip
                .setLngLat(map.unproject([x, y]))
                .setText(flowText(object))
                .addTo(map);
            else tooltip.remove();
          },
          onClick: ({ object }) => {
            if (object) options.describe(flowText(object));
          },
        }),
        new ScatterplotLayer<Airport>({
          id: 'flight-airports',
          extensions: [new GlobeOcclusionExtension()],
          parameters: { depthCompare: 'always' },
          data: stats.locations,
          getPosition: (airport) => [airport.lon, airport.lat],
          radiusUnits: 'pixels',
          getRadius: (airport) =>
            mode === 'network'
              ? 4 + Math.sqrt(degree.get(airport.id) ?? 0) * 2
              : 5,
          getFillColor: dark ? [98, 223, 207] : [0, 113, 128],
          stroked: true,
          lineWidthUnits: 'pixels',
          getLineWidth: 2,
          getLineColor: dark ? [14, 32, 50] : [255, 255, 255],
          pickable: true,
          onHover: ({ object, x, y }) => {
            if (object)
              tooltip
                .setLngLat(map.unproject([x, y]))
                .setText(object.id + ' · ' + object.name)
                .addTo(map);
            else tooltip.remove();
          },
          onClick: ({ object }) => {
            if (!object) return;
            if (official)
              options.describe(
                object.id + ' · ' + object.name + ' · referensi OurAirports',
              );
            else options.selectAirport(object.id);
          },
        }),
      ],
    });
  };
  const focusIndonesia = () =>
    map.fitBounds(
      [
        [95, -11],
        [141, 7],
      ],
      { padding: 36, duration: 0 },
    );
  const focusTraffic = () =>
    map.fitBounds(
      [
        [105.64, -7.13],
        [107.67, -5.12],
      ],
      { padding: 32, duration: 0 },
    );
  const fit = () => {
    if (options.mode() === 'adsb') return void focusTraffic();
    const locations =
      (options.mode() === 'official'
        ? options.official()?.locations
        : undefined) ?? options.data().locations;
    if (!locations.length) return;
    const bounds = new LngLatBounds();
    for (const airport of locations) bounds.extend([airport.lon, airport.lat]);
    map.fitBounds(bounds, { padding: 42, duration: 0, maxZoom: 6 });
  };
  map.on('style.load', () => {
    styleReady = true;
    delete options.element.dataset.styleLoading;
    update();
  });
  map.once('load', () => {
    options.message.hidden = true;
    update();
    if (options.mode() === 'official')
      map.jumpTo({ center: [118, -3], zoom: 2.15 });
    else fit();
  });
  let themeRequest = 0;
  const changeTheme = () => {
    const request = ++themeRequest;
    const styleName = options.dark() ? 'dark' : 'positron';
    void fetch('https://tiles.openfreemap.org/styles/' + styleName)
      .then((response) => {
        if (!response.ok) throw Error('basemap');
        return response.json() as Promise<StyleSpecification>;
      })
      .then((style) => {
        if (request !== themeRequest) return;
        styleReady = false;
        options.element.dataset.basemap = 'loading';
        map.once('style.load', () => {
          if (request === themeRequest)
            options.element.dataset.basemap = styleName;
        });
        map.setStyle(style, { diff: false });
        map.once('style.load', () => map.setProjection({ type: 'globe' }));
      })
      .catch(() => {
        if (request !== themeRequest) return;
        options.describe(
          'Peta dasar sedang tidak tersedia. Lapisan analisis tetap dapat digunakan.',
        );
      });
  };
  changeTheme();
  return {
    update,
    fit,
    changeTheme,
    focusIndonesia,
    focusTraffic,
    focus: (id: string) =>
      map.jumpTo({ center: position(id), zoom: Math.max(3, map.getZoom()) }),
  };
}
