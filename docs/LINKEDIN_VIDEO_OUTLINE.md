# LinkedIn video outline (60–90 seconds)

Record the screen at 1440px wide. Have two browser windows ready: one signed in as `ahmed@demo.dev`, one as `sara@demo.dev` (both password `demo1234`). Both open on the ProjectHub board — the second window is what proves the real-time part.

## 0:00 – 0:08 — Hook

**Say:** "I built a Trello-style project management tool for my CodeAlpha full stack internship — React, Express, SQLite, and live updates over WebSockets. Here's the whole thing in 60 seconds."

**Show:** the board with cards in every column.

## 0:08 – 0:20 — Auth and projects

**Do:** sign out, sign back in, land on the dashboard.

**Say:** "JWT auth with hashed passwords, and each account only sees the boards it belongs to. The dashboard shows every project with progress, the team on it, and the cards assigned to me."

## 0:20 – 0:35 — Drag and drop

**Do:** drag a card from Backlog into In Progress, then drop another card lower in the same column. Reload the page.

**Say:** "Cards drag between columns and reorder inside a column. On drop the server renumbers positions in one transaction, so the order is still there after a refresh — and for everyone else on the project."

## 0:35 – 0:50 — Task card and comments

**Do:** open the card, change the assignee and the due date, write a comment.

**Say:** "Every card holds the description, priority, assignee and due date, plus a comment thread, so the conversation sits next to the work."

## 0:50 – 1:05 — Real-time

**Do:** with the second window visible next to the first, post a comment as Ahmed; Sara's window updates on its own, and a notification toast appears.

**Say:** "This is the bonus: Socket.IO. The socket authenticates with the same JWT, joins only the projects that user is on, and pushes task moves, new cards, comments and notifications instantly. No refresh."

## 1:05 – 1:15 — Behind the scenes

**Do:** show the file tree, then `server/src/routes/tasks.js` and the schema in `db.js` for two seconds.

**Say:** "Node and Express with SQLite, tables for users, projects, members, columns, tasks, comments and notifications. The full source and setup steps are on GitHub — link in the comments."

## Close

**Say:** "That's Task 3 of the CodeAlpha full stack internship: project boards, task cards, comments and real-time updates. Thanks for watching."

## Checklist before you post

- [ ] Tag **@CodeAlpha** in the post text
- [ ] Link the GitHub repo (`CodeAlpha_ProjectManagement`) in the post
- [ ] Screen recording shows the URL bar (localhost is fine) and no console errors
- [ ] Two windows visible during the real-time section
- [ ] Post text mentions: React, Node/Express, SQLite, JWT, Socket.IO
- [ ] Submit the same repo through the CodeAlpha submission form
