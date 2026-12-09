import React, { useEffect, useLayoutEffect, useRef, useContext, useState } from 'react'
import {
  Animated,
  Dimensions,
  InteractionManager,
  NativeScrollEvent,
  Platform,
  View,
} from 'react-native'
import Reanimated, {
  useAnimatedScrollHandler,
  useAnimatedProps,
  runOnJS,
} from 'react-native-reanimated'
import ItemComponent from '@/components/Item'
import Onboarding from '@/components/onboarding/Onboarding'
import { hslString } from '@/utils/colors'
import { SessionContext } from '@/components/AuthProvider'
import { useAnimation } from './AnimationContext'
import { logAnimationEvent } from '@/utils/feature-flags'
import {
  useRenderedWindow,
  useCurrentSlot,
  useSetCurrentSlot,
  useListResetCount,
} from './bufferedItemsStore'
import { useBufferedItemsManager } from './useBufferedItemsManager'
import { useNavigation } from '@react-navigation/native'
import { useDispatch, useSelector } from 'react-redux'
import { RootState } from '@/store/reducers'
import { UPDATE_ONBOARDING_INDEX } from '@/store/config/types'
import { getItems } from '@/utils/get-item'

interface SwipeableViewsReanimatedProps {
  isOnboarding?: boolean
  emitter: any
  onScrollEnd: (offset: number) => void
  onTextSelection?: () => void
}

const SwipeableViewsReanimated: React.FC<SwipeableViewsReanimatedProps> = (props) => {
  const {
    isOnboarding,
    emitter,
    onScrollEnd,
    onTextSelection,
  } = props

  // Initialize the buffered items manager
  useBufferedItemsManager()

  // Get data from Zustand store
  const renderedWindow = useRenderedWindow()
  const currentSlot = useCurrentSlot()
  const setCurrentSlot = useSetCurrentSlot()
  const listResetCount = useListResetCount()

  // Redux
  const dispatch = useDispatch()
  const displayMode = useSelector((state: RootState) => state.itemsMeta.display)
  const numItems = useSelector((state: RootState) => getItems(state).length)

  // Animation context for Reanimated shared values
  const { horizontalScroll, isScrolling, isHorizontalScrolling, pruneAnimationValues } = useAnimation()

  // Gesture locking: while the visible item's WebView is vertically
  // scrolling, disable the carousel so a single gesture can only scroll
  // along one axis (vertical in the WebView XOR horizontal carousel).
  const carouselAnimatedProps = useAnimatedProps(() => ({
    scrollEnabled: !isScrolling.value,
  }))

  // Session context for onboarding logic
  const sessionContext = useContext(SessionContext)

  const navigation = useNavigation()

  // Onboarding keeps its own local slot position - it does not touch the item store
  const [onboardingSlot, setOnboardingSlot] = useState(0)

  // Refs
  const scrollViewRef = useRef<Reanimated.ScrollView>(null)
  const panAnimsRef = useRef<{ [key: string]: Animated.Value }>({})

  // Screen dimensions
  const screenWidth = Dimensions.get('window').width
  const screenHeight = Dimensions.get('window').height
  const pageWidth = screenWidth

  // Onboarding pages: 3 before login, 3 after
  const onboardingPages = sessionContext?.session?.user ? [3, 4, 5] : [0, 1, 2]
  const sessionUser = sessionContext?.session?.user

  // Keep config.onboardingIndex in sync with the visible onboarding page —
  // Onboarding2/3/5 gate their animations and input focus on it
  useEffect(() => {
    if (isOnboarding) {
      const slot = Math.min(onboardingSlot, onboardingPages.length - 1)
      dispatch({ type: UPDATE_ONBOARDING_INDEX, index: onboardingPages[slot] })
    }
  }, [isOnboarding, onboardingSlot, sessionUser])

  // Login during onboarding switches the page list ([0,1,2] -> [3,4]), which
  // shrinks the carousel — reset to the first page, otherwise the scroll
  // offset stays past the end of the content and shows a blank slot
  useEffect(() => {
    if (!isOnboarding) return
    setOnboardingSlot(0)
    scrollViewRef.current?.scrollTo({ x: 0, y: 0, animated: false })
    horizontalScroll.value = 0
  }, [sessionUser])

  // The ScrollView content width is fixed: numItems slots for items,
  // or one slot per onboarding page. Only the rendered window exists as
  // (absolutely positioned) slot Views — not one View per item — so the
  // initial mount is O(window) instead of O(numItems).
  const slotCount = isOnboarding ? onboardingPages.length : numItems

  // Lazily expand the mounted Items: the first paint mounts only the
  // current slot's Item (a single WebView); the rest of the window mounts
  // once interactions (the navigation transition) have completed.
  const [windowExpanded, setWindowExpanded] = useState(false)
  useEffect(() => {
    if (isOnboarding) {
      setWindowExpanded(true)
      return
    }
    setWindowExpanded(false)
    const task = InteractionManager.runAfterInteractions(() => {
      setWindowExpanded(true)
    })
    return () => task.cancel()
  }, [listResetCount, isOnboarding])

  // Prune per-item shared values for items that left the rendered window
  useEffect(() => {
    if (!isOnboarding) {
      pruneAnimationValues(renderedWindow.map(w => w.item._id))
    }
  }, [renderedWindow, isOnboarding, pruneAnimationValues])

  // Create stable animated values for each rendered item
  useEffect(() => {
    if (!isOnboarding) {
      const newPanAnims: { [key: string]: Animated.Value } = {}
      renderedWindow.forEach(({ item }) => {
        if (!panAnimsRef.current[item._id]) {
          newPanAnims[item._id] = new Animated.Value(1)
        } else {
          newPanAnims[item._id] = panAnimsRef.current[item._id]
        }
      })
      panAnimsRef.current = newPanAnims
    }
  }, [renderedWindow, isOnboarding])

  // Re-anchor scroll position synchronously before paint whenever the item
  // list is reset (filter/display-mode change or clear)
  useLayoutEffect(() => {
    if (scrollViewRef.current) {
      const x = screenWidth * currentSlot
      scrollViewRef.current.scrollTo({
        x,
        y: 0,
        animated: false
      })
      horizontalScroll.value = x
    }
  }, [listResetCount, screenWidth, horizontalScroll])

  // Update slot helper - the slot index maps directly to the ScrollView offset
  const updateSlot = (newSlot: number) => {
    if (isOnboarding) {
      setOnboardingSlot(Math.max(0, Math.min(newSlot, onboardingPages.length - 1)))
      return
    }
    // a swipe means the user is interacting — mount the full window
    setWindowExpanded(true)
    if (newSlot !== currentSlot) {
      setCurrentSlot(newSlot, dispatch, displayMode)
    }
  }

  // Reanimated scroll handler for horizontal paging
  const reanimatedScrollHandler = useAnimatedScrollHandler<
    NativeScrollEvent,
    { lastX: number }
  >({
    onScroll: (event, ctx) => {
      // Update horizontal scroll position in shared value
      horizontalScroll.value = event.contentOffset.x

      // Gesture lock, horizontal side: meaningful horizontal movement means
      // this gesture belongs to the carousel — flag it so the WebView's
      // scrollEnabled is disabled for the rest of the gesture
      const deltaX = event.contentOffset.x - (ctx.lastX ?? event.contentOffset.x)
      ctx.lastX = event.contentOffset.x
      if (Math.abs(deltaX) > 1) {
        isHorizontalScrolling.value = true
      }
    },
    onEndDrag: (event) => {
      isHorizontalScrolling.value = false
      // only update the slot if the drag ended on a snap point
      // otherwise there will be some momentum happening
      if (event.contentOffset.x % screenWidth === 0) {
        const newSlot = Math.round(event.contentOffset.x / screenWidth)
        runOnJS(updateSlot)(newSlot)
      }
    },
    onMomentumEnd: (event) => {
      isHorizontalScrolling.value = false
      const newSlot = Math.round(event.contentOffset.x / screenWidth)
      runOnJS(updateSlot)(newSlot)

      if (__DEV__) {
        runOnJS(logAnimationEvent)('horizontal-scroll-momentum-end', {
          offset: event.contentOffset.x,
          newSlot
        })
      }
    }
  })

  let children

  if (isOnboarding) {
    // Onboarding pages become slots in the same full-width ScrollView,
    // with the same window logic (pages are few, so all are rendered)
    children = onboardingPages.map((page, slotIndex) => (
      <View key={`onboarding-slot-${slotIndex}`} style={{ width: screenWidth }}>
        {slotIndex >= Math.max(0, onboardingSlot - 1) && (
          <Onboarding
            key={`onboarding-${page}`}
            index={page}
            isVisible={onboardingSlot === slotIndex}
            navigation={navigation}
          />
        )}
      </View>
    ))
  } else {
    // Full-width virtualized carousel: the content is numItems * pageWidth
    // wide (contentContainerStyle below) and only the rendered-window slots
    // are mounted, absolutely positioned at their slot offset. Slot Views
    // never move or re-mount; only slots inside the window mount an Item,
    // and until the window is expanded only the current slot does.
    children = renderedWindow.map(({ slotIndex, item }) => (
      <View
        key={`slot-${slotIndex}`}
        style={{
          position: 'absolute',
          left: slotIndex * pageWidth,
          top: 0,
          width: pageWidth,
          height: screenHeight
        }}
      >
        {item && (windowExpanded || slotIndex === currentSlot) && (
          <ItemComponent
            key={item._id}
            _id={item._id}
            slotIndex={slotIndex}
            emitter={emitter}
            onScrollEnd={onScrollEnd}
            panAnim={panAnimsRef.current[item._id] || new Animated.Value(1)}
          />
        )}
      </View>
    ))
  }

  return (
    <Reanimated.ScrollView
      ref={scrollViewRef}
      animatedProps={carouselAnimatedProps}
      bounces={false}
      contentContainerStyle={{
        width: slotCount * pageWidth,
        height: screenHeight
      }}
      contentInset={{ top: 0, left: 0, bottom: 0, right: 0 }}
      decelerationRate={Platform.OS === 'ios' ? 'fast' : 0.9}
      disableIntervalMomentum={true}
      disableScrollViewPanResponder={Platform.OS === 'android'}
      horizontal
      keyboardShouldPersistTaps="handled"
      onScroll={reanimatedScrollHandler}
      overScrollMode="never"
      scrollEventThrottle={16}
      scrollToOverflowEnabled={true}
      showsHorizontalScrollIndicator={false}
      snapToInterval={pageWidth}
      snapToAlignment="start"
      style={{
        flex: 1,
        flexDirection: 'row',
        height: screenHeight,
        backgroundColor: hslString('bodyBG')
      }}
    >
      {children}
    </Reanimated.ScrollView>
  )
}

export default SwipeableViewsReanimated
