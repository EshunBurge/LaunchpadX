// Stands in for next/navigation.
import { useMemo } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { refresh } from '@/lib/app'

export const usePathname = () => useLocation().pathname
export function useRouter() {
  const navigate = useNavigate()
  return useMemo(() => ({ push: (to: string) => navigate(to), replace: (to: string) => navigate(to, { replace: true }), refresh }), [navigate])
}
