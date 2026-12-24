// 把常见排版的题库文本整理成统一格式：题干一行、选项各占一行、答案与解析各一行。
// 转换保持幂等：对已经规范的文本重复执行结果不变，缺答案的题目也保留以便解析器给出明确报错。
const LETTERS = 'ABCDEFG'

type SegmentTarget = 'stem' | 'choice' | 'answer' | 'reason'

interface DraftBlock {
  number: string
  stem: string
  choices: string[]
  answer: string
  reason: string
  target: SegmentTarget
}

interface TailAnswer {
  answer: string
  reason: string
}

type LineToken =
  { kind: 'marker'; markerKind: 'option' | 'answer' | 'reason' } | { kind: 'text'; text: string }

const ANSWER_MARK =
  /(?:【\s*(?:(?:参\s*考|正\s*确)\s*)?答\s*案\s*】|(?:(?:参\s*考|正\s*确)\s*)?答\s*案)\s*[:：]?\s*/g
const REASON_MARK = /(?:【\s*解\s*析\s*】[:：]?|(?:答\s*案\s*)?解\s*析\s*[:：])\s*/g
const DOT_OPTION = /([A-Ga-g])[ \t]*[.．、:：][ \t]*/g
const BRACKET_OPTION = /[（(\[【][ \t]*([A-Ga-g])[ \t]*[）)\]】][ \t]*/g
const BARE_LINE_OPTION = /^([A-Ga-g])[ \t]{1,4}(?=\S)/
const PAGE_NOISE =
  /^(?:第\s*\d+\s*页(?:\s*(?:共\s*\d+\s*页|[/／|]\s*\d+))?|\d{1,3}\s*[/／]\s*\d{1,3}|[-—–·•]\s*\d{1,3}\s*[-—–·•]|\d{1,3})$/
const TAIL_HEADER =
  /(?:^|\n)\s*(?:参\s*考\s*答\s*案(?:\s*(?:与|及)\s*解\s*析)?|答\s*案\s*(?:速查|汇总))\s*[:：]?\s*(?:\n|$)/
// 资料标题或题型分区标题：不作为题干或答案解析并入题目。
const SECTION_LINE =
  /^(?:[一二三四五六七八九十]+[、.．]\s*(?:单项?选择?题|多选题|多项?选择题|判断题|填空题|简答题|名词解释|论述题|简单题).*|(?:单项?选择?题|多选题|多项?选择题|判断题|填空题|简答题|名词解释|论述题|简单题)\s*[（(].*[）)]\s*|\S{0,45}(?:复习资料|复习参考|参考资料|试题库|期末题库))$/

function joinPiece(prev: string, next: string): string {
  const right = next.trim()
  if (!prev) return right
  if (!right) return prev
  if (/[A-Za-z0-9]$/.test(prev) && /^[A-Za-z0-9]/.test(right)) return prev + ' ' + right
  // 题干或解析里的「1. …」子编号前保留一个空格，避免多行合成后粘成「甲2.」。
  if (/^\d{1,4}[.、．]\s/.test(right)) return prev + ' ' + right
  return prev + right
}

function cleanText(value: string): string {
  return value
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/(?<=[\u4e00-\u9fff])[ \t]+(?=[\u4e00-\u9fff])/g, '')
    .trim()
}

function answerLetters(raw: string): string {
  const text = raw.trim()
  const word = text.match(/^(正确|错误|对|错|√|×|✓|✗)$/)?.[1]
  if (word) return /^(正确|对|√|✓)$/.test(word) ? 'A' : 'B'
  const letters = text.match(/^[（(\[【\s]*([A-G](?:[、,，\s]*[A-G])*)(?![A-Za-z])/i)
  return letters ? letters[1].replace(/[^A-Ga-g]/g, '').toUpperCase() : ''
}

function parseTail(tail: string): Map<string, TailAnswer> {
  const map = new Map<string, TailAnswer>()
  const pattern =
    /第\s*(\d+)\s*题(?:的)?(?:参\s*考)?答\s*案\s*[:：]?\s*([^\n]*)((?:\n(?!\s*第\s*\d+\s*题)[^\n]*)*)/g
  for (const match of tail.matchAll(pattern)) {
    const firstLine = (match[2] || '').trim()
    REASON_MARK.lastIndex = 0
    const inlineReason = REASON_MARK.exec(firstLine)
    REASON_MARK.lastIndex = 0
    const answerText = inlineReason ? firstLine.slice(0, inlineReason.index).trim() : firstLine
    const restLines = [
      inlineReason ? firstLine.slice(inlineReason.index + inlineReason[0].length) : '',
      ...(match[3] || '').split('\n'),
    ]
      .map((line) => line.replace(/^\s*(?:【\s*解\s*析\s*】[:：]?|解\s*析\s*[:：])\s*/, '').trim())
      .filter(Boolean)
    const reason = restLines.reduce(joinPiece, '')
    const letters = answerLetters(answerText)
    if (letters && !map.has(match[1]))
      map.set(match[1], { answer: letters, reason: cleanText(reason) })
  }

  // 常见紧凑答案表：1-5：ACBDA / 1-5 ACBDA 区间形式，或每行多个「1.A 2.B」形式。
  for (const rawLine of tail.split('\n')) {
    const line = rawLine.trim()
    if (!line || line.startsWith('第')) continue
    const range = line.match(/^(\d{1,3})\s*[-–—~～]\s*(\d{1,3})\s*[:：]?\s*([A-Za-z\s、，,]+)$/)
    if (range) {
      const start = Number(range[1])
      const end = Number(range[2])
      const letters = range[3].replace(/[^A-Za-z]/g, '').toUpperCase()
      if (end >= start && end - start + 1 <= 100 && letters.length === end - start + 1) {
        for (let i = 0; i < letters.length; i++) {
          const key = String(start + i)
          if (!map.has(key) && /^[A-G]$/.test(letters[i]))
            map.set(key, { answer: letters[i], reason: '' })
        }
      }
      continue
    }
    for (const m of line.matchAll(
      /(\d{1,3})\s*[.、:：]\s*[（(\[【]?([A-Ga-g]{1,7})[）)\]】]?(?![A-Za-z])/g,
    )) {
      const key = String(Number(m[1]))
      if (!map.has(key)) map.set(key, { answer: m[2].toUpperCase(), reason: '' })
    }
    for (const m of line.matchAll(/(?:^|\s)(\d{1,3})\s+([A-Ga-g]{1,7})(?=\s|$)/g)) {
      const key = String(Number(m[1]))
      if (!map.has(key)) map.set(key, { answer: m[2].toUpperCase(), reason: '' })
    }
  }
  return map
}

interface Marker {
  index: number
  end: number
  kind: 'option' | 'answer' | 'reason'
}

function isOptionBoundary(line: string, start: number): boolean {
  if (start === 0) return true
  const prev = line[start - 1]
  return (
    /[\s。；;！？!?，,、：:）)】\]（(\[【》〈「『“”‘’•·●○▪]/.test(prev) ||
    /[\u4e00-\u9fff]/.test(prev)
  )
}

// 在一行内找下一个合法标记。选项字母须接续当前序号（首项为 A），避免把英文缩写或小数目误切成选项。
function findMarker(
  line: string,
  from: number,
  choiceCount: number,
  allowBare: boolean,
): Marker | null {
  const expected = LETTERS[choiceCount]
  const candidates: Marker[] = []

  if (expected) {
    const options: Marker[] = []
    let match: RegExpExecArray | null
    DOT_OPTION.lastIndex = from
    while ((match = DOT_OPTION.exec(line))) {
      if (match[1].toUpperCase() !== expected) continue
      // 支持紧凑连排选项（如 A.2025B.2035C.2049D.2050）：首个选项后紧跟着下一个选项字母，后续选项允许紧跟数字。
      const compactNext = new RegExp(LETTERS[choiceCount + 1] + '[.．、:：]').test(
        line.slice(match.index + match[0].length, match.index + match[0].length + 40),
      )
      // 已经识别出前一个选项后（choiceCount > 0），紧跟的下一个顺序字母选项直接认可（兼容 A.2025B.2035 连排）。
      const boundaryOk = isOptionBoundary(line, match.index) || choiceCount > 0
      if (!boundaryOk) continue
      if (
        !match[0].endsWith(' ') &&
        /\d/.test(line[match.index + match[0].length] ?? '') &&
        !(expected === 'A' ? compactNext : choiceCount > 0)
      )
        continue
      options.push({ index: match.index, end: match.index + match[0].length, kind: 'option' })
      break
    }
    BRACKET_OPTION.lastIndex = from
    while ((match = BRACKET_OPTION.exec(line))) {
      if (match[1].toUpperCase() !== expected || !isOptionBoundary(line, match.index)) continue
      options.push({ index: match.index, end: match.index + match[0].length, kind: 'option' })
      break
    }
    if (from === 0 && allowBare) {
      const bare = BARE_LINE_OPTION.exec(line)
      if (bare && bare[1].toUpperCase() === expected && !/^\d/.test(line.slice(bare[0].length)))
        options.push({ index: 0, end: bare[0].length, kind: 'option' })
    }
    if (options.length) {
      options.sort((a, b) => a.index - b.index)
      candidates.push(options[0])
    }
  }

  ANSWER_MARK.lastIndex = from
  let answerMatch: RegExpExecArray | null
  while ((answerMatch = ANSWER_MARK.exec(line))) {
    const prev = answerMatch.index > 0 ? line[answerMatch.index - 1] : ''
    const inlineWithColon = /[\u4e00-\u9fff]/.test(prev) && /[:：]/.test(answerMatch[0])
    if (answerMatch.index === 0 || /[\s。；;！？!?，,）)】\]【]/.test(prev) || inlineWithColon) {
      candidates.push({
        index: answerMatch.index,
        end: answerMatch.index + answerMatch[0].length,
        kind: 'answer',
      })
      break
    }
  }

  REASON_MARK.lastIndex = from
  const reasonMatch = REASON_MARK.exec(line)
  if (reasonMatch)
    candidates.push({
      index: reasonMatch.index,
      end: reasonMatch.index + reasonMatch[0].length,
      kind: 'reason',
    })

  candidates.sort((a, b) => a.index - b.index)
  return candidates[0] ?? null
}

// 将一行按标记位置切成有序片段：标记本身一个 token，其余为普通文本 token。
function tokenizeLine(line: string, choiceCount: number, allowBare: boolean): LineToken[] {
  const tokens: LineToken[] = []
  let pos = 0
  let count = choiceCount

  while (pos < line.length) {
    const marker = findMarker(line, pos, count, allowBare)
    const end = marker ? marker.index : line.length
    const text = line.slice(pos, end).trim()
    if (text) tokens.push({ kind: 'text', text })
    if (!marker) break
    tokens.push({ kind: 'marker', markerKind: marker.kind })
    if (marker.kind === 'option') count++
    pos = marker.end
  }
  return tokens
}

function emptyBlock(number = ''): DraftBlock {
  return { number, stem: '', choices: [], answer: '', reason: '', target: 'stem' }
}

function hasContent(block: DraftBlock): boolean {
  return !!(block.stem || block.choices.length || block.answer || block.reason)
}

function isBareSublistLine(line: string): boolean {
  return /^(?:\d{1,4}\s*[、.．](?!\d)|[（(]\d{1,4}[）)])/.test(line)
}

// 识别题号行：`第N题`、`N.`、`N、` 与 `（N）`。裸数字题号要求序号衔接、重启或空行分隔，防止把题干/解析里的编号列表切成新题。
function matchHead(
  line: string,
  block: DraftBlock,
  pendingBreak: boolean,
  reasonSublist: boolean,
): { number: string; text: string } | null {
  const named = line.match(/^第\s*(\d{1,4})\s*题\s*[、.．:：]?\s*(.+)$/)
  if (named && !/^(?:答\s*案|解\s*析)/.test(named[2].trim())) {
    return { number: String(Number(named[1])), text: named[2].trim() }
  }
  const bare = line.match(/^(?:(\d{1,4})\s*[、.．](?!\d)\s*|([（(])(\d{1,4})[）)]\s*)(.+)$/)
  if (!bare) return null
  const num = Number(bare[1] ?? bare[3])
  const text = bare[4].trim()
  if (bare[3] && /^(?:年|月)/.test(text)) return null
  if (!hasContent(block)) return { number: String(num), text }

  const prevNum = Number(block.number)
  const sequential = /^\d+$/.test(block.number) && num === prevNum + 1
  const complete = block.choices.length >= 2 && !!block.answer
  const inReason = block.target === 'reason' && !!block.reason
  // 解析内未空行出现的「1. …」视为解析小点，其后连续的「2. …」也不再切成新题。
  if (inReason && reasonSublist && !pendingBreak) return null
  if (inReason && !pendingBreak && num === 1) return null

  const restart = num === 1 && !inReason && (block.choices.length > 0 || !!block.answer)
  const separatedAfterQuestion = complete && (pendingBreak || block.target === 'answer')
  if (sequential || restart || separatedAfterQuestion) return { number: String(num), text }
  return null
}

function applyAnswer(block: DraftBlock, rawValue: string) {
  const value = rawValue.trim()
  const judgment = value.match(/^(正确|错误|对|错|√|×|✓|✗)$/)?.[1]
  if (judgment) {
    if (block.choices.length < 2) block.choices = ['正确', '错误']
    block.answer = /^(正确|对|√|✓)$/.test(judgment) ? 'A' : 'B'
    block.target = 'answer'
    return
  }
  const letters = answerLetters(value)
  block.answer = letters || value.replace(/\s+/g, '')
  block.target = 'answer'
}

function renderBlock(block: DraftBlock, tail: Map<string, TailAnswer>): string {
  let { answer, reason } = block
  if (!answer && block.number && tail.has(block.number)) {
    const saved = tail.get(block.number)!
    answer = saved.answer
    if (!reason) reason = saved.reason
  }
  let stem = cleanText(block.stem)
  // 部分题库直接把答案填在题干末尾括号里（如「题干……（C）」）：题目块本身有选项时自动识别并还原为空括号。
  if (!answer && block.choices.length >= 2) {
    let bracketAnswer: { index: number; end: number; letter: string } | undefined
    for (const m of stem.matchAll(/[（(\[【]\s*([A-Ga-g])\s*[）)\]】]/g)) {
      bracketAnswer = { index: m.index, end: m.index + m[0].length, letter: m[1].toUpperCase() }
    }
    if (bracketAnswer && bracketAnswer.index >= stem.length - 14) {
      answer = bracketAnswer.letter
      stem = (stem.slice(0, bracketAnswer.index) + '（ ）' + stem.slice(bracketAnswer.end)).trim()
    }
  }
  const lines: string[] = []
  if (stem) lines.push(block.number ? block.number + '. ' + stem : stem)
  for (let i = 0; i < block.choices.length; i++) {
    lines.push(LETTERS[i] + '. ' + cleanText(block.choices[i]))
  }
  if (answer) lines.push('答案：' + answer)
  if (reason) lines.push('解析：' + cleanText(reason))
  return lines.join('\n')
}

export function formatBank(raw: string): string {
  const normalized = raw
    .replace(/\r\n?/g, '\n')
    .replace(/\u3000/g, ' ')
    .replace(/[\u200b\ufeff]/g, '')
    // OCR 常把选项字母识别成全角 Ａ-Ｇ，仅转换字母保留中文括号标点。
    .replace(/[\uFF21-\uFF27]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xff21 + 65))
    .replace(/[\uFF41-\uFF47]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xff41 + 65))
  // PDF/Word 折行可能把「答案：」「解析：」从中间拆开（如行尾「答」、下一行「案：C」）。
  const joinedMarkers = normalized.replace(/(?:答\s*\n\s*案|解\s*\n\s*析)(?=\s*[:：])/g, (m) =>
    m.startsWith('答') ? '答案' : '解析',
  )
  const tailHeader = TAIL_HEADER.exec(joinedMarkers)
  const body = tailHeader ? joinedMarkers.slice(0, tailHeader.index) : joinedMarkers
  const tail = tailHeader
    ? parseTail(joinedMarkers.slice(tailHeader.index + tailHeader[0].length))
    : new Map<string, TailAnswer>()

  const blocks: DraftBlock[] = []
  let block = emptyBlock()
  let pendingBreak = false
  let reasonSublist = false

  const flush = () => {
    if (hasContent(block)) blocks.push(block)
    block = emptyBlock()
    pendingBreak = false
    reasonSublist = false
  }

  for (const rawLine of body.split('\n')) {
    const line = rawLine.trim()
    if (!line) {
      pendingBreak = true
      continue
    }
    if (line === '题目部分' || SECTION_LINE.test(line)) {
      pendingBreak = false
      continue
    }
    if (block.target === 'answer' && block.answer && PAGE_NOISE.test(line)) {
      pendingBreak = false
      continue
    }

    const head = matchHead(line, block, pendingBreak, reasonSublist)
    let bodyLine = line
    if (head) {
      flush()
      block.number = head.number
      block.target = 'stem'
      bodyLine = head.text
      pendingBreak = false
    }
    if (!head && block.target === 'reason' && isBareSublistLine(line)) reasonSublist = true

    for (const token of tokenizeLine(
      bodyLine,
      block.choices.length,
      !!head || !!(block.stem || block.choices.length),
    )) {
      if (token.kind === 'marker') {
        pendingBreak = false
        if (token.markerKind === 'option') {
          block.choices.push('')
          block.target = 'choice'
        } else if (token.markerKind === 'answer') {
          block.answer = ''
          block.target = 'answer'
        } else {
          block.target = 'reason'
        }
        continue
      }

      // 只有「选项和答案已齐全」的完整题目才靠空行拆新题；未答齐的题干/选项被折行空行切开时继续拼接，不腰斩题目。
      if (pendingBreak && block.choices.length >= 2 && block.answer) flush()
      pendingBreak = false
      if (block.target === 'choice' && block.choices.length) {
        const last = block.choices.length - 1
        block.choices[last] = joinPiece(block.choices[last], token.text)
      } else if (block.target === 'answer' && !block.answer) {
        applyAnswer(block, token.text)
      } else if (block.target === 'answer') {
        block.reason = joinPiece(block.reason, token.text)
        block.target = 'reason'
      } else if (block.target === 'reason') {
        block.reason = joinPiece(block.reason, token.text)
      } else {
        block.stem = joinPiece(block.stem, token.text)
      }
    }
  }
  flush()

  // OCR 在完整题目后常带出书名/页脚/漏标“解析”的纯文字残片：并入上一题解析，避免生成无选项的假题。
  // 带题号或带选项的块一律保留，交给解析器严格校验，绝不静默丢弃真题。
  const cleaned: DraftBlock[] = []
  for (const item of blocks) {
    const prev = cleaned[cleaned.length - 1]
    if (
      !item.choices.length &&
      !item.answer &&
      !item.number &&
      prev &&
      prev.choices.length >= 2 &&
      prev.answer
    ) {
      prev.reason = joinPiece(prev.reason, joinPiece(item.stem, item.reason))
      continue
    }
    cleaned.push(item)
  }

  return cleaned
    .map((item) => renderBlock(item, tail))
    .filter(Boolean)
    .join('\n\n')
}
