import type React from 'react'
import { useEffect } from 'react'
import { AppState, Platform } from 'react-native'
import {
  getScheme,
  getShareExtensionKey,
  ShareIntentModule,
  useShareIntent
} from 'expo-share-intent'

import Share from './Share'

// Renders the Share screen whenever a share intent delivers a URL to the app.
//
// The extension stores the payload in the app group and redirects via
// `reams://dataUrl=<key>?nonce=…#weburl`. That URL is not always delivered to
// the RN app (the Expo dev client swallows custom-scheme URLs), so in addition
// to useShareIntent's URL listener we poll the app group directly on app-active.
const ShareIntentHandler: React.FC = () => {
  const { shareIntent, hasShareIntent, resetShareIntent } = useShareIntent({ debug: true })

  useEffect(() => {
    if (Platform.OS !== 'ios') return

    const pollShareIntent = () => {
      const scheme = getScheme()
      const key = getShareExtensionKey({ scheme })
      // Synthetic URL — the native module only uses it to extract the app-group key
      ShareIntentModule?.getShareIntent(`${scheme}://dataUrl=${key}?nonce=poll#weburl`)
    }

    pollShareIntent()
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') pollShareIntent()
    })
    return () => subscription.remove()
  }, [])

  console.log('[ShareIntentHandler]', { hasShareIntent, shareIntent })

  if (Platform.OS === 'web' || !hasShareIntent || !shareIntent) {
    return null
  }

  const url =
    shareIntent.webUrl ??
    shareIntent.url ??
    (typeof shareIntent.text === 'string' && shareIntent.text.startsWith('http')
      ? shareIntent.text
      : undefined)

  if (!url) {
    return null
  }

  return <Share url={url} onClose={resetShareIntent} />
}

export default ShareIntentHandler
