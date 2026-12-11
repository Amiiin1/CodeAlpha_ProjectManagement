import { useParams } from 'react-router-dom'
import { Board } from '../components/Board'

export function ProjectPage () {
  const { id } = useParams()
  return <Board projectId={Number(id)} />
}
