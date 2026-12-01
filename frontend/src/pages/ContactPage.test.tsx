import { fireEvent, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { makeContent } from '../test/fixtures'
import { mockApi, renderApp } from '../test/renderApp'

const FILLED = {
  contact_title: 'Get in touch',
  contact_text: 'Questions about a candle?\n\nWe reply within a day.',
  contact_email: 'hello@example.com',
  contact_phone: '+374 91 234567',
  instagram_handle: '@hugcrafts',
  facebook_url: 'https://www.facebook.com/hugcrafts/',
}

describe('Contact page', () => {
  it('shows the email, phone and social links from the admin', async () => {
    mockApi({ '/api/site/': makeContent(FILLED) })
    renderApp('/contact')

    expect(await screen.findByRole('heading', { level: 1, name: 'Get in touch' })).toBeInTheDocument()
    expect(screen.getByText('We reply within a day.')).toBeInTheDocument()
    const main = screen.getByRole('main')
    expect(within(main).getByRole('link', { name: /hello@example\.com/ })).toHaveAttribute('href', 'mailto:hello@example.com')
    expect(within(main).getByRole('link', { name: /\+374 91 234567/ })).toHaveAttribute('href', 'tel:+37491234567')
    const instagram = within(main).getByRole('link', { name: /@hugcrafts/ })
    expect(instagram).toHaveAttribute('href', 'https://www.instagram.com/hugcrafts/')
    expect(instagram).toHaveAttribute('target', '_blank')
    expect(within(main).getByRole('link', { name: /facebook\.com\/hugcrafts/ })).toHaveAttribute(
      'href',
      'https://www.facebook.com/hugcrafts/',
    )
  })

  it('hides what is not filled in, and says so when nothing is', async () => {
    mockApi({ '/api/site/': makeContent({ ...FILLED, contact_phone: '', facebook_url: '' }) })
    const { unmount } = renderApp('/contact')
    const main = await screen.findByRole('main')
    await within(main).findByRole('link', { name: /hello@example\.com/ })
    expect(within(main).queryByText('Phone')).not.toBeInTheDocument()
    expect(within(main).queryByText('Facebook')).not.toBeInTheDocument()
    unmount()

    mockApi({ '/api/site/': makeContent() })
    renderApp('/contact')
    expect(await screen.findByText('Our contact details are coming soon.')).toBeInTheDocument()
  })

  it('opens from the Contact link in the main menu', async () => {
    mockApi({ '/api/site/': makeContent(FILLED) })
    renderApp('/candle-care')
    const menu = await screen.findByRole('navigation', { name: 'Main' })
    const link = within(menu).getByRole('link', { name: 'Contact' })
    expect(link).toHaveAttribute('href', '/en/contact')
    fireEvent.click(link)
    expect(await screen.findByRole('heading', { level: 1, name: 'Get in touch' })).toBeInTheDocument()
  })
})
