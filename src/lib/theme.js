// Light, dark, or whatever the computer is set to. index.html applies the same rule before the first paint.
const KEY = 'weddzpm.theme'
const system = matchMedia('(prefers-color-scheme: dark)')

export const getTheme = () => localStorage.getItem(KEY) ?? 'auto'

export function setTheme(choice) {
  if (choice === 'auto') localStorage.removeItem(KEY)
  else localStorage.setItem(KEY, choice)
  apply()
}

function apply() {
  const choice = getTheme()
  document.documentElement.dataset.theme = choice === 'auto' ? (system.matches ? 'dark' : 'light') : choice
}

system.addEventListener('change', apply)
