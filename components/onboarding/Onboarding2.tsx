import React, { useEffect, useRef, useState } from 'react'
import { Animated, Text, View } from 'react-native'
import { useSelector } from 'react-redux'
import { RootState } from '../../store/reducers'
import { textBoldStyle, textLargeStyle, textStyle } from './Onboarding'
import { fontSizeMultiplier, getMargin } from '../../utils/dimensions'
import { hslString } from '../../utils/colors'
import OnboardingPage from './OnboardingPage'
import Figures from './Figures'

const verbs = ['read', 'save', 'tag', 'annotate', 'share', 'highlight']

const Onboarding2 = ({ index }: { index: number}) => {
  const mainAnim = useRef(new Animated.Value(0)).current
  const verbAnim = useRef(new Animated.Value(1)).current
  const [verbIndex, setVerbIndex] = useState(0)
  const onboardingIndex = useSelector((state: RootState) => state.config.onboardingIndex)
  const [isVisible, setIsVisible] = useState(onboardingIndex === index)
  useEffect(() => {
    setIsVisible(onboardingIndex === index)
  }, [onboardingIndex])

  useEffect(() => {
    if (isVisible) {
      Animated.timing(mainAnim, {
        toValue: 1,
        duration: 15000,
        delay: 0,
        useNativeDriver: true
      }).start()
    }
  }, [isVisible])

  // Cycle the verb in "And of course you can ___ each article" with a plain
  // JS timer: fade out, swap, fade in. (An Animated.loop + interpolate was
  // used before, but loop restarts made the sequence jump around.)
  useEffect(() => {
    if (!isVisible) return
    let cancelled = false
    let timeout: ReturnType<typeof setTimeout>
    const cycle = () => {
      Animated.timing(verbAnim, { toValue: 0, duration: 300, useNativeDriver: true }).start(() => {
        if (cancelled) return
        setVerbIndex((i) => (i + 1) % verbs.length)
        Animated.timing(verbAnim, { toValue: 1, duration: 300, useNativeDriver: true }).start(() => {
          if (cancelled) return
          timeout = setTimeout(cycle, 1200)
        })
      })
    }
    timeout = setTimeout(cycle, 1500)
    return () => {
      cancelled = true
      clearTimeout(timeout)
    }
  }, [isVisible])

  const textLargeAbsoluteStyle = {
    ...textLargeStyle,
    fontFamily: 'IBMPlexSans-Bold',
    fontSize: 25 * fontSizeMultiplier(),
    color: hslString('logo3'),
    position: 'absolute',
    right: 0,
    top: 1,
    // textAlign: 'center',
  }

  return (
    <OnboardingPage index={index}>
      <View style={{
        flex: 1,
        // alignItems: 'center',
        marginTop: 80 * fontSizeMultiplier(),
        marginHorizontal: getMargin(),
        overflow: 'hidden'
      }}>
        <Animated.Text style={{
          ...textStyle,
          opacity: mainAnim.interpolate({
            inputRange: [0, 0.03, 0.05, 1],
            outputRange: [0, 1, 1, 1]
          }),
        }}>Reams uses <Text style={textBoldStyle}>infernally complex logic</Text>, a <Text style={textBoldStyle}>sprinkling of AI</Text> and a whole lot of attention to <Text style={textBoldStyle}>typrographic detail</Text> to turn your reading into a stunning, immersive experience.</Animated.Text>
        <Animated.Text style={{
          ...textStyle,
          opacity: mainAnim.interpolate({
            inputRange: [0, 0.2, 0.25, 1],
            outputRange: [0, 0, 1, 1]
          }),
        }}>All you have to do is <Text style={textBoldStyle}>swipe</Text> between the articles, like <Text style={textBoldStyle}>flipping the pages of a magazine</Text>.</Animated.Text>
        <Animated.View style={{
          // marginTop: 48,
          opacity: mainAnim.interpolate({
            inputRange: [0, 0.4, 0.45, 1],
            outputRange: [0, 0, 1, 1]
          }),
        }}>
          <Animated.Text style={{
            ...textLargeStyle,
            marginTop: 24
          }}>And of course you can</Animated.Text>
          <View style={{
            flexDirection: 'row',
            justifyContent: 'flex-end',
          }}>
            <View style={{ flex: 1 }}>
            <Animated.Text style={{
              ...textLargeAbsoluteStyle,
              opacity: verbAnim
            }}>{verbs[verbIndex]} </Animated.Text>
            </View>
            <View style={{ flex: 0 }}>
              <Text style={textLargeStyle}> each article.</Text>
            </View>
          </View>
        </Animated.View>
      </View>
      <Animated.Text style={{
        fontFamily: 'IBMPlexSans-Italic',
        fontSize: 14 * fontSizeMultiplier(),
        color: 'white',
        position: 'absolute',
        bottom: 30,
        alignSelf: 'center',
        opacity: mainAnim.interpolate({
          inputRange: [0, 0.8, 0.85, 1],
          outputRange: [0, 0, 1, 1]
        }),
      }}>swipe >>></Animated.Text>
      <Figures anim={mainAnim} />
    </OnboardingPage>
  )
}

export default Onboarding2
