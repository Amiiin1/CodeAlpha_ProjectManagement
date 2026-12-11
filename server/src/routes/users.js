import { Router } from 'express'
import { db } from '../db.js'
import { requireAuth } from '../auth.js'

const router = Router()
router.use(requireAuth)

/** Directory used by the "add member" search box. */
router.get('/', (req, res) => {
  const q = String(req.query.search || '').trim()
  const rows = q
    ? db.prepare(`
        SELECT id, name, email, title, avatar_color AS avatarColor FROM users
        WHERE name LIKE ? OR email LIKE ? ORDER BY name COLLATE NOCASE LIMIT 10`)
        .all(`%${q}%`, `%${q}%`)
    : db.prepare(`
        SELECT id, name, email, title, avatar_color AS avatarColor FROM users
        WHERE id != ? ORDER BY name COLLATE NOCASE LIMIT 10`).all(req.userId)
  res.json({ users: rows })
})

export default router
