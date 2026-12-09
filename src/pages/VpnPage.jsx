import { useState } from 'react'
import styles from './VpnPage.module.css'
import {
  BoltIcon, LockIcon, GlobeIcon, MonitorIcon, DevicesIcon,
  ShieldIcon, CheckIcon, ArrowRightIcon,
} from '../components/Icons'
import { vpnPlans, formatVpnPrice } from '../data/vpnPlans'
import useLang from '../i18n/useLang'

const includedIcons = [GlobeIcon, MonitorIcon, DevicesIcon, LockIcon, ShieldIcon, BoltIcon]

export default function VpnPage() {
  const { t } = useLang()
  const v = t.vpnPage
  const [connected, setConnected] = useState(false)

  return (
    <>
      <section className={styles.hero}>
        <div className={styles.bg}>
          <div className={styles.orb1} />
          <div className={styles.orb2} />
          <div className={styles.grid} />
        </div>

        <div className={styles.heroInner}>
          <div className={styles.copy}>
            <nav className={styles.crumbs} aria-label="Breadcrumb">
              <a href="/">{v.home}</a>
              <span aria-hidden="true">/</span>
              <span>{v.crumb}</span>
            </nav>

            <div className={styles.badge}>
              <BoltIcon size={16} /> {v.badge}
            </div>

            <h1 className={styles.title}>
              {v.titleStart}<br />
              <span className={styles.accent}>{v.titleAccent}</span>
            </h1>
            <p className={styles.sub}>{v.sub}</p>

            <dl className={styles.stats}>
              {v.stats.map((s, i) => (
                <div key={i} className={styles.stat}>
                  <dt className={styles.statValue}>{s.value}</dt>
                  <dd className={styles.statLabel}>{s.label}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className={styles.widget} aria-live="polite">
            <div className={styles.widgetTop}>
              <div className={styles.widgetBrand}>
                <span className={styles.widgetBolt}><BoltIcon size={18} /></span>
                <span>{v.widgetTitle}</span>
              </div>
              <span className={`${styles.statusPill} ${connected ? styles.on : styles.off}`}>
                <span className={styles.statusDot} />
                {connected ? v.protected : v.notProtected}
              </span>
            </div>

            <button
              type="button"
              className={`${styles.connectBtn} ${connected ? styles.connected : ''}`}
              onClick={() => setConnected(c => !c)}
            >
              <span className={styles.connectIcon}><BoltIcon size={28} /></span>
              <span>{connected ? v.disconnect : v.tapToConnect}</span>
            </button>

            <div className={styles.ipBox}>
              <span className={styles.ipLabel}>{v.yourIp}</span>
              <span className={styles.ipValue}>{connected ? '•••.•••.•••.•••' : v.demoIp}</span>
              <span className={`${styles.ipLoc} ${connected ? styles.hidden : ''}`}>
                {connected ? v.locationHidden : v.locationExposed}
              </span>
            </div>

            <div className={styles.chips}>
              {v.chips.map(c => (
                <span key={c} className={styles.chip}>{c}</span>
              ))}
            </div>

            <p className={styles.serverLine}>{v.serverLine}</p>
          </div>
        </div>
      </section>

      <section className={styles.privacy}>
        <div className={styles.privacyInner} data-reveal>
          <div className={styles.privacyCopy}>
            <h2 className={styles.privacyTitle}>{v.privacyTitle}</h2>
            <p className={styles.privacySub}>{v.privacySub}</p>
            <ul className={styles.privacyList}>
              {v.privacyPoints.map((p, i) => (
                <li key={i}>
                  <span className={styles.check}><CheckIcon size={14} strokeWidth={3} /></span>
                  {p}
                </li>
              ))}
            </ul>
          </div>
          <div className={styles.privacyStats}>
            {v.stats.map((s, i) => (
              <div key={i} className={styles.privacyStat}>
                <span className={styles.privacyNum}>{s.value}</span>
                <span className={styles.privacyLabel}>{s.label}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className={styles.included}>
        <div className={styles.sectionHead} data-reveal>
          <p className={styles.eyebrow}>{v.includedEyebrow}</p>
          <h2 className={styles.sectionTitle}>{v.titleStart} {v.titleAccent}</h2>
        </div>
        <div className={styles.includedGrid}>
          {v.included.map((item, i) => {
            const Icon = includedIcons[i]
            return (
              <article
                key={item.title}
                className={styles.includedCard}
                data-reveal
                style={{ '--reveal-delay': `${i * 0.08}s` }}
              >
                <div className={styles.includedIcon}><Icon size={22} /></div>
                <h3>{item.title}</h3>
                <p>{item.desc}</p>
              </article>
            )
          })}
        </div>
      </section>

      <section className={styles.pricing} id="plans">
        <div className={styles.sectionHead} data-reveal>
          <p className={styles.eyebrow}>{v.pricingEyebrow}</p>
          <h2 className={styles.sectionTitle}>{v.pricingTitle}</h2>
        </div>
        <div className={styles.planGrid}>
          {vpnPlans.map((plan, i) => (
            <article
              key={plan.id}
              className={`${styles.planCard} ${plan.popular ? styles.popular : ''}`}
              data-reveal
              style={{ '--reveal-delay': `${i * 0.1}s` }}
            >
              {plan.badge && (
                <span className={styles.planBadge}>{v[plan.badge]}</span>
              )}
              <h3 className={styles.planName}>{plan.name}</h3>
              <p className={styles.planPrice}>
                {formatVpnPrice(plan.price)}
                <span>{v.perMonth}</span>
              </p>
              <a href="/vpn" data-lead="vpn" className={styles.planBtn}>
                {v.getStarted} <ArrowRightIcon size={16} />
              </a>
            </article>
          ))}
        </div>
      </section>
    </>
  )
}
