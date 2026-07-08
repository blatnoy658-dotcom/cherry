import type ru from './ru'

const en: typeof ru = {
	nav: {
		projects: 'Projects',
		configuration: 'Configuration',
		testCases: 'Test Cases',
		testRuns: 'Test Runs',
	},
	common: {
		save: 'Save',
		cancel: 'Cancel',
		delete: 'Delete',
		edit: 'Edit',
		back: 'Back',
		create: 'Create',
		title: 'Title',
		description: 'Description',
		created: 'Created',
		status: 'Status',
		actions: 'Actions',
		select: 'Select...',
		noItems: 'No items to display yet',
		noOptions: 'No options available',
	},
	project: {
		listTitle: 'Projects',
		new: 'New Project',
		code: 'Project Code',
		name: 'Project Name',
	},
	testRun: {
		status: {
			PENDING: 'Pending',
			IN_PROGRESS: 'In Progress',
			ABORT: 'Aborted',
			COMPLETE: 'Complete',
		},
	},
	testCaseRun: {
		status: {
			PENDING: 'Pending',
			PASS: 'Passed',
			FAIL: 'Failed',
			SKIP: 'Skipped',
		},
	},
}

export default en
