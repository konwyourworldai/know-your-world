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
  reset(): void;
}

interface Props {
  world: World;
  selected: string | null;
  related?: string[];
  onSelect(id: string | null): void;
  handle?: Ref<WorldMapHandle>;
}

const SMALL_PX = 7; // shapes smaller than this on screen get a dot
const HIT_PX = 22; // tap radius for dots (44px diameter)
const MAX_ZOOM = 80;

export function WorldMap({ world, selected, related = [], onSelect, handle }: Props) {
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
    return { sphere: path({ type: 'Sphere' }) ?? '', items, byId: new Map(items.map((i) => [i.id, i])), extent };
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
    reset() {
      if (svgRef.current && zoomRef.current) select(svgRef.current).transition().duration(500).call(zoomRef.current.transform, zoomIdentity);
    },
  }));

  const rel = useMemo(() => new Set(related), [related]);
  const dots = geo ? geo.items.filter((i) => i.size * t.k < SMALL_PX) : [];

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
                className={`land ${i.id === selected ? 'focus' : rel.has(i.id) ? 'related' : ''}`}
              />
            ))}
            {dots.map((d) => (
              <circle
                key={d.id}
                cx={d.anchor[0]}
                cy={d.anchor[1]}
                r={(d.id === selected ? 5 : 3) / t.k}
                className={`dot ${d.id === selected ? 'focus' : ''}`}
              />
            ))}
          </g>
        </svg>
      )}
    </div>
  );
}
