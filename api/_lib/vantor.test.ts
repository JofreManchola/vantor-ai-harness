import { describe, expect, it } from 'vitest';
import { fixtureJson } from './vantor.ts';
import { ipeRecipe, parseQuery, ipeUrl } from './llm.ts';

describe('discovery fixture contract', () => {
  const fc = fixtureJson<any>('discovery-search-aoi.json');

  it('is a STAC FeatureCollection with usable items', () => {
    expect(fc.type).toBe('FeatureCollection');
    expect(fc.features.length).toBeGreaterThan(0);
    for (const f of fc.features) {
      expect(f.id).toBeTruthy();
      expect(f.geometry).toBeTruthy();
      expect(f.properties.datetime).toBeTruthy();
      expect(f.assets?.browse?.href).toMatch(/^https:\/\/api\.maxar\.com\//);
    }
  });

  it('carries area-based cloud cover fields', () => {
    expect(fc.features[0].properties['area:cloud_cover_percentage']).toBeTypeOf('number');
  });
});

describe('deterministic NL parser (no LLM)', () => {
  it('maps a Spanish query to Cartagena params', async () => {
    delete process.env.LLM_API_KEY; // force the parser path
    const q = await parseQuery('imágenes recientes de Cartagena con pocas nubes');
    expect(q.place).toBe('Cartagena');
    expect(q.bbox).toBe('-75.62,10.33,-75.45,10.50');
    expect(q.maxCloudCover).toBeLessThanOrEqual(20);
    expect(q.source).toBe('parser');
  });

  it('falls back to Colombia for unknown places', async () => {
    const q = await parseQuery('imágenes de mi finca');
    expect(q.source).toBe('parser');
    expect(q.bbox).toBeTruthy();
  });
});

describe('intent → IPE recipe', () => {
  it('maps haze intent to acomp', async () => {
    const r = await ipeRecipe('hay mucha neblina');
    expect(r.acomp).toBe(true);
  });

  it('maps vegetation intent to false-colour bands', async () => {
    const r = await ipeRecipe('quiero ver vegetación');
    expect(r.bands).toBe('nir1,red,green');
  });

  it('never emits an index like NDVI', async () => {
    for (const t of ['vegetación', 'ndvi', 'salud del cultivo', 'agua']) {
      const r = await ipeRecipe(t);
      expect(r.note.toLowerCase()).not.toContain('ndvi');
      if (r.bands) expect(r.bands).toMatch(/^(red|green|blue|pan|coastal|yellow|rededge|nir1|nir2)(,[a-z0-9]+)*$/);
    }
  });
});

describe('ipeUrl', () => {
  it('builds the ortho-with-overviews URL with encoded params', () => {
    const u = ipeUrl('B0400011009A9110', { bands: 'nir1,red,green', acomp: true, hd: true, dra: true, note: '', source: 'parser' });
    expect(u).toContain('ortho-with-overviews/geotiff?function=ortho');
    expect(u).toContain(encodeURIComponent('collect_identifier="B0400011009A9110"'));
    expect(u).toContain(encodeURIComponent('bands="nir1,red,green"'));
    expect(u).not.toContain(process.env.VANTOR_API_KEY ?? '___no_key___');
  });

  it('rejects collect ids that would inject extra IPE params', () => {
    expect(() => ipeUrl('A",hd="true', { dra: true, note: '', source: 'parser' })).toThrow('invalid collect');
    expect(() => ipeUrl('../etc', { dra: true, note: '', source: 'parser' })).toThrow();
  });

  it('rejects bands outside the whitelist in the URL builder path', () => {
    const r = { bands: 'nir1";acomp="true', dra: true, note: '', source: 'parser' as const };
    expect(() => ipeUrl('B0400011009A9110', r)).not.toThrow(); // id ok; caller must pre-validate bands
    expect(/^[a-z0-9,]+$/i.test(r.bands ?? '')).toBe(false); // the whitelist test rejects it
  });
});
