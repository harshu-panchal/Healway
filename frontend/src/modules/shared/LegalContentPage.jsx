import { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { IoArrowBackOutline, IoChevronDownOutline, IoDocumentTextOutline } from 'react-icons/io5'
import { getLegalDocument } from '../../services/legalService'

const DEFAULT_FAQ_ITEMS = [
  {
    question: 'How does RefNex connect referring doctors and consultant doctors?',
    answer: 'Referring doctors can browse verified consultants and diagnostic centres, send patient referrals with clinical notes or voice notes, and track visit status in real time.',
  },
  {
    question: 'How do I register on RefNex?',
    answer: 'Click Sign Up on the onboarding page, choose Referring Doctor or Consultant Doctor, fill in your details (plus an optional referral code if invited), and verify with OTP.',
  },
  {
    question: 'Can I invite other doctors using a referral code?',
    answer: 'Yes. Every registered doctor receives a unique referral code and shareable registration link in their Dashboard and Profile to invite colleagues directly.',
  },
]

const fallbackContent = {
  terms: `Welcome to RefNex. By using this platform, you agree to follow applicable laws, maintain truthful account information, and use services responsibly. RefNex may update these terms from time to time. Continued use after updates means you accept those updates.`,
  privacy: `RefNex collects and processes account and healthcare-related data to provide core platform services. We apply reasonable security controls and only use data as required for service delivery, compliance, and support. You can contact us for privacy-related requests.`,
  'contact-us': `Contact RefNex support for account help, onboarding support, appointment guidance, and general platform assistance.`,
  faq: `Frequently asked questions and answers will appear here once updated by the admin.`,
  'help-center': `RefNex help center content will appear here once updated by the admin.`,
}

const fallbackUpdated = {
  terms: 'January 1, 2025',
  privacy: 'January 1, 2025',
  'contact-us': 'January 1, 2025',
  faq: 'January 1, 2025',
  'help-center': 'January 1, 2025',
}

const pageTitles = {
  terms: 'Terms of Service',
  privacy: 'Privacy Policy',
  'contact-us': 'Contact Us',
  faq: 'FAQ',
  'help-center': 'Help Center',
}

const formatDate = (value, defaultDate) => {
  if (!value) return defaultDate
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return defaultDate
  return date.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })
}

const LegalContentPage = ({ type, role }) => {
  const navigate = useNavigate()
  const location = useLocation()
  const [content, setContent] = useState('')
  const [faqItems, setFaqItems] = useState([])
  const [openFaqIndex, setOpenFaqIndex] = useState(0)
  const [lastUpdatedAt, setLastUpdatedAt] = useState(null)
  const [isLoading, setIsLoading] = useState(true)

  const pageTitle = pageTitles[type] || 'Content Page'

  useEffect(() => {
    let isMounted = true

    const loadContent = async () => {
      try {
        const data = await getLegalDocument(type, role)
        if (!isMounted) return
        setContent((data?.content || '').trim())
        setFaqItems(Array.isArray(data?.faqItems) ? data.faqItems : [])
        setLastUpdatedAt(data?.lastUpdatedAt || null)
      } catch (error) {
        console.error(`Failed to load ${type} content:`, error)
      } finally {
        if (isMounted) {
          setIsLoading(false)
        }
      }
    }

    loadContent()
    return () => {
      isMounted = false
    }
  }, [type, role])

  const finalContent = useMemo(() => {
    return content || fallbackContent[type] || ''
  }, [content, type])

  const handleBack = () => {
    const fromPath = location.state?.fromPath
    const restoreAuthView = location.state?.restoreAuthView

    if (fromPath) {
      navigate(fromPath, {
        replace: true,
        state: restoreAuthView ? { restoreAuthView } : undefined,
      })
      return
    }

    if (window.history.state?.idx > 0) {
      navigate(-1)
      return
    }

    navigate(role === 'doctor' ? '/doctor/login' : '/', { replace: true })
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="mx-auto w-full max-w-4xl px-4 py-6 sm:px-6 lg:py-10">
        <button
          onClick={handleBack}
          className="mb-4 inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-white hover:text-primary"
        >
          <IoArrowBackOutline className="h-4 w-4" />
          Back
        </button>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <div className="mb-5 flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary text-white">
              <IoDocumentTextOutline className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">{pageTitle}</h1>
              <p className="mt-1 text-xs text-slate-500 sm:text-sm">
                Last updated: {formatDate(lastUpdatedAt, fallbackUpdated[type])}
              </p>
            </div>
          </div>

          {isLoading ? (
            <p className="text-sm text-slate-500">Loading content...</p>
          ) : type === 'faq' && (faqItems.length > 0 || !content) ? (
            <div className="space-y-3">
              {(faqItems.length > 0 ? faqItems : DEFAULT_FAQ_ITEMS).map((item, index) => {
                const isOpen = openFaqIndex === index
                return (
                  <div
                    key={index}
                    className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50/70 transition"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaqIndex(isOpen ? -1 : index)}
                      aria-expanded={isOpen}
                      className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left text-sm font-semibold text-slate-900 hover:bg-slate-100/70 sm:text-base"
                    >
                      <span>{item.question}</span>
                      <IoChevronDownOutline
                        className={`h-4 w-4 shrink-0 text-slate-500 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                      />
                    </button>
                    {isOpen && (
                      <div className="border-t border-slate-200/80 bg-white px-4 py-3.5 text-sm leading-6 text-slate-700 whitespace-pre-wrap">
                        {item.answer}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          ) : (
            <div className="rounded-xl border border-slate-100 bg-slate-50 p-4 sm:p-5">
              <pre className="whitespace-pre-wrap break-words font-sans text-sm leading-6 text-slate-700 sm:text-[15px]">
                {finalContent}
              </pre>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}

export default LegalContentPage
