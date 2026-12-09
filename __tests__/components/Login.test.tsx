import React from 'react'
import { act, fireEvent, waitFor } from '@testing-library/react-native'
import { render } from '../test-utils-helpers'
import Login from '@/components/Login'

const mockSignInWithOtp = jest.fn(() => Promise.resolve({ data: {}, error: null }))

jest.mock('@/storage/supabase', () => ({
  supabase: {
    auth: {
      signInWithOtp: (...args: any[]) => mockSignInWithOtp(...args),
      signInWithPassword: jest.fn(),
    },
  },
}))
jest.mock('@/components/AuthProvider', () => ({
  useSession: () => ({ session: null }),
}))
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ canGoBack: () => false, popToTop: jest.fn(), goBack: jest.fn() }),
}))
jest.mock('@invertase/react-native-apple-authentication', () => {
  const React = require('react')
  const { View } = require('react-native')
  return {
    __esModule: true,
    default: {
      performRequest: jest.fn(),
      Operation: { LOGIN: 'LOGIN' },
      Scope: { FULL_NAME: 0, EMAIL: 1 },
      getCredentialStateForUser: jest.fn(),
      State: { AUTHORIZED: 1 },
    },
    AppleButton: Object.assign(() => <View testID="apple-button" />, {
      Style: { BLACK: 'black' },
      Type: { SIGN_IN: 'signIn' },
    }),
  }
})

describe('Login (onboarding mode)', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('shows Sending + ellipsis while submitting, then message + Resend, and Resend sends again', async () => {
    const { getByText, queryByText, UNSAFE_getByType } = render(
      <Login
        cta="Ready to get started?"
        textColor="white"
        hideHeader={true}
        marginTop={50}
        backgroundColor="transparent"
        focusCondition={false}
        showResend={true}
        inputRef={React.createRef()}
      />
    )

    const { TextInput } = require('react-native')
    const input = UNSAFE_getByType(TextInput)
    fireEvent.changeText(input, 'test@reams.app')

    fireEvent.press(getByText('Send me a link'))

    // while submitting: "Sending" text, no static "..." string
    expect(getByText('Sending')).toBeTruthy()
    expect(queryByText('Sending...')).toBeFalsy()
    expect(mockSignInWithOtp).toHaveBeenCalledTimes(1)

    // after the promise resolves: confirmation message + Resend link
    await act(async () => {})
    await waitFor(() => expect(getByText('Check your email for the magic link')).toBeTruthy())
    const resend = getByText('Resend')
    expect(resend).toBeTruthy()
    // underlined
    expect(resend.props.style.textDecorationLine).toBe('underline')

    // tapping Resend sends a new magic link
    fireEvent.press(resend)
    await waitFor(() => expect(mockSignInWithOtp).toHaveBeenCalledTimes(2))
    expect(mockSignInWithOtp).toHaveBeenLastCalledWith({
      email: 'test@reams.app',
      options: expect.anything(),
    })
  })
})
