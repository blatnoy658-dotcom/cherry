import { type ActionFunctionArgs } from '@remix-run/node'
import {
	Link,
	redirect,
	redirectDocument,
	useActionData,
	useFetcher,
	useOutletContext,
	useParams,
} from '@remix-run/react'
import { APIRoute, Route } from '~/utility/Routes'
import {
	ProjectTestCaseRunsOutletContext,
	TestCaseRunStatus,
	ErrorResponse,
	FetchResponse,
	TestCaseRun,
} from '~/models/types'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Tools } from '~/utility/Tools'
import { BackButton } from '~/components/BackButton'
import { APIClient } from '../utility/APIClient'
import { ErrorMessage } from '../components/ErrorMessage'

interface UpdateTestCaseRun extends Record<string, any> {
	status: TestCaseRunStatus
	notes?: string
	actualResult?: string
}

export async function action({ request, params }: ActionFunctionArgs) {
	try {
		const projectShortCode = params.projectShortCode
		const testRunNumber = Number(params.testRunNumber)
		if (!projectShortCode || !testRunNumber) {
			throw new Error('Invalid project short code or test run number')
		}

		const { testCaseRunID, testCaseRunUpdate } = await request.json()
		await APIClient.put<void>(APIRoute.testCaseRun(testCaseRunID), {
			body: testCaseRunUpdate,
		})

		const nextTestCaseRun = await APIClient.get<
			FetchResponse<TestCaseRun | undefined>
		>(APIRoute.nextTestCaseRun(testCaseRunID))
		if (nextTestCaseRun.data) {
			return redirectDocument(
				Route.viewTestCaseRun(
					projectShortCode,
					testRunNumber,
					nextTestCaseRun.data.testCase.testCaseNumber
				)
			)
		} else {
			return redirect(Route.viewTestRun(projectShortCode, testRunNumber))
		}
	} catch (error) {
		return Response.json(Tools.mapErrorToResponse(error), {
			status: 400,
		})
	}
}

export default function TestCaseRunDetails() {
	const { t } = useTranslation()
	const params = useParams()
	const testCaseNumber = Number(params.testCaseNumber)
	if (!testCaseNumber) {
		return <p>{t('testCase.numberNotFound')}</p>
	}

	const { project, testCaseRuns } =
		useOutletContext<ProjectTestCaseRunsOutletContext>()
	const testCaseRun = testCaseRuns.find(
		(run) => run.testCase.testCaseNumber === testCaseNumber
	)
	if (!testCaseRun) {
		return <p>{t('testRun.testCaseRunNotFound')}</p>
	}

	const actionData = useActionData<ErrorResponse>()

	const fetcher = useFetcher()
	const [selectedStatus, setSelectedStatus] = useState<TestCaseRunStatus>(
		testCaseRun.status
	)

	const handleSave = () => {
		const form = document.getElementById('testCaseForm') as HTMLFormElement
		const formData = new FormData(form)
		const notes = formData.get('notes') as string
		const actualResult = formData.get('actualResult') as string

		const testCaseRunUpdate: UpdateTestCaseRun = {
			status: selectedStatus,
			notes,
			actualResult,
		}

		fetcher.submit(
			{
				testCaseRunID: testCaseRun.testCaseRunID,
				testCaseRunUpdate,
			},
			{
				method: 'post',
				encType: 'application/json',
			}
		)
	}

	return (
		<div className="space-y-6">
			<BackButton />

			<div>
				<div className="flex items-center gap-4">
					<h1 className="text-2xl font-semibold text-gray-900">
						{testCaseRun.title}
					</h1>
					<Link
						to={Route.viewTestCase(
							project.projectShortCode,
							testCaseRun.testCase.testCaseNumber
						)}
						className="text-sm text-gray-600 hover:text-gray-900 hover:underline"
					>
						{t('testRun.view')}{' '}
						{Tools.testCaseDisplayCode(project, testCaseRun.testCase)}
					</Link>
				</div>
				<p className="mt-2 text-gray-600">
					{t('testRun.testCaseRunDetails')}
				</p>
			</div>

			{actionData && <ErrorMessage message={actionData.message} />}

			<div className="space-y-8">
				<section className="mt-6">
					<div className="flex justify-between items-center mb-4">
						<h2 className="text-xl font-semibold text-gray-900">
							{t('common.status')}
						</h2>
					</div>
					<div className="flex gap-3">
						<button
							type="button"
							onClick={() => setSelectedStatus(TestCaseRunStatus.pass)}
							className={`px-4 py-2 text-sm font-medium rounded-md ${
								selectedStatus === TestCaseRunStatus.pass
									? 'bg-green-100 text-green-800 ring-1 ring-green-600'
									: 'bg-gray-50 text-gray-700 hover:bg-green-50 hover:text-green-700'
							}`}
						>
							{t(`testCaseRun.status.${TestCaseRunStatus.pass}`)}
						</button>
						<button
							type="button"
							onClick={() => setSelectedStatus(TestCaseRunStatus.fail)}
							className={`px-4 py-2 text-sm font-medium rounded-md ${
								selectedStatus === TestCaseRunStatus.fail
									? 'bg-red-100 text-red-800 ring-1 ring-red-600'
									: 'bg-gray-50 text-gray-700 hover:bg-red-50 hover:text-red-700'
							}`}
						>
							{t(`testCaseRun.status.${TestCaseRunStatus.fail}`)}
						</button>
						<button
							type="button"
							onClick={() => setSelectedStatus(TestCaseRunStatus.skip)}
							className={`px-4 py-2 text-sm font-medium rounded-md ${
								selectedStatus === TestCaseRunStatus.skip
									? 'bg-yellow-100 text-yellow-800 ring-1 ring-yellow-600'
									: 'bg-gray-50 text-gray-700 hover:bg-yellow-50 hover:text-yellow-700'
							}`}
						>
							{t(`testCaseRun.status.${TestCaseRunStatus.skip}`)}
						</button>
					</div>
				</section>

				<section>
					<h2 className="text-xl font-semibold text-gray-900 mb-4">
						{t('testRun.details')}
					</h2>
					<dl className="grid grid-cols-1 gap-x-4 gap-y-6 sm:grid-cols-2">
						<div>
							<dt className="text-sm font-medium text-gray-500">
								{t('testRun.testCaseNumber')}
							</dt>
							<dd className="mt-1 text-sm text-gray-900">
								{testCaseRun.testCase.testCaseNumber}
							</dd>
						</div>
						<div>
							<dt className="text-sm font-medium text-gray-500">
								{t('common.created')}
							</dt>
							<dd className="mt-1 text-sm text-gray-900">
								{new Date(testCaseRun.creationDate).toLocaleString()}
							</dd>
						</div>
					</dl>
				</section>

				{testCaseRun.testCase.description && (
					<section>
						<h2 className="text-xl font-semibold text-gray-900 mb-4">
							{t('common.description')}
						</h2>
						<div className="prose prose-sm max-w-none">
							{testCaseRun.testCase.description}
						</div>
					</section>
				)}

				{testCaseRun.testCase.preconditions && (
					<section>
						<h2 className="text-xl font-semibold text-gray-900 mb-4">
							{t('testCase.preconditions')}
						</h2>
						<div className="prose prose-sm max-w-none whitespace-pre-wrap">
							{testCaseRun.testCase.preconditions}
						</div>
					</section>
				)}

				{testCaseRun.testCase.postconditions && (
					<section>
						<h2 className="text-xl font-semibold text-gray-900 mb-4">
							{t('testCase.postconditions')}
						</h2>
						<div className="prose prose-sm max-w-none whitespace-pre-wrap">
							{testCaseRun.testCase.postconditions}
						</div>
					</section>
				)}

				{testCaseRun.testCase.expectedResult && (
					<section>
						<h2 className="text-xl font-semibold text-gray-900 mb-4">
							{t('testCase.expectedResult')}
						</h2>
						<div className="prose prose-sm max-w-none whitespace-pre-wrap">
							{testCaseRun.testCase.expectedResult}
						</div>
					</section>
				)}

				<section>
					<h2 className="text-xl font-semibold text-gray-900 mb-4">
						{t('testCase.testInstructions')}
					</h2>
					<div className="prose prose-sm max-w-none whitespace-pre-wrap">
						{testCaseRun.testCase.testInstructions ||
							t('testCase.noTestInstructions')}
					</div>
				</section>

				<form id="testCaseForm">
					<section>
						<h2 className="text-xl font-semibold text-gray-900 mb-4">
							{t('testCase.actualResult')}
						</h2>
						<textarea
							name="actualResult"
							defaultValue={testCaseRun.actualResult}
							className="w-full min-h-[100px] p-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500"
							placeholder={t('testCase.actualResultPlaceholder')}
						/>
					</section>
					<section>
						<h2 className="text-xl font-semibold text-gray-900 mb-4">
							{t('testRun.notes')}
						</h2>
						<textarea
							name="notes"
							defaultValue={testCaseRun.notes}
							className="w-full min-h-[100px] p-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500"
							placeholder={t('testRun.notesPlaceholder')}
						/>
					</section>
				</form>

				<div className="flex justify-end">
					<button
						type="button"
						onClick={handleSave}
						className="px-4 py-2 text-sm font-medium text-white bg-sky-600 rounded-md hover:bg-sky-700"
					>
						{t('common.save')}
					</button>
				</div>
			</div>
		</div>
	)
}
