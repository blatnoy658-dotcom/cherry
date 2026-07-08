import { Outlet, useOutletContext } from '@remix-run/react'
import { useParams } from '@remix-run/react'
import { useTranslation } from 'react-i18next'
import {
	PropertyConfigurationDetailsOutletContext,
	PropertyConfigurationOutletContext,
} from '~/models/types'

export default function PropertyDetailsIndex() {
	const { t } = useTranslation()
	const { propertyID } = useParams()
	if (!propertyID) {
		return <div>{t('property.idNotFound')}</div>
	}

	const { properties } = useOutletContext<PropertyConfigurationOutletContext>()
	const property = properties.find(
		(property) => property.propertyConfigurationID === propertyID
	)
	if (!property) {
		return <div>{t('property.notFound')}</div>
	}

	const outletContext: PropertyConfigurationDetailsOutletContext = {
		property,
	}

	return <Outlet context={outletContext} />
}
