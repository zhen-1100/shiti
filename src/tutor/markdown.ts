// 轻量、零依赖的 Markdown 渲染：先整体转义 HTML，只生成受白名单控制的标签，天然防 XSS。
function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (ch) => {
    const map: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    }
    return map[ch]
  })
}

function inline(text: string) {
  const codeSpans: string[] = []
  let out = text.replace(/`([^`\n]+)`/g, (_, code: string) => {
    codeSpans.push('<code>' + code + '</code>')
    return '\u0001' + (codeSpans.length - 1) + '\u0001'
  })
  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
  out = out.replace(/(^|[^A-Za-z0-9])\*([^*\n]+)\*(?![A-Za-z0-9])/g, '$1<em>$2</em>')
  out = out.replace(/\u0001(\d+)\u0001/g, (_, i: string) => codeSpans[Number(i)] ?? '')
  return out
}

export function renderMarkdown(source: string): string {
  if (!source) return ''
  const clean = source
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
  const fences: string[] = []
  const withPlaceholders = clean.replace(/```[^\n`]*\n([\s\S]*?)(?:```|$)/g, (_, body: string) => {
    fences.push('<pre><code>' + escapeHtml(body.replace(/\n$/, '')) + '</code></pre>')
    return '\u0002' + (fences.length - 1) + '\u0002'
  })

  const lines = withPlaceholders.split('\n')
  const html: string[] = []
  let paragraph: string[] = []
  let listTag: 'ul' | 'ol' | null = null

  const flushParagraph = () => {
    if (paragraph.length) {
      html.push('<p>' + paragraph.map(inline).join('<br>') + '</p>')
      paragraph = []
    }
  }
  const closeList = () => {
    if (listTag) {
      html.push('</' + listTag + '>')
      listTag = null
    }
  }

  for (const rawLine of lines) {
    const line = rawLine.trimEnd()
    const fenceIndex = line.trim().match(/^\u0002(\d+)\u0002$/)
    if (fenceIndex) {
      flushParagraph()
      closeList()
      html.push(fences[Number(fenceIndex[1])] ?? '')
      continue
    }
    if (!line.trim()) {
      flushParagraph()
      closeList()
      continue
    }
    const heading = line.match(/^(#{1,4})\s+(.+)$/)
    if (heading) {
      flushParagraph()
      closeList()
      const tag = heading[1].length <= 2 ? 'h3' : 'h4'
      html.push('<' + tag + '>' + inline(escapeHtml(heading[2])) + '</' + tag + '>')
      continue
    }
    if (/^\s*(?:-{3,}|\*{3,})\s*$/.test(line)) {
      flushParagraph()
      closeList()
      html.push('<hr>')
      continue
    }
    const ul = line.match(/^\s*[-*•]\s+(.+)$/)
    const ol = line.match(/^\s*\d+[.、)]\s+(.+)$/)
    if (ul || ol) {
      flushParagraph()
      const tag = ul ? 'ul' : 'ol'
      if (listTag !== tag) {
        closeList()
        html.push('<' + tag + '>')
        listTag = tag
      }
      html.push('<li>' + inline(escapeHtml((ul ?? ol)![1])) + '</li>')
      continue
    }
    const quote = line.match(/^>\s?(.*)$/)
    if (quote) {
      flushParagraph()
      closeList()
      html.push('<blockquote>' + inline(escapeHtml(quote[1])) + '</blockquote>')
      continue
    }
    closeList()
    paragraph.push(escapeHtml(line))
  }
  flushParagraph()
  closeList()
  return html.join('')
}
