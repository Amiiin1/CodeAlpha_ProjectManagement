import { Router } from 'express'
import { db } from '../db.js'
import { requireAuth } from '../auth.js'
import { emitToProject, notifyUsers } from '../realtime.js'
import { getMembership, getTaskRow, reindexColumn, shapeTask } from '../helpers.js'

const router = Router()
router.use(requireAuth)

/** Load the task and confirm the caller is on its project. */
function loadTask (req, res, next) {
  const task = getTaskRow(req.params.id)
  if (!task) return res.status(404).json({ error: 'Task not found.' })
  const membership = getMembership(task.project_id, req.userId)
  if (!membership) return res.status(403).json({ error: 'You do not have access to this task.' })
  req.task = task
  req.projectId = task.project_id
  req.membership = membership
  next()
}

const shapeComment = (row) => ({
  id: row.id,
  body: row.body,
  createdAt: row.created_at,
  author: { id: row.user_id, name: row.name, avatarColor: row.avatar_color },
})

function taskWithComments (taskId) {
  const comments = db.prepare(`
    SELECT cm.*, u.name, u.avatar_color FROM comments cm JOIN users u ON u.id = cm.user_id
    WHERE cm.task_id = ? ORDER BY cm.created_at, cm.id`).all(taskId).map(shapeComment)
  return { ...shapeTask(getTaskRow(taskId)), comments }
}

/** Cards assigned to the signed-in user, across every project they belong to. */
router.get('/', (req, res) => {
  const rows = db.prepare(`
    SELECT t.*, p.name AS project_name, p.color AS project_color, c.name AS column_name,
      a.id AS assignee_id_, a.name AS assignee_name, a.avatar_color AS assignee_color,
      cr.id AS creator_id_, cr.name AS creator_name, cr.avatar_color AS creator_color,
      (SELECT COUNT(*) FROM comments cm WHERE cm.task_id = t.id) AS comment_count
    FROM tasks t
    JOIN projects p ON p.id = t.project_id
    JOIN board_columns c ON c.id = t.column_id
    JOIN project_members pm ON pm.project_id = t.project_id AND pm.user_id = ?
    LEFT JOIN users a ON a.id = t.assignee_id
    LEFT JOIN users cr ON cr.id = t.created_by
    WHERE t.assignee_id = ?
    ORDER BY (t.due_date IS NULL), t.due_date, t.id
    LIMIT 40`).all(req.userId, req.userId)

  res.json({
    tasks: rows.map((row) => ({
      ...shapeTask(row),
      projectName: row.project_name,
      projectColor: row.project_color,
      columnName: row.column_name,
    })),
  })
})

router.get('/:id', loadTask, (req, res) => {
  res.json({ task: taskWithComments(req.task.id) })
})

router.patch('/:id', loadTask, (req, res) => {
  const task = req.task
  const fields = []
  const values = []
  const push = (sql, value) => { fields.push(sql); values.push(value) }

  if (typeof req.body.title === 'string' && req.body.title.trim()) push('title = ?', req.body.title.trim())
  if (typeof req.body.description === 'string') push('description = ?', req.body.description)
  if (['low', 'medium', 'high', 'urgent'].includes(req.body.priority)) push('priority = ?', req.body.priority)
  if ('dueDate' in req.body) push('due_date = ?', req.body.dueDate || null)
  if ('assigneeId' in req.body) push('assignee_id = ?', req.body.assigneeId ? Number(req.body.assigneeId) : null)
  if (!fields.length) return res.status(400).json({ error: 'Nothing to update.' })

  db.prepare(`UPDATE tasks SET ${fields.join(', ')}, updated_at = datetime('now') WHERE id = ?`).run(...values, task.id)
  const updated = shapeTask(getTaskRow(task.id))

  const assignedChanged = 'assigneeId' in req.body && Number(req.body.assigneeId || 0) !== Number(task.assignee_id || 0)
  if (assignedChanged && updated.assignee && updated.assignee.id !== req.userId) {
    const actor = db.prepare('SELECT name FROM users WHERE id = ?').get(req.userId)
    notifyUsers([updated.assignee.id], {
      actorId: req.userId,
      projectId: req.projectId,
      taskId: updated.id,
      type: 'task_assigned',
      message: `${actor.name} assigned you "${updated.title}"`,
    })
  }

  emitToProject(req.projectId, 'task:updated', { projectId: req.projectId, task: updated })
  res.json({ task: updated })
})

/** Drag and drop: move a task into a column at a given index, then renumber the column. */
router.post('/:id/move', loadTask, (req, res) => {
  const task = req.task
  const targetColumn = db
    .prepare('SELECT * FROM board_columns WHERE id = ? AND project_id = ?')
    .get(Number(req.body.columnId), req.projectId)
  if (!targetColumn) return res.status(400).json({ error: 'Unknown column for this project.' })

  const move = db.transaction(() => {
    db.prepare(`UPDATE tasks SET column_id = ?, updated_at = datetime('now') WHERE id = ?`).run(targetColumn.id, task.id)
    const ids = db.prepare('SELECT id FROM tasks WHERE column_id = ? AND id != ? ORDER BY position, id')
      .all(targetColumn.id, task.id).map((r) => r.id)
    const index = Math.max(0, Math.min(Number(req.body.position ?? ids.length), ids.length))
    ids.splice(index, 0, task.id)
    reindexColumn(targetColumn.id, ids)
    if (targetColumn.id !== task.column_id) {
      const remaining = db.prepare('SELECT id FROM tasks WHERE column_id = ? ORDER BY position, id')
        .all(task.column_id).map((r) => r.id)
      reindexColumn(task.column_id, remaining)
    }
  })
  move()

  const updated = shapeTask(getTaskRow(task.id))
  const moved = targetColumn.id !== task.column_id
  if (moved && updated.assignee && updated.assignee.id !== req.userId) {
    const actor = db.prepare('SELECT name FROM users WHERE id = ?').get(req.userId)
    notifyUsers([updated.assignee.id], {
      actorId: req.userId,
      projectId: req.projectId,
      taskId: updated.id,
      type: 'task_moved',
      message: `${actor.name} moved "${updated.title}" to ${targetColumn.name}`,
    })
  }

  emitToProject(req.projectId, 'task:moved', {
    projectId: req.projectId,
    task: updated,
    fromColumnId: task.column_id,
    toColumnId: targetColumn.id,
  })
  res.json({ task: updated })
})

router.delete('/:id', loadTask, (req, res) => {
  db.prepare('DELETE FROM tasks WHERE id = ?').run(req.task.id)
  emitToProject(req.projectId, 'task:deleted', { projectId: req.projectId, taskId: req.task.id, columnId: req.task.column_id })
  res.json({ ok: true })
})

router.post('/:id/comments', loadTask, (req, res) => {
  const body = String(req.body.body || '').trim()
  if (!body) return res.status(400).json({ error: 'Write something first.' })

  const info = db.prepare('INSERT INTO comments (task_id, user_id, body) VALUES (?, ?, ?)')
    .run(req.task.id, req.userId, body)
  const row = db.prepare('SELECT cm.*, u.name, u.avatar_color FROM comments cm JOIN users u ON u.id = cm.user_id WHERE cm.id = ?')
    .get(info.lastInsertRowid)
  const comment = shapeComment(row)

  const actor = db.prepare('SELECT name FROM users WHERE id = ?').get(req.userId)
  const recipients = [req.task.assignee_id, req.task.created_by].filter((id) => id && id !== req.userId)
  notifyUsers(recipients, {
    actorId: req.userId,
    projectId: req.projectId,
    taskId: req.task.id,
    type: 'comment',
    message: `${actor.name} commented on "${req.task.title}"`,
  })

  emitToProject(req.projectId, 'comment:created', { projectId: req.projectId, taskId: req.task.id, comment })
  res.status(201).json({ comment })
})

export default router
