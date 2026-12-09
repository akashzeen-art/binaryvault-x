import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { DEFAULT_PORTAL_ID } from '../config/env'
import { fetchPricingData, parsePricingForUI } from '../services/pricingApi'
import { ensureClickId } from '../utils/clickIdManager'
import { detectRegion, guessRegion } from '../utils/region'
import { buildPlansFromPortal, formatMoney } from '../data/plans'

const PricingContext = createContext(null)

export function PricingProvider({ children }) {
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [portal, setPortal] = useState(null)
  const [region, setRegion] = useState(() => guessRegion())

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    const { clickId, portalId } = ensureClickId(DEFAULT_PORTAL_ID)

    try {
      const [apiData, detected] = await Promise.all([
        fetchPricingData(portalId || DEFAULT_PORTAL_ID, clickId || ''),
        detectRegion(),
      ])
      setRegion(detected)
      setPortal(parsePricingForUI(apiData))
    } catch (err) {
      setError(err?.message || 'Could not load pricing')
      setPortal(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const plans = useMemo(() => buildPlansFromPortal(portal), [portal])
  const currencyCode = portal?.currencyCode || null

  const value = useMemo(
    () => ({
      loading,
      error,
      portal,
      plans,
      currencyCode,
      region,
      formatPrice: (amount) => formatMoney(amount, currencyCode),
      reload: load,
    }),
    [loading, error, portal, plans, currencyCode, region, load],
  )

  return <PricingContext.Provider value={value}>{children}</PricingContext.Provider>
}

export function usePricing() {
  const ctx = useContext(PricingContext)
  if (!ctx) throw new Error('usePricing must be used within PricingProvider')
  return ctx
}
