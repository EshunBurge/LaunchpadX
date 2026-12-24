import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
// The publishable key is meant to be public. supabase/schema.sql is what protects the data.
export let supabase: SupabaseClient = createClient(url || 'https://not-configured.invalid', key || 'not-configured')
export const useClient = (client: SupabaseClient) => { supabase = client }
export const appUrl = () => new URL(import.meta.env.BASE_URL, window.location.origin).href
