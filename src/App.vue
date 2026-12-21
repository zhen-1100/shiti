<script setup lang="ts">
import {
  Bookmark,
  ChevronRight,
  ChevronLeft,
  BookOpen,
  CircleCheck,
  Lightbulb,
  RotateCcw,
  Check,
  X,
  Database,
  HeartPulse,
  ArrowRight,
  Library,
  BookMarked,
} from 'lucide-vue-next'
import { banks } from './banks'

import { usePractice } from './usePractice'
const {
  records,
  marks,
  wrong,
  saved,
  totals,
  ready,
  warning,
  active,
  heading,
  position,
  correctCount,
  current,
  subject,
  picks,
  reveal,
  busy,
  hint,
  letters,
  start,
  toggle,
  saveMark,
  advance,
} = usePractice()
</script>

<template>
  <main>
    <header>
      <button class="brand" :disabled="busy" aria-label="拾题首页" @click="start('', [])">
        <svg viewBox="0 0 40 40" width="36" height="36" aria-hidden="true">
          <rect width="40" height="40" rx="12" fill="#145e50" />
          <path
            d="M9 12Q15 11 20 15Q25 11 31 12V28Q25 27 20 31Q15 27 9 28Z M20 15V30"
            fill="none"
            stroke="#f8ffec"
            stroke-width="2"
            stroke-linejoin="round"
          />
          <path d="M25 8V19L28 17L31 19V8Z" fill="#e1b05f" />
        </svg>
        拾题
      </button>
      <span class="status"><i />本机练习</span>
    </header>
    <p v-if="warning" role="alert">{{ warning }}</p>
    <p v-if="!ready">正在读取练习记录…</p>
    <section v-else-if="!active.length" class="home">
      <div class="hero">
        <div class="caption">学习记录</div>
        <h1>
          练过 <strong>{{ Object.keys(records).length }}</strong> 道题
        </h1>
        <p>
          累计作答 {{ totals.attempts }} 次　·　正确率
          {{ totals.attempts ? Math.round((totals.passes * 100) / totals.attempts) + '%' : '—' }}
        </p>
        <svg class="land" viewBox="0 0 340 188" aria-hidden="true">
          <circle cx="237" cy="53" r="26" fill="#f0c17a" />
          <path
            fill="#b8d6c7"
            d="M0 178L74 118L114 112L173 66L207 95L261 57L292 77L340 48V188H0Z"
          />
          <path fill="#78ad98" d="M38 188Q120 128 180 121T340 73V188Z" />
          <path fill="#408575" d="M52 188Q136 179 210 141T340 112V188Z" />
          <defs>
            <path
              id="fir"
              d="M0 0L-6 17H-3L-10 30H-6L-14 45H-9L-18 60H-2V66H2V60H18L9 45H14L6 30H10L3 17H6Z"
            />
          </defs>
          <g fill="#1a6154">
            <path d="M129 188L340 145V188Z" />
            <use href="#fir" transform="translate(254 94) scale(1.2)" />
            <use href="#fir" transform="translate(301 53) scale(1.8)" />
            <use href="#fir" transform="translate(218 129) scale(.72)" />
            <use href="#fir" transform="translate(336 114)" />
          </g>
          <path
            d="M153 38q6 0 9 5q4-6 10-6m-40 16q4 0 7 4q4-5 8-5"
            fill="none"
            stroke="#347461"
            stroke-width="2"
            stroke-linecap="round"
          />
        </svg>
      </div>
      <div class="shortcuts">
        <button :disabled="!wrong.length" @click="start('错题重练', wrong)">
          <BookMarked />错题本 <b>{{ wrong.length }}</b>
        </button>
        <button :disabled="!saved.length" @click="start('我的收藏', saved)">
          <Bookmark />我的收藏 <b>{{ saved.length }}</b>
        </button>
      </div>
      <div class="row title">
        <h2><Library />练习题库</h2>
        <small>原创样题 · 共 {{ banks.reduce((n, b) => n + b.questions.length, 0) }} 题</small>
      </div>
      <div class="banks">
        <button
          v-for="bank in banks"
          :key="bank.id"
          class="bank"
          @click="start(bank.name, bank.questions)"
        >
          <span class="symbol" :class="bank.id"
            ><HeartPulse v-if="bank.id === 'ecg'" /><Database v-else
          /></span>
          <span class="banktext"
            ><b>{{ bank.name }}</b
            ><small>{{ bank.topic }}</small></span
          >
          <span class="num"
            >{{ bank.questions.filter((q) => records[q.id]).length }} /
            {{ bank.questions.length }}</span
          ><ChevronRight :size="18" />
        </button>
      </div>
      <p class="footnote">练习记录保存在当前设备，清除应用数据后将丢失。</p>
    </section>
    <section v-else-if="current" class="exercise">
      <div class="row">
        <button class="back" :disabled="busy" @click="start('', [])">
          <ChevronLeft />{{ heading }}
        </button>
        <button
          aria-label="收藏本题"
          :aria-pressed="marks.includes(current.id)"
          :disabled="busy"
          @click="saveMark"
        >
          <Bookmark :fill="marks.includes(current.id) ? 'currentColor' : 'none'" />
        </button>
      </div>
      <div class="row sub">
        <span>{{ subject?.topic }}</span
        ><b>{{ position + 1 }} / {{ active.length }}</b>
      </div>
      <div class="meter">
        <div :style="{ width: ((position + 1) / active.length) * 100 + '%' }" />
      </div>
      <div class="caption">
        {{
          current.correct.length > 1 ? '多选题' : current.kind === '判断' ? '判断题' : '单选题'
        }}
        · {{ current.context || current.kind === '共用选项' ? current.kind : '练习样题' }}
      </div>
      <p v-if="current.context" class="context">{{ current.context }}</p>
      <h1>{{ current.stem }}</h1>
      <svg
        v-if="current.id === 'ecg-1'"
        class="trace"
        viewBox="0 0 328 68"
        role="img"
        aria-label="两个心动周期示意"
      >
        <path
          d="M0 40H19 Q25 27 32 40H47L50 44L55 6L60 57L64 40H84C96 40 97 24 107 24S118 40 132 40H183Q189 27 196 40H211L214 44L219 6L224 57L228 40H248C260 40 261 24 271 24S282 40 296 40H328"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linejoin="round"
        />
      </svg>
      <div class="choices">
        <button
          v-for="(choice, i) in current.choices"
          :key="current.id + i"
          :aria-pressed="picks.includes(i)"
          :disabled="busy || reveal !== null"
          :class="{
            right: reveal !== null && current.correct.includes(i),
            bad: reveal === false && picks.includes(i) && !current.correct.includes(i),
          }"
          @click="toggle(i)"
        >
          <span>{{ letters[i] }}</span>{{ choice }}
          <Check v-if="reveal !== null ? current.correct.includes(i) : picks.includes(i)" /><X
            v-else-if="reveal !== null && picks.includes(i)"
          />
        </button>
      </div>
      <div v-if="reveal !== null" class="detail" role="status">
        <b
          >{{ reveal ? '答对了' : '回答有误' }} · 正确答案
          {{ current.correct.map((i) => letters[i]).join('、') }}</b
        >
        <p>{{ current.reason }}</p>
      </div>
      <div class="detail" v-else-if="hint" role="status">{{ current.hint }}</div>
      <div class="actions">
        <button v-if="reveal === null" @click="hint = !hint">
          <Lightbulb />{{ hint ? '收起提示' : '提示' }}
        </button>
        <button v-else @click="start('', [])"><BookOpen />题库</button>
        <button class="primary" :disabled="busy || !picks.length" @click="advance">
          {{ reveal === null ? '确认答案' : position + 1 === active.length ? '查看结果' : '下一题'
          }}<ArrowRight :size="18" />
        </button>
      </div>
    </section>
    <section v-else class="summary">
      <CircleCheck :size="48" />
      <h1>练习完成</h1>
      <p>{{ heading }} · 共 {{ active.length }} 题，答对 {{ correctCount }} 题</p>
      <button class="primary" @click="start(heading, active)"><RotateCcw />再练一次</button>
      <button @click="start('', [])">返回题库</button>
    </section>
  </main>
</template>
