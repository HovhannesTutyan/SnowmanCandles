import { Fragment, type ReactNode } from 'react'

import { FacebookIcon, InstagramIcon, MailIcon, PhoneIcon } from '../components/icons'
import { PageHead } from '../components/layout/PageHead'
import { useSite } from '../context/site'
import { useI18n } from '../i18n/context'
import basketStyles from './BasketPage.module.css'
import styles from './ContactPage.module.css'

interface Channel {
  key: string
  icon: ReactNode
  label: string
  value: string
  action: string
  href: string
  external?: boolean
}

/** "https://www.facebook.com/hugcrafts/" -> "facebook.com/hugcrafts", for the card. */
function shortFacebook(url: string) {
  return url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')
}

/** Lets a long address wrap after a "/" (facebook.com/<wbr>hugcrafts), not mid-word. */
function breakAfterSlashes(value: string) {
  return value.split('/').map((part, index, parts) => (
    <Fragment key={index}>
      {part}
      {index < parts.length - 1 && (
        <>
          /<wbr />
        </>
      )}
    </Fragment>
  ))
}

/** /contact: email, phone and social links from the admin (Home → Site content → Contact page). */
export function ContactPage() {
  const { content } = useSite()
  const { t } = useI18n()
  const handle = content.instagram_handle.replace(/^@/, '').trim()
  const paragraphs = content.contact_text.split(/\n\s*\n/).filter((p) => p.trim())

  const channels: Channel[] = []
  if (content.contact_email) {
    channels.push({
      key: 'email', icon: <MailIcon />, label: t.contact.email, value: content.contact_email,
      action: t.contact.writeUs, href: `mailto:${content.contact_email}`,
    })
  }
  if (content.contact_phone) {
    channels.push({
      key: 'phone', icon: <PhoneIcon />, label: t.contact.phone, value: content.contact_phone,
      action: t.contact.callUs, href: `tel:${content.contact_phone.replace(/[^\d+]/g, '')}`,
    })
  }
  if (handle) {
    channels.push({
      key: 'instagram', icon: <InstagramIcon />, label: t.contact.instagram, value: `@${handle}`,
      action: t.contact.followUs, href: `https://www.instagram.com/${handle}/`, external: true,
    })
  }
  if (content.facebook_url) {
    channels.push({
      key: 'facebook', icon: <FacebookIcon />, label: t.contact.facebook,
      value: shortFacebook(content.facebook_url), action: t.contact.messageUs,
      href: content.facebook_url, external: true,
    })
  }

  return (
    <div className={basketStyles.page}>
      <PageHead title={`${t.contact.pageTitle} — ${content.studio_name}`} description={t.contact.description} />
      <div className={`${basketStyles.inner} ${styles.inner}`}>
        <header className={styles.head}>
          <h1 className={basketStyles.title}>{content.contact_title}</h1>
          {paragraphs.map((paragraph) => (
            <p key={paragraph} className={styles.intro}>{paragraph}</p>
          ))}
        </header>

        {channels.length > 0 ? (
          <ul className={styles.channels}>
            {channels.map((channel) => (
              <li key={channel.key}>
                <a
                  className={`${styles.channel} lift`}
                  href={channel.href}
                  {...(channel.external && { target: '_blank', rel: 'noopener noreferrer' })}
                >
                  <span className={`${styles.icon} ${styles[channel.key]}`}>{channel.icon}</span>
                  <span className={styles.label}>{channel.label}</span>
                  <span className={styles.value}>{breakAfterSlashes(channel.value)}</span>
                  <span className={styles.action}>
                    {channel.action} →
                    {channel.external && <span className="visually-hidden"> {t.contact.opensNewTab}</span>}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <p className={`${basketStyles.card} ${styles.empty}`}>{t.contact.empty}</p>
        )}
      </div>
    </div>
  )
}
