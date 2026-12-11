import { Check, Comment, Users } from '../components/Icons'

/** Left-hand brand panel for the auth pages. */
export function AuthArt () {
  return (
    <aside className="auth-art">
      <div className="auth-brand">
        <span className="brand-mark lg">
          <svg width="24" height="24" viewBox="0 0 32 32" fill="none">
            <rect x="7" y="6" width="7" height="20" rx="2.5" fill="white" />
            <rect x="18" y="6" width="7" height="12" rx="2.5" fill="white" opacity="0.7" />
          </svg>
        </span>
        <span>
          <strong>ProjectHub</strong>
          <small>Collaborative project management</small>
        </span>
      </div>

      <div className="auth-copy">
        <h2>Plan the work.<br />Ship it together.</h2>
        <p>Boards, task cards, assignees and comments in one place, with updates that arrive the moment they happen.</p>

        <ul className="auth-points">
          <li><span className="point-icon"><Check size={14} /></span> Drag cards across Backlog, To Do, In Progress, Review and Done</li>
          <li><span className="point-icon"><Users size={14} /></span> Invite teammates to a project and assign work by name</li>
          <li><span className="point-icon"><Comment size={14} /></span> Comment on a card and see replies appear live</li>
        </ul>
      </div>

      <div className="auth-mock" aria-hidden="true">
        {['To Do', 'In Progress', 'Done'].map((title, i) => (
          <div className="mock-column" key={title}>
            <span>{title}</span>
            <div className="mock-card" style={{ animationDelay: `${i * 0.4}s` }} />
            <div className="mock-card short" style={{ animationDelay: `${i * 0.4 + 0.2}s` }} />
          </div>
        ))}
      </div>
    </aside>
  )
}
