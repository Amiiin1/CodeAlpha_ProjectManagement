import { Router } from 'express'
import { db } from '../db.js'
import { requireAuth } from '../auth.js'
import { emitToProject, notifyUsers } from '../realtime.js'
import {
  listTasks, projectColumns, projectMembers, requireMember, shapeProject, shapeTask,
} from '../helpers.js'

const router = Router()
router.use(requireAuth)

const DEFAULT_COLUMNS = ['Backlog', 'To Do', 'In Progress', 'Review', 'Done']

function projectSummaryRows (userId) {
  return db.prepare(`
    SELECT p.*, pm.role,
      (SELECT COUNT(*) FROM project_members x WHERE x.project_id = p.id) AS member_count,
      (SELECT COUNT(*) FROM tasks t WHERE t.project_id = p.id) AS task_count,
      (SELECT COUNT(*) FROM tasks t JOIN board_columns c ON c.id = t.column_id
        WHERE t.project_id = p.id AND c.name = 'Done') AS done_count
    FROM projects p
    JOIN project_members pm ON pm.project_id = p.id AND pm.user_id = ?
    ORDER BY p.created_at DESC, p.id DESC`)
    .all(userId)
}

router.get('/', (req, res) => {
  const projects = projectSummaryRows(req.userId).map((row) =>
    shapeProject({ ...row, members: projectMembers(row.id) })
  )
  res.json({ projects })
})

router.post('/', (req, res) => {
  const name = String(req.body.name || '').trim()
  const description = String(req.body.description || '').trim()
  const color = String(req.body.color || '#6366f1')
  if (name.length < 2) return res.status(400).json({ error: 'Give the project a name.' })

  const create = db.transaction(() => {
    const info = db
      .prepare('INSERT INTO projects (name, description, color, owner_id) VALUES (?, ?, ?, ?)')
      .run(name, description, color, req.userId)
    const projectId = info.lastInsertRowid
    db.prepare('INSERT INTO project_members (project_id, user_id, role) VALUES (?, ?, ?)')
      .run(projectId, req.userId, 'owner')
    const insertColumn = db.prepare('INSERT INTO board_columns (project_id, name, position) VALUES (?, ?, ?)')
    DEFAULT_COLUMNS.forEach((col, i) => insertColumn.run(projectId, col, i))
    return projectId
  })

  const projectId = create()
  const row = projectSummaryRows(req.userId).find((p) => p.id === projectId)
  res.status(201).json({ project: shapeProject({ ...row, members: projectMembers(projectId) }) })
})

router.get('/:id', requireMember(), (req, res) => {
  const row = db.prepare(`
    SELECT p.*, pm.role,
      (SELECT COUNT(*) FROM project_members x WHERE x.project_id = p.id) AS member_count,
      (SELECT COUNT(*) FROM tasks t WHERE t.project_id = p.id) AS task_count,
      (SELECT COUNT(*) FROM tasks t JOIN board_columns c ON c.id = t.column_id
        WHERE t.project_id = p.id AND c.name = 'Done') AS done_count
    FROM projects p JOIN project_members pm ON pm.project_id = p.id AND pm.user_id = ?
    WHERE p.id = ?`).get(req.userId, req.projectId)

  res.json({
    project: shapeProject({ ...row, members: projectMembers(req.projectId) }),
    columns: projectColumns(req.projectId),
    tasks: listTasks(req.projectId),
  })
})

router.patch('/:id', requireMember(), (req, res) => {
  const fields = []
  const values = []
  if (typeof req.body.name === 'string' && req.body.name.trim()) { fields.push('name = ?'); values.push(req.body.name.trim()) }
  if (typeof req.body.description === 'string') { fields.push('description = ?'); values.push(req.body.description) }
  if (typeof req.body.color === 'string') { fields.push('color = ?'); values.push(req.body.color) }
  if (!fields.length) return res.status(400).json({ error: 'Nothing to update.' })

  db.prepare(`UPDATE projects SET ${fields.join(', ')} WHERE id = ?`).run(...values, req.projectId)
  emitToProject(req.projectId, 'project:updated', { projectId: req.projectId })
  res.json({ ok: true })
})

router.delete('/:id', requireMember(), (req, res) => {
  if (req.membership.role !== 'owner') {
    return res.status(403).json({ error: 'Only the project owner can delete this project.' })
  }
  db.prepare('DELETE FROM projects WHERE id = ?').run(req.projectId)
  emitToProject(req.projectId, 'project:deleted', { projectId: req.projectId })
  res.json({ ok: true })
})

/* ---------------------------------------------------------------- members */

router.post('/:id/members', requireMember(), (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase()
  const user = email
    ? db.prepare('SELECT * FROM users WHERE email = ?').get(email)
    : db.prepare('SELECT * FROM users WHERE id = ?').get(Number(req.body.userId))

  if (!user) return res.status(404).json({ error: 'No account with that email. They need to sign up first.' })
  const already = db.prepare('SELECT 1 FROM project_members WHERE project_id = ? AND user_id = ?').get(req.projectId, user.id)
  if (already) return res.status(409).json({ error: `${user.name} is already on this project.` })

  db.prepare('INSERT INTO project_members (project_id, user_id, role) VALUES (?, ?, ?)')
    .run(req.projectId, user.id, 'member')

  const actor = db.prepare('SELECT name FROM users WHERE id = ?').get(req.userId)
  const project = db.prepare('SELECT name FROM projects WHERE id = ?').get(req.projectId)
  notifyUsers([user.id], {
    actorId: req.userId,
    projectId: req.projectId,
    type: 'member_added',
    message: `${actor.name} added you to "${project.name}"`,
  })

  const members = projectMembers(req.projectId)
  emitToProject(req.projectId, 'project:members', { projectId: req.projectId, members })
  res.status(201).json({ members })
})

router.delete('/:id/members/:userId', requireMember(), (req, res) => {
  const targetId = Number(req.params.userId)
  const target = db.prepare('SELECT * FROM project_members WHERE project_id = ? AND user_id = ?').get(req.projectId, targetId)
  if (!target) return res.status(404).json({ error: 'That person is not on this project.' })
  if (target.role === 'owner') return res.status(400).json({ error: 'The owner cannot be removed from the project.' })
  if (targetId !== req.userId && req.membership.role !== 'owner') {
    return res.status(403).json({ error: 'Only the project owner can remove other members.' })
  }
  db.prepare('UPDATE tasks SET assignee_id = NULL WHERE project_id = ? AND assignee_id = ?').run(req.projectId, targetId)
  db.prepare('DELETE FROM project_members WHERE project_id = ? AND user_id = ?').run(req.projectId, targetId)

  const members = projectMembers(req.projectId)
  emitToProject(req.projectId, 'project:members', { projectId: req.projectId, members })
  emitToProject(req.projectId, 'project:updated', { projectId: req.projectId })
  res.json({ members })
})

/* ---------------------------------------------------------------- columns */

router.post('/:id/columns', requireMember(), (req, res) => {
  const name = String(req.body.name || '').trim()
  if (!name) return res.status(400).json({ error: 'Column needs a name.' })
  const next = db.prepare('SELECT COALESCE(MAX(position), -1) + 1 AS p FROM board_columns WHERE project_id = ?').get(req.projectId).p
  const info = db.prepare('INSERT INTO board_columns (project_id, name, position) VALUES (?, ?, ?)').run(req.projectId, name, next)
  const column = db.prepare('SELECT * FROM board_columns WHERE id = ?').get(info.lastInsertRowid)
  emitToProject(req.projectId, 'column:created', { projectId: req.projectId, column })
  res.status(201).json({ column })
})

/* ------------------------------------------------------------------ tasks */

router.post('/:id/tasks', requireMember(), (req, res) => {
  const title = String(req.body.title || '').trim()
  if (!title) return res.status(400).json({ error: 'Task needs a title.' })

  const columnId = Number(req.body.columnId) || projectColumns(req.projectId)[0]?.id
  const column = db.prepare('SELECT * FROM board_columns WHERE id = ? AND project_id = ?').get(columnId, req.projectId)
  if (!column) return res.status(400).json({ error: 'Unknown column for this project.' })

  const next = db.prepare('SELECT COALESCE(MAX(position), -1) + 1 AS p FROM tasks WHERE column_id = ?').get(column.id).p
  const info = db.prepare(`
    INSERT INTO tasks (project_id, column_id, title, description, priority, assignee_id, created_by, due_date, position)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(
      req.projectId,
      column.id,
      title,
      String(req.body.description || ''),
      ['low', 'medium', 'high', 'urgent'].includes(req.body.priority) ? req.body.priority : 'medium',
      req.body.assigneeId ? Number(req.body.assigneeId) : null,
      req.userId,
      req.body.dueDate || null,
      next
    )

  const task = shapeTask(db.prepare(`
    SELECT t.*, a.id AS assignee_id_, a.name AS assignee_name, a.avatar_color AS assignee_color,
           c.id AS creator_id_, c.name AS creator_name, c.avatar_color AS creator_color, 0 AS comment_count
    FROM tasks t LEFT JOIN users a ON a.id = t.assignee_id LEFT JOIN users c ON c.id = t.created_by
    WHERE t.id = ?`).get(info.lastInsertRowid))

  if (task.assignee && task.assignee.id !== req.userId) {
    const actor = db.prepare('SELECT name FROM users WHERE id = ?').get(req.userId)
    notifyUsers([task.assignee.id], {
      actorId: req.userId,
      projectId: req.projectId,
      taskId: task.id,
      type: 'task_assigned',
      message: `${actor.name} assigned you "${task.title}"`,
    })
  }

  emitToProject(req.projectId, 'task:created', { projectId: req.projectId, task })
  res.status(201).json({ task })
})

export default router
