import { useOutletContext } from '@remix-run/react'
import { Link } from '@remix-run/react'
import { useTranslation } from 'react-i18next'
import {
	PropertyConfiguration,
	PropertyConfigurationOutletContext,
} from '~/models/types'
import { Table, type Column } from '~/components/Table'
import { useNavigate } from '@remix-run/react'
import { localizedPropertyOptionValue, localizedPropertyTitle } from '~/utility/propertyText'

export default function ConfigurationProperties() {
	const { t, i18n } = useTranslation()
	const { properties } = useOutletContext<PropertyConfigurationOutletContext>()
	const navigate = useNavigate()

	const columns: Column<PropertyConfiguration>[] = [
		{
			header: t('common.title'),
			key: 'title',
			render: (property) => localizedPropertyTitle(t, i18n.language, property),
		},
		{
			header: t('testCase.type'),
			key: 'propertyType',
			render: (property) => t(`property.type.${property.propertyType}`),
		},
		{
			header: t('property.defaultValue'),
			key: 'defaultValue',
			render: (property) => (
				<span className="text-gray-500">
					{property.defaultValue
						? localizedPropertyOptionValue(
								t,
								i18n.language,
								property,
								property.defaultValue
						  )
						: '-'}
				</span>
			),
		},
		{
			header: t('property.sourceLabel'),
			key: 'source',
			render: (property) => t(`property.source.${property.source}`),
		},
	]

	return (
		<div>
			<div className="mb-6 flex items-center justify-between">
				<h2 className="text-2xl font-semibold text-gray-900">
					{t('property.properties')}
				</h2>
				<Link
					to="new"
					className="rounded-md bg-sky-600 px-4 py-2 text-sm font-medium text-white hover:bg-sky-700"
				>
					{t('property.new')}
				</Link>
			</div>

			<Table
				tableRows={properties.map((property) => ({
					id: property.propertyConfigurationID,
					data: property,
				}))}
				columns={columns}
				onRowClick={(property) =>
					navigate(property.propertyConfigurationID.toString())
				}
			/>
		</div>
	)
}
