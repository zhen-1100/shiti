import { z } from 'zod'
const id = z
  .string()
  .regex(/^(?:306-\d{4}-\d+(?:-(?:basic|clinical))?|(?:sql|ecg)-\d+|local-[\w-]+-\d+)$/)
const num = z.number().int().nonnegative()
const picks = z
  .array(num.max(6))
  .max(7)
  .refine((a) => a.length === new Set(a).size)
const bank = z
  .object({
    id: z.string().regex(/^local-[\w-]+$/),
    name: z.string().min(1),
    topic: z.string(),
    questions: z
      .array(
        z.object({
          id,
          stem: z.string().min(1),
          reason: z.string(),
          hint: z.string(),
          kind: z.literal('判断').optional(),
          choices: z.array(z.string().min(1)).min(2).max(7),
          correct: picks,
        }),
      )
      .min(1),
  })
  .refine((b) =>
    b.questions.every(
      (q, i) =>
        q.id === b.id + '-' + i &&
        q.correct.length > 0 &&
        q.correct.every((c) => c < q.choices.length),
    ),
  )
const draft = z
  .object({
    title: z.string(),
    ids: z.array(id).min(1),
    index: num,
    score: num,
    seconds: num,
    picks,
    pages: z.record(id, z.object({ picks, result: z.boolean().nullable() })).optional(),
    annual: num.optional(),
    answered: num.optional(),
    reading: z.boolean().optional(),
    grading: z.enum(['practice', 'exam']).optional(),
    legacyCount: num.optional(),
    legacyScore: num.optional(),
  })
  .refine(
    (d) =>
      d.index < d.ids.length &&
      new Set(d.ids).size === d.ids.length &&
      (d.legacyCount ?? 0) < d.ids.length &&
      Object.keys(d.pages ?? {}).every((k) => d.ids.includes(k)),
  )
export const backup = z
  .object({
    version: z.literal('shiti/1'),
    elapsed: num,
    results: z.array(
      z
        .object({ id, at: num, attempts: num, passes: num, lastCorrect: z.boolean() })
        .refine((r) => r.passes <= r.attempts),
    ),
    bookmarks: z.array(id),
    removed: z.array(id).optional(),
    days: z.array(z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), ids: z.array(id) })),
    notes: z.array(z.tuple([id, z.string().max(5000)])),
    imported: z.array(bank),
    draft: draft.optional(),
  })
  .refine((data) => new Set(data.imported.map((b) => b.id)).size === data.imported.length)
export type Backup = z.infer<typeof backup>
