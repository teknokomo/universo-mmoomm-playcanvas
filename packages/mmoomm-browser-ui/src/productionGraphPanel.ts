import type { PlayCanvasWidgetChoice, PlayCanvasWidgetText } from '@teknokomo/platformo-react-contracts/playcanvas/host'
import { resolvePlayCanvasWidgetText, type MmoommBrowserUiLocale } from './localization.js'

const SVG_NAMESPACE = 'http://www.w3.org/2000/svg'

export interface ProductionGraphButtonHandle {
  element: HTMLButtonElement
  listen(listener: () => void): void
}

export interface ProductionGraphPanelOptions {
  document: Document
  locale: MmoommBrowserUiLocale
  label: PlayCanvasWidgetText
  edgeLabel?: PlayCanvasWidgetText
  description: PlayCanvasWidgetText
  nodes: readonly PlayCanvasWidgetChoice[]
  edges: readonly PlayCanvasWidgetChoice[]
  createButton(parent: HTMLElement, label: string, pressed: boolean): ProductionGraphButtonHandle
  onSelectNode(stepId: string): void
}

/** Renders the product-owned production DAG using the existing PCUI button lifecycle. */
export const renderProductionGraphPanel = (options: ProductionGraphPanelOptions): HTMLElement => {
  const { document, locale, nodes, edges } = options
  const section = document.createElement('section')
  section.className = 'mmoomm-browser-ui__production-graph'
  section.setAttribute('aria-label', resolvePlayCanvasWidgetText(options.label, locale))

  const heading = document.createElement('h3')
  heading.className = 'mmoomm-browser-ui__section-title'
  heading.textContent = resolvePlayCanvasWidgetText(options.label, locale)
  section.appendChild(heading)

  const description = document.createElement('p')
  description.className = 'mmoomm-browser-ui__dialog-description'
  description.textContent = resolvePlayCanvasWidgetText(options.description, locale)
  section.appendChild(description)

  if (options.edgeLabel) {
    const edgeHeading = document.createElement('h4')
    edgeHeading.className = 'mmoomm-browser-ui__section-title'
    edgeHeading.textContent = resolvePlayCanvasWidgetText(options.edgeLabel, locale)
    section.appendChild(edgeHeading)
  }

  const viewport = document.createElement('div')
  viewport.className = 'mmoomm-browser-ui__production-graph-viewport'
  viewport.setAttribute('data-testid', 'production-plan-graph')
  const canvas = document.createElement('div')
  canvas.className = 'mmoomm-browser-ui__production-graph-canvas'
  const rowHeight = 112
  const canvasHeight = Math.max(rowHeight, nodes.length * rowHeight)
  canvas.style.height = `${canvasHeight}px`

  const svg = document.createElementNS(SVG_NAMESPACE, 'svg')
  svg.classList.add('mmoomm-browser-ui__production-graph-edges')
  svg.setAttribute('aria-hidden', 'true')
  svg.setAttribute('focusable', 'false')
  svg.setAttribute('viewBox', `0 0 470 ${canvasHeight}`)
  svg.setAttribute('width', '470')
  svg.setAttribute('height', String(canvasHeight))

  const nodeIndexes = new Map(nodes.map((node, index) => [node.value, index]))
  for (const edge of edges) {
    const separator = edge.value.indexOf('|')
    if (separator <= 0) continue
    const from = nodeIndexes.get(edge.value.slice(0, separator))
    const to = nodeIndexes.get(edge.value.slice(separator + 1))
    if (from === undefined || to === undefined || from === to) continue
    const fromY = from * rowHeight + 44
    const toY = to * rowHeight + 44
    const line = document.createElementNS(SVG_NAMESPACE, 'path')
    line.classList.add('mmoomm-browser-ui__production-graph-edge')
    line.setAttribute('d', `M 178 ${fromY} C 72 ${fromY}, 72 ${toY}, 178 ${toY}`)
    svg.appendChild(line)
    const arrow = document.createElementNS(SVG_NAMESPACE, 'path')
    arrow.classList.add('mmoomm-browser-ui__production-graph-arrow')
    arrow.setAttribute('d', `M 168 ${toY - 5} L 178 ${toY} L 168 ${toY + 5}`)
    svg.appendChild(arrow)
  }
  canvas.appendChild(svg)

  nodes.forEach((node, index) => {
    const label = resolvePlayCanvasWidgetText(node.label, locale)
    const detail = node.detail ? resolvePlayCanvasWidgetText(node.detail, locale) : ''
    const button = options.createButton(canvas, label, node.pressed)
    button.element.classList.add('mmoomm-browser-ui__production-graph-node')
    button.element.style.top = `${index * rowHeight + 10}px`
    button.element.setAttribute('data-testid', 'production-plan-node')
    button.element.setAttribute('aria-label', detail ? `${label}. ${detail}` : label)
    if (detail) {
      const detailElement = document.createElement('span')
      detailElement.className = 'mmoomm-browser-ui__production-graph-node-detail'
      detailElement.textContent = detail
      button.element.appendChild(detailElement)
    }
    button.listen(() => options.onSelectNode(node.value))
  })

  const accessibleEdges = document.createElement('ul')
  accessibleEdges.className = 'mmoomm-browser-ui__visually-hidden'
  accessibleEdges.setAttribute('aria-label', resolvePlayCanvasWidgetText(options.edgeLabel ?? options.label, locale))
  for (const edge of edges) {
    const item = document.createElement('li')
    item.textContent = resolvePlayCanvasWidgetText(edge.label, locale)
    accessibleEdges.appendChild(item)
  }
  canvas.appendChild(accessibleEdges)
  viewport.appendChild(canvas)
  section.appendChild(viewport)
  return section
}
