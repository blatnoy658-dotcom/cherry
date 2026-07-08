import { createCookie } from '@remix-run/node'
import { RemixI18Next } from 'remix-i18next/server'
import i18n from '~/i18n'
import en from '~/locales/en'
import ru from '~/locales/ru'

export const localeCookie = createCookie('lng', {
	path: '/',
	sameSite: 'lax',
	maxAge: 60 * 60 * 24 * 365,
})

export const resources = {
	ru: { translation: ru },
	en: { translation: en },
}

const i18next = new RemixI18Next({
	detection: {
		supportedLanguages: i18n.supportedLngs,
		fallbackLanguage: i18n.fallbackLng,
		cookie: localeCookie,
	},
	i18next: {
		...i18n,
		resources,
	},
})

export default i18next
