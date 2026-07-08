import { useTranslation } from 'react-i18next'
import { Route } from '~/utility/Routes'
import Sidebar from '~/components/Sidebar'

interface ProjectSidebarProps {
	projectShortCode: string
	title: string
	description?: string
}

export default function ProjectSidebar({
	projectShortCode,
	title,
	description,
}: ProjectSidebarProps) {
	const { t } = useTranslation()
	const items = [
		{ to: Route.viewProjectTestCases(projectShortCode), label: t('nav.testCases') },
		{ to: Route.viewProjectTestRuns(projectShortCode), label: t('nav.testRuns') },
	]

	return <Sidebar title={title} description={description} items={items} />
}
