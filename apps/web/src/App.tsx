import { useCallback, useEffect, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import {
  fetchCompose, fetchPreview, getHealth, nl2query, searchCatalog,
  type CatalogResult, type Health, type IpeRecipe, type QueryParams,
} from './api';

const OSM_TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const VANTOR_TILES = '/api/tiles?z={z}&x={x}&y={y}';
const INTENT_CHIPS = ['hay neblina', 'quiero ver vegetación', 'máximo detalle'];
const DEFAULT_QUERY = 'imágenes recientes de Cartagena con pocas nubes';

type MapMode = 'none' | 'draw' | 'measure';

interface OverlayState {
  id: string;
  label: string;
  opacity: number;
}

interface UrlState {
  query: string;
  hasQuery: boolean;
  selected: string;
  intent: string;
  appliedIntent: string;
  lat: string | null;
  lng: string | null;
  zoom: string | null;
  overlays: string[];
  baseOpacity: number;
  footprintsOpacity: number;
  overlayOpacities: Record<string, number>;
}

function haversineKm(a: [number, number], b: [number, number]): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b[1] - a[1]);
  const dLon = toRad(b[0] - a[0]);
  const lat1 = toRad(a[1]);
  const lat2 = toRad(b[1]);
  const sinDLat2 = Math.sin(dLat / 2);
  const sinDLon2 = Math.sin(dLon / 2);
  const h = sinDLat2 * sinDLat2 + Math.cos(lat1) * Math.cos(lat2) * sinDLon2 * sinDLon2;
  const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  return R * c;
}

function downloadJson(data: unknown, filename: string) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/geo+json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function readUrlParams(): UrlState {
  const p = new URLSearchParams(window.location.search);
  const overlays = p.get('ov')?.split(',').filter(Boolean) ?? [];
  const overlayOpacities = overlays.reduce<Record<string, number>>((acc, id) => {
    const v = p.get(`op_${id}`);
    if (v !== null) acc[id] = Number(v);
    return acc;
  }, {});
  return {
    query: p.has('q') ? (p.get('q') ?? '') : DEFAULT_QUERY,
    hasQuery: p.has('q'),
    selected: p.get('sel') ?? '',
    intent: p.get('intent') ?? '',
    appliedIntent: p.get('applied') ?? '',
    lat: p.get('lat'),
    lng: p.get('lng'),
    zoom: p.get('zoom'),
    overlays,
    baseOpacity: p.has('bo') ? Number(p.get('bo')) : 1,
    footprintsOpacity: p.has('fo') ? Number(p.get('fo')) : 1,
    overlayOpacities,
  };
}

function writeUrlParams(state: {
  query: string;
  selected: string | null;
  intent: string;
  appliedIntent: string;
  lat: number;
  lng: number;
  zoom: number;
  baseOpacity: number;
  footprintsOpacity: number;
  overlays: { id: string; opacity: number }[];
}) {
  const p = new URLSearchParams();
  p.set('q', state.query);
  if (state.selected) p.set('sel', state.selected);
  if (state.intent) p.set('intent', state.intent);
  if (state.appliedIntent) p.set('applied', state.appliedIntent);
  p.set('lat', String(state.lat));
  p.set('lng', String(state.lng));
  p.set('zoom', String(state.zoom));
  p.set('bo', String(state.baseOpacity));
  p.set('fo', String(state.footprintsOpacity));
  if (state.overlays.length) p.set('ov', state.overlays.map(o => o.id).join(','));
  state.overlays.forEach(o => p.set(`op_${o.id}`, String(o.opacity)));
  const qs = p.toString();
  const path = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
  window.history.replaceState({}, '', path);
}

export default function App() {
  const mapEl = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const queryInputRef = useRef<HTMLInputElement>(null);
  const resultCardRefs = useRef<(HTMLDivElement | null)[]>([]);

  const [health, setHealth] = useState<Health | null>(null);
  const [query, setQuery] = useState(DEFAULT_QUERY);
  const [intent, setIntent] = useState('');
  const [appliedIntent, setAppliedIntent] = useState('');
  const [params, setParams] = useState<QueryParams | null>(null);
  const [results, setResults] = useState<CatalogResult | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [recipe, setRecipe] = useState<IpeRecipe | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [lastOverlay, setLastOverlay] = useState<{ label: string; source: string } | null>(null);

  const [mode, setMode] = useState<MapMode>('none');
  const [aoiPoints, setAoiPoints] = useState<[number, number][]>([]);
  const [aoiClosed, setAoiClosed] = useState(false);
  const [measurePoints, setMeasurePoints] = useState<[number, number][]>([]);
  const [measureDistance, setMeasureDistance] = useState(0);
  const [baseOpacity, setBaseOpacity] = useState(1);
  const [footprintsOpacity, setFootprintsOpacity] = useState(1);
  const [overlays, setOverlays] = useState<OverlayState[]>([]);
  const restoringRef = useRef(false);
  const urlOverlayOpacitiesRef = useRef<Record<string, number>>({});
  const overlayRequestGen = useRef(0);

  const stateRef = useRef({
    query, selected, intent, appliedIntent, overlays, baseOpacity, footprintsOpacity, mode, aoiPoints, aoiClosed, measurePoints, measureDistance,
  });
  useEffect(() => {
    stateRef.current = {
      query, selected, intent, appliedIntent, overlays, baseOpacity, footprintsOpacity, mode, aoiPoints, aoiClosed, measurePoints, measureDistance,
    };
  }, [query, selected, intent, appliedIntent, overlays, baseOpacity, footprintsOpacity, mode, aoiPoints, aoiClosed, measurePoints, measureDistance]);

  const applyOverlayOrder = useCallback((order: string[]) => {
    const m = map.current;
    if (!m) return;
    for (let i = order.length - 1; i >= 0; i--) {
      const id = order[i];
      if (!m.getLayer(id)) continue;
      let beforeId: string | undefined;
      for (let j = i + 1; j < order.length; j++) {
        if (m.getLayer(order[j])) {
          beforeId = order[j];
          break;
        }
      }
      m.moveLayer(id, beforeId);
    }
  }, []);

  const updateAoiSource = useCallback(() => {
    const m = map.current;
    const src = m?.getSource('aoi') as maplibregl.GeoJSONSource | undefined;
    if (!src) return;
    if (aoiPoints.length < 2) {
      src.setData({ type: 'FeatureCollection', features: [] });
      return;
    }
    if (aoiClosed && aoiPoints.length >= 3) {
      const ring = [...aoiPoints, aoiPoints[0]];
      src.setData({
        type: 'FeatureCollection',
        features: [{ type: 'Feature', geometry: { type: 'Polygon', coordinates: [ring] }, properties: {} }],
      });
    } else {
      src.setData({
        type: 'FeatureCollection',
        features: [{
          type: 'Feature',
          geometry: { type: 'LineString', coordinates: aoiPoints },
          properties: {},
        }],
      });
    }
  }, [aoiPoints, aoiClosed]);

  const updateMeasureSource = useCallback(() => {
    const m = map.current;
    const src = m?.getSource('measure') as maplibregl.GeoJSONSource | undefined;
    if (!src) return;
    const features: GeoJSON.Feature[] = [];
    if (measurePoints.length >= 2) {
      features.push({
        type: 'Feature',
        geometry: { type: 'LineString', coordinates: measurePoints },
        properties: {},
      });
    }
    measurePoints.forEach(point => {
      features.push({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: point },
        properties: {},
      });
    });
    src.setData({ type: 'FeatureCollection', features });
  }, [measurePoints]);

  useEffect(() => { updateAoiSource(); }, [updateAoiSource]);
  useEffect(() => { updateMeasureSource(); }, [updateMeasureSource]);

  const setOverlay = useCallback((id: string, url: string, bounds: number[], label: string) => {
    const m = map.current!;
    const coords: [[number, number], [number, number], [number, number], [number, number]] = [
      [bounds[0], bounds[3]], [bounds[2], bounds[3]], [bounds[2], bounds[1]], [bounds[0], bounds[1]],
    ];
    const opacity = urlOverlayOpacitiesRef.current[id] ?? 0.9;
    if (m.getSource(id)) {
      (m.getSource(id) as maplibregl.ImageSource).updateImage({ url, coordinates: coords });
      m.setPaintProperty(id, 'raster-opacity', opacity);
    } else {
      m.addSource(id, { type: 'image', url, coordinates: coords });
      m.addLayer({ id, type: 'raster', source: id, paint: { 'raster-opacity': opacity, 'raster-fade-duration': 0 } });
    }
    setOverlays(prev => {
      const exists = prev.find(o => o.id === id);
      const next = exists
        ? prev.map(o => (o.id === id ? { ...o, label, opacity } : o))
        : [...prev, { id, label, opacity }];
      applyOverlayOrder(next.map(o => o.id));
      return next;
    });
    if (!restoringRef.current) {
      m.fitBounds([[bounds[0], bounds[1]], [bounds[2], bounds[3]]], { padding: 80, duration: 800 });
    }
  }, [applyOverlayOrder]);

  const runSearch = useCallback(async (overrideQuery?: string): Promise<CatalogResult | null> => {
    const text = overrideQuery ?? query;
    overlayRequestGen.current += 1;
    setBusy('search');
    setResults(null);
    setSelected(null);
    setRecipe(null);
    setLastOverlay(null);
    setAppliedIntent('');
    removeOverlayLayer('preview');
    removeOverlayLayer('compose');
    try {
      const q = await nl2query(text);
      setParams(q);
      const r = await searchCatalog(q);
      setResults(r);
      const src = map.current?.getSource('footprints') as maplibregl.GeoJSONSource | undefined;
      src?.setData({ type: 'FeatureCollection', features: r.features });
      const union = r.features.reduce<number[] | null>((a, f) => {
        const b = f.properties.bbox;
        if (!b || b.length !== 4) return a;
        if (!a) return [...b];
        return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])];
      }, null);
      if (!restoringRef.current) {
        const [minLon, minLat, maxLon, maxLat] = (union ?? q.bbox.split(',')).map(Number);
        map.current?.fitBounds([[minLon, minLat], [maxLon, maxLat]], { padding: 60, duration: 800 });
      }
      return r;
    } finally {
      setBusy(null);
    }
  }, [query]);

  function selectItem(id: string, resultSet?: CatalogResult) {
    overlayRequestGen.current += 1;
    setSelected(id);
    setAppliedIntent('');
    removeOverlayLayer('preview');
    removeOverlayLayer('compose');
    setRecipe(null);
    setLastOverlay(null);
    map.current?.setFilter('fp-sel', ['==', ['get', 'id'], id]);
    const f = (resultSet ?? results)?.features.find(x => x.properties.id === id);
    const bb = f?.properties.bbox;
    if (bb?.length === 4 && !restoringRef.current) {
      map.current?.fitBounds([[bb[0], bb[1]], [bb[2], bb[3]]], { padding: 100, duration: 600 });
    }
  }

  async function runPreview(item?: string) {
    const id = item ?? selected;
    if (!id) return;
    const requestGen = ++overlayRequestGen.current;
    setBusy('preview');
    try {
      const o = await fetchPreview(id);
      if (requestGen !== overlayRequestGen.current) return;
      setOverlay('preview', o.url, o.bounds, 'Vista previa');
      setLastOverlay({ label: 'La vista previa', source: o.source });
    } finally {
      setBusy(null);
    }
  }

  async function runCompose(item?: string, text?: string) {
    const id = item ?? selected;
    const t = text ?? intent;
    if (!id || !t.trim()) return;
    const requestGen = ++overlayRequestGen.current;
    setBusy('compose');
    try {
      const o = await fetchCompose(id, t);
      if (requestGen !== overlayRequestGen.current) return;
      setRecipe(o.recipe);
      setAppliedIntent(t);
      setOverlay('compose', o.url, o.bounds, 'Composición');
      setLastOverlay({ label: 'La composición', source: o.source });
    } finally {
      setBusy(null);
    }
  }

  function removeOverlayLayer(id: string) {
    const m = map.current;
    if (!m) return;
    if (m.getLayer(id)) m.removeLayer(id);
    if (m.getSource(id)) m.removeSource(id);
    setOverlays(prev => prev.filter(o => o.id !== id));
  }

  function setLayerOpacity(id: string, opacity: number) {
    const m = map.current;
    if (!m) return;
    if (id === 'basemap') {
      m.setPaintProperty('basemap', 'raster-opacity', opacity);
      setBaseOpacity(opacity);
    } else if (id === 'footprints') {
      m.setPaintProperty('fp-fill', 'fill-opacity', opacity);
      m.setPaintProperty('fp-line', 'line-opacity', opacity);
      m.setPaintProperty('fp-sel', 'line-opacity', opacity);
      setFootprintsOpacity(opacity);
    } else {
      m.setPaintProperty(id, 'raster-opacity', opacity);
      setOverlays(prev => prev.map(o => (o.id === id ? { ...o, opacity } : o)));
    }
  }

  function moveOverlay(id: string, direction: 'up' | 'down') {
    setOverlays(prev => {
      const idx = prev.findIndex(o => o.id === id);
      if (idx < 0) return prev;
      if (direction === 'up' && idx === prev.length - 1) return prev;
      if (direction === 'down' && idx === 0) return prev;
      const swap = direction === 'up' ? idx + 1 : idx - 1;
      const next = [...prev];
      [next[idx], next[swap]] = [next[swap], next[idx]];
      applyOverlayOrder(next.map(o => o.id));
      return next;
    });
  }

  function exportMetadata() {
    if (!results || results.features.length === 0) {
      alert('No hay resultados para exportar.');
      return;
    }
    downloadJson(results, 'mirador-results.geojson');
  }

  function updatePermalink() {
    if (restoringRef.current) return;
    const m = map.current;
    if (!m) return;
    const c = m.getCenter();
    writeUrlParams({
      query: stateRef.current.query,
      selected: stateRef.current.selected,
      intent: stateRef.current.intent,
      appliedIntent: stateRef.current.appliedIntent,
      lat: c.lat,
      lng: c.lng,
      zoom: m.getZoom(),
      baseOpacity: stateRef.current.baseOpacity,
      footprintsOpacity: stateRef.current.footprintsOpacity,
      overlays: stateRef.current.overlays,
    });
  }

  useEffect(() => {
    let cancelled = false;
    const url = readUrlParams();
    urlOverlayOpacitiesRef.current = url.overlayOpacities;
    setQuery(url.query);
    if (url.intent) setIntent(url.intent);
    if (url.appliedIntent) setAppliedIntent(url.appliedIntent);
    if (url.selected) setSelected(url.selected);
    setBaseOpacity(url.baseOpacity);
    setFootprintsOpacity(url.footprintsOpacity);

    getHealth().then(h => {
      if (cancelled) return;
      setHealth(h);
      const lat = url.lat ? Number(url.lat) : 4.6;
      const lng = url.lng ? Number(url.lng) : -74.1;
      const zoom = url.zoom ? Number(url.zoom) : 5.4;
      const m = new maplibregl.Map({
        container: mapEl.current!,
        center: [lng, lat],
        zoom,
        style: {
          version: 8,
          sources: {
            basemap: {
              type: 'raster',
              tiles: [h.vantor ? VANTOR_TILES : OSM_TILES],
              tileSize: 256,
              attribution: h.vantor ? 'Vantor Vivid Mosaic 30cm' : '© OpenStreetMap contributors',
            },
          },
          layers: [{ id: 'basemap', type: 'raster', source: 'basemap' }],
        },
      });

      const handleClick = (e: maplibregl.MapMouseEvent) => {
        const { mode: currentMode, aoiClosed: closed } = stateRef.current;
        if (currentMode === 'draw' && !closed) {
          const point: [number, number] = [e.lngLat.lng, e.lngLat.lat];
          setAoiPoints(prev => [...prev, point]);
        } else if (currentMode === 'measure') {
          const point: [number, number] = [e.lngLat.lng, e.lngLat.lat];
          setMeasurePoints(prev => {
            const next = [...prev, point];
            let d = 0;
            for (let i = 1; i < next.length; i++) {
              d += haversineKm(next[i - 1], next[i]);
            }
            setMeasureDistance(d);
            return next;
          });
        }
      };

      const handleDblClick = (e: maplibregl.MapMouseEvent) => {
        const { mode: currentMode, aoiClosed: closed, aoiPoints: points } = stateRef.current;
        if (currentMode === 'draw' && !closed && points.length > 2) {
          e.preventDefault();
          setAoiPoints(prev => (prev.length > 0 ? prev.slice(0, -1) : prev));
          setAoiClosed(true);
          setMode('none');
        }
      };

      m.on('load', () => {
        m.addSource('footprints', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
        m.addLayer({ id: 'fp-fill', type: 'fill', source: 'footprints', paint: { 'fill-color': '#58a6ff', 'fill-opacity': 0.12 } });
        m.addLayer({ id: 'fp-line', type: 'line', source: 'footprints', paint: { 'line-color': '#58a6ff', 'line-width': 1.5 } });
        m.addLayer({ id: 'fp-sel', type: 'line', source: 'footprints', filter: ['==', ['get', 'id'], ''], paint: { 'line-color': '#f0b72f', 'line-width': 3 } });
        m.addSource('aoi', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
        m.addLayer({ id: 'aoi-fill', type: 'fill', source: 'aoi', paint: { 'fill-color': '#f0883e', 'fill-opacity': 0.2 } });
        m.addLayer({ id: 'aoi-line', type: 'line', source: 'aoi', paint: { 'line-color': '#f0883e', 'line-width': 2 } });
        m.addSource('measure', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
        m.addLayer({ id: 'measure-line', type: 'line', source: 'measure', paint: { 'line-color': '#3fb950', 'line-width': 2, 'line-dasharray': [2, 2] } });
        m.addLayer({ id: 'measure-points', type: 'circle', source: 'measure', paint: { 'circle-radius': 4, 'circle-color': '#3fb950' } });

        m.setPaintProperty('basemap', 'raster-opacity', url.baseOpacity);
        m.setPaintProperty('fp-fill', 'fill-opacity', url.footprintsOpacity);
        m.setPaintProperty('fp-line', 'line-opacity', url.footprintsOpacity);
        m.setPaintProperty('fp-sel', 'line-opacity', url.footprintsOpacity);

        if (url.hasQuery) {
          restoringRef.current = true;
          (async () => {
            try {
              const r = await runSearch(url.query);
              if (r && url.selected) {
                selectItem(url.selected, r);
                const restorations: Promise<void>[] = [];
                if (url.overlays.includes('preview')) {
                  restorations.push(runPreview(url.selected).catch(() => undefined));
                }
                if (url.overlays.includes('compose') && url.appliedIntent) {
                  restorations.push(runCompose(url.selected, url.appliedIntent).catch(() => undefined));
                }
                await Promise.all(restorations);
                if (url.overlays.length) {
                  const existing = new Set(url.overlays.filter(id => m.getLayer(id)));
                  setOverlays(prev => {
                    const ordered = url.overlays
                      .filter(id => existing.has(id))
                      .map(id => prev.find(o => o.id === id))
                      .filter((o): o is OverlayState => Boolean(o));
                    const rest = prev.filter(o => !existing.has(o.id));
                    const next = [...ordered, ...rest];
                    applyOverlayOrder(next.map(o => o.id));
                    return next;
                  });
                }
              }
            } finally {
              restoringRef.current = false;
              if (url.lng && url.lat && url.zoom) {
                m.jumpTo({ center: [Number(url.lng), Number(url.lat)], zoom: Number(url.zoom) });
              }
            }
          })();
        }
      });

      m.on('click', handleClick);
      m.on('dblclick', handleDblClick);
      m.on('moveend', updatePermalink);
      map.current = m;
    });
    return () => { cancelled = true; map.current?.remove(); map.current = null; };
  }, []);

  useEffect(() => {
    const m = map.current;
    if (!m) return;
    if (mode === 'draw') {
      m.doubleClickZoom.disable();
      m.getCanvas().style.cursor = 'crosshair';
    } else if (mode === 'measure') {
      m.doubleClickZoom.enable();
      m.getCanvas().style.cursor = 'crosshair';
    } else {
      m.doubleClickZoom.enable();
      m.getCanvas().style.cursor = '';
    }
  }, [mode]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement;
      const typing = target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable;
      const interactive = target.tagName === 'BUTTON' || target.tagName === 'A';
      if (e.key === '/' && !typing) {
        e.preventDefault();
        queryInputRef.current?.focus();
      } else if (e.key === 'Escape') {
        setMode('none');
      } else if (e.key === 'Enter' && !typing && !interactive) {
        void runSearch();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [runSearch]);

  useEffect(() => { updatePermalink(); }, [query, selected, intent, appliedIntent, overlays, baseOpacity, footprintsOpacity]);

  function toggleMode(next: MapMode) {
    setMode(prev => (prev === next ? 'none' : next));
  }

  function closeAoi() {
    if (aoiPoints.length >= 3) {
      setAoiClosed(true);
      setMode('none');
    }
  }

  function clearAoi() {
    setAoiPoints([]);
    setAoiClosed(false);
    setMode('none');
  }

  function clearMeasure() {
    setMeasurePoints([]);
    setMeasureDistance(0);
  }

  function focusResultCard(index: number) {
    resultCardRefs.current[index]?.focus();
  }

  return (
    <div className="layout">
      <a href="#map" className="skip-link">Saltar al mapa</a>
      <aside className="panel" aria-label="Panel de control">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <h1>Mirador</h1>
          <span className={`badge ${health?.mode === 'live' ? 'live' : 'fixtures'}`}>
            {health ? (health.mode === 'live' ? 'En vivo · Vantor' : 'Modo fixtures') : '…'}
          </span>
        </div>
        <p className="note">Lenguaje natural → Discovery STAC → procesamiento IPE. La API key nunca sale del servidor.</p>
        <p className="note">Atajos: <kbd>/</kbd> enfocar búsqueda, <kbd>Enter</kbd> ejecutar, <kbd>Esc</kbd> salir del modo, <kbd>↑</kbd><kbd>↓</kbd> entre resultados.</p>

        <h2>1 · Descubrir</h2>
        <div className="row">
          <input
            ref={queryInputRef}
            type="text"
            value={query}
            onChange={e => setQuery(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && runSearch()}
            placeholder="imágenes recientes de Cartagena con pocas nubes"
            aria-label="Consulta en lenguaje natural"
          />
          <button onClick={() => runSearch()} disabled={busy === 'search'} aria-label="Buscar">
            {busy === 'search' ? '…' : 'Buscar'}
          </button>
        </div>
        {params && (
          <p className="note">
            → {params.place} · {params.from} → {params.to} · nubosidad ≤ {params.maxCloudCover}%
            {' '}<em>({params.source === 'llm' ? 'interpretado por el modelo' : 'parser determinista'})</em>
          </p>
        )}

        <div className="row">
          <button onClick={exportMetadata} className="secondary" aria-label="Exportar resultados como GeoJSON">Exportar GeoJSON</button>
          {!results && <span className="note">No hay resultados para exportar.</span>}
        </div>

        {results && (
          <>
            <h2>2 · Seleccionar — {results.features.length} candidatos {results.source === 'fixture' && <span className="badge fixtures">fixture</span>}</h2>
            {results.features.map((f, i) => {
              const p = f.properties;
              return (
                <div
                  key={p.id}
                  ref={el => { resultCardRefs.current[i] = el; }}
                  tabIndex={0}
                  className={`card ${selected === p.id ? 'selected' : ''}`}
                  onClick={() => selectItem(p.id)}
                  onKeyDown={e => {
                    if (e.key === 'Enter') { e.stopPropagation(); selectItem(p.id); }
                    else if (e.key === 'ArrowDown') { e.preventDefault(); e.stopPropagation(); focusResultCard(i + 1); }
                    else if (e.key === 'ArrowUp') { e.preventDefault(); e.stopPropagation(); focusResultCard(i - 1); }
                  }}
                  aria-label={`${p.platform} ${p.datetime.slice(0, 10)}`}
                >
                  <div className="title">{p.platform} · {p.datetime.slice(0, 10)}</div>
                  <div className="meta">
                    nubosidad en el área: {p.areaCloudCover?.toFixed(0) ?? '?'}% (franja: {p.cloudCover?.toFixed(0) ?? '?'}%)<br />
                    gsd {p.gsd?.toFixed(2) ?? '?'} m · off-nadir {p.offNadir?.toFixed(0) ?? '?'}° · {p.id}
                  </div>
                </div>
              );
            })}
          </>
        )}

        {selected && (
          <>
            <h2>3 · Procesar</h2>
            <div className="row">
              <button className="secondary" onClick={() => runPreview()} disabled={busy === 'preview'} aria-label="Vista previa browse">
                {busy === 'preview' ? '…' : 'Vista previa (browse)'}
              </button>
            </div>
            <div className="row">
              <input
                type="text"
                value={intent}
                onChange={e => setIntent(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && runCompose()}
                placeholder="¿qué quieres resaltar? p. ej. hay neblina"
                aria-label="Intención de procesamiento"
              />
              <button onClick={() => runCompose()} disabled={busy === 'compose'} aria-label="Componer">{busy === 'compose' ? '…' : 'Componer'}</button>
            </div>
            <div className="chips">
              {INTENT_CHIPS.map(c => <button key={c} onClick={() => { setIntent(c); runCompose(undefined, c); }} aria-label={`Sugerencia: ${c}`}>{c}</button>)}
            </div>
            {lastOverlay?.source === 'fixture' && (
              <p className="note"><span className="badge fixtures">fixture</span> {lastOverlay.label} vino del
                respaldo grabado (Cartagena): la llamada en vivo falló o no hay key.</p>
            )}
            {recipe && (
              <div className="recipe">
                Receta IPE ({recipe.source === 'llm' ? 'modelo' : 'parser'}): {recipe.note}<br />
                <code>{[recipe.bands && `bands=${recipe.bands}`, recipe.acomp && 'acomp', recipe.hd && 'hd', recipe.dra && 'dra'].filter(Boolean).join(' · ')}</code>
              </div>
            )}
          </>
        )}

        <h2>4 · Herramientas del mapa</h2>
        <div className="row tools">
          <button
            className={mode === 'draw' ? '' : 'secondary'}
            onClick={() => toggleMode('draw')}
            aria-label={mode === 'draw' ? 'Dejar de dibujar AOI' : 'Dibujar AOI'}
            aria-pressed={mode === 'draw'}
          >
            {mode === 'draw' ? 'Dibujando AOI' : 'Dibujar AOI'}
          </button>
          {aoiPoints.length > 0 && (
            <>
              <button className="secondary" onClick={closeAoi} disabled={aoiClosed} aria-label="Cerrar polígono">Cerrar</button>
              <button className="secondary" onClick={clearAoi} aria-label="Borrar AOI">Borrar</button>
            </>
          )}
          <button
            className={mode === 'measure' ? '' : 'secondary'}
            onClick={() => toggleMode('measure')}
            aria-label={mode === 'measure' ? 'Dejar de medir' : 'Medir distancia'}
            aria-pressed={mode === 'measure'}
          >
            {mode === 'measure' ? 'Midiendo' : 'Medir'}
          </button>
          {measurePoints.length > 0 && (
            <button className="secondary" onClick={clearMeasure} aria-label="Limpiar medición">Limpiar</button>
          )}
        </div>
        {mode === 'draw' && (
          <p className="note">Clics en el mapa para los vértices. Doble clic o Cerrar para terminar.</p>
        )}
        {mode === 'measure' && (
          <p className="note">Distancia: <strong>{measureDistance.toFixed(2)} km</strong></p>
        )}

        <h2>5 · Capas</h2>
        <div className="layer-row">
          <span>Mapa base</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={baseOpacity}
            onChange={e => setLayerOpacity('basemap', Number(e.target.value))}
            aria-label="Opacidad del mapa base"
          />
        </div>
        <div className="layer-row">
          <span>Huellas</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={footprintsOpacity}
            onChange={e => setLayerOpacity('footprints', Number(e.target.value))}
            aria-label="Opacidad de huellas"
          />
        </div>
        {overlays.map((o, i) => (
          <div key={o.id} className="layer-row overlay-row">
            <span>{o.label}</span>
            <div className="row">
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={o.opacity}
                onChange={e => setLayerOpacity(o.id, Number(e.target.value))}
                aria-label={`Opacidad de ${o.label}`}
              />
              <button
                className="secondary"
                onClick={() => moveOverlay(o.id, 'up')}
                disabled={i === overlays.length - 1}
                aria-label={`Subir ${o.label}`}
              >↑</button>
              <button
                className="secondary"
                onClick={() => moveOverlay(o.id, 'down')}
                disabled={i === 0}
                aria-label={`Bajar ${o.label}`}
              >↓</button>
            </div>
          </div>
        ))}
        {overlays.length === 0 && <p className="note">No hay capas superpuestas activas.</p>}

        <div className="footer">
          <a href="https://co.linkedin.com/in/jofre-manchola" target="_blank" rel="noopener">Jofre Manchola · LinkedIn</a>
        </div>
      </aside>
      <div id="map" ref={mapEl} role="application" aria-label="Mapa" tabIndex={0} />
      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">{busy ? `Cargando: ${busy}` : ''}</div>
    </div>
  );
}
