import type { Question } from './quiz'

const waves = ['P 波', 'QRS 波群', 'T 波', 'ST 段']
const context =
  '表 attempts 有两列 user_id、score。小林有两行记录，得分分别为 70 和 90。小叶只有一行记录，得分为 80。'
export interface Bank {
  id: string
  name: string
  topic: string
  questions: Question[]
}

export const banks: Bank[] = [
  {
    id: 'ecg',
    name: '生理学',
    topic: '心脏的电活动',
    questions: [
      {
        id: 'ecg-1',
        stem: '正常心电图中，代表心室去极化的是哪一部分？',
        choices: waves,
        correct: [1],
        hint: '先区分心房和心室，再区分去极化和复极。',
        reason: 'QRS 波群代表心室去极化。P 波对应心房去极化，T 波对应心室复极。',
      },
      {
        id: 'ecg-2',
        kind: '共用选项',
        stem: '正常心电图中，代表心房去极化的是哪一部分？',
        choices: waves,
        correct: [0],
        hint: '心房通常先于心室去极化。',
        reason: 'P 波代表心房去极化，通常出现在 QRS 波群之前。',
      },
      {
        id: 'ecg-3',
        kind: '共用选项',
        stem: '正常心电图中，代表心室复极的是哪一部分？',
        choices: waves,
        correct: [2],
        hint: '想一想 QRS 波群之后的波形。',
        reason: 'T 波代表心室复极。注意区分同属心室电活动的 QRS 波群。',
      },
      {
        id: 'ecg-4',
        stem: '下列心电图波形与电活动的配对，哪些正确？',
        choices: ['P 波与心房去极化', 'QRS 波群与心室复极', 'T 波与心室复极', 'P 波与心室去极化'],
        correct: [0, 2],
        hint: '逐个判断波形对应哪个心腔。',
        reason: 'P 波对应心房去极化，T 波对应心室复极。QRS 波群对应心室去极化。',
      },
    ],
  },
  {
    id: 'sql',
    name: '数据库基础',
    topic: 'SQL 查询与统计',
    questions: [
      {
        id: 'sql-1',
        stem: '想按成绩从高到低排列记录，应该使用哪个子句？',
        choices: ['ORDER BY score ASC', 'GROUP BY score', 'ORDER BY score DESC', 'WHERE score > 0'],
        correct: [2],
        hint: '降序的英文是 descending。',
        reason: 'ORDER BY 指定排序依据，DESC 表示降序。GROUP BY 用于分组。',
      },
      {
        id: 'sql-2',
        kind: '共用题干',
        context,
        stem: '执行 SELECT COUNT(*) FROM attempts 会返回多少？',
        choices: ['1', '2', '3', '4'],
        correct: [2],
        hint: '同一个人可以有多条记录。',
        reason: 'COUNT(*) 统计行数，小林有两行，小叶有一行，共三行。',
      },
      {
        id: 'sql-3',
        kind: '共用题干',
        context,
        stem: '执行 SELECT COUNT(DISTINCT user_id) FROM attempts 会返回多少？',
        choices: ['1', '2', '3', '4'],
        correct: [1],
        hint: 'DISTINCT 会对字段值去重。',
        reason: '小林的两条记录拥有相同的 user_id。去重后只有两个不同用户。',
      },
      {
        id: 'sql-4',
        kind: '判断',
        stem: '对于允许为空的 score 列，COUNT(score) 会统计 score 为 NULL 的记录。',
        choices: ['正确', '错误'],
        correct: [1],
        hint: '对比 COUNT(*) 与 COUNT(列名)。',
        reason: 'COUNT(score) 只统计 score 非 NULL 的行，COUNT(*) 才会统计全部行。',
      },
    ],
  },
]
