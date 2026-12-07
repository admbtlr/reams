/**
 * bufferedItemsStore Tests
 *
 * Tests for the slot-based carousel state: seenItems as the slot->item map,
 * currentSlot, the rendered window, and forward-only item picking.
 */

import { useBufferedItemsStore } from '@/components/ItemCarousel/bufferedItemsStore'
import { RENDER_WINDOW } from '@/components/ItemCarousel/constants'

// Mock storage so inflation is synchronous and cheap
jest.mock('@/storage', () => ({
  getItemsSync: (items) => items.map(i => ({ ...i, styles: { title: {} } }))
}))

// Mock the Redux store used for fetching more items
const mockReduxItems = Array.from({ length: 20 }, (_, i) => ({
  _id: `item-${i}`,
  url: `https://example.com/${i}`,
  title: `Item ${i}`,
  feed_id: i < 10 ? 'feed1' : 'feed2', // half from feed1, half from feed2
  isDecorated: i % 2 === 0 // every other item is decorated
}))

const mockState = {
  itemsUnread: { items: mockReduxItems },
  itemsSaved: { items: [] },
  itemsMeta: { display: 'unread' },
  config: { filter: null },
  feeds: { feeds: [{ _id: 'feed1', title: 'Feed', url: 'https://example.com' }] }
}

jest.mock('@/store', () => ({
  store: {
    getState: () => mockState
  }
}))

const makeDispatch = () => jest.fn()

describe('bufferedItemsStore (slot-based)', () => {
  beforeEach(() => {
    useBufferedItemsStore.getState().clearBuffer()
    mockState.config.filter = null
    jest.clearAllMocks()
  })

  test('initial fill populates seenItems and resets to slot 0', () => {
    const dispatch = makeDispatch()
    useBufferedItemsStore.getState().updateFromRedux(mockReduxItems, [], 'unread', dispatch)

    const { seenItems, currentSlot } = useBufferedItemsStore.getState()
    expect(seenItems.length).toBe(4) // BUFFER_LENGTH
    expect(currentSlot).toBe(0)
    expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({
      type: 'UPDATE_CURRENT_ITEM',
      itemId: seenItems[0]._id
    }))
  })

  test('rendered window is [current-1, current, current+1, current+2] clamped at start', () => {
    const dispatch = makeDispatch()
    useBufferedItemsStore.getState().updateFromRedux(mockReduxItems, [], 'unread', dispatch)

    const window0 = useBufferedItemsStore.getState().getRenderedWindow()
    expect(window0.map(w => w.slotIndex)).toEqual([0, 1, 2])
    expect(window0[0].item._id).toBe(useBufferedItemsStore.getState().seenItems[0]._id)
  })

  test('setCurrentSlot updates slot, dispatches current item, and slides the window', () => {
    const dispatch = makeDispatch()
    useBufferedItemsStore.getState().updateFromRedux(mockReduxItems, [], 'unread', dispatch)

    useBufferedItemsStore.getState().setCurrentSlot(2, dispatch, 'unread')

    const state = useBufferedItemsStore.getState()
    expect(state.currentSlot).toBe(2)
    expect(dispatch).toHaveBeenLastCalledWith(expect.objectContaining({
      type: 'UPDATE_CURRENT_ITEM',
      itemId: state.seenItems[2]._id,
      previousItemId: state.seenItems[0]._id
    }))

    const window = state.getRenderedWindow()
    // window is [current-1, current, current+1, current+2]; more items were
    // appended because we neared the end of seenItems, so slot 4 exists
    expect(window.map(w => w.slotIndex)).toEqual([1, 2, 3, 4])
  })

  test('window is clamped at the end of seenItems', () => {
    const dispatch = makeDispatch()
    useBufferedItemsStore.getState().updateFromRedux(mockReduxItems, [], 'unread', dispatch)

    // seenItems has 4 items; jump near the end
    useBufferedItemsStore.getState().setCurrentSlot(3, dispatch, 'unread')

    const state = useBufferedItemsStore.getState()
    // fetching more near the end should have appended items
    expect(state.seenItems.length).toBeGreaterThan(4)
    const window = state.getRenderedWindow()
    const expectedStart = Math.max(0, state.currentSlot - RENDER_WINDOW.before)
    const expectedEnd = Math.min(state.seenItems.length, state.currentSlot + 1 + RENDER_WINDOW.after)
    expect(window[0].slotIndex).toBe(expectedStart)
    expect(window[window.length - 1].slotIndex).toBe(expectedEnd - 1)
  })

  test('setCurrentSlot beyond the end of seenItems fills slots first, then clamps', () => {
    const dispatch = makeDispatch()
    useBufferedItemsStore.getState().updateFromRedux(mockReduxItems, [], 'unread', dispatch)

    const before = useBufferedItemsStore.getState().seenItems.length
    useBufferedItemsStore.getState().setCurrentSlot(100, dispatch, 'unread')

    const state = useBufferedItemsStore.getState()
    expect(state.seenItems.length).toBeGreaterThan(before)
    expect(state.currentSlot).toBeLessThanOrEqual(state.seenItems.length - 1)
  })

  test('already-displayed items are never re-picked (forward-looking only)', () => {
    const dispatch = makeDispatch()
    useBufferedItemsStore.getState().updateFromRedux(mockReduxItems, [], 'unread', dispatch)

    const seenIds = new Set(useBufferedItemsStore.getState().seenItems.map(i => i._id))
    useBufferedItemsStore.getState().setCurrentSlot(3, dispatch, 'unread')

    const allSeen = useBufferedItemsStore.getState().seenItems
    const ids = allSeen.map(i => i._id)
    expect(new Set(ids).size).toBe(ids.length) // no duplicates
    for (const id of seenIds) {
      expect(ids.filter(x => x === id).length).toBe(1) // originals kept exactly once
    }
  })

  test('invalid seenItems (filter change) reset to slot 0 and bump listResetCount', () => {
    const dispatch = makeDispatch()
    useBufferedItemsStore.getState().updateFromRedux(mockReduxItems, [], 'unread', dispatch)
    useBufferedItemsStore.getState().setCurrentSlot(2, dispatch, 'unread')

    const resetCountBefore = useBufferedItemsStore.getState().listResetCount

    // New filter: completely different items
    const otherItems = [{ _id: 'other-1', url: 'https://other.com/1', feed_id: 'feed1', isDecorated: true }]
    useBufferedItemsStore.getState().updateFromRedux(otherItems, [], 'unread', dispatch)

    const state = useBufferedItemsStore.getState()
    expect(state.currentSlot).toBe(0)
    expect(state.listResetCount).toBe(resetCountBefore + 1)
    expect(state.seenItems.every(i => i._id.startsWith('other-'))).toBe(true)
  })

  test('fetchMoreItems respects the active feed filter (no items from other feeds)', () => {
    const dispatch = makeDispatch()
    // Simulate the manager's initial fill with a feed filter active
    mockState.config.filter = { type: 'feed', _id: 'feed1', title: 'Feed 1' }
    const feed1Items = mockReduxItems.filter(i => i.feed_id === 'feed1')
    useBufferedItemsStore.getState().updateFromRedux(feed1Items, [], 'unread', dispatch)

    // Swipe near the end of the buffer so fetchMoreItems kicks in
    useBufferedItemsStore.getState().setCurrentSlot(3, dispatch, 'unread')

    const state = useBufferedItemsStore.getState()
    expect(state.seenItems.length).toBeGreaterThan(4) // more were appended
    // every buffered item must belong to the filtered feed
    expect(state.seenItems.every(i => i.feed_id === 'feed1')).toBe(true)
  })

  test('fetchMoreItems respects the active newsletter filter', () => {
    const dispatch = makeDispatch()
    mockState.config.filter = { type: 'newsletter', _id: 'feed2', title: 'Newsletter' }
    const nlItems = mockReduxItems.filter(i => i.feed_id === 'feed2')
    useBufferedItemsStore.getState().updateFromRedux(nlItems, [], 'unread', dispatch)

    useBufferedItemsStore.getState().setCurrentSlot(2, dispatch, 'unread')

    const state = useBufferedItemsStore.getState()
    expect(state.seenItems.every(i => i.feed_id === 'feed2')).toBe(true)
  })

  test('clearBuffer empties seenItems, resets slot, bumps listResetCount', () => {
    const dispatch = makeDispatch()
    useBufferedItemsStore.getState().updateFromRedux(mockReduxItems, [], 'unread', dispatch)
    useBufferedItemsStore.getState().setCurrentSlot(1, dispatch, 'unread')

    const resetCountBefore = useBufferedItemsStore.getState().listResetCount
    useBufferedItemsStore.getState().clearBuffer()

    const state = useBufferedItemsStore.getState()
    expect(state.seenItems).toEqual([])
    expect(state.currentSlot).toBe(0)
    expect(state.listResetCount).toBe(resetCountBefore + 1)
    expect(state.getRenderedWindow()).toEqual([])
  })
})
