import type ru from './ru'

const en: typeof ru = {
	nav: {
		projects: 'Projects',
		configuration: 'Configuration',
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
