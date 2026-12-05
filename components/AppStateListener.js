import React, { useEffect } from 'react'
import { AppState, Platform } from 'react-native'
import Clipboard from '@react-native-clipboard/clipboard'

import log from '../utils/log'
import DarkModeListener from './DarkModeListener'
import { ModalContext } from './ModalProvider'

export const MINIMUM_UPDATE_INTERVAL = 600000 // 10 minutes

class AppStateListener extends React.Component {
  static contextType = ModalContext

  constructor(props) {
    super(props)
    this.props = props

    this.checkClipboard = this.checkClipboard.bind(this)
    this.handleAppStateChange = this.handleAppStateChange.bind(this)
    this.showSavePageModal = this.showSavePageModal.bind(this)

    AppState.addEventListener('change', this.handleAppStateChange)

    this.checkBuckets()
  }

  async checkBuckets() {
    await this.checkClipboard()
    // see Rizzle component
  }

  async handleAppStateChange(nextAppState) {
    // console.log('NEXT APP STATE: ' + nextAppState)
    // console.log('PREV APP STATE: ' + this.props.appState)
    if (
      this.props.appState.match(/inactive|background/) &&
      nextAppState === 'active'
    ) {
      this.props.appWentActive()

      if (!this.props.isOnboarding) {
        await this.checkBuckets()
        const lastUpdated =
          this.state?.lastUpdated &&
          this.state.lastUpdated > this.props.lastUpdated
            ? this.state.lastUdpated
            : this.props.lastUpdated
        console.log(Date.now() - lastUpdated)
        if (
          !global.isStarting &&
          Date.now() - lastUpdated > MINIMUM_UPDATE_INTERVAL
        ) {
          this.props.fetchData()
          this.setState({
            lastUpdated: Date.now(),
          })
        }
      }
    } else if (
      this.props.appState.match(/active/) &&
      (nextAppState === 'inactive' || nextAppState === 'background')
    ) {
      this.props.appWentInactive()
    }
  }

  async checkClipboard() {
    if (Platform.OS === 'web' || Platform.OS === 'android') return
    // console.log('Checking clipboard')
    try {
      const hasUrl = await Clipboard.hasURL()
      if (!hasUrl) {
        return
      }
      let contents = (await Clipboard.getString()) ?? ''
      // TODO make this more robust
      // right now we're ignoring any URLs that include 'rizzle.net'
      // this is due to links getting into clipboard during the email auth process
      if (
        contents.substring(0, 4) === 'http' &&
        contents.indexOf('rizzle.net') === -1
      ) {
        const alreadySaved = this.props.savedItems.find(
          (item) => item.url === contents
        )
        if (!alreadySaved) {
          this.showSavePageModal.call(this, contents, true)
        }
      } else if (contents.substring(0, 6) === '<opml>') {
      }
    } catch (err) {
      log('checkClipboard', err)
    }
  }

  savePage(page) {
    // console.log(`Saving page: ${page.url}`)
    this.props.saveURL(page.url, page.title)
    this.props.addMessage('Saved page: ' + (page.title ?? page.url))
  }

  addFeed(feed) {
    this.props.addFeed(feed)
    this.props.addMessage('Added feed: ' + (feed.title ?? feed.url))
    this.props.fetchData()
  }

  showSavePageModal(url, isClipboard = false) {
    const { openModal } = this.context
    let displayUrl = url
    if (displayUrl.length > 64) {
      displayUrl = displayUrl.slice(0, 64) + '…'
    }
    let modalText = [
      {
        text: 'Save this page?',
        style: ['title'],
      },
      {
        text: displayUrl,
        style: ['em'],
      },
    ]
    if (isClipboard) {
      modalText.push({
        text: 'This URL was in your clipboard. Copying a URL is an easy way to save a page in Rizzle.',
        style: ['hint'],
      })
    }
    const onOk = () => {
      this.savePage({ url })
    }
    // onOk = onOk.bind(this)
    openModal({
      modalText,
      modalHideCancel: false,
      modalShow: true,
      modalOnOk: onOk.bind(this),
    })
  }

  render() {
    return <DarkModeListener>{this.props.children}</DarkModeListener>
  }
}

export default AppStateListener
