import styles from './Invoice.module.css'
import { SELLER, PRODUCT, formatInvoiceDate, splitTax, formatAmount } from '../data/invoice'

export default function Invoice({ invoice }) {
  const currencyCode = invoice.currencyCode || null
  const { amount, tax, total } = splitTax(invoice.price)

  return (
    <div className={styles.invoice}>
      <div className={styles.heading}>Customer Invoice</div>

      <div className={styles.split}>
        <div className={styles.cell}>
          <p className={styles.label}>From :-</p>
          <p className={styles.seller}>{SELLER.name}</p>
          <p className={styles.address}>
            {SELLER.address.map(line => <span key={line}>{line}</span>)}
            <span>GST: {SELLER.gst}</span>
          </p>
        </div>
        <div className={`${styles.cell} ${styles.side}`}>
          <dl className={styles.pairs}>
            <dt>Date</dt><dd>{formatInvoiceDate(invoice.createdAt)}</dd>
            <dt>Invoice No</dt><dd className={styles.strong}>{invoice.invoiceNo}</dd>
            {currencyCode ? <><dt>Currency</dt><dd>{currencyCode}</dd></> : null}
          </dl>
        </div>
      </div>

      <dl className={styles.rows}>
        <div><dt>Description</dt><dd>{PRODUCT.description}</dd></div>
        <div><dt>Product Name</dt><dd>{PRODUCT.name}</dd></div>
        <div><dt>Plan</dt><dd>{invoice.packType || invoice.plan}</dd></div>
        <div><dt>SAC Code</dt><dd>{PRODUCT.sacCode}</dd></div>
      </dl>

      <div className={styles.split}>
        <div className={styles.cell}>
          <dl className={styles.pairs}>
            <dt>Customer Mobile No</dt>
            <dd>{invoice.dialCode ? `+${invoice.dialCode} ` : ''}{invoice.mobile}</dd>
            <dt>Name</dt><dd>{invoice.name}</dd>
            <dt>Email Id</dt><dd>{invoice.email}</dd>
            {invoice.countryCode ? <><dt>Country</dt><dd>{invoice.countryCode}</dd></> : null}
          </dl>
        </div>
        <div className={`${styles.cell} ${styles.side}`}>
          <dl className={styles.pairs}>
            <dt>Amount</dt><dd>{formatAmount(amount, currencyCode)}</dd>
            <dt>Tax 5%</dt><dd>{formatAmount(tax, currencyCode)}</dd>
            <dt>Tax Value</dt><dd>{formatAmount(tax, currencyCode)}</dd>
          </dl>
        </div>
      </div>

      <div className={`${styles.split} ${styles.totalRow}`}>
        <div className={styles.cell} />
        <div className={`${styles.cell} ${styles.side}`}>
          <dl className={styles.pairs}>
            <dt className={styles.strong}>Total Amount</dt>
            <dd className={styles.strong}>{formatAmount(total, currencyCode)}</dd>
          </dl>
        </div>
      </div>

      <div className={styles.footer}>This is a computer generated invoice that does not need any signatures.</div>
    </div>
  )
}
