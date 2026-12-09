import { useState, useCallback, useEffect } from 'react'
import Preloader from './components/Preloader'
import Navbar from './components/Navbar'
import Hero from './components/Hero'
import Products from './components/Products'
import Pricing from './components/Pricing'
import WifiHighlights from './components/WifiHighlights'
import Analytics from './components/Analytics'
import Features from './components/Features'
import Faq from './components/Faq'
import Footer from './components/Footer'
import PlanModal from './components/PlanModal'
import ThankYou from './components/ThankYou'
import { getSavedOrder, goToDownloadPage, ORDER_KEY } from './data/plans'
import { usePricing } from './context/PricingContext'
import WifiExtenderPage from './pages/WifiExtenderPage'
import VpnPage from './pages/VpnPage'
import LegalPage from './pages/LegalPage'
import AboutPage from './pages/AboutPage'
import Checkout from './pages/Checkout'
import PaymentProcessing from './pages/PaymentProcessing'
import { termsSections, TERMS_EFFECTIVE_DATE, TERMS_COMPANY, TERMS_PRODUCT } from './data/terms'
import {
  privacySections, privacyIntro, PRIVACY_CONTACT,
  PRIVACY_EFFECTIVE_DATE, PRIVACY_COMPANY, PRIVACY_PRODUCT,
} from './data/privacy'
import { refundSections, REFUND_CONTACT, REFUND_EFFECTIVE_DATE, REFUND_COMPANY } from './data/refund'
import useLang from './i18n/useLang'
import { DEFAULT_PORTAL_ID, PAYMENT_PROCESSING_PATH } from './config/env'
import {
  UPI_RETURN_FLAG,
  isPaymentFailedFromUrl,
  isPaymentFailedRedirect,
  redirectToCheckoutAfterFailure,
  getCheckoutMobileForSuccess,
  getCheckoutPlan,
  PAYMENT_SESSION_KEYS,
} from './services/paymentApi'
import { initializeClickId, getMsisdnFromUrl, getPortalIdFromUrl } from './utils/clickIdManager'
import { cleanPostPaymentUrl, handlePostPaymentFlow } from './utils/postPaymentHandler'
import './App.css'

const PRELOADER_KEY = 'duoshield-preloaded'

function HomePage() {
  return (
    <>
      <Hero />
      <Products />
      <Pricing />
      <WifiHighlights />
      <Analytics />
      <Features />
      <Faq />
    </>
  )
}

export default function App() {
  const { t } = useLang()
  const { plans } = usePricing()
  const path = window.location.pathname.replace(/\/+$/, '') || '/'
  const searchParams = new URLSearchParams(window.location.search)
  const payment = searchParams.get('payment')
  const msisdn =
    getCheckoutMobileForSuccess() || getMsisdnFromUrl() || searchParams.get('msisdn')
  const portalId =
    getPortalIdFromUrl() ||
    localStorage.getItem('portalId') ||
    localStorage.getItem('forte_portal_id') ||
    DEFAULT_PORTAL_ID

  const isCheckoutPage = path === '/checkout'
  const isPaymentProcessing = path === PAYMENT_PROCESSING_PATH
  const isDownloadPage = path === '/wifi-extender' || path === '/antivirus'
  const isVpnPage = path === '/vpn'
  const isTermsPage = path === '/terms'
  const isPrivacyPage = path === '/privacy'
  const isRefundPage = path === '/refund'
  const isAboutPage = path === '/about'
  const showThankYou = payment === 'success' && msisdn && !isCheckoutPage && !isPaymentProcessing

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    if (isPaymentProcessing && (isPaymentFailedFromUrl(params) || isPaymentFailedRedirect())) {
      redirectToCheckoutAfterFailure()
    }
  }, [isPaymentProcessing])

  useEffect(() => {
    const goProcessingIfReturned = () => {
      if (document.visibilityState !== 'visible') return
      if (new URLSearchParams(window.location.search).get('payment') === 'success') return
      const txnId = sessionStorage.getItem(UPI_RETURN_FLAG)
      if (!txnId) return
      if (window.location.pathname.startsWith(PAYMENT_PROCESSING_PATH)) return

      sessionStorage.removeItem(UPI_RETURN_FLAG)
      window.location.href = `${PAYMENT_PROCESSING_PATH}?txnId=${encodeURIComponent(txnId)}`
    }

    document.addEventListener('visibilitychange', goProcessingIfReturned)
    window.addEventListener('pageshow', goProcessingIfReturned)
    return () => {
      document.removeEventListener('visibilitychange', goProcessingIfReturned)
      window.removeEventListener('pageshow', goProcessingIfReturned)
    }
  }, [])

  useEffect(() => {
    if (isCheckoutPage || isPaymentProcessing) return
    initializeClickId()
  }, [isCheckoutPage, isPaymentProcessing])

  useEffect(() => {
    if (!showThankYou || !msisdn) return
    void handlePostPaymentFlow(msisdn, portalId).catch(() => null)

    const params = new URLSearchParams(window.location.search)
    const plan = params.get('plan') || getCheckoutPlan()
    const mobile = sessionStorage.getItem(PAYMENT_SESSION_KEYS.MOBILE) || msisdn
    try {
      const existing = JSON.parse(localStorage.getItem(ORDER_KEY) || 'null')
      if (existing?.email || existing?.mobile) {
        localStorage.setItem(
          ORDER_KEY,
          JSON.stringify({
            ...existing,
            mobile: mobile || existing.mobile,
            plan: plan || existing.plan,
          }),
        )
      }
    } catch {
      /* ignore */
    }

    const timer = setTimeout(() => cleanPostPaymentUrl(), 2200)
    return () => clearTimeout(timer)
  }, [showThankYou, msisdn, portalId])

  const page = showThankYou ? (
    <ThankYou msisdn={msisdn} portalId={portalId} />
  ) : isCheckoutPage ? (
    <Checkout />
  ) : isPaymentProcessing ? (
    <PaymentProcessing />
  ) : path === '/wifi-extender' ? (
    <WifiExtenderPage />
  ) : path === '/antivirus' ? (
    <WifiExtenderPage scrollToAntivirus />
  ) : isVpnPage ? (
    <VpnPage />
  ) : isTermsPage ? (
    <LegalPage
      title={t.legalPage.termsTitle}
      product={TERMS_PRODUCT}
      company={TERMS_COMPANY}
      effectiveDate={TERMS_EFFECTIVE_DATE}
      sections={termsSections}
    />
  ) : isPrivacyPage ? (
    <LegalPage
      title={t.legalPage.privacyTitle}
      product={PRIVACY_PRODUCT}
      company={PRIVACY_COMPANY}
      effectiveDate={PRIVACY_EFFECTIVE_DATE}
      intro={privacyIntro}
      sections={privacySections}
      contact={PRIVACY_CONTACT}
    />
  ) : isRefundPage ? (
    <LegalPage
      title={t.legalPage.refundTitle}
      company={REFUND_COMPANY}
      effectiveDate={REFUND_EFFECTIVE_DATE}
      sections={refundSections}
      contact={REFUND_CONTACT}
    />
  ) : isAboutPage ? (
    <AboutPage />
  ) : (
    <HomePage />
  )

  useEffect(() => {
    document.title = isAboutPage ? t.meta.aboutTitle
      : isTermsPage ? t.meta.termsTitle
      : isPrivacyPage ? t.meta.privacyTitle
      : isRefundPage ? t.meta.refundTitle
      : isVpnPage ? t.meta.vpnTitle
      : isCheckoutPage ? 'Checkout · Forte'
      : isPaymentProcessing ? 'Payment · Forte'
      : isDownloadPage ? t.meta.downloadTitle
      : t.meta.title
  }, [isDownloadPage, isVpnPage, isAboutPage, isTermsPage, isPrivacyPage, isRefundPage, isCheckoutPage, isPaymentProcessing, t])

  const [loading, setLoading] = useState(() => !sessionStorage.getItem(PRELOADER_KEY))
  const handleDone = useCallback(() => {
    sessionStorage.setItem(PRELOADER_KEY, '1')
    setLoading(false)
  }, [])

  useEffect(() => {
    if (isCheckoutPage || isPaymentProcessing || showThankYou) return
    const els = document.querySelectorAll('[data-reveal]')
    const observer = new IntersectionObserver(
      entries => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible')
            observer.unobserve(entry.target)
          }
        })
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' },
    )
    els.forEach(el => observer.observe(el))
    return () => observer.disconnect()
  }, [isCheckoutPage, isPaymentProcessing, showThankYou])

  const [lead, setLead] = useState(null)
  const closeLead = useCallback(() => setLead(null), [])

  useEffect(() => {
    if (isCheckoutPage || isPaymentProcessing) return
    const onClick = e => {
      const link = e.target.closest('[data-lead]')
      if (!link) return
      const isDownload = link.dataset.lead === 'download'
      const urlPlan = new URLSearchParams(window.location.search).get('plan')
      if (getSavedOrder()) {
        if (isDownload) return
        e.preventDefault()
        goToDownloadPage(link.getAttribute('href'), plans.some(p => p.id === urlPlan) ? urlPlan : undefined)
        return
      }
      e.preventDefault()
      const href = link.getAttribute('href')
      setLead({
        planId: plans.some(p => p.id === urlPlan) ? urlPlan : undefined,
        download: isDownload ? { href, file: link.getAttribute('download') } : null,
        redirect: isDownload ? undefined : (href?.startsWith('#') ? '/vpn' : href),
      })
    }
    document.addEventListener('click', onClick)
    return () => document.removeEventListener('click', onClick)
  }, [isCheckoutPage, isPaymentProcessing, plans])

  useEffect(() => {
    if (!window.location.hash) return
    const target = document.querySelector(window.location.hash)
    if (target) requestAnimationFrame(() => target.scrollIntoView())
  }, [])

  const hideChrome = isCheckoutPage || isPaymentProcessing || showThankYou

  return (
    <div className="app">
      {loading && !hideChrome && <Preloader onDone={handleDone} />}
      {!hideChrome && <Navbar />}
      <main>
        {page}
      </main>
      {!hideChrome && <Footer />}
      {lead && !hideChrome && (
        <PlanModal
          planId={lead.planId}
          download={lead.download}
          redirect={lead.redirect}
          onClose={closeLead}
        />
      )}
    </div>
  )
}
