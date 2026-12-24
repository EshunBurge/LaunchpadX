export function savedTheme() {
  try { return localStorage.getItem('lpx-theme') ?? 'system' } catch { return 'system' }
}
export function applyTheme(t: string) {
  try { localStorage.setItem('lpx-theme', t) } catch { /* storage unavailable */ }
  if (t === 'light' || t === 'dark') document.documentElement.dataset.theme = t
  else delete document.documentElement.dataset.theme
}
