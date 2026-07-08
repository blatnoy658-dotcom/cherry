import type { TFunction } from 'i18next'

export function localizedPropertyTitle(
	t: TFunction,
	language: string,
	property: { title: string; titleRu?: string | null }
): string {
	if (language === 'ru' && property.titleRu) {
		return property.titleRu
	}
	return t(`property.value.${property.title}`, {
		defaultValue: property.title,
	})
}

export function localizedPropertyOptionValue(
	t: TFunction,
	language: string,
	property: {
		selectOptions?: string[] | null
		selectOptionsRu?: string[] | null
	},
	rawValue: string
): string {
	if (language === 'ru') {
		const index = property.selectOptions?.indexOf(rawValue) ?? -1
		const ru = index >= 0 ? property.selectOptionsRu?.[index] : undefined
		if (ru) {
			return ru
		}
	}
	return t(`property.value.${rawValue}`, { defaultValue: rawValue })
}
