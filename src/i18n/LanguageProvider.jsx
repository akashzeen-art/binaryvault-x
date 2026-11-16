import { useEffect, useMemo } from 'react'
import { LanguageContext, LANG_KEY } from './context'
import { translations, DEFAULT_LANG } from './translations'

export default function LanguageProvider({ children }) {
  useEffect(() => {
    localStorage.setItem(LANG_KEY, DEFAULT_LANG)
    document.documentElement.lang = DEFAULT_LANG
  }, [])

  const value = useMemo(
    () => ({ lang: DEFAULT_LANG, setLang: () => {}, t: translations[DEFAULT_LANG] }),
    [],
  )

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
}
