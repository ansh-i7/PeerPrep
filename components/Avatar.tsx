const palette = ['#6366f1', '#0ea5e9', '#f59e0b', '#ec4899', '#10b981', '#8b5cf6']

export default function Avatar({ name, size = 44 }: { name: string; size?: number }) {
  let h = 0
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) % palette.length

  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: '50%',
        background: palette[h],
        color: '#fff',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontWeight: 600,
        fontSize: Math.round(size * 0.4),
        flexShrink: 0,
      }}
    >
      {name.charAt(0).toUpperCase() || '?'}
    </div>
  )
}