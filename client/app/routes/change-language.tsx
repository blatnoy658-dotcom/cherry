import { redirect, type ActionFunctionArgs } from '@remix-run/node'
import i18n from '~/i18n'
import { localeCookie } from '~/i18next.server'

export async function action({ request }: ActionFunctionArgs) {
	const formData = await request.formData()
	const lng = String(formData.get('lng') ?? '')
	const rawRedirect = String(formData.get('redirectTo') ?? '/')
	// same-origin paths only ("/..." but not protocol-relative "//..." or backslash bypasses like "/\evil.com")
	const redirectTo = /^\/(?![/\\])/.test(rawRedirect) ? rawRedirect : '/'

	if (!i18n.supportedLngs.includes(lng)) {
		return redirect(redirectTo)
	}

	return redirect(redirectTo, {
		headers: { 'Set-Cookie': await localeCookie.serialize(lng) },
	})
}
