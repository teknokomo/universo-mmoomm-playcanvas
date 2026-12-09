declare const __MMOOMM_PCUI_CSS__: string
declare const __MMOOMM_BROWSER_UI_CSS__: string

interface StyleReference {
  element: HTMLStyleElement
  count: number
}

const styleReferences = new WeakMap<Document, StyleReference>()

const bundledStyles = (): string => {
  const pcui = typeof __MMOOMM_PCUI_CSS__ === 'string' ? __MMOOMM_PCUI_CSS__ : ''
  const app = typeof __MMOOMM_BROWSER_UI_CSS__ === 'string' ? __MMOOMM_BROWSER_UI_CSS__ : ''
  return pcui + '\n' + app
}

export const acquireBrowserUiStyles = (document: Document): (() => void) => {
  let reference = styleReferences.get(document)
  if (!reference) {
    const element = document.createElement('style')
    element.setAttribute('data-mmoomm-browser-ui-style', '')
    element.textContent = bundledStyles()
    ;(document.head ?? document.documentElement).appendChild(element)
    reference = { element, count: 0 }
    styleReferences.set(document, reference)
  }

  reference.count += 1
  let released = false
  return () => {
    if (released) return
    released = true
    const current = styleReferences.get(document)
    if (!current) return
    current.count -= 1
    if (current.count <= 0) {
      current.element.remove()
      styleReferences.delete(document)
    }
  }
}
