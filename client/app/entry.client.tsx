/**
 * By default, Remix will handle hydrating your app on the client for you.
 * You are free to delete this file if you'd like to, but if you ever want it revealed again, you can run `npx remix reveal` ✨
 * For more information, see https://remix.run/file-conventions/entry.client
 */

import { RemixBrowser } from '@remix-run/react'
import i18next from 'i18next'
import { startTransition, StrictMode } from 'react'
import { hydrateRoot } from 'react-dom/client'
import { I18nextProvider, initReactI18next } from 'react-i18next'
import { getInitialNamespaces } from 'remix-i18next/client'
import i18n from '~/i18n'
import en from '~/locales/en'
import ru from '~/locales/ru'

async function hydrate() {
	await i18next.use(initReactI18next).init({
		...i18n,
		lng: document.documentElement.lang,
		ns: getInitialNamespaces(),
		resources: {
			ru: { translation: ru },
			en: { translation: en },
		},
	})

	startTransition(() => {
		hydrateRoot(
			document,
			<I18nextProvider i18n={i18next}>
				<StrictMode>
					<RemixBrowser />
				</StrictMode>
			</I18nextProvider>
		)
	})
}

hydrate().catch((error) => console.error(error))
