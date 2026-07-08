import { Link, useFetcher, useLocation } from '@remix-run/react'
import { useTranslation } from 'react-i18next'
import { Route } from '~/utility/Routes'

const languages = [
	{ code: 'ru', label: 'RU' },
	{ code: 'en', label: 'EN' },
]

export default function TopNavigation() {
	const { t, i18n } = useTranslation()
	const fetcher = useFetcher()
	const location = useLocation()
	const redirectTo = location.pathname + location.search

	return (
		<div className="border-b border-gray-200 bg-white">
			<div className="flex h-14 items-center justify-between px-4">
				<div className="flex items-center">
					<h1 className="text-xl font-semibold text-gray-900">Cherry</h1>
					<nav className="ml-8 flex space-x-4">
						<Link
							to="/"
							className="text-sm font-medium text-gray-700 hover:text-sky-600"
						>
							{t('nav.projects')}
						</Link>
						<Link
							to={Route.viewProperties}
							className="text-sm font-medium text-gray-700 hover:text-sky-600"
						>
							{t('nav.configuration')}
						</Link>
					</nav>
				</div>
				<div className="flex items-center space-x-1">
					{languages.map((language) => (
						<button
							key={language.code}
							aria-pressed={i18n.language === language.code}
							onClick={() =>
								fetcher.submit(
									{ lng: language.code, redirectTo },
									{ method: 'post', action: '/change-language' }
								)
							}
							className={
								i18n.language === language.code
									? 'rounded px-2 py-1 text-sm font-semibold text-sky-600'
									: 'rounded px-2 py-1 text-sm font-medium text-gray-500 hover:text-gray-900'
							}
						>
							{language.label}
						</button>
					))}
				</div>
			</div>
		</div>
	)
}
