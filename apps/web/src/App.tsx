import { useEffect, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import {
  fetchCompose, fetchPreview, getHealth, nl2query, searchCatalog,
  type CatalogResult, type Health, type IpeRecipe, type QueryParams,
} from './api';

const OSM_TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const VANTOR_TILES = '/api/tiles?z={z}&x={x}&y={y}';
const INTENT_CHIPS = ['hay neblina', 'quiero ver vegetación', 'máximo detalle'];

export default function App() {
  const mapEl = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const [health, setHealth] = useState<Health | null>(null);
  const [query, setQuery] = useState('imágenes recientes de Cartagena con pocas nubes');
  const [intent, setIntent] = useState('');
  const [params, setParams] = useState<QueryParams | null>(null);
  const [results, setResults] = useState<CatalogResult | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [recipe, setRecipe] = useState<IpeRecipe | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [lastOverlay, setLastOverlay] = useState<{ label: string; source: string } | null>(null);

  // ---- map boot -------------------------------------------------------------
  useEffect(() => {
    let cancelled = false;
    getHealth().then(h => {
      if (cancelled) return;
      setHealth(h);
      const m = new maplibregl.Map({
        container: mapEl.current!,
        center: [-74.1, 4.6],
        zoom: 5.4,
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
      m.on('load', () => {
        m.addSource('footprints', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
        m.addLayer({ id: 'fp-fill', type: 'fill', source: 'footprints', paint: { 'fill-color': '#58a6ff', 'fill-opacity': 0.12 } });
        m.addLayer({ id: 'fp-line', type: 'line', source: 'footprints', paint: { 'line-color': '#58a6ff', 'line-width': 1.5 } });
        m.addLayer({ id: 'fp-sel', type: 'line', source: 'footprints', filter: ['==', ['get', 'id'], ''], paint: { 'line-color': '#f0b72f', 'line-width': 3 } });
      });
      map.current = m;
    });
    return () => { cancelled = true; map.current?.remove(); map.current = null; };
  }, []);

  const setOverlay = (id: string, url: string, bounds: number[]) => {
    const m = map.current!;
    const coords: [[number, number], [number, number], [number, number], [number, number]] = [
      [bounds[0], bounds[3]], [bounds[2], bounds[3]], [bounds[2], bounds[1]], [bounds[0], bounds[1]],
    ];
    if (m.getSource(id)) {
      (m.getSource(id) as maplibregl.ImageSource).updateImage({ url, coordinates: coords });
    } else {
      m.addSource(id, { type: 'image', url, coordinates: coords });
      m.addLayer({ id, type: 'raster', source: id, paint: { 'raster-opacity': 0.9, 'raster-fade-duration': 0 } }, 'fp-fill');
    }
    m.fitBounds([[bounds[0], bounds[1]], [bounds[2], bounds[3]]], { padding: 80, duration: 800 });
  };

  // ---- actions --------------------------------------------------------------
  async function runSearch() {
    setBusy('search'); setResults(null); setSelected(null); setRecipe(null); setLastOverlay(null);
    try {
      const q = await nl2query(query);
      setParams(q);
      const r = await searchCatalog(q);
      setResults(r);
      const src = map.current?.getSource('footprints') as maplibregl.GeoJSONSource | undefined;
      src?.setData({ type: 'FeatureCollection', features: r.features });
      // Frame what came back, not what was asked: when the catalogue fell back
      // to fixtures the footprints are Cartagena strips regardless of the query.
      const union = r.features.reduce<number[] | null>((a, f) => {
        const b = f.properties.bbox;
        return b?.length === 4
          ? [Math.min(a![0], b[0]), Math.min(a![1], b[1]), Math.max(a![2], b[2]), Math.max(a![3], b[3])]
          : a;
      }, null);
      const [minLon, minLat, maxLon, maxLat] = (union ?? q.bbox.split(',')).map(Number);
      map.current?.fitBounds([[minLon, minLat], [maxLon, maxLat]], { padding: 60, duration: 800 });
    } finally { setBusy(null); }
  }

  function selectItem(id: string) {
    setSelected(id);
    map.current?.setFilter('fp-sel', ['==', ['get', 'id'], id]);
    const f = results?.features.find(x => x.properties.id === id);
    const bb = f?.properties.bbox;
    if (bb?.length === 4) map.current?.fitBounds([[bb[0], bb[1]], [bb[2], bb[3]]], { padding: 100, duration: 600 });
  }

  async function runPreview() {
    if (!selected) return;
    setBusy('preview');
    try {
      const o = await fetchPreview(selected);
      setOverlay('preview', o.url, o.bounds);
      setLastOverlay({ label: 'La vista previa', source: o.source });
    } finally { setBusy(null); }
  }

  async function runCompose(text: string) {
    if (!selected || !text.trim()) return;
    setBusy('compose');
    try {
      const o = await fetchCompose(selected, text);
      setRecipe(o.recipe);
      setOverlay('compose', o.url, o.bounds);
      setLastOverlay({ label: 'La composición', source: o.source });
    } finally { setBusy(null); }
  }

  // ---- render ---------------------------------------------------------------
  return (
    <div className="layout">
      <aside className="panel">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <h1>Mirador</h1>
          <span className={`badge ${health?.mode === 'live' ? 'live' : 'fixtures'}`}>
            {health ? (health.mode === 'live' ? 'En vivo · Vantor' : 'Modo fixtures') : '…'}
          </span>
        </div>
        <p className="note">Lenguaje natural → Discovery STAC → procesamiento IPE. La API key nunca sale del servidor.</p>

        <h2>1 · Descubrir</h2>
        <div className="row">
          <input type="text" value={query} onChange={e => setQuery(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && runSearch()} placeholder="imágenes recientes de Cartagena con pocas nubes" />
          <button onClick={runSearch} disabled={busy === 'search'}>{busy === 'search' ? '…' : 'Buscar'}</button>
        </div>
        {params && (
          <p className="note">
            → {params.place} · {params.from} → {params.to} · nubosidad ≤ {params.maxCloudCover}%
            {' '}<em>({params.source === 'llm' ? 'interpretado por el modelo' : 'parser determinista'})</em>
          </p>
        )}

        {results && (
          <>
            <h2>2 · Seleccionar — {results.features.length} candidatos {results.source === 'fixture' && <span className="badge fixtures">fixture</span>}</h2>
            {results.features.map(f => {
              const p = f.properties;
              return (
                <div key={p.id} className={`card ${selected === p.id ? 'selected' : ''}`} onClick={() => selectItem(p.id)}>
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
              <button className="secondary" onClick={runPreview} disabled={busy === 'preview'}>
                {busy === 'preview' ? '…' : 'Vista previa (browse)'}
              </button>
            </div>
            <div className="row">
              <input type="text" value={intent} onChange={e => setIntent(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && runCompose(intent)} placeholder="¿qué quieres resaltar? p. ej. hay neblina" />
              <button onClick={() => runCompose(intent)} disabled={busy === 'compose'}>{busy === 'compose' ? '…' : 'Componer'}</button>
            </div>
            <div className="chips">
              {INTENT_CHIPS.map(c => <button key={c} onClick={() => { setIntent(c); runCompose(c); }}>{c}</button>)}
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
        <div className="footer">
          <a href="https://co.linkedin.com/in/jofre-manchola" target="_blank" rel="noopener">Jofre Manchola · LinkedIn</a>
        </div>
      </aside>
      <div id="map" ref={mapEl} />
    </div>
  );
}
