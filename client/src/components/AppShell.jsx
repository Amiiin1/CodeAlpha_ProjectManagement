import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useWorkspace } from '../context/WorkspaceContext'
import { Avatar } from './Avatar'
import { Board, Logout, Menu, Plus } from './Icons'
import { NotificationBell } from './NotificationBell'
import { NewProjectModal } from './NewProjectModal'

export function AppShell () {
  const { user, logout } = useAuth()
  const { projects, reload } = useWorkspace()
  const [menuOpen, setMenuOpen] = useState(false)
  const [creating, setCreating] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()

  useEffect(() => {
    setMenuOpen(false)
  }, [location.pathname])

  return (
    <div className="shell">
      <aside className={`sidebar${menuOpen ? ' open' : ''}`}>
        <div className="brand">
          <span className="brand-mark">
            <svg width="20" height="20" viewBox="0 0 32 32" fill="none">
              <rect x="7" y="6" width="7" height="20" rx="2.5" fill="white" />
              <rect x="18" y="6" width="7" height="12" rx="2.5" fill="white" opacity="0.7" />
            </svg>
          </span>
          <span>
            <strong>ProjectHub</strong>
            <small>{user?.name?.split(' ')[0]}'s workspace</small>
          </span>
        </div>

        <nav className="nav">
          <NavLink to="/" end className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}>
            <Board /> Boards
          </NavLink>
        </nav>

        <div className="side-label">
          <span>Projects</span>
          <button className="icon-btn tiny" onClick={() => setCreating(true)} aria-label="New project"><Plus size={15} /></button>
        </div>

        <div className="project-list">
          {projects.length === 0 && <p className="empty-note">No projects yet.</p>}
          {projects.map((p) => (
            <NavLink
              key={p.id}
              to={`/projects/${p.id}`}
              className={({ isActive }) => `project-link${isActive ? ' active' : ''}`}
            >
              <span className="project-dot" style={{ background: p.color }} />
              <span className="project-link-name">{p.name}</span>
              <span className="project-link-count">{p.taskCount}</span>
            </NavLink>
          ))}
        </div>

        <button className="btn ghost block" onClick={() => setCreating(true)}>
          <Plus size={16} /> New project
        </button>

        <div className="side-user">
          <Avatar name={user?.name} color={user?.avatarColor} size={34} />
          <div className="side-user-text">
            <strong>{user?.name}</strong>
            <small>{user?.title}</small>
          </div>
          <button className="icon-btn" onClick={() => { logout(); navigate('/login') }} aria-label="Sign out" title="Sign out">
            <Logout />
          </button>
        </div>
      </aside>

      {menuOpen && <div className="sidebar-scrim" onClick={() => setMenuOpen(false)} />}

      <div className="shell-main">
        <header className="topbar">
          <button className="icon-btn menu-btn" onClick={() => setMenuOpen(true)} aria-label="Open menu"><Menu /></button>
          <div className="topbar-spacer" />
          <NotificationBell />
          <Avatar name={user?.name} color={user?.avatarColor} size={32} title={user?.email} />
        </header>
        <main className="page">
          <Outlet />
        </main>
      </div>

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
