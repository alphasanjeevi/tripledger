import { useEffect, useRef, useState, useCallback } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/store/authStore'

// ─── useGroupRealtime ──────────────────────────────────────────────────────────
// Subscribes to Supabase Realtime on the expenses, expense_splits,
// settlements, and group_members tables for a given group.
//
// WHY a hook: co-locates the subscription lifecycle with React's component
// lifecycle. useEffect cleanup removes the channel on unmount — no orphaned
// WebSocket connections when navigating away from the group page.
//
// HOW it works:
//   1. Creates a single Realtime channel per group (not one per table)
//   2. Listens to postgres_changes for INSERT/UPDATE/DELETE on each table
//   3. On any change, invalidates the relevant React Query cache keys
//   4. React Query refetches automatically — zero state management needed here
//
// Presence:
//   Each user joins the channel with their name/id. The hook tracks who else
//   is currently viewing the same group in real-time.

export function useGroupRealtime(groupId) {
  const queryClient   = useQueryClient()
  const { user }      = useAuth()
  const channelRef    = useRef(null)
  const [onlineUsers, setOnlineUsers] = useState([])

  // Build the query key invalidators — match the keys in useExpenses.js, etc.
  const invalidate = useCallback((tables) => {
    tables.forEach((table) => {
      switch (table) {
        case 'expenses':
        case 'expense_splits':
          queryClient.invalidateQueries({ queryKey: ['expenses', groupId] })
          break
        case 'settlements':
          queryClient.invalidateQueries({ queryKey: ['settlements', groupId] })
          break
        case 'group_members':
          queryClient.invalidateQueries({ queryKey: ['groups', 'members', groupId] })
          break
        default:
          break
      }
    })
  }, [queryClient, groupId])

  useEffect(() => {
    if (!groupId || !user) return

    // Create a named channel scoped to this group
    // WHY named: Supabase deduplicates channels by name — prevents double subscriptions
    // if React StrictMode re-mounts the component.
    const channelName = `group:${groupId}`
    const channel = supabase.channel(channelName, {
      config: {
        presence: { key: user.id },
      },
    })

    // ── Table change subscriptions ──────────────────────────────────────────
    // filter: `group_id=eq.${groupId}` ensures we only get events for THIS group
    // WHY filter server-side: without it, every change across ALL groups would
    // be broadcast to every connected client — a security and performance problem.

    channel
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'expenses',
        filter: `group_id=eq.${groupId}`,
      }, () => invalidate(['expenses']))

      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'expense_splits',
        // expense_splits doesn't have group_id directly — we invalidate from
        // expenses subscription above which cascades. But listen here too for
        // cases where splits update without expense changing.
      }, () => invalidate(['expense_splits']))

      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'settlements',
        filter: `group_id=eq.${groupId}`,
      }, () => invalidate(['settlements']))

      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'group_members',
        filter: `group_id=eq.${groupId}`,
      }, () => invalidate(['group_members']))

    // ── Presence (who's online in this group right now) ──────────────────────
    // Presence uses a separate Supabase mechanism — ephemeral state tracked
    // server-side, broadcast to all channel members.

      .on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState()
        // presenceState() returns { userId: [{ user_id, display_name, ... }] }
        const users = Object.values(state)
          .flat()
          .filter((u) => u.user_id !== user.id) // exclude self
        setOnlineUsers(users)
      })

      .on('presence', { event: 'leave' }, ({ leftPresences }) => {
        setOnlineUsers((prev) =>
          prev.filter((u) => !leftPresences.some((l) => l.user_id === u.user_id))
        )
      })

    // Subscribe and track our own presence
    channel.subscribe(async (status) => {
      if (status === 'SUBSCRIBED') {
        // Track this user's presence in the channel
        await channel.track({
          user_id:      user.id,
          display_name: user.user_metadata?.full_name ?? user.email?.split('@')[0] ?? 'Someone',
          online_at:    new Date().toISOString(),
        })
      }
    })

    channelRef.current = channel

    // Cleanup: unsubscribe when component unmounts or groupId changes
    return () => {
      supabase.removeChannel(channel)
      channelRef.current = null
      setOnlineUsers([])
    }
  }, [groupId, user, invalidate])

  return { onlineUsers }
}