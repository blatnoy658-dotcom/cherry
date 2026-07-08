import { type LoaderFunctionArgs } from '@remix-run/node'
import { useLoaderData, Outlet, useOutletContext } from '@remix-run/react'
import { useTranslation } from 'react-i18next'
import { APIRoute } from '~/utility/Routes'
import type {
	FetchResponse,
	ProjectTestCaseRunsOutletContext,
	ProjectTestRunsOutletContext,
	TestCaseRun,
} from '~/models/types'
import { APIClient } from '~/utility/APIClient'

export async function loader({ params }: LoaderFunctionArgs) {
	const projectShortCode = params.projectShortCode
	const testRunNumber = Number(params.testRunNumber)
	if (!projectShortCode) {
		throw new Response('Project ID is required', { status: 400 })
	}
	if (!testRunNumber) {
		throw new Response('Test run number is required', { status: 400 })
	}

	const response = await APIClient.get<FetchResponse<TestCaseRun[]>>(
		APIRoute.projectTestCaseRuns(projectShortCode, testRunNumber)
	)
	return { testRunNumber, testCaseRuns: response.data }
}

export default function TestRunsIndex() {
	const { t } = useTranslation()
	const { testRunNumber, testCaseRuns } = useLoaderData<typeof loader>()
	const { project, testRuns } =
		useOutletContext<ProjectTestRunsOutletContext>()
	const testRun = testRuns.find(
		(testRun) => testRun.testRunNumber === testRunNumber
	)
	if (!testRun) {
		return <p>{t('testRun.notFound')}</p>
	}

	const outletContext: ProjectTestCaseRunsOutletContext = {
		project,
		testRun,
		testCaseRuns,
	}

	return <Outlet context={outletContext} />
}
