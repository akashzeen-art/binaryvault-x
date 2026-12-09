export const vpnPlans = [
  { id: 'monthly', name: 'Monthly', price: 299, period: 'mo' },
  { id: 'annual', name: 'Annual', price: 199, period: 'mo', badge: 'bestValue', popular: true },
  { id: 'twoYear', name: '2-Year', price: 149, period: 'mo', badge: 'save50' },
]

export const formatVpnPrice = n => `₹${n.toLocaleString('en-IN')}`
