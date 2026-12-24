import { useEffect, useState } from 'react'
import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import Link from 'next/link'
import { AuthForm, type Mode } from '@/components/auth'
import { Toaster } from '@/components/client'
import { Nav } from '@/components/nav'
import { PublicShell } from '@/components/public'
import { ServiceWorker } from '@/components/pwa'
import { me, Problem, refresh, useVersion, type Viewer } from '@/lib/app'
import { atLeast } from '@/lib/rules'
import { supabase } from '@/lib/supabase'
import Admin from '@/pages/admin'
import Communities from '@/pages/communities'
import Community from '@/pages/community'
import Connections from '@/pages/connections'
import Conversation from '@/pages/conversation'
import Discover from '@/pages/discover'
import Edit from '@/pages/edit'
import Events from '@/pages/events'
import Feed from '@/pages/feed'
import Guidelines from '@/pages/guidelines'
import Landing from '@/pages/landing'
import Mentorship from '@/pages/mentorship'
import Messages from '@/pages/messages'
import Notifications from '@/pages/notifications'
import Onboarding from '@/pages/onboarding'
import Opportunities from '@/pages/opportunities'
import Opportunity from '@/pages/opportunity'
import Post from '@/pages/post'
import Privacy from '@/pages/privacy'
import Profile from '@/pages/profile'
import Saved from '@/pages/saved'
import Settings from '@/pages/settings'
import Terms from '@/pages/terms'

/** The frame around the signed-in pages. */
function Shell() {
  const version = useVersion(), { pathname } = useLocation()
  const [state, setState] = useState<{ u?: Viewer | null; error?: Error }>({})
  useEffect(() => { me().then((u) => setState({ u })).catch((error) => setState({ error })) }, [version, pathname])
  if (state.error) return <Problem title="This page didn't load" text={state.error.message} />
  if (state.u === undefined) return <div className="skeleton m-4" />
  if (state.u === null) return <Navigate to="/login" replace />
  if (!state.u.onboarded) return <Navigate to="/onboarding" replace />
  return (
    <div className="lg:grid lg:grid-cols-[230px_1fr]">
      <a href="#content" className="sr-only focus:not-sr-only">Skip to content</a>
      <Nav username={state.u.username!} staff={atLeast(state.u.role, 'MODERATOR')} unread={state.u.unread} />
      <main id="content" className="w-full max-w-4xl mx-auto px-4 py-6 pb-28 lg:pb-10 min-w-0"><Outlet /></main>
    </div>
  )
}

function Auth({ mode }: { mode: Mode }) {
  const [signedIn, setSignedIn] = useState<boolean | null>(null)
  useEffect(() => { supabase.auth.getSession().then(({ data }) => setSignedIn(!!data.session)) }, [])
  if (signedIn === null) return <div className="skeleton m-4" />
  if (mode === 'reset' && !signedIn) return <PublicShell narrow><p className="card">This reset link is invalid or has expired. <Link href="/forgot-password">Request a new one.</Link></p></PublicShell>
  if (signedIn && mode === 'login') return <Navigate to="/feed" replace />
  return <PublicShell narrow><AuthForm mode={mode} /></PublicShell>
}

export default function App() {
  useEffect(() => {
    // Signing in or out, here or in another tab, reloads what is on screen.
    const { data } = supabase.auth.onAuthStateChange((event) => { if (event === 'SIGNED_IN' || event === 'SIGNED_OUT') setTimeout(refresh, 0) })
    return () => data.subscription.unsubscribe()
  }, [])
  return (
    <>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Auth key="login" mode="login" />} />
        <Route path="/register" element={<Auth key="register" mode="register" />} />
        <Route path="/forgot-password" element={<Auth key="forgot" mode="forgot" />} />
        <Route path="/reset-password" element={<Auth key="reset" mode="reset" />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/terms" element={<Terms />} />
        <Route path="/guidelines" element={<Guidelines />} />
        <Route path="/onboarding" element={<Onboarding />} />
        <Route element={<Shell />}>
          <Route path="/feed" element={<Feed />} />
          <Route path="/post/:id" element={<Post />} />
          <Route path="/discover" element={<Discover />} />
          <Route path="/u/:username" element={<Profile />} />
          <Route path="/profile/edit" element={<Edit />} />
          <Route path="/connections" element={<Connections />} />
          <Route path="/messages" element={<Messages />} />
          <Route path="/messages/:id" element={<Conversation />} />
          <Route path="/notifications" element={<Notifications />} />
          <Route path="/saved" element={<Saved />} />
          <Route path="/communities" element={<Communities />} />
          <Route path="/communities/:slug" element={<Community />} />
          <Route path="/events" element={<Events />} />
          <Route path="/opportunities" element={<Opportunities />} />
          <Route path="/opportunities/:id" element={<Opportunity />} />
          <Route path="/mentorship" element={<Mentorship />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/admin" element={<Admin />} />
        </Route>
        <Route path="*" element={<Problem title="Page not found" text="It may have been removed, or you may not have access to it." />} />
      </Routes>
      <Toaster />
      <ServiceWorker />
    </>
  )
}
