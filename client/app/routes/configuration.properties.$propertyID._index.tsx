import { Link, useOutletContext } from '@remix-run/react'
import { useTranslation } from 'react-i18next'
import { PropertyConfigurationDetailsOutletContext } from '~/models/types'
import { BackButton } from '~/components/BackButton'
import { DateDisplay } from '~/components/DateDisplay'
import { localizedPropertyOptionValue, localizedPropertyTitle } from '~/utility/propertyText'

export default function PropertyDetailsIndex() {
	const { t, i18n } = useTranslation()
	const { property } =
		useOutletContext<PropertyConfigurationDetailsOutletContext>()

	return (
		<div>
			<div className="flex items-center justify-between mb-4">
				<BackButton />
				<Link
					to="edit"
					className="rounded-md bg-sky-600 px-4 py-2 text-sm font-medium text-white hover:bg-sky-700"
				>
					{t('property.edit')}
				</Link>
			</div>

			<div>
				<h2 className="text-2xl font-semibold text-gray-900 mb-6">
					{localizedPropertyTitle(t, i18n.language, property)}
				</h2>

				<dl className="grid grid-cols-1 gap-6 sm:grid-cols-2">
					<div>
						<dt className="text-sm font-medium text-gray-500">
							{t('property.propertyTypeLabel')}
						</dt>
						<dd className="mt-1 text-sm text-gray-900">
							{t(`property.type.${property.propertyType}`)}
						</dd>
					</div>

					<div>
						<dt className="text-sm font-medium text-gray-500">
							{t('property.sourceLabel')}
						</dt>
						<dd className="mt-1 text-sm text-gray-900">
							{t(`property.source.${property.source}`)}
						</dd>
					</div>

					<div>
						<dt className="text-sm font-medium text-gray-500">
							{t('property.required')}
						</dt>
						<dd className="mt-1 text-sm text-gray-900">
							{property.isRequired ? t('property.yes') : t('property.no')}
						</dd>
					</div>

					<div>
						<dt className="text-sm font-medium text-gray-500">
							{t('property.defaultValue')}
						</dt>
						<dd className="mt-1 text-sm text-gray-900">
							{property.defaultValue
								? localizedPropertyOptionValue(
										t,
										i18n.language,
										property,
										property.defaultValue
								  )
								: '-'}
						</dd>
					</div>

					{property.selectOptions && (
						<div className="sm:col-span-2">
							<dt className="text-sm font-medium text-gray-500">
								{t('property.selectOptionsLabel')}
							</dt>
							<dd className="mt-1 text-sm text-gray-900">
								{property.selectOptions
									.map((option) =>
										localizedPropertyOptionValue(t, i18n.language, property, option)
									)
									.join(', ')}
							</dd>
						</div>
					)}

					<div className="sm:col-span-2">
						<dt className="text-sm font-medium text-gray-500">
							{t('common.created')}
						</dt>
						<dd className="mt-1 text-sm text-gray-900">
							<DateDisplay date={property.creationDate} />
						</dd>
					</div>
				</dl>
			</div>
		</div>
	)
}
