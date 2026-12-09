import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import styles from './PlanModal.module.css'
import { ORDER_KEY } from '../data/plans'
import { generateInvoiceNo } from '../data/invoice'
import { ArrowRightIcon, DownloadIcon } from './Icons'
import Invoice from './Invoice'
import UpiLaunchPrompt from './UpiLaunchPrompt'
import useLang from '../i18n/useLang'
import { usePricing } from '../context/PricingContext'
import { DEFAULT_PORTAL_ID } from '../config/env'
import { ensureClickId, resolveClickId, validateClickId } from '../utils/clickIdManager'
import { generateEmailFromMobile } from '../utils/nameGenerator'
import { verifyAndSyncSubscription } from '../utils/subscriptionFlow'
import { validateMobileWorldwide, normalizeMobile } from '../utils/region'
import {
  initiatePayment,
  launchUpiPayment,
  PaymentApiError,
  isUpiIntentUrl,
  persistCheckoutMobile,
  persistCheckoutPlan,
  setCheckoutReturnPath,
} from '../services/paymentApi'
import { markLandingOpened, trackMobileSubmitted } from '../services/journeyTracking'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

function validate({ name, email, mobile }) {
  const errors = {}
  if (name.trim().length < 2) errors.name = true
  if (!EMAIL_RE.test(email.trim())) errors.email = true
  if (!validateMobileWorldwide(mobile)) errors.mobile = true
  return errors
}

export default function PlanModal({ planId, download, redirect = '/wifi-extender', onClose }) {
  const { t } = useLang()
  const m = t.planModal
  const { plans, formatPrice, currencyCode, region } = usePricing()
  const defaultPlan = plans.find(p => p.id === planId) || plans.find(p => p.popular) || plans[0]
  const [form, setForm] = useState({
    name: '',
    email: '',
    mobile: '',
    plan: defaultPlan?.id || '',
  })
  const [errors, setErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [invoice, setInvoice] = useState(null)
  const [upiPayment, setUpiPayment] = useState(null)
  const [payAmount, setPayAmount] = useState(null)
  const firstInput = useRef(null)
  const dialCode = region?.dialCode || '1'

  useEffect(() => {
    if (defaultPlan?.id && !form.plan) {
      setForm(f => ({ ...f, plan: defaultPlan.id }))
    }
  }, [defaultPlan?.id, form.plan])

  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape') onClose() }
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    document.addEventListener('keydown', onKey)
    firstInput.current?.focus()
    markLandingOpened('plan-modal', { reset: true })
    setCheckoutReturnPath('/')
    ensureClickId(DEFAULT_PORTAL_ID)
    return () => {
      document.body.style.overflow = prevOverflow
      document.removeEventListener('keydown', onKey)
    }
  }, [onClose])

  const update = field => e => {
    const value = field === 'mobile' ? e.target.value.replace(/\D/g, '').slice(0, 15) : e.target.value
    setForm(f => ({ ...f, [field]: value }))
    setSubmitError('')
    if (errors[field]) setErrors(err => ({ ...err, [field]: undefined }))
  }

  const saveLead = async (order) => {
    await Promise.race([
      fetch('https://wifi.vault-x.world/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: order.name,
          email: order.email,
          mobile: order.mobile,
          plan: order.plan,
          countryCode: order.countryCode,
          currencyCode: order.currencyCode,
        }),
      }).catch(() => {}),
      new Promise(resolve => setTimeout(resolve, 3000)),
    ])
  }

  const onSubmit = async e => {
    e.preventDefault()
    const found = validate(form)
    setErrors(found)
    setSubmitError('')
    if (Object.keys(found).length) return

    const selected = plans.find(p => p.id === form.plan) || plans[0]
    if (!selected || !currencyCode) {
      setSubmitError('Pricing is not available. Please refresh and try again.')
      return
    }

    const mobile = normalizeMobile(form.mobile)
    const { clickId, portalId } = ensureClickId(DEFAULT_PORTAL_ID)
    const effectiveClickId = clickId || resolveClickId()

    if (!validateClickId(effectiveClickId)) {
      setSubmitError('Unable to start payment. Please refresh and try again.')
      return
    }

    setSubmitting(true)
    persistCheckoutMobile(mobile, portalId, effectiveClickId)
    persistCheckoutPlan(form.plan)
    trackMobileSubmitted({
      mobile,
      portalId,
      clickId: effectiveClickId,
      landingKey: 'plan-modal',
    })

    const order = {
      name: form.name.trim(),
      email: form.email.trim() || generateEmailFromMobile(mobile),
      mobile,
      dialCode,
      countryCode: region?.countryCode || null,
      plan: form.plan,
      packType: selected.packType,
      price: selected.price,
      currencyCode,
      invoiceNo: generateInvoiceNo(),
      createdAt: new Date().toISOString(),
    }
    localStorage.setItem(ORDER_KEY, JSON.stringify(order))
    void saveLead(order)

    try {
      const isActive = await verifyAndSyncSubscription(mobile, portalId)
      if (isActive) {
        setSubmitting(false)
        setInvoice(order)
        return
      }
    } catch {
      /* continue to payment */
    }

    try {
      const data = await initiatePayment({
        portalId: parseInt(portalId, 10) || portalId,
        mobile,
        email: order.email,
        clickId: effectiveClickId,
        servicePack: selected.packType,
        amount: selected.price,
      })

      if (!isUpiIntentUrl(data.intentUrl)) {
        setSubmitting(false)
        setSubmitError('Payment link not received. Please try again.')
        return
      }

      setSubmitting(false)
      setPayAmount(selected.price)
      setUpiPayment(data)
      launchUpiPayment(data)
    } catch (err) {
      setSubmitting(false)
      setSubmitError(
        err instanceof PaymentApiError
          ? err.message
          : 'Could not reach payment server. Check connection and try again.',
      )
    }
  }

  const proceed = () => {
    if (download) {
      const link = document.createElement('a')
      link.href = download.href
      link.download = download.file || ''
      document.body.appendChild(link)
      link.click()
      link.remove()
      onClose()
      return
    }
    window.location.href = `${redirect}?plan=${encodeURIComponent(form.plan)}`
  }

  if (upiPayment) {
    return (
      <UpiLaunchPrompt
        payment={upiPayment}
        amount={payAmount ?? undefined}
        currencyCode={currencyCode}
        onClose={() => {
          setUpiPayment(null)
          onClose()
        }}
      />
    )
  }

  if (invoice) {
    return createPortal(
      <div className={`${styles.backdrop} print-backdrop`}>
        <div className={`${styles.modal} ${styles.modalWide} print-modal`} role="dialog" aria-modal="true" aria-label={m.invoiceAria}>
          <button type="button" className={`${styles.close} no-print`} onClick={onClose} aria-label={m.close}>×</button>
          <h3 className={`${styles.title} no-print`}>{m.invoiceTitleStart} <span>{m.invoiceTitleAccent}</span> {m.invoiceTitleEnd}</h3>
          <p className={`${styles.sub} no-print`}>{m.invoiceSub}</p>

          <Invoice invoice={invoice} />

          <div className={`${styles.actions} no-print`}>
            <button type="button" className={styles.secondary} onClick={() => {
              const prevTitle = document.title
              document.title = `Invoice-${invoice.invoiceNo}`
              window.print()
              document.title = prevTitle
            }}>
              <DownloadIcon size={16} /> {m.downloadInvoice}
            </button>
            <button type="button" className={styles.submit} onClick={proceed}>
              {download ? m.continueDownload : m.continuePage} <ArrowRightIcon size={16} />
            </button>
          </div>
        </div>
      </div>,
      document.body,
    )
  }

  return createPortal(
    <div className={styles.backdrop} onMouseDown={e => { if (e.target === e.currentTarget) onClose() }}>
      <div className={styles.modal} role="dialog" aria-modal="true" aria-labelledby="plan-modal-title">
        <button type="button" className={styles.close} onClick={onClose} aria-label={m.close}>×</button>

        <h3 id="plan-modal-title" className={styles.title}>{m.titleStart} <span>{m.titleAccent}</span> {m.titleEnd}</h3>
        <p className={styles.sub}>{download ? m.subDownload : m.subPage}</p>

        <form className={styles.form} onSubmit={onSubmit} noValidate>
          <label className={styles.field}>
            <span>{m.name}</span>
            <input
              ref={firstInput}
              type="text"
              autoComplete="name"
              placeholder={m.namePlaceholder}
              value={form.name}
              onChange={update('name')}
              aria-invalid={!!errors.name}
            />
            {errors.name && <em>{m.errors.name}</em>}
          </label>

          <label className={styles.field}>
            <span>{m.email}</span>
            <input
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={form.email}
              onChange={update('email')}
              aria-invalid={!!errors.email}
            />
            {errors.email && <em>{m.errors.email}</em>}
          </label>

          <label className={styles.field}>
            <span>{m.mobile}</span>
            <div className={styles.phone}>
              <b>+{dialCode}</b>
              <input
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                placeholder="Mobile number"
                value={form.mobile}
                onChange={update('mobile')}
                aria-invalid={!!errors.mobile}
              />
            </div>
            <small className={styles.regionHint}>
              {region?.countryName || region?.countryCode
                ? `Detected region: ${region.countryName || region.countryCode}`
                : 'Region detected automatically'}
            </small>
            {errors.mobile && <em>{m.errors.mobile}</em>}
          </label>

          <fieldset className={styles.field}>
            <span>{m.selectedPlan}</span>
            <div className={styles.plans} role="radiogroup">
              {plans.map(p => (
                <label key={p.id} className={`${styles.planOpt} ${form.plan === p.id ? styles.planActive : ''}`}>
                  <input
                    type="radio"
                    name="plan"
                    value={p.id}
                    checked={form.plan === p.id}
                    onChange={update('plan')}
                  />
                  <b>{p.name}</b>
                  <small>{m.combo(p.wifi, p.antivirus, p.vpn ?? 1)}</small>
                  <strong>{formatPrice(p.price)}<i>{p.period}</i></strong>
                </label>
              ))}
            </div>
          </fieldset>

          {submitError ? <em className={styles.submitError}>{submitError}</em> : null}

          <button type="submit" className={styles.submit} disabled={submitting || !plans.length}>
            {submitting ? m.wait : <>Pay now <ArrowRightIcon size={16} /></>}
          </button>
        </form>
      </div>
    </div>,
    document.body,
  )
}
