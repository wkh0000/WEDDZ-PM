import { useEffect, useRef } from 'react'
import { supabase } from '@/lib/supabase'

/**
 * Loads the board again when somebody else changes it. A move alone writes several rows, so it waits
 * for a quiet moment; while `busy` (a card is in the air) it waits until the card is down.
 */
export function useBoardRealtime(projectId, reload, busy) {
  const now = useRef({})
  now.current.reload = reload
  useEffect(() => {
    now.current.busy = busy
    if (!busy && now.current.missed) { now.current.missed = false; reload() }
  }, [busy, reload])
  useEffect(() => {
    if (!projectId) return
    let timer
    const later = () => {
      clearTimeout(timer)
      timer = setTimeout(() => { if (now.current.busy) now.current.missed = true; else now.current.reload() }, 400)
    }
    const of = (table, filter) => ({ event: '*', schema: 'public', table, ...(filter && { filter: `project_id=eq.${projectId}` }) })
    // task_assignees has no project, so changes in other projects arrive as well. That costs one more loading.
    const channel = supabase.channel(`board:${projectId}`)
      .on('postgres_changes', of('tasks', true), later).on('postgres_changes', of('task_columns', true), later).on('postgres_changes', of('task_assignees'), later).subscribe()
    return () => { clearTimeout(timer); supabase.removeChannel(channel) }
  }, [projectId])
}
