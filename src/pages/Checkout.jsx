import { useEffect, useRef, useState } from 'react'
import {
  getClickIdFromUrl,
  getMsisdnFromUrl,
  getPortalIdFromUrl,
  isPresentClickId,
  persistClickId,
  persistPortalId,
  readCheckoutParams,
} from '../utils/clickIdManager'
import { generateEmailFromMobile } from '../utils/nameGenerator'
import { fetchPricingData, resolveCheckoutPlan } from '../services/pricingApi'
import { checkUserStatus, isUserSubscribed } from '../services/userStatusApi'
import {
  initiatePayment,
  launchUpiPayment,
  PaymentApiError,
  PAYMENT_SESSION_KEYS,
  isUpiIntentUrl,
  buildAppHomeSuccessUrl,
  persistCheckoutMobile,
  getCheckoutMobileForSuccess,
  setCheckoutReturnPath,
} from '../services/paymentApi'
import { markLandingOpened, trackMobileSubmitted } from '../services/journeyTracking'
import { detectRegion, guessRegion, validateMobileWorldwide, normalizeMobile } from '../utils/region'
import { formatMoney } from '../data/plans'
import UpiLaunchPrompt from '../components/UpiLaunchPrompt'
import ThankYou from '../components/ThankYou'
import './Checkout.css'

export default function Checkout() {
  const [formData, setFormData] = useState({ mobile: '' })
  const [priceLoading, setPriceLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [urlParams, setUrlParams] = useState({ clickid: '', id: '' })
  const [price, setPrice] = useState(null)
  const [currencyCode, setCurrencyCode] = useState(null)
  const [servicePack, setServicePack] = useState(null)
  const [portalId, setPortalId] = useState(null)
  const [paramError, setParamError] = useState(false)
  const [upiPayment, setUpiPayment] = useState(null)
  const [region, setRegion] = useState(() => guessRegion())
  const configFetched = useRef(false)

  const searchParams = new URLSearchParams(window.location.search)
  const paymentStatus = searchParams.get('payment')
  const msisdnParam =
    searchParams.get('msisdn') || getMsisdnFromUrl() || getCheckoutMobileForSuccess()
  const dialCode = region?.dialCode || '1'

  useEffect(() => {
    markLandingOpened('checkout')
    setCheckoutReturnPath('/checkout')
    const stored = sessionStorage.getItem(PAYMENT_SESSION_KEYS.MOBILE)
    if (stored && !formData.mobile) setFormData({ mobile: stored })
    void detectRegion().then(setRegion)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (configFetched.current) return
    configFetched.current = true

    const { clickId, portalId: id } = readCheckoutParams()
    if (!id || !clickId) {
      setPriceLoading(false)
      setParamError(true)
      return
    }

    persistPortalId(id)
    persistClickId(clickId)
    setUrlParams({ clickid: clickId, id })
    setPortalId(id)
    loadConfig(clickId, id)
  }, [])

  useEffect(() => {
    if (paymentStatus !== 'failed') return
    setSubmitError('Payment failed. Please try again.')
    const url = new URL(window.location.href)
    url.searchParams.delete('payment')
    window.history.replaceState({}, '', url.toString())
  }, [paymentStatus])

  const loadConfig = async (clickid, planId) => {
    setPriceLoading(true)
    try {
      const config = await fetchPricingData(planId, clickid)
      const resolved = resolveCheckoutPlan(config)
      const resolvedPortalId = String(config.portalId || planId)
      const code = config.currencyCode ? String(config.currencyCode).toUpperCase() : null

      setPortalId(resolvedPortalId)
      persistPortalId(resolvedPortalId)
      localStorage.setItem('portalId', resolvedPortalId)
      setCurrencyCode(code)

      if (resolved) {
        setPrice(resolved.price)
        setServicePack(resolved.packType)
      } else {
        setPrice(null)
        setServicePack(null)
      }
    } catch {
      setPrice(null)
      setServicePack(null)
      setCurrencyCode(null)
      setPortalId(planId)
      setSubmitError('Could not load price. Please refresh and try again.')
    } finally {
      setPriceLoading(false)
    }
  }

  const handleInputChange = (e) => {
    const { name, value } = e.target
    setSubmitError('')
    setFormData((prev) => ({
      ...prev,
      [name]: name === 'mobile' ? value.replace(/\D/g, '').slice(0, 15) : value,
    }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSubmitError('')

    const resolvedPortalId = portalId || urlParams.id || getPortalIdFromUrl()
    const effectiveClickId = urlParams.clickid || getClickIdFromUrl() || ''
    const mobile = normalizeMobile(formData.mobile)

    if (!resolvedPortalId || !isPresentClickId(effectiveClickId)) {
      setParamError(true)
      return
    }

    if (price === null || !servicePack || !currencyCode) {
      setSubmitError('Price information is not available. Please try again later.')
      return
    }

    if (!validateMobileWorldwide(mobile)) {
      setSubmitError('Please enter a valid mobile number')
      return
    }

    setSubmitting(true)
    persistCheckoutMobile(mobile, resolvedPortalId, effectiveClickId)
    trackMobileSubmitted({
      mobile,
      portalId: resolvedPortalId,
      clickId: effectiveClickId,
      landingKey: 'checkout',
    })

    try {
      const statusData = await checkUserStatus(mobile, resolvedPortalId)
      if (isUserSubscribed(statusData)) {
        localStorage.setItem('userMobile', mobile)
        localStorage.setItem('isSubscribed', 'true')
        localStorage.setItem('subscriptionData', JSON.stringify(statusData))
        localStorage.setItem('portalId', resolvedPortalId)
        window.location.href = buildAppHomeSuccessUrl(
          mobile,
          resolvedPortalId,
          effectiveClickId,
        )
        return
      }
    } catch {
      /* continue to payment */
    }

    try {
      const data = await initiatePayment({
        portalId: resolvedPortalId,
        mobile,
        email: generateEmailFromMobile(mobile),
        clickId: effectiveClickId,
        servicePack,
        amount: price,
      })

      if (!isUpiIntentUrl(data.intentUrl)) {
        setSubmitting(false)
        setSubmitError('Payment link not received. Please try again.')
        return
      }

      setSubmitting(false)
      setUpiPayment(data)
      launchUpiPayment(data)
    } catch (err) {
      setSubmitting(false)
      if (err instanceof PaymentApiError) {
        setSubmitError(err.message)
      } else {
        setSubmitError('Could not reach payment server. Check connection and try again.')
      }
    }
  }

  if (upiPayment) {
    return (
      <UpiLaunchPrompt
        payment={upiPayment}
        amount={price ?? undefined}
        currencyCode={currencyCode}
        onClose={() => setUpiPayment(null)}
      />
    )
  }

  if (paymentStatus === 'success' && msisdnParam) {
    return (
      <ThankYou
        msisdn={msisdnParam}
        portalId={portalId || urlParams.id || getPortalIdFromUrl() || ''}
      />
    )
  }

  if (paramError) {
    return (
      <div className="checkout">
        <div className="checkout__bg" aria-hidden />
        <div className="checkout__card">
          <a href="/" className="checkout__brand">
            <span>Binary Shield</span>
          </a>
          <p className="checkout__subtitle">
            Checkout requires <code>id</code> and <code>clickid</code> in the URL.
          </p>
          <button type="button" className="checkout__submit" onClick={() => window.location.reload()}>
            Try Again
          </button>
        </div>
      </div>
    )
  }

  if (priceLoading) {
    return (
      <div className="checkout checkout--loading">
        <div className="checkout__spinner" />
        <p>Loading checkout…</p>
      </div>
    )
  }

  return (
    <div className="checkout">
      <div className="checkout__bg" aria-hidden />
      <div className="checkout__glow" aria-hidden />

      <div className="checkout__card">
        <a href="/" className="checkout__brand">
          <span>Binary Shield</span>
        </a>

        <h1 className="checkout__title">Complete Your Order</h1>
        <p className="checkout__subtitle">WiFi Extender + Antivirus Combo</p>

        <div className="checkout__price-box">
          <p>
            Proceed further to complete your payment
            {price !== null && currencyCode ? (
              <>
                {' '}
                of <strong>{formatMoney(price, currencyCode)}</strong>
                {servicePack ? <> ({servicePack})</> : null}
              </>
            ) : (
              <>
                . <strong className="checkout__unavailable">Price unavailable</strong>
              </>
            )}
            .
          </p>
          <p className="checkout__hint">
            Already subscribed? Enter your mobile number to continue.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="checkout__form">
          <label className="checkout__label" htmlFor="checkout-mobile">
            Mobile Number
          </label>
          <div className="checkout__phone">
            <span className="checkout__cc">+{dialCode}</span>
            <input
              id="checkout-mobile"
              type="tel"
              name="mobile"
              inputMode="numeric"
              value={formData.mobile}
              onChange={handleInputChange}
              placeholder="Mobile number"
              required
              maxLength={15}
              disabled={submitting}
            />
          </div>
          <p className="checkout__hint">
            Region: {region?.countryName || region?.countryCode || 'Worldwide'}
            {currencyCode ? ` · Currency: ${currencyCode}` : ''}
          </p>

          {submitError ? <p className="checkout__error">{submitError}</p> : null}

          <button
            type="submit"
            className="checkout__submit"
            disabled={submitting || price === null || !currencyCode || !portalId || !urlParams.clickid}
          >
            {submitting ? 'Processing…' : 'Complete Order'}
          </button>
        </form>
      </div>
    </div>
  )
}
