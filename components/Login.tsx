'use client';
import { useState, type FormEvent } from 'react';
import { ArrowRight, LockKeyhole, MapPin, Radio } from 'lucide-react';
export default function Login() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setError(''); setBusy(true);
    const fields = new FormData(e.currentTarget);
    try {
      const res = await fetch('/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: fields.get('username'), password: fields.get('password') }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      window.location.replace('/');
    } catch (err) { setError(err instanceof Error ? err.message : 'No se pudo ingresar.'); setBusy(false); }
  }
  return <main className="login-page"><section className="login-art"><div className="login-grid"/><div className="brand brand-light"><span className="brand-logo"><img src="/icons/icon-192.png" alt=""/></span><span>Pigeon Atlas<small>ARCHIVO DE CAMPO</small></span></div><div className="art-content"><span className="eyebrow"><Radio size={15}/> PROYECTO COLUMBA / 001</span><h1>La ciudad tiene<br/>sus <em>testigos.</em></h1><p>Un pequeño archivo de grandes encuentros. Una paloma a la vez.</p><div className="specimen"><img src="/icons/original.jpg" alt="Ilustración de una paloma con componentes electrónicos"/><div><span>FIG. 01</span><span>Columba livia · Unidad de observación</span></div></div></div><div className="art-footer"><MapPin size={16}/> CUADERNO DE CAMPO GLOBAL <span>EST. 2026</span></div></section><section className="login-side"><div className="login-card"><div className="mobile-brand brand"><span className="brand-logo"><img src="/icons/icon-192.png" alt=""/></span><span>Pigeon Atlas<small>ARCHIVO DE CAMPO</small></span></div><span className="eyebrow muted"><LockKeyhole size={14}/> ACCESO PRIVADO</span><h2>Hola, observador.</h2><p>Tu próximo avistamiento te espera.</p><form onSubmit={submit}><label htmlFor="user">Usuario</label><input id="user" name="username" autoComplete="username" required maxLength={256} placeholder="Tu usuario"/><label htmlFor="pass">Contraseña</label><input id="pass" name="password" type="password" autoComplete="current-password" required maxLength={1024} placeholder="Tu contraseña"/>{error && <p role="alert" className="error">{error}</p>}<button className="primary full" disabled={busy}>{busy ? 'Ingresando…' : 'Entrar al atlas'}<ArrowRight size={18}/></button></form><div className="login-note"><LockKeyhole size={15}/> Tu sesión queda guardada en este dispositivo.</div></div></section></main>;
}
