// src/pages/GroupPage.jsx
// Full implementation: next step after dashboard
import { useParams } from 'react-router-dom'

export function GroupPage() {
  const { groupId } = useParams()
  return (
    <div className="page-container">
      <p className="text-slate-500 text-sm">Group page — coming next (ID: {groupId})</p>
    </div>
  )
}