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
		update: 'Update',
		done: 'Done',
	},
	project: {
		listTitle: 'Projects',
		new: 'New Project',
		code: 'Project Code',
		name: 'Project Name',
	},
	property: {
		notSet: 'Not set',
		selectAction: 'Select',
		enterAction: 'Enter',
		optional: 'optional',
	},
	testCase: {
		new: 'New Test Case',
		edit: 'Edit Test Case',
		numberNotFound: 'Test case number not found',
		notFound: 'Test case not found',
		id: 'ID',
		priority: 'Priority',
		type: 'Type',
		properties: 'Properties',
		noDescription: 'No description provided',
		testInstructions: 'Test Instructions',
		noTestInstructions: 'No test instructions provided',
		confirmDelete: 'Are you sure you want to delete this test case?',
		titlePlaceholder: 'Enter test case title',
		descriptionPlaceholder: 'Enter test case description',
		testInstructionsPlaceholder:
			'1. Navigate to login page\n2. Enter credentials\n3. Click login button\n4. Verify dashboard is displayed',
		testInstructionsHelp: 'Enter the instructions for the test',
		selector: {
			selectedCount: 'Selected Test Cases: {{count}}',
			searchPlaceholder: 'Search test cases...',
			filter: 'Filter',
			noMoreProperties: 'No more properties',
			removeFilter: 'Remove filter',
			typeFilterPlaceholder: 'Type filter...',
			unsupportedPropertyType: 'Unsupported property type',
			availableCount: 'Available Test Cases ({{count}})',
		},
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
