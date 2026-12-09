/** ISO country → dialing code (worldwide). */
const DIAL_BY_COUNTRY = {
  US: '1', CA: '1', GB: '44', AU: '61', NZ: '64', IE: '353',
  IN: '91', PK: '92', BD: '880', LK: '94', NP: '977',
  AE: '971', SA: '966', QA: '974', KW: '965', BH: '973', OM: '968',
  SG: '65', MY: '60', ID: '62', TH: '66', PH: '63', VN: '84',
  JP: '81', KR: '82', CN: '86', HK: '852', TW: '886',
  DE: '49', FR: '33', ES: '34', IT: '39', NL: '31', BE: '32',
  PT: '351', CH: '41', AT: '43', SE: '46', NO: '47', DK: '45', FI: '358',
  PL: '48', CZ: '420', RO: '40', HU: '36', GR: '30',
  BR: '55', MX: '52', AR: '54', CL: '56', CO: '57', PE: '51',
  ZA: '27', NG: '234', KE: '254', EG: '20', MA: '212',
  TR: '90', IL: '972', RU: '7', UA: '380',
}

/** Rough timezone → country (fallback when locale/geo unavailable). */
const TZ_COUNTRY = {
  'America/New_York': 'US', 'America/Chicago': 'US', 'America/Denver': 'US',
  'America/Los_Angeles': 'US', 'America/Phoenix': 'US', 'America/Anchorage': 'US',
  'America/Toronto': 'CA', 'America/Vancouver': 'CA',
  'Europe/London': 'GB', 'Europe/Dublin': 'IE',
  'Europe/Paris': 'FR', 'Europe/Berlin': 'DE', 'Europe/Madrid': 'ES',
  'Europe/Rome': 'IT', 'Europe/Amsterdam': 'NL', 'Europe/Brussels': 'BE',
  'Europe/Zurich': 'CH', 'Europe/Stockholm': 'SE', 'Europe/Oslo': 'NO',
  'Europe/Copenhagen': 'DK', 'Europe/Helsinki': 'FI', 'Europe/Warsaw': 'PL',
  'Asia/Kolkata': 'IN', 'Asia/Calcutta': 'IN',
  'Asia/Karachi': 'PK', 'Asia/Dhaka': 'BD', 'Asia/Colombo': 'LK',
  'Asia/Dubai': 'AE', 'Asia/Riyadh': 'SA', 'Asia/Singapore': 'SG',
  'Asia/Kuala_Lumpur': 'MY', 'Asia/Jakarta': 'ID', 'Asia/Bangkok': 'TH',
  'Asia/Manila': 'PH', 'Asia/Ho_Chi_Minh': 'VN', 'Asia/Tokyo': 'JP',
  'Asia/Seoul': 'KR', 'Asia/Shanghai': 'CN', 'Asia/Hong_Kong': 'HK',
  'Australia/Sydney': 'AU', 'Australia/Melbourne': 'AU', 'Pacific/Auckland': 'NZ',
  'America/Sao_Paulo': 'BR', 'America/Mexico_City': 'MX',
  'Africa/Johannesburg': 'ZA', 'Africa/Lagos': 'NG', 'Africa/Cairo': 'EG',
}

const REGION_KEY = 'forte_region'

const fromLocale = () => {
  const locale = (typeof navigator !== 'undefined' && (navigator.language || navigator.languages?.[0])) || 'en-US'
  const parts = String(locale).split(/[-_]/)
  const country = parts.length >= 2 ? parts[parts.length - 1].toUpperCase() : null
  if (country && /^[A-Z]{2}$/.test(country) && DIAL_BY_COUNTRY[country]) return country
  return null
}

const fromTimezone = () => {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone
    return TZ_COUNTRY[tz] || null
  } catch {
    return null
  }
}

export const getDialCode = (countryCode) => {
  const cc = String(countryCode || 'US').toUpperCase()
  return DIAL_BY_COUNTRY[cc] || '1'
}

export const getStoredRegion = () => {
  try {
    const raw = localStorage.getItem(REGION_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (parsed?.countryCode) return parsed
  } catch {
    /* ignore */
  }
  return null
}

export const persistRegion = (region) => {
  try {
    localStorage.setItem(REGION_KEY, JSON.stringify(region))
  } catch {
    /* ignore */
  }
}

/** Fast sync guess from browser (locale → timezone → US). */
export const guessRegion = () => {
  const countryCode = fromLocale() || fromTimezone() || 'US'
  return {
    countryCode,
    dialCode: getDialCode(countryCode),
    source: 'browser',
  }
}

/**
 * Refine region via public IP geo (worldwide). Falls back to browser guess.
 * Uses ipapi.co (no key); fails soft if blocked.
 */
export const detectRegion = async () => {
  const cached = getStoredRegion()
  if (cached?.countryCode && cached?.dialCode) return cached

  const fallback = guessRegion()

  try {
    const res = await fetch('https://ipapi.co/json/', {
      headers: { Accept: 'application/json' },
    })
    if (res.ok) {
      const data = await res.json()
      const countryCode = String(data.country_code || '').toUpperCase()
      if (countryCode && /^[A-Z]{2}$/.test(countryCode)) {
        const region = {
          countryCode,
          dialCode: getDialCode(countryCode),
          countryName: data.country_name || countryCode,
          source: 'ip',
        }
        persistRegion(region)
        return region
      }
    }
  } catch {
    /* soft fail */
  }

  persistRegion(fallback)
  return fallback
}

/** National mobile digits only — 6 to 15 for worldwide. */
export const validateMobileWorldwide = (mobile) => {
  const digits = String(mobile || '').replace(/\D/g, '')
  return digits.length >= 6 && digits.length <= 15
}

export const normalizeMobile = (mobile) => String(mobile || '').replace(/\D/g, '')
