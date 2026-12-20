// Piezas de presentación: tarjeta, cabecera de pantalla, indicador, barra y leyenda.
import type { ReactNode } from 'react';

export function Card({ title, subtitle, children, className = '' }: { title?: string; subtitle?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`card ${className}`}>
      {(title || subtitle) && (
        <header className="card-head">
          {title && <h2 className="card-title">{title}</h2>}
          {subtitle && <p className="card-sub">{subtitle}</p>}
        </header>
      )}
      {children}
    </section>
  );
}

export function ScreenHeader({ kicker, title }: { kicker: string; title: string }) {
  return (
    <header className="screen-head">
      <small>{kicker}</small>
      <h1>{title}</h1>
    </header>
  );
}

export function Kpi({ label, value, color, tag, tagTone }: { label: string; value: string; color: string; tag?: string; tagTone?: 'pos' | 'neg' }) {
  return (
    <div className="kpi">
      <span className="label">
        <i className="dot" style={{ background: color }} />
        {label}
      </span>
      <span className="figure num">{value}</span>
      {tag && <span className={`tag ${tagTone ?? ''}`}>{tag}</span>}
    </div>
  );
}

/** Barra horizontal con título y valor. `fill` de 0 a 1. */
export function BarRow({ title, value, fill, color, icon, badge }: { title: ReactNode; value: ReactNode; fill: number; color: string; icon?: ReactNode; badge?: ReactNode }) {
  return (
    <div className="bar-row">
      <div className="bar-row-head">
        <b>
          {icon}
          {title}
          {badge}
        </b>
        <span className="num">{value}</span>
      </div>
      <div className="bar">
        <i style={{ width: `${Math.max(0, Math.min(1, fill)) * 100}%`, background: color }} />
      </div>
    </div>
  );
}

export function Legend({ items }: { items: { color: string; label: string; dashed?: boolean }[] }) {
  return (
    <div className="legend">
      {items.map((i) => (
        <span key={i.label}>
          <i className="dot" style={i.dashed ? { border: `1.5px dashed ${i.color}`, background: 'transparent' } : { background: i.color }} />
          {i.label}
        </span>
      ))}
    </div>
  );
}
