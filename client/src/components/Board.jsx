import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  DndContext, DragOverlay, PointerSensor, KeyboardSensor, closestCorners,
  useSensor, useSensors,
} from '@dnd-kit/core'
import { arrayMove, sortableKeyboardCoordinates } from '@dnd-kit/sortable'
import { api } from '../lib/api'
import { getSocket } from '../lib/socket'
import { useToast } from '../context/ToastContext'
import { useWorkspace } from '../context/WorkspaceContext'
import { AvatarStack } from './Avatar'
import { BoardColumn } from './BoardColumn'
import { TaskCard } from './TaskCard'
import { TaskPanel } from './TaskPanel'
import { MembersModal } from './MembersModal'
import { ArrowRight, Plus, Users } from './Icons'

const toBoard = ({ project, columns, tasks }) => {
  const byId = {}
  for (const task of tasks) byId[task.id] = task
  return {
    project,
    tasks: byId,
    columns: columns.map((c) => ({
      ...c,
      taskIds: tasks.filter((t) => t.columnId === c.id).sort((a, b) => a.position - b.position).map((t) => t.id),
    })),
  }
}

export function Board ({ projectId }) {
  const [board, setBoard] = useState(null)
  const [error, setError] = useState('')
  const [activeId, setActiveId] = useState(null)
  const [openTaskId, setOpenTaskId] = useState(null)
  const [showMembers, setShowMembers] = useState(false)
  const [params, setParams] = useSearchParams()
  const toast = useToast()
  const { reload: reloadProjects } = useWorkspace()

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )

  const load = useCallback(async () => {
    try {
      const data = await api(`/projects/${projectId}`)
      setBoard(toBoard(data))
      setError('')
    } catch (err) {
      setError(err.message)
    }
  }, [projectId])

  useEffect(() => {
    load()
  }, [load])

  // Deep link: /projects/1?task=7 opens that task panel.
  useEffect(() => {
    const id = params.get('task')
    if (id) setOpenTaskId(Number(id))
  }, [params])

  /* ------------------------------------------------------------- realtime */
  useEffect(() => {
    const socket = getSocket()
    if (!socket) return
    socket.emit('project:subscribe', Number(projectId))

    const upsertTask = (task) => {
      setBoard((prev) => {
        if (!prev) return prev
        const tasks = { ...prev.tasks, [task.id]: task }
        const columns = prev.columns.map((c) => {
          const without = c.taskIds.filter((id) => id !== task.id)
          if (c.id !== task.columnId) return without.length === c.taskIds.length ? c : { ...c, taskIds: without }
          if (c.taskIds.includes(task.id)) return { ...c, taskIds: without }
          return { ...c, taskIds: [...without, task.id] }
        })
        return { ...prev, tasks, columns }
      })
    }

    const onCreated = ({ task }) => upsertTask(task)
    const onUpdated = ({ task }) => upsertTask(task)
    const onMoved = ({ task, toColumnId }) => {
      setBoard((prev) => {
        if (!prev) return prev
        const tasks = { ...prev.tasks, [task.id]: { ...task, columnId: toColumnId } }
        const columns = prev.columns.map((c) => {
          const without = c.taskIds.filter((id) => id !== task.id)
          if (c.id !== toColumnId) return without.length === c.taskIds.length ? c : { ...c, taskIds: without }
          return { ...c, taskIds: [...without, task.id] }
        })
        return { ...prev, tasks, columns }
      })
    }
    const onDeleted = ({ taskId, columnId }) => {
      setBoard((prev) => {
        if (!prev) return prev
        const tasks = { ...prev.tasks }
        delete tasks[taskId]
        return {
          ...prev,
          tasks,
          columns: prev.columns.map((c) => (c.id === columnId ? { ...c, taskIds: c.taskIds.filter((id) => id !== taskId) } : c)),
        }
      })
      setOpenTaskId((current) => (current === taskId ? null : current))
    }
    const onMembers = ({ members }) => {
      setBoard((prev) => (prev ? { ...prev, project: { ...prev.project, members, memberCount: members.length } } : prev))
    }
    const onComment = ({ taskId }) => {
      setBoard((prev) => {
        if (!prev?.tasks[taskId]) return prev
        const task = prev.tasks[taskId]
        return { ...prev, tasks: { ...prev.tasks, [taskId]: { ...task, commentCount: (task.commentCount || 0) + 1 } } }
      })
    }
    const onColumn = ({ column }) => {
      setBoard((prev) => (prev ? { ...prev, columns: [...prev.columns, { ...column, taskIds: [] }] } : prev))
    }
    const onProjectUpdated = () => load()

    socket.on('task:created', onCreated)
    socket.on('task:updated', onUpdated)
    socket.on('task:moved', onMoved)
    socket.on('task:deleted', onDeleted)
    socket.on('project:members', onMembers)
    socket.on('comment:created', onComment)
    socket.on('column:created', onColumn)
    socket.on('project:updated', onProjectUpdated)

    return () => {
      socket.off('task:created', onCreated)
      socket.off('task:updated', onUpdated)
      socket.off('task:moved', onMoved)
      socket.off('task:deleted', onDeleted)
      socket.off('project:members', onMembers)
      socket.off('comment:created', onComment)
      socket.off('column:created', onColumn)
      socket.off('project:updated', onProjectUpdated)
    }
  }, [projectId, load])

  const columnOf = useCallback(
    (id) => board?.columns.find((c) => c.taskIds.includes(id)) || board?.columns.find((c) => `col:${c.id}` === id),
    [board]
  )

  /* ------------------------------------------------------------------ drag */
  const handleDragStart = ({ active }) => setActiveId(active.id)

  const handleDragOver = ({ active, over }) => {
    if (!over) return
    const from = columnOf(active.id)
    const to = columnOf(over.id)
    if (!from || !to || from.id === to.id) return

    setBoard((prev) => {
      const columns = prev.columns.map((column) => {
        if (column.id === from.id) {
          return { ...column, taskIds: column.taskIds.filter((id) => id !== active.id) }
        }
        if (column.id === to.id) {
          const target = over.id === `col:${column.id}` ? column.taskIds.length : column.taskIds.indexOf(over.id)
          const index = target < 0 ? column.taskIds.length : target
          const next = [...column.taskIds]
          next.splice(index, 0, active.id)
          return { ...column, taskIds: next }
        }
        return column
      })
      return { ...prev, columns }
    })
  }

  const handleDragEnd = async ({ active, over }) => {
    setActiveId(null)
    if (!over || !board) return
    const column = columnOf(active.id)
    if (!column) return

    let index = column.taskIds.indexOf(active.id)

    if (over.id !== active.id && column.taskIds.includes(over.id)) {
      const from = column.taskIds.indexOf(active.id)
      const to = column.taskIds.indexOf(over.id)
      if (from !== to && to >= 0) {
        index = to
        setBoard((prev) => ({
          ...prev,
          columns: prev.columns.map((c) => (c.id === column.id ? { ...c, taskIds: arrayMove(c.taskIds, from, to) } : c)),
        }))
      }
    }

    try {
      const { task } = await api(`/tasks/${active.id}/move`, {
        method: 'POST',
        body: { columnId: column.id, position: index },
      })
      setBoard((prev) => ({ ...prev, tasks: { ...prev.tasks, [task.id]: task } }))
    } catch (err) {
      toast.push({ title: 'Could not move the card', message: err.message })
      load()
    }
  }

  /* ---------------------------------------------------------------- writes */
  const createTask = async (columnId, title) => {
    try {
      const { task } = await api(`/projects/${projectId}/tasks`, {
        method: 'POST',
        body: { title, columnId },
      })
      setBoard((prev) => {
        if (!prev) return prev
        return {
          ...prev,
          tasks: { ...prev.tasks, [task.id]: task },
          columns: prev.columns.map((c) => (c.id === columnId ? { ...c, taskIds: [...c.taskIds, task.id] } : c)),
        }
      })
      reloadProjects()
    } catch (err) {
      toast.push({ title: 'Could not add the card', message: err.message })
    }
  }

  const addColumn = async () => {
    const name = window.prompt('Column name')
    if (!name || !name.trim()) return
    try {
      await api(`/projects/${projectId}/columns`, { method: 'POST', body: { name: name.trim() } })
    } catch (err) {
      toast.push({ title: 'Could not add the column', message: err.message })
    }
  }

  const updateTaskInBoard = (task) => {
    setBoard((prev) => (prev ? { ...prev, tasks: { ...prev.tasks, [task.id]: task } } : prev))
    reloadProjects()
  }

  const closeTask = () => {
    setOpenTaskId(null)
    if (params.get('task')) {
      params.delete('task')
      setParams(params, { replace: true })
    }
  }

  const activeTask = activeId ? board?.tasks[activeId] : null
  const total = board ? Object.keys(board.tasks).length : 0
  const doneColumn = board?.columns.find((c) => c.name.toLowerCase() === 'done')
  const done = doneColumn ? doneColumn.taskIds.length : 0
  const progress = total ? Math.round((done / total) * 100) : 0

  const orderedColumns = useMemo(() => board?.columns ?? [], [board])

  if (error) {
    return (
      <div className="empty-state">
        <h2>This board is not available</h2>
        <p>{error}</p>
        <Link className="btn primary" to="/">Back to boards</Link>
      </div>
    )
  }

  if (!board) return <div className="skeleton-board" />

  return (
    <div className="board-page">
      <header className="board-head">
        <div className="board-head-main">
          <Link to="/" className="crumb">Boards <ArrowRight size={13} /></Link>
          <h1>
            <span className="project-dot lg" style={{ background: board.project.color }} />
            {board.project.name}
          </h1>
          {board.project.description && <p className="board-desc">{board.project.description}</p>}
        </div>

        <div className="board-head-side">
          <div className="progress-block">
            <div className="progress-text">
              <strong>{progress}%</strong> done · {done}/{total} cards
            </div>
            <div className="progress-bar"><span style={{ width: `${progress}%`, background: board.project.color }} /></div>
          </div>
          <button className="members-chip" onClick={() => setShowMembers(true)}>
            <AvatarStack people={board.project.members} size={26} />
            <span><Users size={15} /> Share</span>
          </button>
        </div>
      </header>

      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragEnd={handleDragEnd}
        onDragCancel={() => setActiveId(null)}
      >
        <div className="board">
          {orderedColumns.map((column) => (
            <BoardColumn
              key={column.id}
              column={column}
              tasks={column.taskIds.map((id) => board.tasks[id]).filter(Boolean)}
              onOpenTask={setOpenTaskId}
              onCreateTask={createTask}
            />
          ))}
          <button className="add-column" onClick={addColumn}>
            <Plus size={16} /> Add column
          </button>
        </div>

        <DragOverlay>
          {activeTask ? (
            <div className="drag-preview">
              <TaskCard task={activeTask} onOpen={() => {}} dragging />
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>

      {openTaskId && (
        <TaskPanel
          taskId={openTaskId}
          members={board.project.members}
          columns={board.columns}
          onClose={closeTask}
          onChange={updateTaskInBoard}
          onDeleted={(taskId) => {
            setBoard((prev) => {
              if (!prev) return prev
              const tasks = { ...prev.tasks }
              delete tasks[taskId]
              return {
                ...prev,
                tasks,
                columns: prev.columns.map((c) => ({ ...c, taskIds: c.taskIds.filter((id) => id !== taskId) })),
              }
            })
            closeTask()
            reloadProjects()
          }}
        />
      )}

      {showMembers && (
        <MembersModal
          project={board.project}
          onClose={() => setShowMembers(false)}
          onChanged={(members) =>
            setBoard((prev) => (prev ? { ...prev, project: { ...prev.project, members, memberCount: members.length } } : prev))
          }
        />
      )}
    </div>
  )
}
