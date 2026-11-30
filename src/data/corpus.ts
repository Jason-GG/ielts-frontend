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

export const READING_CHAPTERS: CorpusChapter[] = [
  {
    id: 'read-chapter-1',
    title: 'Chapter 1',
    theme: '阅读核心词与场景词训练',
    tooltip: '仅学习 5000 词即可覆盖 95% 的阅读词，3周即可提升阅读词汇量',
    totalWords: 164,
    masteredWords: 0,
    learningWords: 0,
    progressPercent: 0,
  },
  {
    id: 'read-chapter-2',
    title: 'Chapter 2',
    theme: '替换与考点识别训练',
    tooltip: '在雅思阅读中，很多学生会因为对替换或考点不够熟悉导致做题丢分，可通过《考点词替换训练》《同义替换训练》和《判断题考点识别（F/NG）》提升',
    totalWords: 50,
    masteredWords: 0,
    learningWords: 0,
    progressPercent: 0,
  },
  {
    id: 'read-chapter-3',
    title: 'Chapter 3',
    theme: '意群拆分与段落结构分析',
    tooltip: '阅读一遇到大量信息就看不懂往往是由于逐字逐句翻译的坏习惯，学会用意群理解信息与分析段落结构可以彻底解决',
    totalWords: 18,
    masteredWords: 0,
    learningWords: 0,
    progressPercent: 0,
  },
]

export const READING_STUDY_GUIDE_STEPS = [
  {
    step: 1,
    title: 'Chapter 1：先用测试模式筛出不认识的阅读核心词',
    body: '核心词覆盖雅思阅读 85% 以上词汇，先做《看词识义测试》把不认识的词筛出来，再进入学习模式高效背诵，避免在已熟词上浪费时间。',
  },
  {
    step: 2,
    title: '按薄弱场景刷《10大场景词》与《核心语块》',
    body: '遇到历史考古、科技发展、动植物、心理社会等低正确率话题文章时，针对性刷完对应场景词与固定搭配语块，大幅提升扫读定位速度。',
  },
  {
    step: 3,
    title: 'Chapter 2：攻克《同义替换》与《判断题 F/NG 考点识别》',
    body: '目标分 ≤ 6 建议先刷《同义替换训练》再刷《考点词替换训练》；分不清 FALSE 和 NOT GIVEN 的考生，重点完成《判断题考点识别（F/NG）》专项。',
  },
  {
    step: 4,
    title: 'Chapter 3：用意群拆分长难句，攻克 List of Headings 标题题',
    body: '摆脱逐字逐句翻译坏习惯，通过《长难句拆分训练》分清主干与次要修饰，再练《标题题段落结构分析》两步法（先找中心句，再匹配标题）。',
  },
]

export const LISTENING_TRAINING_TIPS_GUIDE = [
  {
    step: 1,
    title: '第一步：先看字数限制与空格前后语法',
    body: '拿到填空题先圈出 ONE WORD ONLY / NO MORE THAN TWO WORDS 等字数要求，再看空格前后的冠词（a/an/the）、介词和单复数，立刻缩小词性范围。',
  },
  {
    step: 2,
    title: '第二步：排除词义重复与题干已出现陷阱',
    body: '如果题干已经写了 cost / £ / years old / room，答案中绝不会再重复相同含义或已出现的单词。提前排除干扰项能显著提升听音反应速度。',
  },
  {
    step: 3,
    title: '第三步：选择题与配对题提前预判同义替换与考点',
    body: '读选择题和配对题时，重点画出比较级、否定词、时间限定、态度观点词，并脑内预演可能的同义改写。',
  },
  {
    step: 4,
    title: '第四步：地图题“图片转文字”三要素预判',
    body: '看地图题时先找到入口和指南针，再用刘夏来“方位 + 参照物 + 动作”三类文字信息提前预判每个待选字母的位置特征。',
  },
]
