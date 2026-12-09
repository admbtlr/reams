import React, { useEffect, useRef, useState } from 'react'
import { useSelector } from 'react-redux'
import {
  Animated,
  Dimensions,
  Easing,
  Image,
  Platform,
  Text
} from 'react-native'
import * as SplashScreen from 'expo-splash-screen'

import { hslString } from '../utils/colors'
import { isFirstLaunch } from '../utils'
import { fontSizeMultiplier } from '../utils/dimensions'
import log from '../utils/log'

// same offscreen distance as the Message component
const offscreenDistance = 130

export default function Splash() {
  const { height, width } = Dimensions.get('window')
  // Animated.Values must live in refs — recreating them on every render
  // resets them to their initial values and replays the animations
  const rizzleAnim = useRef(new Animated.Value(offscreenDistance)).current
  const scaleAnim = useRef(new Animated.Value(1)).current

  const [isVisible, setVisible] = useState(true)
  const [hasFaded, setFaded] = useState(false)

  const hasRehydrated = useSelector(state => {
    return state._persist !== null
  })

  // slide the "Reams" text up once, on mount — same animation as Message
  useEffect(() => {
    const slide = Animated.timing(
      rizzleAnim,
      {
        toValue: 0,
        duration: 200,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true
      }
    )
    slide.start()
    return () => {
      slide.stop()
    }
  }, [])

  // hide the splash once the app is ready: not a first launch, or the store
  // has rehydrated
  useEffect(() => {
    const hideWhenReady = async () => {
      try {
        const isFirst = await isFirstLaunch()
        if (!isFirst || hasRehydrated) {
          setVisible(false)
        }
      } catch (e) {
        log('hideWhenReady', e)
      }
    }
    hideWhenReady()
  }, [hasRehydrated])

  // zoom + fade out when hidden, then unmount
  useEffect(() => {
    if (!isVisible && !hasFaded) {
      const zoom = Animated.timing(
        scaleAnim,
        {
          toValue: 20,
          duration: 500,
          useNativeDriver: true
        }
      )
      zoom.start(() => {
        setFaded(true)
      })
      return () => {
        zoom.stop()
      }
    }
  }, [isVisible, hasFaded])

  return hasFaded ? null :
    <Animated.View
      onLayout={() => {
        if (Platform.OS !== 'web') SplashScreen.hideAsync()
      }}
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        bottom: 0,
        right: 0,
        backgroundColor: hslString('logo1', 'strict'),
        opacity: scaleAnim.interpolate({
          inputRange: [1, 20],
          outputRange: [1, 0]
        }),
        pointerEvents: isVisible ? 'auto' : 'none',
        transform: [{
          scale: scaleAnim
        }],
        justifyContent: 'center',
        alignItems: 'center'
        // opacity: interpolate
      }}
    >
      <Image
        onLoadEnd={() => {
          if (Platform.OS !== 'web') SplashScreen.hideAsync()
        }}
        // resizeMode='contain'
        source={require('../assets/images/ream.png')}
        style={{
          // flex: 1,
          height: 256,
          width: 256
        }}
      />
      <Animated.View style={{
        position: 'absolute',
        bottom: 90,
        // left: width * 0.333,
        zIndex: 10,
        transform: [{
          translateY: rizzleAnim
        }]
      }}>
        <Text
          style={{
            fontFamily: 'IBMPlexSerif-Light',
            color: hslString('rizzleBG'),
            fontSize: 40 * fontSizeMultiplier(),
            fontWeight: 'light',
            textAlign: 'center'
          }}
        >Reams</Text>
      </Animated.View>
    </Animated.View>
}
