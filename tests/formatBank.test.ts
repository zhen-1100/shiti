import test from 'node:test'
import assert from 'node:assert/strict'
import { formatBank } from '../src/formatBank.ts'
import { parseBank, parseBankAuto } from '../src/importBank.ts'

test('分层资料按题号关联文末答案，拒绝缺答案的题目', () => {
  const content =
    '题目部分\n1、第一题\nA. 实例\nB. 选项\n2、第二题\nA. 选项\nB. 示例\n参考答案与解析\n第 2 题答案：B\n第 1 题答案：A'
  const bank = parseBank(formatBank(content), '导入', 'local')
  assert.deepEqual(
    bank.questions.map((q) => q.correct),
    [[0], [1]],
  )
  assert.throws(() => parseBank(formatBank(content.split('第 1 题答案')[0]), '导入', 'local'))
})

test('题干换行、同一行选项与括号标注的答案', () => {
  const body = formatBank('1. 试题\n换行\nA. 甲 B. 乙\n【答案】A\n【解析】材料')
  const q = parseBank(body, '预览', 'local').questions[0]
  assert.deepEqual(q.choices, ['甲', '乙'])
  assert.equal(q.reason, '材料')
})

test('真实截图混排：题干折行、A. 后跨行续写选项与紧凑标号', () => {
  const raw =
    '（ ）通过了关于《中国共产党章程\n（修正案）》的决议，把习近平新时代\n中国特色社会主义思想写入党章。A. 党\n的十七大\nB.党的十八大\nC.党的十九大\nD.党的二十大\n答案：C'
  const formatted = formatBank(raw)
  assert.equal(formatBank(formatted), formatted, '整理结果必须幂等')
  const bank = parseBank(raw, '截图', 'local')
  assert.equal(bank.questions.length, 1)
  const q = bank.questions[0]
  assert.equal(
    q.stem,
    '（ ）通过了关于《中国共产党章程（修正案）》的决议，把习近平新时代中国特色社会主义思想写入党章。',
  )
  assert.deepEqual(q.choices, ['党的十七大', '党的十八大', '党的十九大', '党的二十大'])
  assert.deepEqual(q.correct, [2])
})

test('多题无空行、括号答案、多行解析与判断对错文字', () => {
  const raw = [
    '第1题 下列哪项正确？',
    'A、甲',
    'B：乙',
    '答案：（B）',
    '解析：第一句说明',
    '第二句补充说明',
    '第2题 判断该说法',
    '答案：错误',
    '第3题 多选测试',
    'A. 一',
    'B. 二',
    'C. 三',
    '【答案】(C、A)',
  ].join('\n')
  const bank = parseBank(raw, '综合', 'local')
  assert.equal(bank.questions.length, 3)
  assert.deepEqual(bank.questions[0].correct, [1])
  assert.equal(bank.questions[0].reason, '第一句说明第二句补充说明')
  assert.deepEqual(bank.questions[1].choices, ['正确', '错误'])
  assert.deepEqual(bank.questions[1].correct, [1])
  assert.equal(bank.questions[1].kind, '判断')
  assert.deepEqual(bank.questions[2].correct, [2, 0])
  assert.equal(formatBank(formatBank(raw)), formatBank(raw))
})

test('无题号题目靠空行拆分，文末解析多行合并', () => {
  const raw =
    '题干一\nA. 甲\nB. 乙\n答案：A\n解析：解析甲\n\n题干二\nA. 丙\nB. 丁\n答案:（B）\n参考答案与解析'
  // 正文自带答案时优先使用正文答案，不被空文末段覆盖。
  const b1 = parseBank(raw, '空行', 'local')
  assert.equal(b1.questions.length, 2)
  assert.deepEqual(b1.questions[1].correct, [1])

  const tailDoc =
    '1. 甲题\nA. x\nB. y\n\n2. 乙题\nA. p\nB. q\n参考答案与解析\n第 1 题答案：B\n【解析】：第一题\n分两行的说明\n第 2 题答案：A\n解析：第二题说明'
  const b2 = parseBank(tailDoc, '文末', 'local')
  assert.deepEqual(
    b2.questions.map((q) => q.correct),
    [[1], [0]],
  )
  assert.equal(b2.questions[0].reason, '第一题分两行的说明')
  assert.equal(b2.questions[1].reason, '第二题说明')
})

test('严格拒绝缺题干、空选项、重复选项、越界或重复答案', () => {
  const badInputs = [
    '',
    '只有题干没有选项和答案',
    '题干\nB. 乙\nC. 丙\n答案：B',
    '题干\nA. 甲\nB.\n答案：A',
    '题干\nA. 一样\nB. 一样\n答案：A',
    '题干\nA. 甲\nB. 乙\n答案：C',
    '题干\nA. 甲\nB. 乙\n答案：AA',
    '题干\nA. 甲\nB. 乙\n答案：H',
  ]
  for (const input of badInputs) {
    assert.throws(() => parseBank(input, '校验', 'local'), /第 1 题|请填写/)
  }
})

test('OCR 页脚与全角/括号/紧凑答案容错，且严格幂等', () => {
  const stem =
    '（ ）通过了关于《中国共产党章程（修正案）》的决议，把习近平新时代中国特色社会主义思想写入党章。'
  const raw = [
    '（ ）通过了关于《中国共产党章程',
    '（修正案）》的决议，把习近平新时代',
    '中国特色社会主义思想写入党章。',
    'Ａ. 党的十七大',
    '（B）党的十八大',
    'C 党的十九大',
    'D.党的二十大答案：（C）',
    '',
    '第 1 页',
  ].join('\n')
  const formatted = formatBank(raw)
  assert.equal(formatBank(formatted), formatted)
  const bank = parseBank(formatted, '政治', 'local')
  assert.equal(bank.questions.length, 1)
  assert.equal(bank.questions[0].stem, stem)
  assert.deepEqual(bank.questions[0].choices, [
    '党的十七大',
    '党的十八大',
    '党的十九大',
    '党的二十大',
  ])
  assert.deepEqual(bank.questions[0].correct, [2])

  // 答案后隔行带出的页脚残片并入解析，不生成假的“第 2 题”；资料标题行则直接忽略。
  const withBookTail = parseBank(
    stem + '\nA. 十七大\nB. 十八大\nC. 十九大\nD. 二十大\n答案：C\n\n中医基础理论笔记',
    '政治',
    'p',
  )
  assert.equal(withBookTail.questions.length, 1)
  assert.equal(withBookTail.questions[0].reason, '中医基础理论笔记')
  const withHeaderTail = parseBank(
    stem + '\nA. 十七大\nB. 十八大\n答案：A\n\n概论复习资料',
    '政治',
    'p',
  )
  assert.equal(withHeaderTail.questions.length, 1)
  assert.equal(withHeaderTail.questions[0].reason, '导入时未填写解析。')

  // 带题号的残缺下一题不会被吞掉，仍严格报错并指出识别到的内容。
  assert.throws(
    () => parseBank(stem + '\nA. 十七大\nB. 十八大\n答案：A\n\n2. 没写完的第二题', '政治', 'p'),
    /第 2 题.*没写完的第二题/,
  )
})

test('常见免整理排版：小写选项、无空格第N题、题干括号答案与紧凑/区间答案表', () => {
  const raw = [
    '第1题下列哪项属于操作系统',
    'a. Windows',
    'b. 圆规',
    'c. 直尺',
    '答案：a',
    '2. 人体最大的器官是（c）',
    'A. 肝',
    'B. 心脏',
    'C. 皮肤',
    '（3）正常成年人的体温接近',
    'Ａ. 36.5℃',
    'Ｂ. 40℃',
    '答案汇总',
    '3.A',
  ].join('\n')
  const formatted = formatBank(raw)
  assert.equal(formatBank(formatted), formatted)
  const bank = parseBank(raw, '混合', 'local')
  assert.deepEqual(
    bank.questions.map((q) => q.correct),
    [[0], [2], [0]],
  )
  assert.equal(bank.questions[1].stem, '人体最大的器官是（ ）')

  const rangeRaw =
    '1. 题一\nA. x\nB. y\n2. 题二\nA. p\nB. q\n3. 题三\nA. m\nB. n\nC. z\n参考答案\n1-3：BAC'
  const rangeBank = parseBank(rangeRaw, '区间', 'local')
  assert.deepEqual(
    rangeBank.questions.map((q) => q.correct),
    [[1], [0], [2]],
  )
})

test('题干与解析中的编号小点不切新题，子编号之间保留可读空格', () => {
  const raw =
    '以下说法错误的是\n1. 子说法甲\n2. 子说法乙\nA. 选项一\nB. 选项二\n答案：A\n解析：原因如下\n1. 第一点\n2. 第二点'
  const formatted = formatBank(raw)
  assert.equal(formatBank(formatted), formatted)
  const q = parseBank(raw, '小点', 'local').questions[0]
  assert.equal(q.stem, '以下说法错误的是 1. 子说法甲 2. 子说法乙')
  assert.equal(q.reason, '原因如下 1. 第一点 2. 第二点')
})

test('parseBankAuto 自动保住可识别题目并列出跳过片段，全无可识别题时报错', () => {
  const raw =
    '1. 好题一\nA. 甲\nB. 乙\n答案：A\n\n2. 没写完的第二题\n\n3. 好题三\nA. 丙\nB. 丁\n答案：B'
  assert.throws(() => parseBank(raw, '自动', 'local'), /第 2 题/)
  const { bank, skipped } = parseBankAuto(raw, '自动', 'local')
  assert.deepEqual(
    bank.questions.map((q) => [q.id, q.stem]),
    [
      ['local-0', '好题一'],
      ['local-1', '好题三'],
    ],
  )
  assert.equal(skipped.length, 1)
  assert.match(skipped[0].text, /没写完的第二题/)
  assert.match(skipped[0].issue, /第 2 题/)

  assert.throws(() => parseBankAuto('只有一行笔记没有选项', '自动', 'local'))
  assert.throws(() => parseBankAuto('   ', '自动', 'local'), /请填写/)
})

test('PDF 折行带空行、题号行内连排选项与紧凑数字选项完整识别', () => {
  const raw = [
    '《某课程》期末复习参考',
    '单选题期末复习资料',
    '1.（ ）通过了关于《中国共产党章程（修正案）》的决议，把习近平新时代中',
    '国特色社会主义思想写入党章。A. 党的十七大 B. 党的十八大 C. 党的十九大 D.',
    '',
    '党的二十大 答案：C',
    '2. 中国特色社会主义进入新时代，主要矛盾是（ ）。A. 美好生活 不完全不平衡 B. 幸福生',
    '',
    '活 不平衡不充分 C. 美好生活 不平衡不充分 D. 幸福生活 不完全不平衡 答',
    '',
    '案：C',
    '3. 现代化战略安排是：到（ ）年基本实现社会主义现代化。A.2025B.2035C.2049D.2050 答案：B',
    '4. 党的二十大提出了（ ）。A.“六个必须坚持”B.“十个明确”C.“十四个坚',
    '持”D.“十三个方面成就” 答案：A',
    '',
    '简答题期末复习资料',
    '1. 中国特色社会主义是社会主义而不是其他什么主义。',
    '2. 社会主要矛盾变化是关系全局的历史性变化。',
  ].join('\n')
  const formatted = formatBank(raw)
  assert.equal(formatBank(formatted), formatted)
  const { bank, skipped } = parseBankAuto(raw, '政治', 'local-pdf')
  assert.equal(bank.questions.length, 4)
  assert.deepEqual(
    bank.questions.map((q) => q.choices.length),
    [4, 4, 4, 4],
  )
  assert.deepEqual(
    bank.questions.map((q) => q.correct),
    [[2], [2], [1], [0]],
  )
  assert.deepEqual(bank.questions[2].choices, ['2025', '2035', '2049', '2050'])
  assert.equal(
    bank.questions[0].stem,
    '（ ）通过了关于《中国共产党章程（修正案）》的决议，把习近平新时代中国特色社会主义思想写入党章。',
  )
  assert.equal(skipped.length, 2, '末尾两道无选项的简答提纲列入跳过')
})
