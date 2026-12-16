import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { findNavItem } from '@shared/navigation.ts'

const SITE = 'AZTU'
const PUBLIC_PATHS = ['/', '/login']

/** Sets the content of a <meta> tag (found by its name or property attribute), creating the tag when it is missing. */
function setMeta(attribute: 'name' | 'property', key: string, content: string) {
  let tag = document.querySelector<HTMLMetaElement>(`meta[${attribute}="${key}"]`)
  if (!tag) {
    tag = document.createElement('meta')
    tag.setAttribute(attribute, key)
    document.head.appendChild(tag)
  }
  tag.content = content
}

/** Keeps the tab title and description per page and language, and marks the signed-in pages (private data) noindex. */
export function useDocumentSeo() {
  const { pathname } = useLocation()
  const { t, i18n } = useTranslation()
  const language = i18n.language

  useEffect(() => {
    const isPublic = PUBLIC_PATHS.includes(pathname)
    setMeta('name', 'robots', isPublic ? 'index, follow, max-image-preview:large' : 'noindex, nofollow')

    if (isPublic) {
      const title = t('seo.title')
      const description = t('seo.description')
      document.title = title
      setMeta('name', 'description', description)
      setMeta('property', 'og:title', title)
      setMeta('property', 'og:description', description)
      setMeta('name', 'twitter:title', title)
      setMeta('name', 'twitter:description', description)
      return
    }
    const item = findNavItem(pathname)
    document.title = item ? `${t(item.labelKey)} – ${SITE}` : SITE
  }, [pathname, t, language])
}
