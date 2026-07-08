import { type ActionFunctionArgs, redirect } from '@remix-run/node'
import {
	useNavigate,
	useSubmit,
	useOutletContext,
	useFetcher,
	Link,
} from '@remix-run/react'
import { useTranslation } from 'react-i18next'
import { Route, APIRoute } from '~/utility/Routes'
import { ProjectTestCaseRunsOutletContext, TestRunStatus } from '~/models/types'
import type { UpdateTestRun } from '~/models/types'
import { ActionMenu, type ActionMenuItem } from '~/components/ActionMenu'
import { TestRunStatusBadge } from '~/components/TestRunStatusBadge'
import { TestCaseRunStatusBadge } from '~/components/TestCaseRunStatusBadge'
import { Table, type Column } from '~/components/Table'
import type { TestCaseRun } from '~/models/types'
import { Tools } from '~/utility/Tools'
import { BackButton } from '~/components/BackButton'
import { DateDisplay } from '../components/DateDisplay'
import { APIClient } from '../utility/APIClient'
import { useState } from 'react'
import { ExportModal } from '~/components/ExportModal'

export async function action({ request, params }: ActionFunctionArgs) {
	const projectShortCode = params.projectShortCode
	if (!projectShortCode) {
		throw new Response('Project short code is required', { status: 400 })
	}

	const requestJSON = await request.json()

	if (requestJSON.intent === 'update') {
		const { testRunUpdate, testRunID } = requestJSON
		await APIClient.put<void>(APIRoute.testRun(testRunID), {
			body: testRunUpdate,
		})

		return redirect(Route.viewProjectTestRuns(projectShortCode))
	} else if (requestJSON.intent === 'delete') {
		const { testRunID } = requestJSON
		await APIClient.delete<void>(APIRoute.testRun(testRunID))

		return redirect(Route.viewProjectTestRuns(projectShortCode))
	} else {
		throw new Response('Invalid request', { status: 400 })
	}
}

export default function TestRunDetails() {
	const { t } = useTranslation()
	const [showExportModal, setShowExportModal] = useState(false)
	const { project, testRun, testCaseRuns } =
		useOutletContext<ProjectTestCaseRunsOutletContext>()

	const navigate = useNavigate()
	const submit = useSubmit()

	const menuItems: ActionMenuItem[] = (() => {
		const deleteItem: ActionMenuItem = {
			label: t('testRun.deleteAction'),
			action: () => {
				if (window.confirm(t('testRun.deleteConfirm'))) {
					submit(
						{ intent: 'delete', testRunID: testRun.testRunID },
						{
							method: 'POST',
							encType: 'application/json',
						}
					)
				}
			},
			variant: 'danger',
		}

		const editItem: ActionMenuItem = {
			label: t('testRun.edit'),
			action: () => {
				navigate('edit')
			},
		}

		const exportItem: ActionMenuItem = {
			label: t('export.title'),
			action: () => setShowExportModal(true),
		}

		switch (testRun.status) {
			case TestRunStatus.pending:
			case TestRunStatus.inProgress:
				return [
					{
						label: t('testRun.abortAction'),
						action: () => {
							const testRunUpdate: UpdateTestRun = {
								title: testRun.title,
								description: testRun.description,
								status: TestRunStatus.abort,
							}

							submit(
								{
									intent: 'update',
									testRunUpdate,
									testRunID: testRun.testRunID,
								},
								{
									method: 'POST',
									encType: 'application/json',
								}
							)
						},
					},
					editItem,
					exportItem,
					deleteItem,
				]
			case TestRunStatus.abort:
				return [
					{
						label: t('testRun.resumeAction'),
						action: () => {
							const testRunUpdate: UpdateTestRun = {
								title: testRun.title,
								description: testRun.description,
								status: TestRunStatus.pending,
							}

							submit(
								{
									intent: 'update',
									testRunUpdate,
									testRunID: testRun.testRunID,
								},
								{
									method: 'POST',
									encType: 'application/json',
								}
							)
						},
					},
					editItem,
					exportItem,
					deleteItem,
				]
			case TestRunStatus.complete:
				return [editItem, exportItem, deleteItem]
			default:
				return [editItem, exportItem, deleteItem]
		}
	})()

	const columns: Column<TestCaseRun>[] = [
		{
			header: t('testCase.id'),
			key: 'id',
			render: (testCaseRun) =>
				Tools.testCaseDisplayCode(project, testCaseRun.testCase),
		},
		{
			header: t('common.title'),
			key: 'title',
			render: (testCaseRun) => testCaseRun.title,
		},
		{
			header: t('common.status'),
			key: 'status',
			render: (testCaseRun) => (
				<TestCaseRunStatusBadge status={testCaseRun.status} />
			),
		},
		{
			header: t('common.created'),
			key: 'created',
			render: (testCaseRun) => (
				<DateDisplay date={testCaseRun.creationDate} />
			),
		},
	]

	return (
		<div>
			<div className="flex items-center justify-between mb-4">
				<BackButton />
			</div>
			<div className="mb-6 flex justify-between items-start">
				<div>
					<h1 className="text-2xl font-semibold text-gray-900">
						{testRun.title}
					</h1>
					<div className="mt-4 grid grid-cols-2 gap-4">
						<div>
							<h3 className="text-lg font-medium text-gray-900 mb-1">
								{t('common.status')}
							</h3>
							<TestRunStatusBadge status={testRun.status} />
						</div>
						<div>
							<h3 className="text-lg font-medium text-gray-900 mb-1">
								{t('common.description')}
							</h3>
							<p className="text-gray-700 mb-4">
								{testRun.description || t('testCase.noDescription')}
							</p>
						</div>
					</div>
				</div>
				<ActionMenu items={menuItems} label={t('testRun.settingsLabel')} />
			</div>

			<h3 className="text-lg font-medium text-gray-900 mb-4">
				{t('nav.testCases')}
			</h3>
			<Table
				tableRows={testCaseRuns.map((testCaseRun) => ({
					id: testCaseRun.testCaseRunID,
					data: testCaseRun,
				}))}
				columns={columns}
				onRowClick={(testCaseRun) =>
					navigate(testCaseRun.testCase.testCaseNumber.toString())
				}
			/>
			<ExportModal
				isOpen={showExportModal}
				onClose={() => setShowExportModal(false)}
			/>
		</div>
	)
}
