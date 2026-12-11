import { initials } from '../lib/format'

export function Avatar ({ name, color = '#6366f1', size = 28, title, ring = false }) {
  return (
    <span
      className={`avatar${ring ? ' avatar-ring' : ''}`}
      title={title || name}
      style={{
        width: size,
        height: size,
        background: color,
        fontSize: Math.max(10, Math.round(size * 0.38)),
      }}
    >
      {initials(name)}
    </span>
  )
}

export function AvatarStack ({ people = [], max = 4, size = 26 }) {
  const shown = people.slice(0, max)
  const rest = people.length - shown.length
  return (
    <span className="avatar-stack">
      {shown.map((p) => (
        <Avatar key={p.id} name={p.name} color={p.avatarColor} size={size} title={`${p.name} · ${p.email}`} ring />
      ))}
      {rest > 0 && (
        <span className="avatar avatar-more" style={{ width: size, height: size, fontSize: Math.round(size * 0.34) }}>
          +{rest}
        </span>
      )}
    </span>
  )
}
