import React from 'react'
import { act, fireEvent, render, waitFor } from '@testing-library/react-native'
import Share from '@/components/Share'
import { SAVE_EXTERNAL_URL, SET_DISPLAY_MODE } from '@/store/items/types'
import { ADD_FEED } from '@/store/feeds/types'
import { ADD_MESSAGE } from '@/store/ui/types'

const mockDispatch = jest.fn()
jest.mock('react-redux', () => ({
  useDispatch: () => mockDispatch
}))

describe('Share Component', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    ;(global.fetch as any).resetMocks()
  })

  it('should show the domain of the shared URL', async () => {
    const { getByText } = render(
      <Share url="https://example.com/article" onClose={jest.fn()} />
    )

    await waitFor(() => {
      expect(getByText(/example\.com/)).toBeTruthy()
    })
  })

  it('should dispatch SAVE_EXTERNAL_URL and close when saving to library', async () => {
    const onClose = jest.fn()
    const { getByText } = render(
      <Share url="https://example.com/article" onClose={onClose} />
    )

    fireEvent.press(getByText('Save to Library'))

    expect(mockDispatch).toHaveBeenCalledWith(
      expect.objectContaining({
        type: SAVE_EXTERNAL_URL,
        url: 'https://example.com/article'
      })
    )
    expect(mockDispatch).toHaveBeenCalledWith(
      expect.objectContaining({ type: SET_DISPLAY_MODE })
    )
    expect(mockDispatch).toHaveBeenCalledWith(
      expect.objectContaining({ type: ADD_MESSAGE })
    )
    expect(onClose).toHaveBeenCalled()
  })

  it('should dispatch ADD_FEED and close when adding a feed', async () => {
    ;(global.fetch as any).mockResponse(
      JSON.stringify([
        { url: 'https://example.com/feed', title: 'Example', description: 'desc' }
      ])
    )

    const onClose = jest.fn()
    const { getByText } = render(
      <Share url="https://example.com/article" onClose={onClose} />
    )

    await act(async () => {})

    fireEvent.press(getByText('Add to Feed'))

    expect(mockDispatch).toHaveBeenCalledWith(
      expect.objectContaining({ type: ADD_FEED })
    )
    expect(onClose).toHaveBeenCalled()
  })
})
