import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import { useAuth } from '../context/AuthContext'
import { Avatar } from './Avatar'
import { Modal } from './Modal'
import { Plus, Search, Trash } from './Icons'

export function MembersModal ({ project, onClose, onChanged }) {
  const { user } = useAuth()
  const [query, setQuery] = useState('')
  const [suggestions, setSuggestions] = useState([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [members, setMembers] = useState(project.members)

  const isOwner = project.members.find((m) => m.id === user.id)?.role === 'owner'
  const memberIds = new Set(members.map((m) => m.id))

  useEffect(() => {
    let alive = true
    const handle = setTimeout(async () => {
      try {
        const { users } = await api(`/users${query ? `?search=${encodeURIComponent(query)}` : ''}`)
        if (alive) setSuggestions(users.filter((u) => !memberIds.has(u.id)))
      } catch {
        /* ignore */
      }
    }, 220)
    return () => {
      alive = false
      clearTimeout(handle)
    }
  }, [query, members.length])

  const invite = async (payload) => {
    setBusy(true)
    setError('')
    try {
      const { members } = await api(`/projects/${project.id}/members`, { method: 'POST', body: payload })
      setMembers(members)
      onChanged(members)
      setQuery('')
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const remove = async (memberId) => {
    setBusy(true)
    setError('')
    try {
      const { members } = await api(`/projects/${project.id}/members/${memberId}`, { method: 'DELETE' })
      setMembers(members)
      onChanged(members)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const looksLikeEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(query.trim())

  return (
    <Modal
      title="Project members"
      subtitle={`${members.length} ${members.length === 1 ? 'person' : 'people'} can see this board`}
      onClose={onClose}
      width={520}
    >
      <div className="member-list">
        {members.map((m) => (
          <div className="member-row" key={m.id}>
            <Avatar name={m.name} color={m.avatarColor} size={36} />
            <div className="member-text">
              <strong>{m.name} {m.id === user.id && <span className="you">you</span>}</strong>
              <small>{m.email}</small>
            </div>
            <span className={`role role-${m.role}`}>{m.role}</span>
            {isOwner && m.role !== 'owner' && (
              <button className="icon-btn danger" onClick={() => remove(m.id)} disabled={busy} title={`Remove ${m.name}`}>
                <Trash />
              </button>
            )}
          </div>
        ))}
      </div>

      <div className="invite-block">
        <h3>Add someone</h3>
        <div className="search-input">
          <Search />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name or type an email"
            onKeyDown={(e) => {
              if (e.key === 'Enter' && looksLikeEmail) invite({ email: query.trim() })
            }}
          />
        </div>

        {looksLikeEmail && !suggestions.some((s) => s.email === query.trim().toLowerCase()) && (
          <button className="suggestion" onClick={() => invite({ email: query.trim() })} disabled={busy}>
            <span className="suggestion-icon"><Plus size={15} /></span>
            <span className="member-text">
              <strong>Add {query.trim()}</strong>
              <small>They need an account already</small>
            </span>
          </button>
        )}

        {suggestions.map((s) => (
          <button key={s.id} className="suggestion" onClick={() => invite({ email: s.email })} disabled={busy}>
            <Avatar name={s.name} color={s.avatarColor} size={30} />
            <span className="member-text">
              <strong>{s.name}</strong>
              <small>{s.email} · {s.title}</small>
            </span>
            <span className="add-tag">Add</span>
          </button>
        ))}

        {suggestions.length === 0 && !looksLikeEmail && query && (
          <p className="empty-note">No matching accounts. They can sign up first, then you can add them.</p>
        )}
        {error && <p className="form-error">{error}</p>}
      </div>
    </Modal>
  )
}
