import 'dotenv/config'
import bcrypt from 'bcryptjs'
import { db, DB_PATH } from './db.js'

const ago = (days = 0, hours = 0) => {
  const d = new Date(Date.now() - (days * 24 + hours) * 3600 * 1000)
  return d.toISOString().slice(0, 19).replace('T', ' ')
}
const inDays = (days) => {
  const d = new Date(Date.now() + days * 24 * 3600 * 1000)
  return d.toISOString().slice(0, 10)
}

const DEMO_PASSWORD = 'demo1234'

const USERS = [
  { name: 'Ahmed Amin', email: 'ahmed@demo.dev', title: 'Front-end Developer', color: '#6366f1' },
  { name: 'Sara Khaled', email: 'sara@demo.dev', title: 'UI / UX Designer', color: '#ec4899' },
  { name: 'Omar Hassan', email: 'omar@demo.dev', title: 'Backend Developer', color: '#10b981' },
  { name: 'Layla Mostafa', email: 'layla@demo.dev', title: 'QA Engineer', color: '#f97316' },
  { name: 'Youssef Adel', email: 'youssef@demo.dev', title: 'Project Manager', color: '#0ea5e9' },
]

const PROJECTS = [
  {
    name: 'ProjectHub — Build Sprint',
    description: 'Ship the collaborative board: auth, drag and drop, comments and live updates.',
    color: '#6366f1',
    owner: 'ahmed@demo.dev',
    members: ['sara@demo.dev', 'omar@demo.dev', 'layla@demo.dev', 'youssef@demo.dev'],
    columns: ['Backlog', 'To Do', 'In Progress', 'Review', 'Done'],
    tasks: [
      { col: 'Backlog', title: 'Add task labels and colour tags', priority: 'low', assignee: 'sara@demo.dev', due: 12,
        desc: 'Let each card carry one or two labels (bug, design, api) so the board can be filtered by label.' },
      { col: 'Backlog', title: 'Email digest of daily board changes', priority: 'low', assignee: null, due: 20,
        desc: 'Once a day, send each member a short summary of cards that moved and comments they missed.' },
      { col: 'Backlog', title: 'Export a board to CSV', priority: 'medium', assignee: 'omar@demo.dev', due: 15,
        desc: 'One row per task: title, column, assignee, priority, due date. Useful for status reports.' },
      { col: 'To Do', title: 'Wire notifications for task assignment', priority: 'high', assignee: 'ahmed@demo.dev', due: 4,
        desc: 'When someone is assigned to a card, insert a notification row and push it over the socket to that user only.',
        comments: [
          { by: 'youssef@demo.dev', body: 'Keep the copy short: "<name> assigned you <task>".' },
          { by: 'ahmed@demo.dev', body: 'Done on the API side, the bell updates live now.' },
        ] },
      { col: 'To Do', title: 'Keyboard navigation on the board', priority: 'medium', assignee: 'sara@demo.dev', due: 9,
        desc: 'Tab between cards, Enter opens the task, Escape closes the panel. Needs a visible focus ring.' },
      { col: 'To Do', title: 'Add member search in the share dialog', priority: 'medium', assignee: 'ahmed@demo.dev', due: 6,
        desc: 'Search users by name or email, show their avatar, and disable people already on the project.' },
      { col: 'In Progress', title: 'Drag and drop between columns', priority: 'urgent', assignee: 'ahmed@demo.dev', due: 1,
        desc: 'Cards move between columns and reorder inside a column. The drop has to persist position so the order survives a refresh.',
        comments: [
          { by: 'omar@demo.dev', body: 'Remember to renumber positions in both columns, otherwise the old column keeps gaps.' },
          { by: 'ahmed@demo.dev', body: 'Handled in the move endpoint: it reindexes the target column and the source column in one transaction.' },
          { by: 'layla@demo.dev', body: 'Tested on touch too, the long-press works.' },
        ] },
      { col: 'In Progress', title: 'Task detail panel with comments', priority: 'high', assignee: 'sara@demo.dev', due: 3,
        desc: 'Right-side panel: title, description, assignee, priority, due date, and a comment thread that updates live.' },
      { col: 'Review', title: 'JWT auth with protected routes', priority: 'high', assignee: 'omar@demo.dev', due: 2,
        desc: 'Register and login return a signed token. Every API route and every socket connection checks it.',
        comments: [{ by: 'youssef@demo.dev', body: 'Please also cover the 401 path in the README screenshots.' }] },
      { col: 'Review', title: 'Project cards on the dashboard', priority: 'medium', assignee: 'ahmed@demo.dev', due: 2,
        desc: 'Show progress, member avatars and how many cards are still open for each project.' },
      { col: 'Done', title: 'SQLite schema for users, projects, tasks, comments', priority: 'high', assignee: 'omar@demo.dev', due: -2,
        desc: 'Tables, foreign keys and indexes. Deleting a project cascades to its columns, tasks and comments.' },
      { col: 'Done', title: 'Design tokens and board layout', priority: 'medium', assignee: 'sara@demo.dev', due: -3,
        desc: 'Spacing scale, colours, column width and card rhythm so the board reads well at 1280px and above.' },
      { col: 'Done', title: 'Project scaffold: Vite + Express', priority: 'medium', assignee: 'ahmed@demo.dev', due: -4,
        desc: 'Two workspaces, one npm install, dev proxy for /api and /socket.io.' },
    ],
  },
  {
    name: 'ExamGuard — Graduation Project',
    description: 'Browser proctoring for online exams: tab switching, copy and paste, and a live invigilator view.',
    color: '#10b981',
    owner: 'ahmed@demo.dev',
    members: ['sara@demo.dev', 'omar@demo.dev'],
    columns: ['Backlog', 'To Do', 'In Progress', 'Review', 'Done'],
    tasks: [
      { col: 'Backlog', title: 'Face detection during the exam', priority: 'low', assignee: null, due: 30,
        desc: 'Optional stretch goal: flag when no face is visible for more than 15 seconds.' },
      { col: 'To Do', title: 'Write the supervisor handbook', priority: 'medium', assignee: 'sara@demo.dev', due: 11,
        desc: 'One page for exam supervisors: how to start a session, what the flags mean, how to end it.' },
      { col: 'In Progress', title: 'Event log export for the examiner', priority: 'high', assignee: 'omar@demo.dev', due: 5,
        desc: 'Export every proctoring event for one exam as a timestamped CSV.' },
      { col: 'In Progress', title: 'Warning overlay when the tab loses focus', priority: 'urgent', assignee: 'ahmed@demo.dev', due: 2,
        desc: 'Count strikes, warn the student after the first one, auto-submit after three.' },
      { col: 'Review', title: 'Session start and stop API', priority: 'high', assignee: 'omar@demo.dev', due: 1,
        desc: 'Create a session, attach the student, close it when the exam ends.' },
      { col: 'Done', title: 'Auth for students and supervisors', priority: 'high', assignee: 'ahmed@demo.dev', due: -5,
        desc: 'Two roles on one login form, role stored on the user row.' },
    ],
  },
  {
    name: 'Marketing Landing Page',
    description: 'One-page site for the launch: hero, feature grid, pricing and a contact form.',
    color: '#f59e0b',
    owner: 'sara@demo.dev',
    members: ['ahmed@demo.dev', 'layla@demo.dev'],
    columns: ['Backlog', 'To Do', 'In Progress', 'Review', 'Done'],
    tasks: [
      { col: 'To Do', title: 'Copy for the pricing section', priority: 'medium', assignee: 'sara@demo.dev', due: 8,
        desc: 'Three tiers, one line of copy each, plus the FAQ answers.' },
      { col: 'To Do', title: 'Contact form validation and success state', priority: 'high', assignee: 'ahmed@demo.dev', due: 7,
        desc: 'Inline errors, disabled submit while sending, and a friendly confirmation.' },
      { col: 'In Progress', title: 'Responsive hero illustration', priority: 'medium', assignee: 'sara@demo.dev', due: 4,
        desc: 'Crop the illustration for mobile and keep the headline above the fold.' },
      { col: 'Review', title: 'Lighthouse pass on the landing page', priority: 'low', assignee: 'layla@demo.dev', due: 3,
        desc: 'Target 90+ on performance and accessibility, then screenshot the report.' },
      { col: 'Done', title: 'Set up the Vite project', priority: 'low', assignee: 'ahmed@demo.dev', due: -1,
        desc: 'Scaffold, fonts, base styles.' },
    ],
  },
]

export function seedDemoData () {
  const hash = bcrypt.hashSync(DEMO_PASSWORD, 10)
  const userId = {}

  const run = db.transaction(() => {
    const insertUser = db.prepare('INSERT INTO users (name, email, password_hash, title, avatar_color, created_at) VALUES (?, ?, ?, ?, ?, ?)')
    for (const u of USERS) {
      const info = insertUser.run(u.name, u.email, hash, u.title, u.color, ago(21))
      userId[u.email] = info.lastInsertRowid
    }

    const insertProject = db.prepare('INSERT INTO projects (name, description, color, owner_id, created_at) VALUES (?, ?, ?, ?, ?)')
    const insertMember = db.prepare('INSERT INTO project_members (project_id, user_id, role, joined_at) VALUES (?, ?, ?, ?)')
    const insertColumn = db.prepare('INSERT INTO board_columns (project_id, name, position) VALUES (?, ?, ?)')
    const insertTask = db.prepare(`
      INSERT INTO tasks (project_id, column_id, title, description, priority, assignee_id, created_by, due_date, position, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    const insertComment = db.prepare('INSERT INTO comments (task_id, user_id, body, created_at) VALUES (?, ?, ?, ?)')

    PROJECTS.forEach((p, pIndex) => {
      const projectId = insertProject.run(p.name, p.description, p.color, userId[p.owner], ago(14 - pIndex * 3)).lastInsertRowid
      insertMember.run(projectId, userId[p.owner], 'owner', ago(14 - pIndex * 3))
      for (const email of p.members) insertMember.run(projectId, userId[email], 'member', ago(13 - pIndex * 3))

      const columnIds = {}
      p.columns.forEach((name, i) => {
        columnIds[name] = insertColumn.run(projectId, name, i).lastInsertRowid
      })

      const counters = {}
      p.tasks.forEach((t, i) => {
        counters[t.col] = (counters[t.col] ?? -1) + 1
        const created = ago(9 - Math.min(i, 8), 3)
        const taskId = insertTask.run(
          projectId,
          columnIds[t.col],
          t.title,
          t.desc,
          t.priority,
          t.assignee ? userId[t.assignee] : null,
          userId[p.owner],
          t.due != null ? inDays(t.due) : null,
          counters[t.col],
          created,
          created
        ).lastInsertRowid
        let offset = 0
        for (const c of t.comments ?? []) {
          offset += 1
          insertComment.run(taskId, userId[c.by], c.body, ago(1, offset))
        }
      })
    })

    const insertNotification = db.prepare(`
      INSERT INTO notifications (user_id, actor_id, project_id, task_id, type, message, is_read, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
    const firstProject = db.prepare('SELECT id FROM projects ORDER BY id LIMIT 1').get().id
    const dragTask = db.prepare('SELECT id, title FROM tasks WHERE title LIKE ? LIMIT 1').get('%Drag and drop%')
    insertNotification.run(userId['ahmed@demo.dev'], userId['omar@demo.dev'], firstProject, dragTask.id, 'comment',
      `Omar Hassan commented on "${dragTask.title}"`, 0, ago(0, 2))
    insertNotification.run(userId['ahmed@demo.dev'], userId['layla@demo.dev'], firstProject, dragTask.id, 'task_moved',
      'Layla Mostafa moved "Drag and drop between columns" to In Progress', 0, ago(0, 5))
    insertNotification.run(userId['ahmed@demo.dev'], userId['youssef@demo.dev'], firstProject, null, 'member_added',
      'Youssef Adel added you to "ProjectHub — Build Sprint"', 1, ago(3))
  })

  run()
}

export function resetAndSeed () {
  db.exec('DELETE FROM notifications; DELETE FROM comments; DELETE FROM tasks; DELETE FROM board_columns; DELETE FROM project_members; DELETE FROM projects; DELETE FROM users;')
  // Start ids from 1 again so a reset gives the same board ids every time.
  db.prepare("DELETE FROM sqlite_sequence WHERE name IN ('users','projects','board_columns','tasks','comments','notifications')").run()
  seedDemoData()
}

const invokedDirectly = process.argv[1] && process.argv[1].endsWith('seed.js')
if (invokedDirectly) {
  const reset = process.argv.includes('--reset')
  if (reset) {
    resetAndSeed()
    console.log(`Demo data reset in ${DB_PATH}`)
  } else if (db.prepare('SELECT COUNT(*) AS n FROM users').get().n === 0) {
    seedDemoData()
    console.log(`Demo data inserted into ${DB_PATH}`)
  } else {
    console.log('Database already has data. Run "npm run seed -- --reset" to wipe it and start over.')
  }
  console.log(`\nDemo logins (password: ${DEMO_PASSWORD}):`)
  for (const u of USERS) console.log(`  ${u.email.padEnd(22)} ${u.name}`)
}
