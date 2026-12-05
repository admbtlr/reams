/**
 * Expo config plugin that links the RNTextSize pod.
 *
 * react-native-text-size ships its podspec at ios/RNTextSize.podspec instead of
 * the package root, so React Native autolinking skips it. The hand-maintained
 * Podfile used to add it manually; under CNG we add it here.
 */
const { withDangerousMod } = require('@expo/config-plugins')
const fs = require('fs')
const path = require('path')

const withRNTextSizePod = (config) => {
  return withDangerousMod(config, [
    'ios',
    async (config) => {
      const podfilePath = path.join(config.modRequest.platformProjectRoot, 'Podfile')
      let contents = fs.readFileSync(podfilePath, 'utf8')
      const line = "  pod 'RNTextSize', :path => '../node_modules/react-native-text-size/ios'\n"
      if (!contents.includes("pod 'RNTextSize'")) {
        contents = contents.replace(
          /(target 'Reams' do\n)/,
          `$1${line}`
        )
        fs.writeFileSync(podfilePath, contents)
      }
      return config
    },
  ])
}

module.exports = withRNTextSizePod
