import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../lib/api'
import { useAuth } from '../context/AuthContext'
import { useWorkspace } from '../context/WorkspaceContext'
import { AvatarStack } from '../components/Avatar'
import { NewProjectModal } from '../components/NewProjectModal'
import { ArrowRight, Check, Plus } from '../components/Icons'
import { dueLabel } from '../lib/format'

const greeting = () => {
  const hour = new Date().getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 18) return 'Good afternoon'
  return 'Good evening'
}

export function Dashboard () {
  const { user } = useAuth()
  const { projects, loading, reload } = useWorkspace()
  const [mine, setMine] = useState([])
  const [creating, setCreating] = useState(false)
  const navigate = useNavigate()

  useEffect(() => {
    api('/tasks?mine=1')
      .then(({ tasks }) => setMine(tasks))
      .catch(() => setMine([]))
  }, [projects.length])

  const stats = useMemo(() => {
    const open = projects.reduce((sum, p) => sum + (p.taskCount - p.doneCount), 0)
    const done = projects.reduce((sum, p) => sum + p.doneCount, 0)
    const people = new Set(projects.flatMap((p) => p.members.map((m) => m.id)))
    return [
      { label: 'Projects', value: projects.length },
      { label: 'Open cards', value: open },
      { label: 'Completed', value: done },
      { label: 'Teammates', value: people.size },
    ]
  }, [projects])

  const today = new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })

  return (
    <div className="dashboard">
      <header className="dash-head">
        <div>
          <p className="eyebrow">{today}</p>
          <h1>{greeting()}, {user?.name?.split(' ')[0]}</h1>
          <p className="dash-sub">Here is where your boards stand today.</p>
        </div>
        <button className="btn primary" onClick={() => setCreating(true)}>
          <Plus size={16} /> New project
        </button>
      </header>

      <div className="stat-row">
        {stats.map((s) => (
          <div className="stat" key={s.label}>
            <span className="stat-value">{s.value}</span>
            <span className="stat-label">{s.label}</span>
          </div>
        ))}
      </div>

      <section className="section">
        <div className="section-head">
          <h2>Your boards</h2>
          <span className="section-note">{projects.length} active</span>
        </div>

        {loading && <div className="project-grid">{[0, 1, 2].map((i) => <div className="project-card skeleton" key={i} />)}</div>}

        {!loading && projects.length === 0 && (
          <div className="empty-state">
            <h3>No boards yet</h3>
            <p>Create a project to get a board with five columns ready to use.</p>
            <button className="btn primary" onClick={() => setCreating(true)}>Create your first project</button>
          </div>
        )}

        <div className="project-grid">
          {projects.map((p) => {
            const progress = p.taskCount ? Math.round((p.doneCount / p.taskCount) * 100) : 0
            return (
              <Link className="project-card" to={`/projects/${p.id}`} key={p.id}>
                <div className="project-card-top">
                  <span className="project-badge" style={{ background: `${p.color}1a`, color: p.color }}>
                    {p.name.slice(0, 1).toUpperCase()}
                  </span>
                  <span className={`role role-${p.role}`}>{p.role}</span>
                </div>
                <h3>{p.name}</h3>
                <p className="project-card-desc">{p.description || 'No description yet.'}</p>

                <div className="progress-bar slim">
                  <span style={{ width: `${progress}%`, background: p.color }} />
                </div>
                <div className="project-card-meta">
                  <span>{p.doneCount}/{p.taskCount} done</span>
                  <span>{progress}%</span>
                </div>

                <div className="project-card-foot">
                  <AvatarStack people={p.members} size={24} max={4} />
                  <span className="open-link">Open board <ArrowRight size={14} /></span>
                </div>
              </Link>
            )
          })}
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <h2>Assigned to you</h2>
          <span className="section-note">{mine.length} cards</span>
        </div>

        {mine.length === 0 ? (
          <div className="empty-state slim">
            <p>Nothing assigned to you right now.</p>
          </div>
        ) : (
          <ul className="my-work">
            {mine.map((t) => {
              const due = dueLabel(t.dueDate)
              return (
                <li key={t.id}>
                  <Link to={`/projects/${t.projectId}?task=${t.id}`}>
                    <span className="work-dot" style={{ background: t.projectColor }} />
                    <span className="work-title">{t.title}</span>
                    <span className="work-project">{t.projectName}</span>
                    <span className={`pill priority-${t.priority}`}>{t.priority}</span>
                    {due && t.columnName !== 'Done' && <span className={`chip due-${due.tone}`}>{due.text}</span>}
                    {t.columnName === 'Done' && <span className="chip done"><Check size={13} /> done</span>}
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      {creating && (
        <NewProjectModal
          onClose={() => setCreating(false)}
          onCreated={(project) => {
            setCreating(false)
            reload()
            navigate(`/projects/${project.id}`)
          }}
        />
      )}
    </div>
  )
}
