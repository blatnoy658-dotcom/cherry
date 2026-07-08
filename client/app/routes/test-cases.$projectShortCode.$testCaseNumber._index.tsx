import { Link, useOutletContext } from '@remix-run/react'
import { useTranslation } from 'react-i18next'
import { TestCaseOutletContext } from '~/models/types'
import { BackButton } from '~/components/BackButton'
import { DateDisplay } from '~/components/DateDisplay'
import { localizedPropertyOptionValue, localizedPropertyTitle } from '~/utility/propertyText'

export default function TestCaseDetails() {
	const { t, i18n } = useTranslation()
	const { project, testCase, propertyValues } =
		useOutletContext<TestCaseOutletContext>()

	return (
		<div>
			<div className="flex items-center justify-between mb-4">
				<BackButton />
				<Link
					to="edit"
					className="rounded-md bg-sky-600 px-4 py-2 text-sm font-medium text-white hover:bg-sky-700"
				>
					{t('testCase.edit')}
				</Link>
			</div>
			<div className="mb-4">
				<div className="flex items-center gap-4">
					<h2 className="text-2xl font-semibold text-gray-900 flex items-center">
						{testCase.title}
					</h2>
					<span className="text-sm text-gray-500 flex items-center">
						{project.projectShortCode}-{testCase.testCaseNumber}
					</span>
				</div>
			</div>

			<div className="space-y-8">
				<div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
					<div>
						<label className="block text-base font-semibold text-gray-700">
							{t('common.created')}
						</label>
						<DateDisplay
							date={testCase.creationDate}
							className="mt-1 text-sm text-gray-700"
						/>
					</div>

					<div>
						<label className="block text-base font-semibold text-gray-700">
							{t('common.description')}
						</label>
						<div className="mt-1 text-sm text-gray-700">
							{testCase.description || t('testCase.noDescription')}
						</div>
					</div>
				</div>

				<div>
					<h3 className="text-xl font-semibold text-gray-900 mb-2">
						{t('testCase.preconditions')}
					</h3>
					<div className="mt-1 text-sm text-gray-700 whitespace-pre-wrap">
						{testCase.preconditions || t('testCase.noPreconditions')}
					</div>
				</div>

				<div>
					<h3 className="text-xl font-semibold text-gray-900 mb-2">
						{t('testCase.postconditions')}
					</h3>
					<div className="mt-1 text-sm text-gray-700 whitespace-pre-wrap">
						{testCase.postconditions || t('testCase.noPostconditions')}
					</div>
				</div>

				<div>
					<h3 className="text-xl font-semibold text-gray-900 mb-2">
						{t('testCase.expectedResult')}
					</h3>
					<div className="mt-1 text-sm text-gray-700 whitespace-pre-wrap">
						{testCase.expectedResult || t('testCase.noExpectedResult')}
					</div>
				</div>

				<div>
					<h3 className="text-xl font-semibold text-gray-900 mb-2">
						{t('testCase.actualResult')}
					</h3>
					<div className="mt-1 text-sm text-gray-700 whitespace-pre-wrap">
						{testCase.actualResult || t('testCase.noActualResult')}
					</div>
				</div>

				<div>
					<h3 className="text-xl font-semibold text-gray-900 mb-2">
						{t('testCase.properties')}
					</h3>
					<div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
						{propertyValues.map((propertyValue) => (
							<div
								key={
									propertyValue.propertyConfiguration
										.propertyConfigurationID
								}
							>
								<div className="text-sm font-medium text-gray-900">
									{localizedPropertyTitle(
										t,
										i18n.language,
										propertyValue.propertyConfiguration
									)}
								</div>
								<div className="mt-2 text-sm text-gray-700">
									{propertyValue.value
										? localizedPropertyOptionValue(
												t,
												i18n.language,
												propertyValue.propertyConfiguration,
												propertyValue.value
										  )
										: t('property.notSet')}
								</div>
							</div>
						))}
					</div>
				</div>

				<div>
					<h3 className="text-xl font-semibold text-gray-900 mb-2">
						{t('testCase.testInstructions')}
					</h3>
					<div className="mt-1 text-sm text-gray-700 whitespace-pre-wrap">
						{testCase.testInstructions || t('testCase.noTestInstructions')}
					</div>
				</div>
			</div>
		</div>
	)
}
