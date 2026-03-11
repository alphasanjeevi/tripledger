import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase, TABLES } from '@/lib/supabase'
import { useAuth } from '@/store/authStore'
import toast from 'react-hot-toast'

// ─── Query Keys ───────────────────────────────────────────────────────────────
// WHY centralise keys: React Query uses these to identify and invalidate cache.
// If you type 'groups' in one place and 'group' in another, invalidation breaks.
export const groupKeys = {
  all: ['groups'],
  list: () => [...groupKeys.all, 'list'],
  detail: (id) => [...groupKeys.all, 'detail', id],
  members: (id) => [...groupKeys.all, 'members', id],
}

// ─── Fetch all groups for current user ───────────────────────────────────────
export function useGroups() {
  const { user } = useAuth()

  return useQuery({
    queryKey: groupKeys.list(),
    queryFn: async () => {
      // Join through group_members to get only groups the user belongs to.
      // Then join profiles for member count and creator info.
      const { data, error } = await supabase
        .from(TABLES.GROUP_MEMBERS)
        .select(`
          role,
          joined_at,
          groups (
            id,
            name,
            description,
            cover_image_url,
            base_currency,
            status,
            start_date,
            end_date,
            invite_token,
            created_at,
            created_by,
            profiles!groups_created_by_fkey (
              display_name,
              avatar_url
            )
          )
        `)
        .eq('user_id', user.id)
        .order('joined_at', { ascending: false })

      if (error) throw error

      // Flatten the nested structure — return groups with role attached
      return data.map((row) => ({
        ...row.groups,
        userRole: row.role,
        joinedAt: row.joined_at,
      }))
    },
    enabled: !!user,
  })
}

// ─── Fetch single group detail ────────────────────────────────────────────────
export function useGroup(groupId) {
  return useQuery({
    queryKey: groupKeys.detail(groupId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from(TABLES.GROUPS)
        .select(`
          *,
          profiles!groups_created_by_fkey (
            display_name,
            avatar_url
          )
        `)
        .eq('id', groupId)
        .single()

      if (error) throw error
      return data
    },
    enabled: !!groupId,
  })
}

// ─── Fetch group members ──────────────────────────────────────────────────────
export function useGroupMembers(groupId) {
  return useQuery({
    queryKey: groupKeys.members(groupId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from(TABLES.GROUP_MEMBERS)
        .select(`
          id,
          role,
          joined_at,
          profiles (
            id,
            display_name,
            avatar_url,
            preferred_currency
          )
        `)
        .eq('group_id', groupId)
        .order('joined_at', { ascending: true })

      if (error) throw error
      return data
    },
    enabled: !!groupId,
  })
}

// ─── Create group mutation ────────────────────────────────────────────────────
export function useCreateGroup() {
  const { user } = useAuth()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ name, description, base_currency, start_date, end_date }) => {
        // TEMPORARY DEBUG — remove after fixing
        const { data: { user: debugUser } } = await supabase.auth.getUser()
        console.log('Current user:', debugUser?.id)
        const { data: sessionData } = await supabase.auth.getSession()
        console.log('Session token:', sessionData?.session?.access_token?.slice(0, 20))
      // Step 1: Create the group
      const { data: group, error: groupError } = await supabase
        .from(TABLES.GROUPS)
        .insert({
          name,
          description,
          base_currency,
          start_date: start_date || null,
          end_date: end_date || null,
          created_by: user.id,
          status: 'active',
        })
        .select()
        .single()

      if (groupError) throw groupError

      // Step 2: Add creator as admin member
      // WHY separate insert: the group row and membership are different tables.
      // The DB doesn't auto-add you — we must do it explicitly.
      const { error: memberError } = await supabase
        .from(TABLES.GROUP_MEMBERS)
        .insert({
          group_id: group.id,
          user_id: user.id,
          role: 'admin',
        })

      if (memberError) throw memberError

      return group
    },
    onSuccess: (group) => {
      // Invalidate the groups list so dashboard refetches
      queryClient.invalidateQueries({ queryKey: groupKeys.list() })
      toast.success(`"${group.name}" created!`)
    },
    onError: (error) => {
      toast.error(error.message || 'Failed to create group')
    },
  })
}

// ─── Join group via invite token ──────────────────────────────────────────────
export function useJoinGroup() {
  const { user } = useAuth()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (inviteToken) => {
      // Step 1: Find the group by invite token
      const { data: group, error: groupError } = await supabase
        .from(TABLES.GROUPS)
        .select('id, name, status')
        .eq('invite_token', inviteToken)
        .single()

      if (groupError || !group) throw new Error('Invalid or expired invite link')
      if (group.status === 'settled') throw new Error('This trip has already been settled')

      // Step 2: Check if already a member
      const { data: existing } = await supabase
        .from(TABLES.GROUP_MEMBERS)
        .select('id')
        .eq('group_id', group.id)
        .eq('user_id', user.id)
        .single()

      if (existing) throw new Error('You are already in this group')

      // Step 3: Insert membership
      const { error: joinError } = await supabase
        .from(TABLES.GROUP_MEMBERS)
        .insert({
          group_id: group.id,
          user_id: user.id,
          role: 'member',
        })

      if (joinError) throw joinError
      return group
    },
    onSuccess: (group) => {
      queryClient.invalidateQueries({ queryKey: groupKeys.list() })
      toast.success(`Joined "${group.name}"!`)
    },
    onError: (error) => {
      toast.error(error.message || 'Failed to join group')
    },
  })
}

// ─── Update group ─────────────────────────────────────────────────────────────
export function useUpdateGroup(groupId) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (updates) => {
      const { data, error } = await supabase
        .from(TABLES.GROUPS)
        .update(updates)
        .eq('id', groupId)
        .select()
        .single()

      if (error) throw error
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: groupKeys.detail(groupId) })
      queryClient.invalidateQueries({ queryKey: groupKeys.list() })
    },
    onError: (error) => {
      toast.error(error.message || 'Failed to update group')
    },
  })
}