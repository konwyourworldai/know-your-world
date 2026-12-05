// Loads the bundled world map (public/data/world.topo.json) once and prepares per-entity shapes.
import { feature } from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';
import { geoArea, geoCentroid } from 'd3-geo';
import type { Feature, FeatureCollection, MultiPolygon, Polygon } from 'geojson';
import { useEffect, useState } from 'react';

export type Shape = Feature<Polygon | MultiPolygon, { id: string }>;

export interface World {
  shapes: Shape[];
  byId: Map<string, Shape>;
  /** A point inside the main landmass (centroid of the largest polygon), [lon, lat]. */
  anchor: Map<string, [number, number]>;
  /** Area in steradians (for "is this a small country?" decisions). */
  area: Map<string, number>;
}

let cache: Promise<World> | null = null;

export function loadWorld(): Promise<World> {
  cache ??= fetch(`${import.meta.env.BASE_URL}data/world.topo.json`)
    .then((r) => {
      if (!r.ok) throw new Error(`Map failed to load (${r.status})`);
      return r.json() as Promise<Topology>;
    })
    .then((topo) => {
      const obj = Object.values(topo.objects)[0] as GeometryCollection<{ id: string }>;
      const fc = feature(topo, obj) as unknown as FeatureCollection<Polygon | MultiPolygon, { id: string }>;
      const shapes = fc.features.filter((f) => f.geometry) as Shape[];
      const byId = new Map(shapes.map((s) => [s.properties.id, s]));
      const anchor = new Map<string, [number, number]>();
      const area = new Map<string, number>();
      for (const s of shapes) {
        area.set(s.properties.id, geoArea(s));
        anchor.set(s.properties.id, largestPartCentroid(s));
      }
      return { shapes, byId, anchor, area };
    });
  cache.catch(() => (cache = null));
  return cache;
}

function largestPartCentroid(s: Shape): [number, number] {
  const g = s.geometry;
  if (g.type === 'Polygon') return geoCentroid(s) as [number, number];
  let best: Polygon | null = null;
  let bestArea = -1;
  for (const coords of g.coordinates) {
    const poly: Polygon = { type: 'Polygon', coordinates: coords };
    const a = geoArea(poly);
    if (a > bestArea) {
      bestArea = a;
      best = poly;
    }
  }
  return geoCentroid(best!) as [number, number];
}

/** React hook: the world map, or null while loading. */
export function useWorld(): { world: World | null; error: string | null } {
  const [world, setWorld] = useState<World | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    loadWorld().then(
      (w) => alive && setWorld(w),
      (e: Error) => alive && setError(e.message),
    );
    return () => {
      alive = false;
    };
  }, []);
  return { world, error };
}
