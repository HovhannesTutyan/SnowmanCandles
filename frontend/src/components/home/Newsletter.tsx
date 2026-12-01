import { useId, useState, type FormEvent } from 'react'

import { ApiError, subscribe } from '../../api/client'
import { useI18n } from '../../i18n/context'
import styles from './Newsletter.module.css'

interface NewsletterProps {
  title: string
  text: string
  /** Shown after subscribing (edited in the admin). */
  successText: string
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

type Status = 'idle' | 'sending' | 'done'

/** "Be first to see new pieces": saves the email to the admin's Subscriptions list. */
export function Newsletter({ title, text, successText }: NewsletterProps) {
  const { t, locale } = useI18n()
  const [email, setEmail] = useState('')
  const [honeypot, setHoneypot] = useState('')
  const [status, setStatus] = useState<Status>('idle')
  const [error, setError] = useState('')
  const inputId = useId()

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const value = email.trim()
    if (!EMAIL.test(value)) {
      setError(t.home.invalidEmail)
      return
    }
    setError('')
    setStatus('sending')
    try {
      await subscribe({ email: value, language: locale, website: honeypot }, locale)
      setStatus('done')
    } catch (failure) {
      setStatus('idle')
      if (failure instanceof ApiError && failure.status === 400) setError(t.home.invalidEmail)
      else if (failure instanceof ApiError && failure.status === 429) setError(t.home.tooManyTries)
      else setError(t.home.subscribeFailed)
    }
  }

  return (
    <section className={`${styles.section} reveal`} aria-labelledby={`${inputId}-title`}>
      <div className={styles.inner}>
        <h2 id={`${inputId}-title`} className={styles.title}>{title}</h2>
        <p className={styles.text}>{text}</p>
        {status === 'done' ? (
          <p className={styles.success} role="status">
            <span className={styles.check} aria-hidden="true">✓</span>
            {successText}
          </p>
        ) : (
          <form className={styles.form} onSubmit={handleSubmit} noValidate>
            <label htmlFor={inputId} className="visually-hidden">{t.home.emailLabel}</label>
            <input
              id={inputId}
              className={`${styles.input} ${error ? styles.inputError : ''}`}
              type="email"
              name="email"
              placeholder={t.home.emailPlaceholder}
              autoComplete="email"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value)
                if (error) setError('')
              }}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? `${inputId}-error` : undefined}
            />
            {/* Left empty by people (hidden); bots tend to fill it in. */}
            <div className={styles.honeypot} aria-hidden="true">
              <label htmlFor={`${inputId}-website`}>Website</label>
              <input id={`${inputId}-website`} name="website" tabIndex={-1} autoComplete="off"
                value={honeypot} onChange={(event) => setHoneypot(event.target.value)} />
            </div>
            <button type="submit" className={styles.button} disabled={status === 'sending'}>
              {status === 'sending' ? t.home.subscribing : t.home.subscribe}
            </button>
          </form>
        )}
        <p id={`${inputId}-error`} className={styles.error} role="alert">
          {status !== 'done' ? error : ''}
        </p>
      </div>
    </section>
  )
}
