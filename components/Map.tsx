'use client';
import { useEffect, useRef } from 'react';
import type { Map as LeafletMap, MarkerClusterGroup, CircleMarker, Circle } from 'leaflet';
import type { Position, Sighting } from '@/lib/types';
export default function AtlasMap({ items, position, target, onSelect }: { items: Sighting[]; position: Position | null; target: { lat: number; lng: number; key: number } | null; onSelect: (id: string) => void }) {
  const node = useRef<HTMLDivElement>(null);
  const map = useRef<LeafletMap | null>(null);
  const group = useRef<MarkerClusterGroup | null>(null);
  const dot = useRef<CircleMarker | null>(null);
  const accuracy = useRef<Circle | null>(null);
  const select = useRef(onSelect);
  select.current = onSelect;
  const latest = useRef({ items, position, target });
  latest.current = { items, position, target };
  const update = useRef<(() => void) | null>(null);
  useEffect(() => {
    let disposed = false;
    let observer: ResizeObserver | undefined;
    let lastItems: Sighting[] | null = null;
    let lastPosition: Position | null = null;
    let lastTarget = -1;
    async function init() {
      const L = (await import('leaflet')).default;
      await import('leaflet.markercluster');
      if (disposed || !node.current) return;
      const m = L.map(node.current, { zoomControl: false, minZoom: 2, maxZoom: 19, worldCopyJump: true }).setView([18, 0], 2);
      map.current = m;
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }).addTo(m);
      L.control.zoom({ position: 'bottomright' }).addTo(m);
      const g = L.markerClusterGroup({ showCoverageOnHover: false, maxClusterRadius: 45, chunkedLoading: true, iconCreateFunction: cluster => L.divIcon({ html: `<span>${cluster.getChildCount()}</span>`, className: 'pigeon-cluster', iconSize: [44, 44] }) });
      g.addTo(m); group.current = g;
      update.current = () => {
        const state = latest.current;
        if (lastItems !== state.items) {
          lastItems = state.items;
          g.clearLayers();
          g.addLayers(state.items.map(item => {
            const icon = L.divIcon({ className: 'pigeon-marker', html: `<span>${item.pigeon_count > 99 ? '99+' : item.pigeon_count}</span>`, iconSize: [34, 40], iconAnchor: [17, 40] });
            return L.marker([item.latitude, item.longitude], { icon, title: `${item.pigeon_count} paloma(s)` }).on('click', () => select.current(item.id));
          }));
        }
        if (!state.position && lastPosition) {
          dot.current?.remove(); dot.current = null;
          accuracy.current?.remove(); accuracy.current = null;
          lastPosition = null;
        }
        if (state.position && lastPosition !== state.position) {
          lastPosition = state.position;
          const p = state.position;
          const point: [number, number] = [p.latitude, p.longitude];
          if (!dot.current) dot.current = L.circleMarker(point, { radius: 8, color: '#fff', weight: 3, fillColor: '#3275d6', fillOpacity: 1 }).addTo(m);
          else dot.current.setLatLng(point);
          if (!accuracy.current) accuracy.current = L.circle(point, { radius: p.accuracy, color: '#3275d6', weight: 1, fillOpacity: .1, interactive: false }).addTo(m);
          else accuracy.current.setLatLng(point).setRadius(p.accuracy);
        }
        if (state.target && state.target.key !== lastTarget) {
          lastTarget = state.target.key;
          m.setView([state.target.lat, state.target.lng], 16, { animate: true });
        }
      };
      update.current();
      observer = new ResizeObserver(() => m.invalidateSize({ pan: false }));
      observer.observe(node.current);
    }
    init().catch(() => { if (node.current) node.current.dataset.error = 'true'; });
    return () => { disposed = true; observer?.disconnect(); map.current?.remove(); map.current = null; group.current = null; dot.current = null; accuracy.current = null; update.current = null; };
  }, []);
  useEffect(() => { update.current?.(); }, [items, position, target]);
  return <div ref={node} className="map-canvas" aria-label="Mapa interactivo de avistamientos"/>;
}
