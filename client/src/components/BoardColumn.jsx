import { useState } from 'react'
import { useDroppable } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { TaskCard } from './TaskCard'
import { Plus } from './Icons'

export function BoardColumn ({ column, tasks, onOpenTask, onCreateTask }) {
  const { setNodeRef, isOver } = useDroppable({ id: `col:${column.id}` })
  const [composing, setComposing] = useState(false)
  const [title, setTitle] = useState('')
  const [saving, setSaving] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    if (!title.trim() || saving) return
    setSaving(true)
    await onCreateTask(column.id, title.trim())
    setTitle('')
    setSaving(false)
    setComposing(false)
  }

  return (
    <section className={`column${isOver ? ' over' : ''}`}>
      <header className="column-head">
        <span className="column-title">{column.name}</span>
        <span className="column-count">{tasks.length}</span>
      </header>

      <div className="column-body" ref={setNodeRef}>
        <SortableContext items={column.taskIds} strategy={verticalListSortingStrategy}>
          {tasks.map((task) => (
            <TaskCard key={task.id} task={task} onOpen={onOpenTask} />
          ))}
        </SortableContext>

        {composing ? (
          <form className="composer" onSubmit={submit}>
            <textarea
              autoFocus
              rows={2}
              value={title}
              placeholder="What needs to be done?"
              onChange={(e) => setTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) submit(e)
                if (e.key === 'Escape') { setComposing(false); setTitle('') }
              }}
            />
            <div className="composer-actions">
              <button type="submit" className="btn primary sm" disabled={!title.trim() || saving}>Add card</button>
              <button type="button" className="btn ghost sm" onClick={() => { setComposing(false); setTitle('') }}>Cancel</button>
            </div>
          </form>
        ) : (
          <button className="add-card" onClick={() => setComposing(true)}>
            <Plus size={15} /> Add a card
          </button>
        )}
      </div>
    </section>
  )
}
