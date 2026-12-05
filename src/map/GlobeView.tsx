// A small globe centred on one country: used on study cards. Rotates smoothly between countries.
import { useEffect, useMemo, useRef, useState } from 'react';
import { geoCircle, geoDistance, geoOrthographic, geoPath, geoGraticule10 } from 'd3-geo';
import type { World } from './world';
import { useSize } from './useSize';

interface View {
  rotate: [number, number];
  scale: number;
}

interface Props {
  world: World;
  focusId: string;
  /** Ids drawn in a lighter shade (e.g. neighbours). */
  related?: string[];
  /** [lon, lat] points to mark (e.g. capitals). */
  markers?: [number, number][];
  label?: string;
}

const MIN_RADIUS_DEG = 5; // tiny countries: show at least this much surroundings

export function GlobeView({ world, focusId, related = [], markers = [], label }: Props) {
  const [ref, { width, height }] = useSize<HTMLDivElement>();
  const target = useMemo<View | null>(() => {
    if (!width || !height) return null;
    const shape = world.byId.get(focusId);
    const anchor = world.anchor.get(focusId);
    if (!shape || !anchor) return null;
    const pad = 18;
    const p = geoOrthographic().rotate([-anchor[0], -anchor[1]]).precision(0.5);
    const circle = geoCircle().center(anchor).radius(MIN_RADIUS_DEG)();
    p.fitExtent([[pad, pad], [width - pad, height - pad]], { type: 'GeometryCollection', geometries: [shape.geometry, circle] });
    // Never zoom out further than the whole globe.
    const maxScale = Math.min(width, height) / 2 - 4;
    return { rotate: [-anchor[0], -anchor[1]], scale: Math.max(p.scale(), maxScale) };
  }, [world, focusId, width, height]);

  // Animate from the previous view to the target view.
  const [view, setView] = useState<View | null>(null);
  const viewRef = useRef<View | null>(null);
  useEffect(() => {
    if (!target) return;
    const from = viewRef.current;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!from || reduce) {
      viewRef.current = target;
      setView(target);
      return;
    }
    const start = performance.now();
    const dur = 650;
    let raf = 0;
    const dLon = ((target.rotate[0] - from.rotate[0] + 540) % 360) - 180; // shortest way round
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / dur);
      const e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
      // zoom out a little in the middle of the journey
      const out = Math.sin(Math.PI * t) * 0.35;
      const v: View = {
        rotate: [from.rotate[0] + dLon * e, from.rotate[1] + (target.rotate[1] - from.rotate[1]) * e],
        scale: Math.exp(Math.log(from.scale) + (Math.log(target.scale) - Math.log(from.scale)) * e) * (1 - out),
      };
      viewRef.current = v;
      setView(v);
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target]);

  const drawn = useMemo(() => {
    if (!view || !width) return null;
    const p = geoOrthographic().rotate(view.rotate).scale(view.scale).translate([width / 2, height / 2]).precision(0.6);
    const path = geoPath(p);
    const centre: [number, number] = [-view.rotate[0], -view.rotate[1]];
    const rel = new Set(related);
    const land = world.shapes
      // skip small shapes on the far side of the globe (cheap culling)
      .filter((s) => world.area.get(s.properties.id)! > 0.01 || geoDistance(world.anchor.get(s.properties.id)!, centre) < 1.7)
      .map((s) => {
        const id = s.properties.id;
        return { id, d: path(s) ?? '', cls: id === focusId ? 'focus' : rel.has(id) ? 'related' : '' };
      })
      .filter((x) => x.d);
    const focusShape = world.byId.get(focusId);
    const fb = focusShape ? path.bounds(focusShape) : null;
    const tiny = fb ? Math.max(fb[1][0] - fb[0][0], fb[1][1] - fb[0][1]) < 10 : false;
    const anchor = world.anchor.get(focusId);
    const ring = tiny && anchor ? p(anchor) : null;
    const pins = markers.filter((m) => geoDistance(m, centre) < Math.PI / 2).map((m) => p(m)).filter(Boolean) as [number, number][];
    return { sphere: path({ type: 'Sphere' }) ?? '', grat: path(geoGraticule10()) ?? '', land, ring, pins };
  }, [view, width, height, world, focusId, related, markers]);

  return (
    <div ref={ref} className="globe" role="img" aria-label={label}>
      {drawn && (
        <svg width={width} height={height}>
          <path d={drawn.sphere} className="sea" />
          <path d={drawn.grat} className="grat" />
          {drawn.land.map((l) => (
            <path key={l.id} d={l.d} className={`land ${l.cls}`} />
          ))}
          {drawn.ring && <circle cx={drawn.ring[0]} cy={drawn.ring[1]} r={14} className="ring" />}
          {drawn.pins.map((pt, i) => (
            <circle key={i} cx={pt[0]} cy={pt[1]} r={4} className="pin" />
          ))}
        </svg>
      )}
    </div>
  );
}
