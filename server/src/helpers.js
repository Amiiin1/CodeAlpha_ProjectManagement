import { db } from './db.js'

export const AVATAR_COLORS = ['#6366f1', '#ec4899', '#f97316', '#10b981', '#0ea5e9', '#8b5cf6', '#ef4444', '#14b8a6']

export function getMembership (projectId, userId) {
  return db
    .prepare('SELECT * FROM project_members WHERE project_id = ? AND user_id = ?')
    .get(Number(projectId), Number(userId))
}

/** Express middleware factory: 403 unless the signed-in user belongs to :projectId (or :id). */
export function requireMember (param = 'id') {
  return (req, res, next) => {
    const projectId = Number(req.params[param])
    if (!Number.isInteger(projectId)) return res.status(400).json({ error: 'Invalid project id.' })
    const membership = getMembership(projectId, req.userId)
    if (!membership) return res.status(403).json({ error: 'You do not have access to this project.' })
    req.projectId = projectId
    req.membership = membership
    next()
  }
}

export function projectMembers (projectId) {
  return db
    .prepare(`
      SELECT u.id, u.name, u.email, u.title, u.avatar_color AS avatarColor, pm.role, pm.joined_at AS joinedAt
      FROM project_members pm JOIN users u ON u.id = pm.user_id
      WHERE pm.project_id = ?
      ORDER BY CASE pm.role WHEN 'owner' THEN 0 ELSE 1 END, u.name COLLATE NOCASE`)
    .all(projectId)
}

const taskSelect = `
  SELECT t.*,
    a.id AS assignee_id_, a.name AS assignee_name, a.avatar_color AS assignee_color,
    c.id AS creator_id_, c.name AS creator_name, c.avatar_color AS creator_color,
    (SELECT COUNT(*) FROM comments cm WHERE cm.task_id = t.id) AS comment_count
  FROM tasks t
  LEFT JOIN users a ON a.id = t.assignee_id
  LEFT JOIN users c ON c.id = t.created_by
`

export function shapeTask (row) {
  if (!row) return null
  return {
    id: row.id,
    projectId: row.project_id,
    columnId: row.column_id,
    title: row.title,
    description: row.description,
    priority: row.priority,
    dueDate: row.due_date,
    position: row.position,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    commentCount: row.comment_count ?? 0,
    assignee: row.assignee_id_
      ? { id: row.assignee_id_, name: row.assignee_name, avatarColor: row.assignee_color }
      : null,
    createdBy: row.creator_id_
      ? { id: row.creator_id_, name: row.creator_name, avatarColor: row.creator_color }
      : null,
  }
}

export const getTaskRow = (taskId) => db.prepare(`${taskSelect} WHERE t.id = ?`).get(Number(taskId))

export const listTasks = (projectId) =>
  db.prepare(`${taskSelect} WHERE t.project_id = ? ORDER BY t.column_id, t.position`).all(projectId).map(shapeTask)

export const projectColumns = (projectId) =>
  db.prepare('SELECT * FROM board_columns WHERE project_id = ? ORDER BY position, id').all(projectId)

export function reindexColumn (columnId, orderedIds) {
  const update = db.prepare('UPDATE tasks SET position = ? WHERE id = ? AND column_id = ?')
  orderedIds.forEach((id, index) => update.run(index, id, columnId))
}

export function shapeProject (row) {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    color: row.color,
    ownerId: row.owner_id,
    createdAt: row.created_at,
    memberCount: row.member_count,
    taskCount: row.task_count,
    doneCount: row.done_count,
    role: row.role,
    members: row.members,
  }
}
