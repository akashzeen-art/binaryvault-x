import { useCallback, useState } from 'react'
import styles from './Pricing.module.css'
import PlanModal from './PlanModal'
import { getSavedOrder, goToDownloadPage } from '../data/plans'
import { WifiIcon, ShieldIcon, BoltIcon, CheckIcon, ArrowRightIcon } from './Icons'
import useLang from '../i18n/useLang'
import { usePricing } from '../context/PricingContext'

export default function Pricing() {
  const { t } = useLang()
  const pr = t.pricing
  const { plans, loading, error, formatPrice, currencyCode } = usePricing()
  const [selected, setSelected] = useState(null)
  const closeModal = useCallback(() => setSelected(null), [])
  const choose = planId => {
    if (getSavedOrder()) goToDownloadPage('/wifi-extender', planId)
    else setSelected(planId)
  }

  return (
    <section className={styles.section} id="pricing">
      <div className={styles.header} data-reveal>
        <p className={styles.eyebrow}>{pr.eyebrow}</p>
        <h2 className={styles.title}>{pr.titleStart} <span className={styles.accent}>{pr.titleAccent}</span></h2>
        {currencyCode ? <p className={styles.currencyNote}>Prices in {currencyCode}</p> : null}
      </div>

      {loading ? (
        <p className={styles.status} data-reveal>Loading plans…</p>
      ) : error || !plans.length ? (
        <p className={styles.status} data-reveal>
          {error || 'Pricing is temporarily unavailable. Please refresh.'}
        </p>
      ) : (
        <div className={styles.grid}>
          {plans.map((p, i) => (
            <article
              key={p.id}
              className={`${styles.card} ${p.popular ? styles.popular : ''}`}
              data-reveal
              style={{ '--reveal-delay': `${i * 0.08}s` }}
            >
              {p.popular && <span className={styles.ribbon}>{pr.popular}</span>}

              <div>
                <h3 className={styles.planName}>{p.name}</h3>
                <p className={styles.planTagline}>{p.tagline}</p>
              </div>

              <div className={styles.combo}>
                <span className={styles.comboNum}>{p.wifi}</span>
                <span className={styles.comboPlus}>+</span>
                <span className={styles.comboNum}>{p.antivirus}</span>
                <span className={styles.comboPlus}>+</span>
                <span className={styles.comboNum}>{p.vpn ?? 1}</span>
                <span className={styles.comboLabel}>{pr.combo}</span>
              </div>

              <div className={styles.priceRow}>
                <span className={styles.price}>{formatPrice(p.price)}</span>
                <span className={styles.period}>{p.period || pr.perMonth}</span>
              </div>

              <ul className={styles.devices}>
                <li className={styles.deviceWifi}>
                  <span className={styles.deviceIcon}><WifiIcon size={16} /></span>
                  <span>{pr.wifiDevices(p.wifi)}</span>
                </li>
                <li className={styles.deviceVault}>
                  <span className={styles.deviceIcon}><ShieldIcon size={16} /></span>
                  <span>{pr.antivirusDevices(p.antivirus)}</span>
                </li>
                <li className={styles.deviceVpn}>
                  <span className={styles.deviceIcon}><BoltIcon size={16} /></span>
                  <span>{pr.vpnDevices(p.vpn ?? 1)}</span>
                </li>
              </ul>

              <ul className={styles.extras}>
                {p.extras.map((e, j) => (
                  <li key={j}>
                    <span className={styles.check}><CheckIcon size={12} strokeWidth={3} /></span>
                    <span>{e}</span>
                  </li>
                ))}
              </ul>

              <button type="button" className={styles.btn} onClick={() => choose(p.id)}>
                {pr.choose(p.name)} <ArrowRightIcon size={16} />
              </button>
            </article>
          ))}
        </div>
      )}

      {selected && <PlanModal planId={selected} onClose={closeModal} />}
    </section>
  )
}
