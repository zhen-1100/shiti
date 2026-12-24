export interface StreamState {
  text: string
  finished: boolean
  finishReason: string | null
}

export function completionStream(render: (text: string) => void) {
  let buffer = '',
    text = '',
    finished = false
  let finishReason: string | null = null

  function line(s: string) {
    if (!s.startsWith('data:')) return
    const payload = s.slice(5).trim()
    if (!payload) return
    if (payload === '[DONE]') {
      finished = true
      return
    }
    if (finished) return
    let chunk: any
    try {
      chunk = JSON.parse(payload)
    } catch {
      // 个别服务商的心跳或非 JSON 分片不应打断整段回答。
      return
    }
    if (chunk.error) throw Error(chunk.error.message || '模型返回错误')
    const choice = chunk.choices?.[0]
    const part = choice?.delta?.content
    if (typeof part === 'string' && part) {
      text += part
      render(text)
    }
    // 除 stop 外，length（达到 token 上限）等 finish_reason 同样表示生成结束。
    if (choice?.finish_reason) {
      finishReason = String(choice.finish_reason)
      finished = true
    }
  }

  return {
    push(chunk: string) {
      buffer += chunk
      const lines = buffer.split(/\r?\n/)
      buffer = lines.pop()!
      for (const row of lines) line(row)
    },
    // 只要已经收到文本就保留并返回；只有完全空响应才视为失败。
    finish() {
      for (const row of (buffer + '\n').split(/\r?\n/)) line(row)
      buffer = ''
      if (!text.trim()) throw Error('未完整接收回答')
      return text.trim()
    },
    state(): StreamState {
      return { text: text.trim(), finished, finishReason }
    },
  }
}

export interface ReplyCheck {
  text: string
  warning?: string
}

// 校验模型输出：普通引文瑕疵只在末尾附提示，不整段抹掉；答前泄题只遮答案短语；
// 只有给出的答案与本题判分冲突时才整体拦截，避免误导考生。
export function checkReply(text: string, allowed: string[], key: string): ReplyCheck {
  const clean = (s: string) => s.replace(/\s/g, '')
  const sources = allowed.map(clean)
  const badCitations = new Set<string>()
  for (const match of text.matchAll(/(?:19|20)\d\d\s*年\s*(?:(?:临床|基础)\s*)?第\s*\d+\s*题/g)) {
    if (!sources.includes(clean(match[0]))) badCitations.add(match[0].replace(/\s+/g, ' '))
  }

  let output = text
  let warning: string | undefined
  const answer = text.match(
    /(?:本题(?:的)?(?:正确|参考)?答案|本题应选)\s*(?:是|为|选|[：:])?\s*([A-G](?:[、,， ]*[A-G])*)(?![a-zA-Z])/i,
  )
  if (answer) {
    if (!key) {
      output = text.replace(answer[0], '答案：[答前保密]')
      warning = '已隐藏直接给出的答案，请先自己作答。'
    } else if (
      answer[1]
        .replace(/[^a-g]/gi, '')
        .toUpperCase()
        .split('')
        .sort()
        .join('') !== key
    ) {
      const safe =
        '模型给出的答案与本题判分依据有冲突，已停止展示这段回答。请以本题参考答案为准，或展开下方真题核对。'
      return { text: safe, warning: safe }
    }
  }
  if (badCitations.size) {
    const list = [...badCitations].slice(0, 3).join('、')
    output +=
      '\n\n> 提示：回答中提及的「' + list + '」未能与本机检索结果核对，请以本题资料和下方真题为准。'
    warning ??= '部分题号未经检索核对，已在回答末尾注明。'
  } else if (!key && answer) {
    output += '\n\n（提交答案后可查看完整解析与对错分析。）'
  }
  return { text: output, warning }
}
