import { Router } from 'express'
import { db } from '../db.js'
import { requireAuth } from '../auth.js'
import { shapeNotification } from '../realtime.js'

const router = Router()
router.use(requireAuth)

router.get('/', (req, res) => {
  const rows = db.prepare(`
    SELECT n.*, u.name AS actor_name, u.avatar_color AS actor_color
    FROM notifications n LEFT JOIN users u ON u.id = n.actor_id
    WHERE n.user_id = ? ORDER BY n.created_at DESC, n.id DESC LIMIT 30`).all(req.userId)
  const unread = db.prepare('SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND is_read = 0').get(req.userId).n
  res.json({ notifications: rows.map(shapeNotification), unread })
})

router.post('/:id/read', (req, res) => {
  db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?').run(Number(req.params.id), req.userId)
  res.json({ ok: true })
})

router.post('/read-all', (req, res) => {
  db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(req.userId)
  res.json({ ok: true })
})

export default router
