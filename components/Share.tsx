import type React from 'react'
import { useEffect, useState } from 'react'
import {
  Animated,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from 'react-native'
import { useDispatch } from 'react-redux'
import { decode } from 'html-entities'

import AnimatedEllipsis from './AnimatedEllipsis'
import XButton from './XButton'
import { getRizzleButtonIcon } from '../utils/rizzle-button-icons'
import log from '../utils/log'
import { SAVE_EXTERNAL_URL, SET_DISPLAY_MODE, ItemType } from '../store/items/types'
import { ADD_FEED } from '../store/feeds/types'
import { ADD_MESSAGE } from '../store/ui/types'
import { startDownloads } from '../store/config/types'

const { ui } = require('../utils/colors.json')

const hslString = (label: string): string => {
  return ui[label]
}

const EXPO_PUBLIC_API_URL = process.env.EXPO_PUBLIC_API_URL

interface Feed {
  url: string
  title: string
  description: string
}

interface Props {
  url: string
  onClose: () => void
}

const Share: React.FC<Props> = ({ url, onClose }) => {
  const dispatch = useDispatch()

  const [domain, setDomain] = useState('')
  const [rssUrls, setRssUrls] = useState<Feed[]>([])
  const [searchingForRss, setSearchingForRss] = useState(false)
  const [retrievingRss, setRetrievingRss] = useState(false)
  const [title, setTitle] = useState('')

  const dedupeFeeds = (feeds: Feed[]): Feed[] => {
    const hashTable: { [key: string]: boolean } = {}

    return feeds.filter((el) => {
      const key = JSON.stringify({
        title: el.title,
        description: el.description
      })
      const match = Boolean(hashTable[key])
      hashTable[key] = true
      return !match
    })
  }

  const searchForRSS = async (url: string) => {
    let deduped: Feed[] = []
    try {
      let res = await fetch(`${EXPO_PUBLIC_API_URL}/find-feeds?url=${url}`)
      let newRssUrls: Feed[] = await res.json()
      deduped = dedupeFeeds(rssUrls.concat(newRssUrls))
      if (!deduped || deduped.length === 0) {
        res = await fetch(`${EXPO_PUBLIC_API_URL}/api/find-feeds?url=${url}`)
        newRssUrls = await res.json()
        deduped = dedupeFeeds(rssUrls.concat(newRssUrls))
      }
    } catch (e) {
      console.log(e)
    } finally {
      setRssUrls(deduped || [])
      setSearchingForRss(false)
      setRetrievingRss(false)
    }
  }

  const getPageTitle = async (url: string) => {
    fetch(url)
      .then(res => res.text())
      .then(text => {
        const found = text.match(/\<title.*?\>(.*?)\<\/title/)
        if (found && found.length > 1) {
          setTitle(decode(found[1]))
        }
      })
  }

  useEffect(() => {
    try {
      const matches = /http[s]*:\/\/([a-zA-Z0-9\.]*)/.exec(url)
      const domain = matches !== null ? matches[1] : undefined
      if (!domain) return
      setDomain(domain)
      setSearchingForRss(true)
      getPageTitle(url)
      searchForRSS(url)
    } catch (e) {
      log('share intent', e)
    }
  }, [url])

  const addFeed = (feed: Feed) => {
    dispatch({
      type: ADD_FEED,
      feed
    })
    dispatch({
      type: ADD_MESSAGE,
      message: {
        messageString: 'Added feed: ' + (feed.title ?? feed.url),
        isSelfDestruct: true
      }
    })
    dispatch(startDownloads())
    onClose()
  }

  const savePage = () => {
    const page = {
      url,
      title
    }
    dispatch({
      type: SAVE_EXTERNAL_URL,
      url: page.url,
      title: page.title
    })
    dispatch({
      type: SET_DISPLAY_MODE,
      displayMode: ItemType.saved
    })
    dispatch({
      type: ADD_MESSAGE,
      message: {
        messageString: 'Saved page: ' + (page.title ?? page.url),
        isSelfDestruct: true
      }
    })
    onClose()
  }

  const helpText = {
    color: hslString('rizzleText'),
    fontFamily: 'IBMPlexSans-Light',
    fontSize: 18,
    textAlign: 'left' as const,
    marginBottom: 32,
    marginTop: 32
  }

  const margin = 24

  return (
    <View style={{
      ...StyleSheet.absoluteFill,
      justifyContent: 'center',
      alignItems: 'center',
      backgroundColor: 'rgba(0, 0, 0, 0.4)',
      zIndex: 100,
      elevation: 100
    }}>
      <View style={{
        backgroundColor: hslString('rizzleBG'),
        borderRadius: 16,
        padding: margin,
        paddingTop: margin * 1.5,
        width: '88%',
        maxWidth: 420,
        alignItems: 'center'
      }}>
        <XButton
          onPress={() => {
            onClose()
          }}
          style={{
            position: 'absolute',
            right: 8,
            top: 8,
            zIndex: 10
          }}
        />
        <View style={{
          alignItems: 'center',
          marginTop: margin
        }}>
          {getRizzleButtonIcon('rss', hslString('rizzleText'))}
          <Text
            style={helpText}
          >Add
            <Text style={{
              fontFamily: 'IBMPlexSans-Bold',
              opacity: 0.8
            }}> {domain.length === 0 ? 'this site' : domain} </Text>
            to your feed</Text>
          {(!searchingForRss && !retrievingRss &&
            (!rssUrls || rssUrls.length === 0)) &&
            <Text
              style={{
                ...helpText,
                alignSelf: 'center'
              }}>Not available</Text>
          }
          {!!rssUrls && rssUrls.length > 0 &&
            <TextButton label='Add to Feed' onPress={() => addFeed(rssUrls[0])} />
          }
          {(searchingForRss || retrievingRss) &&
            <Animated.Text
              style={{
                ...helpText,
                alignSelf: 'center'
              }}>{searchingForRss
                ? 'Searching for feeds' :
                'Getting feed details'}<AnimatedEllipsis style={{
                  color: hslString('rizzleText'),
                  fontSize: 16
                }} />
            </Animated.Text>
          }
        </View>
        <View style={{
          flexDirection: 'row',
          alignItems: 'center',
          alignSelf: 'stretch',
          marginVertical: margin
        }}>
          <View style={{
            height: 1,
            marginRight: margin,
            backgroundColor: hslString('rizzleText'),
            opacity: 0.2,
            flex: 1
          }} />
          <Text style={{
            fontFamily: 'IBMPlexSerif-Italic',
            color: hslString('rizzleText')
          }}>or</Text>
          <View style={{
            height: 1,
            marginLeft: margin,
            backgroundColor: hslString('rizzleText'),
            opacity: 0.2,
            flex: 1
          }} />
        </View>
        <View style={{
          alignItems: 'center'
        }}>
          {getRizzleButtonIcon('saved', hslString('rizzleText'))}
          <Text
            style={helpText}> Save {title ?
              <Text style={{
                fontFamily: 'IBMPlexSans-Bold',
                opacity: 0.8
              }}>{title}</Text> :
              'this page'
            } to your library</Text>
          <TextButton onPress={savePage} label='Save to Library' />
        </View>
      </View>
    </View>
  )
}

interface TextButtonProps {
  onPress: () => void
  label: string
  isDisabled?: boolean
}

const TextButton: React.FC<TextButtonProps> = ({ onPress, label, isDisabled }) => (
  <TouchableOpacity
    disabled={isDisabled}
    onPress={onPress}
  >
    <View style={{
      backgroundColor: 'white',
      padding: 6,
      paddingHorizontal: 32,
      borderRadius: 16,
      borderColor: hslString('rizzleText'),
      borderWidth: 1,
      alignItems: 'center'
    }}>
      <Text style={{
        fontFamily: 'IBMPlexSans',
        fontSize: 16
      }}>{label}</Text>
    </View>
  </TouchableOpacity>
)

export default Share
