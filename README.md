# ProjectHub — Collaborative Project Management Tool

A Trello-style project management app: group projects, board columns, task cards you drag between columns, assignees, comments and live updates over WebSockets.

Built for the **CodeAlpha Full Stack Development internship — Task 3 (Project Management Tool)**.

![Board](docs/screenshots/04-board.png)

## What it does

- **Accounts** — register, sign in, stay signed in with a JWT. Every API route and every socket connection checks the token.
- **Group projects** — create a board, add teammates by email, see who is on the project and whether they own it or just joined.
- **Boards** — five columns out of the box (Backlog, To Do, In Progress, Review, Done), plus add your own.
- **Task cards** — title, description, priority, assignee, due date. Drag a card between columns or reorder it inside a column; the position is saved so the order survives a refresh.
- **Comments** — a thread on every card, so the conversation lives with the work instead of in a chat app.
- **Real-time (bonus)** — Socket.IO pushes task changes, new comments and notifications to everyone on the project. A notification bell collects assignments, comments and moves.

## Tech stack

| Layer | Choice |
| --- | --- |
| Frontend | React 18 + Vite, React Router, `@dnd-kit` for drag and drop |
| Backend | Node.js + Express (ES modules) |
| Database | SQLite via `better-sqlite3` — a single file, no database server to install |
| Auth | JWT (`jsonwebtoken`) + `bcryptjs` password hashing |
| Real-time | Socket.IO (server + client), authenticated handshake |

## Run it locally

Requirements: **Node.js 18.18+** and npm. Nothing else — SQLite ships with the app.

```bash
# 1. install both workspaces (server + client) with one command
npm install

# 2. (optional) copy the env template - the defaults already work
cp server/.env.example server/.env

# 3. start the API on :4000 and the React app on :5173
npm run dev
```

Open **http://localhost:5173**.

The first run creates `server/data/projecthub.db` and fills it with a demo workspace, so the board is not empty.

### Demo accounts

Password for every seeded account: `demo1234`

| Email | Role |
| --- | --- |
| `ahmed@demo.dev` | Owner of the ProjectHub and ExamGuard boards |
| `sara@demo.dev` | Designer, member of both |
| `omar@demo.dev` | Backend developer, member |
| `layla@demo.dev` | QA, member |
| `youssef@demo.dev` | Project manager, member |

Tip: open a second browser window signed in as `sara@demo.dev` while you use `ahmed@demo.dev` — comments, new cards and moves appear on both screens at once.

### Production build (one server, one port)

```bash
npm run build   # builds the React app into client/dist
npm start       # Express serves the API and the built app on :4000
```

Open http://localhost:4000.

### Useful scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | API with `--watch` + Vite dev server (proxying `/api` and `/socket.io`) |
| `npm run build` | Production build of the client |
| `npm start` | Serve API + built client on one port |
| `npm run seed` | Insert the demo workspace into an empty database |
| `npm run seed:reset` | Wipe the database and re-seed it |

## Configuration

Everything lives in `server/.env` (see `server/.env.example`):

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `4000` | API port |
| `JWT_SECRET` | dev fallback | Token signing secret — change it for a real deployment |
| `JWT_EXPIRES_IN` | `7d` | Token lifetime |
| `DB_PATH` | `server/data/projecthub.db` | SQLite file location |
| `CLIENT_ORIGIN` | `http://localhost:5173` | Allowed CORS / Socket.IO origin |
| `AUTO_SEED` | `true` | Seed the demo workspace when the database is empty |

## Project structure

```
CodeAlpha_ProjectManagement/
├── client/                    # React app (Vite)
│   ├── public/fonts/          # self-hosted Inter subset
│   └── src/
│       ├── components/        # AppShell, Board, BoardColumn, TaskCard, TaskPanel, MembersModal, ...
│       ├── context/           # Auth, Workspace (project list), Toasts
│       ├── lib/               # api helper, socket singleton, formatting
│       └── pages/             # Login, Register, Dashboard, ProjectPage
└── server/                    # Express API
    ├── data/                  # SQLite file (created on first run, git-ignored)
    └── src/
        ├── db.js              # connection + schema
        ├── auth.js            # JWT signing and the requireAuth middleware
        ├── realtime.js        # Socket.IO setup, project rooms, notification fan-out
        ├── helpers.js         # membership guard, task/project serialisers
        ├── seed.js            # demo workspace
        └── routes/            # auth, users, projects, tasks, notifications
```

## Database schema

```
users(id, name, email, password_hash, title, avatar_color, created_at)
projects(id, name, description, color, owner_id, created_at)
project_members(project_id, user_id, role, joined_at)        PK(project_id, user_id)
board_columns(id, project_id, name, position)
tasks(id, project_id, column_id, title, description, priority,
      assignee_id, created_by, due_date, position, created_at, updated_at)
comments(id, task_id, user_id, body, created_at)
notifications(id, user_id, actor_id, project_id, task_id, type, message, is_read, created_at)
```

Foreign keys cascade: deleting a project removes its columns, tasks, comments and notifications. Deleting a user unassigns their tasks.

## API

All routes are JSON and, except `register` and `login`, need `Authorization: Bearer <token>`.

| Method | Route | Description |
| --- | --- | --- |
| `POST` | `/api/auth/register` | Create an account, returns `{ token, user }` |
| `POST` | `/api/auth/login` | Sign in, returns `{ token, user }` |
| `GET` | `/api/auth/me` | Current user |
| `GET` | `/api/users?search=` | People you can add to a project |
| `GET` | `/api/projects` | Your projects with counts and members |
| `POST` | `/api/projects` | Create a project (owner + five default columns) |
| `GET` | `/api/projects/:id` | Project, columns and tasks for the board |
| `PATCH` | `/api/projects/:id` | Rename / recolour |
| `DELETE` | `/api/projects/:id` | Delete (owner only) |
| `POST` | `/api/projects/:id/members` | Add a member by `email` or `userId` |
| `DELETE` | `/api/projects/:id/members/:userId` | Remove a member |
| `POST` | `/api/projects/:id/columns` | Add a column |
| `POST` | `/api/projects/:id/tasks` | Create a card |
| `GET` | `/api/tasks?mine=1` | Cards assigned to you, across projects |
| `GET` | `/api/tasks/:id` | Card with its comment thread |
| `PATCH` | `/api/tasks/:id` | Edit title, description, priority, assignee, due date |
| `POST` | `/api/tasks/:id/move` | Move to `{ columnId, position }` (drag and drop) |
| `DELETE` | `/api/tasks/:id` | Delete a card |
| `POST` | `/api/tasks/:id/comments` | Comment on a card |
| `GET` | `/api/notifications` | Latest notifications + unread count |
| `POST` | `/api/notifications/:id/read` | Mark one as read |
| `POST` | `/api/notifications/read-all` | Mark all as read |

### Socket.IO events

The client connects with `io({ auth: { token } })`. On connect the socket joins `user:<id>` and every `project:<id>` the user belongs to.

| Event | Sent when |
| --- | --- |
| `task:created`, `task:updated`, `task:deleted` | A card changes |
| `task:moved` | A card was dragged (includes `fromColumnId` / `toColumnId`) |
| `comment:created` | Someone commented |
| `project:members`, `column:created`, `project:updated` | Board membership or shape changed |
| `notification:new` | Personal, only to the user it belongs to |

## How the drag and drop works

`@dnd-kit` gives every card a sortable id and every column a droppable id. `onDragOver` moves the card between columns in local state so the drop preview is instant, and `onDragEnd` sends `POST /api/tasks/:id/move` with the target column and index. The server re-numbers positions in the target column (and the source column) inside one SQLite transaction, so a refresh or another browser sees the same order.

## Security notes

- Passwords are hashed with bcrypt; the plaintext never leaves the request handler.
- Every project route checks `project_members` before touching data, so a signed-in user cannot read a board they were not added to (403).
- Socket connections are rejected when the JWT is missing or invalid, and a socket can only subscribe to projects its user belongs to.
- `JWT_SECRET` has a development fallback; set a real value in `server/.env` before deploying.

## Screenshots

| | |
| --- | --- |
| ![Sign in](docs/screenshots/01-login.png) | ![Dashboard](docs/screenshots/02-dashboard.png) |
| ![Drag and drop](docs/screenshots/03-drag.png) | ![Task panel](docs/screenshots/05-task-panel.png) |
| ![Members](docs/screenshots/06-members.png) | ![Real-time](docs/screenshots/07-realtime.png) |

## Possible next steps

- Labels and filtering on cards
- Email digest of daily board changes
- Card attachments and activity history
- Deploying to a host with a persistent disk (SQLite needs a volume)

---

Built as part of the CodeAlpha Full Stack Development internship, Task 3.
