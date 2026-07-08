import { useTranslation } from 'react-i18next'

interface DateDisplayProps {
	date: string | Date | number
	className?: string
}

export function DateDisplay({
	date,
	className = 'text-gray-500',
}: DateDisplayProps) {
	const { i18n } = useTranslation()
	const dateLocale = i18n.language === 'ru' ? 'ru-RU' : 'en-US'

	const formattedDate = new Date(date).toLocaleDateString(dateLocale, {
		month: 'short',
		day: 'numeric',
		year: 'numeric',
	})
	return <span className={className}>{formattedDate}</span>
}
