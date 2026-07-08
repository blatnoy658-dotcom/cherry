import { json, type LoaderFunctionArgs } from '@remix-run/node'
import {
	Links,
	Meta,
	Outlet,
	Scripts,
	ScrollRestoration,
	useLoaderData,
} from '@remix-run/react'
import { useTranslation } from 'react-i18next'
import { useChangeLanguage } from 'remix-i18next/react'
import TopNavigation from '~/components/TopNavigation'
import i18next from '~/i18next.server'

import './tailwind.css'

export async function loader({ request }: LoaderFunctionArgs) {
	const locale = await i18next.getLocale(request)
	return json({ locale })
}

export const handle = { i18n: 'translation' }

export function Layout({ children }: { children: React.ReactNode }) {
	const { i18n } = useTranslation()
	return (
		<html lang={i18n.language}>
			<head>
				<meta charSet="utf-8" />
				<meta
					name="viewport"
					content="width=device-width, initial-scale=1"
				/>
				<title>Cherry</title>
				<Meta />
				<Links />
			</head>
			<body>
				{children}
				<ScrollRestoration />
				<Scripts />
			</body>
		</html>
	)
}

export function links() {
	return [
		{ rel: 'icon', type: 'image/x-icon', href: '/favicon.ico' },
		{
			rel: 'icon',
			type: 'image/png',
			sizes: '16x16',
			href: '/favicon-16x16.png',
		},
		{
			rel: 'icon',
			type: 'image/png',
			sizes: '32x32',
			href: '/favicon-32x32.png',
		},
		{ rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
	]
}

export default function App() {
	const { locale } = useLoaderData<typeof loader>()
	useChangeLanguage(locale)
	return (
		<div className="flex h-screen flex-col">
			<TopNavigation />
			<Outlet />
		</div>
	)
}
