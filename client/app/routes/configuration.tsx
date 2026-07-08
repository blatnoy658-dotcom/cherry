import { Outlet } from '@remix-run/react'
import { useTranslation } from 'react-i18next'
import Sidebar from '~/components/Sidebar'

export default function ConfigurationLayout() {
	const { t } = useTranslation()

	return (
		<div className="flex h-full">
			<Sidebar
				title={t('nav.configuration')}
				items={[
					{ to: '/configuration/properties', label: t('property.properties') },
				]}
			/>
			<div className="flex-1 overflow-auto p-6">
				<Outlet />
			</div>
		</div>
	)
}
