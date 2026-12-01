import type { JijingExamPart, JijingSkillSubject, ProgressStatus } from '../../types'

export type JijingSkillFilter = 'all' | JijingSkillSubject
export type JijingProgressFilter = '全部' | ProgressStatus

export const JIJING_SKILL_ORDER: JijingSkillSubject[] = ['listening', 'reading', 'writing']

export interface JijingSkillDisplayMeta {
  subject: JijingSkillSubject
  en: string
  zh: string
  badgeText: string
  unitHint: string
  singleActionLabel: string
}

export const JIJING_SKILL_META: Record<JijingSkillSubject, JijingSkillDisplayMeta> = {
  listening: {
    subject: 'listening',
    en: 'Listening',
    zh: '听力',
    badgeText: 'LISTENING · 听力',
    unitHint: '含真题音频',
    singleActionLabel: '单科听力',
  },
  reading: {
    subject: 'reading',
    en: 'Reading',
    zh: '阅读',
    badgeText: 'READING · 阅读',
    unitHint: '双栏精读原文',
    singleActionLabel: '单科阅读',
  },
  writing: {
    subject: 'writing',
    en: 'Writing',
    zh: '写作',
    badgeText: 'WRITING · 写作',
    unitHint: '实时字数统计',
    singleActionLabel: '单科写作',
  },
}

export function getVisibleSkillsForFilter(skillFilter: JijingSkillFilter): JijingSkillSubject[] {
  return skillFilter === 'all' ? JIJING_SKILL_ORDER : [skillFilter]
}

export function filterJijingParts(
  parts: JijingExamPart[],
  options: {
    selectedPartNumber: number | null
    skillFilter: JijingSkillFilter
    progressFilter: JijingProgressFilter
  },
): JijingExamPart[] {
  const { selectedPartNumber, skillFilter, progressFilter } = options
  return parts.filter((part) => {
    if (selectedPartNumber !== null && part.partNumber !== selectedPartNumber) {
      return false
    }
    if (progressFilter !== '全部') {
      const targetStatus = skillFilter === 'all' ? part.status : part[skillFilter].status
      if (targetStatus !== progressFilter) {
        return false
      }
    }
    return true
  })
}

export function pickNextRecommendedPart(parts: JijingExamPart[]): JijingExamPart | null {
  if (!parts.length) return null
  const inProgress = parts.find((p) => p.status === '练习中')
  if (inProgress) return inProgress
  const unstarted = parts.find((p) => p.status === '未开始')
  if (unstarted) return unstarted
  return parts[0]
}

export function buildSingleSkillPracticeUrl(testId?: number | null, sectionId?: number | null): string | null {
  if (!testId) return null
  return sectionId ? `/practice/test/${testId}?sectionId=${sectionId}` : `/practice/test/${testId}`
}

export function buildCombinedPartPracticeUrl(partNumber: number): string {
  return `/practice/jijing/part/${partNumber}`
}
