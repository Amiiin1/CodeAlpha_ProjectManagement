import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../lib/api'
import { getSocket } from '../lib/socket'
import { relativeTime } from '../lib/format'
import { useToast } from '../context/ToastContext'
import { Avatar } from './Avatar'
import { Bell } from './Icons'

export function NotificationBell () {
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState([])
  const [unread, setUnread] = useState(0)
  const wrapRef = useRef(null)
  const navigate = useNavigate()
  const toast = useToast()

  const load = async () => {
    try {
      const data = await api('/notifications')
      setItems(data.notifications)
      setUnread(data.unread)
    } catch {
      /* ignore */
    }
  }

  useEffect(() => {
    load()
  }, [])

  useEffect(() => {
    const socket = getSocket()
    if (!socket) return
    const onNew = (notification) => {
      setItems((prev) => [notification, ...prev].slice(0, 30))
      setUnread((n) => n + 1)
      toast.push({
        title: 'New notification',
        message: notification.message,
        actor: notification.actor,
        onClick: notification.projectId
          ? () => navigate(`/projects/${notification.projectId}`)
          : undefined,
      })
    }
    socket.on('notification:new', onNew)
    return () => socket.off('notification:new', onNew)
  }, [navigate, toast])

  useEffect(() => {
    const onClick = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false)
    }
    document.addEventListener('mousedown', onClick)
    return () => document.removeEventListener('mousedown', onClick)
  }, [])

  const togglePanel = async () => {
    setOpen((o) => !o)
    if (!open) load()
  }

  const markAll = async () => {
    await api('/notifications/read-all', { method: 'POST' })
    setItems((prev) => prev.map((i) => ({ ...i, isRead: true })))
    setUnread(0)
  }

  return (
    <div className="bell-wrap" ref={wrapRef}>
      <button className={`icon-btn${open ? ' is-active' : ''}`} onClick={togglePanel} aria-label="Notifications">
        <Bell />
        {unread > 0 && <span className="bell-badge">{unread > 9 ? '9+' : unread}</span>}
      </button>

      {open && (
        <div className="dropdown">
          <header className="dropdown-head">
            <strong>Notifications</strong>
            {unread > 0 && <button className="link-btn" onClick={markAll}>Mark all read</button>}
          </header>
          <div className="dropdown-list">
            {items.length === 0 && <p className="empty-note">Nothing yet. Assignments, comments and moves land here.</p>}
            {items.map((n) => (
              <button
                key={n.id}
                className={`notif${n.isRead ? '' : ' unread'}`}
                onClick={() => {
                  api(`/notifications/${n.id}/read`, { method: 'POST' }).catch(() => {})
                  if (!n.isRead) setUnread((u) => Math.max(0, u - 1))
                  setItems((prev) => prev.map((i) => (i.id === n.id ? { ...i, isRead: true } : i)))
                  setOpen(false)
                  if (n.projectId) navigate(`/projects/${n.projectId}${n.taskId ? `?task=${n.taskId}` : ''}`)
                }}
              >
                {n.actor
                  ? <Avatar name={n.actor.name} color={n.actor.avatarColor} size={30} />
                  : <span className="notif-icon"><Bell size={15} /></span>}
                <span className="notif-text">
                  <span>{n.message}</span>
                  <time>{relativeTime(n.createdAt)}</time>
                </span>
                {!n.isRead && <span className="dot" />}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
