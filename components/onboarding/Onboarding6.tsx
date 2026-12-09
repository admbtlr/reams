import React, { useEffect, useRef } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { TOGGLE_ONBOARDING } from '../../store/config/types'
import { Animated, Image, Linking, Pressable, Text, View } from 'react-native'
import OnboardingPage from './OnboardingPage'
import { fontSizeMultiplier, getMargin } from '../../utils/dimensions'
import { textLargeBoldStyle, textStyle } from './Onboarding'
import TextButton from '../TextButton'
import { RootState } from '../../store/reducers'
import { useNavigation } from '@react-navigation/native'

const Onboarding6 = ({ index }: { index: number }) => {
  const dispatch = useDispatch()
  const navigation = useNavigation()
  const mainAnim = useRef(new Animated.Value(0)).current
  const onboardingIndex = useSelector((state: RootState) => state.config.onboardingIndex)

  const endOnboarding = () => dispatch({ type: TOGGLE_ONBOARDING, isOnboarding: false })

  const endOnboardingAndResetNav = () => {
    endOnboarding()
    // Items may be the stack's initial route (onboarding-aware
    // initialRouteName), in which case there is nothing to go back to
    if (navigation.canGoBack()) {
      navigation.goBack()
    } else {
      navigation.reset({ index: 0, routes: [{ name: 'Feed' }] })
    }
  }

  useEffect(() => {
    if (onboardingIndex === index) {
      Animated.timing(mainAnim, {
        toValue: 1,
        duration: 15000,
        delay: 0,
        useNativeDriver: true
      }).start()
    }
  }, [onboardingIndex])

  return (
    <OnboardingPage index={index}>
      <View style={{
        flex: 1,
        marginHorizontal: getMargin(),
        marginTop: getMargin() * 2,
        justifyContent: 'center',
        alignItems: 'center'
      }}>
        <Animated.Text style={{
          ...textLargeBoldStyle,
          textAlign: 'center',
          marginBottom: 24 * fontSizeMultiplier(),
          opacity: mainAnim.interpolate({
            inputRange: [0, 0.03, 0.05, 1],
            outputRange: [0, 1, 1, 1]
          })
        }}>I hope you enjoy using Reams</Animated.Text>
        <Animated.Text style={{
          ...textStyle,
          textAlign: 'center',
          marginBottom: 24 * fontSizeMultiplier(),
          opacity: mainAnim.interpolate({
            inputRange: [0, 0.1, 0.13, 1],
            outputRange: [0, 0, 1, 1]
          })
        }}>I've worked on it for a long time, and I've made a real effort to sweat the details, and create the best possible reading experience</Animated.Text>
        <Animated.Text style={{
          ...textStyle,
          textAlign: 'center',
          marginBottom: 24 * fontSizeMultiplier(),
          opacity: mainAnim.interpolate({
            inputRange: [0, 0.3, 0.33, 1],
            outputRange: [0, 0, 1, 1]
          })
        }}>If you have any questions, comments or bug reports, don’t hesitate get in touch at <Pressable
          onPress={() => Linking.openURL('mailto:adam@reams.app')}
        >
            <Text style={{
              ...textStyle,
              textDecorationLine: 'underline',
              marginBottom: -3 * fontSizeMultiplier(),
            }}>adam@reams.app</Text>
          </Pressable></Animated.Text>
        <Animated.View style={{
          opacity: mainAnim.interpolate({
            inputRange: [0, 0.5, 0.53, 1],
            outputRange: [0, 0, 1, 1]
          })
        }}>
          <Image
            source={require('../../assets/images/ream.png')}
            style={{
              alignSelf: 'center'
            }}
          />
        </Animated.View>
        <Animated.View style={{
          opacity: mainAnim.interpolate({
            inputRange: [0, 0.7, 0.73, 1],
            outputRange: [0, 0, 1, 1]
          })
        }}>
          <TextButton
            onPress={endOnboardingAndResetNav}
            text='Start using Reams!'
          />
        </Animated.View>
      </View>
    </OnboardingPage>
  )
}

export default Onboarding6
