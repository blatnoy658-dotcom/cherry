import { Link, useNavigate, useOutletContext } from '@remix-run/react'
import { useTranslation } from 'react-i18next'
import { ProjectTestCasesOutletContext, TestCase } from '~/models/types'
import { Table, type Column } from '~/components/Table'
import { DateDisplay } from '~/components/DateDisplay'
import { localizedPropertyOptionValue } from '~/utility/propertyText'

export default function TestCasesIndex() {
	const { t, i18n } = useTranslation()
	const { project, testCases, properties } =
		useOutletContext<ProjectTestCasesOutletContext>()
	const navigate = useNavigate()

	// Find property configuration IDs for priority and type
	const priorityConfig = properties.find(
		(p) => p.title.toLowerCase() === 'priority'
	)
	const typeConfig = properties.find((p) => p.title.toLowerCase() === 'type')

	const columns: Column<TestCase>[] = [
		{
			header: t('testCase.id'),
			key: 'testCaseNumber',
			render: (testCase) =>
				`${project.projectShortCode}-${testCase.testCaseNumber}`,
		},
		{
			header: t('common.title'),
			key: 'title',
			render: (testCase) => testCase.title,
		},
		{
			header: t('testCase.priority'),
			key: 'priority',
			render: (testCase) => {
				const value = priorityConfig
					? testCase.propertyValues[priorityConfig.propertyConfigurationID]
					: undefined
				return value && priorityConfig
					? localizedPropertyOptionValue(t, i18n.language, priorityConfig, value)
					: '-'
			},
		},
		{
			header: t('testCase.type'),
			key: 'type',
			render: (testCase) => {
				const value = typeConfig
					? testCase.propertyValues[typeConfig.propertyConfigurationID]
					: undefined
				return value && typeConfig
					? localizedPropertyOptionValue(t, i18n.language, typeConfig, value)
					: '-'
			},
		},
		{
			header: t('common.created'),
			key: 'creationDate',
			render: (testCase) => <DateDisplay date={testCase.creationDate} />,
		},
	]

	return (
		<div>
			<div className="mb-6 flex items-center justify-between">
				<h2 className="text-2xl font-semibold text-gray-900">
					{t('nav.testCases')}
				</h2>
				<Link
					to="new"
					className="rounded-md bg-sky-600 px-4 py-2 text-sm font-medium text-white hover:bg-sky-700"
				>
					{t('testCase.new')}
				</Link>
			</div>

			<Table
				tableRows={testCases.map((testCase) => ({
					id: testCase.testCaseID,
					data: testCase,
				}))}
				columns={columns}
				onRowClick={(testCase) =>
					navigate(testCase.testCaseNumber.toString())
				}
			/>
		</div>
	)
}
