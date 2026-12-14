import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { findNavItem } from '../../shared/navigation.ts'

const SITE = 'AZTU'
const PUBLIC_PATHS = ['/', '/login']

function setRobots(content: string) {
  let tag = document.querySelector<HTMLMetaElement>('meta[name="robots"]')
  if (!tag) {
    tag = document.createElement('meta')
    tag.name = 'robots'
    document.head.appendChild(tag)
  }
  tag.content = content
}

/** Keeps the tab title per page and marks the signed-in pages (private data) noindex. */
export function useDocumentSeo() {
  const { pathname } = useLocation()
  const { t, i18n } = useTranslation()
  const language = i18n.language

  useEffect(() => {
    const isPublic = PUBLIC_PATHS.includes(pathname)
    setRobots(isPublic ? 'index, follow, max-image-preview:large' : 'noindex, nofollow')

    if (isPublic) {
      document.title = t('seo.title')
      return
    }
    const item = findNavItem(pathname)
    document.title = item ? `${t(item.labelKey)} – ${SITE}` : SITE
  }, [pathname, t, language])
}
