// Flat, zoomable world map for "Explore". Pinch/drag to zoom and pan; tap a country to select it.
// Countries that are too small to tap at the current zoom get a dot with a 44px tap area,
// and a tap picks the nearest dot, so Vatican City or Caribbean islands are easy to hit.
import { useEffect, useImperativeHandle, useMemo, useRef, useState, type Ref } from 'react';
import { geoNaturalEarth1, geoPath } from 'd3-geo';
import { select } from 'd3-selection';
import 'd3-transition';
import { zoom as d3zoom, zoomIdentity, type ZoomBehavior, type ZoomTransform } from 'd3-zoom';
import type { World } from './world';
import { useSize } from './useSize';

export interface WorldMapHandle {
  zoomTo(id: string): void;
  /** Zoom to a lon/lat box: [west, south, east, north]. */
  zoomToBox(box: [number, number, number, number], bottomInset?: number, topInset?: number, fill?: number): void;
  /** Zoom to fit a set of countries (space reserved top/bottom for overlays). */
  zoomToIds(ids: string[], insets?: { top?: number; bottom?: number }): void;
  reset(): void;
}

export interface MapLabel {
  id: string;
  text: string;
  /** Always write the name, whatever the zoom (e.g. to reveal a missed country). */
  always?: boolean;
}
export interface CapitalMark {
  id: string; // entity id
  name: string;
  coord: [number, number];
}

interface Props {
  world: World;
  selected: string | null;
  related?: string[];
  onSelect(id: string | null): void;
  handle?: Ref<WorldMapHandle>;
  /** Ids drawn in gold (in addition to `selected`). */
  highlight?: Set<string>;
  /** Custom fill per id (e.g. a shade per region); undefined = default land colour. */
  fillOf?(id: string): string | undefined;
  /** Show dots for countries too small to see (default true). */
  showDots?: boolean;
  /** Extra CSS class per country (e.g. "mastered", "right", "wrong", "reveal", "dim"). */
  classOf?(id: string): string | undefined;
  /** Country names written on the map (shown once there is room at the current zoom). */
  labels?: MapLabel[];
  /** Capitals drawn as gold dots, with their name when zoomed in far enough. */
  capitals?: CapitalMark[];
}

const SMALL_PX = 7; // shapes smaller than this on screen get a dot
const HIT_PX = 22; // tap radius for dots (44px diameter)
const MAX_ZOOM = 80;
const LABEL_PX = 26; // a country needs this many pixels before its name is written on it
const CAPITAL_LABEL_PX = 70;

export function WorldMap({ world, selected, related = [], onSelect, handle, highlight, fillOf, showDots = true, classOf, labels, capitals }: Props) {
  const [ref, { width, height }] = useSize<HTMLDivElement>();
  const svgRef = useRef<SVGSVGElement>(null);
  const zoomRef = useRef<ZoomBehavior<SVGSVGElement, unknown> | null>(null);
  const [t, setT] = useState<ZoomTransform>(zoomIdentity);

  const geo = useMemo(() => {
    if (!width || !height) return null;
    // Fill the screen height (phones are portrait): the map is wider than the screen and can be panned.
    const projection = geoNaturalEarth1();
    projection.fitHeight(height - 8, { type: 'Sphere' });
    const sb = geoPath(projection).bounds({ type: 'Sphere' });
    const mapW = sb[1][0] - sb[0][0];
    if (mapW < width) projection.fitExtent([[4, 4], [width - 4, height - 4]], { type: 'Sphere' });
    const [tx, ty] = projection.translate();
    projection.translate([tx + width / 2 - (sb[0][0] + sb[1][0]) / 2, ty]);
    const path = geoPath(projection);
    const items = world.shapes.map((s) => {
      const id = s.properties.id;
      const b = path.bounds(s);
      const size = Math.max(b[1][0] - b[0][0], b[1][1] - b[0][1]);
      const anchor = projection(world.anchor.get(id)!) ?? [0, 0];
      return { id, d: path(s) ?? '', size, anchor, bounds: b };
    });
    const extent = path.bounds({ type: 'Sphere' });
    return { sphere: path({ type: 'Sphere' }) ?? '', items, byId: new Map(items.map((i) => [i.id, i])), extent, projection };
  }, [world, width, height]);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg || !geo) return;
    const z = d3zoom<SVGSVGElement, unknown>()
      .scaleExtent([1, MAX_ZOOM])
      .translateExtent([[Math.min(0, geo.extent[0][0]), 0], [Math.max(width, geo.extent[1][0]), height]])
      .on('zoom', (e) => setT(e.transform));
    zoomRef.current = z;
    select(svg).call(z).on('dblclick.zoom', null);
    return () => {
      select(svg).on('.zoom', null);
    };
  }, [geo, width, height]);

  useImperativeHandle(handle, () => ({
    zoomTo(id: string) {
      const it = geo?.byId.get(id);
      const svg = svgRef.current;
      if (!it || !svg || !zoomRef.current) return;
      const [[x0, y0], [x1, y1]] = it.bounds;
      // shapes that wrap around the date line span the whole map: centre on the main landmass instead
      const wraps = x1 - x0 > (geo!.extent[1][0] - geo!.extent[0][0]) * 0.5;
      const w = wraps ? 40 : Math.max(x1 - x0, 30);
      const h = wraps ? 40 : Math.max(y1 - y0, 30);
      const cx = wraps ? it.anchor[0] : (x0 + x1) / 2;
      const cy = wraps ? it.anchor[1] : (y0 + y1) / 2;
      const k = Math.min(MAX_ZOOM, 0.55 / Math.max(w / width, h / height));
      const next = zoomIdentity.translate(width / 2, height / 2).scale(Math.max(1, k)).translate(-cx, -cy);
      select(svg).transition().duration(600).call(zoomRef.current.transform, next);
    },
    zoomToBox([w, south, e, north], bottomInset = 0, topInset = 0, fill = 0.95) {
      const svg = svgRef.current;
      if (!geo || !svg || !zoomRef.current) return;
      const pts: [number, number][] = [];
      for (let i = 0; i <= 10; i++) {
        const lon = w + ((e - w) * i) / 10;
        const lat = south + ((north - south) * i) / 10;
        pts.push([lon, south], [lon, north], [w, lat], [e, lat]);
      }
      const xy = pts.map((p) => geo.projection(p)!).filter(Boolean);
      const xs = xy.map((p) => p[0]);
      const ys = xy.map((p) => p[1]);
      const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
      const visH = height - bottomInset - topInset; // area not covered by a bottom sheet / top card
      const k = Math.min(MAX_ZOOM, fill / Math.max((x1 - x0) / width, (y1 - y0) / visH));
      const next = zoomIdentity.translate(width / 2, topInset + visH / 2).scale(Math.max(1, k)).translate(-(x0 + x1) / 2, -(y0 + y1) / 2);
      select(svg).transition().duration(700).call(zoomRef.current.transform, next);
    },
    zoomToIds(ids, { top = 0, bottom = 0 } = {}) {
      const svg = svgRef.current;
      if (!geo || !svg || !zoomRef.current || ids.length === 0) return;
      const fullW = geo.extent[1][0] - geo.extent[0][0];
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const id of ids) {
        const it = geo.byId.get(id);
        if (!it) continue;
        // Shapes spanning the date line (e.g. Russia, Fiji, Kiribati) would cover the whole map: use the main landmass.
        const b: [[number, number], [number, number]] =
          it.bounds[1][0] - it.bounds[0][0] > fullW * 0.5 ? [[it.anchor[0] - 10, it.anchor[1] - 10], [it.anchor[0] + 10, it.anchor[1] + 10]] : it.bounds;
        x0 = Math.min(x0, b[0][0]); y0 = Math.min(y0, b[0][1]); x1 = Math.max(x1, b[1][0]); y1 = Math.max(y1, b[1][1]);
      }
      const visH = height - top - bottom;
      const w = Math.max(x1 - x0, 12);
      const h = Math.max(y1 - y0, 12);
      const k = Math.min(MAX_ZOOM, 0.9 / Math.max(w / width, h / visH));
      const next = zoomIdentity.translate(width / 2, top + visH / 2).scale(Math.max(1, k)).translate(-(x0 + x1) / 2, -(y0 + y1) / 2);
      select(svg).transition().duration(700).call(zoomRef.current.transform, next);
    },
    reset() {
      if (svgRef.current && zoomRef.current) select(svgRef.current).transition().duration(500).call(zoomRef.current.transform, zoomIdentity);
    },
  }));

  const rel = useMemo(() => new Set(related), [related]);
  const dots = geo && showDots ? geo.items.filter((i) => i.size * t.k < SMALL_PX) : [];

  function handleClick(e: React.MouseEvent<SVGSVGElement>) {
    if (!geo) return;
    const box = svgRef.current!.getBoundingClientRect();
    const sx = e.clientX - box.left;
    const sy = e.clientY - box.top;
    // Nearest dot within the tap radius wins. On land the radius is smaller, so tapping Italy
    // near Rome still selects Italy unless you aim at the Vatican dot.
    const landId = (e.target as SVGElement).getAttribute('data-id');
    let best: string | null = null;
    let bestD = landId ? HIT_PX / 2 : HIT_PX;
    for (const d of dots) {
      const [x, y] = t.apply(d.anchor);
      const dist = Math.hypot(x - sx, y - sy);
      if (dist <= bestD) {
        bestD = dist;
        best = d.id;
      }
    }
    if (!best) best = landId;
    onSelect(best);
  }

  return (
    <div ref={ref} className="worldmap">
      {geo && (
        <svg ref={svgRef} width={width} height={height} onClick={handleClick}>
          <g transform={t.toString()}>
            <path d={geo.sphere} className="sea" />
            {geo.items.map((i) => (
              <path
                key={i.id}
                d={i.d}
                data-id={i.id}
                className={`land ${i.id === selected || highlight?.has(i.id) ? 'focus' : rel.has(i.id) ? 'related' : ''} ${classOf?.(i.id) ?? ''}`}
                style={fillOf && !classOf?.(i.id) && !(i.id === selected || highlight?.has(i.id)) ? { fill: fillOf(i.id) } : undefined}
              />
            ))}
            {dots.map((d) => (
              <circle
                key={d.id}
                cx={d.anchor[0]}
                cy={d.anchor[1]}
                r={(d.id === selected ? 5 : 3) / t.k}
                className={`dot ${d.id === selected || highlight?.has(d.id) ? 'focus' : ''} ${classOf?.(d.id) ?? ''}`}
              />
            ))}
            {capitals?.map((c) => {
              const it = geo.byId.get(c.id);
              const pt = geo.projection(c.coord);
              if (!it || !pt) return null;
              const showName = it.size * t.k >= CAPITAL_LABEL_PX;
              return (
                <g key={c.id + c.name} className="capital">
                  <circle cx={pt[0]} cy={pt[1]} r={2.6 / t.k} />
                  {showName && (
                    <text x={pt[0] + 4 / t.k} y={pt[1] + 3.5 / t.k} fontSize={10 / t.k} strokeWidth={3 / t.k}>{c.name}</text>
                  )}
                </g>
              );
            })}
            {labels?.map((l) => {
              const it = geo.byId.get(l.id);
              if (!it) return null;
              const px = it.size * t.k;
              const small = px < SMALL_PX;
              // big enough to hold its name, or a tiny country drawn as a dot once zoomed in a little
              if (!l.always && px < LABEL_PX && !(small && t.k >= 3)) return null;
              return (
                <text
                  key={l.id}
                  className="map-label"
                  x={it.anchor[0] + (small ? 5 / t.k : 0)}
                  y={it.anchor[1] - (small ? 4 / t.k : 0)}
                  textAnchor={small ? 'start' : 'middle'}
                  fontSize={11.5 / t.k}
                  strokeWidth={3 / t.k}
                >
                  {l.text}
                </text>
              );
            })}
          </g>
        </svg>
      )}
    </div>
  );
}
