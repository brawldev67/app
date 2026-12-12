// Initial Stu only. Native side remains unknown; sources 16 and 24 have identical clip data and clocks.
export const EQUIVALENT_PRIMARY_SOURCES=Object.freeze({
  "16000045": {
    "resourceId": 16000045,
    "skinId": 29000265,
    "confName": "RollerDefault",
    "weaponSkillId": 20000143,
    "context": {
      "characterType": 0,
      "uniqueProperty": 0,
      "hasSkillOverrides": false,
      "weaponSkillId": 20000143
    },
    "geo": {
      "file": "stu_geo-4d3ca1b96e6d.glb.gz",
      "sourceSha256": "aaec8f1f6c893f3aedb8a24126777920c188bd9248bb36f600cd94e3cee2caaa",
      "sha256": "bfc023b8d944e722d2c952ecf39a208fa1a3c25950a658b4c87eb303bf31c7dd"
    },
    "clips": {
      "idle": {
        "file": "stu_idle-4d0c7da0c7c5.glb.gz",
        "source": "sc3d/stu_idle.glb",
        "sourceSha256": "d044ac368dc810ef140fa196c24478bf0abc46ec1944f05324efef89d87d047b",
        "sha256": "895c694e6579a2871bc182b369e9c7846d748390a50e419ab44245b7789dce92",
        "csvName": "StuIdle",
        "sourceColumn": "IdleAnim",
        "startFrame": 1,
        "endFrame": 29,
        "speed": 1.0,
        "looping": true,
        "priority": "",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 28.0,
          "frameRate": 30.0,
          "keyframeCount": 29,
          "staticPose": false
        }
      },
      "walk": {
        "file": "stu_walk-ffc70c19485d.glb.gz",
        "source": "sc3d/stu_walk.glb",
        "sourceSha256": "e7026801195c7a30a756386ff09bab6c68561f4f5c18aaed06ac09a267ccf751",
        "sha256": "4bd744d5bc95d4236e389aab939495c4a050cc6629077f1280fddeeaa5121b0c",
        "csvName": "StuWalk",
        "sourceColumn": "WalkAnim",
        "startFrame": 1,
        "endFrame": 29,
        "speed": 1.0,
        "looping": true,
        "priority": "1",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 28.0,
          "frameRate": 30.0,
          "keyframeCount": 29,
          "staticPose": false
        }
      },
      "attack": {
        "file": "stu_attack-b46393b1fed9.glb.gz",
        "source": "sc3d/stu_attack.glb",
        "sourceSha256": "f1fa26073703667bf450e96ef661cbd0ae07c107ae6e8583934547e2dfbf39f9",
        "sha256": "75a4852c2b0689fd12094e74cb3c15addb9a4d00fb15bea98d84d8bd100168e9",
        "csvName": "StuAttack",
        "sourceColumn": "PrimarySkillAnim",
        "startFrame": 3,
        "endFrame": 22,
        "speed": 1.0,
        "looping": false,
        "priority": "3",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 23.0,
          "frameRate": 30.0,
          "keyframeCount": 24,
          "staticPose": false
        }
      },
      "recoil": {
        "file": "stu_attack-b46393b1fed9.glb.gz",
        "source": "sc3d/stu_attack.glb",
        "sourceSha256": "f1fa26073703667bf450e96ef661cbd0ae07c107ae6e8583934547e2dfbf39f9",
        "sha256": "75a4852c2b0689fd12094e74cb3c15addb9a4d00fb15bea98d84d8bd100168e9",
        "csvName": "StuRecoil",
        "sourceColumn": "PrimarySkillRecoilAnim",
        "startFrame": 3,
        "endFrame": 22,
        "speed": 1.0,
        "looping": false,
        "priority": "4",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 23.0,
          "frameRate": 30.0,
          "keyframeCount": 24,
          "staticPose": false
        }
      },
      "recoil2": {
        "file": "stu_attack-b46393b1fed9.glb.gz",
        "source": "sc3d/stu_attack.glb",
        "sourceSha256": "f1fa26073703667bf450e96ef661cbd0ae07c107ae6e8583934547e2dfbf39f9",
        "sha256": "75a4852c2b0689fd12094e74cb3c15addb9a4d00fb15bea98d84d8bd100168e9",
        "csvName": "StuRecoil",
        "sourceColumn": "PrimarySkillRecoilAnim2",
        "startFrame": 3,
        "endFrame": 22,
        "speed": 1.0,
        "looping": false,
        "priority": "4",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 23.0,
          "frameRate": 30.0,
          "keyframeCount": 24,
          "staticPose": false
        }
      }
    },
    "csv": {
      "attack": {
        "StartFrame": "3",
        "EndFrame": "22",
        "Speed": "",
        "FadingTimeMs": "50",
        "Looping": ""
      },
      "recoil": {
        "StartFrame": "3",
        "EndFrame": "22",
        "Speed": "",
        "FadingTimeMs": "200",
        "Looping": ""
      },
      "recoil2": {
        "StartFrame": "3",
        "EndFrame": "22",
        "Speed": "",
        "FadingTimeMs": "200",
        "Looping": ""
      }
    },
    "skills": {
      "20000143": {
        "name": "RollerWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": null,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      }
    },
    "attackLocksAttackAngle": true,
    "recoilSourcesEquivalent": true,
    "equivalentRecoilSources": [
      16,
      24
    ]
  }
});
