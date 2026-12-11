import { useEffect, useRef, useState } from 'react'
import { api } from '../lib/api'
import { getSocket } from '../lib/socket'
import { PRIORITIES, relativeTime } from '../lib/format'
import { Avatar } from './Avatar'
import { Calendar, Check, Comment, Trash, X } from './Icons'

// The POST response and the socket echo both carry the same comment, so merge by id
// instead of appending twice.
const mergeComment = (prev, comment) => {
  if (!prev) return prev
  const list = prev.comments || []
  if (list.some((c) => c.id === comment.id)) return prev
  return { ...prev, comments: [...list, comment], commentCount: (prev.commentCount || 0) + 1 }
}

export function TaskPanel ({ taskId, members, columns, onClose, onChange, onDeleted }) {
  const [task, setTask] = useState(null)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [savedHint, setSavedHint] = useState('')
  const commentsEnd = useRef(null)

  useEffect(() => {
    let alive = true
    api(`/tasks/${taskId}`)
      .then(({ task }) => {
        if (!alive) return
        setTask(task)
        setTitle(task.title)
        setDescription(task.description || '')
      })
      .catch((err) => alive && setError(err.message))
    return () => {
      alive = false
    }
  }, [taskId])

  // Live comments and field changes from teammates.
  useEffect(() => {
    const socket = getSocket()
    if (!socket) return
    const onComment = ({ taskId: id, comment }) => {
      if (id !== taskId) return
      setTask((prev) => mergeComment(prev, comment))
    }
    const onUpdated = ({ task: updated }) => {
      if (updated.id !== taskId) return
      setTask((prev) => (prev ? { ...prev, ...updated } : prev))
    }
    socket.on('comment:created', onComment)
    socket.on('task:updated', onUpdated)
    return () => {
      socket.off('comment:created', onComment)
      socket.off('task:updated', onUpdated)
    }
  }, [taskId])

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  const flash = (message) => {
    setSavedHint(message)
    setTimeout(() => setSavedHint(''), 1600)
  }

  const patch = async (body, hint = 'Saved') => {
    try {
      const { task: updated } = await api(`/tasks/${taskId}`, { method: 'PATCH', body })
      setTask((prev) => ({ ...prev, ...updated }))
      onChange(updated)
      flash(hint)
    } catch (err) {
      setError(err.message)
    }
  }

  const saveTitle = () => {
    const next = title.trim()
    if (!next) return setTitle(task.title)
    if (next !== task.title) patch({ title: next })
  }

  const saveDescription = () => {
    if (description !== (task.description || '')) patch({ description })
  }

  const changeColumn = async (columnId) => {
    try {
      const { task: updated } = await api(`/tasks/${taskId}/move`, {
        method: 'POST',
        body: { columnId: Number(columnId), position: 0 },
      })
      setTask((prev) => ({ ...prev, ...updated }))
      onChange(updated)
      flash('Moved')
    } catch (err) {
      setError(err.message)
    }
  }

  const addComment = async (e) => {
    e?.preventDefault()
    if (!draft.trim() || sending) return
    setSending(true)
    try {
      const { comment } = await api(`/tasks/${taskId}/comments`, { method: 'POST', body: { body: draft.trim() } })
      setTask((prev) => mergeComment(prev, comment))
      setDraft('')
      requestAnimationFrame(() => commentsEnd.current?.scrollIntoView({ behavior: 'smooth' }))
    } catch (err) {
      setError(err.message)
    } finally {
      setSending(false)
    }
  }

  const remove = async () => {
    if (!window.confirm('Delete this task? Comments on it go too.')) return
    try {
      await api(`/tasks/${taskId}`, { method: 'DELETE' })
      onDeleted(taskId)
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <div className="overlay overlay-right" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <aside className="task-panel" role="dialog" aria-modal="true" aria-label="Task details">
        {!task ? (
          <div className="panel-loading">{error || 'Loading task…'}</div>
        ) : (
          <>
            <header className="panel-head">
              <span className="panel-eyebrow">
                {columns.find((c) => c.id === task.columnId)?.name || 'Task'}
                <span className="dot-sep" />#{task.id}
              </span>
              <div className="panel-head-actions">
                {savedHint && <span className="saved-hint"><Check size={13} /> {savedHint}</span>}
                <button className="icon-btn danger" onClick={remove} title="Delete task" aria-label="Delete task"><Trash /></button>
                <button className="icon-btn" onClick={onClose} aria-label="Close"><X /></button>
              </div>
            </header>

            <div className="panel-scroll">
              <input
                className="task-title-input"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                onBlur={saveTitle}
                onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
              />

              <div className="meta-grid">
                <label className="meta-item">
                  <span>Assignee</span>
                  <select
                    value={task.assignee?.id ?? ''}
                    onChange={(e) => patch({ assigneeId: e.target.value ? Number(e.target.value) : null }, 'Assignee updated')}
                  >
                    <option value="">Unassigned</option>
                    {members.map((m) => (
                      <option key={m.id} value={m.id}>{m.name}</option>
                    ))}
                  </select>
                </label>

                <label className="meta-item">
                  <span>Priority</span>
                  <select value={task.priority} onChange={(e) => patch({ priority: e.target.value })}>
                    {PRIORITIES.map((p) => (
                      <option key={p.value} value={p.value}>{p.label}</option>
                    ))}
                  </select>
                </label>

                <label className="meta-item">
                  <span>Due date</span>
                  <input
                    type="date"
                    value={task.dueDate || ''}
                    onChange={(e) => patch({ dueDate: e.target.value || null })}
                  />
                </label>

                <label className="meta-item">
                  <span>Column</span>
                  <select value={task.columnId} onChange={(e) => changeColumn(e.target.value)}>
                    {columns.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </label>
              </div>

              <section className="panel-section">
                <h3>Description</h3>
                <textarea
                  rows={5}
                  value={description}
                  placeholder="Add context, links or acceptance criteria…"
                  onChange={(e) => setDescription(e.target.value)}
                  onBlur={saveDescription}
                />
              </section>

              <section className="panel-section">
                <h3><Comment size={15} /> Comments <span className="count">{task.comments?.length || 0}</span></h3>

                <div className="comments">
                  {task.comments?.length === 0 && <p className="empty-note">No comments yet. Start the conversation.</p>}
                  {task.comments?.map((c) => (
                    <div className="comment" key={c.id}>
                      <Avatar name={c.author.name} color={c.author.avatarColor} size={30} />
                      <div className="comment-body">
                        <div className="comment-head">
                          <strong>{c.author.name}</strong>
                          <time>{relativeTime(c.createdAt)}</time>
                        </div>
                        <p>{c.body}</p>
                      </div>
                    </div>
                  ))}
                  <div ref={commentsEnd} />
                </div>

                <form className="comment-form" onSubmit={addComment}>
                  <textarea
                    rows={2}
                    value={draft}
                    placeholder="Write a comment…"
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) addComment(e)
                    }}
                  />
                  <div className="comment-actions">
                    <span className="hint"><Calendar size={13} /> Created {relativeTime(task.createdAt)} · Ctrl + Enter to send</span>
                    <button type="submit" className="btn primary sm" disabled={!draft.trim() || sending}>
                      {sending ? 'Sending…' : 'Comment'}
                    </button>
                  </div>
                </form>
              </section>

              {error && <p className="form-error">{error}</p>}
            </div>
          </>
        )}
      </aside>
    </div>
  )
}
