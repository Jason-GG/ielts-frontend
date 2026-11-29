import type { CorpusChapter, WordBook } from '../types'

export const LISTENING_CHAPTERS: CorpusChapter[] = [
  {
    id: 'chapter-1',
    title: 'Chapter 1',
    theme: '填空题答案词拼写训练',
    tooltip: '仅学习 2000 词即可覆盖 93% 的听力填空题答案词，1~2 周即可解决听力答案拼写问题',
    totalWords: 0,
    masteredWords: 0,
    learningWords: 0,
    progressPercent: 0,
  },
  {
    id: 'chapter-2',
    title: 'Chapter 2',
    theme: '考点分析能力提升训练',
    tooltip: '对替换或考点不够熟悉会导致丢分，可通过《考点词替换训练》《同义替换训练》和《考点精听训练》提升',
    totalWords: 0,
    masteredWords: 0,
    learningWords: 0,
    progressPercent: 0,
  },
  {
    id: 'chapter-3',
    title: 'Chapter 3',
    theme: '听音辨音能力提升训练',
    tooltip: '听不懂原文或跟不上音频速度往往是对发音不熟悉，刷完《核心词》+《地图题核心词》+《场景词》+《语块》听音识词，95% 词汇都能秒懂',
    totalWords: 0,
    masteredWords: 0,
    learningWords: 0,
    progressPercent: 0,
  },
]

export const LISTENING_WORD_BOOKS: WordBook[] = [
  {
    id: 'high-frequency',
    chapterId: 'chapter-1',
    category: 'main',
    title: '高频答案词',
    tag: '必修 · HOT明星词书',
    bandTag: '全分段',
    rationale: '历年听力考试中经常考到的答案词，正确率达到 95% 才算达标（覆盖 73% 真题填空答案）',
    total: 429,
    mastered: 0,
    learning: 0,
    overTarget: 0,
    unlearned: 429,
    targetAccuracy: 95,
    isHero: true,
  },
  {
    id: 'basic',
    chapterId: 'chapter-1',
    category: 'main',
    title: '基础答案词',
    tag: '必修 · 目标分 ≤ 6.5 · A1–B2',
    bandTag: '≤6.5',
    rationale: '简单的答案词，基础弱的同学练完《基础》再去练《高频》',
    total: 353,
    mastered: 0,
    learning: 0,
    overTarget: 0,
    unlearned: 353,
    targetAccuracy: 90,
  },
  {
    id: 'advanced',
    chapterId: 'chapter-1',
    category: 'main',
    title: '进阶答案词',
    tag: '选修 · 目标分 ≥ 7.0 · C1–C2',
    bandTag: '≥7.0',
    rationale: '较难的答案词，建议《高频》正确率达标后再开始',
    total: 179,
    mastered: 0,
    learning: 0,
    overTarget: 0,
    unlearned: 179,
    targetAccuracy: 90,
  },
  {
    id: 'phrase',
    chapterId: 'chapter-1',
    category: 'main',
    title: '短语答案词',
    tag: '选修',
    bandTag: '全分段',
    rationale: '答案由两个及以上词构成，"no more than two words" 易丢分的同学要练',
    total: 176,
    mastered: 0,
    learning: 0,
    overTarget: 0,
    unlearned: 176,
    targetAccuracy: 90,
  },
  {
    id: 'error-book',
    chapterId: 'chapter-1',
    category: 'error_book',
    title: '错词本',
    tag: '自动收录',
    rationale: '学习模式/测试模式中拼错的词自动收录，考前快速过一遍',
    total: 0,
    mastered: 0,
    learning: 0,
    overTarget: 0,
    unlearned: 0,
    targetAccuracy: 98,
  },
]

export interface SpecialtySeriesCard {
  id: string
  chapterId?: string
  title: string
  count: number
  seededCount?: number
  note?: string | null
  rationale?: string
  mastered?: number
  learning?: number
  overTarget?: number
  unlearned?: number
  targetAccuracy?: number
  myAccuracy?: number | null
  recentTestCount?: number
}

export interface SpecialtySeries {
  id: string
  title: string
  cards: SpecialtySeriesCard[]
}

export const SPECIALTY_SERIES: SpecialtySeries[] = [
  {
    id: 'plural',
    title: '单复数系列',
    cards: [
      { id: 'spec-plural-s', title: '复数', count: 172, note: '必加 s' },
      { id: 'spec-plural-both', title: '同词单复数', count: 21, note: '单复数都考过，需听题干判断' },
      { id: 'spec-plural-uncount', title: '不可数', count: 34, note: '绝不加 s' },
    ],
  },
  {
    id: 'number',
    title: '数字系列',
    cards: [
      { id: 'spec-num-phone', title: '号码', count: 11, note: 'double / triple / oh 连读' },
      { id: 'spec-num-price', title: '价格', count: 38, note: '小数点与货币金额' },
      { id: 'spec-num-cardinal', title: '数字', count: 33, note: 'teen vs ty 重音区分' },
    ],
  },
  {
    id: 'time',
    title: '时间系列',
    cards: [
      { id: 'spec-time-month', title: '月份', count: 12, note: '首字母大写' },
      { id: 'spec-time-weekday', title: '星期', count: 7, note: '注意 Wednesday / Thursday' },
      { id: 'spec-time-ordinal', title: '序数词', count: 10, note: '变形易错词' },
      { id: 'spec-time-date', title: '日期', count: 19, note: '数字 + 月份' },
      { id: 'spec-time-clock', title: '时间', count: 21, note: 'half past / quarter to' },
    ],
  },
  {
    id: 'proper-noun',
    title: '专有名词系列',
    cards: [
      { id: 'spec-prop-address', title: '地址', count: 22, note: 'Street / Road / Avenue' },
      { id: 'spec-prop-name', title: '人名', count: 36, note: '听字母拼写反应' },
      { id: 'spec-prop-code', title: '邮编/航班号', count: 12, note: '字母数字混合' },
      { id: 'spec-prop-other', title: '其他名称', count: 54, note: '专有名词首字母大写' },
    ],
  },
]

export const STUDY_GUIDE_STEPS = [
  {
    step: 1,
    title: '别急着学，先去测试模式测一测',
    body: '你不需要花时间在已经会的单词上，用测试模式筛选出需要学习的词。如果连续错多个，请停止测试，先去学习模式。',
  },
  {
    step: 2,
    title: '学习模式，系统掌握词汇',
    body: '拼错的单词会在第二天被推送回学习模式。推荐顺序：高频 → 专项 → 基础 → 进阶 → 词组，考前可直接跳到第 3 步。',
  },
  {
    step: 3,
    title: '查漏补缺，错词本精准复习',
    body: '学习后重新测试，当天的错词会进入错词本；清空错词本后再测试一次。',
  },
  {
    step: 4,
    title: '刷完单词了，下一步去练听力审题',
    body: '知道单词还不够，去听力审题训练中做“答案词预判”，提前在听音频之前预测答案。',
  },
]

export const WRITING_RULES_SECTIONS = [
  {
    title: '1. 大小写规范',
    bullets: [
      '雅思官方听力机考/纸笔均不因普通单词大小写扣分，但专有名词（月份 January、星期 Wednesday、地名 Clark House、人名 Henderson）建议保持首字母大写习惯。',
      '邮编与航班号（如 SW7 2AZ、BA409）统一大写字母并保留中间空格或紧凑格式。',
    ],
  },
  {
    title: '2. 单复数与不可数名词',
    bullets: [
      '听力答案对单复数严格判分：题目为复数语境或音频出现 -s/-es 尾音时必须加复数（如 refreshments, binoculars, headphones）。',
      '高频不可数名词绝不加 s：equipment, luggage, baggage, furniture, feedback, accommodation, information, advice。',
    ],
  },
  {
    title: '3. 英美拼写兼容',
    bullets: [
      '雅思同时认可英式拼写（centre, colour, licence, fertiliser, programme）与美式拼写（center, color, license, fertilizer, program），整场考试保持一致即可。',
    ],
  },
  {
    title: '4. 数字、金额、日期与时刻',
    bullets: [
      '价格与数字优先写阿拉伯数字（如 18.50、140），注意区分 teen（13–19）与 ty（30–90）的重音差异。',
      '日期可写 11th March / 11 March / March 11，月份切勿缩写为 Jan/Feb（易丢失拼写分）。',
      '时刻可写 9.30 或 9:30，若题干已给出 a.m./p.m. 则不要重复填写。',
    ],
  },
  {
    title: '5. 词数限制与连字符',
    bullets: [
      '严守题干字数要求（ONE WORD ONLY / NO MORE THAN TWO WORDS AND/OR A NUMBER）。',
      '带连字符的复合词（如 check-in, part-time）在雅思中计作一个词。',
    ],
  },
]
