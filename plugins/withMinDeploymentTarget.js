const { withDangerousMod } = require('@expo/config-plugins')
const fs = require('fs')
const path = require('path')

// Force every pod target up to the SDK 56 minimum iOS deployment target (16.4).
// Some third-party pods still declare lower targets (9.0-13.4), which Xcode 27
// rejects at build time. Injected into the Podfile's existing post_install hook
// (CocoaPods does not allow a second top-level post_install).
const MARKER = '  # withMinDeploymentTarget'
const LOOP = `
  installer.pods_project.targets.each do |target|
    target.build_configurations.each do |build_config|
      build_config.build_settings['IPHONEOS_DEPLOYMENT_TARGET'] = '16.4'
    end
  end
`

const withMinDeploymentTarget = (config) => {
  return withDangerousMod(config, [
    'ios',
    async (config) => {
      const podfilePath = path.join(config.modRequest.platformProjectRoot, 'Podfile')
      let contents = fs.readFileSync(podfilePath, 'utf8')
      if (!contents.includes(MARKER)) {
        contents = contents.replace(
          /post_install do \|installer\|/,
          `post_install do |installer|\n${MARKER}${LOOP}`
        )
        fs.writeFileSync(podfilePath, contents)
      }
      return config
    },
  ])
}

module.exports = withMinDeploymentTarget
