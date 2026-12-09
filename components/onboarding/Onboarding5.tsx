import React, { useEffect, useRef, useState } from 'react'
import { Animated, Text, View } from 'react-native'
import { useSelector } from 'react-redux'
import { RootState } from '../../store/reducers'
import OnboardingPage from './OnboardingPage'
import { fontSizeMultiplier, getMargin } from '../../utils/dimensions'
import { textBoldStyle, textLargeBoldStyle, textStyle } from './Onboarding'

// NOTE: copy is placeholder — to be edited
const Onboarding5 = ({ index }: { index: number }) => {
  const mainAnim = useRef(new Animated.Value(0)).current
  const onboardingIndex = useSelector((state: RootState) => state.config.onboardingIndex)
  const codeName = useSelector((state: RootState) => state.user.codeName)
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

  return (
    <OnboardingPage index={index}>
      <View style={{
        flex: 1,
        marginHorizontal: getMargin(),
        justifyContent: 'center',
      }}>
        <Animated.Text style={{
          ...textLargeBoldStyle,
          textAlign: 'left',
          marginBottom: 24 * fontSizeMultiplier(),
          opacity: mainAnim.interpolate({
            inputRange: [0, 0.03, 1],
            outputRange: [0, 1, 1]
          }),
        }}>Read newsletters in Reams</Animated.Text>
        <Animated.View style={{
          marginBottom: 24 * fontSizeMultiplier(),
          opacity: mainAnim.interpolate({
            inputRange: [0, 0.07, 0.1, 1],
            outputRange: [0, 0, 1, 1]
          }),
        }}>
          <Text style={{
            ...textStyle,
            textAlign: 'left',
          }}>Every Reams account has its own email address. Yours is <Text style={textBoldStyle}>{codeName}@feed.reams.app</Text>. Use it to subscribe to newsletters, and they’ll show up in your feed automatically.</Text>
        </Animated.View>
        <Animated.View style={{
          marginBottom: 24 * fontSizeMultiplier(),
          opacity: mainAnim.interpolate({
            inputRange: [0, 0.2, 0.23, 1],
            outputRange: [0, 0, 1, 1]
          }),
        }}>
          <Text style={{
            ...textStyle,
            textAlign: 'left',
          }}>You can also forward newsletters you already receive to that address.</Text>
        </Animated.View>
        <Animated.Text style={{
          ...textStyle,
          textAlign: 'left',
          opacity: mainAnim.interpolate({
            inputRange: [0, 0.5, 0.53, 1],
            outputRange: [0, 0, 1, 1]
          }),
        }}>You can find this address in the Account screen at any time.</Animated.Text>
      </View>
      <Animated.Text style={{
        fontFamily: 'IBMPlexSans-Italic',
        fontSize: 14 * fontSizeMultiplier(),
        color: 'white',
        position: 'absolute',
        bottom: 30,
        alignSelf: 'center',
        opacity: mainAnim.interpolate({
          inputRange: [0, 0.9, 0.93, 1],
          outputRange: [0, 0, 1, 1]
        }),
      }}>swipe >>>></Animated.Text>
    </OnboardingPage>
  )
}

export default Onboarding5
