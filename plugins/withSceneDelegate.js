/**
 * Expo config plugin that restores the scene-lifecycle setup the app relied on
 * before CNG: adds `UIApplicationSceneManifest` to Info.plist and installs
 * SceneDelegate.swift into the generated iOS project.
 *
 * Required on iOS 26+/Xcode 27: without the scene manifest, UIKit raises a
 * runtime issue (EXC_BREAKPOINT in debug) for apps not adopting the scene
 * lifecycle.
 */
const { withInfoPlist, withXcodeProject, withDangerousMod } = require('@expo/config-plugins')
const fs = require('fs')
const path = require('path')

const withSceneDelegate = (config) => {
  config = withInfoPlist(config, (config) => {
    config.modResults.UIApplicationSceneManifest = {
      UIApplicationSupportsMultipleScenes: false,
      UISceneConfigurations: {
        UIWindowSceneSessionRoleApplication: [
          {
            UISceneConfigurationName: 'Default Configuration',
            UISceneDelegateClassName: '$(PRODUCT_MODULE_NAME).SceneDelegate',
          },
        ],
      },
    }
    return config
  })

  config = withDangerousMod(config, [
    'ios',
    async (config) => {
      const root = config.modRequest.projectRoot
      const dest = path.join(config.modRequest.platformProjectRoot, 'Reams', 'SceneDelegate.swift')
      fs.copyFileSync(path.join(root, 'plugins', 'SceneDelegate.swift'), dest)
      return config
    },
  ])

  return withXcodeProject(config, (config) => {
    const project = config.modResults
    const objects = project.hash.project.objects
    const targetUuid = project.getFirstTarget().uuid

    // Add the file to the "Reams" source group so it resolves to ios/Reams/SceneDelegate.swift
    const reamsGroupUuid = Object.keys(objects.PBXGroup).find(
      (uuid) => objects.PBXGroup[uuid].name === 'Reams' || objects.PBXGroup[uuid].path === 'Reams'
    )

    const alreadyAdded = Object.values(objects.PBXFileReference).some(
      (file) => file.path === 'SceneDelegate.swift'
    )
    if (alreadyAdded) {
      return config
    }

    const fileRefUuid = project.generateUuid()
    const buildFileUuid = project.generateUuid()

    objects.PBXFileReference[fileRefUuid] = {
      isa: 'PBXFileReference',
      lastKnownFileType: 'sourcecode.swift',
      name: 'SceneDelegate.swift',
      // The "Reams" group is name-only (no path), so the file path must be
      // relative to the project root: ios/Reams/SceneDelegate.swift
      path: 'Reams/SceneDelegate.swift',
      sourceTree: '"<group>"',
    }
    objects.PBXBuildFile[buildFileUuid] = {
      isa: 'PBXBuildFile',
      fileRef: fileRefUuid,
    }
    objects.PBXGroup[reamsGroupUuid].children.push({
      value: fileRefUuid,
      comment: 'SceneDelegate.swift',
    })
    project.pbxSourcesBuildPhaseObj(targetUuid).files.push({
      value: buildFileUuid,
      comment: 'SceneDelegate.swift in Sources',
    })

    return config
  })
}

module.exports = withSceneDelegate
