import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { Avatar } from './Avatar'
import { Calendar, Comment } from './Icons'
import { dueLabel } from '../lib/format'

export function TaskCard ({ task, onOpen, dragging = false }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: task.id })
  const style = { transform: CSS.Translate.toString(transform), transition }
  const due = dueLabel(task.dueDate)

  return (
    <article
      ref={setNodeRef}
      style={style}
      className={`card${isDragging || dragging ? ' dragging' : ''}`}
      onClick={() => onOpen(task.id)}
      {...attributes}
      {...listeners}
    >
      <div className="card-top">
        <span className={`pill priority-${task.priority}`}>{task.priority}</span>
        {task.assignee && <Avatar name={task.assignee.name} color={task.assignee.avatarColor} size={24} />}
      </div>

      <h4 className="card-title">{task.title}</h4>

      <div className="card-meta">
        {due && (
          <span className={`chip due-${due.tone}`}>
            <Calendar /> {due.text}
          </span>
        )}
        {task.commentCount > 0 && (
          <span className="chip">
            <Comment size={14} /> {task.commentCount}
          </span>
        )}
      </div>
    </article>
  )
}
