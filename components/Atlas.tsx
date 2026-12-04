'use client';
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Activity, Bird, CalendarDays, Check, ChevronRight, Crosshair, Download, Globe2, History, LocateFixed, LogOut, MapPin, Menu, Minus, Navigation, Plus, Radio, RefreshCw, Search, Smartphone, Trash2, X, Pencil } from 'lucide-react';
import AtlasMap from './Map';
import type { Filter, Position, Sighting } from '@/lib/types';
type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
const number = new Intl.NumberFormat('es-AR');
const date = new Intl.DateTimeFormat('es-AR', { dateStyle: 'medium', timeStyle: 'short' });
const filterLabels: Record<Filter, string> = { all: 'Todos', today: 'Hoy', week: '7 días' };
function matches(item: Sighting, filter: Filter) {
  if (filter === 'all') return true;
  const at = new Date(item.observed_at);
  if (filter === 'today') return at.toDateString() === new Date().toDateString();
  return at.getTime() >= Date.now() - 7 * 86400000;
}
async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { ...init, cache: 'no-store', headers: { 'Content-Type': 'application/json', ...init?.headers } });
  if (res.status === 401) { window.location.replace('/'); throw new Error('Sesión expirada.'); }
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Ocurrió un error.');
  return data;
}
function formatCoords(p: { latitude: number; longitude: number }) { return `${p.latitude.toFixed(5)}°, ${p.longitude.toFixed(5)}°`; }
export default function Atlas() {
  const [items, setItems] = useState<Sighting[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const [position, setPosition] = useState<Position | null>(null);
  const [locating, setLocating] = useState(false);
  const [gpsError, setGpsError] = useState('');
  const [target, setTarget] = useState<{ lat: number; lng: number; key: number } | null>(null);
  const [modal, setModal] = useState(true);
  const [editing, setEditing] = useState<Sighting | null>(null);
  const [count, setCount] = useState(1);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [toast, setToast] = useState('');
  const [online, setOnline] = useState(true);
  const [panel, setPanel] = useState(false);
  const [menu, setMenu] = useState(false);
  const [install, setInstall] = useState<InstallEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [installHelp, setInstallHelp] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const pending = useRef<{ id: string; body: Record<string, unknown> } | null>(null);
  const savingRef = useRef(false);
  const gpsRequest = useRef(0);
  const focusKey = useRef(0);
  const hiddenAt = useRef(0);
  const initial = useRef(false);
  const modalOpen = useRef(true);
  modalOpen.current = modal;
  const dataRevision = useRef(0);
  const loadSequence = useRef(0);
  const modalRef = useRef<HTMLDivElement>(null);
  const focusAt = useCallback((lat: number, lng: number) => setTarget({ lat, lng, key: ++focusKey.current }), []);
  const load = useCallback(async () => {
    const sequence = ++loadSequence.current;
    const revision = dataRevision.current;
    setLoading(true); setLoadError('');
    try {
      const all: Sighting[] = [];
      let offset: number | null = 0;
      while (offset !== null) {
        const page: { items: Sighting[]; next: number | null } = await api(`/api/sightings?offset=${offset}`);
        all.push(...page.items); offset = page.next;
      }
      if (sequence === loadSequence.current && revision === dataRevision.current) setItems(Array.from(new Map(all.map(item => [item.id, item])).values()));
    } catch (err) { if (sequence === loadSequence.current) setLoadError(err instanceof Error ? err.message : 'No se pudieron cargar los avistamientos.'); }
    finally { if (sequence === loadSequence.current) setLoading(false); }
  }, []);
  const locate = useCallback((center = true) => {
    const request = ++gpsRequest.current;
    setGpsError(''); setLocating(true); setPosition(null);
    if (!navigator.geolocation) { setGpsError('Este navegador no ofrece geolocalización.'); setLocating(false); return; }
    navigator.geolocation.getCurrentPosition(p => {
      if (request !== gpsRequest.current) return;
      const result = { latitude: p.coords.latitude, longitude: p.coords.longitude, accuracy: p.coords.accuracy, timestamp: p.timestamp };
      setPosition(result); setLocating(false); if (center) focusAt(result.latitude, result.longitude);
    }, e => {
      if (request !== gpsRequest.current) return;
      setLocating(false);
      setGpsError(e.code === 1 ? 'Activá la ubicación y permití el acceso desde los ajustes del navegador.' : e.code === 3 ? 'El GPS tardó demasiado. Reintentá, preferentemente al aire libre.' : 'No se pudo obtener la ubicación. Verificá que el GPS esté activo.');
    }, { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 });
  }, [focusAt]);
  const openNew = useCallback(() => {
    if (savingRef.current) return;
    setEditing(null); setCount(1); setNotes(''); setFormError(''); pending.current = null; setSelected(null); setModal(true); locate();
  }, [locate]);
  useEffect(() => {
    if (!initial.current) { initial.current = true; load(); locate(); }
    const sync = () => setOnline(navigator.onLine);
    const onInstall = (e: Event) => { e.preventDefault(); setInstall(e as InstallEvent); };
    const onInstalled = () => { setInstalled(true); setInstall(null); };
    const onVisibility = () => {
      if (document.hidden) hiddenAt.current = Date.now();
      else if (hiddenAt.current && Date.now() - hiddenAt.current > 60000 && !savingRef.current) {
        hiddenAt.current = 0;
        if (!modalOpen.current) openNew();
      }
    };
    sync(); setInstalled(window.matchMedia('(display-mode: standalone)').matches || Boolean((navigator as Navigator & { standalone?: boolean }).standalone));
    window.addEventListener('online', sync); window.addEventListener('offline', sync); window.addEventListener('beforeinstallprompt', onInstall); window.addEventListener('appinstalled', onInstalled); document.addEventListener('visibilitychange', onVisibility);
    return () => { window.removeEventListener('online', sync); window.removeEventListener('offline', sync); window.removeEventListener('beforeinstallprompt', onInstall); window.removeEventListener('appinstalled', onInstalled); document.removeEventListener('visibilitychange', onVisibility); };
  }, [load, locate, openNew]);
  useEffect(() => { if (!toast) return; const timer = setTimeout(() => setToast(''), 4200); return () => clearTimeout(timer); }, [toast]);
  useEffect(() => { if (!modal) return; modalRef.current?.focus(); const handler = (e: KeyboardEvent) => { if (e.key === 'Escape' && !savingRef.current) setModal(false); if (e.key === 'Tab' && modalRef.current) { const els = Array.from(modalRef.current.querySelectorAll<HTMLElement>('button:not([disabled]),input:not([disabled]),textarea:not([disabled]),[tabindex="0"]')); const first = els[0]; const last = els.at(-1); if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last?.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus(); } } }; window.addEventListener('keydown', handler); return () => window.removeEventListener('keydown', handler); }, [modal]);
  const visible = useMemo(() => items.filter(item => matches(item, filter) && (!query.trim() || `${item.notes} ${formatCoords(item)} ${date.format(new Date(item.observed_at))}`.toLowerCase().includes(query.trim().toLowerCase()))), [items, filter, query]);
  const total = items.reduce((sum, item) => sum + item.pigeon_count, 0);
  const today = items.filter(item => matches(item, 'today')).length;
  const active = items.find(item => item.id === selected);
  function select(id: string) { setSelected(id); setPanel(false); const item = items.find(x => x.id === id); if (item) focusAt(item.latitude, item.longitude); }
  function edit(item: Sighting) { setEditing(item); setCount(item.pigeon_count); setNotes(item.notes); setFormError(''); setModal(true); }
  async function save(e: FormEvent) {
    e.preventDefault(); if (savingRef.current) return;
    if (!online) { setFormError('No hay conexión. Reintentá cuando vuelva internet.'); return; }
    if (!Number.isInteger(count) || count < 1 || count > 100000) { setFormError('Ingresá una cantidad válida.'); return; }
    if (!editing && !pending.current && (!position || Date.now() - position.timestamp > 120000)) { setFormError('Necesitamos una ubicación reciente. Actualizá el GPS.'); return; }
    if (!editing && !pending.current && position && position.accuracy > 100000) { setFormError('La ubicación es demasiado imprecisa. Reintentá.'); return; }
    savingRef.current = true; setSaving(true); setFormError('');
    try {
      let saved: Sighting;
      if (editing) saved = await api(`/api/sightings/${editing.id}`, { method: 'PATCH', body: JSON.stringify({ pigeon_count: count, notes }) });
      else {
        if (!pending.current && position) { const id = crypto.randomUUID(); pending.current = { id, body: { id, latitude: position.latitude, longitude: position.longitude, accuracy: position.accuracy, observed_at: new Date(position.timestamp).toISOString(), pigeon_count: count, notes } }; }
        if (!pending.current) throw new Error('No hay una ubicación disponible.');
        saved = await api('/api/sightings', { method: 'POST', body: JSON.stringify(pending.current.body) });
      }
      dataRevision.current++;
      setItems(old => [saved, ...old.filter(x => x.id !== saved.id)].sort((a, b) => b.observed_at.localeCompare(a.observed_at)));
      setFilter('all'); setQuery(''); setSelected(saved.id); focusAt(saved.latitude, saved.longitude); setModal(false); pending.current = null;
      if (loading || loadError) void load();
      setToast(editing ? 'Registro actualizado.' : 'Avistamiento guardado en tu atlas.');
    } catch (err) { setFormError(err instanceof Error ? err.message : 'No se pudo guardar.'); }
    finally { savingRef.current = false; setSaving(false); }
  }
  async function remove(item: Sighting) {
    if (!window.confirm('¿Eliminar este avistamiento definitivamente?')) return;
    setDeleting(true);
    try { await api(`/api/sightings/${item.id}`, { method: 'DELETE' }); dataRevision.current++; setItems(old => old.filter(x => x.id !== item.id)); setSelected(null); setToast('Registro eliminado.'); }
    catch (err) { setToast(err instanceof Error ? err.message : 'No se pudo eliminar.'); } finally { setDeleting(false); }
  }
  async function logout() { try { await api('/api/logout', { method: 'POST' }); window.location.replace('/'); } catch { setToast('No se pudo cerrar sesión.'); } }
  function exportData() {
    const blob = new Blob([JSON.stringify({ exported_at: new Date().toISOString(), sightings: items }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = `pigeon-atlas-${new Date().toISOString().slice(0, 10)}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); setMenu(false);
  }
  async function installApp() { setMenu(false); if (!install) { setInstallHelp(true); return; } try { await install.prompt(); const choice = await install.userChoice; if (choice.outcome === 'accepted') setInstalled(true); } catch { setInstallHelp(true); } finally { setInstall(null); } }
  return <main className="atlas"><header className="topbar"><div className="brand"><span className="brand-logo"><img src="/icons/icon-192.png" alt=""/></span><span>Pigeon Atlas<small>ARCHIVO DE CAMPO / 001</small></span></div><div className="top-middle"><span className={`status-dot ${online ? '' : 'off'}`}/>{online ? 'SISTEMA EN LÍNEA' : 'SIN CONEXIÓN'}<span className="top-divider"/> <Globe2 size={15}/> ATLAS GLOBAL</div><div className="top-actions">{!installed && <button className="subtle install-top" onClick={installApp}><Smartphone size={17}/> Instalar app</button>}<button className="primary header-add" onClick={openNew}><Plus size={18}/> Nuevo avistamiento</button><div className="menu-wrap"><button className="icon-button" aria-label="Menú" aria-expanded={menu} onClick={() => setMenu(!menu)}><Menu size={21}/></button>{menu && <div className="menu-pop"><button onClick={load}><RefreshCw size={16}/> Actualizar registros</button>{!installed && <button onClick={installApp}><Smartphone size={16}/> Instalar PWA</button>}<button onClick={exportData} disabled={loading || !!loadError}><Download size={16}/> Exportar datos JSON</button><button onClick={logout}><LogOut size={16}/> Cerrar sesión</button></div>}</div></div></header><div className="workspace"><aside className={`sidebar ${panel ? 'open' : ''}`}><div className="sidebar-heading"><span className="eyebrow"><Radio size={15}/> CUADERNO DE CAMPO</span><button className="icon-button mobile-only" onClick={() => setPanel(false)} aria-label="Cerrar historial"><X size={20}/></button><h1>Mi atlas<span>.</span></h1><p>Todos tus encuentros, en un solo mapa.</p></div><div className="stats"><div><MapPin size={16}/><strong>{loading ? '—' : number.format(items.length)}</strong><span>Avistamientos</span></div><div><Bird size={16}/><strong>{loading ? '—' : number.format(total)}</strong><span>Palomas</span></div><div><Activity size={16}/><strong>{loading ? '—' : number.format(today)}</strong><span>Hoy</span></div></div><div className="history-head"><div><History size={17}/><h2>Registro de campo</h2></div><button className="icon-button" onClick={load} title="Actualizar" aria-label="Actualizar"><RefreshCw size={16} className={loading ? 'spin' : ''}/></button></div><div className="filter-row">{(['all','today','week'] as Filter[]).map(f => <button key={f} className={filter === f ? 'active' : ''} onClick={() => setFilter(f)}>{filterLabels[f]}</button>)}</div><label className="search"><Search size={16}/><input aria-label="Buscar avistamientos" placeholder="Buscar notas o coordenadas" value={query} onChange={e => setQuery(e.target.value)}/>{query && <button onClick={() => setQuery('')} aria-label="Limpiar búsqueda"><X size={15}/></button>}</label><div className="history-list">{loading ? <div className="empty"><RefreshCw className="spin" size={25}/><p>Cargando tu atlas…</p></div> : loadError ? <div className="empty"><p className="error">{loadError}</p><button className="subtle" onClick={load}>Reintentar</button></div> : !visible.length ? <div className="empty"><div className="empty-icon"><Bird size={30}/></div><strong>{items.length ? 'Sin resultados' : 'Todavía no hay palomas'}</strong><p>{items.length ? 'Probá con otro filtro.' : 'Salí a explorar y registrá tu primer encuentro.'}</p>{!items.length && <button className="subtle" onClick={openNew}>Registrar una paloma <ChevronRight size={14}/></button>}</div> : <>{visible.slice(0, showAll ? visible.length : 100).map(item => <button className={`history-item ${selected === item.id ? 'selected' : ''}`} key={item.id} onClick={() => select(item.id)}><span className="history-icon"><Bird size={21}/></span><span className="history-text"><strong>{number.format(item.pigeon_count)} {item.pigeon_count === 1 ? 'paloma' : 'palomas'}</strong><small>{item.notes || formatCoords(item)}</small><small>{date.format(new Date(item.observed_at))}</small></span><ChevronRight size={16}/></button>)}{visible.length > 100 && !showAll && <button className="subtle full" onClick={() => setShowAll(true)}>Ver los {visible.length} registros</button>}</>}</div><footer className="sidebar-footer"><span className="status-dot"/> ARCHIVO PRIVADO <span>V.1.0</span></footer></aside><section className="map-area"><AtlasMap items={visible} position={position} target={target} onSelect={select}/><div className="map-label"><Globe2 size={19}/><div><strong>Atlas mundial</strong><small>{visible.length} puntos registrados</small></div></div><button className="map-locate" aria-label="Mi ubicación" title="Mi ubicación" onClick={() => locate()}>{locating ? <RefreshCw size={22} className="spin"/> : <LocateFixed size={22}/>}</button>{active && <article className="detail-card"><button className="icon-button detail-close" aria-label="Cerrar detalle" onClick={() => setSelected(null)}><X size={19}/></button><span className="eyebrow"><MapPin size={14}/> REGISTRO DE CAMPO</span><h2>{number.format(active.pigeon_count)} {active.pigeon_count === 1 ? 'paloma' : 'palomas'}</h2><p><CalendarDays size={15}/> {date.format(new Date(active.observed_at))}</p><p><Crosshair size={15}/> {formatCoords(active)} · ±{Math.round(active.accuracy)} m</p>{active.notes && <div className="detail-notes">{active.notes}</div>}<div className="detail-actions"><button className="subtle" onClick={() => edit(active)}><Pencil size={15}/> Editar</button><button className="subtle danger" disabled={deleting} onClick={() => remove(active)}><Trash2 size={15}/> Eliminar</button></div></article>}<div className="map-legend"><span className="legend-pigeon"/> Avistamiento <span className="legend-gps"/> Tu ubicación</div></section></div><nav className="mobile-nav"><button onClick={() => { setPanel(false); setSelected(null); }}><Globe2 size={21}/>Mapa</button><button className="mobile-add" onClick={openNew}><Plus size={24}/>Registrar</button><button onClick={() => setPanel(!panel)}><History size={21}/>Historial</button></nav>{toast && <div className="toast" role="status"><Check size={19}/>{toast}<button aria-label="Cerrar aviso" onClick={() => setToast('')}><X size={16}/></button></div>}{modal && <div className="modal-backdrop" onClick={e => { if (e.target === e.currentTarget && !saving) setModal(false); }}><div className="sighting-modal" ref={modalRef} role="dialog" aria-modal="true" aria-labelledby="modal-title" tabIndex={-1}><div className="modal-top"><span className="eyebrow"><Radio size={15}/> {editing ? 'EDITAR REGISTRO' : 'NUEVO REGISTRO / GPS'}</span><button className="icon-button" aria-label="Cerrar formulario" disabled={saving} onClick={() => setModal(false)}><X size={22}/></button></div><div className="modal-title"><div className="modal-bird"><Bird size={32} strokeWidth={1.5}/></div><div><h2 id="modal-title">{editing ? 'Editar avistamiento' : '¿Viste palomas?'}</h2><p>{editing ? 'Actualizá la información del registro.' : 'Registrá un encuentro en tu ubicación actual.'}</p></div></div><form onSubmit={save}><fieldset disabled={saving || !!pending.current} className="form-fields">{!editing && <div className={`gps-card ${position ? 'found' : gpsError ? 'failed' : ''}`}><div className="gps-icon">{locating ? <RefreshCw size={22} className="spin"/> : position ? <Navigation size={22}/> : <LocateFixed size={22}/>}</div><div className="gps-copy"><strong>{locating ? 'Buscando tu ubicación…' : position ? 'Ubicación encontrada' : 'Ubicación necesaria'}</strong><small>{position ? `${formatCoords(position)} · ±${Math.round(position.accuracy)} m` : gpsError || 'Permití el acceso a tu GPS para continuar.'}</small>{position && position.accuracy > 100 && <small className="warning">Precisión baja: podés actualizar el GPS.</small>}</div><button type="button" className="icon-button" aria-label="Actualizar GPS" disabled={locating} onClick={() => locate()}><RefreshCw size={18}/></button></div>}<label htmlFor="pigeon-count" className="field-label">¿Cuántas palomas?</label><div className="counter"><button type="button" aria-label="Restar una paloma" onClick={() => setCount(Math.max(1, count - 1))} disabled={count <= 1}><Minus size={23}/></button><div><input id="pigeon-count" type="number" min={1} max={100000} required value={count || ''} onChange={e => setCount(Number(e.target.value))}/><small>PALOMAS</small></div><button type="button" aria-label="Sumar una paloma" onClick={() => setCount(Math.min(100000, count + 1))}><Plus size={23}/></button></div><div className="quick-counts">{[1,3,5,10,20].map(n => <button type="button" key={n} className={count === n ? 'active' : ''} onClick={() => setCount(n)}>{n}</button>)}</div><label htmlFor="notes" className="field-label">Nota <span>opcional</span></label><textarea id="notes" value={notes} onChange={e => setNotes(e.target.value)} maxLength={500} rows={2} placeholder="Ej. caminaban cerca de la plaza…"/></fieldset>{formError && <p className="error" role="alert">{formError}</p>}{pending.current && !saving && <p className="warning">El registro está listo para reintentar. No se crearán duplicados.</p>}<button className="primary full save-button" disabled={saving || loading || !online || (!editing && !position && !pending.current) || locating}>{saving ? <RefreshCw size={19} className="spin"/> : <MapPin size={19}/>} {saving ? 'Guardando…' : loading ? 'Cargando registros…' : !online ? 'Sin conexión' : editing ? 'Guardar cambios' : pending.current ? 'Reintentar guardado' : 'Guardar avistamiento'}</button><button type="button" className="skip" disabled={saving} onClick={() => setModal(false)}> {editing ? 'Cancelar' : 'Ahora no, ver el mapa'}</button></form></div></div>}{installHelp && <div className="modal-backdrop"><div className="sighting-modal help-modal" role="dialog" aria-modal="true" aria-label="Instalar Pigeon Atlas"><div className="modal-top"><span className="eyebrow"><Smartphone size={15}/> INSTALAR APP</span><button className="icon-button" aria-label="Cerrar" onClick={() => setInstallHelp(false)}><X size={22}/></button></div><h2>Pigeon Atlas, siempre a mano.</h2><p>En iPhone: abrí el sitio en Safari, tocá Compartir y elegí Agregar a inicio. En Android: abrí el menú de Chrome y elegí Instalar aplicación o Agregar a pantalla principal. En escritorio: buscá el ícono de instalación en la barra de direcciones.</p><button className="primary full" onClick={() => setInstallHelp(false)}>Entendido</button></div></div>}</main>;
}
