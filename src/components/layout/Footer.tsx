import { Link } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'

export function Footer() {
  const { openBookingModal, openLoginModal, openMembershipModal } = useAuth()

  const openSupportModal = () =>
    openBookingModal({
      serviceType: 'self_study_camp',
      title: '在线咨询题库客服 Candy',
      planName: '会员权益 / 课程规划 / 异常反馈答疑',
    })

  const openOnboardingModal = () =>
    openBookingModal({
      serviceType: 'tutor_onboarding',
      title: '机构 / 独立老师入驻申请',
      planName: 'B2B 专属教学工作台与白标题库合作',
    })

  return (
    <footer className="relative mt-3 border-t border-hairline/90 bg-surface-alt text-[12px] leading-[1.55] text-ink-500">
      <div
        aria-hidden="true"
        className="h-[2px] w-full bg-gradient-to-r from-[#0066ff]/65 via-[#f97316]/75 to-[#10b981]/65"
      />
      <div className="mx-auto max-w-[1040px] px-5 pb-8 pt-9 sm:px-8">
        {/* Apple-Style Numbered Footnotes */}
        <section aria-label="平台说明" className="space-y-2.5 border-b border-hairline pb-6">
          <p>
            1. 剑雅真题题库完整收录 Cambridge IELTS C1–C21 及 9 分达人听力系列真题，所有模考得分与 9 分制换算结果基于官方评分标准自动估算，仅供日常备考能力评估参考。
          </p>
          <p>
            2. 刘夏来雅思听阅语料库与审题训练支持英音 / 美音实时音频流与错词本自动同步；完整刷题记录、班级作业追踪及 VIP 深度解析需登录个人或机构授权账号使用。
          </p>
          <p>
            教学管理平台支持机构管理员、校区管理员与授课教师协同开展班级管理、作业布置与自动批阅服务。
          </p>
          <p>
            功能与题库内容将随季度考情持续更新，部分专项模考与机经合集可能因版本迭代进行优化调整。
          </p>
        </section>

        {/* 5-Column Directory Organized by Existing Platform Categories */}
        <nav
          aria-label="站点目录"
          className="grid grid-cols-2 gap-x-6 gap-y-7 py-7 sm:grid-cols-3 lg:grid-cols-5"
        >
          {/* Column 1: 剑雅题库 */}
          <div>
            <h3 className="mb-2.5 font-semibold text-ink-900">剑雅题库</h3>
            <ul className="space-y-2 text-ink-700">
              <li>
                <Link to="/bank/listening" className="hover:underline">
                  听力真题 A/G
                </Link>
              </li>
              <li>
                <Link to="/bank/reading-a" className="hover:underline">
                  阅读真题 A 类
                </Link>
              </li>
              <li>
                <Link to="/bank/reading-g" className="hover:underline">
                  阅读真题 G 类
                </Link>
              </li>
              <li>
                <Link to="/bank/writing-a" className="hover:underline">
                  写作真题 A 类
                </Link>
              </li>
              <li>
                <Link to="/bank/writing-g" className="hover:underline">
                  写作真题 G 类
                </Link>
              </li>
              <li>
                <Link to="/bank/full-dictation" className="hover:underline">
                  全文精听训练
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 2: 雅思语料库与口语 */}
          <div className="space-y-6">
            <div>
              <h3 className="mb-2.5 font-semibold text-ink-900">雅思语料库</h3>
              <ul className="space-y-2 text-ink-700">
                <li>
                  <Link to="/corpus/listening" className="hover:underline">
                    听力语料库
                  </Link>
                </li>
                <li>
                  <Link to="/corpus/reading" className="hover:underline">
                    阅读语料库
                  </Link>
                </li>
                <li>
                  <Link to="/corpus/listening-training" className="hover:underline">
                    审题训练
                  </Link>
                </li>
              </ul>
            </div>
            <div>
              <h3 className="mb-2.5 font-semibold text-ink-900">口语备考</h3>
              <ul className="space-y-2 text-ink-700">
                <li>
                  <Link to="/speaking" className="hover:underline">
                    当季口语题库
                  </Link>
                </li>
                <li>
                  <Link to="/speaking/mock" className="hover:underline">
                    口语在线模考
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          {/* Column 3: 机经与套题模考 */}
          <div className="space-y-6">
            <div>
              <h3 className="mb-2.5 font-semibold text-ink-900">机经题库</h3>
              <ul className="space-y-2 text-ink-700">
                <li>
                  <Link to="/jijing" className="hover:underline">
                    三科综合 Part 模考
                  </Link>
                </li>
                <li>
                  <Link to="/jijing/listening" className="hover:underline">
                    机经听力
                  </Link>
                </li>
                <li>
                  <Link to="/jijing/reading" className="hover:underline">
                    机经阅读
                  </Link>
                </li>
                <li>
                  <Link to="/jijing/writing" className="hover:underline">
                    机经写作
                  </Link>
                </li>
              </ul>
            </div>
            <div>
              <h3 className="mb-2.5 font-semibold text-ink-900">套题模考</h3>
              <ul className="space-y-2 text-ink-700">
                <li>
                  <Link to="/sets/practice-a" className="hover:underline">
                    单科套题练习 A/G
                  </Link>
                </li>
                <li>
                  <Link to="/sets/full-mock-a" className="hover:underline">
                    三科全真模考 A/G
                  </Link>
                </li>
                <li>
                  <Link to="/sets/generate" className="hover:underline">
                    单科机经自由组卷
                  </Link>
                </li>
                <li>
                  <Link to="/sets/jijing-a" className="hover:underline">
                    三科机经真题 A
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          {/* Column 4: 自学与教学服务 */}
          <div>
            <h3 className="mb-2.5 font-semibold text-ink-900">自学与教学服务</h3>
            <ul className="space-y-2 text-ink-700">
              <li>
                <Link to="/self-study-camp" className="hover:underline">
                  听阅自学营
                </Link>
              </li>
              <li>
                <Link to="/admin" className="hover:underline">
                  教学管理平台
                </Link>
              </li>
              <li>
                <button type="button" onClick={openOnboardingModal} className="text-left hover:underline">
                  机构 / 老师入驻
                </button>
              </li>
              <li>
                <button type="button" onClick={openMembershipModal} className="text-left hover:underline">
                  VIP 会员权益
                </button>
              </li>
              <li>
                <button type="button" onClick={openLoginModal} className="text-left hover:underline">
                  账号登录 / 注册
                </button>
              </li>
            </ul>
          </div>

          {/* Column 5: 关于点对点 */}
          <div>
            <h3 className="mb-2.5 font-semibold text-ink-900">关于点对点</h3>
            <ul className="space-y-2 text-ink-700">
              <li>
                <Link to="/" className="hover:underline">
                  点对点英语学习网
                </Link>
              </li>
              <li>
                <button type="button" onClick={openSupportModal} className="text-left hover:underline">
                  在线咨询客服 Candy
                </button>
              </li>
              <li>
                <a href="mailto:eric@itongzhuo.com" className="hover:underline">
                  联系邮箱：eric@itongzhuo.com
                </a>
              </li>
              <li className="text-ink-500">珠海同桌教育科技有限公司</li>
            </ul>
          </div>
        </nav>

        {/* Bottom Utility Line & Copyright */}
        <div className="border-b border-hairline pb-3.5 text-ink-500">
          更多备考与合作方式：
          <button
            type="button"
            onClick={openOnboardingModal}
            className="mx-1 text-brand-700 underline underline-offset-2 hover:text-brand-600"
          >
            申请机构 / 老师入驻
          </button>
          或
          <button
            type="button"
            onClick={openSupportModal}
            className="mx-1 text-brand-700 underline underline-offset-2 hover:text-brand-600"
          >
            在线咨询题库客服
          </button>
          ，亦可发送邮件至{' '}
          <a
            href="mailto:eric@itongzhuo.com"
            className="text-brand-700 underline underline-offset-2 hover:text-brand-600"
          >
            eric@itongzhuo.com
          </a>
          。
        </div>

        <div className="flex flex-col justify-between gap-2 pt-4 text-[11.5px] text-ink-500 sm:flex-row sm:items-center">
          <p>Copyright © 2026 点对点英语学习网 · 珠海同桌教育科技有限公司. 保留所有权利。</p>
          <div className="flex items-center gap-4">
            <span>粤ICP备14060018</span>
            <span className="text-ink-300">|</span>
            <span>中国大陆</span>
          </div>
        </div>
      </div>
    </footer>
  )
}
