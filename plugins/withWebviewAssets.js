/**
 * Expo config plugin that bundles the article WebView assets into the native
 * projects (survives `expo prebuild --clean`):
 *
 * - iOS: copies `assets/webview/` and `webview/*.js` into `ios/webview/` and
 *   adds `ios/webview` to the app bundle as a folder reference (the equivalent
 *   of dragging the folder into Xcode with "Create folder references").
 *   The article WebView loads these files relative to the app bundle
 *   (e.g. `webview/css/output.css`, `webview/js/feed-item.js`) — see
 *   components/Item/ItemBody.tsx. In dev, the gulpfile recompiles
 *   `webview/*.scss` into `ios/webview/css`.
 * - Android: copies the same assets into
 *   `android/app/src/main/assets/webview` (gulp also writes compiled css/js
 *   there in dev).
 */
const { withXcodeProject, withDangerousMod } = require('@expo/config-plugins')
const fs = require('fs')
const path = require('path')

const copyDir = (src, dest) => {
  fs.cpSync(src, dest, { recursive: true })
}

const withWebviewAssets = (config) => {
  config = withDangerousMod(config, [
    'ios',
    async (config) => {
      const root = config.modRequest.projectRoot
      const iosWebview = path.join(config.modRequest.platformProjectRoot, 'webview')
      copyDir(path.join(root, 'assets/webview'), iosWebview)
      fs.mkdirSync(path.join(iosWebview, 'js'), { recursive: true })
      for (const file of fs.readdirSync(path.join(root, 'webview'))) {
        if (file.endsWith('.js')) {
          fs.copyFileSync(path.join(root, 'webview', file), path.join(iosWebview, 'js', file))
        }
      }
      return config
    },
  ])

  config = withDangerousMod(config, [
    'android',
    async (config) => {
      const root = config.modRequest.projectRoot
      copyDir(
        path.join(root, 'assets/webview'),
        path.join(config.modRequest.platformProjectRoot, 'app/src/main/assets/webview')
      )
      return config
    },
  ])

  return withXcodeProject(config, (config) => {
    const project = config.modResults
    const objects = project.hash.project.objects
    const mainGroup = project.getFirstProject().firstProject.mainGroup
    const mainGroupUuid = mainGroup.value || mainGroup
    const targetUuid = project.getFirstTarget().uuid

    // Idempotent: skip if the folder reference already exists.
    const alreadyAdded = Object.values(objects.PBXFileReference).some(
      (file) => file.lastKnownFileType === 'folder' && file.path === 'webview'
    )
    if (alreadyAdded) {
      return config
    }

    const fileRefUuid = project.generateUuid()
    const buildFileUuid = project.generateUuid()

    // PBXFileReference with lastKnownFileType "folder" = blue folder
    // reference in Xcode; preserves the webview/ directory in the bundle.
    objects.PBXFileReference[fileRefUuid] = {
      isa: 'PBXFileReference',
      lastKnownFileType: 'folder',
      name: 'webview',
      path: 'webview',
      // The xcode writer does not quote values, so quote "<group>" manually
      // to keep the pbxproj a valid OpenStep plist.
      sourceTree: '"<group>"',
    }
    objects.PBXBuildFile[buildFileUuid] = {
      isa: 'PBXBuildFile',
      fileRef: fileRefUuid,
    }
    objects.PBXGroup[mainGroupUuid].children.push({
      value: fileRefUuid,
      comment: 'webview',
    })
    project
      .pbxResourcesBuildPhaseObj(targetUuid)
      .files.push({ value: buildFileUuid, comment: 'webview in Resources' })

    return config
  })
}

module.exports = withWebviewAssets
