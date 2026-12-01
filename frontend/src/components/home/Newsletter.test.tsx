import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { createI18n, I18nContext } from '../../i18n/context'
import { mockApi } from '../../test/renderApp'
import { Newsletter } from './Newsletter'

function renderNewsletter(locale: 'en' | 'hy' = 'en') {
  render(
    <I18nContext.Provider value={createI18n(locale)}>
      <Newsletter title="Be first" text="New pieces in small batches." successText="You're on the list!" />
    </I18nContext.Provider>,
  )
}

const input = () => screen.getByLabelText('Email address')
const submit = () => fireEvent.click(screen.getByRole('button', { name: 'Subscribe' }))

describe('Newsletter', () => {
  it('checks the email format before sending', () => {
    const fetchSpy = mockApi({})
    renderNewsletter()
    fireEvent.change(input(), { target: { value: 'anna@example' } })
    submit()
    expect(screen.getByRole('alert')).toHaveTextContent('Please enter a valid email address')
    expect(input()).toHaveAttribute('aria-invalid', 'true')
    expect(fetchSpy).not.toHaveBeenCalled()

    // Typing again clears the message.
    fireEvent.change(input(), { target: { value: 'anna@example.com' } })
    expect(screen.getByRole('alert')).toBeEmptyDOMElement()
  })

  it('saves the email and shows the thank-you message from the admin', async () => {
    const fetchSpy = mockApi({ '/api/subscribe/': { subscribed: true } })
    renderNewsletter()
    fireEvent.change(input(), { target: { value: '  anna@example.com ' } })
    submit()

    expect(await screen.findByRole('status')).toHaveTextContent("You're on the list!")
    expect(screen.queryByLabelText('Email address')).not.toBeInTheDocument()
    const [url, init] = fetchSpy.mock.calls[0]
    expect(String(url)).toBe('/api/subscribe/?lang=en')
    expect(JSON.parse(String(init!.body))).toEqual({ email: 'anna@example.com', language: 'en', website: '' })
  })

  it('says so when saving fails, and keeps the email to try again', async () => {
    mockApi({ '/api/subscribe/': 500 })
    renderNewsletter()
    fireEvent.change(input(), { target: { value: 'anna@example.com' } })
    submit()
    expect(await screen.findByText("We couldn't save your email. Please try again.")).toBeInTheDocument()
    expect(input()).toHaveValue('anna@example.com')
  })

  it('explains the hourly limit', async () => {
    mockApi({ '/api/subscribe/': 429 })
    renderNewsletter()
    fireEvent.change(input(), { target: { value: 'anna@example.com' } })
    submit()
    expect(await screen.findByText('Too many tries. Please try again later.')).toBeInTheDocument()
  })
})
