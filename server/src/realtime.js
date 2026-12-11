import { Server } from 'socket.io'
import { verifyToken } from './auth.js'
import { db } from './db.js'

let io = null

/** Attach Socket.IO to the HTTP server and authenticate every socket with the JWT. */
export function initRealtime (httpServer) {
  io = new Server(httpServer, {
    cors: { origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173', credentials: true },
  })

  // A socket only receives events for the user it belongs to and the projects they are a member of.
  io.use((socket, next) => {
    const token = socket.handshake.auth?.token
    const payload = token && verifyToken(token)
    if (!payload) return next(new Error('unauthorized'))
    socket.userId = payload.sub
    next()
  })

  io.on('connection', (socket) => {
    socket.join(`user:${socket.userId}`)
    const projects = db
      .prepare('SELECT project_id FROM project_members WHERE user_id = ?')
      .all(socket.userId)
    for (const p of projects) socket.join(`project:${p.project_id}`)

    socket.on('project:subscribe', (projectId) => {
      const member = db
        .prepare('SELECT 1 FROM project_members WHERE project_id = ? AND user_id = ?')
        .get(Number(projectId), socket.userId)
      if (member) socket.join(`project:${Number(projectId)}`)
    })
  })

  return io
}

export function emitToProject (projectId, event, payload) {
  if (io) io.to(`project:${Number(projectId)}`).emit(event, payload)
}

/** Persist a notification for each recipient and push it to their private room. */
export function notifyUsers (userIds, notification) {
  const ids = [...new Set(userIds)].filter(Boolean)
  const insert = db.prepare(`
    INSERT INTO notifications (user_id, actor_id, project_id, task_id, type, message)
    VALUES (@user_id, @actor_id, @project_id, @task_id, @type, @message)
  `)
  for (const userId of ids) {
    const info = insert.run({
      user_id: userId,
      actor_id: notification.actorId ?? null,
      project_id: notification.projectId ?? null,
      task_id: notification.taskId ?? null,
      type: notification.type,
      message: notification.message,
    })
    const row = db
      .prepare(`
        SELECT n.*, u.name AS actor_name, u.avatar_color AS actor_color
        FROM notifications n LEFT JOIN users u ON u.id = n.actor_id
        WHERE n.id = ?`)
      .get(info.lastInsertRowid)
    if (io) io.to(`user:${userId}`).emit('notification:new', shapeNotification(row))
  }
}

export function shapeNotification (row) {
  return {
    id: row.id,
    type: row.type,
    message: row.message,
    isRead: !!row.is_read,
    projectId: row.project_id,
    taskId: row.task_id,
    createdAt: row.created_at,
    actor: row.actor_id
      ? { id: row.actor_id, name: row.actor_name, avatarColor: row.actor_color }
      : null,
  }
}
