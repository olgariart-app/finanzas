// Barra apilada al 100 % (reparto).
export function StackBar({ parts, label }: { parts: { color: string; value: number; name: string }[]; label: string }) {
  return (
    <div className="stack-bar" role="img" aria-label={`${label}: ${parts.map((p) => `${p.name} ${Math.round(p.value)} %`).join(', ')}`}>
      {parts.filter((p) => p.value > 0).map((p) => (
        <i key={p.name} style={{ width: `${p.value}%`, background: p.color }} />
      ))}
    </div>
  );
}
