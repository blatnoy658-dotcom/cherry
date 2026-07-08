import type { TFunction } from 'i18next'

export function translatePropertyText(t: TFunction, text: string): string {
	return t(`property.value.${text}`, { defaultValue: text })
}
