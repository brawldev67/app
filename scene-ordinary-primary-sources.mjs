// Exact default source bindings; native70.757 and assets70.820.1 are distinct.
export const ORDINARY_PRIMARY_SOURCES={
  "16000040": {
    "resourceId": 16000040,
    "skinId": 29000207,
    "confName": "FireDudeDefault",
    "weaponSkillId": 20000129,
    "context": {
      "characterType": 0,
      "uniqueProperty": 45,
      "hasSkillOverrides": false,
      "weaponSkillId": 20000129
    },
    "geo": {
      "file": "amber_geo-893017c372b3.glb.gz",
      "sourceSha256": "5c5e72c148c550257cd24aa7917896feaa3cdbee3798b7ae0095c4d814579029",
      "sha256": "c605ed02fde15f74e300296f66ac0e7cdc0df9828e75e8859fe73db488845ce2"
    },
    "clips": {
      "idle": {
        "file": "amber_idle-9b8ae47a5e48.glb.gz",
        "source": "sc3d/amber_idle.glb",
        "sourceSha256": "3e03f02ca1055051af763957c1daf382564be26c11a614f84e8791743010b56b",
        "sha256": "adbe890a39d2ce6a47c5f85eb79a79c27830ebde0f9bb7a5e5fc310ff99cb6e6",
        "csvName": "AmberIdle",
        "sourceColumn": "IdleAnim",
        "startFrame": 1,
        "endFrame": -1,
        "speed": 1.0,
        "looping": true,
        "priority": "",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 40.0,
          "frameRate": 30.0,
          "keyframeCount": 41,
          "staticPose": false
        }
      },
      "walk": {
        "file": "amber_walk-a78700dfa672.glb.gz",
        "source": "sc3d/amber_walk.glb",
        "sourceSha256": "6baf58af3a0ac5164ea9154293df19a49f3c1acf83e455a2642c85e0d30bb71f",
        "sha256": "b0aa93b1c99d002a525f52e3ae3758a1217d04244dd8c2870373c461cf7fc94d",
        "csvName": "AmberWalk",
        "sourceColumn": "WalkAnim",
        "startFrame": 1,
        "endFrame": 22,
        "speed": 1.0,
        "looping": true,
        "priority": "1",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 25.0,
          "frameRate": 30.0,
          "keyframeCount": 26,
          "staticPose": false
        }
      },
      "attack": {
        "file": "amber_attack-9e6adcf5777b.glb.gz",
        "source": "sc3d/amber_attack.glb",
        "sourceSha256": "f4bf0ab7a5044f9f5c72c5130c37c9b87b687c00e0bc793e96fd590645c527dc",
        "sha256": "378b1b326be831e0bfd93edb4d56a62796c69f3ac9a96945451f859ffaf6746a",
        "csvName": "AmberAttack",
        "sourceColumn": "PrimarySkillAnim",
        "startFrame": 5,
        "endFrame": 10,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#3+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 30.0,
          "frameRate": 30.0,
          "keyframeCount": 31,
          "staticPose": false
        }
      },
      "recoil": {
        "file": "amber_attack-9e6adcf5777b.glb.gz",
        "source": "sc3d/amber_attack.glb",
        "sourceSha256": "f4bf0ab7a5044f9f5c72c5130c37c9b87b687c00e0bc793e96fd590645c527dc",
        "sha256": "378b1b326be831e0bfd93edb4d56a62796c69f3ac9a96945451f859ffaf6746a",
        "csvName": "AmberRecoil",
        "sourceColumn": "PrimarySkillRecoilAnim",
        "startFrame": 10,
        "endFrame": 20,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#4+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 30.0,
          "frameRate": 30.0,
          "keyframeCount": 31,
          "staticPose": false
        }
      }
    },
    "csv": {
      "attack": {
        "StartFrame": "5",
        "EndFrame": "10",
        "Speed": "",
        "FadingTimeMs": "",
        "Looping": ""
      },
      "recoil": {
        "StartFrame": "10",
        "EndFrame": "20",
        "Speed": "",
        "FadingTimeMs": "100",
        "Looping": ""
      }
    },
    "skills": {
      "20000129": {
        "name": "FireDudeWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": 20000130,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      },
      "20000130": {
        "name": "FireDudeOverchargedWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": null,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      }
    },
    "attackLocksAttackAngle": false
  },
  "16000108": {
    "resourceId": 16000108,
    "skinId": 29001653,
    "confName": "FutureGirlDefault",
    "weaponSkillId": 20000648,
    "context": {
      "characterType": 0,
      "uniqueProperty": 82,
      "hasSkillOverrides": false,
      "weaponSkillId": 20000648
    },
    "geo": {
      "file": "wendy_geo-4107dff11403.glb.gz",
      "sourceSha256": "f0aaaa8e51bb53508d4757f9088d0f12d003f9a05be1725052e0020f9a808565",
      "sha256": "a61a4728c9f9e2db52a5aeed1a3c14dec9a516a1097c0edf90d6349401087106"
    },
    "clips": {
      "idle": {
        "file": "wendy_idle-46c068b4e730.glb.gz",
        "source": "sc3d/wendy_idle.glb",
        "sourceSha256": "6ca3b217bf7df8ae93cbe1f8f321a31276801edc880f8c8793068baf1a892f9a",
        "sha256": "8cdcde38aeb6de67666a59adf2aaf511177bf25a89eabc527073ebfd4fd77471",
        "csvName": "WendyIdle",
        "sourceColumn": "IdleAnim",
        "startFrame": 0,
        "endFrame": 51,
        "speed": 1.0,
        "looping": true,
        "priority": "",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 51.0,
          "frameRate": 30.0,
          "keyframeCount": 52,
          "staticPose": false
        }
      },
      "walk": {
        "file": "wendy_run-c88cca062e8c.glb.gz",
        "source": "sc3d/wendy_run.glb",
        "sourceSha256": "415b7b61910628b79f18a385efb4588d81c0069e8393a1a28558aa234bad33ea",
        "sha256": "3f73c94b08d07ea94b6cc862b9fcf6ea642d48dfd5bdcd3d5023f15fe8122b4a",
        "csvName": "WendyWalk",
        "sourceColumn": "WalkAnim",
        "startFrame": 0,
        "endFrame": 51,
        "speed": 1.0,
        "looping": true,
        "priority": "1",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 51.0,
          "frameRate": 30.0,
          "keyframeCount": 52,
          "staticPose": false
        }
      },
      "attack": {
        "file": "wendy_attack-9943f4abe015.glb.gz",
        "source": "sc3d/wendy_attack.glb",
        "sourceSha256": "7960b7be2f55ab12d208af69b34bcf56ac981208e96d82e70f0c3f67fabc4cb0",
        "sha256": "f4ef6a65214509a7284fe238e424db9f87d18ef79d0c7ee547095f98e72e0ec6",
        "csvName": "WendyPrimary",
        "sourceColumn": "PrimarySkillAnim",
        "startFrame": 1,
        "endFrame": 10,
        "speed": 1.0,
        "looping": false,
        "priority": "3",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 26.0,
          "frameRate": 30.0,
          "keyframeCount": 27,
          "staticPose": false
        }
      },
      "recoil": {
        "file": "wendy_attack-9943f4abe015.glb.gz",
        "source": "sc3d/wendy_attack.glb",
        "sourceSha256": "7960b7be2f55ab12d208af69b34bcf56ac981208e96d82e70f0c3f67fabc4cb0",
        "sha256": "f4ef6a65214509a7284fe238e424db9f87d18ef79d0c7ee547095f98e72e0ec6",
        "csvName": "WendyRecoil",
        "sourceColumn": "PrimarySkillRecoilAnim",
        "startFrame": 10,
        "endFrame": 26,
        "speed": 1.0,
        "looping": false,
        "priority": "3",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 26.0,
          "frameRate": 30.0,
          "keyframeCount": 27,
          "staticPose": false
        }
      }
    },
    "csv": {
      "attack": {
        "StartFrame": "1",
        "EndFrame": "10",
        "Speed": "",
        "FadingTimeMs": "200",
        "Looping": ""
      },
      "recoil": {
        "StartFrame": "10",
        "EndFrame": "26",
        "Speed": "",
        "FadingTimeMs": "200",
        "Looping": ""
      }
    },
    "skills": {
      "20000648": {
        "name": "FutureGirlWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": null,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      }
    },
    "attackLocksAttackAngle": false
  },
  "16000002": {
    "resourceId": 16000002,
    "skinId": 29000003,
    "confName": "BullGuyDefault",
    "weaponSkillId": 20000004,
    "context": {
      "characterType": 0,
      "uniqueProperty": 59,
      "hasSkillOverrides": false,
      "weaponSkillId": 20000004
    },
    "geo": {
      "file": "bull_redux_geo-7a39d22b40ac.glb.gz",
      "sourceSha256": "b016b60d1610e4ff91e0c5e024a5053555e0995dd66d5b8f412a05979180f6f4",
      "sha256": "ef32731b20149d6216d4e2ce3ebac7c8b5ca07aea0806d8c16732d4701b4c75f"
    },
    "clips": {
      "idle": {
        "file": "bull_idle-c785fe8d9691.glb.gz",
        "source": "sc3d/bull_idle.glb",
        "sourceSha256": "17a501fc9e5e0d7c51af70cb244ebc392b298e7c993034754d3d44a3329caa6d",
        "sha256": "919131c377a3caf841973d83c58be7c725124d88f3e808ab15259ef2d0f3be08",
        "csvName": "BullRockIdle",
        "sourceColumn": "IdleAnim",
        "startFrame": 0,
        "endFrame": 29,
        "speed": 1.0,
        "looping": true,
        "priority": "",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 30.0,
          "frameRate": 30.0,
          "keyframeCount": 31,
          "staticPose": false
        }
      },
      "walk": {
        "file": "bull_walk-cc1ffa437885.glb.gz",
        "source": "sc3d/bull_walk.glb",
        "sourceSha256": "5260f423fb1962c7c44103298a47e51212d562767e85cf0de9ab24edcbcf88b0",
        "sha256": "3bddc47e4665d98117cbdc422e058afd1699a092e654c55b6ef9edc8a733af0a",
        "csvName": "BullRockWalk",
        "sourceColumn": "WalkAnim",
        "startFrame": 0,
        "endFrame": 21,
        "speed": 1.0,
        "looping": true,
        "priority": "1",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 22.0,
          "frameRate": 30.0,
          "keyframeCount": 23,
          "staticPose": false
        }
      },
      "attack": {
        "file": "bull_attack-c489b1dfe595.glb.gz",
        "source": "sc3d/bull_attack.glb",
        "sourceSha256": "28adb3edb7e1862984bd80d4a46d8fa774109f255f729327d5f1240d276fcf38",
        "sha256": "8b104409c843ed7e4ba44e02fb4283047a635e02c5f2056f1c35686d28a069f0",
        "csvName": "BullRockPrimary",
        "sourceColumn": "PrimarySkillAnim",
        "startFrame": 1,
        "endFrame": 3,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#3+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 20.0,
          "frameRate": 30.0,
          "keyframeCount": 21,
          "staticPose": false
        }
      },
      "recoil": {
        "file": "bull_attack-c489b1dfe595.glb.gz",
        "source": "sc3d/bull_attack.glb",
        "sourceSha256": "28adb3edb7e1862984bd80d4a46d8fa774109f255f729327d5f1240d276fcf38",
        "sha256": "8b104409c843ed7e4ba44e02fb4283047a635e02c5f2056f1c35686d28a069f0",
        "csvName": "BullRockRecoil",
        "sourceColumn": "PrimarySkillRecoilAnim",
        "startFrame": 4,
        "endFrame": 20,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#4+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 20.0,
          "frameRate": 30.0,
          "keyframeCount": 21,
          "staticPose": false
        }
      }
    },
    "csv": {
      "attack": {
        "StartFrame": "1",
        "EndFrame": "3",
        "Speed": "",
        "FadingTimeMs": "",
        "Looping": ""
      },
      "recoil": {
        "StartFrame": "4",
        "EndFrame": "20",
        "Speed": "",
        "FadingTimeMs": "100",
        "Looping": ""
      }
    },
    "skills": {
      "20000004": {
        "name": "BullDudeWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": 20000548,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      },
      "20000548": {
        "name": "BullDudeOverchargedWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": null,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      }
    },
    "attackLocksAttackAngle": true
  },
  "16000009": {
    "resourceId": 16000009,
    "skinId": 29000006,
    "confName": "TntGuyDefault",
    "weaponSkillId": 20000019,
    "context": {
      "characterType": 0,
      "uniqueProperty": 23,
      "hasSkillOverrides": false,
      "weaponSkillId": 20000019
    },
    "geo": {
      "file": "dynamike_redux_geo-d9b0e9f42f0e.glb.gz",
      "sourceSha256": "90696d41664aae65cc8598fef256b6b42b70ca4ccc022e2c31b472c58555eba6",
      "sha256": "bf84233fcbb561f11d6b07010deb4a998d55c72065a841b2ce5f8eda1cee3fbf"
    },
    "clips": {
      "idle": {
        "file": "dynamike_idle-251ae7727fd6.glb.gz",
        "source": "sc3d/dynamike_idle.glb",
        "sourceSha256": "e565d18b8a8069a7c4f46bddbbfb10a4193fc7f9a93cd196b8b5c8978f001219",
        "sha256": "330fa2681d534a6d3e9afcbdc4992970e29e42e01068dde7bcda64e938d6fb64",
        "csvName": "TntguyIdle",
        "sourceColumn": "IdleAnim",
        "startFrame": 0,
        "endFrame": -1,
        "speed": 1.0,
        "looping": true,
        "priority": "0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 28.0,
          "frameRate": 30.0,
          "keyframeCount": 29,
          "staticPose": false
        }
      },
      "walk": {
        "file": "dynamike_walk-86aff6a6b370.glb.gz",
        "source": "sc3d/dynamike_walk.glb",
        "sourceSha256": "88a716ecf6bcceaceb453e04bb8ea272a9e39fb2b2296ce9574792a466d0ab9d",
        "sha256": "3b67b68fc6fe8f5c05129f6bb613ac78cf10b566694581cb4684de4e42b897fc",
        "csvName": "TntguyWalk",
        "sourceColumn": "WalkAnim",
        "startFrame": 1,
        "endFrame": 29,
        "speed": 1.5,
        "looping": true,
        "priority": "1",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 30.0,
          "frameRate": 30.0,
          "keyframeCount": 31,
          "staticPose": false
        }
      },
      "attack": {
        "file": "dynamike_win-812d307621a7.glb.gz",
        "source": "sc3d/dynamike_win.glb",
        "sourceSha256": "6143b3eab7444d44b8d188247b2a851513bc4ab9aaa4b4737f9147017d77f4bf",
        "sha256": "b3df27f105927a8eba085144cc93a2c3a536a7c631583ad7bbb200705d5e0165",
        "csvName": "TntguyPrimary",
        "sourceColumn": "PrimarySkillAnim",
        "startFrame": 1,
        "endFrame": 5,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#3",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 89.0,
          "frameRate": 30.0,
          "keyframeCount": 90,
          "staticPose": false
        }
      },
      "recoil": {
        "file": "dynamike_attack-9eba39428fda.glb.gz",
        "source": "sc3d/dynamike_attack.glb",
        "sourceSha256": "b4af2b40800f048ff39bdbab4169da91d900cd180483c7f1f87634dad99ea2fd",
        "sha256": "bfc1eecbeb8e38452211d4e2b70a6e51e3d208f4b2e9e1c1bb11c05c36429b80",
        "csvName": "TntguyRecoil",
        "sourceColumn": "PrimarySkillRecoilAnim",
        "startFrame": 5,
        "endFrame": 20,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#4",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 20.0,
          "frameRate": 30.0,
          "keyframeCount": 21,
          "staticPose": false
        }
      }
    },
    "csv": {
      "attack": {
        "StartFrame": "1",
        "EndFrame": "5",
        "Speed": "",
        "FadingTimeMs": "10",
        "Looping": ""
      },
      "recoil": {
        "StartFrame": "5",
        "EndFrame": "20",
        "Speed": "",
        "FadingTimeMs": "100",
        "Looping": ""
      }
    },
    "skills": {
      "20000019": {
        "name": "TntDudeWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": null,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      }
    },
    "attackLocksAttackAngle": true
  },
  "16000015": {
    "resourceId": 16000015,
    "skinId": 29000023,
    "confName": "SniperDefault",
    "weaponSkillId": 20000036,
    "context": {
      "characterType": 0,
      "uniqueProperty": 57,
      "hasSkillOverrides": false,
      "weaponSkillId": 20000036
    },
    "geo": {
      "file": "piper_geo-935b0e441f9e.glb.gz",
      "sourceSha256": "c9c716bfaa3a970c31f775cce6c14faf1132ffba1deb9b504ae1a57cc7043666",
      "sha256": "692d13c324d85a06d807eaf236a6090625567a737e8956eb3a59b1aa33e49052"
    },
    "clips": {
      "idle": {
        "file": "piper_idle-fbe2543e45f0.glb.gz",
        "source": "sc3d/piper_idle.glb",
        "sourceSha256": "44ec5c40c983593cc21caf1489cafeac0ad688889da4813b60e66a9c23409a63",
        "sha256": "ea197f9e2b22c6fb987fa95c211b6fab5c1a64278574b53c6d581fb010778cd6",
        "csvName": "SniperIdle",
        "sourceColumn": "IdleAnim",
        "startFrame": 1,
        "endFrame": 41,
        "speed": 1.0,
        "looping": true,
        "priority": "",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 42.0,
          "frameRate": 30.0,
          "keyframeCount": 43,
          "staticPose": false
        }
      },
      "walk": {
        "file": "piper_walk-111b2ba03dc5.glb.gz",
        "source": "sc3d/piper_walk.glb",
        "sourceSha256": "01596c129475af1cc852cc024f929190f971b70549c62b9fb6e7de2cb2dc5f06",
        "sha256": "2a42ca1256b7feb52f8baba9169f3bbf0518c87674d0c16e72ca40cdcc130df2",
        "csvName": "SniperWalk",
        "sourceColumn": "WalkAnim",
        "startFrame": 1,
        "endFrame": 20,
        "speed": 1.0,
        "looping": true,
        "priority": "1",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 21.0,
          "frameRate": 30.0,
          "keyframeCount": 22,
          "staticPose": false
        }
      },
      "attack": {
        "file": "piper_attack-fd33ec8a2bb8.glb.gz",
        "source": "sc3d/piper_attack.glb",
        "sourceSha256": "7e6ae2701f1e29e17e94b184d31c40e5c5ac75aec9a10138589cbaf946fc6eb1",
        "sha256": "1f0ad0c2c0e8fdb026a464cbd13d547c0487972c7c08a1d9f47e960f32f4971e",
        "csvName": "SniperAttack",
        "sourceColumn": "PrimarySkillAnim",
        "startFrame": 1,
        "endFrame": 12,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#4+L_upperLeg_s#0+R_upperLeg_s#0+R_dress_01_s#0+L_dress_01_s#0+F_dress_01_s#0+B_dress_01_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 42.0,
          "frameRate": 30.0,
          "keyframeCount": 43,
          "staticPose": false
        }
      },
      "recoil": {
        "file": "piper_attack-fd33ec8a2bb8.glb.gz",
        "source": "sc3d/piper_attack.glb",
        "sourceSha256": "7e6ae2701f1e29e17e94b184d31c40e5c5ac75aec9a10138589cbaf946fc6eb1",
        "sha256": "1f0ad0c2c0e8fdb026a464cbd13d547c0487972c7c08a1d9f47e960f32f4971e",
        "csvName": "SniperRecoil",
        "sourceColumn": "PrimarySkillRecoilAnim",
        "startFrame": 1,
        "endFrame": 25,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#5+L_upperLeg_s#0+R_upperLeg_s#0+R_dress_01_s#0+L_dress_01_s#0+F_dress_01_s#0+B_dress_01_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 42.0,
          "frameRate": 30.0,
          "keyframeCount": 43,
          "staticPose": false
        }
      }
    },
    "csv": {
      "attack": {
        "StartFrame": "1",
        "EndFrame": "12",
        "Speed": "",
        "FadingTimeMs": "",
        "Looping": ""
      },
      "recoil": {
        "StartFrame": "1",
        "EndFrame": "25",
        "Speed": "",
        "FadingTimeMs": "200",
        "Looping": ""
      }
    },
    "skills": {
      "20000036": {
        "name": "SniperWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": null,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      }
    },
    "attackLocksAttackAngle": true
  },
  "16000020": {
    "resourceId": 16000020,
    "skinId": 29000042,
    "confName": "FrankDefault",
    "weaponSkillId": 20000055,
    "context": {
      "characterType": 0,
      "uniqueProperty": 61,
      "hasSkillOverrides": false,
      "weaponSkillId": 20000055
    },
    "geo": {
      "file": "frank_geo-717446ac2a9e.glb.gz",
      "sourceSha256": "33aed50731bf8fde19b07ab1860fb3ce60f5ac62a096e1b101c45cb66cd66914",
      "sha256": "b43ba1d29f376592d3f93b5641bfd0c426dc260db84c2cdf6b867b5814569421"
    },
    "clips": {
      "idle": {
        "file": "frank_idle-6fcf53b9e41c.glb.gz",
        "source": "sc3d/frank_idle.glb",
        "sourceSha256": "625b522c75dd968eac57e4dc6a51c0158b87f311539051f45ab399d8b484f16e",
        "sha256": "73fa9ed9f981844333744116f4020a28f2ff5b5897ede1b0b22032f48ad74ff5",
        "csvName": "FrankIdle",
        "sourceColumn": "IdleAnim",
        "startFrame": 0,
        "endFrame": -1,
        "speed": 1.0,
        "looping": true,
        "priority": "",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 60.0,
          "frameRate": 30.0,
          "keyframeCount": 61,
          "staticPose": false
        }
      },
      "walk": {
        "file": "frank_walk-b1c2f17f7aa8.glb.gz",
        "source": "sc3d/frank_walk.glb",
        "sourceSha256": "86b41b11857f733706e27b0efad18d752f66158b0c6bd83583eb20f2c08cd76d",
        "sha256": "c9d5a00af88f75a92fc7c85d1fc08f19a1114e1604e02ee85a0da3f5b8b58871",
        "csvName": "FrankWalk",
        "sourceColumn": "WalkAnim",
        "startFrame": 1,
        "endFrame": 29,
        "speed": 1.2,
        "looping": true,
        "priority": "5",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 30.0,
          "frameRate": 30.0,
          "keyframeCount": 31,
          "staticPose": false
        }
      },
      "attack": {
        "file": "frank_attack-b7ef87cf842f.glb.gz",
        "source": "sc3d/frank_attack.glb",
        "sourceSha256": "eeb9aa249ef0a0ad80d691f7d731eca528a794520cb80ef6b0f5e3eabc049627",
        "sha256": "7a96f2c5a7c32a66ba3216dcb503f911b29657fc211b3792310f964c2dedb61d",
        "csvName": "FrankPrimary",
        "sourceColumn": "PrimarySkillAnim",
        "startFrame": 1,
        "endFrame": 45,
        "speed": 1.0,
        "looping": false,
        "priority": "5",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 45.0,
          "frameRate": 30.0,
          "keyframeCount": 46,
          "staticPose": false
        }
      },
      "recoil": {
        "file": "frank_attack-b7ef87cf842f.glb.gz",
        "source": "sc3d/frank_attack.glb",
        "sourceSha256": "eeb9aa249ef0a0ad80d691f7d731eca528a794520cb80ef6b0f5e3eabc049627",
        "sha256": "7a96f2c5a7c32a66ba3216dcb503f911b29657fc211b3792310f964c2dedb61d",
        "csvName": "FrankRecoil",
        "sourceColumn": "PrimarySkillRecoilAnim",
        "startFrame": 22,
        "endFrame": 35,
        "speed": 1.0,
        "looping": false,
        "priority": "5",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 45.0,
          "frameRate": 30.0,
          "keyframeCount": 46,
          "staticPose": false
        }
      }
    },
    "csv": {
      "attack": {
        "StartFrame": "1",
        "EndFrame": "45",
        "Speed": "",
        "FadingTimeMs": "100",
        "Looping": ""
      },
      "recoil": {
        "StartFrame": "22",
        "EndFrame": "35",
        "Speed": "",
        "FadingTimeMs": "200",
        "Looping": ""
      }
    },
    "skills": {
      "20000055": {
        "name": "HammerDudeWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": 20000442,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      },
      "20000442": {
        "name": "HammerDudeOverchargedWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": null,
        "defaultSkin": "",
        "attackAnimationSpeed": 35
      }
    },
    "attackLocksAttackAngle": false
  },
  "16000026": {
    "resourceId": 16000026,
    "skinId": 29000081,
    "confName": "BaseballDefault",
    "weaponSkillId": 20000070,
    "context": {
      "characterType": 0,
      "uniqueProperty": 69,
      "hasSkillOverrides": false,
      "weaponSkillId": 20000070
    },
    "geo": {
      "file": "bibi_redux_geo-728bd04f89da.glb.gz",
      "sourceSha256": "ba4277381bab0378ceff5e4860ef664b102e50845a0a28dc23903a0a3f8c73eb",
      "sha256": "c7481b295fbe9c18e42bffcffe987cc5acf2a537d6436b4183bc430468ed388e"
    },
    "clips": {
      "idle": {
        "file": "bibi_idle-ff0cf00d4f5b.glb.gz",
        "source": "sc3d/bibi_idle.glb",
        "sourceSha256": "e17d616c2c378b87cde1b546a3c71c1b8c97af583887d303d8c1e400c36eecc9",
        "sha256": "71484d66837d6daf2edd21569ff57d83b8ac17df951d513b65d5b94b949c9ff2",
        "csvName": "BibiIdle",
        "sourceColumn": "IdleAnim",
        "startFrame": 1,
        "endFrame": 29,
        "speed": 1.0,
        "looping": true,
        "priority": "",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 30.0,
          "frameRate": 30.0,
          "keyframeCount": 31,
          "staticPose": false
        }
      },
      "walk": {
        "file": "bibi_run-86f095a6bf84.glb.gz",
        "source": "sc3d/bibi_run.glb",
        "sourceSha256": "111eb453d7c753f740f3bc5911d05338e0e872e61e774ce961f77af6c77f136f",
        "sha256": "bd50e9b1e2a689e1e0aa20dff950a28878edcef5dced60883d93753659a8cd34",
        "csvName": "BibiWalk",
        "sourceColumn": "WalkAnim",
        "startFrame": 1,
        "endFrame": 29,
        "speed": 1.0,
        "looping": true,
        "priority": "1",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 30.0,
          "frameRate": 30.0,
          "keyframeCount": 31,
          "staticPose": false
        }
      },
      "attack": {
        "file": "bibi_attack-579ec649ffc5.glb.gz",
        "source": "sc3d/bibi_attack.glb",
        "sourceSha256": "5cda060c76af93d0035e15153384e644d50eba02db4d2da119e71849da0c1797",
        "sha256": "2237f485e5f5108de89deb461f2adac1f94f9bfce69b2b21e9c27a5cd22fe46e",
        "csvName": "BibiPrimary",
        "sourceColumn": "PrimarySkillAnim",
        "startFrame": 1,
        "endFrame": 51,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#4+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0,
          "lastFrame": 52,
          "frameRate": 30,
          "keyframeCount": 53,
          "staticPose": false
        }
      },
      "recoil": {
        "file": "bibi_attack-579ec649ffc5.glb.gz",
        "source": "sc3d/bibi_attack.glb",
        "sourceSha256": "5cda060c76af93d0035e15153384e644d50eba02db4d2da119e71849da0c1797",
        "sha256": "2237f485e5f5108de89deb461f2adac1f94f9bfce69b2b21e9c27a5cd22fe46e",
        "csvName": "BibiRecoil",
        "sourceColumn": "PrimarySkillRecoilAnim",
        "startFrame": 22,
        "endFrame": 51,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#4+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0,
          "lastFrame": 52,
          "frameRate": 30,
          "keyframeCount": 53,
          "staticPose": false
        }
      }
    },
    "csv": {
      "attack": {
        "StartFrame": "1",
        "EndFrame": "51",
        "Speed": "",
        "FadingTimeMs": "100",
        "Looping": ""
      },
      "recoil": {
        "StartFrame": "22",
        "EndFrame": "51",
        "Speed": "",
        "FadingTimeMs": "100",
        "Looping": ""
      }
    },
    "skills": {
      "20000070": {
        "name": "BaseballWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": 20000575,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      },
      "20000575": {
        "name": "BaseballOverchargedWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": null,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      }
    },
    "attackLocksAttackAngle": false
  },
  "16000030": {
    "resourceId": 16000030,
    "skinId": 29000119,
    "confName": "MummyDefault",
    "weaponSkillId": 20000080,
    "context": {
      "characterType": 0,
      "uniqueProperty": 0,
      "hasSkillOverrides": false,
      "weaponSkillId": 20000080
    },
    "geo": {
      "file": "emz_redux_geo-4c545710d4cb.glb.gz",
      "sourceSha256": "e684dd2683cab3e09256ca1b0a16b99fbeb203ec2640de87fb9c2c2aa40ed087",
      "sha256": "9b8d1c70516774aea72fcc72db6213f587dbb148bc8aee3ccbbec3d43e0086fe"
    },
    "clips": {
      "idle": {
        "file": "emz_idle-7b5ab6a662e8.glb.gz",
        "source": "sc3d/emz_idle.glb",
        "sourceSha256": "18bb5811be86caec57ca1ef93a8dda550939e6961108346ca79e9cdc27256135",
        "sha256": "39bda304902eb2837b5bafa7a49f266476513af926bbb648ed7c0f6c77a59240",
        "csvName": "EmzIdle",
        "sourceColumn": "IdleAnim",
        "startFrame": 0,
        "endFrame": -1,
        "speed": 1.0,
        "looping": true,
        "priority": "",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 40.0,
          "frameRate": 30.0,
          "keyframeCount": 41,
          "staticPose": false
        }
      },
      "walk": {
        "file": "emz_walk-4fb5a2669f5a.glb.gz",
        "source": "sc3d/emz_walk.glb",
        "sourceSha256": "024d6f430c314dac418c28de20aa05bf2550aabe4399adb103a888300b1b06fa",
        "sha256": "18f006cf4344d4103b2229de5209b1f106b94d607b700d55c826c533f7a42870",
        "csvName": "EmzWalk",
        "sourceColumn": "WalkAnim",
        "startFrame": 0,
        "endFrame": 29,
        "speed": 1.0,
        "looping": true,
        "priority": "1",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 30.0,
          "frameRate": 30.0,
          "keyframeCount": 31,
          "staticPose": false
        }
      },
      "attack": {
        "file": "emz_attack-2c6e6509f86c.glb.gz",
        "source": "sc3d/emz_attack.glb",
        "sourceSha256": "b6502bcad169137ebe1fdf0c037fbf76b68534897129198eb0248223484cd6e6",
        "sha256": "d1e6f5b4b5d332e77fa8b609081e45b1e84212525dcc0850b85bf2888b860e5d",
        "csvName": "EmzPrimary",
        "sourceColumn": "PrimarySkillAnim",
        "startFrame": 2,
        "endFrame": 6,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#5+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 30.0,
          "frameRate": 30.0,
          "keyframeCount": 31,
          "staticPose": false
        }
      },
      "recoil": {
        "file": "emz_attack-2c6e6509f86c.glb.gz",
        "source": "sc3d/emz_attack.glb",
        "sourceSha256": "b6502bcad169137ebe1fdf0c037fbf76b68534897129198eb0248223484cd6e6",
        "sha256": "d1e6f5b4b5d332e77fa8b609081e45b1e84212525dcc0850b85bf2888b860e5d",
        "csvName": "EmzRecoil",
        "sourceColumn": "PrimarySkillRecoilAnim",
        "startFrame": 7,
        "endFrame": 22,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#5+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 30.0,
          "frameRate": 30.0,
          "keyframeCount": 31,
          "staticPose": false
        }
      }
    },
    "csv": {
      "attack": {
        "StartFrame": "2",
        "EndFrame": "6",
        "Speed": "",
        "FadingTimeMs": "",
        "Looping": ""
      },
      "recoil": {
        "StartFrame": "7",
        "EndFrame": "22",
        "Speed": "",
        "FadingTimeMs": "100",
        "Looping": ""
      }
    },
    "skills": {
      "20000080": {
        "name": "MummyWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": 20000441,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      },
      "20000441": {
        "name": "MummyOverchargedWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": null,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      }
    },
    "attackLocksAttackAngle": true
  },
  "16000034": {
    "resourceId": 16000034,
    "skinId": 29000142,
    "confName": "DrillerDefault",
    "weaponSkillId": 20000096,
    "context": {
      "characterType": 0,
      "uniqueProperty": 65,
      "hasSkillOverrides": false,
      "weaponSkillId": 20000096
    },
    "geo": {
      "file": "jacky_geo-980e9952c445.glb.gz",
      "sourceSha256": "db3b368715347ac94ccf352ad323aadb64207ebefaf14ae324bad07dd39de661",
      "sha256": "9708fbb9d6eba36130a5222c25d7dd59c8b4a04c13ca3bd5a9d0ea4aec303ae3"
    },
    "clips": {
      "idle": {
        "file": "jacky_idle-0eee79dfccbc.glb.gz",
        "source": "sc3d/jacky_idle.glb",
        "sourceSha256": "ab09faa0bc9fe1b5871a29fcf9425dc58f6b5b9b859001ab371f72dec339305d",
        "sha256": "545826fb00e782f6b41289944e6b02c394ede0c9d1795d9ae403aaf9497e55a7",
        "csvName": "JackyIdle",
        "sourceColumn": "IdleAnim",
        "startFrame": 1,
        "endFrame": 45,
        "speed": 1.0,
        "looping": true,
        "priority": "",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 45.0,
          "frameRate": 30.0,
          "keyframeCount": 46,
          "staticPose": false
        }
      },
      "walk": {
        "file": "jacky_walk-94e083d33eb8.glb.gz",
        "source": "sc3d/jacky_walk.glb",
        "sourceSha256": "3581794baf44071fbe8a79bdcfad7c256bee5fc4b1d69f9bd36f4c105871294c",
        "sha256": "edb599d8a654f7e6c5d07576eeecb58a58f7d29b3371e929f1eb0ae99b788904",
        "csvName": "JackyWalk",
        "sourceColumn": "WalkAnim",
        "startFrame": 1,
        "endFrame": -1,
        "speed": 1.0,
        "looping": true,
        "priority": "1",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 25.0,
          "frameRate": 30.0,
          "keyframeCount": 26,
          "staticPose": false
        }
      },
      "attack": {
        "file": "jacky_attack-d26ed4d29b31.glb.gz",
        "source": "sc3d/jacky_attack.glb",
        "sourceSha256": "2a1891b6c8254797cdf90ba672c03a6bc54cbdaba0a28f9fcb838000b885ade6",
        "sha256": "85a3930559288ec4d4c99f9a72a421c739b1fd601e1d6a8be33534d6c08bfe4e",
        "csvName": "JackyAttack",
        "sourceColumn": "PrimarySkillAnim",
        "startFrame": 6,
        "endFrame": 20,
        "speed": 1.0,
        "looping": true,
        "priority": "3",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 30.0,
          "frameRate": 30.0,
          "keyframeCount": 31,
          "staticPose": false
        }
      },
      "recoil": {
        "file": "jacky_attack-d26ed4d29b31.glb.gz",
        "source": "sc3d/jacky_attack.glb",
        "sourceSha256": "2a1891b6c8254797cdf90ba672c03a6bc54cbdaba0a28f9fcb838000b885ade6",
        "sha256": "85a3930559288ec4d4c99f9a72a421c739b1fd601e1d6a8be33534d6c08bfe4e",
        "csvName": "JackyRecoil",
        "sourceColumn": "PrimarySkillRecoilAnim",
        "startFrame": 6,
        "endFrame": 20,
        "speed": 1.0,
        "looping": false,
        "priority": "4",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 30.0,
          "frameRate": 30.0,
          "keyframeCount": 31,
          "staticPose": false
        }
      }
    },
    "csv": {
      "attack": {
        "StartFrame": "6",
        "EndFrame": "20",
        "Speed": "",
        "FadingTimeMs": "",
        "Looping": "true"
      },
      "recoil": {
        "StartFrame": "6",
        "EndFrame": "20",
        "Speed": "",
        "FadingTimeMs": "100",
        "Looping": ""
      }
    },
    "skills": {
      "20000096": {
        "name": "DrillerWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": null,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      }
    },
    "attackLocksAttackAngle": false
  },
  "16000051": {
    "resourceId": 16000051,
    "skinId": 29000352,
    "confName": "KnightDefault",
    "weaponSkillId": 20000157,
    "context": {
      "characterType": 0,
      "uniqueProperty": 1,
      "hasSkillOverrides": false,
      "weaponSkillId": 20000157
    },
    "geo": {
      "file": "ash_geo-419d01e4d287.glb.gz",
      "sourceSha256": "4a47c4919b05ae099ecbfcde4425c2949f8e59991f0d9c72eb88f970ccc3c39b",
      "sha256": "fabcccc1c5c70333a3760521db8b6b35b1578cda8d9d0a4a18e13d4a07de8722"
    },
    "clips": {
      "idle": {
        "file": "ash_idle-7bb2b881eefd.glb.gz",
        "source": "sc3d/ash_idle.glb",
        "sourceSha256": "217556abbece0a9686fc13e139ce937c53501946b01218279bb1c54eb55aa871",
        "sha256": "7b0b75e01ac5cc7256f712a025723a98b5192fe1b56eaa7df413f48f5870f573",
        "csvName": "AshIdle",
        "sourceColumn": "IdleAnim",
        "startFrame": 0,
        "endFrame": -1,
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
        "file": "ash_walk-299c481f285d.glb.gz",
        "source": "sc3d/ash_walk.glb",
        "sourceSha256": "1f0203432b5a9971edef8c04adc1a88f79b604751de7413a3513faf1ddb56973",
        "sha256": "e49b90713745fa3dea3e36448f89a28db6b983898ab459112235d2353eb43b69",
        "csvName": "AshWalk",
        "sourceColumn": "WalkAnim",
        "startFrame": 0,
        "endFrame": -1,
        "speed": 1.0,
        "looping": true,
        "priority": "",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 21.0,
          "frameRate": 30.0,
          "keyframeCount": 22,
          "staticPose": false
        }
      },
      "attack": {
        "file": "ash_attack-94035acfd904.glb.gz",
        "source": "sc3d/ash_attack.glb",
        "sourceSha256": "5a42ebc51bead2b23f59a54d4a4c9eeba69e00bbfc4cce604931625e7f287e9b",
        "sha256": "d148ec0433fc410f3fba0fa2a29bdd005167ec1fbb68622e53ba42f98d13e82a",
        "csvName": "AshAttack",
        "sourceColumn": "PrimarySkillAnim",
        "startFrame": 5,
        "endFrame": 20,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#3+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 48.0,
          "frameRate": 30.0,
          "keyframeCount": 49,
          "staticPose": false
        }
      },
      "recoil": {
        "file": "ash_attack-94035acfd904.glb.gz",
        "source": "sc3d/ash_attack.glb",
        "sourceSha256": "5a42ebc51bead2b23f59a54d4a4c9eeba69e00bbfc4cce604931625e7f287e9b",
        "sha256": "d148ec0433fc410f3fba0fa2a29bdd005167ec1fbb68622e53ba42f98d13e82a",
        "csvName": "AshRecoil",
        "sourceColumn": "PrimarySkillRecoilAnim",
        "startFrame": 21,
        "endFrame": 35,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#4+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 48.0,
          "frameRate": 30.0,
          "keyframeCount": 49,
          "staticPose": false
        }
      }
    },
    "csv": {
      "attack": {
        "StartFrame": "5",
        "EndFrame": "20",
        "Speed": "",
        "FadingTimeMs": "",
        "Looping": ""
      },
      "recoil": {
        "StartFrame": "21",
        "EndFrame": "35",
        "Speed": "",
        "FadingTimeMs": "100",
        "Looping": ""
      }
    },
    "skills": {
      "20000157": {
        "name": "KnightWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": null,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      }
    },
    "attackLocksAttackAngle": true
  },
  "16000052": {
    "resourceId": 16000052,
    "skinId": 29000360,
    "confName": "MechaDudeDefault",
    "weaponSkillId": 20000159,
    "context": {
      "characterType": 0,
      "uniqueProperty": 83,
      "hasSkillOverrides": false,
      "weaponSkillId": 20000159
    },
    "geo": {
      "file": "meg_geo-ea0b6b3240ef.glb.gz",
      "sourceSha256": "d1e3400e7f09b0a702e0d2adbca6ae2e62f24893f124acff5b956f8a94916d17",
      "sha256": "a29b52fa1127dc0b6f639e84587415996034c9d2f3802ee496ed11d0a6373e65"
    },
    "clips": {
      "idle": {
        "file": "meg_idle-ba52e363979b.glb.gz",
        "source": "sc3d/meg_idle.glb",
        "sourceSha256": "9d0374e41fc18e0d67275179f1a1a6935335020e538b28309b650507d4580c62",
        "sha256": "7d47185ab4bf92f312b1c7e419d5711d9c27702eb98c6e58dedb7f4a5c6b7762",
        "csvName": "MegIdle",
        "sourceColumn": "IdleAnim",
        "startFrame": 0,
        "endFrame": -1,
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
        "file": "meg_walk-96bf2dcdcf86.glb.gz",
        "source": "sc3d/meg_walk.glb",
        "sourceSha256": "5a9e77e244b8975021f9f3a3fa6be1c295b15122f201b0f73fd36499cd588fd5",
        "sha256": "275b481882a20527a0970bc62ddd0a77589422445ed08799445e26438782d9d6",
        "csvName": "MegWalk",
        "sourceColumn": "WalkAnim",
        "startFrame": 0,
        "endFrame": -1,
        "speed": 1.0,
        "looping": true,
        "priority": "1",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 20.0,
          "frameRate": 30.0,
          "keyframeCount": 21,
          "staticPose": false
        }
      },
      "attack": {
        "file": "meg_attack-b5d5c215cc33.glb.gz",
        "source": "sc3d/meg_attack.glb",
        "sourceSha256": "09cf8a5a34ce21bd8afed78109365cea43a04cc68d4e84c51df35c77dc0961d0",
        "sha256": "6cf7490a31a23f9ccc9e8b3e7c20d588a01adef0092573bda03d4b446ef50881",
        "csvName": "MegAttack",
        "sourceColumn": "PrimarySkillAnim",
        "startFrame": 0,
        "endFrame": 4,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#3+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 23.0,
          "frameRate": 30.0,
          "keyframeCount": 24,
          "staticPose": false
        }
      },
      "recoil": {
        "file": "meg_attack-b5d5c215cc33.glb.gz",
        "source": "sc3d/meg_attack.glb",
        "sourceSha256": "09cf8a5a34ce21bd8afed78109365cea43a04cc68d4e84c51df35c77dc0961d0",
        "sha256": "6cf7490a31a23f9ccc9e8b3e7c20d588a01adef0092573bda03d4b446ef50881",
        "csvName": "MegRecoil",
        "sourceColumn": "PrimarySkillRecoilAnim",
        "startFrame": 4,
        "endFrame": 15,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#4+L_upperLeg_s#0+R_upperLeg_s#0",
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
        "StartFrame": "",
        "EndFrame": "4",
        "Speed": "",
        "FadingTimeMs": "50",
        "Looping": ""
      },
      "recoil": {
        "StartFrame": "4",
        "EndFrame": "15",
        "Speed": "",
        "FadingTimeMs": "50",
        "Looping": ""
      }
    },
    "skills": {
      "20000159": {
        "name": "MechaDudeWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": 20000669,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      },
      "20000669": {
        "name": "MechaDudeWeaponOverChargedBuddy",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": null,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      }
    },
    "attackLocksAttackAngle": true
  },
  "16000053": {
    "resourceId": 16000053,
    "skinId": 29000396,
    "confName": "DuplicatorDefault",
    "weaponSkillId": 20000163,
    "context": {
      "characterType": 0,
      "uniqueProperty": 29,
      "hasSkillOverrides": false,
      "weaponSkillId": 20000163
    },
    "geo": {
      "file": "lolla_geo-ef98b46bd986.glb.gz",
      "sourceSha256": "7b77235192e0f1e515b868381d56a8847dc5931c4585f3f5b620807e3a8ed07f",
      "sha256": "569aef8dc21528beaea3d4503f3d307f4a1623a0a2e1216bc1106cac9eddc232"
    },
    "clips": {
      "idle": {
        "file": "lolla_idle-11c08dbd8dda.glb.gz",
        "source": "sc3d/lolla_idle.glb",
        "sourceSha256": "06ac19f83c9deabca427aa4bbfb50c66b7a9a128ad97a62aa3fbecefcbe9d90e",
        "sha256": "64d8ac0ada0d98ef3339dfb5784fd0c5a3d90782dd1ed08c3a8811472161c1c3",
        "csvName": "LollaIdle",
        "sourceColumn": "IdleAnim",
        "startFrame": 0,
        "endFrame": -1,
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
        "file": "lolla_walk-3546c5f4c2c4.glb.gz",
        "source": "sc3d/lolla_walk.glb",
        "sourceSha256": "4a8ac112eda4f6537dd6d629ed13989961ab84335d596fb6d50d2def1291557d",
        "sha256": "b0af6cf5eccd85a7546d8718502d5839822adeee73aade4fc3ea57d57c269991",
        "csvName": "LollaWalk",
        "sourceColumn": "WalkAnim",
        "startFrame": 0,
        "endFrame": -1,
        "speed": 1.0,
        "looping": true,
        "priority": "1",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 23.0,
          "frameRate": 30.0,
          "keyframeCount": 24,
          "staticPose": false
        }
      },
      "attack": {
        "file": "lolla_attack-4b930d48c69d.glb.gz",
        "source": "sc3d/lolla_attack.glb",
        "sourceSha256": "8d24383698df028a8859b6a00651483b27ba23cba2aa0ec8ba01bd6e3f472da2",
        "sha256": "5fb8156bc1eb63de29a29507971b1b08977aa5dd69ea9f937b26d2c2bc3982b0",
        "csvName": "LollaAttack",
        "sourceColumn": "PrimarySkillAnim",
        "startFrame": 0,
        "endFrame": 4,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#3+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 23.0,
          "frameRate": 30.0,
          "keyframeCount": 24,
          "staticPose": false
        }
      },
      "recoil": {
        "file": "lolla_attack-4b930d48c69d.glb.gz",
        "source": "sc3d/lolla_attack.glb",
        "sourceSha256": "8d24383698df028a8859b6a00651483b27ba23cba2aa0ec8ba01bd6e3f472da2",
        "sha256": "5fb8156bc1eb63de29a29507971b1b08977aa5dd69ea9f937b26d2c2bc3982b0",
        "csvName": "LollaRecoil",
        "sourceColumn": "PrimarySkillRecoilAnim",
        "startFrame": 5,
        "endFrame": 17,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#4+L_upperLeg_s#0+R_upperLeg_s#0",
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
        "StartFrame": "",
        "EndFrame": "4",
        "Speed": "",
        "FadingTimeMs": "50",
        "Looping": ""
      },
      "recoil": {
        "StartFrame": "5",
        "EndFrame": "17",
        "Speed": "",
        "FadingTimeMs": "100",
        "Looping": ""
      }
    },
    "skills": {
      "20000163": {
        "name": "DuplicatorWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": null,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      }
    },
    "attackLocksAttackAngle": true
  },
  "16000061": {
    "resourceId": 16000061,
    "skinId": 29000560,
    "confName": "SoulCollectorDefault",
    "weaponSkillId": 20000186,
    "context": {
      "characterType": 0,
      "uniqueProperty": 10,
      "hasSkillOverrides": false,
      "weaponSkillId": 20000186
    },
    "geo": {
      "file": "gus_geo-75be44ffd155.glb.gz",
      "sourceSha256": "dc62ca8c4ad2043033453d7771e5b7abd8d05449a45a06a4604c9ff7bfbe9496",
      "sha256": "3619e617b047e0db80170fd732b7e35251bb2e170318d573edd678c5bc06eb2f"
    },
    "clips": {
      "idle": {
        "file": "gus_idle-384170eee3ef.glb.gz",
        "source": "sc3d/gus_idle.glb",
        "sourceSha256": "f6233aead6285ae10db34e3f0dd5b8c137f23a08858af797feab660d048c7243",
        "sha256": "9e93c71a390953136750814bd7100dced23492891a1ebdaa42c21a3e6295d73a",
        "csvName": "GusIdle",
        "sourceColumn": "IdleAnim",
        "startFrame": 1,
        "endFrame": -1,
        "speed": 1.0,
        "looping": true,
        "priority": "",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 43.0,
          "frameRate": 30.0,
          "keyframeCount": 44,
          "staticPose": false
        }
      },
      "walk": {
        "file": "gus_run-bc2884598501.glb.gz",
        "source": "sc3d/gus_run.glb",
        "sourceSha256": "3cf12b8c398151d4ddd9ad60ef1602d5c6be1a9703c3f5c538afce859ed3bd44",
        "sha256": "19e44fd521b27fcc5d06c4ba353d51dc381f08b3a17d36b8235a48d61e867144",
        "csvName": "GusWalk",
        "sourceColumn": "WalkAnim",
        "startFrame": 1,
        "endFrame": 24,
        "speed": 1.0,
        "looping": true,
        "priority": "1",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 22.0,
          "frameRate": 30.0,
          "keyframeCount": 23,
          "staticPose": false
        }
      },
      "attack": {
        "file": "gus_attack-f4c2995711a5.glb.gz",
        "source": "sc3d/gus_attack.glb",
        "sourceSha256": "df3749fa17a8d5e59c6bb6432acf1664d0c2aed34f613ead4b3d00964b4f6cc4",
        "sha256": "8f17ae4ec4f2bcb81b06e408747e440a0a68902bd6640d22a87ef8183110fee1",
        "csvName": "GusPrimary",
        "sourceColumn": "PrimarySkillAnim",
        "startFrame": 0,
        "endFrame": 4,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#3+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 36.0,
          "frameRate": 30.0,
          "keyframeCount": 37,
          "staticPose": false
        }
      },
      "recoil": {
        "file": "gus_attack-f4c2995711a5.glb.gz",
        "source": "sc3d/gus_attack.glb",
        "sourceSha256": "df3749fa17a8d5e59c6bb6432acf1664d0c2aed34f613ead4b3d00964b4f6cc4",
        "sha256": "8f17ae4ec4f2bcb81b06e408747e440a0a68902bd6640d22a87ef8183110fee1",
        "csvName": "GusPrimaryRecoil",
        "sourceColumn": "PrimarySkillRecoilAnim",
        "startFrame": 0,
        "endFrame": 23,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#4+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 36.0,
          "frameRate": 30.0,
          "keyframeCount": 37,
          "staticPose": false
        }
      }
    },
    "csv": {
      "attack": {
        "StartFrame": "",
        "EndFrame": "4",
        "Speed": "",
        "FadingTimeMs": "",
        "Looping": ""
      },
      "recoil": {
        "StartFrame": "",
        "EndFrame": "23",
        "Speed": "",
        "FadingTimeMs": "250",
        "Looping": ""
      }
    },
    "skills": {
      "20000186": {
        "name": "SoulCollectorWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": 20000717,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      },
      "20000717": {
        "name": "SoulCollectorOverchargedWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": null,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      }
    },
    "attackLocksAttackAngle": true
  },
  "16000064": {
    "resourceId": 16000064,
    "skinId": 29000598,
    "confName": "DoorManDefault",
    "weaponSkillId": 20000199,
    "context": {
      "characterType": 0,
      "uniqueProperty": 0,
      "hasSkillOverrides": false,
      "weaponSkillId": 20000199
    },
    "geo": {
      "file": "gray_geo-13e98a46d334.glb.gz",
      "sourceSha256": "e0b711d3002935e3df1666a2aa9521cba74958fd69de3da21a7a94f6f1b8d6df",
      "sha256": "ada5e9d643d58702f3205f889b36228f0fffbfddf98a51a1bc01c247406deaf6"
    },
    "clips": {
      "idle": {
        "file": "gray_idle-879a49d28c45.glb.gz",
        "source": "sc3d/gray_idle.glb",
        "sourceSha256": "086a982abc4a1af87fd4027e6ab2290c00248851740f3bec84e566a814e48a5d",
        "sha256": "0e248fea73786d2e552414dbb9924208aa4accd3eccd2952f3d23c690ab1b656",
        "csvName": "DoorManDefaultIdle",
        "sourceColumn": "IdleAnim",
        "startFrame": 0,
        "endFrame": -1,
        "speed": 1.0,
        "looping": true,
        "priority": "",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 31.0,
          "frameRate": 30.0,
          "keyframeCount": 32,
          "staticPose": false
        }
      },
      "walk": {
        "file": "gray_walk-7a6cf89a91ba.glb.gz",
        "source": "sc3d/gray_walk.glb",
        "sourceSha256": "d3eabe84e23b96780542c9351a18fd8c9c986d20b8f56f80a341ff532b92bdcc",
        "sha256": "5c80029202768275e0238db6e37b2c98285b82e4f167b0d285e2f3c621281bb3",
        "csvName": "DoorManDefaultWalk",
        "sourceColumn": "WalkAnim",
        "startFrame": 0,
        "endFrame": -1,
        "speed": 1.25,
        "looping": true,
        "priority": "1",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 31.0,
          "frameRate": 30.0,
          "keyframeCount": 32,
          "staticPose": false
        }
      },
      "attack": {
        "file": "gray_attack-91251690dd72.glb.gz",
        "source": "sc3d/gray_attack.glb",
        "sourceSha256": "5214a77214e0a95025b51b2e3c0de083d4c96947c95c9f1f69f0695820cf7c1a",
        "sha256": "db3eb472a0a4b44a1d171b78d074c117b9f57185bf238d402d3983d51bbff2e3",
        "csvName": "DoorManDefaultPrimary",
        "sourceColumn": "PrimarySkillAnim",
        "startFrame": 15,
        "endFrame": 20,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#3+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 53.0,
          "frameRate": 30.0,
          "keyframeCount": 54,
          "staticPose": false
        }
      },
      "recoil": {
        "file": "gray_attack-91251690dd72.glb.gz",
        "source": "sc3d/gray_attack.glb",
        "sourceSha256": "5214a77214e0a95025b51b2e3c0de083d4c96947c95c9f1f69f0695820cf7c1a",
        "sha256": "db3eb472a0a4b44a1d171b78d074c117b9f57185bf238d402d3983d51bbff2e3",
        "csvName": "DoorManDefaultRecoil",
        "sourceColumn": "PrimarySkillRecoilAnim",
        "startFrame": 20,
        "endFrame": 30,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#4+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 53.0,
          "frameRate": 30.0,
          "keyframeCount": 54,
          "staticPose": false
        }
      }
    },
    "csv": {
      "attack": {
        "StartFrame": "15",
        "EndFrame": "20",
        "Speed": "",
        "FadingTimeMs": "50",
        "Looping": ""
      },
      "recoil": {
        "StartFrame": "20",
        "EndFrame": "30",
        "Speed": "",
        "FadingTimeMs": "200",
        "Looping": ""
      }
    },
    "skills": {
      "20000199": {
        "name": "DoorManWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": null,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      }
    },
    "attackLocksAttackAngle": false
  },
  "16000069": {
    "resourceId": 16000069,
    "skinId": 29000665,
    "confName": "FishTankDefault",
    "weaponSkillId": 20000214,
    "context": {
      "characterType": 0,
      "uniqueProperty": 14,
      "hasSkillOverrides": false,
      "weaponSkillId": 20000214
    },
    "geo": {
      "file": "fishtank_geo-2fdc7ff07b91.glb.gz",
      "sourceSha256": "da4038837d809956bcd0084730f5fc7bc5473d8a7e6ed282164446ba2f6df1c3",
      "sha256": "a1acebfc7c9c8ad41450c019e5f8a7e0073f772a526b59bcb58330b3d595733d"
    },
    "clips": {
      "idle": {
        "file": "fishtank_idle-e7cde54e1525.glb.gz",
        "source": "sc3d/fishtank_idle.glb",
        "sourceSha256": "e4b3be282f3976dc8a7ce0c141352d30ac93da41ed3a9f3b8adedc54d5c36a94",
        "sha256": "d2e060085e4c774edc8ef1db5af8e95ad61432996ec74df81161f17e3d10d35b",
        "csvName": "FishTankDefaultIdle",
        "sourceColumn": "IdleAnim",
        "startFrame": 0,
        "endFrame": -1,
        "speed": 1.0,
        "looping": true,
        "priority": "",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 48.0,
          "frameRate": 30.0,
          "keyframeCount": 49,
          "staticPose": false
        }
      },
      "walk": {
        "file": "fishtank_walk-7b125477ecf2.glb.gz",
        "source": "sc3d/fishtank_walk.glb",
        "sourceSha256": "ee1bfc9cf1790ad70b6e82331e71137c553add53cc91dc4c583b9605474ee66a",
        "sha256": "8aab3ede69f2d9b3fbd3c5d0c5caf5b721b9bc99d3d79ac1389bfcf4e8a32c3e",
        "csvName": "FishTankDefaultWalk",
        "sourceColumn": "WalkAnim",
        "startFrame": 0,
        "endFrame": -1,
        "speed": 1.25,
        "looping": true,
        "priority": "1",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 48.0,
          "frameRate": 30.0,
          "keyframeCount": 49,
          "staticPose": false
        }
      },
      "attack": {
        "file": "fishtank_lantern_attack-2b2203c846fb.glb.gz",
        "source": "sc3d/fishtank_lantern_attack.glb",
        "sourceSha256": "41be6d9936d89cac304056fa8526696efcc25160db19105a95f4619b9d733b78",
        "sha256": "cb1e0e8aa7493496276b0f4c6226a8b09918ab9b36897c348294e5add6e6e29d",
        "csvName": "FishTankDefaultPrimary",
        "sourceColumn": "PrimarySkillAnim",
        "startFrame": 16,
        "endFrame": 20,
        "speed": 1.0,
        "looping": false,
        "priority": "",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 38.0,
          "frameRate": 30.0,
          "keyframeCount": 39,
          "staticPose": false
        }
      },
      "recoil": {
        "file": "fishtank_attack-08fa7077115c.glb.gz",
        "source": "sc3d/fishtank_attack.glb",
        "sourceSha256": "b578d00839473e93a3110b90da70e8813c861fdf46169ce18f38b29cad48905e",
        "sha256": "5ac45266d9b5c1404f594c2a9ac8a4108eecbbc76c0d7169523f03191a0cdc82",
        "csvName": "FishTankDefaultRecoil",
        "sourceColumn": "PrimarySkillRecoilAnim",
        "startFrame": 16,
        "endFrame": 20,
        "speed": 1.0,
        "looping": false,
        "priority": "",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 48.0,
          "frameRate": 30.0,
          "keyframeCount": 49,
          "staticPose": false
        }
      }
    },
    "csv": {
      "attack": {
        "StartFrame": "16",
        "EndFrame": "20",
        "Speed": "",
        "FadingTimeMs": "100",
        "Looping": ""
      },
      "recoil": {
        "StartFrame": "16",
        "EndFrame": "20",
        "Speed": "",
        "FadingTimeMs": "100",
        "Looping": ""
      }
    },
    "skills": {
      "20000214": {
        "name": "FishTankWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": null,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      }
    },
    "attackLocksAttackAngle": false
  },
  "16000070": {
    "resourceId": 16000070,
    "skinId": 29000676,
    "confName": "DuelistDefault",
    "weaponSkillId": 20000216,
    "context": {
      "characterType": 0,
      "uniqueProperty": 15,
      "hasSkillOverrides": false,
      "weaponSkillId": 20000216
    },
    "geo": {
      "file": "cordelius_geo-c909b57a1884.glb.gz",
      "sourceSha256": "03f54e353c5f9e1d2390aadd40552ba7389791095f6d68724fe5ab85d809de75",
      "sha256": "11ebf2397613efe7fd2c569ef023d86e37f38573a2c3c59069b1fc7c6a71a5eb"
    },
    "clips": {
      "idle": {
        "file": "cordelius_idle-af6816120db4.glb.gz",
        "source": "sc3d/cordelius_idle.glb",
        "sourceSha256": "7d29a1b6144f14393a632b6418d312afb2c057be83090504b18f33657d088a1e",
        "sha256": "300ce2c618a00a4f163b12ede885cfcc57c9cda45f456b84ea49c362e3629a00",
        "csvName": "DuelistDefaultIdle",
        "sourceColumn": "IdleAnim",
        "startFrame": 1,
        "endFrame": 73,
        "speed": 1.0,
        "looping": true,
        "priority": "",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 73.0,
          "frameRate": 30.0,
          "keyframeCount": 74,
          "staticPose": false
        }
      },
      "walk": {
        "file": "cordelius_walk-4f05652539c7.glb.gz",
        "source": "sc3d/cordelius_walk.glb",
        "sourceSha256": "54e60499e6f9a9498c609b2b3e55cd9cfee94cb775c4e6275b8c8544a96e398b",
        "sha256": "8844b20630363ec1c1bcc1b41ec5a893be9ee7133b1457261b02a540bea012b6",
        "csvName": "DuelistDefaultWalk",
        "sourceColumn": "WalkAnim",
        "startFrame": 1,
        "endFrame": 23,
        "speed": 1.0,
        "looping": true,
        "priority": "1",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 23.0,
          "frameRate": 30.0,
          "keyframeCount": 24,
          "staticPose": false
        }
      },
      "attack": {
        "file": "cordelius_attack-7ffe43d2eea2.glb.gz",
        "source": "sc3d/cordelius_attack.glb",
        "sourceSha256": "f593fd8073005b2c066024dc5e39b57c82f7b1847294e263c60435834137b907",
        "sha256": "4e1f752e89802a9cb79b753888dd2a478f090ff869407f2d065587482a95abb8",
        "csvName": "DuelistDefaultAttack",
        "sourceColumn": "PrimarySkillAnim",
        "startFrame": 7,
        "endFrame": 24,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#4+L_upperLeg_s#0+R_upperLeg_s#0+R_dress_01_s#0+L_dress_01_s#0+F_dress_01_s#0+B_dress_01_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 24.0,
          "frameRate": 30.0,
          "keyframeCount": 25,
          "staticPose": false
        }
      },
      "recoil": {
        "file": "cordelius_attack-7ffe43d2eea2.glb.gz",
        "source": "sc3d/cordelius_attack.glb",
        "sourceSha256": "f593fd8073005b2c066024dc5e39b57c82f7b1847294e263c60435834137b907",
        "sha256": "4e1f752e89802a9cb79b753888dd2a478f090ff869407f2d065587482a95abb8",
        "csvName": "DuelistDefaultRecoil",
        "sourceColumn": "PrimarySkillRecoilAnim",
        "startFrame": 7,
        "endFrame": 24,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#4+L_upperLeg_s#0+R_upperLeg_s#0+R_dress_01_s#0+L_dress_01_s#0+F_dress_01_s#0+B_dress_01_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 24.0,
          "frameRate": 30.0,
          "keyframeCount": 25,
          "staticPose": false
        }
      }
    },
    "csv": {
      "attack": {
        "StartFrame": "7",
        "EndFrame": "24",
        "Speed": "",
        "FadingTimeMs": "200",
        "Looping": ""
      },
      "recoil": {
        "StartFrame": "7",
        "EndFrame": "24",
        "Speed": "",
        "FadingTimeMs": "200",
        "Looping": ""
      }
    },
    "skills": {
      "20000216": {
        "name": "DuelistWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": null,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      }
    },
    "attackLocksAttackAngle": false
  },
  "16000071": {
    "resourceId": 16000071,
    "skinId": 29000677,
    "confName": "ReviverDefault",
    "weaponSkillId": 20000218,
    "context": {
      "characterType": 0,
      "uniqueProperty": 16,
      "hasSkillOverrides": false,
      "weaponSkillId": 20000218
    },
    "geo": {
      "file": "doug_geo-3d9ad2015d87.glb.gz",
      "sourceSha256": "1d301a180c7614a270621b7ea999d24ba8e99db3f40e2fa83f6ead821d1b2222",
      "sha256": "a5c03b5822d7e73136f38803c017729762edfa4e6e0389cdbc6f0111f94329f3"
    },
    "clips": {
      "idle": {
        "file": "doug_idle-828b69801294.glb.gz",
        "source": "sc3d/doug_idle.glb",
        "sourceSha256": "1c6e8f459f050d94262c7e8ae61744187d23087b048426b89475f5acdbff286f",
        "sha256": "fc9a638332eca81bbfc41295bcb1ba1b14cd483bf2bda70e95f5c65a5f6c684c",
        "csvName": "ReviverDefaultIdle",
        "sourceColumn": "IdleAnim",
        "startFrame": 1,
        "endFrame": 28,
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
        "file": "doug_walk-862b6143ad3c.glb.gz",
        "source": "sc3d/doug_walk.glb",
        "sourceSha256": "10e584c4c75920514035ebecac089fd09c82787361288f83c3edc18240dc40bf",
        "sha256": "599a16c4bc2b2c3a30e8e47462e0e795e5ee41f9ceeb048f52b134faf2499662",
        "csvName": "ReviverDefaultWalk",
        "sourceColumn": "WalkAnim",
        "startFrame": 1,
        "endFrame": -1,
        "speed": 1.0,
        "looping": true,
        "priority": "1",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 19.0,
          "frameRate": 30.0,
          "keyframeCount": 20,
          "staticPose": false
        }
      },
      "attack": {
        "file": "doug_attack-6881b3d7f775.glb.gz",
        "source": "sc3d/doug_attack.glb",
        "sourceSha256": "b36470377fd8c2f9f2af6579cbeb38bedd84ca8f8103bc0dfbf4a51477d4394c",
        "sha256": "2fae1253397217cb84ca002ff69a8a47a27fcfff83149d1414953cdc0ed4d8f7",
        "csvName": "ReviverDefaultAttack",
        "sourceColumn": "PrimarySkillAnim",
        "startFrame": 6,
        "endFrame": 20,
        "speed": 1.0,
        "looping": false,
        "priority": "3",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 19.0,
          "frameRate": 30.0,
          "keyframeCount": 20,
          "staticPose": false
        }
      },
      "recoil": {
        "file": "doug_attack-6881b3d7f775.glb.gz",
        "source": "sc3d/doug_attack.glb",
        "sourceSha256": "b36470377fd8c2f9f2af6579cbeb38bedd84ca8f8103bc0dfbf4a51477d4394c",
        "sha256": "2fae1253397217cb84ca002ff69a8a47a27fcfff83149d1414953cdc0ed4d8f7",
        "csvName": "ReviverDefaultRecoil",
        "sourceColumn": "PrimarySkillRecoilAnim",
        "startFrame": 6,
        "endFrame": 20,
        "speed": 1.0,
        "looping": false,
        "priority": "4",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 19.0,
          "frameRate": 30.0,
          "keyframeCount": 20,
          "staticPose": false
        }
      }
    },
    "csv": {
      "attack": {
        "StartFrame": "6",
        "EndFrame": "20",
        "Speed": "",
        "FadingTimeMs": "",
        "Looping": ""
      },
      "recoil": {
        "StartFrame": "6",
        "EndFrame": "20",
        "Speed": "",
        "FadingTimeMs": "100",
        "Looping": ""
      }
    },
    "skills": {
      "20000218": {
        "name": "ReviverWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": null,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      }
    },
    "attackLocksAttackAngle": false
  },
  "16000072": {
    "resourceId": 16000072,
    "skinId": 29000696,
    "confName": "CookerDefault",
    "weaponSkillId": 20000220,
    "context": {
      "characterType": 0,
      "uniqueProperty": 17,
      "hasSkillOverrides": false,
      "weaponSkillId": 20000220
    },
    "geo": {
      "file": "pearl_geo-3afa98e6a487.glb.gz",
      "sourceSha256": "1ece8643fada22c4037cb9e9103f56bba44ab351c028d1305bccfbb1d03b910d",
      "sha256": "4de68ba7b6359a14bbfac7f874b338d8a883b2b1e3dc04de68b94936b4e32b77"
    },
    "clips": {
      "idle": {
        "file": "pearl_idle-f70a65438f69.glb.gz",
        "source": "sc3d/pearl_idle.glb",
        "sourceSha256": "814824adbae9a86fca35e5253039fdfb948826e9aa31a3cf292519d152851cbf",
        "sha256": "f7ff20429ec4adec27feb07ce2eb4a0960776358f9b43e0d64f7083a39bc53ff",
        "csvName": "CookerDefaultIdle",
        "sourceColumn": "IdleAnim",
        "startFrame": 0,
        "endFrame": -1,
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
        "file": "pearl_walk-91900e58be0e.glb.gz",
        "source": "sc3d/pearl_walk.glb",
        "sourceSha256": "70b8f0400b4ed1e1be72bd7187d69398e7fe2eacad81ecc8e69c4ed2f82676ec",
        "sha256": "6c45e122f7a9e0841428b52fb7233267b59377eeaa73fc260e5f204828bdd907",
        "csvName": "CookerDefaultWalk",
        "sourceColumn": "WalkAnim",
        "startFrame": 0,
        "endFrame": -1,
        "speed": 1.0,
        "looping": true,
        "priority": "",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 19.0,
          "frameRate": 30.0,
          "keyframeCount": 20,
          "staticPose": false
        }
      },
      "attack": {
        "file": "pearl_attack-c808179cec93.glb.gz",
        "source": "sc3d/pearl_attack.glb",
        "sourceSha256": "c1c48d8e121359438eccd3dd4558b630c5dd037988edae182c4017e664d4eb6b",
        "sha256": "1477ff63017e038409bfa64174f2e6ceb5d524cac41ecdc0574cfc74c66527b1",
        "csvName": "CookerDefaultAttack",
        "sourceColumn": "PrimarySkillAnim",
        "startFrame": 5,
        "endFrame": 20,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#3+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 25.0,
          "frameRate": 30.0,
          "keyframeCount": 26,
          "staticPose": false
        }
      },
      "recoil": {
        "file": "pearl_attack-c808179cec93.glb.gz",
        "source": "sc3d/pearl_attack.glb",
        "sourceSha256": "c1c48d8e121359438eccd3dd4558b630c5dd037988edae182c4017e664d4eb6b",
        "sha256": "1477ff63017e038409bfa64174f2e6ceb5d524cac41ecdc0574cfc74c66527b1",
        "csvName": "CookerDefaultRecoil",
        "sourceColumn": "PrimarySkillRecoilAnim",
        "startFrame": 14,
        "endFrame": 35,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#4+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 25.0,
          "frameRate": 30.0,
          "keyframeCount": 26,
          "staticPose": false
        }
      }
    },
    "csv": {
      "attack": {
        "StartFrame": "5",
        "EndFrame": "20",
        "Speed": "",
        "FadingTimeMs": "",
        "Looping": ""
      },
      "recoil": {
        "StartFrame": "14",
        "EndFrame": "35",
        "Speed": "",
        "FadingTimeMs": "100",
        "Looping": ""
      }
    },
    "skills": {
      "20000220": {
        "name": "CookerWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": null,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      }
    },
    "attackLocksAttackAngle": false
  },
  "16000074": {
    "resourceId": 16000074,
    "skinId": 29000719,
    "confName": "CocoonerDefault",
    "weaponSkillId": 20000227,
    "context": {
      "characterType": 0,
      "uniqueProperty": 19,
      "hasSkillOverrides": false,
      "weaponSkillId": 20000227
    },
    "geo": {
      "file": "charlie_geo-124852a4309f.glb.gz",
      "sourceSha256": "2f767f9867128389a61a0974b124e9585c388fe2d7bbdbf5ace5f1b550fa6db6",
      "sha256": "e90af109ed2528cf7fd893aa3c822965dac9651d2e76f42e4932d1076a1e2550"
    },
    "clips": {
      "idle": {
        "file": "charlie_idle-58b3d78cecb2.glb.gz",
        "source": "sc3d/charlie_idle.glb",
        "sourceSha256": "0bc6fd34aa0685bef761816f64d7a893ed7354efc347e6c56800e0ca03782932",
        "sha256": "ceca1175a7f9517fcb42c2ec6bf73db8666f27b3ace1ba5a8acfe7b9ece7f130",
        "csvName": "CocoonerDefaultIdle",
        "sourceColumn": "IdleAnim",
        "startFrame": 0,
        "endFrame": 59,
        "speed": 1.2,
        "looping": true,
        "priority": "",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 59.0,
          "frameRate": 30.0,
          "keyframeCount": 60,
          "staticPose": false
        }
      },
      "walk": {
        "file": "charlie_walk-a6f517862d48.glb.gz",
        "source": "sc3d/charlie_walk.glb",
        "sourceSha256": "b1a9bc2b133c9c8fa3d9a0a3382b6c1f40279936b9c512ed2cae2bab53d1ad99",
        "sha256": "bbf7ac4bf16e80ce689a12ea1ad35e16f375471fd145a1b0a57a73522262cc02",
        "csvName": "CocoonerDefaultWalk",
        "sourceColumn": "WalkAnim",
        "startFrame": 0,
        "endFrame": 19,
        "speed": 0.9,
        "looping": true,
        "priority": "1",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 19.0,
          "frameRate": 30.0,
          "keyframeCount": 20,
          "staticPose": false
        }
      },
      "attack": {
        "file": "charlie_attack-c746e58f944f.glb.gz",
        "source": "sc3d/charlie_attack.glb",
        "sourceSha256": "faeb94777ee787ae64c77865cbab01f9ddc510115333f167a887d9f84ecf218c",
        "sha256": "ff80eceafffb3cd4e51478d6e577845de3bf4672674769e27af417189e3dde8e",
        "csvName": "CocoonerDefaultPrimary",
        "sourceColumn": "PrimarySkillAnim",
        "startFrame": 7,
        "endFrame": 23,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#3+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 47.0,
          "frameRate": 30.0,
          "keyframeCount": 48,
          "staticPose": false
        }
      },
      "recoil": {
        "file": "charlie_attack-c746e58f944f.glb.gz",
        "source": "sc3d/charlie_attack.glb",
        "sourceSha256": "faeb94777ee787ae64c77865cbab01f9ddc510115333f167a887d9f84ecf218c",
        "sha256": "ff80eceafffb3cd4e51478d6e577845de3bf4672674769e27af417189e3dde8e",
        "csvName": "CocoonerDefaultRecoil",
        "sourceColumn": "PrimarySkillRecoilAnim",
        "startFrame": 22,
        "endFrame": 47,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#4+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 47.0,
          "frameRate": 30.0,
          "keyframeCount": 48,
          "staticPose": false
        }
      }
    },
    "csv": {
      "attack": {
        "StartFrame": "7",
        "EndFrame": "23",
        "Speed": "",
        "FadingTimeMs": "",
        "Looping": ""
      },
      "recoil": {
        "StartFrame": "22",
        "EndFrame": "47",
        "Speed": "",
        "FadingTimeMs": "100",
        "Looping": ""
      }
    },
    "skills": {
      "20000227": {
        "name": "CocoonerWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": null,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      }
    },
    "attackLocksAttackAngle": true
  },
  "16000076": {
    "resourceId": 16000076,
    "skinId": 29000739,
    "confName": "AttacherDefault",
    "weaponSkillId": 20000233,
    "context": {
      "characterType": 0,
      "uniqueProperty": 22,
      "hasSkillOverrides": false,
      "weaponSkillId": 20000233
    },
    "geo": {
      "file": "kit_geo-2192c45ca304.glb.gz",
      "sourceSha256": "b19b7e73a2ac6d719dff0d3005e84336d01980e4e04a5b772655485ba1f8da3d",
      "sha256": "6f0e904b05c0ca2867edebb6887935793d4afe8b5c2b46e63be91bb9f8cf6c59"
    },
    "clips": {
      "idle": {
        "file": "kit_idle-1376eabe2ae9.glb.gz",
        "source": "sc3d/kit_idle.glb",
        "sourceSha256": "e61f8f9bd373843c768b66cacbb633a42c4c136623eb7106daf7927ae3fad709",
        "sha256": "85869775f7e130592874eba747a7a4447cc8a8741e0af83b5a269e71babfce03",
        "csvName": "AttacherDefaultIdle",
        "sourceColumn": "IdleAnim",
        "startFrame": 1,
        "endFrame": 19,
        "speed": 1.0,
        "looping": true,
        "priority": "",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 19.0,
          "frameRate": 30.0,
          "keyframeCount": 20,
          "staticPose": false
        }
      },
      "walk": {
        "file": "kit_walk-5020cf063474.glb.gz",
        "source": "sc3d/kit_walk.glb",
        "sourceSha256": "205af6f863c2e878cdfcd79554e330b02da09a8a0faf99dfe502af6b6219c457",
        "sha256": "9c57d4460370e7f9f001c2f651a42f07488c8b752e295273e985176ad0308226",
        "csvName": "AttacherDefaultWalk",
        "sourceColumn": "WalkAnim",
        "startFrame": 1,
        "endFrame": 23,
        "speed": 1.1,
        "looping": true,
        "priority": "1",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 23.0,
          "frameRate": 30.0,
          "keyframeCount": 24,
          "staticPose": false
        }
      },
      "attack": {
        "file": "kit_attack-ff74ed2fcd01.glb.gz",
        "source": "sc3d/kit_attack.glb",
        "sourceSha256": "1051b762cc0cb557dfa6de600a711dc9fbc80f2518053d0f9624a63bf97b8a5e",
        "sha256": "4b272a74f3bc3aac217b688184c9ffc647908571a74a98cbc5c20810905e7b0b",
        "csvName": "AttacherDefaultAttack",
        "sourceColumn": "PrimarySkillAnim",
        "startFrame": 2,
        "endFrame": 19,
        "speed": 1.0,
        "looping": false,
        "priority": "spine_lower_s#4",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 19.0,
          "frameRate": 30.0,
          "keyframeCount": 20,
          "staticPose": false
        }
      },
      "recoil": {
        "file": "kit_attack-ff74ed2fcd01.glb.gz",
        "source": "sc3d/kit_attack.glb",
        "sourceSha256": "1051b762cc0cb557dfa6de600a711dc9fbc80f2518053d0f9624a63bf97b8a5e",
        "sha256": "4b272a74f3bc3aac217b688184c9ffc647908571a74a98cbc5c20810905e7b0b",
        "csvName": "AttacherDefaultRecoil",
        "sourceColumn": "PrimarySkillRecoilAnim",
        "startFrame": 9,
        "endFrame": 19,
        "speed": 1.0,
        "looping": false,
        "priority": "spine_lower_s#4",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 19.0,
          "frameRate": 30.0,
          "keyframeCount": 20,
          "staticPose": false
        }
      }
    },
    "csv": {
      "attack": {
        "StartFrame": "2",
        "EndFrame": "19",
        "Speed": "",
        "FadingTimeMs": "200",
        "Looping": ""
      },
      "recoil": {
        "StartFrame": "9",
        "EndFrame": "19",
        "Speed": "",
        "FadingTimeMs": "200",
        "Looping": ""
      }
    },
    "skills": {
      "20000233": {
        "name": "AttacherWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": null,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      }
    },
    "attackLocksAttackAngle": true
  },
  "16000077": {
    "resourceId": 16000077,
    "skinId": 29000749,
    "confName": "TwinsDefault",
    "weaponSkillId": 20000238,
    "context": {
      "characterType": 0,
      "uniqueProperty": 24,
      "hasSkillOverrides": false,
      "weaponSkillId": 20000238
    },
    "geo": {
      "file": "goodtwin_geo-63932c9d958e.glb.gz",
      "sourceSha256": "0ec02d24a7f3c3ab1e612601d91b8e2395e057c6c7819b2447affa5315086dac",
      "sha256": "230396d1449fe298ca3b7824e972d012ac880fe53f8d6b0dcbd671456cec1d98"
    },
    "clips": {
      "idle": {
        "file": "goodtwin_idle-c5607a007e40.glb.gz",
        "source": "sc3d/goodtwin_idle.glb",
        "sourceSha256": "61e1fed35c5cbedeb8d99ad3a33321b05709f3e218d56a8f181b128c3bfcbdc9",
        "sha256": "3e13b6f83c587b689a2031e163ab64f416ef7750c79f5f3824cfeb05bfe9e3af",
        "csvName": "TwinsDefaultIdle",
        "sourceColumn": "IdleAnim",
        "startFrame": 0,
        "endFrame": 28,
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
        "file": "goodtwin_walk-dfdd57db38b9.glb.gz",
        "source": "sc3d/goodtwin_walk.glb",
        "sourceSha256": "0dcfcb553e1010cb9befb4b4b7503bb2bbdd0215fd371f69305393bf1138406a",
        "sha256": "0d62aad86cd5d4d0e311873362919846371ec71bf94cbba29373a0e26822c9c5",
        "csvName": "TwinsDefaultWalk",
        "sourceColumn": "WalkAnim",
        "startFrame": 0,
        "endFrame": 19,
        "speed": 1.2,
        "looping": true,
        "priority": "1",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 19.0,
          "frameRate": 30.0,
          "keyframeCount": 20,
          "staticPose": false
        }
      },
      "attack": {
        "file": "angel_good_attack-f8cab99139a5.glb.gz",
        "source": "sc3d/angel_good_attack.glb",
        "sourceSha256": "b6040a3f75663653db3dc6c8aef7f8dacdd108410ca66da342ec7cdb02d603bd",
        "sha256": "3977e63ecc938df3214ad21af543dc091bc4fec0cac5980c7e94f82347d32034",
        "csvName": "TwinsDefaultPrimary",
        "sourceColumn": "PrimarySkillAnim",
        "startFrame": 1,
        "endFrame": 6,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#3+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 20.0,
          "frameRate": 30.0,
          "keyframeCount": 21,
          "staticPose": false
        }
      },
      "recoil": {
        "file": "goodtwin_attack-82aa103f2011.glb.gz",
        "source": "sc3d/goodtwin_attack.glb",
        "sourceSha256": "c9bcc502cb3c6ea79829b5666e1dac6295079f864a6e53e148c7b6d892127888",
        "sha256": "b71bc7f1d0abac9bc9cb6dbacecf7bfa594d3ba5000c40b7eea798e4b3a89fa5",
        "csvName": "TwinsDefaultRecoil",
        "sourceColumn": "PrimarySkillRecoilAnim",
        "startFrame": 3,
        "endFrame": 15,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#4+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 20.0,
          "frameRate": 30.0,
          "keyframeCount": 21,
          "staticPose": false
        }
      }
    },
    "csv": {
      "attack": {
        "StartFrame": "1",
        "EndFrame": "6",
        "Speed": "",
        "FadingTimeMs": "50",
        "Looping": ""
      },
      "recoil": {
        "StartFrame": "3",
        "EndFrame": "15",
        "Speed": "",
        "FadingTimeMs": "100",
        "Looping": ""
      }
    },
    "skills": {
      "20000238": {
        "name": "TwinsWeaponThrower",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": null,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      }
    },
    "attackLocksAttackAngle": false
  },
  "16000078": {
    "resourceId": 16000078,
    "skinId": 29000773,
    "confName": "AxeJugglerDefault",
    "weaponSkillId": 20000243,
    "context": {
      "characterType": 0,
      "uniqueProperty": 0,
      "hasSkillOverrides": false,
      "weaponSkillId": 20000243
    },
    "geo": {
      "file": "melodie_geo-5c61b322ec36.glb.gz",
      "sourceSha256": "a3bb8c91beb8c320d8cd2e65410e1be204394e66cdd3ee735ae154923b9dfc61",
      "sha256": "da00b917d6067d497d3d87f620cc3e26be0d7f1aef26db40c727880038805848"
    },
    "clips": {
      "idle": {
        "file": "melodie_idle-166d9da5b9a2.glb.gz",
        "source": "sc3d/melodie_idle.glb",
        "sourceSha256": "0e8725dbd6ac8bb2e1bcb9f2830e668bf1a79951cef59bd5a3c1a9690ee3e11b",
        "sha256": "249b2c481fc78e0f98da0cd96cf0f7180c98764c6980a464a4f818480c4319a5",
        "csvName": "AxeJugglerDefaultIdle",
        "sourceColumn": "IdleAnim",
        "startFrame": 1,
        "endFrame": 29,
        "speed": 1.3,
        "looping": true,
        "priority": "",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 29.0,
          "frameRate": 30.0,
          "keyframeCount": 30,
          "staticPose": false
        }
      },
      "walk": {
        "file": "melodie_walk-67b997244324.glb.gz",
        "source": "sc3d/melodie_walk.glb",
        "sourceSha256": "e6e83bb57a65c6d6d249b599adaed684aab6c64ac8a54a46bf2c01dce9ed93cf",
        "sha256": "7b48bfc913aec159c51c75484c3dd027e3c6e95102c4da7d31a23fe7ca1b5cc7",
        "csvName": "AxeJugglerDefaultWalk",
        "sourceColumn": "WalkAnim",
        "startFrame": 1,
        "endFrame": 39,
        "speed": 1.0,
        "looping": true,
        "priority": "1",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 39.0,
          "frameRate": 30.0,
          "keyframeCount": 40,
          "staticPose": false
        }
      },
      "attack": {
        "file": "melodie_attack-92afcc63b641.glb.gz",
        "source": "sc3d/melodie_attack.glb",
        "sourceSha256": "1cda5f1a1310893824db3c1d1999664137b87412132fe53251a9805d3fa828fa",
        "sha256": "89ef03e89b84952576153cd86b8d32e6c79ec3e6a6594e4bc66c8668d05b58de",
        "csvName": "AxeJugglerDefaultAttack",
        "sourceColumn": "PrimarySkillAnim",
        "startFrame": 8,
        "endFrame": 22,
        "speed": 1.0,
        "looping": false,
        "priority": "3",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 28.0,
          "frameRate": 30.0,
          "keyframeCount": 29,
          "staticPose": false
        }
      },
      "recoil": {
        "file": "melodie_attack-92afcc63b641.glb.gz",
        "source": "sc3d/melodie_attack.glb",
        "sourceSha256": "1cda5f1a1310893824db3c1d1999664137b87412132fe53251a9805d3fa828fa",
        "sha256": "89ef03e89b84952576153cd86b8d32e6c79ec3e6a6594e4bc66c8668d05b58de",
        "csvName": "AxeJugglerDefaultRecoil",
        "sourceColumn": "PrimarySkillRecoilAnim",
        "startFrame": 0,
        "endFrame": 10,
        "speed": 1.0,
        "looping": false,
        "priority": "4",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 28.0,
          "frameRate": 30.0,
          "keyframeCount": 29,
          "staticPose": false
        }
      }
    },
    "csv": {
      "attack": {
        "StartFrame": "8",
        "EndFrame": "22",
        "Speed": "",
        "FadingTimeMs": "50",
        "Looping": ""
      },
      "recoil": {
        "StartFrame": "",
        "EndFrame": "10",
        "Speed": "",
        "FadingTimeMs": "200",
        "Looping": ""
      }
    },
    "skills": {
      "20000243": {
        "name": "AxeJugglerWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": null,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      }
    },
    "attackLocksAttackAngle": true
  },
  "16000079": {
    "resourceId": 16000079,
    "skinId": 29000776,
    "confName": "InsectManDefault",
    "weaponSkillId": 20000245,
    "context": {
      "characterType": 0,
      "uniqueProperty": 54,
      "hasSkillOverrides": false,
      "weaponSkillId": 20000245
    },
    "geo": {
      "file": "angelo_geo-8565f92ad876.glb.gz",
      "sourceSha256": "2350bf545d98af1c09b250a4b92cfc515e7443af358e3b8d0d1e3affc5965845",
      "sha256": "b20f20be0a1ffacd8c61279a20241fc743fe4ba2cbd216acfb8b87ab200264c4"
    },
    "clips": {
      "idle": {
        "file": "angelo_idle-865b60dd5635.glb.gz",
        "source": "sc3d/angelo_idle.glb",
        "sourceSha256": "239a8d1be587d5ce74d0a7706904c46f76b9b631521b25770431dc5fc71a45dd",
        "sha256": "ea6c18ca1f9dcc1bc89f7aeff78a3d5a3e526dca7dd20d205717a210105afb9a",
        "csvName": "InsectManDefaultIdle",
        "sourceColumn": "IdleAnim",
        "startFrame": 1,
        "endFrame": 37,
        "speed": 1.0,
        "looping": true,
        "priority": "",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 37.0,
          "frameRate": 30.0,
          "keyframeCount": 38,
          "staticPose": false
        }
      },
      "walk": {
        "file": "angelo_walk-dab7a9093501.glb.gz",
        "source": "sc3d/angelo_walk.glb",
        "sourceSha256": "03a63daa6e32d2629a8865663d339ffe2d18e311a6f3270df184ab6de65c50fe",
        "sha256": "85b60bfbc69feaabc422d7728cc868048e8c39e1dc77a33354b7ccf07d53eaac",
        "csvName": "InsectManDefaultWalk",
        "sourceColumn": "WalkAnim",
        "startFrame": 1,
        "endFrame": 29,
        "speed": 1.0,
        "looping": true,
        "priority": "1",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 29.0,
          "frameRate": 30.0,
          "keyframeCount": 30,
          "staticPose": false
        }
      },
      "attack": {
        "file": "angelo_attack_loop-264741f50e2a.glb.gz",
        "source": "sc3d/angelo_attack_loop.glb",
        "sourceSha256": "7e043c9e623abc31a30e65f6b1778b4b8dc28f58d79fc59acfb9acf575a6dec2",
        "sha256": "7e06e07790dd8f74eb7fa2e21f0d7e33879622d19b33d2d60e2b030e5bc5629d",
        "csvName": "InsectManDefaultAttack",
        "sourceColumn": "PrimarySkillAnim",
        "startFrame": 1,
        "endFrame": 17,
        "speed": 1.0,
        "looping": true,
        "priority": "hips_s#4+L_upperLeg_s#0+R_upperLeg_s#0+R_dress_01_s#0+L_dress_01_s#0+F_dress_01_s#0+B_dress_01_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 17.0,
          "frameRate": 30.0,
          "keyframeCount": 18,
          "staticPose": false
        }
      },
      "recoil": {
        "file": "angelo_attack-d5710a85cff7.glb.gz",
        "source": "sc3d/angelo_attack.glb",
        "sourceSha256": "c24e93c8c96677b715ed2efdf0b4b8ef6155807849155fc7caaa86fa1193189e",
        "sha256": "e6f4b72ee96c7a7c3f41864bf442abe7f1d9fb61efd1fa595d66db5ce49d1a79",
        "csvName": "InsectManDefaultRecoil",
        "sourceColumn": "PrimarySkillRecoilAnim",
        "startFrame": 23,
        "endFrame": 39,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#5+L_upperLeg_s#0+R_upperLeg_s#0+R_dress_01_s#0+L_dress_01_s#0+F_dress_01_s#0+B_dress_01_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 39.0,
          "frameRate": 30.0,
          "keyframeCount": 40,
          "staticPose": false
        }
      }
    },
    "csv": {
      "attack": {
        "StartFrame": "1",
        "EndFrame": "17",
        "Speed": "",
        "FadingTimeMs": "150",
        "Looping": "true"
      },
      "recoil": {
        "StartFrame": "23",
        "EndFrame": "39",
        "Speed": "",
        "FadingTimeMs": "200",
        "Looping": ""
      }
    },
    "skills": {
      "20000245": {
        "name": "InsectManWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": null,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      }
    },
    "attackLocksAttackAngle": true
  },
  "16000080": {
    "resourceId": 16000080,
    "skinId": 29000853,
    "confName": "DragonRiderDefault",
    "weaponSkillId": 20000250,
    "context": {
      "characterType": 0,
      "uniqueProperty": 28,
      "hasSkillOverrides": false,
      "weaponSkillId": 20000250
    },
    "geo": {
      "file": "draco_geo-f28ae2a8a02b.glb.gz",
      "sourceSha256": "3d6f26628acdaba32a5898aa5f1f681beeca6e9fe10b24ea35e52cef150390fe",
      "sha256": "7a375bebbbdadbc0a949828dbf167712a66883751d9efa832da3ea533d34ad6f"
    },
    "clips": {
      "idle": {
        "file": "draco_idle-f66c13ced48b.glb.gz",
        "source": "sc3d/draco_idle.glb",
        "sourceSha256": "f71b45dfd12798ad0dbb9fc5caacfc54515ee9ab86d09395ce28250c84504150",
        "sha256": "bbd39251d711aaa0e9e7948be3e9c32a4ce9eaf04c138f9d9d8aa6ef0997c2e3",
        "csvName": "DragonRiderDefaultIdle",
        "sourceColumn": "IdleAnim",
        "startFrame": 0,
        "endFrame": -1,
        "speed": 1.0,
        "looping": true,
        "priority": "1",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 29.0,
          "frameRate": 30.0,
          "keyframeCount": 30,
          "staticPose": false
        }
      },
      "walk": {
        "file": "draco_walk-f9f196f86fd8.glb.gz",
        "source": "sc3d/draco_walk.glb",
        "sourceSha256": "fc4f1611666111db9acd7e2eac52f5302a3ba0d41bb2f175a8ea64d2704399cc",
        "sha256": "48b941c2ee7e95aec296744d8ecbd81b3f610c6660a6f0f8282962dd2a123e5b",
        "csvName": "DragonRiderDefaultWalk",
        "sourceColumn": "WalkAnim",
        "startFrame": 0,
        "endFrame": 27,
        "speed": 1.0,
        "looping": true,
        "priority": "1",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 27.0,
          "frameRate": 30.0,
          "keyframeCount": 28,
          "staticPose": false
        }
      },
      "attack": {
        "file": "draco_attack-f823f134ae8e.glb.gz",
        "source": "sc3d/draco_attack.glb",
        "sourceSha256": "64368d0eb6ca0b208fc168ac489b29390b7f80bb755cba9f5ca5b0f78dbc4d4d",
        "sha256": "e7d500b2a862792ebdb81fcc86b9507b8f6a62cc1f11a915e33ef410b71cd2d3",
        "csvName": "DragonRiderDefaultAttack",
        "sourceColumn": "PrimarySkillAnim",
        "startFrame": 1,
        "endFrame": 13,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#4+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 11.0,
          "frameRate": 30.0,
          "keyframeCount": 12,
          "staticPose": false
        }
      },
      "recoil": {
        "file": "draco_attack-f823f134ae8e.glb.gz",
        "source": "sc3d/draco_attack.glb",
        "sourceSha256": "64368d0eb6ca0b208fc168ac489b29390b7f80bb755cba9f5ca5b0f78dbc4d4d",
        "sha256": "e7d500b2a862792ebdb81fcc86b9507b8f6a62cc1f11a915e33ef410b71cd2d3",
        "csvName": "DragonRiderDefaultAttack",
        "sourceColumn": "PrimarySkillRecoilAnim",
        "startFrame": 1,
        "endFrame": 13,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#4+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 11.0,
          "frameRate": 30.0,
          "keyframeCount": 12,
          "staticPose": false
        }
      }
    },
    "csv": {
      "attack": {
        "StartFrame": "1",
        "EndFrame": "13",
        "Speed": "",
        "FadingTimeMs": "100",
        "Looping": ""
      },
      "recoil": {
        "StartFrame": "1",
        "EndFrame": "13",
        "Speed": "",
        "FadingTimeMs": "100",
        "Looping": ""
      }
    },
    "skills": {
      "20000250": {
        "name": "DragonRiderWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": null,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      }
    },
    "attackLocksAttackAngle": true
  },
  "16000081": {
    "resourceId": 16000081,
    "skinId": 29000854,
    "confName": "AmbusherDefault",
    "weaponSkillId": 20000253,
    "context": {
      "characterType": 0,
      "uniqueProperty": 0,
      "hasSkillOverrides": false,
      "weaponSkillId": 20000253
    },
    "geo": {
      "file": "lily_geo-152b7401eea6.glb.gz",
      "sourceSha256": "c6e52edc7e7fcb3ffa70454a25899428f23b1f493f448ff90a48a597170b49dd",
      "sha256": "48c5488044b1c492b33eeb95c2186614608c74bb6b813bb1228b5013ad8d9ff3"
    },
    "clips": {
      "idle": {
        "file": "lily_idle-acd2eee892fb.glb.gz",
        "source": "sc3d/lily_idle.glb",
        "sourceSha256": "498f1c4c367d07a28d8bb2d3877be1684307d209af24b3a4b99b1a5c092af40d",
        "sha256": "63669b12a5dd280c577330121ce638e1e996da12ee0eb5e8323924a02f968d97",
        "csvName": "AmbusherDefaultIdle",
        "sourceColumn": "IdleAnim",
        "startFrame": 0,
        "endFrame": 23,
        "speed": 1.0,
        "looping": true,
        "priority": "",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 23.0,
          "frameRate": 30.0,
          "keyframeCount": 24,
          "staticPose": false
        }
      },
      "walk": {
        "file": "lily_run-12cd8210d3d0.glb.gz",
        "source": "sc3d/lily_run.glb",
        "sourceSha256": "e0bf2ff53ff5df88acdb18160d6728b983cb26eaa8777947c30b62c49ed01b47",
        "sha256": "96e9908073be8b41e7a491cad13c2768963c8f5a5dfcbd8573b9583c9f6678e9",
        "csvName": "AmbusherDefaultWalk",
        "sourceColumn": "WalkAnim",
        "startFrame": 0,
        "endFrame": 23,
        "speed": 1.7,
        "looping": true,
        "priority": "1",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 23.0,
          "frameRate": 30.0,
          "keyframeCount": 24,
          "staticPose": false
        }
      },
      "attack": {
        "file": "lily_attack-5b1be766f4e6.glb.gz",
        "source": "sc3d/lily_attack.glb",
        "sourceSha256": "3c2ff485fb7595a1595d03eb7de292be9d098b162d89a93921939a6cd2e9add7",
        "sha256": "88c706a3a82d8972298c76479fd54e889c30cfb508ae1b63bec59d872c24d1f2",
        "csvName": "AmbusherDefaultAttack",
        "sourceColumn": "PrimarySkillAnim",
        "startFrame": 4,
        "endFrame": 14,
        "speed": 1.0,
        "looping": false,
        "priority": "spine_lower_s#4",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 32.0,
          "frameRate": 30.0,
          "keyframeCount": 33,
          "staticPose": false
        }
      },
      "recoil": {
        "file": "lily_attack-5b1be766f4e6.glb.gz",
        "source": "sc3d/lily_attack.glb",
        "sourceSha256": "3c2ff485fb7595a1595d03eb7de292be9d098b162d89a93921939a6cd2e9add7",
        "sha256": "88c706a3a82d8972298c76479fd54e889c30cfb508ae1b63bec59d872c24d1f2",
        "csvName": "AmbusherDefaultRecoil",
        "sourceColumn": "PrimarySkillRecoilAnim",
        "startFrame": 15,
        "endFrame": 26,
        "speed": 1.0,
        "looping": false,
        "priority": "spine_lower_s#4",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 32.0,
          "frameRate": 30.0,
          "keyframeCount": 33,
          "staticPose": false
        }
      }
    },
    "csv": {
      "attack": {
        "StartFrame": "4",
        "EndFrame": "14",
        "Speed": "",
        "FadingTimeMs": "10",
        "Looping": ""
      },
      "recoil": {
        "StartFrame": "15",
        "EndFrame": "26",
        "Speed": "",
        "FadingTimeMs": "100",
        "Looping": ""
      }
    },
    "skills": {
      "20000253": {
        "name": "AmbusherWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": null,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      }
    },
    "attackLocksAttackAngle": false
  },
  "16000082": {
    "resourceId": 16000082,
    "skinId": 29000918,
    "confName": "PainterDefault",
    "weaponSkillId": 20000259,
    "context": {
      "characterType": 0,
      "uniqueProperty": 30,
      "hasSkillOverrides": false,
      "weaponSkillId": 20000259
    },
    "geo": {
      "file": "berry_geo-87a4f6393263.glb.gz",
      "sourceSha256": "c78fce3730289d8437667fb7b6843c56325ab9d41a214f753e8cdf78e2b52d47",
      "sha256": "64f60a12d60a0be34557a1f19d4ffbbd87db51993979b6d095884de223f431f4"
    },
    "clips": {
      "idle": {
        "file": "berry_idle-88e559e65de7.glb.gz",
        "source": "sc3d/berry_idle.glb",
        "sourceSha256": "55e8f06ed9f30530b748a2cc8075ea3e85864e3f3d524954ae0c4acd6f582da2",
        "sha256": "2ab28daa496354ddc79e45cae43d1a5aac7180b232d5071ac3116c884cfb7113",
        "csvName": "PainterIdle",
        "sourceColumn": "IdleAnim",
        "startFrame": 0,
        "endFrame": -1,
        "speed": 1.0,
        "looping": true,
        "priority": "",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 19.0,
          "frameRate": 30.0,
          "keyframeCount": 20,
          "staticPose": false
        }
      },
      "walk": {
        "file": "berry_walk-fdd32ab446aa.glb.gz",
        "source": "sc3d/berry_walk.glb",
        "sourceSha256": "045b2278060872d3ddd34423bd7fb8e9a99cb4705ff4002bcc60ddcc22cf619b",
        "sha256": "2db5e6444262791b0167f0c409a49291aada41c6ba1c4f72d77d2a672457e26d",
        "csvName": "PainterWalk",
        "sourceColumn": "WalkAnim",
        "startFrame": 0,
        "endFrame": 19,
        "speed": 1.0,
        "looping": true,
        "priority": "1",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 19.0,
          "frameRate": 30.0,
          "keyframeCount": 20,
          "staticPose": false
        }
      },
      "attack": {
        "file": "berry_attack-87f4052a505f.glb.gz",
        "source": "sc3d/berry_attack.glb",
        "sourceSha256": "4654d907c02f0812dcf834d76b8e9afefc0404fcefea8f4b80b0ee47a82c5568",
        "sha256": "209ea459e82fae0f80e03f854b17294e3739e8e012f3cb4cd3aa52d391781b9c",
        "csvName": "PainterPrimary",
        "sourceColumn": "PrimarySkillAnim",
        "startFrame": 6,
        "endFrame": 20,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#3+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 20.0,
          "frameRate": 30.0,
          "keyframeCount": 21,
          "staticPose": false
        }
      },
      "recoil": {
        "file": "berry_attack-87f4052a505f.glb.gz",
        "source": "sc3d/berry_attack.glb",
        "sourceSha256": "4654d907c02f0812dcf834d76b8e9afefc0404fcefea8f4b80b0ee47a82c5568",
        "sha256": "209ea459e82fae0f80e03f854b17294e3739e8e012f3cb4cd3aa52d391781b9c",
        "csvName": "PainterRecoil",
        "sourceColumn": "PrimarySkillRecoilAnim",
        "startFrame": 6,
        "endFrame": 20,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#4+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 20.0,
          "frameRate": 30.0,
          "keyframeCount": 21,
          "staticPose": false
        }
      }
    },
    "csv": {
      "attack": {
        "StartFrame": "6",
        "EndFrame": "20",
        "Speed": "",
        "FadingTimeMs": "",
        "Looping": ""
      },
      "recoil": {
        "StartFrame": "6",
        "EndFrame": "20",
        "Speed": "",
        "FadingTimeMs": "10",
        "Looping": ""
      }
    },
    "skills": {
      "20000259": {
        "name": "PainterWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": 20000745,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      },
      "20000745": {
        "name": "PainterWeaponOvercharged",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": null,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      }
    },
    "attackLocksAttackAngle": false
  },
  "16000084": {
    "resourceId": 16000084,
    "skinId": 29000941,
    "confName": "DiggerDefault",
    "weaponSkillId": 20000267,
    "context": {
      "characterType": 0,
      "uniqueProperty": 0,
      "hasSkillOverrides": false,
      "weaponSkillId": 20000267
    },
    "geo": {
      "file": "moe_geo-3c757e7796b2.glb.gz",
      "sourceSha256": "3805bcf1213602ba97779cf320a38d9e8e947cd09453b376dd778bedfe84abb9",
      "sha256": "676087d498431200edebd05a75a638d9408852186ab5b5fcf345133f7ba83a36"
    },
    "clips": {
      "idle": {
        "file": "moe_idle-1068d826f3a9.glb.gz",
        "source": "sc3d/moe_idle.glb",
        "sourceSha256": "ddc63a8f4d55bf6ce202d97b090ed0ee869c25b7be04e3eaaebbaedc6456d500",
        "sha256": "ecb3f504c96fdf5ce12ce2b7ba6fec16de35b58ac72e08edd1b6b6e3e643e18b",
        "csvName": "DiggerSmallIdle",
        "sourceColumn": "IdleAnim",
        "startFrame": 0,
        "endFrame": 39,
        "speed": 1.0,
        "looping": true,
        "priority": "",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 39.0,
          "frameRate": 30.0,
          "keyframeCount": 40,
          "staticPose": false
        }
      },
      "walk": {
        "file": "moe_run-b8484a1b844b.glb.gz",
        "source": "sc3d/moe_run.glb",
        "sourceSha256": "50eb0354578117c4b1cd85dcf39851f596ec58af54ff21d15d1ea27d92ccb116",
        "sha256": "f23dd12f673cb1e800f419b820dcb8830d1c3bb1f40643b049e769d30fb90e7d",
        "csvName": "DiggerSmallWalk",
        "sourceColumn": "WalkAnim",
        "startFrame": 0,
        "endFrame": 19,
        "speed": 1.29,
        "looping": true,
        "priority": "1",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 19.0,
          "frameRate": 30.0,
          "keyframeCount": 20,
          "staticPose": false
        }
      },
      "attack": {
        "file": "moe_attack-08e91634d441.glb.gz",
        "source": "sc3d/moe_attack.glb",
        "sourceSha256": "9995f7c3b623b85e6047ef1f749c2b37ac22b3b055eb9b43ac01f55f91d024d7",
        "sha256": "e55f98a9ccdbea2fa72c9174be2eed9625ac376c9825e7cb94e69ee22ac12a7d",
        "csvName": "DiggerSmallAttack",
        "sourceColumn": "PrimarySkillAnim",
        "startFrame": 1,
        "endFrame": 22,
        "speed": 1.0,
        "looping": false,
        "priority": "spine_lower_s#4",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 25.0,
          "frameRate": 30.0,
          "keyframeCount": 26,
          "staticPose": false
        }
      },
      "recoil": {
        "file": "moe_attack-08e91634d441.glb.gz",
        "source": "sc3d/moe_attack.glb",
        "sourceSha256": "9995f7c3b623b85e6047ef1f749c2b37ac22b3b055eb9b43ac01f55f91d024d7",
        "sha256": "e55f98a9ccdbea2fa72c9174be2eed9625ac376c9825e7cb94e69ee22ac12a7d",
        "csvName": "DiggerSmallRecoil",
        "sourceColumn": "PrimarySkillRecoilAnim",
        "startFrame": 1,
        "endFrame": 2,
        "speed": 1.0,
        "looping": false,
        "priority": "spine_lower_s#4",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 25.0,
          "frameRate": 30.0,
          "keyframeCount": 26,
          "staticPose": false
        }
      }
    },
    "csv": {
      "attack": {
        "StartFrame": "1",
        "EndFrame": "22",
        "Speed": "",
        "FadingTimeMs": "150",
        "Looping": ""
      },
      "recoil": {
        "StartFrame": "1",
        "EndFrame": "2",
        "Speed": "",
        "FadingTimeMs": "1000",
        "Looping": ""
      }
    },
    "skills": {
      "20000267": {
        "name": "DiggerWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": null,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      }
    },
    "attackLocksAttackAngle": false
  },
  "16000089": {
    "resourceId": 16000089,
    "skinId": 29001085,
    "confName": "MeepleDefault",
    "weaponSkillId": 20000290,
    "context": {
      "characterType": 0,
      "uniqueProperty": 46,
      "hasSkillOverrides": false,
      "weaponSkillId": 20000290
    },
    "geo": {
      "file": "meeple_geo-202db4c75d58.glb.gz",
      "sourceSha256": "32712819177c8118e56b7a10f270cdef6cc21e97de6065de799dbbdacf24ac9f",
      "sha256": "5c9fbc6631f8f66f74a98a6e8dfc4db23f986cb56780791895020fe8b9a2135d"
    },
    "clips": {
      "idle": {
        "file": "meeple_idle-02f331a05c54.glb.gz",
        "source": "sc3d/meeple_idle.glb",
        "sourceSha256": "c746197643e423ac1ba1d9b60d80888a8a78fccec6862f2e1b209f5cac0ed660",
        "sha256": "d13eec0928eb86912b6c6609909b6e9aa90ee012d10ea1438a863396baf4f60e",
        "csvName": "MeepleIdle",
        "sourceColumn": "IdleAnim",
        "startFrame": 1,
        "endFrame": 167,
        "speed": 1.0,
        "looping": true,
        "priority": "",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 167.0,
          "frameRate": 30.0,
          "keyframeCount": 168,
          "staticPose": false
        }
      },
      "walk": {
        "file": "meeple_run-070c88e7ac9a.glb.gz",
        "source": "sc3d/meeple_run.glb",
        "sourceSha256": "5014831984d4a29dfb620deaaa46cb6e1435a266a925200cbe2a90574fbc7215",
        "sha256": "51699a8dddda08337c7c9fe7aae13080a4549d87ec7f9cfce942fcf69ca877fb",
        "csvName": "MeepleWalk",
        "sourceColumn": "WalkAnim",
        "startFrame": 1,
        "endFrame": 27,
        "speed": 1.0,
        "looping": true,
        "priority": "1",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 27.0,
          "frameRate": 30.0,
          "keyframeCount": 28,
          "staticPose": false
        }
      },
      "attack": {
        "file": "meeple_attack-49a591000c62.glb.gz",
        "source": "sc3d/meeple_attack.glb",
        "sourceSha256": "23d2cf3abe0a876f1e1680581a86779700d657b58c93bedd3eb8cee841e92639",
        "sha256": "d5829b64c2e87b38cfd71e8a125cf754705aa109f1d4e5ab12a36a0ffbc13062",
        "csvName": "MeepleAttack",
        "sourceColumn": "PrimarySkillAnim",
        "startFrame": 8,
        "endFrame": 28,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#3+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 28.0,
          "frameRate": 30.0,
          "keyframeCount": 29,
          "staticPose": false
        }
      },
      "recoil": {
        "file": "meeple_attack-49a591000c62.glb.gz",
        "source": "sc3d/meeple_attack.glb",
        "sourceSha256": "23d2cf3abe0a876f1e1680581a86779700d657b58c93bedd3eb8cee841e92639",
        "sha256": "d5829b64c2e87b38cfd71e8a125cf754705aa109f1d4e5ab12a36a0ffbc13062",
        "csvName": "MeepleRecoil",
        "sourceColumn": "PrimarySkillRecoilAnim",
        "startFrame": 8,
        "endFrame": 28,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#4+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 28.0,
          "frameRate": 30.0,
          "keyframeCount": 29,
          "staticPose": false
        }
      }
    },
    "csv": {
      "attack": {
        "StartFrame": "8",
        "EndFrame": "28",
        "Speed": "",
        "FadingTimeMs": "",
        "Looping": ""
      },
      "recoil": {
        "StartFrame": "8",
        "EndFrame": "28",
        "Speed": "",
        "FadingTimeMs": "200",
        "Looping": ""
      }
    },
    "skills": {
      "20000290": {
        "name": "MeepleWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": null,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      }
    },
    "attackLocksAttackAngle": true
  },
  "16000090": {
    "resourceId": 16000090,
    "skinId": 29001086,
    "confName": "SkaterDefault",
    "weaponSkillId": 20000293,
    "context": {
      "characterType": 0,
      "uniqueProperty": 38,
      "hasSkillOverrides": false,
      "weaponSkillId": 20000293
    },
    "geo": {
      "file": "ollie_geo-06d08fb7567a.glb.gz",
      "sourceSha256": "fa77968fefaf5fd6ff296323f2450bb8279170a09eb3e287d0bf25ba0d89b120",
      "sha256": "d7f9897f0fa1926cd33570970c24ac4ad32d88dad5d0f70e03eebb95542c9e2c"
    },
    "clips": {
      "idle": {
        "file": "ollie_idle-8c15784ce289.glb.gz",
        "source": "sc3d/ollie_idle.glb",
        "sourceSha256": "8bf41401fc56c2e9fc2c71bda643be9b0d61088563fbd8fe71ca38ea76ed64a4",
        "sha256": "b983cad04090854ad564548b98107455c2da9c659b699de8a2468f3d3b34687e",
        "csvName": "SkaterIdle",
        "sourceColumn": "IdleAnim",
        "startFrame": 1,
        "endFrame": 38,
        "speed": 1.0,
        "looping": true,
        "priority": "",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 38.0,
          "frameRate": 30.0,
          "keyframeCount": 39,
          "staticPose": false
        }
      },
      "walk": {
        "file": "ollie_walk-01bc12611c7e.glb.gz",
        "source": "sc3d/ollie_walk.glb",
        "sourceSha256": "dfe2e0c414f418712172548db9210a5392914b29c8dc60283a10c1f327ec10a8",
        "sha256": "666a14a9efc2b9575645820e7548ab64fc80db3064e1d6e5a30034f15f4643f9",
        "csvName": "SkaterWalk",
        "sourceColumn": "WalkAnim",
        "startFrame": 1,
        "endFrame": 40,
        "speed": 1.0,
        "looping": true,
        "priority": "1",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 38.0,
          "frameRate": 30.0,
          "keyframeCount": 39,
          "staticPose": false
        }
      },
      "attack": {
        "file": "ollie_attack1-e20829861a16.glb.gz",
        "source": "sc3d/ollie_attack1.glb",
        "sourceSha256": "8faf6fb2f7679ea58aafbe2e1072cfe43f9e1e2a32527eff6f655ba1fb44ab2a",
        "sha256": "04c5234b0b3bc21dfe2d606aa46ff55239a77d6dcbaa3837db7c4016657ab14b",
        "csvName": "SkaterAttack",
        "sourceColumn": "PrimarySkillAnim",
        "startFrame": 8,
        "endFrame": 22,
        "speed": 1.0,
        "looping": false,
        "priority": "3",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 28.0,
          "frameRate": 30.0,
          "keyframeCount": 29,
          "staticPose": false
        }
      },
      "recoil": {
        "file": "ollie_attack1-e20829861a16.glb.gz",
        "source": "sc3d/ollie_attack1.glb",
        "sourceSha256": "8faf6fb2f7679ea58aafbe2e1072cfe43f9e1e2a32527eff6f655ba1fb44ab2a",
        "sha256": "04c5234b0b3bc21dfe2d606aa46ff55239a77d6dcbaa3837db7c4016657ab14b",
        "csvName": "SkaterRecoil",
        "sourceColumn": "PrimarySkillRecoilAnim",
        "startFrame": 0,
        "endFrame": 10,
        "speed": 1.0,
        "looping": false,
        "priority": "4",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 28.0,
          "frameRate": 30.0,
          "keyframeCount": 29,
          "staticPose": false
        }
      }
    },
    "csv": {
      "attack": {
        "StartFrame": "8",
        "EndFrame": "22",
        "Speed": "",
        "FadingTimeMs": "50",
        "Looping": ""
      },
      "recoil": {
        "StartFrame": "",
        "EndFrame": "10",
        "Speed": "",
        "FadingTimeMs": "200",
        "Looping": ""
      }
    },
    "skills": {
      "20000293": {
        "name": "SkaterWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": null,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      }
    },
    "attackLocksAttackAngle": true
  },
  "16000092": {
    "resourceId": 16000092,
    "skinId": 29001095,
    "confName": "ChronomancerDefault",
    "weaponSkillId": 20000303,
    "context": {
      "characterType": 0,
      "uniqueProperty": 48,
      "hasSkillOverrides": false,
      "weaponSkillId": 20000303
    },
    "geo": {
      "file": "finn_geo-eae45ca9dd74.glb.gz",
      "sourceSha256": "e9e46b3bdecf74fc37d6aeee0dac4de0cc163b0fc19f4c6b4c6af3ae7cd07dc6",
      "sha256": "97a4202a2de2598f2388d576c33a1453f6db3dee301df0f90352ebc35a3949af"
    },
    "clips": {
      "idle": {
        "file": "finn_idle-743ec8209006.glb.gz",
        "source": "sc3d/finn_idle.glb",
        "sourceSha256": "14dcfede330079db8a2a37639c7cff01a4d4d76a106ad5a2e64c4bd64d25714d",
        "sha256": "df981e16e7c7c959884d5deb5c7dc513449055f0049ff595bd3e8f382e5de781",
        "csvName": "ChronomancerDefaultIdle",
        "sourceColumn": "IdleAnim",
        "startFrame": 1,
        "endFrame": 28,
        "speed": 1.0,
        "looping": true,
        "priority": "5",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 28.0,
          "frameRate": 30.0,
          "keyframeCount": 29,
          "staticPose": false
        }
      },
      "walk": {
        "file": "finn_walk-5f2edd1e0e1d.glb.gz",
        "source": "sc3d/finn_walk.glb",
        "sourceSha256": "21bdf982f20d6c75ddb913809359e12e335a886757124b463d99f02dceb1ff0c",
        "sha256": "c64ee0f20b1c483f233b60389e001736505826f20ae93d101c98cc6bb978105b",
        "csvName": "ChronomancerDefaultWalk",
        "sourceColumn": "WalkAnim",
        "startFrame": 1,
        "endFrame": 28,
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
        "file": "finn_attack-dd655e1ba08d.glb.gz",
        "source": "sc3d/finn_attack.glb",
        "sourceSha256": "bde7e2efeaea200b5a5fcdda88a35ae5a7de4ef1da80d7a51d18c07907d7ff14",
        "sha256": "36706deec5ff4b408ca4c4fc95289b5ab0b8062baf0712f87f858629e6683289",
        "csvName": "ChronomancerDefaultAttack",
        "sourceColumn": "PrimarySkillAnim",
        "startFrame": 0,
        "endFrame": 21,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#4+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 21.0,
          "frameRate": 30.0,
          "keyframeCount": 22,
          "staticPose": false
        }
      },
      "recoil": {
        "file": "finn_attack-dd655e1ba08d.glb.gz",
        "source": "sc3d/finn_attack.glb",
        "sourceSha256": "bde7e2efeaea200b5a5fcdda88a35ae5a7de4ef1da80d7a51d18c07907d7ff14",
        "sha256": "36706deec5ff4b408ca4c4fc95289b5ab0b8062baf0712f87f858629e6683289",
        "csvName": "ChronomancerDefaultRecoil",
        "sourceColumn": "PrimarySkillRecoilAnim",
        "startFrame": 2,
        "endFrame": 21,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#4+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 21.0,
          "frameRate": 30.0,
          "keyframeCount": 22,
          "staticPose": false
        }
      }
    },
    "csv": {
      "attack": {
        "StartFrame": "",
        "EndFrame": "21",
        "Speed": "",
        "FadingTimeMs": "100",
        "Looping": ""
      },
      "recoil": {
        "StartFrame": "2",
        "EndFrame": "21",
        "Speed": "",
        "FadingTimeMs": "100",
        "Looping": ""
      }
    },
    "skills": {
      "20000303": {
        "name": "ChronomancerWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": null,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      }
    },
    "attackLocksAttackAngle": false
  },
  "16000098": {
    "resourceId": 16000098,
    "skinId": 29001292,
    "confName": "FuryDefault",
    "weaponSkillId": 20000361,
    "context": {
      "characterType": 0,
      "uniqueProperty": 67,
      "hasSkillOverrides": false,
      "weaponSkillId": 20000361
    },
    "geo": {
      "file": "ziggy_geo-f8a976482374.glb.gz",
      "sourceSha256": "7a36721755437c29b6c795f13d1131178b61ff4a7b0643fd360862d9c71f0421",
      "sha256": "c7e3e72919858a6e64d14e13ed9f42bddc86df08c0258888e183f573331603fd"
    },
    "clips": {
      "idle": {
        "file": "ziggy_idle-11a7af1acf1b.glb.gz",
        "source": "sc3d/ziggy_idle.glb",
        "sourceSha256": "12fd88404f8c346126d06ff48708897917f94a985fe7679fb75114e9338ac016",
        "sha256": "d490fe59062cd3548d5b924242f05c7a2a023964637129561651686b99cd38fe",
        "csvName": "FuryDefaultIdle",
        "sourceColumn": "IdleAnim",
        "startFrame": 1,
        "endFrame": 39,
        "speed": 1.0,
        "looping": true,
        "priority": "5",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 39.0,
          "frameRate": 30.0,
          "keyframeCount": 40,
          "staticPose": false
        }
      },
      "walk": {
        "file": "ziggy_walk-f96c6298cacf.glb.gz",
        "source": "sc3d/ziggy_walk.glb",
        "sourceSha256": "a80c4fdb07cc02a228ec71f6e4140724b8833f2317cb1da24bfb43098aa69da4",
        "sha256": "cc4af0ec317be1ecb0ec5e6ce94cad76b625fb8edf936d53338547f4a29fa649",
        "csvName": "FuryDefaultWalk",
        "sourceColumn": "WalkAnim",
        "startFrame": 1,
        "endFrame": 25,
        "speed": 1.0,
        "looping": true,
        "priority": "1",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 23.0,
          "frameRate": 30.0,
          "keyframeCount": 24,
          "staticPose": false
        }
      },
      "attack": {
        "file": "ziggy_attack-3a8e2d28204d.glb.gz",
        "source": "sc3d/ziggy_attack.glb",
        "sourceSha256": "e4e74f14e69989eb4d9fc1f0d1e7941e49e0402031e8cc9d967270ee5b0306c1",
        "sha256": "0cb8e6baf7c04b4d52c90f15b11ce2e3ff80ee875bac7d3cd967158406e317d8",
        "csvName": "FuryDefaultAttack",
        "sourceColumn": "PrimarySkillAnim",
        "startFrame": 3,
        "endFrame": 13,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#4+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 32.0,
          "frameRate": 30.0,
          "keyframeCount": 33,
          "staticPose": false
        }
      },
      "recoil": {
        "file": "ziggy_attack-3a8e2d28204d.glb.gz",
        "source": "sc3d/ziggy_attack.glb",
        "sourceSha256": "e4e74f14e69989eb4d9fc1f0d1e7941e49e0402031e8cc9d967270ee5b0306c1",
        "sha256": "0cb8e6baf7c04b4d52c90f15b11ce2e3ff80ee875bac7d3cd967158406e317d8",
        "csvName": "FuryDefaultRecoil",
        "sourceColumn": "PrimarySkillRecoilAnim",
        "startFrame": 13,
        "endFrame": 27,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#4+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 32.0,
          "frameRate": 30.0,
          "keyframeCount": 33,
          "staticPose": false
        }
      }
    },
    "csv": {
      "attack": {
        "StartFrame": "3",
        "EndFrame": "13",
        "Speed": "",
        "FadingTimeMs": "100",
        "Looping": ""
      },
      "recoil": {
        "StartFrame": "13",
        "EndFrame": "27",
        "Speed": "",
        "FadingTimeMs": "100",
        "Looping": ""
      }
    },
    "skills": {
      "20000361": {
        "name": "FuryWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": null,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      }
    },
    "attackLocksAttackAngle": false
  },
  "16000099": {
    "resourceId": 16000099,
    "skinId": 29001340,
    "confName": "BulletstormDefault",
    "weaponSkillId": 20000399,
    "context": {
      "characterType": 0,
      "uniqueProperty": 70,
      "hasSkillOverrides": false,
      "weaponSkillId": 20000399
    },
    "geo": {
      "file": "pierce_geo-00cf65cfc0f1.glb.gz",
      "sourceSha256": "bbc8c598d795d60d7d6bb1f2a58c1c313ac44ed67c794cf5040d7c206b3430a1",
      "sha256": "e26eea46b70141e8b1ee26a072396f09b56d7f580b55e302778754fd7805af03"
    },
    "clips": {
      "idle": {
        "file": "pierce_idle-77695c54f406.glb.gz",
        "source": "sc3d/pierce_idle.glb",
        "sourceSha256": "cfd6d4150414c75f0938bf7b82160c758fb2a73be590007f1a4d19a52909a7c1",
        "sha256": "0b66708944573d98bd23932158d8e408fe5e28692f75471a00d5dca3e0afd606",
        "csvName": "BulletstormDefaultIdle",
        "sourceColumn": "IdleAnim",
        "startFrame": 0,
        "endFrame": 29,
        "speed": 1.0,
        "looping": true,
        "priority": "",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 29.0,
          "frameRate": 30.0,
          "keyframeCount": 30,
          "staticPose": false
        }
      },
      "walk": {
        "file": "pierce_walk-0176887fe5d7.glb.gz",
        "source": "sc3d/pierce_walk.glb",
        "sourceSha256": "4401796091325bad753835259c060a6ea5194acf520792293f7812abaea93659",
        "sha256": "4e8a73f266bfa2391e4f6d8fdddd803953e1b3625e0c0bb450272e61dfc20b79",
        "csvName": "BulletstormDefaultWalk",
        "sourceColumn": "WalkAnim",
        "startFrame": 0,
        "endFrame": 19,
        "speed": 1.0,
        "looping": true,
        "priority": "1",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 19.0,
          "frameRate": 30.0,
          "keyframeCount": 20,
          "staticPose": false
        }
      },
      "attack": {
        "file": "pierce_attack-cdf059a8571c.glb.gz",
        "source": "sc3d/pierce_attack.glb",
        "sourceSha256": "8ed825f4dfe759da8e747a9d4887a05a3c99c7455e87d537cc225727ab117601",
        "sha256": "646943a99d2c431376a88cee28c292a7aa6d9da6031a353444f0ad009b49bf4c",
        "csvName": "BulletstormDefaultAttack",
        "sourceColumn": "PrimarySkillAnim",
        "startFrame": 1,
        "endFrame": 8,
        "speed": 1.0,
        "looping": true,
        "priority": "hips_s#3+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 13.0,
          "frameRate": 30.0,
          "keyframeCount": 14,
          "staticPose": false
        }
      },
      "recoil": {
        "file": "pierce_attack-cdf059a8571c.glb.gz",
        "source": "sc3d/pierce_attack.glb",
        "sourceSha256": "8ed825f4dfe759da8e747a9d4887a05a3c99c7455e87d537cc225727ab117601",
        "sha256": "646943a99d2c431376a88cee28c292a7aa6d9da6031a353444f0ad009b49bf4c",
        "csvName": "BulletstormDefaultRecoil",
        "sourceColumn": "PrimarySkillRecoilAnim",
        "startFrame": 9,
        "endFrame": 13,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#4+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 13.0,
          "frameRate": 30.0,
          "keyframeCount": 14,
          "staticPose": false
        }
      }
    },
    "csv": {
      "attack": {
        "StartFrame": "1",
        "EndFrame": "8",
        "Speed": "",
        "FadingTimeMs": "50",
        "Looping": "true"
      },
      "recoil": {
        "StartFrame": "9",
        "EndFrame": "13",
        "Speed": "",
        "FadingTimeMs": "200",
        "Looping": ""
      }
    },
    "skills": {
      "20000399": {
        "name": "BulletstormWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": null,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      }
    },
    "attackLocksAttackAngle": true
  },
  "16000101": {
    "resourceId": 16000101,
    "skinId": 29001400,
    "confName": "MenderDefault",
    "weaponSkillId": 20000444,
    "context": {
      "characterType": 0,
      "uniqueProperty": 74,
      "hasSkillOverrides": false,
      "weaponSkillId": 20000444
    },
    "geo": {
      "file": "glowbert_geo-f4d1bdc894cd.glb.gz",
      "sourceSha256": "75406add6e1b47e3511ed9921b98672e9428aac2d5cfa49015d044fdad0a4519",
      "sha256": "7660c53bc79f3ebd75b076cc67bf4bbb9f33b8df24c680982b6614275e5af17d"
    },
    "clips": {
      "idle": {
        "file": "glowbert_idle-4914a57bf206.glb.gz",
        "source": "sc3d/glowbert_idle.glb",
        "sourceSha256": "37dd68427ae857eb9a3d51d65f9dc9d1f19eaff607ac6ba7801d3d752b9871da",
        "sha256": "1a5ce92f4368fcd4103281500c74d10921316ae95b9521c806988235f0a90540",
        "csvName": "MenderIdle",
        "sourceColumn": "IdleAnim",
        "startFrame": 1,
        "endFrame": -1,
        "speed": 1.0,
        "looping": true,
        "priority": "",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 41.0,
          "frameRate": 30.0,
          "keyframeCount": 42,
          "staticPose": false
        }
      },
      "walk": {
        "file": "glowbert_walk-85c8f32e6296.glb.gz",
        "source": "sc3d/glowbert_walk.glb",
        "sourceSha256": "a4d269fe6a7a19e1004fcff3c740063387be902c4eceba8f8c882a6da94d0673",
        "sha256": "263d4ea5e7639fa2e899a45f908bff442af2eedf24d9e2f52058dcdbc5329df4",
        "csvName": "MenderWalk",
        "sourceColumn": "WalkAnim",
        "startFrame": 1,
        "endFrame": 23,
        "speed": 1.0,
        "looping": true,
        "priority": "1",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 23.0,
          "frameRate": 30.0,
          "keyframeCount": 24,
          "staticPose": false
        }
      },
      "attack": {
        "file": "glowbert_attack-406d37a7773a.glb.gz",
        "source": "sc3d/glowbert_attack.glb",
        "sourceSha256": "505aa02a85ebf3418308942932715b75a4887213dba513a5e4e570569856e5c3",
        "sha256": "c569edec15ace1c8739f0e9602ccaca1e039d7e117c3bd43d5fdfeba6666e7ee",
        "csvName": "MenderAttack",
        "sourceColumn": "PrimarySkillAnim",
        "startFrame": 1,
        "endFrame": 10,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#3+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 33.0,
          "frameRate": 30.0,
          "keyframeCount": 34,
          "staticPose": false
        }
      },
      "recoil": {
        "file": "glowbert_attack-406d37a7773a.glb.gz",
        "source": "sc3d/glowbert_attack.glb",
        "sourceSha256": "505aa02a85ebf3418308942932715b75a4887213dba513a5e4e570569856e5c3",
        "sha256": "c569edec15ace1c8739f0e9602ccaca1e039d7e117c3bd43d5fdfeba6666e7ee",
        "csvName": "MenderRecoil",
        "sourceColumn": "PrimarySkillRecoilAnim",
        "startFrame": 10,
        "endFrame": 20,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#4+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 33.0,
          "frameRate": 30.0,
          "keyframeCount": 34,
          "staticPose": false
        }
      }
    },
    "csv": {
      "attack": {
        "StartFrame": "1",
        "EndFrame": "10",
        "Speed": "",
        "FadingTimeMs": "100",
        "Looping": ""
      },
      "recoil": {
        "StartFrame": "10",
        "EndFrame": "20",
        "Speed": "",
        "FadingTimeMs": "100",
        "Looping": ""
      }
    },
    "skills": {
      "20000444": {
        "name": "MenderWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": null,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      }
    },
    "attackLocksAttackAngle": false
  },
  "16000102": {
    "resourceId": 16000102,
    "skinId": 29001401,
    "confName": "ShadowdemonDefault",
    "weaponSkillId": 20000447,
    "context": {
      "characterType": 0,
      "uniqueProperty": 75,
      "hasSkillOverrides": false,
      "weaponSkillId": 20000447
    },
    "geo": {
      "file": "sirius_geo-db91301809ff.glb.gz",
      "sourceSha256": "e004c7134c8a513379814f0451bd312b32fcaeec69ab6cce87046ac80eb1c6dc",
      "sha256": "cfc316f8bb35950187efda3b40984244dd7a3672f7b8c3ae3f4f77290afc8ad5"
    },
    "clips": {
      "idle": {
        "file": "sirius_idle-dc1001d827cd.glb.gz",
        "source": "sc3d/sirius_idle.glb",
        "sourceSha256": "27ba25f3fffcf28dfd8efe77660811f6195148199d043c439dab07b6a717eddb",
        "sha256": "78da7700718cc61a3ca747ebd1e8b7b861f15deaaabf7b236d49dddebf01266f",
        "csvName": "ShadowDemonIdle",
        "sourceColumn": "IdleAnim",
        "startFrame": 0,
        "endFrame": 37,
        "speed": 1.0,
        "looping": true,
        "priority": "",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 37.0,
          "frameRate": 30.0,
          "keyframeCount": 38,
          "staticPose": false
        }
      },
      "walk": {
        "file": "sirius_walk-35cad92c7c14.glb.gz",
        "source": "sc3d/sirius_walk.glb",
        "sourceSha256": "5ea9d7c7459c2bb092a1425378d5c9a8ee66835443e290116d03ad641209d199",
        "sha256": "29bdc0eafb30cba3e6558c83fbcba3b37f76ec122164ee3c1c07bc2a83c821f2",
        "csvName": "ShadowDemonWalk",
        "sourceColumn": "WalkAnim",
        "startFrame": 0,
        "endFrame": 27,
        "speed": 1.2,
        "looping": true,
        "priority": "1",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 27.0,
          "frameRate": 30.0,
          "keyframeCount": 28,
          "staticPose": false
        }
      },
      "attack": {
        "file": "sirius_attack-0ea893c12d55.glb.gz",
        "source": "sc3d/sirius_attack.glb",
        "sourceSha256": "57017a2c206f47d26a08c486f4a464e4da9b6046f3c93917e6b42a9939661dc6",
        "sha256": "22d27ce6dadc70949fc9c367a736d8a42788a7e762b0f99e836f2ec67a788b12",
        "csvName": "ShadowDemonPrimary",
        "sourceColumn": "PrimarySkillAnim",
        "startFrame": 5,
        "endFrame": 10,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#3+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 28.0,
          "frameRate": 30.0,
          "keyframeCount": 29,
          "staticPose": false
        }
      },
      "recoil": {
        "file": "sirius_attack-0ea893c12d55.glb.gz",
        "source": "sc3d/sirius_attack.glb",
        "sourceSha256": "57017a2c206f47d26a08c486f4a464e4da9b6046f3c93917e6b42a9939661dc6",
        "sha256": "22d27ce6dadc70949fc9c367a736d8a42788a7e762b0f99e836f2ec67a788b12",
        "csvName": "ShadowDemonRecoil",
        "sourceColumn": "PrimarySkillRecoilAnim",
        "startFrame": 11,
        "endFrame": 28,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#4+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 28.0,
          "frameRate": 30.0,
          "keyframeCount": 29,
          "staticPose": false
        }
      }
    },
    "csv": {
      "attack": {
        "StartFrame": "5",
        "EndFrame": "10",
        "Speed": "",
        "FadingTimeMs": "10",
        "Looping": ""
      },
      "recoil": {
        "StartFrame": "11",
        "EndFrame": "28",
        "Speed": "",
        "FadingTimeMs": "100",
        "Looping": ""
      }
    },
    "skills": {
      "20000447": {
        "name": "ShadowdemonWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": null,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      }
    },
    "attackLocksAttackAngle": false
  },
  "16000103": {
    "resourceId": 16000103,
    "skinId": 29001510,
    "confName": "RedirecterDefault",
    "weaponSkillId": 20000506,
    "context": {
      "characterType": 0,
      "uniqueProperty": 76,
      "hasSkillOverrides": false,
      "weaponSkillId": 20000506
    },
    "geo": {
      "file": "najia_geo-64b17153e9d6.glb.gz",
      "sourceSha256": "082c19628af8ab1d01631155af69de25351ec28e957f40d0675af274ee4439c6",
      "sha256": "b0cee5fc0b940ca2f197f33475a147ef1bb4f61ac9ce5d7f6ecded1e18c4b4cd"
    },
    "clips": {
      "idle": {
        "file": "najia_idle-ad807fd44b96.glb.gz",
        "source": "sc3d/najia_idle.glb",
        "sourceSha256": "c083f4877e3cc4fc7a018a09800d54e52591d32b7c80ceb1621ccef04f87a093",
        "sha256": "78442eb8faab4d087cb7306c18b2b689e431e763d44b5d06376cc1b5879e2119",
        "csvName": "RedirecterDefaultIdle",
        "sourceColumn": "IdleAnim",
        "startFrame": 1,
        "endFrame": -1,
        "speed": 1.0,
        "looping": true,
        "priority": "",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 27.0,
          "frameRate": 30.0,
          "keyframeCount": 28,
          "staticPose": false
        }
      },
      "walk": {
        "file": "najia_walk-cf457b990ee6.glb.gz",
        "source": "sc3d/najia_walk.glb",
        "sourceSha256": "989222144475d451371f5a3d0a0fa805cce315414b7f456fef6692c63652f750",
        "sha256": "f10164e99106d3e9d82fd6ffe7aa03cb450a91987d80de84c314902a9d9985bd",
        "csvName": "RedirecterDefaultWalk",
        "sourceColumn": "WalkAnim",
        "startFrame": 1,
        "endFrame": -1,
        "speed": 1.0,
        "looping": true,
        "priority": "1",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 14.0,
          "frameRate": 30.0,
          "keyframeCount": 15,
          "staticPose": false
        }
      },
      "attack": {
        "file": "najia_attack-bf7e8b5b3d3e.glb.gz",
        "source": "sc3d/najia_attack.glb",
        "sourceSha256": "789d46e9148997f2790e00e0423ee1e1cce92b1c9cb75e9487311718c3c83f01",
        "sha256": "a9a663474ad6a7303ad7d3c7cbab1c212247ef5abe6493a673c287b09cb00279",
        "csvName": "RedirecterDefaultAttack",
        "sourceColumn": "PrimarySkillAnim",
        "startFrame": 5,
        "endFrame": 10,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#3+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 14.0,
          "frameRate": 30.0,
          "keyframeCount": 15,
          "staticPose": false
        }
      },
      "recoil": {
        "file": "najia_attack-bf7e8b5b3d3e.glb.gz",
        "source": "sc3d/najia_attack.glb",
        "sourceSha256": "789d46e9148997f2790e00e0423ee1e1cce92b1c9cb75e9487311718c3c83f01",
        "sha256": "a9a663474ad6a7303ad7d3c7cbab1c212247ef5abe6493a673c287b09cb00279",
        "csvName": "RedirecterDefaultRecoil",
        "sourceColumn": "PrimarySkillRecoilAnim",
        "startFrame": 10,
        "endFrame": -1,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#4+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 14.0,
          "frameRate": 30.0,
          "keyframeCount": 15,
          "staticPose": false
        }
      }
    },
    "csv": {
      "attack": {
        "StartFrame": "5",
        "EndFrame": "10",
        "Speed": "",
        "FadingTimeMs": "",
        "Looping": ""
      },
      "recoil": {
        "StartFrame": "10",
        "EndFrame": "-1",
        "Speed": "",
        "FadingTimeMs": "100",
        "Looping": ""
      }
    },
    "skills": {
      "20000506": {
        "name": "RedirecterWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": null,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      }
    },
    "attackLocksAttackAngle": false
  },
  "16000109": {
    "resourceId": 16000109,
    "skinId": 29001756,
    "confName": "AttractorDefault",
    "weaponSkillId": 20000699,
    "context": {
      "characterType": 0,
      "uniqueProperty": 88,
      "hasSkillOverrides": false,
      "weaponSkillId": 20000699
    },
    "geo": {
      "file": "cosmo_geo-241b8c2551c7.glb.gz",
      "sourceSha256": "204e3a7a6a8703c5aba5262dbe1378a3d760b9a53ee590e3ce5607338acfe7e9",
      "sha256": "defc2a53402898b3db5a5ab859297a49f84bfac839ba6a01e8f77ec87b642835"
    },
    "clips": {
      "idle": {
        "file": "cosmo_idle-f4cb046204f8.glb.gz",
        "source": "sc3d/cosmo_idle.glb",
        "sourceSha256": "3247dac3635414fd222303c14cd8388a1d55c633a43d472f2994f22d2dc942b4",
        "sha256": "ba865c3c71a24de43837268c8d2dfd95e166c6ce998d17b93f57378ec40558dc",
        "csvName": "AttractorIdle",
        "sourceColumn": "IdleAnim",
        "startFrame": 0,
        "endFrame": -1,
        "speed": 1.0,
        "looping": true,
        "priority": "5",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 28.0,
          "frameRate": 30.0,
          "keyframeCount": 29,
          "staticPose": false
        }
      },
      "walk": {
        "file": "cosmo_walk-4acc4a149dc1.glb.gz",
        "source": "sc3d/cosmo_walk.glb",
        "sourceSha256": "b480dca2c89b50a74e5f258cda6168523053861478e433ca108b9b57e922c0e1",
        "sha256": "3997c4465a45a907895b3a40e47b8eaa1c14160c7fdc54d0321f585cabfb6830",
        "csvName": "AttractorWalk",
        "sourceColumn": "WalkAnim",
        "startFrame": 0,
        "endFrame": -1,
        "speed": 1.0,
        "looping": true,
        "priority": "1",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 39.0,
          "frameRate": 30.0,
          "keyframeCount": 40,
          "staticPose": false
        }
      },
      "attack": {
        "file": "cosmo_attack-74a14dd703ec.glb.gz",
        "source": "sc3d/cosmo_attack.glb",
        "sourceSha256": "8fae9addd74cf181b2621ba50f35a5e578f864186fabfc835c1ca98ec7f739dc",
        "sha256": "323929d93a5b03ce4c13f45bae5164142ee9c46763d8c8287617de815b11ee91",
        "csvName": "AttractorAttack",
        "sourceColumn": "PrimarySkillAnim",
        "startFrame": 0,
        "endFrame": 4,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#3+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 31.0,
          "frameRate": 30.0,
          "keyframeCount": 32,
          "staticPose": false
        }
      },
      "recoil": {
        "file": "cosmo_attack-74a14dd703ec.glb.gz",
        "source": "sc3d/cosmo_attack.glb",
        "sourceSha256": "8fae9addd74cf181b2621ba50f35a5e578f864186fabfc835c1ca98ec7f739dc",
        "sha256": "323929d93a5b03ce4c13f45bae5164142ee9c46763d8c8287617de815b11ee91",
        "csvName": "AttractorRecoil",
        "sourceColumn": "PrimarySkillRecoilAnim",
        "startFrame": 4,
        "endFrame": -1,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#4+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 31.0,
          "frameRate": 30.0,
          "keyframeCount": 32,
          "staticPose": false
        }
      }
    },
    "csv": {
      "attack": {
        "StartFrame": "",
        "EndFrame": "4",
        "Speed": "",
        "FadingTimeMs": "200",
        "Looping": ""
      },
      "recoil": {
        "StartFrame": "4",
        "EndFrame": "-1",
        "Speed": "",
        "FadingTimeMs": "200",
        "Looping": ""
      }
    },
    "skills": {
      "20000699": {
        "name": "AttractorWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": null,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      }
    },
    "attackLocksAttackAngle": false
  },
  "16000110": {
    "resourceId": 16000110,
    "skinId": 29001757,
    "confName": "StackerDefault",
    "weaponSkillId": 20000703,
    "context": {
      "characterType": 0,
      "uniqueProperty": 89,
      "hasSkillOverrides": false,
      "weaponSkillId": 20000703
    },
    "geo": {
      "file": "vince_geo-480bd1f6983b.glb.gz",
      "sourceSha256": "102870baeb0e873be7f72f7321c559461dbf4ec40c160287c8b1630f927fe565",
      "sha256": "1de9aa21bc5996901f763e75143596d2a05a882b9449ce46579b1e82f68005ab"
    },
    "clips": {
      "idle": {
        "file": "vince_idle-26237d482a9b.glb.gz",
        "source": "sc3d/vince_idle.glb",
        "sourceSha256": "8cb20f180ee18df76dbcf41fec367c46d1829b8aed07f3d12e97435d672dc9d4",
        "sha256": "788e471a90f7ff74f1a165fc00b3595edac8c3dd01172d9fb46b1755ea4b2888",
        "csvName": "StackerDefaultIdle",
        "sourceColumn": "IdleAnim",
        "startFrame": 0,
        "endFrame": 47,
        "speed": 1.0,
        "looping": true,
        "priority": "",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 47.0,
          "frameRate": 30.0,
          "keyframeCount": 48,
          "staticPose": false
        }
      },
      "walk": {
        "file": "vince_walk-8504fa03eda5.glb.gz",
        "source": "sc3d/vince_walk.glb",
        "sourceSha256": "9239a03337e77f20385a8a0e3fb15355421990f03142ea0fd19d682416239f7b",
        "sha256": "1a0a38318087d32b5942eb9a458841d170f9c1c242aeb348999f60c728eb04a1",
        "csvName": "StackerDefaultWalk",
        "sourceColumn": "WalkAnim",
        "startFrame": 0,
        "endFrame": 47,
        "speed": 1.0,
        "looping": true,
        "priority": "hips_s#3+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 47.0,
          "frameRate": 30.0,
          "keyframeCount": 48,
          "staticPose": false
        }
      },
      "attack": {
        "file": "vince_attack-f1d4699e3779.glb.gz",
        "source": "sc3d/vince_attack.glb",
        "sourceSha256": "6cf99b11450730ae364d83047d49af0481b33876fdc078e856be374d6f113d5a",
        "sha256": "d88fd5c3f195907aaf10c1e28097a2b1b4c9807960f630975870b129d133a8f7",
        "csvName": "StackerDefaultPrimary",
        "sourceColumn": "PrimarySkillAnim",
        "startFrame": 1,
        "endFrame": 7,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#3+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 23.0,
          "frameRate": 30.0,
          "keyframeCount": 24,
          "staticPose": false
        }
      },
      "recoil": {
        "file": "vince_attack-f1d4699e3779.glb.gz",
        "source": "sc3d/vince_attack.glb",
        "sourceSha256": "6cf99b11450730ae364d83047d49af0481b33876fdc078e856be374d6f113d5a",
        "sha256": "d88fd5c3f195907aaf10c1e28097a2b1b4c9807960f630975870b129d133a8f7",
        "csvName": "StackerDefaultRecoil",
        "sourceColumn": "PrimarySkillRecoilAnim",
        "startFrame": 8,
        "endFrame": 23,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#4+L_upperLeg_s#0+R_upperLeg_s#0",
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
        "StartFrame": "1",
        "EndFrame": "7",
        "Speed": "",
        "FadingTimeMs": "100",
        "Looping": ""
      },
      "recoil": {
        "StartFrame": "8",
        "EndFrame": "23",
        "Speed": "",
        "FadingTimeMs": "100",
        "Looping": ""
      }
    },
    "skills": {
      "20000703": {
        "name": "StackerWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": null,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      }
    },
    "attackLocksAttackAngle": false
  },
  "16000113": {
    "resourceId": 16000113,
    "skinId": 29001886,
    "confName": "CardDealerDefault",
    "weaponSkillId": 20000741,
    "context": {
      "characterType": 0,
      "uniqueProperty": 97,
      "hasSkillOverrides": false,
      "weaponSkillId": 20000741
    },
    "geo": {
      "file": "ruby_geo-1888ded2e5df.glb.gz",
      "sourceSha256": "8b25042240011e7b3a0d78c762ee2e9db58db728b262cce572fa6e3ac3e3d997",
      "sha256": "df7cff0e71803dc87ceee5827f9d3eb8a0bf3a8c180ce601ed759e6fe19f984e"
    },
    "clips": {
      "idle": {
        "file": "16000113-reveal-spin.glb.gz",
        "source": "sc3d/ruby_idle.glb",
        "sourceSha256": "ee130811a293ddb03bd0d58de6d9bf78eb8cd57cd67140e47f5ff1c784aaa963",
        "sha256": "1c0bb7e81e0a06e7cf8e8b3020ba052cae31f4357649e083248e0c8357329e05",
        "csvName": "CardDealerDefaultIdle",
        "sourceColumn": "IdleAnim",
        "startFrame": 1,
        "endFrame": 79,
        "speed": 1.0,
        "looping": true,
        "priority": "",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 79.0,
          "frameRate": 30.0,
          "keyframeCount": 80,
          "staticPose": false
        }
      },
      "walk": {
        "file": "ruby_walk-0fb9e9a2589c.glb.gz",
        "source": "sc3d/ruby_walk.glb",
        "sourceSha256": "8da9142fe109569a7c078948de8db002a513a7e056c89863d9c739e809e1f958",
        "sha256": "495e74caafecb1391c461b31a36782d9596be84b185bfdf7c1ec96f1aa65ab50",
        "csvName": "CardDealerDefaultWalk",
        "sourceColumn": "WalkAnim",
        "startFrame": 1,
        "endFrame": 58,
        "speed": 1.2,
        "looping": true,
        "priority": "1",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 58.0,
          "frameRate": 30.0,
          "keyframeCount": 59,
          "staticPose": false
        }
      },
      "attack": {
        "file": "ruby_attack-841d3adc141f.glb.gz",
        "source": "sc3d/ruby_attack.glb",
        "sourceSha256": "998c322092c9202e2ea217b071338ce1108cfce2f2a7ca6076f597207846a8c4",
        "sha256": "e06b5f84192feb5efdb126cbc6d82d686f38d4c75e336ae93243962ca768a5c8",
        "csvName": "CardDealerDefaultPrimary",
        "sourceColumn": "PrimarySkillAnim",
        "startFrame": 1,
        "endFrame": 4,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#3+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 20.0,
          "frameRate": 30.0,
          "keyframeCount": 21,
          "staticPose": false
        }
      },
      "recoil": {
        "file": "ruby_attack-841d3adc141f.glb.gz",
        "source": "sc3d/ruby_attack.glb",
        "sourceSha256": "998c322092c9202e2ea217b071338ce1108cfce2f2a7ca6076f597207846a8c4",
        "sha256": "e06b5f84192feb5efdb126cbc6d82d686f38d4c75e336ae93243962ca768a5c8",
        "csvName": "CardDealerDefaultRecoil",
        "sourceColumn": "PrimarySkillRecoilAnim",
        "startFrame": 4,
        "endFrame": 20,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#4+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 20.0,
          "frameRate": 30.0,
          "keyframeCount": 21,
          "staticPose": false
        }
      }
    },
    "csv": {
      "attack": {
        "StartFrame": "1",
        "EndFrame": "4",
        "Speed": "",
        "FadingTimeMs": "200",
        "Looping": ""
      },
      "recoil": {
        "StartFrame": "4",
        "EndFrame": "20",
        "Speed": "",
        "FadingTimeMs": "200",
        "Looping": ""
      }
    },
    "skills": {
      "20000741": {
        "name": "CardDealerWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": null,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      }
    },
    "attackLocksAttackAngle": true
  },
  "16000000": {
    "resourceId": 16000000,
    "skinId": 29000000,
    "confName": "BanditGirlDefault",
    "weaponSkillId": 20000000,
    "context": {
      "characterType": 0,
      "uniqueProperty": 0,
      "hasSkillOverrides": false,
      "weaponSkillId": 20000000
    },
    "geo": {
      "file": "shelly_redux_geo-73dd6a5c96e2.glb.gz",
      "sourceSha256": "d2535ae24f61a7f58a27a689b5b2cab50cfb382b530c7c0ad97e098f6b824f64",
      "sha256": "8c15b7e7b28ac77f22554a13ed2fb95d823154d664cba6a3ff90c9a926ca7a3a"
    },
    "clips": {
      "idle": {
        "file": "shelly_idle-dc0944109958.glb.gz",
        "source": "sc3d/shelly_idle.glb",
        "sourceSha256": "28d55a095628a52043c8d93b649947bf29f71d465e786a80e1a8ca2f554187b7",
        "sha256": "0d89d5701ba5760a4b869f20054a05c427fc43c92338557a6cb4ea7d7204c0a8",
        "csvName": "ShellyIdle",
        "sourceColumn": "IdleAnim",
        "startFrame": 0,
        "endFrame": -1,
        "speed": 1.0,
        "looping": true,
        "priority": "",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 40.0,
          "frameRate": 30.0,
          "keyframeCount": 41,
          "staticPose": false
        }
      },
      "walk": {
        "file": "shelly_walk-a3d035432892.glb.gz",
        "source": "sc3d/shelly_walk.glb",
        "sourceSha256": "94240e110e7894c1615f87efc127624690ba9fb55b6c7dbb9318144e46f29bf2",
        "sha256": "65e0c32a2ec3dd93b3df847ed07e65f52b03f26101bd737b8a33d93f0ec35c37",
        "csvName": "ShellyWalk",
        "sourceColumn": "WalkAnim",
        "startFrame": 1,
        "endFrame": 30,
        "speed": 1.0,
        "looping": true,
        "priority": "1",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 30.0,
          "frameRate": 30.0,
          "keyframeCount": 31,
          "staticPose": false
        }
      },
      "attack": {
        "file": "shelly_attack-1eccdca914dd.glb.gz",
        "source": "sc3d/shelly_attack.glb",
        "sourceSha256": "afd035b7bf56dade4b4d66518351015bfb79300a727263d40e84c3c4267a6757",
        "sha256": "245351cd5c5f14eac0da47489708d22ec33da4548c136faef53b9e0788b5738f",
        "csvName": "ShellyPrimary",
        "sourceColumn": "PrimarySkillAnim",
        "startFrame": 1,
        "endFrame": 5,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#3+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 35.0,
          "frameRate": 30.0,
          "keyframeCount": 36,
          "staticPose": false
        }
      },
      "recoil": {
        "file": "shelly_attack-1eccdca914dd.glb.gz",
        "source": "sc3d/shelly_attack.glb",
        "sourceSha256": "afd035b7bf56dade4b4d66518351015bfb79300a727263d40e84c3c4267a6757",
        "sha256": "245351cd5c5f14eac0da47489708d22ec33da4548c136faef53b9e0788b5738f",
        "csvName": "ShellyRecoil",
        "sourceColumn": "PrimarySkillRecoilAnim",
        "startFrame": 6,
        "endFrame": 20,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#4+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 35.0,
          "frameRate": 30.0,
          "keyframeCount": 36,
          "staticPose": false
        }
      }
    },
    "csv": {
      "attack": {
        "StartFrame": "1",
        "EndFrame": "5",
        "Speed": "",
        "FadingTimeMs": "",
        "Looping": ""
      },
      "recoil": {
        "StartFrame": "6",
        "EndFrame": "20",
        "Speed": "",
        "FadingTimeMs": "100",
        "Looping": ""
      }
    },
    "skills": {
      "20000000": {
        "name": "ShotgunGirlWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": 20000438,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      },
      "20000438": {
        "name": "ShotgunGirlOverchargedWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": null,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      }
    },
    "attackLocksAttackAngle": true
  },
  "16000003": {
    "resourceId": 16000003,
    "skinId": 29000004,
    "confName": "RocketGirlDefault",
    "weaponSkillId": 20000006,
    "context": {
      "characterType": 0,
      "uniqueProperty": 0,
      "hasSkillOverrides": false,
      "weaponSkillId": 20000006
    },
    "geo": {
      "file": "brock_redux_base_geo-1d513fe8f489.glb.gz",
      "sourceSha256": "67905c4f2c9fdcb6bf3b3bb1ca620397eddfcef34257d6a97392e6a1749338f1",
      "sha256": "1199d0102bb916ee4d42b0338bccb4b87c162338285aa7135f479c719b323735"
    },
    "clips": {
      "idle": {
        "file": "brock_redux_idle-1eb2f5fa1ad2.glb.gz",
        "source": "sc3d/brock_redux_idle.glb",
        "sourceSha256": "7f10c5d4bb3ef9cc872a8164a318842cfc01eb6b0ee4b4c4c12b261ba998ddc2",
        "sha256": "be0a5daa56140913811f607ee5c0205eb970872a013365c624c61cf05d6950c9",
        "csvName": "BrockIdle",
        "sourceColumn": "IdleAnim",
        "startFrame": 0,
        "endFrame": -1,
        "speed": 1.35,
        "looping": true,
        "priority": "",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 59.0,
          "frameRate": 30.0,
          "keyframeCount": 60,
          "staticPose": false
        }
      },
      "walk": {
        "file": "brock_redux_run-43d3f2352ee5.glb.gz",
        "source": "sc3d/brock_redux_run.glb",
        "sourceSha256": "f9759e4b77bfb0de22ad2b69adec6dc447b2fb7bb8e3663b184326cecf41bb92",
        "sha256": "7a461f2aee09f8503c7f130a56ce4b29ad22d4593aad08edc8631bb26ee260ee",
        "csvName": "BrockWalk",
        "sourceColumn": "WalkAnim",
        "startFrame": 0,
        "endFrame": -1,
        "speed": 1.5,
        "looping": true,
        "priority": "1",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 29.0,
          "frameRate": 30.0,
          "keyframeCount": 30,
          "staticPose": false
        }
      },
      "attack": {
        "file": "brock_redux_attack-88eaf37a8c2f.glb.gz",
        "source": "sc3d/brock_redux_attack.glb",
        "sourceSha256": "f95afebf02663142b4d13c2706eb47fee96ff90fc93c9bdefd59f42d1835a8b4",
        "sha256": "c95f8934fa1b2a9747943ab015b61a8ae648dd9b264d1b6facb2408b3d2ed747",
        "csvName": "BrockPrimary",
        "sourceColumn": "PrimarySkillAnim",
        "startFrame": 0,
        "endFrame": -1,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#3+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 9.0,
          "frameRate": 30.0,
          "keyframeCount": 10,
          "staticPose": false
        }
      },
      "recoil": {
        "file": "brock_redux_attack-88eaf37a8c2f.glb.gz",
        "source": "sc3d/brock_redux_attack.glb",
        "sourceSha256": "f95afebf02663142b4d13c2706eb47fee96ff90fc93c9bdefd59f42d1835a8b4",
        "sha256": "c95f8934fa1b2a9747943ab015b61a8ae648dd9b264d1b6facb2408b3d2ed747",
        "csvName": "BrockRecoil",
        "sourceColumn": "PrimarySkillRecoilAnim",
        "startFrame": 0,
        "endFrame": -1,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#3+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 9.0,
          "frameRate": 30.0,
          "keyframeCount": 10,
          "staticPose": false
        }
      }
    },
    "csv": {
      "attack": {
        "StartFrame": "",
        "EndFrame": "-1",
        "Speed": "",
        "FadingTimeMs": "300",
        "Looping": ""
      },
      "recoil": {
        "StartFrame": "",
        "EndFrame": "-1",
        "Speed": "",
        "FadingTimeMs": "100",
        "Looping": ""
      }
    },
    "skills": {
      "20000006": {
        "name": "RocketGirlWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": 20000686,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      },
      "20000686": {
        "name": "RocketGirlWeaponBuddy",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": null,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      }
    },
    "attackLocksAttackAngle": false
  },
  "16000005": {
    "resourceId": 16000005,
    "skinId": 29000010,
    "confName": "CactusDefault",
    "weaponSkillId": 20000010,
    "context": {
      "characterType": 0,
      "uniqueProperty": 0,
      "hasSkillOverrides": false,
      "weaponSkillId": 20000010
    },
    "geo": {
      "file": "spike_geo-192d0b9146ac.glb.gz",
      "sourceSha256": "7436ef70b6991503ea2b82a24b4c640800348237c38781c9dc017cf5d216fdeb",
      "sha256": "c0adfbc5c8a8f2ea0ae55ec2ed4a8af030eec5a8ee47e579d32191c4ba9a5215"
    },
    "clips": {
      "idle": {
        "file": "16000005-reveal-spin.glb.gz",
        "source": "sc3d/spike_idle.glb",
        "sourceSha256": "bb2fedab5d5f29ab9a9fcd7a9d8819ed6c2780cc6ed514cecc4f0026e5c462b1",
        "sha256": "83f66cb4c044d481f8a8e6a83524980f1cd01034f2409ddf02bab023adf04e2b",
        "csvName": "SpikeIdle",
        "sourceColumn": "IdleAnim",
        "startFrame": 0,
        "endFrame": -1,
        "speed": 1.0,
        "looping": true,
        "priority": "",
        "animation": {
          "firstFrame": null,
          "lastFrame": null,
          "frameRate": null,
          "keyframeCount": null,
          "staticPose": true
        }
      },
      "walk": {
        "file": "spike_walk-91e470013ecf.glb.gz",
        "source": "sc3d/spike_walk.glb",
        "sourceSha256": "b40b07198cb0187fd94013d428b3aa7113ae16909b8bfff809a9db6f72826dad",
        "sha256": "dd3af5ad802349d6a8fe6b1cfdd454e1173a326a469ec6fe6d16d266ea28739e",
        "csvName": "SpikeWalk",
        "sourceColumn": "WalkAnim",
        "startFrame": 0,
        "endFrame": -1,
        "speed": 1.0,
        "looping": true,
        "priority": "1",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 20.0,
          "frameRate": 30.0,
          "keyframeCount": 21,
          "staticPose": false
        }
      },
      "attack": {
        "file": "spike_attack-303c3f73d1c7.glb.gz",
        "source": "sc3d/spike_attack.glb",
        "sourceSha256": "9cf0ab4f51fd72b90f016e71fb7f5a4080027d43f3936c1aba434fe476596604",
        "sha256": "ff5d8ba454ed6e6a56d0d49924e3d8533d76a3b55a842407a7e05f9a03b42d91",
        "csvName": "SpikePrimary",
        "sourceColumn": "PrimarySkillAnim",
        "startFrame": 8,
        "endFrame": 20,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#4+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 20.0,
          "frameRate": 30.0,
          "keyframeCount": 21,
          "staticPose": false
        }
      },
      "recoil": {
        "file": "spike_attack-303c3f73d1c7.glb.gz",
        "source": "sc3d/spike_attack.glb",
        "sourceSha256": "9cf0ab4f51fd72b90f016e71fb7f5a4080027d43f3936c1aba434fe476596604",
        "sha256": "ff5d8ba454ed6e6a56d0d49924e3d8533d76a3b55a842407a7e05f9a03b42d91",
        "csvName": "SpikeRecoil",
        "sourceColumn": "PrimarySkillRecoilAnim",
        "startFrame": 8,
        "endFrame": 20,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#4+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 20.0,
          "frameRate": 30.0,
          "keyframeCount": 21,
          "staticPose": false
        }
      }
    },
    "csv": {
      "attack": {
        "StartFrame": "8",
        "EndFrame": "20",
        "Speed": "",
        "FadingTimeMs": "100",
        "Looping": ""
      },
      "recoil": {
        "StartFrame": "8",
        "EndFrame": "20",
        "Speed": "",
        "FadingTimeMs": "100",
        "Looping": ""
      }
    },
    "skills": {
      "20000010": {
        "name": "CactusWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": 20000440,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      },
      "20000440": {
        "name": "CactusOverchargedWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": null,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      }
    },
    "attackLocksAttackAngle": true
  },
  "16000006": {
    "resourceId": 16000006,
    "skinId": 29000012,
    "confName": "BarkeepDefault",
    "weaponSkillId": 20000012,
    "context": {
      "characterType": 0,
      "uniqueProperty": 0,
      "hasSkillOverrides": false,
      "weaponSkillId": 20000012
    },
    "geo": {
      "file": "barkeep_geo-524dd17a4569.glb.gz",
      "sourceSha256": "7d56d049a1b57d34177b7b58957953c3d754262981614dfd94b1f7c87a3e6ed9",
      "sha256": "e1d283ff3c1a9483dd65f8003a1664577378fa87a816bd1081a9386ce5191725"
    },
    "clips": {
      "idle": {
        "file": "barkeep_idle-3afe7ef82c84.glb.gz",
        "source": "sc3d/barkeep_idle.glb",
        "sourceSha256": "a0c6e510f295123143d95b75351a3bb0b9e32079174147ee597b063b11d92c66",
        "sha256": "0d807c8144b47b9323d502f726ea9043d7e05b89cf8c2c1afad0a8253afc761d",
        "csvName": "BarkeepIdle",
        "sourceColumn": "IdleAnim",
        "startFrame": 0,
        "endFrame": -1,
        "speed": 1.0,
        "looping": true,
        "priority": "",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 59.0,
          "frameRate": 30.0,
          "keyframeCount": 60,
          "staticPose": false
        }
      },
      "walk": {
        "file": "barkeep_walk-e078203d7b5d.glb.gz",
        "source": "sc3d/barkeep_walk.glb",
        "sourceSha256": "d8b9fd408bac4d7e88384a5f15e6c26ba3920df5885bf872f84df3940e718e3e",
        "sha256": "6a0837dd0ce2a28ff4cf70a6ca6c74690ce54075413b12a9571c45107f89eca3",
        "csvName": "BarkeepWalk",
        "sourceColumn": "WalkAnim",
        "startFrame": 0,
        "endFrame": 19,
        "speed": 1.2,
        "looping": true,
        "priority": "1",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 19.0,
          "frameRate": 30.0,
          "keyframeCount": 20,
          "staticPose": false
        }
      },
      "attack": {
        "file": "barkeep_attack1-2f63532d9e0f.glb.gz",
        "source": "sc3d/barkeep_attack1.glb",
        "sourceSha256": "4881bfa3d4f0cadfd7c777c2a3fa4d0c7651f3985f30005e70deec5c3f503edf",
        "sha256": "5caa3ae7578a75f067b75d78f997deba4c257e51dfb0bca285d07b726c02c0df",
        "csvName": "BarkeepPrimary",
        "sourceColumn": "PrimarySkillAnim",
        "startFrame": 1,
        "endFrame": 5,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#4+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 12.0,
          "frameRate": 30.0,
          "keyframeCount": 13,
          "staticPose": false
        }
      },
      "recoil": {
        "file": "barkeep_attack1-2f63532d9e0f.glb.gz",
        "source": "sc3d/barkeep_attack1.glb",
        "sourceSha256": "4881bfa3d4f0cadfd7c777c2a3fa4d0c7651f3985f30005e70deec5c3f503edf",
        "sha256": "5caa3ae7578a75f067b75d78f997deba4c257e51dfb0bca285d07b726c02c0df",
        "csvName": "BarkeepRecoil",
        "sourceColumn": "PrimarySkillRecoilAnim",
        "startFrame": 1,
        "endFrame": 12,
        "speed": 0.6,
        "looping": false,
        "priority": "hips_s#4+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 12.0,
          "frameRate": 30.0,
          "keyframeCount": 13,
          "staticPose": false
        }
      }
    },
    "csv": {
      "attack": {
        "StartFrame": "1",
        "EndFrame": "5",
        "Speed": "",
        "FadingTimeMs": "50",
        "Looping": ""
      },
      "recoil": {
        "StartFrame": "1",
        "EndFrame": "12",
        "Speed": "60",
        "FadingTimeMs": "50",
        "Looping": ""
      }
    },
    "skills": {
      "20000012": {
        "name": "BarkeepWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": null,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      }
    },
    "attackLocksAttackAngle": false
  },
  "16000007": {
    "resourceId": 16000007,
    "skinId": 29000013,
    "confName": "MechanicDefault",
    "weaponSkillId": 20000014,
    "context": {
      "characterType": 0,
      "uniqueProperty": 0,
      "hasSkillOverrides": false,
      "weaponSkillId": 20000014
    },
    "geo": {
      "file": "jessie_geo-98364e80898a.glb.gz",
      "sourceSha256": "db7a862ab851bded1f6fd2fc0c9391685dc10de9394b7f716d1f0c0d5f5cef72",
      "sha256": "d23933305caef17fceefa5a71ae0972a3f7883f3f3c403689550f4162c31c166"
    },
    "clips": {
      "idle": {
        "file": "jessie_idle-f584a8ed5c6f.glb.gz",
        "source": "sc3d/jessie_idle.glb",
        "sourceSha256": "b45db8032848d8cedd2a300849742b860a16caf050eca30b7ccbdc6ce475efcf",
        "sha256": "31a9f46fc498f5b57837230ff21cd342df0a57d33b004751fe61f7f6e01fbe50",
        "csvName": "JessieIdle",
        "sourceColumn": "IdleAnim",
        "startFrame": 0,
        "endFrame": -1,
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
        "file": "jessie_walk-9ad358d0c1c7.glb.gz",
        "source": "sc3d/jessie_walk.glb",
        "sourceSha256": "83ffbcf4bfb0a223d6a03bed017cd71e53badbd73caa56ee329b23b7245fe23a",
        "sha256": "0df33252b4b51c4ec228678bbd73a6f709b3ecc0fa55e1dbc9ff01bf5c8fd84c",
        "csvName": "JessieWalk",
        "sourceColumn": "WalkAnim",
        "startFrame": 0,
        "endFrame": -1,
        "speed": 1.0,
        "looping": true,
        "priority": "1",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 20.0,
          "frameRate": 30.0,
          "keyframeCount": 21,
          "staticPose": false
        }
      },
      "attack": {
        "file": "jessie_jessie_attack-8a7c0400a5a9.glb.gz",
        "source": "sc3d/jessie_jessie_attack.glb",
        "sourceSha256": "1bbbaa8dbd86fbf5bbb20815533cf966ff6e3dfc1a308f807c6d4e445d5d9dcb",
        "sha256": "167d20a92bb0241c942ae6883c64313755f4de62c1fee4a4fc22195d76706c4f",
        "csvName": "JessiePrimary",
        "sourceColumn": "PrimarySkillAnim",
        "startFrame": 0,
        "endFrame": 4,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#3+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 51.0,
          "frameRate": 30.0,
          "keyframeCount": 52,
          "staticPose": false
        }
      },
      "recoil": {
        "file": "jessie_attack-e031d7c0aa5b.glb.gz",
        "source": "sc3d/jessie_attack.glb",
        "sourceSha256": "958a1b0fda01b8e8abd79c6e765a69ff08072ea1fe14bfe44e047a20908b98a4",
        "sha256": "f7b551a5288ab120223180656fb8ca4286878a09fbe0adffbefcdd5c216dd35b",
        "csvName": "JessieRecoil",
        "sourceColumn": "PrimarySkillRecoilAnim",
        "startFrame": 1,
        "endFrame": 15,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#4+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 18.0,
          "frameRate": 30.0,
          "keyframeCount": 19,
          "staticPose": false
        }
      }
    },
    "csv": {
      "attack": {
        "StartFrame": "",
        "EndFrame": "4",
        "Speed": "",
        "FadingTimeMs": "",
        "Looping": ""
      },
      "recoil": {
        "StartFrame": "1",
        "EndFrame": "15",
        "Speed": "",
        "FadingTimeMs": "100",
        "Looping": ""
      }
    },
    "skills": {
      "20000014": {
        "name": "MechanicWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": null,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      }
    },
    "attackLocksAttackAngle": true
  },
  "16000008": {
    "resourceId": 16000008,
    "skinId": 29000014,
    "confName": "ShamanDefault",
    "weaponSkillId": 20000016,
    "context": {
      "characterType": 0,
      "uniqueProperty": 0,
      "hasSkillOverrides": false,
      "weaponSkillId": 20000016
    },
    "geo": {
      "file": "nita_geo-6cf8f9101efa.glb.gz",
      "sourceSha256": "33b9100706324fdf2566c00a7ac34df447ac9a40c5c031b2e87fe28216cb9c48",
      "sha256": "6d37a6e045162edf89abc412e548f6680dfed6d763a46c1ae961635d7a2a047f"
    },
    "clips": {
      "idle": {
        "file": "nita_idle-6a6be03bc2fa.glb.gz",
        "source": "sc3d/nita_idle.glb",
        "sourceSha256": "614c988de80009d355f8fb949f9cd5990422e56c46cf09970663d839cab69a66",
        "sha256": "95d5d99143dfc1908e2d416dec5b6bf1ca32348e021c1fd42b0eae0f823f4b55",
        "csvName": "ShamanIdle",
        "sourceColumn": "IdleAnim",
        "startFrame": 1,
        "endFrame": 34,
        "speed": 1.0,
        "looping": true,
        "priority": "",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 35.0,
          "frameRate": 30.0,
          "keyframeCount": 36,
          "staticPose": false
        }
      },
      "walk": {
        "file": "nita_walk-8551e323ecae.glb.gz",
        "source": "sc3d/nita_walk.glb",
        "sourceSha256": "c90e63b0e78e47de05e25a3007b91397917a809371ad1de977f25c93796d6c0d",
        "sha256": "197fd75ad600894da030e225aafdd084f6c97db76867ddef9307ac80e47211be",
        "csvName": "ShamanWalk",
        "sourceColumn": "WalkAnim",
        "startFrame": 1,
        "endFrame": 29,
        "speed": 1.7,
        "looping": true,
        "priority": "1",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 30.0,
          "frameRate": 30.0,
          "keyframeCount": 31,
          "staticPose": false
        }
      },
      "attack": {
        "file": "nita_make_attack-63aea21e0095.glb.gz",
        "source": "sc3d/nita_make_attack.glb",
        "sourceSha256": "1ca61dcd58a80fd1fa74040c532a13a834052ff60b247bc0d6f01787f3192df2",
        "sha256": "4311258ab13c71858b792378d0833c2dbc66b36b7b6c1cc46406c42752b5695c",
        "csvName": "ShamanAttack",
        "sourceColumn": "PrimarySkillAnim",
        "startFrame": 3,
        "endFrame": 26,
        "speed": 1.0,
        "looping": false,
        "priority": "spine_lower_s#4",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 28.0,
          "frameRate": 30.0,
          "keyframeCount": 29,
          "staticPose": false
        }
      },
      "recoil": {
        "file": "nita_make_attack-63aea21e0095.glb.gz",
        "source": "sc3d/nita_make_attack.glb",
        "sourceSha256": "1ca61dcd58a80fd1fa74040c532a13a834052ff60b247bc0d6f01787f3192df2",
        "sha256": "4311258ab13c71858b792378d0833c2dbc66b36b7b6c1cc46406c42752b5695c",
        "csvName": "ShamanRecoil",
        "sourceColumn": "PrimarySkillRecoilAnim",
        "startFrame": 3,
        "endFrame": 26,
        "speed": 1.0,
        "looping": false,
        "priority": "spine_lower_s#4",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 28.0,
          "frameRate": 30.0,
          "keyframeCount": 29,
          "staticPose": false
        }
      }
    },
    "csv": {
      "attack": {
        "StartFrame": "3",
        "EndFrame": "26",
        "Speed": "",
        "FadingTimeMs": "200",
        "Looping": ""
      },
      "recoil": {
        "StartFrame": "3",
        "EndFrame": "26",
        "Speed": "",
        "FadingTimeMs": "200",
        "Looping": ""
      }
    },
    "skills": {
      "20000016": {
        "name": "ShamanWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": 20000017,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      },
      "20000017": {
        "name": "ShamanOverchargedWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": null,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      }
    },
    "attackLocksAttackAngle": true
  },
  "16000012": {
    "resourceId": 16000012,
    "skinId": 29000019,
    "confName": "CrowDefault",
    "weaponSkillId": 20000025,
    "context": {
      "characterType": 0,
      "uniqueProperty": 0,
      "hasSkillOverrides": false,
      "weaponSkillId": 20000025
    },
    "geo": {
      "file": "crow_geo-361670b021b7.glb.gz",
      "sourceSha256": "df4c69629dacc5e8e7c20f3b285396e266a6b346ee760ded3f3f9f8cee904c0d",
      "sha256": "212852d45f3878ab9e66d23996253f5ed9752c27c49a843cc6111127a601ff38"
    },
    "clips": {
      "idle": {
        "file": "crow_idle-94087c83b2f4.glb.gz",
        "source": "sc3d/crow_idle.glb",
        "sourceSha256": "d870d9198dcb762827eb214e70b5ca0d2cc3132066f8953b01c8e09df6af57ab",
        "sha256": "ba4ff84f3c29f03c8301adf2d835404d47d7e9184ea42a1f2393aba9893a5114",
        "csvName": "CrowIdle",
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
        "file": "crow_walk-6849af74e090.glb.gz",
        "source": "sc3d/crow_walk.glb",
        "sourceSha256": "724284c27d0481768eb559eebdb716e41f7e56b8237408b3ed577682000e657b",
        "sha256": "00b95e959f0469a63849be373016241dd5b83f847bb7ff307ecbe63ba289e05c",
        "csvName": "CrowWalk",
        "sourceColumn": "WalkAnim",
        "startFrame": 1,
        "endFrame": 19,
        "speed": 1.0,
        "looping": true,
        "priority": "1",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 19.0,
          "frameRate": 30.0,
          "keyframeCount": 20,
          "staticPose": false
        }
      },
      "attack": {
        "file": "crow_attack-4782170d8408.glb.gz",
        "source": "sc3d/crow_attack.glb",
        "sourceSha256": "b88b3eadafd468881eb47cd0973f94ea26658238756d567e051a2fa24bf68beb",
        "sha256": "ab3074df636c2c476625480fb2563069c959ea2f20d931441f3e286f4beabb52",
        "csvName": "CrowPrimary",
        "sourceColumn": "PrimarySkillAnim",
        "startFrame": 0,
        "endFrame": 5,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#3+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 28.0,
          "frameRate": 30.0,
          "keyframeCount": 29,
          "staticPose": false
        }
      },
      "recoil": {
        "file": "crow_attack-4782170d8408.glb.gz",
        "source": "sc3d/crow_attack.glb",
        "sourceSha256": "b88b3eadafd468881eb47cd0973f94ea26658238756d567e051a2fa24bf68beb",
        "sha256": "ab3074df636c2c476625480fb2563069c959ea2f20d931441f3e286f4beabb52",
        "csvName": "CrowRecoil",
        "sourceColumn": "PrimarySkillRecoilAnim",
        "startFrame": 5,
        "endFrame": 20,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#4+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 28.0,
          "frameRate": 30.0,
          "keyframeCount": 29,
          "staticPose": false
        }
      }
    },
    "csv": {
      "attack": {
        "StartFrame": "",
        "EndFrame": "5",
        "Speed": "",
        "FadingTimeMs": "100",
        "Looping": ""
      },
      "recoil": {
        "StartFrame": "5",
        "EndFrame": "20",
        "Speed": "",
        "FadingTimeMs": "200",
        "Looping": ""
      }
    },
    "skills": {
      "20000025": {
        "name": "CrowWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": 20000026,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      },
      "20000026": {
        "name": "CrowOverchargedWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": null,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      }
    },
    "attackLocksAttackAngle": true
  },
  "16000013": {
    "resourceId": 16000013,
    "skinId": 29000021,
    "confName": "DeadMariachiDefault",
    "weaponSkillId": 20000028,
    "context": {
      "characterType": 0,
      "uniqueProperty": 0,
      "hasSkillOverrides": false,
      "weaponSkillId": 20000028
    },
    "geo": {
      "file": "poco_geo-c9d7c0e5e61d.glb.gz",
      "sourceSha256": "5357344cb448e15b60524a2f5365a8b73a0ae376d02d4f51f92f8fa437931bdf",
      "sha256": "41d83db15cddc30d563423a14988889cb77238e46a39abb81344f522deaf0b24"
    },
    "clips": {
      "idle": {
        "file": "poco_idle-025d84a4b78a.glb.gz",
        "source": "sc3d/poco_idle.glb",
        "sourceSha256": "4583ebd7bd4b4e7be2debed39628d5fec9ecf44f1ff65e8f38c96cef56096730",
        "sha256": "d4968799c788b24123daceeac27101846021884aa9694ca9c2119397e8576793",
        "csvName": "PocoIdle",
        "sourceColumn": "IdleAnim",
        "startFrame": -1,
        "endFrame": -1,
        "speed": 1.0,
        "looping": true,
        "priority": "",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 60.0,
          "frameRate": 30.0,
          "keyframeCount": 61,
          "staticPose": false
        }
      },
      "walk": {
        "file": "poco_walk-e36d6acbfe61.glb.gz",
        "source": "sc3d/poco_walk.glb",
        "sourceSha256": "5b7a431856bbb0c6491bb01df68f8f6074c297a3e73605b0c86950f6ad37fdef",
        "sha256": "f0e26c54f459978ec0e84b0ab1d65f35dea5a9312464abc40532106b5edaa414",
        "csvName": "PocoWalk",
        "sourceColumn": "WalkAnim",
        "startFrame": -1,
        "endFrame": -1,
        "speed": 1.6,
        "looping": true,
        "priority": "1",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 30.0,
          "frameRate": 30.0,
          "keyframeCount": 31,
          "staticPose": false
        }
      },
      "attack": {
        "file": "poco_attack-6a2519de3c86.glb.gz",
        "source": "sc3d/poco_attack.glb",
        "sourceSha256": "4b78a3d00d0cb7c0d02182178fe366836bd2fa5bd86bca7a45f3f1406db0a304",
        "sha256": "e3f4b04d630bc7da163e9a120a6be568821cfc9b24725bf6d5e8c9de70808a09",
        "csvName": "PocoAttack",
        "sourceColumn": "PrimarySkillAnim",
        "startFrame": 0,
        "endFrame": 5,
        "speed": 1.0,
        "looping": false,
        "priority": "spine_lower_s#3",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 20.0,
          "frameRate": 30.0,
          "keyframeCount": 21,
          "staticPose": false
        }
      },
      "recoil": {
        "file": "poco_attack-6a2519de3c86.glb.gz",
        "source": "sc3d/poco_attack.glb",
        "sourceSha256": "4b78a3d00d0cb7c0d02182178fe366836bd2fa5bd86bca7a45f3f1406db0a304",
        "sha256": "e3f4b04d630bc7da163e9a120a6be568821cfc9b24725bf6d5e8c9de70808a09",
        "csvName": "PocoRecoil",
        "sourceColumn": "PrimarySkillRecoilAnim",
        "startFrame": 4,
        "endFrame": 20,
        "speed": 1.0,
        "looping": false,
        "priority": "spine_lower_s#4",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 20.0,
          "frameRate": 30.0,
          "keyframeCount": 21,
          "staticPose": false
        }
      }
    },
    "csv": {
      "attack": {
        "StartFrame": "",
        "EndFrame": "5",
        "Speed": "",
        "FadingTimeMs": "100",
        "Looping": ""
      },
      "recoil": {
        "StartFrame": "4",
        "EndFrame": "20",
        "Speed": "",
        "FadingTimeMs": "100",
        "Looping": ""
      }
    },
    "skills": {
      "20000028": {
        "name": "DeadMariachiWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": 20000029,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      },
      "20000029": {
        "name": "DeadMariachiWeaponOvercharged",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": null,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      }
    },
    "attackLocksAttackAngle": false
  },
  "16000014": {
    "resourceId": 16000014,
    "skinId": 29000022,
    "confName": "BowDudeDefault",
    "weaponSkillId": 20000034,
    "context": {
      "characterType": 0,
      "uniqueProperty": 0,
      "hasSkillOverrides": false,
      "weaponSkillId": 20000034
    },
    "geo": {
      "file": "bo_redux_geo-2005a07b293b.glb.gz",
      "sourceSha256": "ed0f0ec1cf59de8545bf555ec146b387cde3e15cf8111846062d54a204e1b9f7",
      "sha256": "f731f94a97be47c9d9b0c81f32dae047bc767777e81714225a9063f4c37308c3"
    },
    "clips": {
      "idle": {
        "file": "bo_idle-0b3ff10bbab5.glb.gz",
        "source": "sc3d/bo_idle.glb",
        "sourceSha256": "590996bba617d27461331b72a79c64214bb1bf860bf37da81594c354353319ce",
        "sha256": "d4b7fec1bccbf30e432f130bf5d496ea710a0ffd14288d333eff06014d5cfe93",
        "csvName": "BowGuyIdle",
        "sourceColumn": "IdleAnim",
        "startFrame": 1,
        "endFrame": 29,
        "speed": 1.0,
        "looping": true,
        "priority": "",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 30.0,
          "frameRate": 30.0,
          "keyframeCount": 31,
          "staticPose": false
        }
      },
      "walk": {
        "file": "bo_walk-a9667aa6ed88.glb.gz",
        "source": "sc3d/bo_walk.glb",
        "sourceSha256": "f6d9384f3a11ece57b83e3de2aa5bacf8a8961778ac2f4af817ccc3cbd354199",
        "sha256": "6467d618a152b966d07b0a0432ebc9024cbc19944351f7c3587fb623a5b4106e",
        "csvName": "BowGuyWalk",
        "sourceColumn": "WalkAnim",
        "startFrame": 1,
        "endFrame": 20,
        "speed": 1.0,
        "looping": true,
        "priority": "1",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 21.0,
          "frameRate": 30.0,
          "keyframeCount": 22,
          "staticPose": false
        }
      },
      "attack": {
        "file": "bo_cupid_attack-5f1dcb09340a.glb.gz",
        "source": "sc3d/bo_cupid_attack.glb",
        "sourceSha256": "fd2c5e23c1879bf77df42c61c55a778cdcdb819eb496cc97cce92c4567e7abce",
        "sha256": "f4c022a81a0808ae0d3991d718b7ea944bce7c5489a4359e1a536d9f5280e6a2",
        "csvName": "BowGuyAttack",
        "sourceColumn": "PrimarySkillAnim",
        "startFrame": 1,
        "endFrame": 12,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#4+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 28.0,
          "frameRate": 30.0,
          "keyframeCount": 29,
          "staticPose": false
        }
      },
      "recoil": {
        "file": "bo_attack-7ab7f7fd7f7f.glb.gz",
        "source": "sc3d/bo_attack.glb",
        "sourceSha256": "2490ad23f4e36a9d3399915dd0247841fbabd815ea38b23903bf58de609c4257",
        "sha256": "1cf0442baa74319048754040ac446124598e34a70cfea049007be1fed7b25545",
        "csvName": "BowGuyRecoil",
        "sourceColumn": "PrimarySkillRecoilAnim",
        "startFrame": 13,
        "endFrame": 30,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#4+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 30.0,
          "frameRate": 30.0,
          "keyframeCount": 31,
          "staticPose": false
        }
      }
    },
    "csv": {
      "attack": {
        "StartFrame": "1",
        "EndFrame": "12",
        "Speed": "",
        "FadingTimeMs": "350",
        "Looping": ""
      },
      "recoil": {
        "StartFrame": "13",
        "EndFrame": "30",
        "Speed": "",
        "FadingTimeMs": "350",
        "Looping": ""
      }
    },
    "skills": {
      "20000034": {
        "name": "BowDudeWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": 20000573,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      },
      "20000573": {
        "name": "BowDudeOverchargedWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": null,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      }
    },
    "attackLocksAttackAngle": false
  },
  "16000016": {
    "resourceId": 16000016,
    "skinId": 29000024,
    "confName": "MinigunDudeDefault",
    "weaponSkillId": 20000039,
    "context": {
      "characterType": 0,
      "uniqueProperty": 0,
      "hasSkillOverrides": false,
      "weaponSkillId": 20000039
    },
    "geo": {
      "file": "pam_geo-2d6581d58f29.glb.gz",
      "sourceSha256": "699044955d2eeb519b1b382590bf784b82354a98f83696cedbf4133f23dda81a",
      "sha256": "4ab0ecedbf6f20467aca48ffafdcc909cf60c35dac1991c432adf18e8a92c273"
    },
    "clips": {
      "idle": {
        "file": "pam_idle-2b116299a4a8.glb.gz",
        "source": "sc3d/pam_idle.glb",
        "sourceSha256": "82f71ebd30dac292c67dd38be8ba3b42fa890765fde189a433c910950be1e82b",
        "sha256": "73e2c66744908dc0e58af2c0bd8dcfa4d24dcf3302e345b933aa2bd012b3059f",
        "csvName": "PamIdle",
        "sourceColumn": "IdleAnim",
        "startFrame": 1,
        "endFrame": -1,
        "speed": 1.0,
        "looping": true,
        "priority": "",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 38.0,
          "frameRate": 30.0,
          "keyframeCount": 39,
          "staticPose": false
        }
      },
      "walk": {
        "file": "pam_walk-29b14c49defe.glb.gz",
        "source": "sc3d/pam_walk.glb",
        "sourceSha256": "473b785b84ef3a4c31e4764b351c37d9b7c2f5c9931acdc0724950f0f633332d",
        "sha256": "b46cc724a1ebcbfce387787f132ddc38e02ff5c62eaae796e48300327f71a349",
        "csvName": "PamWalk",
        "sourceColumn": "WalkAnim",
        "startFrame": 1,
        "endFrame": 22,
        "speed": 1.0,
        "looping": true,
        "priority": "1",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 21.0,
          "frameRate": 30.0,
          "keyframeCount": 22,
          "staticPose": false
        }
      },
      "attack": {
        "file": "pam_attack-031f59801d24.glb.gz",
        "source": "sc3d/pam_attack.glb",
        "sourceSha256": "ffbffdc5c658a8a70b47dd838fc3e4636b6c9e97c10c69c78491e0eb9442361e",
        "sha256": "d28c6d08d056d2d6ceaa2dd0814c7b5d9305c0a651099f306d43ae1cb72297b8",
        "csvName": "PamAttack",
        "sourceColumn": "PrimarySkillAnim",
        "startFrame": 0,
        "endFrame": 4,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#3+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 18.0,
          "frameRate": 30.0,
          "keyframeCount": 19,
          "staticPose": false
        }
      },
      "recoil": {
        "file": "pam_attack-031f59801d24.glb.gz",
        "source": "sc3d/pam_attack.glb",
        "sourceSha256": "ffbffdc5c658a8a70b47dd838fc3e4636b6c9e97c10c69c78491e0eb9442361e",
        "sha256": "d28c6d08d056d2d6ceaa2dd0814c7b5d9305c0a651099f306d43ae1cb72297b8",
        "csvName": "PamRecoil",
        "sourceColumn": "PrimarySkillRecoilAnim",
        "startFrame": 4,
        "endFrame": 20,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#4+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 18.0,
          "frameRate": 30.0,
          "keyframeCount": 19,
          "staticPose": false
        }
      }
    },
    "csv": {
      "attack": {
        "StartFrame": "",
        "EndFrame": "4",
        "Speed": "",
        "FadingTimeMs": "",
        "Looping": ""
      },
      "recoil": {
        "StartFrame": "4",
        "EndFrame": "20",
        "Speed": "",
        "FadingTimeMs": "100",
        "Looping": ""
      }
    },
    "skills": {
      "20000039": {
        "name": "MinigunDudeWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": null,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      }
    },
    "attackLocksAttackAngle": true
  },
  "16000017": {
    "resourceId": 16000017,
    "skinId": 29000032,
    "confName": "BlackholeDefault",
    "weaponSkillId": 20000042,
    "context": {
      "characterType": 0,
      "uniqueProperty": 0,
      "hasSkillOverrides": false,
      "weaponSkillId": 20000042
    },
    "geo": {
      "file": "tara_geo-c6c9b2639899.glb.gz",
      "sourceSha256": "85c30fd5cf4df3ecd2ed5f2a8213ba39def0641f54e0ba471cd8b472226c9526",
      "sha256": "3e0e604d61e8e380e47cbad19daab519957c7ec93fdf21a8be5e3c4658855591"
    },
    "clips": {
      "idle": {
        "file": "tara_idle-100b18643f03.glb.gz",
        "source": "sc3d/tara_idle.glb",
        "sourceSha256": "0458dfe1bbec06c944e0d399afb772debfc598f4aa3faa261cb8bac1bc3a41a5",
        "sha256": "38170e625edd2526c67f8519bb380294558297e19c79fc2a16c0dc4e34e52024",
        "csvName": "TaraIdle",
        "sourceColumn": "IdleAnim",
        "startFrame": 1,
        "endFrame": -1,
        "speed": 1.0,
        "looping": true,
        "priority": "5",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 28.0,
          "frameRate": 30.0,
          "keyframeCount": 29,
          "staticPose": false
        }
      },
      "walk": {
        "file": "tara_walk-4e88a17e3d58.glb.gz",
        "source": "sc3d/tara_walk.glb",
        "sourceSha256": "0f49e0a3cb0f0e920b1dbf52ae1a17b3708aba5fb20bbf6d5e9242271e9420ee",
        "sha256": "1e1e0b806f604f07fec07e51b4d67f8f36ee01da94bcb73160662696fa9a9fc5",
        "csvName": "TaraWalk",
        "sourceColumn": "WalkAnim",
        "startFrame": 1,
        "endFrame": 20,
        "speed": 0.8,
        "looping": true,
        "priority": "1",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 21.0,
          "frameRate": 30.0,
          "keyframeCount": 22,
          "staticPose": false
        }
      },
      "attack": {
        "file": "tara_attack-b3963b92cd60.glb.gz",
        "source": "sc3d/tara_attack.glb",
        "sourceSha256": "ef8e8c62134e05bbefb34e03c789efab538702571d1570cc553cfa5eaaf1d80c",
        "sha256": "777ecee1f7512024a0740bfa68cdebec23095fd592abd51e51b337559d029de2",
        "csvName": "TaraPrimary",
        "sourceColumn": "PrimarySkillAnim",
        "startFrame": 1,
        "endFrame": 4,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#4+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 25.0,
          "frameRate": 30.0,
          "keyframeCount": 26,
          "staticPose": false
        }
      },
      "recoil": {
        "file": "tara_attack-b3963b92cd60.glb.gz",
        "source": "sc3d/tara_attack.glb",
        "sourceSha256": "ef8e8c62134e05bbefb34e03c789efab538702571d1570cc553cfa5eaaf1d80c",
        "sha256": "777ecee1f7512024a0740bfa68cdebec23095fd592abd51e51b337559d029de2",
        "csvName": "TaraRecoil",
        "sourceColumn": "PrimarySkillRecoilAnim",
        "startFrame": 4,
        "endFrame": 20,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#4+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 25.0,
          "frameRate": 30.0,
          "keyframeCount": 26,
          "staticPose": false
        }
      }
    },
    "csv": {
      "attack": {
        "StartFrame": "1",
        "EndFrame": "4",
        "Speed": "",
        "FadingTimeMs": "200",
        "Looping": ""
      },
      "recoil": {
        "StartFrame": "4",
        "EndFrame": "20",
        "Speed": "",
        "FadingTimeMs": "200",
        "Looping": ""
      }
    },
    "skills": {
      "20000042": {
        "name": "BlackHoleWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": null,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      }
    },
    "attackLocksAttackAngle": true
  },
  "16000019": {
    "resourceId": 16000019,
    "skinId": 29000041,
    "confName": "ArtilleryGalDefault",
    "weaponSkillId": 20000047,
    "context": {
      "characterType": 0,
      "uniqueProperty": 0,
      "hasSkillOverrides": false,
      "weaponSkillId": 20000047
    },
    "geo": {
      "file": "penny_geo-6a67d3acde04.glb.gz",
      "sourceSha256": "4ab1b501ea25a1b0507f3d95a377d615b4144bffc16e99b7bdfa6327f85f6774",
      "sha256": "06c2b472dce22c4c141ed5974df0ce8f03a8cb09d45ff32968bf00b18ea23a50"
    },
    "clips": {
      "idle": {
        "file": "penny_idle-851bf8b8c658.glb.gz",
        "source": "sc3d/penny_idle.glb",
        "sourceSha256": "2f63c26bbe68b6498e021cdbf7abcda471460402770889cc8511363e33430704",
        "sha256": "09b6e3c764336ecfcd835da1644e105646980cc025220a04b924548bfaf0f58e",
        "csvName": "PennyIdle",
        "sourceColumn": "IdleAnim",
        "startFrame": 0,
        "endFrame": -1,
        "speed": 1.3,
        "looping": true,
        "priority": "",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 35.0,
          "frameRate": 30.0,
          "keyframeCount": 36,
          "staticPose": false
        }
      },
      "walk": {
        "file": "penny_walk-5dc3bde8b825.glb.gz",
        "source": "sc3d/penny_walk.glb",
        "sourceSha256": "0194a61b0cd951c7b0719a757dd52621df89279dded79294f2bbd5dcfdb54dfe",
        "sha256": "80ab1c3a392b0ae0a35a8fb6f031d227721864729576a6724c3e0d262d5948d7",
        "csvName": "PennyWalk",
        "sourceColumn": "WalkAnim",
        "startFrame": 0,
        "endFrame": 19,
        "speed": 1.0,
        "looping": true,
        "priority": "1",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 19.0,
          "frameRate": 30.0,
          "keyframeCount": 20,
          "staticPose": false
        }
      },
      "attack": {
        "file": "penny_attack-cebeca271b85.glb.gz",
        "source": "sc3d/penny_attack.glb",
        "sourceSha256": "b4142e8a83a9ea92206a2816c447466b70cd03a3525300f713dec37a25fa9c0f",
        "sha256": "f392e43f04b7b9a1b6765fdba59917d1178ddd818e629cd1828ab07a1e0b8943",
        "csvName": "PennyPrimary",
        "sourceColumn": "PrimarySkillAnim",
        "startFrame": 1,
        "endFrame": 4,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#3+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 28.0,
          "frameRate": 30.0,
          "keyframeCount": 29,
          "staticPose": false
        }
      },
      "recoil": {
        "file": "penny_attack-cebeca271b85.glb.gz",
        "source": "sc3d/penny_attack.glb",
        "sourceSha256": "b4142e8a83a9ea92206a2816c447466b70cd03a3525300f713dec37a25fa9c0f",
        "sha256": "f392e43f04b7b9a1b6765fdba59917d1178ddd818e629cd1828ab07a1e0b8943",
        "csvName": "PennyRecoil",
        "sourceColumn": "PrimarySkillRecoilAnim",
        "startFrame": 1,
        "endFrame": 20,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#4+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 28.0,
          "frameRate": 30.0,
          "keyframeCount": 29,
          "staticPose": false
        }
      }
    },
    "csv": {
      "attack": {
        "StartFrame": "1",
        "EndFrame": "4",
        "Speed": "",
        "FadingTimeMs": "",
        "Looping": ""
      },
      "recoil": {
        "StartFrame": "1",
        "EndFrame": "20",
        "Speed": "",
        "FadingTimeMs": "150",
        "Looping": ""
      }
    },
    "skills": {
      "20000047": {
        "name": "ArtilleryDudeWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": null,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      }
    },
    "attackLocksAttackAngle": true
  },
  "16000021": {
    "resourceId": 16000021,
    "skinId": 29000067,
    "confName": "HookDefault",
    "weaponSkillId": 20000057,
    "context": {
      "characterType": 0,
      "uniqueProperty": 0,
      "hasSkillOverrides": false,
      "weaponSkillId": 20000057
    },
    "geo": {
      "file": "gene_geo-b94e728f659b.glb.gz",
      "sourceSha256": "d9917f8e59fdee69c2577ec72d6fa3e4c52abd7706bb0d16b34430049d05011f",
      "sha256": "c7e0604bd00d528e7bf89b7a422860ff65b24b3ee3645ce741c7d7d702b91abe"
    },
    "clips": {
      "idle": {
        "file": "gene_anim_idle-a6d0fe9f5ac3.glb.gz",
        "source": "sc3d/gene_anim_idle.glb",
        "sourceSha256": "151d27425187eec9dfdef494252e2790f132724c0935296f2342a0ce651b83df",
        "sha256": "8ac7f7678a75d9f46f9fb521afcfa2f4b0ed2565500ffdd08fb374f9c7a27ef1",
        "csvName": "GeneIdle",
        "sourceColumn": "IdleAnim",
        "startFrame": 0,
        "endFrame": 79,
        "speed": 1.0,
        "looping": true,
        "priority": "",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 80.0,
          "frameRate": 30.0,
          "keyframeCount": 81,
          "staticPose": false
        }
      },
      "walk": {
        "file": "gene_anim_walk-6ca513413ba4.glb.gz",
        "source": "sc3d/gene_anim_walk.glb",
        "sourceSha256": "7ca119df1d8420bd4cc101f4a6af0f9f89d7ea8c230ef7cdf541bbdc9a297059",
        "sha256": "5be806a17e6e77f96e5c8b1e5a9e92a390d889389fbbf51acd52c3ebf49277ac",
        "csvName": "GeneWalk",
        "sourceColumn": "WalkAnim",
        "startFrame": 1,
        "endFrame": 29,
        "speed": 1.2,
        "looping": true,
        "priority": "1",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 30.0,
          "frameRate": 30.0,
          "keyframeCount": 31,
          "staticPose": false
        }
      },
      "attack": {
        "file": "gene_anim_attack-28366d920bc8.glb.gz",
        "source": "sc3d/gene_anim_attack.glb",
        "sourceSha256": "3f16a028855c5f862db7f9f17f7c96e49f2b61e12cc0918bb73fb1b747bde294",
        "sha256": "58524bcf83dc87beb504fc4d9e4d9d80eece7fe7d83994947389143fc769d96e",
        "csvName": "GeneAttack",
        "sourceColumn": "PrimarySkillAnim",
        "startFrame": 1,
        "endFrame": 5,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#3+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 30.0,
          "frameRate": 30.0,
          "keyframeCount": 31,
          "staticPose": false
        }
      },
      "recoil": {
        "file": "gene_anim_attack-28366d920bc8.glb.gz",
        "source": "sc3d/gene_anim_attack.glb",
        "sourceSha256": "3f16a028855c5f862db7f9f17f7c96e49f2b61e12cc0918bb73fb1b747bde294",
        "sha256": "58524bcf83dc87beb504fc4d9e4d9d80eece7fe7d83994947389143fc769d96e",
        "csvName": "GeneAttackRecoil",
        "sourceColumn": "PrimarySkillRecoilAnim",
        "startFrame": 5,
        "endFrame": 20,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#4+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 30.0,
          "frameRate": 30.0,
          "keyframeCount": 31,
          "staticPose": false
        }
      }
    },
    "csv": {
      "attack": {
        "StartFrame": "1",
        "EndFrame": "5",
        "Speed": "",
        "FadingTimeMs": "",
        "Looping": ""
      },
      "recoil": {
        "StartFrame": "5",
        "EndFrame": "20",
        "Speed": "",
        "FadingTimeMs": "100",
        "Looping": ""
      }
    },
    "skills": {
      "20000057": {
        "name": "HookWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": null,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      }
    },
    "attackLocksAttackAngle": true
  },
  "16000022": {
    "resourceId": 16000022,
    "skinId": 29000086,
    "confName": "ClusterBombDefault",
    "weaponSkillId": 20000059,
    "context": {
      "characterType": 0,
      "uniqueProperty": 0,
      "hasSkillOverrides": false,
      "weaponSkillId": 20000059
    },
    "geo": {
      "file": "tick_redux_geo-e94d86f77c68.glb.gz",
      "sourceSha256": "1497cfe9a88701a177c61700c246136ee8da366b0545141c82372200ee571703",
      "sha256": "0eb2f1786428793415b431872d07d1c1b1385635f3926abc7388bfa168384ce3"
    },
    "clips": {
      "idle": {
        "file": "tick_idle-1e11b481bcef.glb.gz",
        "source": "sc3d/tick_idle.glb",
        "sourceSha256": "7e2356b510d92ff8a2dcc3da1528e835984bd3b08dae2d7fa70388a0584c9a4e",
        "sha256": "ea1d7783b9d31d614025cb3c7c095d72a4067d1bd29ce72c982f62bfc0546ece",
        "csvName": "TickIdle",
        "sourceColumn": "IdleAnim",
        "startFrame": 1,
        "endFrame": 47,
        "speed": 1.0,
        "looping": true,
        "priority": "",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 48.0,
          "frameRate": 30.0,
          "keyframeCount": 49,
          "staticPose": false
        }
      },
      "walk": {
        "file": "tick_walk-1eb0d79f1f48.glb.gz",
        "source": "sc3d/tick_walk.glb",
        "sourceSha256": "74dd47bb1ccd3c24bf1076a5c48abd5c8f74910a54be3c1155522cab12af3cf1",
        "sha256": "e2a6a8dc2a5c9370e76187086431ac07f0e7a71c961eff6efa067c3520f87e84",
        "csvName": "TickWalk",
        "sourceColumn": "WalkAnim",
        "startFrame": 1,
        "endFrame": 21,
        "speed": 1.25,
        "looping": true,
        "priority": "1",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 22.0,
          "frameRate": 30.0,
          "keyframeCount": 23,
          "staticPose": false
        }
      },
      "attack": {
        "file": "tick_attack-af43d35c4b91.glb.gz",
        "source": "sc3d/tick_attack.glb",
        "sourceSha256": "6a014dab6c2e0af2ee154973625a33cf98ace0006fb1c14168887afbef686deb",
        "sha256": "b38f351925186722cbc8b57db1130c1ee92feb4f7137e696c5b2550773041083",
        "csvName": "TickPrimary",
        "sourceColumn": "PrimarySkillAnim",
        "startFrame": 1,
        "endFrame": 20,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#4+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 30.0,
          "frameRate": 30.0,
          "keyframeCount": 31,
          "staticPose": false
        }
      },
      "recoil": {
        "file": "tick_attack-af43d35c4b91.glb.gz",
        "source": "sc3d/tick_attack.glb",
        "sourceSha256": "6a014dab6c2e0af2ee154973625a33cf98ace0006fb1c14168887afbef686deb",
        "sha256": "b38f351925186722cbc8b57db1130c1ee92feb4f7137e696c5b2550773041083",
        "csvName": "TickRecoil",
        "sourceColumn": "PrimarySkillRecoilAnim",
        "startFrame": 1,
        "endFrame": 20,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#4+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 30.0,
          "frameRate": 30.0,
          "keyframeCount": 31,
          "staticPose": false
        }
      }
    },
    "csv": {
      "attack": {
        "StartFrame": "1",
        "EndFrame": "20",
        "Speed": "",
        "FadingTimeMs": "25",
        "Looping": ""
      },
      "recoil": {
        "StartFrame": "1",
        "EndFrame": "20",
        "Speed": "",
        "FadingTimeMs": "100",
        "Looping": ""
      }
    },
    "skills": {
      "20000059": {
        "name": "ClusterBombDudeWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": null,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      }
    },
    "attackLocksAttackAngle": true
  },
  "16000025": {
    "resourceId": 16000025,
    "skinId": 29000073,
    "confName": "WhirlwindDefault",
    "weaponSkillId": 20000068,
    "context": {
      "characterType": 0,
      "uniqueProperty": 0,
      "hasSkillOverrides": false,
      "weaponSkillId": 20000068
    },
    "geo": {
      "file": "carl_redux_geo-8f3493f47ac0.glb.gz",
      "sourceSha256": "1bdfd924dfee2dd069b63709bb48bb59856e7e88c99e73afe82104475835d444",
      "sha256": "abb7acf870341810c2a8b3965bd82dbb9f0540171dc093e4100d2056a9b69438"
    },
    "clips": {
      "idle": {
        "file": "carl_idle-aaacb9ccf4b7.glb.gz",
        "source": "sc3d/carl_idle.glb",
        "sourceSha256": "87c0ff4e0e60043fe1aacf950c38ada8a827fe6d9c782214b707393935372577",
        "sha256": "a0796d47dc1b05371552f48c7067c1fff1a5e6c8434e701324d97daf7f3319ca",
        "csvName": "CarlIdle",
        "sourceColumn": "IdleAnim",
        "startFrame": 0,
        "endFrame": -1,
        "speed": 1.0,
        "looping": true,
        "priority": "cart_frame_s#1",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 180.0,
          "frameRate": 30.0,
          "keyframeCount": 181,
          "staticPose": false
        }
      },
      "walk": {
        "file": "carl_walk-077fa5423009.glb.gz",
        "source": "sc3d/carl_walk.glb",
        "sourceSha256": "162dc981a3dd259d7be90c68a09e595bf05347e90b42be790750b1afad39e583",
        "sha256": "6ecf2e9bcf9c36a5b28c87155cebd4691224fe16fac210876f047e9a6cd6f067",
        "csvName": "CarlWalk",
        "sourceColumn": "WalkAnim",
        "startFrame": 0,
        "endFrame": -1,
        "speed": 1.0,
        "looping": true,
        "priority": "1",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 120.0,
          "frameRate": 30.0,
          "keyframeCount": 121,
          "staticPose": false
        }
      },
      "attack": {
        "file": "carl_attack-904782d682a9.glb.gz",
        "source": "sc3d/carl_attack.glb",
        "sourceSha256": "1e0ba7c845ac5539a511716413bc00ecf7ba440bd540154819de3b420d275795",
        "sha256": "af6ba3188145b38d0394197495e22b894f1218cd13a15fc476dab8190dea96bb",
        "csvName": "CarlAttack",
        "sourceColumn": "PrimarySkillAnim",
        "startFrame": 1,
        "endFrame": 5,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#4+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 35.0,
          "frameRate": 30.0,
          "keyframeCount": 36,
          "staticPose": false
        }
      },
      "recoil": {
        "file": "carl_attack-904782d682a9.glb.gz",
        "source": "sc3d/carl_attack.glb",
        "sourceSha256": "1e0ba7c845ac5539a511716413bc00ecf7ba440bd540154819de3b420d275795",
        "sha256": "af6ba3188145b38d0394197495e22b894f1218cd13a15fc476dab8190dea96bb",
        "csvName": "CarlAttackRecoil",
        "sourceColumn": "PrimarySkillRecoilAnim",
        "startFrame": 5,
        "endFrame": 35,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#4+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 35.0,
          "frameRate": 30.0,
          "keyframeCount": 36,
          "staticPose": false
        }
      }
    },
    "csv": {
      "attack": {
        "StartFrame": "1",
        "EndFrame": "5",
        "Speed": "",
        "FadingTimeMs": "100",
        "Looping": ""
      },
      "recoil": {
        "StartFrame": "5",
        "EndFrame": "35",
        "Speed": "",
        "FadingTimeMs": "200",
        "Looping": ""
      }
    },
    "skills": {
      "20000068": {
        "name": "WhirlwindWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": null,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      }
    },
    "attackLocksAttackAngle": false
  },
  "16000027": {
    "resourceId": 16000027,
    "skinId": 29000106,
    "confName": "ArcadeDefault",
    "weaponSkillId": 20000072,
    "context": {
      "characterType": 0,
      "uniqueProperty": 0,
      "hasSkillOverrides": false,
      "weaponSkillId": 20000072
    },
    "geo": {
      "file": "8bit_redux_geo-e05a15af5221.glb.gz",
      "sourceSha256": "05f8222b1a360e622f089c4053ea7935acc45ae0545539fd262c75a2436fe394",
      "sha256": "79ac8999fd86cb6c224b1c6bb12a40ab7cdfc6667c58386482fa90df44f4582c"
    },
    "clips": {
      "idle": {
        "file": "8bit_idle-5778620770f5.glb.gz",
        "source": "sc3d/8bit_idle.glb",
        "sourceSha256": "3aaa2fd990b03405b92efc52305eb4307edafb37b424b66ae9471476115e591e",
        "sha256": "f07eb989c719c87c310ce877428b340bd1b9e37eb4530df62383ed1b9a9e1f30",
        "csvName": "8bitIdle",
        "sourceColumn": "IdleAnim",
        "startFrame": 1,
        "endFrame": 29,
        "speed": 1.0,
        "looping": true,
        "priority": "",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 30.0,
          "frameRate": 30.0,
          "keyframeCount": 31,
          "staticPose": false
        }
      },
      "walk": {
        "file": "8bit_walk-2f62ec469698.glb.gz",
        "source": "sc3d/8bit_walk.glb",
        "sourceSha256": "2de00060a305a0abb5550b5bef6aa49d704107f915a75a4149a289548fc8898f",
        "sha256": "78bb7549ce956fa8475fd3ca2380b6c8499f7620fcd3f6c3f15dd91d17d28e33",
        "csvName": "8BitWalk",
        "sourceColumn": "WalkAnim",
        "startFrame": 1,
        "endFrame": 20,
        "speed": 1.0,
        "looping": true,
        "priority": "1",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 21.0,
          "frameRate": 30.0,
          "keyframeCount": 22,
          "staticPose": false
        }
      },
      "attack": {
        "file": "8bit_attack-33ba2e10d174.glb.gz",
        "source": "sc3d/8bit_attack.glb",
        "sourceSha256": "de0996dec8090502795f5645eccc977ab97bd8cfc468ed208e022ceeb8a518a3",
        "sha256": "fe5cafac114041087b6e8b3f01ca7003c2615d099231a3f774c6616fedcb8dc2",
        "csvName": "8bitAttack",
        "sourceColumn": "PrimarySkillAnim",
        "startFrame": 1,
        "endFrame": 5,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#4+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 20.0,
          "frameRate": 30.0,
          "keyframeCount": 21,
          "staticPose": false
        }
      },
      "recoil": {
        "file": "8bit_attack-33ba2e10d174.glb.gz",
        "source": "sc3d/8bit_attack.glb",
        "sourceSha256": "de0996dec8090502795f5645eccc977ab97bd8cfc468ed208e022ceeb8a518a3",
        "sha256": "fe5cafac114041087b6e8b3f01ca7003c2615d099231a3f774c6616fedcb8dc2",
        "csvName": "8bitRecoil",
        "sourceColumn": "PrimarySkillRecoilAnim",
        "startFrame": 5,
        "endFrame": -1,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#4+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 20.0,
          "frameRate": 30.0,
          "keyframeCount": 21,
          "staticPose": false
        }
      }
    },
    "csv": {
      "attack": {
        "StartFrame": "1",
        "EndFrame": "5",
        "Speed": "",
        "FadingTimeMs": "50",
        "Looping": ""
      },
      "recoil": {
        "StartFrame": "5",
        "EndFrame": "-1",
        "Speed": "",
        "FadingTimeMs": "250",
        "Looping": ""
      }
    },
    "skills": {
      "20000072": {
        "name": "ArcadeWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": 20000073,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      },
      "20000073": {
        "name": "ArcadeWeaponOvercharged",
        "castingTime": 150,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": null,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      }
    },
    "attackLocksAttackAngle": false
  },
  "16000028": {
    "resourceId": 16000028,
    "skinId": 29000113,
    "confName": "SandstormDefault",
    "weaponSkillId": 20000077,
    "context": {
      "characterType": 0,
      "uniqueProperty": 0,
      "hasSkillOverrides": false,
      "weaponSkillId": 20000077
    },
    "geo": {
      "file": "sandy_geo-ded054b46571.glb.gz",
      "sourceSha256": "369a6a47ecc1b03192e4aed0e18e1ba8f2b4dd29119354d5469f7025947bf315",
      "sha256": "7f221ab2d7955aabd3f585360cac2606acd69ca2f4c151933064752a2786e461"
    },
    "clips": {
      "idle": {
        "file": "sandy_idle-148f88d6bc58.glb.gz",
        "source": "sc3d/sandy_idle.glb",
        "sourceSha256": "c3cead1c34010174c72f432aa58d8b8f4355e41a36b9a984b9e871720da4388a",
        "sha256": "6bfabd22f5b997e9bf0ed03493450b7da02dd649a90335410a9a17f908a1ce7a",
        "csvName": "SandyIdle",
        "sourceColumn": "IdleAnim",
        "startFrame": 1,
        "endFrame": 128,
        "speed": 1.0,
        "looping": true,
        "priority": "5",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 130.0,
          "frameRate": 30.0,
          "keyframeCount": 131,
          "staticPose": false
        }
      },
      "walk": {
        "file": "sandy_walk-6dd764f6dda2.glb.gz",
        "source": "sc3d/sandy_walk.glb",
        "sourceSha256": "cfc9f9509ac34a6b90dc6ef08e4f17fce352c43b45eac4f944dca8226d43b89b",
        "sha256": "d91fed710837d10569ca083aa74f1903c82444a0139ce1b53ca1c2eaba3bb41d",
        "csvName": "SandyWalk",
        "sourceColumn": "WalkAnim",
        "startFrame": 1,
        "endFrame": 20,
        "speed": 1.0,
        "looping": true,
        "priority": "1",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 21.0,
          "frameRate": 30.0,
          "keyframeCount": 22,
          "staticPose": false
        }
      },
      "attack": {
        "file": "sandy_attack-acfd20e5a836.glb.gz",
        "source": "sc3d/sandy_attack.glb",
        "sourceSha256": "9358fc1bd6fc1577c2eaa22ef7663270f9a6629a7c3c45ce51d6fa73e2277664",
        "sha256": "7b17073f4c8039ffd729849a596fd512b838d5e57352d3c5a9a47765c2358154",
        "csvName": "SandyAttack",
        "sourceColumn": "PrimarySkillAnim",
        "startFrame": 0,
        "endFrame": 2,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#4+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 20.0,
          "frameRate": 30.0,
          "keyframeCount": 21,
          "staticPose": false
        }
      },
      "recoil": {
        "file": "sandy_attack-acfd20e5a836.glb.gz",
        "source": "sc3d/sandy_attack.glb",
        "sourceSha256": "9358fc1bd6fc1577c2eaa22ef7663270f9a6629a7c3c45ce51d6fa73e2277664",
        "sha256": "7b17073f4c8039ffd729849a596fd512b838d5e57352d3c5a9a47765c2358154",
        "csvName": "SandyRecoil",
        "sourceColumn": "PrimarySkillRecoilAnim",
        "startFrame": 2,
        "endFrame": 12,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#4+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 20.0,
          "frameRate": 30.0,
          "keyframeCount": 21,
          "staticPose": false
        }
      }
    },
    "csv": {
      "attack": {
        "StartFrame": "",
        "EndFrame": "2",
        "Speed": "",
        "FadingTimeMs": "100",
        "Looping": ""
      },
      "recoil": {
        "StartFrame": "2",
        "EndFrame": "12",
        "Speed": "",
        "FadingTimeMs": "100",
        "Looping": ""
      }
    },
    "skills": {
      "20000077": {
        "name": "SandstormWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": null,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      }
    },
    "attackLocksAttackAngle": false
  },
  "16000029": {
    "resourceId": 16000029,
    "skinId": 29000114,
    "confName": "BeeSniperDefault",
    "weaponSkillId": 20000078,
    "context": {
      "characterType": 0,
      "uniqueProperty": 0,
      "hasSkillOverrides": false,
      "weaponSkillId": 20000078
    },
    "geo": {
      "file": "bea_geo-20cebad806e6.glb.gz",
      "sourceSha256": "4b5a9ed9c08255804f8d9f71113d5a447e79cd7275457ef1421633ba8e41335e",
      "sha256": "2e7b7a858f0c4708386966676f5a2ad1c4619e6151083ed0b494d1a3e4e26520"
    },
    "clips": {
      "idle": {
        "file": "bea_idle-1f8e2406ca56.glb.gz",
        "source": "sc3d/bea_idle.glb",
        "sourceSha256": "a8d06d727988aa7365c1f65001810930afd4bb56ccbab7fa9a82b0bb4e9cf013",
        "sha256": "ff207ad23a4861ed9ca096b944cb6187bccfafddd27e72abebecf1d4c3edfcdd",
        "csvName": "BeaIdle",
        "sourceColumn": "IdleAnim",
        "startFrame": 0,
        "endFrame": -1,
        "speed": 1.0,
        "looping": true,
        "priority": "",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 40.0,
          "frameRate": 30.0,
          "keyframeCount": 41,
          "staticPose": false
        }
      },
      "walk": {
        "file": "bea_walk-c1ed0d3fe45f.glb.gz",
        "source": "sc3d/bea_walk.glb",
        "sourceSha256": "061a6dc913d4294f9731c7b8b84011bdd6c87b8a4087e90f4bed6cb4840ea332",
        "sha256": "f3dcb1f1a7d2e9ec2be04756afa250f88c772c08d6a087624a06717b3b9b6562",
        "csvName": "BeaWalk",
        "sourceColumn": "WalkAnim",
        "startFrame": 1,
        "endFrame": 26,
        "speed": 1.0,
        "looping": true,
        "priority": "1",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 27.0,
          "frameRate": 30.0,
          "keyframeCount": 28,
          "staticPose": false
        }
      },
      "attack": {
        "file": "bea_attack-9fa6e856038d.glb.gz",
        "source": "sc3d/bea_attack.glb",
        "sourceSha256": "028ed6685416f97d369d1fe2632edb5a2ee5d9686b92572228282e799a183d22",
        "sha256": "b3de8cbdd8f97651260a603c2653f4bec0754d527769e05c4b40324117eacbd5",
        "csvName": "BeaAttack",
        "sourceColumn": "PrimarySkillAnim",
        "startFrame": 0,
        "endFrame": 4,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#3+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 40.0,
          "frameRate": 30.0,
          "keyframeCount": 41,
          "staticPose": false
        }
      },
      "recoil": {
        "file": "bea_attack-9fa6e856038d.glb.gz",
        "source": "sc3d/bea_attack.glb",
        "sourceSha256": "028ed6685416f97d369d1fe2632edb5a2ee5d9686b92572228282e799a183d22",
        "sha256": "b3de8cbdd8f97651260a603c2653f4bec0754d527769e05c4b40324117eacbd5",
        "csvName": "BeaRecoil",
        "sourceColumn": "PrimarySkillRecoilAnim",
        "startFrame": 5,
        "endFrame": 20,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#4+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 40.0,
          "frameRate": 30.0,
          "keyframeCount": 41,
          "staticPose": false
        }
      }
    },
    "csv": {
      "attack": {
        "StartFrame": "",
        "EndFrame": "4",
        "Speed": "",
        "FadingTimeMs": "",
        "Looping": ""
      },
      "recoil": {
        "StartFrame": "5",
        "EndFrame": "20",
        "Speed": "",
        "FadingTimeMs": "200",
        "Looping": ""
      }
    },
    "skills": {
      "20000078": {
        "name": "BeeSniperWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": null,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      }
    },
    "attackLocksAttackAngle": true
  },
  "16000031": {
    "resourceId": 16000031,
    "skinId": 29000121,
    "confName": "SpawnerDudeDefault",
    "weaponSkillId": 20000083,
    "context": {
      "characterType": 0,
      "uniqueProperty": 0,
      "hasSkillOverrides": false,
      "weaponSkillId": 20000083
    },
    "geo": {
      "file": "mrp_geo-3a419f361bfe.glb.gz",
      "sourceSha256": "dadb93b606f7737c70246eaa8a066735b396315c55bfabe9efaca860ed5e864a",
      "sha256": "78c82d0076c20901ad103a52726cfa83540426427230146491edc25b61454423"
    },
    "clips": {
      "idle": {
        "file": "mrp_idle-4b2f35218c40.glb.gz",
        "source": "sc3d/mrp_idle.glb",
        "sourceSha256": "08d1c21dea63c59c3c0fcf78294b8491ee4cb01770bdce8c75f40cf6a550261c",
        "sha256": "cf9ef69ee5e979fd5900187e798a428fb8639642aeba74e63d367ccc7486cba5",
        "csvName": "MrPIdle",
        "sourceColumn": "IdleAnim",
        "startFrame": 0,
        "endFrame": -1,
        "speed": 1.0,
        "looping": true,
        "priority": "1",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 30.0,
          "frameRate": 30.0,
          "keyframeCount": 31,
          "staticPose": false
        }
      },
      "walk": {
        "file": "mrp_walk-a7bc302e2903.glb.gz",
        "source": "sc3d/mrp_walk.glb",
        "sourceSha256": "09d1b47168b08efc549cd8a37081f7d7dcdf89631aff8ca3f5bdf9feba63b8c1",
        "sha256": "255c1a5c930c66dda047f0ac649d1ca470afe683340ceb3fd7b34effd5797e5c",
        "csvName": "MrPWalk",
        "sourceColumn": "WalkAnim",
        "startFrame": 1,
        "endFrame": -1,
        "speed": 1.0,
        "looping": true,
        "priority": "",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 25.0,
          "frameRate": 30.0,
          "keyframeCount": 26,
          "staticPose": false
        }
      },
      "attack": {
        "file": "mrp_attack-10a86735f55c.glb.gz",
        "source": "sc3d/mrp_attack.glb",
        "sourceSha256": "ca80aba08152e95cecb8433d0d15fbd8c5db8f86d6eef397e3c9b65a6720710e",
        "sha256": "2eea5ce223a96021b376277f33bfd9849a8726f2bdcc8521adbe8f3d474217e5",
        "csvName": "MrPAttack",
        "sourceColumn": "PrimarySkillAnim",
        "startFrame": 0,
        "endFrame": 5,
        "speed": 1.0,
        "looping": false,
        "priority": "R_gunbone_01_s#4+hips_s#4+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 30.0,
          "frameRate": 30.0,
          "keyframeCount": 31,
          "staticPose": false
        }
      },
      "recoil": {
        "file": "mrp_attack-10a86735f55c.glb.gz",
        "source": "sc3d/mrp_attack.glb",
        "sourceSha256": "ca80aba08152e95cecb8433d0d15fbd8c5db8f86d6eef397e3c9b65a6720710e",
        "sha256": "2eea5ce223a96021b376277f33bfd9849a8726f2bdcc8521adbe8f3d474217e5",
        "csvName": "MrPRecoil",
        "sourceColumn": "PrimarySkillRecoilAnim",
        "startFrame": 6,
        "endFrame": 20,
        "speed": 1.0,
        "looping": false,
        "priority": "R_gunbone_01_s#5+hips_s#5+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 30.0,
          "frameRate": 30.0,
          "keyframeCount": 31,
          "staticPose": false
        }
      }
    },
    "csv": {
      "attack": {
        "StartFrame": "",
        "EndFrame": "5",
        "Speed": "",
        "FadingTimeMs": "",
        "Looping": ""
      },
      "recoil": {
        "StartFrame": "6",
        "EndFrame": "20",
        "Speed": "",
        "FadingTimeMs": "200",
        "Looping": ""
      }
    },
    "skills": {
      "20000083": {
        "name": "SpawnerDudeWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": 20000752,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      },
      "20000752": {
        "name": "SpawnerDudeWeaponOvercharged",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": null,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      }
    },
    "attackLocksAttackAngle": true
  },
  "16000032": {
    "resourceId": 16000032,
    "skinId": 29000127,
    "confName": "SpeedyDefault",
    "weaponSkillId": 20000085,
    "context": {
      "characterType": 0,
      "uniqueProperty": 0,
      "hasSkillOverrides": false,
      "weaponSkillId": 20000085
    },
    "geo": {
      "file": "max_geo-3b0c48303120.glb.gz",
      "sourceSha256": "a38dbadae3462693d25f2ca723397eef0c917530506ae4759d5bffc788b87fb2",
      "sha256": "64824a276e11b53a56291526adbd2971a5bddfae671ce593f36df552f008bfa9"
    },
    "clips": {
      "idle": {
        "file": "max_idle-b3707f604d53.glb.gz",
        "source": "sc3d/max_idle.glb",
        "sourceSha256": "0d85f558dabdfd72ca4179dc80e3896d1d61709ceac8cefb56af8eb7e1acec86",
        "sha256": "cf0c927bc352158c601a95546758648502e10d39df74b7a6319cf9dc484c734a",
        "csvName": "MaxIdle",
        "sourceColumn": "IdleAnim",
        "startFrame": 1,
        "endFrame": 30,
        "speed": 1.0,
        "looping": true,
        "priority": "",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 31.0,
          "frameRate": 30.0,
          "keyframeCount": 32,
          "staticPose": false
        }
      },
      "walk": {
        "file": "max_walk-220dff06e3db.glb.gz",
        "source": "sc3d/max_walk.glb",
        "sourceSha256": "7190d15be1cd5e2c052c6a0d559e3d2a0835e9e02992f075817496e967bb7269",
        "sha256": "34f7be37f4e23c7391ac3e520978b1666bb021d0e17715e1fb886d1892602c19",
        "csvName": "MaxWalk",
        "sourceColumn": "WalkAnim",
        "startFrame": 1,
        "endFrame": 20,
        "speed": 1.0,
        "looping": true,
        "priority": "1",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 21.0,
          "frameRate": 30.0,
          "keyframeCount": 22,
          "staticPose": false
        }
      },
      "attack": {
        "file": "max_attack-4a9e16846fbc.glb.gz",
        "source": "sc3d/max_attack.glb",
        "sourceSha256": "209280722a97bee034dbc7a93bcfeffa37a952db4aedeb1956656604eb4af023",
        "sha256": "ead8cf2ffe0a1b421c9e93d39ab3b7e3f2cf7fca583cf98b57625a4766ea64f9",
        "csvName": "MaxPrimary",
        "sourceColumn": "PrimarySkillAnim",
        "startFrame": 0,
        "endFrame": 4,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#3+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 21.0,
          "frameRate": 30.0,
          "keyframeCount": 22,
          "staticPose": false
        }
      },
      "recoil": {
        "file": "max_attack-4a9e16846fbc.glb.gz",
        "source": "sc3d/max_attack.glb",
        "sourceSha256": "209280722a97bee034dbc7a93bcfeffa37a952db4aedeb1956656604eb4af023",
        "sha256": "ead8cf2ffe0a1b421c9e93d39ab3b7e3f2cf7fca583cf98b57625a4766ea64f9",
        "csvName": "MaxRecoil",
        "sourceColumn": "PrimarySkillRecoilAnim",
        "startFrame": 5,
        "endFrame": 21,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#4+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 21.0,
          "frameRate": 30.0,
          "keyframeCount": 22,
          "staticPose": false
        }
      }
    },
    "csv": {
      "attack": {
        "StartFrame": "",
        "EndFrame": "4",
        "Speed": "",
        "FadingTimeMs": "",
        "Looping": ""
      },
      "recoil": {
        "StartFrame": "5",
        "EndFrame": "21",
        "Speed": "",
        "FadingTimeMs": "100",
        "Looping": ""
      }
    },
    "skills": {
      "20000085": {
        "name": "SpeedyWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": 20000086,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      },
      "20000086": {
        "name": "SpeedyWeaponOverchargedBuddy",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": null,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      }
    },
    "attackLocksAttackAngle": false
  },
  "16000035": {
    "resourceId": 16000035,
    "skinId": 29000155,
    "confName": "BlowerDefault",
    "weaponSkillId": 20000098,
    "context": {
      "characterType": 0,
      "uniqueProperty": 0,
      "hasSkillOverrides": false,
      "weaponSkillId": 20000098
    },
    "geo": {
      "file": "gale_geo-e3b9a190049e.glb.gz",
      "sourceSha256": "e83e662ee17fd9f1148cb83a45559978be05f3438b5f393b67c234843cec864e",
      "sha256": "1a981c969ddc70cc6190e23fedb6c082d595a0120af42112d174b99fa0322b1a"
    },
    "clips": {
      "idle": {
        "file": "gale_idle-6197b319b92c.glb.gz",
        "source": "sc3d/gale_idle.glb",
        "sourceSha256": "668b139a2cf09e197476979b206ddbebd629ff688a3ee0e21f1c4e2be7cae8fa",
        "sha256": "4d7bdbba1cb3fb894da8796a8d6583ca166ebc16dd215e61902ec942ee85f1ac",
        "csvName": "GaleIdle",
        "sourceColumn": "IdleAnim",
        "startFrame": 1,
        "endFrame": 59,
        "speed": 1.0,
        "looping": true,
        "priority": "",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 60.0,
          "frameRate": 30.0,
          "keyframeCount": 61,
          "staticPose": false
        }
      },
      "walk": {
        "file": "gale_walk-93e94cc8bddd.glb.gz",
        "source": "sc3d/gale_walk.glb",
        "sourceSha256": "5e78acbf76841a31c48cccc6efd9e8764dfd2f3f32313893bff06f1c4f08d75e",
        "sha256": "eeae227028db1ad20a43229ee30f2f286eaff00936d702f3b06acd9373c4a44c",
        "csvName": "GaleWalk",
        "sourceColumn": "WalkAnim",
        "startFrame": 1,
        "endFrame": 22,
        "speed": 1.0,
        "looping": true,
        "priority": "1",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 23.0,
          "frameRate": 30.0,
          "keyframeCount": 24,
          "staticPose": false
        }
      },
      "attack": {
        "file": "gale_attack-e8870c46806f.glb.gz",
        "source": "sc3d/gale_attack.glb",
        "sourceSha256": "e1fae19f3c96f440c27f5f8b7881a51f00ff38525dd36f6f4faf6bf22178944f",
        "sha256": "064d011c370b0bb580d13e7ad361a2b43aaa47bcf02647d56d042522a77f0735",
        "csvName": "GalePrimary",
        "sourceColumn": "PrimarySkillAnim",
        "startFrame": 1,
        "endFrame": 5,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#3+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 30.0,
          "frameRate": 30.0,
          "keyframeCount": 31,
          "staticPose": false
        }
      },
      "recoil": {
        "file": "gale_attack-e8870c46806f.glb.gz",
        "source": "sc3d/gale_attack.glb",
        "sourceSha256": "e1fae19f3c96f440c27f5f8b7881a51f00ff38525dd36f6f4faf6bf22178944f",
        "sha256": "064d011c370b0bb580d13e7ad361a2b43aaa47bcf02647d56d042522a77f0735",
        "csvName": "GaleRecoil",
        "sourceColumn": "PrimarySkillRecoilAnim",
        "startFrame": 5,
        "endFrame": 20,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#4+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 30.0,
          "frameRate": 30.0,
          "keyframeCount": 31,
          "staticPose": false
        }
      }
    },
    "csv": {
      "attack": {
        "StartFrame": "1",
        "EndFrame": "5",
        "Speed": "",
        "FadingTimeMs": "",
        "Looping": ""
      },
      "recoil": {
        "StartFrame": "5",
        "EndFrame": "20",
        "Speed": "",
        "FadingTimeMs": "50",
        "Looping": ""
      }
    },
    "skills": {
      "20000098": {
        "name": "BlowerWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": 20000099,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      },
      "20000099": {
        "name": "BlowerWeaponOverchargedBuddy",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": null,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      }
    },
    "attackLocksAttackAngle": true
  },
  "16000036": {
    "resourceId": 16000036,
    "skinId": 29000156,
    "confName": "ControllerDefault",
    "weaponSkillId": 20000103,
    "context": {
      "characterType": 0,
      "uniqueProperty": 0,
      "hasSkillOverrides": false,
      "weaponSkillId": 20000103
    },
    "geo": {
      "file": "nani_geo-e83613a0dd86.glb.gz",
      "sourceSha256": "19933ab172baefa1cd26b275c3642dde3b1ca4042189656e25afce5bf18f3d73",
      "sha256": "3cdfdd6c9c8ed99e2364cf20f432f2b96aa2814959b8c874b3723b701b2b2611"
    },
    "clips": {
      "idle": {
        "file": "nani_idle-1d11bbcd2ab4.glb.gz",
        "source": "sc3d/nani_idle.glb",
        "sourceSha256": "864602210d096516edc40dcafc0f2511730ead66f39f9d07a89adc09b0f731dd",
        "sha256": "5142985c2872f0065c5321b893604548eafa2f3c398ff45f011f350cbd644cf9",
        "csvName": "NaniIdle",
        "sourceColumn": "IdleAnim",
        "startFrame": 1,
        "endFrame": 45,
        "speed": 1.0,
        "looping": true,
        "priority": "",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 177.0,
          "frameRate": 30.0,
          "keyframeCount": 178,
          "staticPose": false
        }
      },
      "walk": {
        "file": "nani_walk-5fdbd3f3d1b3.glb.gz",
        "source": "sc3d/nani_walk.glb",
        "sourceSha256": "1b65e932785bcdbdddbdc2cd1f899d623dabc5f2b35a5c43c2e598c8147eb478",
        "sha256": "471985c9905f25196c3524d4becdb66203e784bbdd816a46f300dbc3bf4f91be",
        "csvName": "NaniWalk",
        "sourceColumn": "WalkAnim",
        "startFrame": 1,
        "endFrame": 27,
        "speed": 1.0,
        "looping": true,
        "priority": "1",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 27.0,
          "frameRate": 30.0,
          "keyframeCount": 28,
          "staticPose": false
        }
      },
      "attack": {
        "file": "nani_attack-d0048a8b73ac.glb.gz",
        "source": "sc3d/nani_attack.glb",
        "sourceSha256": "cad9ba307a28aa848064e7d05d6aa46361363b2b2fb7254668ad84b36e2adb90",
        "sha256": "4c26dff6cdd22e30901288d7505d277a513400c2f0e719a9739735bf0d0e0dba",
        "csvName": "NaniAttack",
        "sourceColumn": "PrimarySkillAnim",
        "startFrame": 0,
        "endFrame": 5,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#3+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 30.0,
          "frameRate": 30.0,
          "keyframeCount": 31,
          "staticPose": false
        }
      },
      "recoil": {
        "file": "nani_attack-d0048a8b73ac.glb.gz",
        "source": "sc3d/nani_attack.glb",
        "sourceSha256": "cad9ba307a28aa848064e7d05d6aa46361363b2b2fb7254668ad84b36e2adb90",
        "sha256": "4c26dff6cdd22e30901288d7505d277a513400c2f0e719a9739735bf0d0e0dba",
        "csvName": "NaniRecoil",
        "sourceColumn": "PrimarySkillRecoilAnim",
        "startFrame": 0,
        "endFrame": 23,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#4+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 30.0,
          "frameRate": 30.0,
          "keyframeCount": 31,
          "staticPose": false
        }
      }
    },
    "csv": {
      "attack": {
        "StartFrame": "",
        "EndFrame": "5",
        "Speed": "",
        "FadingTimeMs": "",
        "Looping": ""
      },
      "recoil": {
        "StartFrame": "",
        "EndFrame": "23",
        "Speed": "",
        "FadingTimeMs": "200",
        "Looping": ""
      }
    },
    "skills": {
      "20000103": {
        "name": "ControllerWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": null,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      }
    },
    "attackLocksAttackAngle": true
  },
  "16000037": {
    "resourceId": 16000037,
    "skinId": 29000157,
    "confName": "WallyDefault",
    "weaponSkillId": 20000105,
    "context": {
      "characterType": 0,
      "uniqueProperty": 0,
      "hasSkillOverrides": false,
      "weaponSkillId": 20000105
    },
    "geo": {
      "file": "sprout_redux_geo-9becad80770b.glb.gz",
      "sourceSha256": "1d5be63fd6dd03976b5029a4f8fd60dca5f2abbb4ad1a2970e5d82d6cd73d2c4",
      "sha256": "24a9e88aaa97b44c53c62eb87e9505bb8be0239ee76a90be18cef28e5faa482f"
    },
    "clips": {
      "idle": {
        "file": "sprout_idle-e08de0082679.glb.gz",
        "source": "sc3d/sprout_idle.glb",
        "sourceSha256": "25e8ee9d4c6553c9a9524576a5e5493595e15a13f83d384e74855fc17e517cbf",
        "sha256": "fb0618a14c6ec6c1a466a02dd48ff6c7b9fbca3bfac5bc638253e62aa5758da8",
        "csvName": "SproutIdle",
        "sourceColumn": "IdleAnim",
        "startFrame": 0,
        "endFrame": -1,
        "speed": 1.0,
        "looping": true,
        "priority": "",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 118.0,
          "frameRate": 30.0,
          "keyframeCount": 119,
          "staticPose": false
        }
      },
      "walk": {
        "file": "sprout_walk-39aa740d9120.glb.gz",
        "source": "sc3d/sprout_walk.glb",
        "sourceSha256": "c8907d118c95123aefffc364b988fe436ffa023519a06c802273626d70772abe",
        "sha256": "c0b89ba0985e74fb534835bd4bc176aa5cfede7e2e1e6348c0b2523b8f6f04c7",
        "csvName": "SproutWalk",
        "sourceColumn": "WalkAnim",
        "startFrame": 1,
        "endFrame": 29,
        "speed": 1.0,
        "looping": true,
        "priority": "1",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 30.0,
          "frameRate": 30.0,
          "keyframeCount": 31,
          "staticPose": false
        }
      },
      "attack": {
        "file": "sprout_attack-ed24fc8e4bb6.glb.gz",
        "source": "sc3d/sprout_attack.glb",
        "sourceSha256": "3cea5b8c8334e4e3474bba5a5b48de8dff06ae4256a577e814949f7ed14e566f",
        "sha256": "6fe3273d6e7ff786c783da358239471acee204880d7a006e9f840022e56b00ce",
        "csvName": "SproutPrimary",
        "sourceColumn": "PrimarySkillAnim",
        "startFrame": 0,
        "endFrame": 5,
        "speed": 1.0,
        "looping": false,
        "priority": "body_s#3+L_wheel_s#0+R_wheel_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 30.0,
          "frameRate": 30.0,
          "keyframeCount": 31,
          "staticPose": false
        }
      },
      "recoil": {
        "file": "sprout_attack-ed24fc8e4bb6.glb.gz",
        "source": "sc3d/sprout_attack.glb",
        "sourceSha256": "3cea5b8c8334e4e3474bba5a5b48de8dff06ae4256a577e814949f7ed14e566f",
        "sha256": "6fe3273d6e7ff786c783da358239471acee204880d7a006e9f840022e56b00ce",
        "csvName": "SproutRecoil",
        "sourceColumn": "PrimarySkillRecoilAnim",
        "startFrame": 5,
        "endFrame": 30,
        "speed": 1.0,
        "looping": false,
        "priority": "body_s#4+L_wheel_s#0+R_wheel_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 30.0,
          "frameRate": 30.0,
          "keyframeCount": 31,
          "staticPose": false
        }
      }
    },
    "csv": {
      "attack": {
        "StartFrame": "",
        "EndFrame": "5",
        "Speed": "",
        "FadingTimeMs": "",
        "Looping": ""
      },
      "recoil": {
        "StartFrame": "5",
        "EndFrame": "30",
        "Speed": "",
        "FadingTimeMs": "100",
        "Looping": ""
      }
    },
    "skills": {
      "20000105": {
        "name": "WallyWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": null,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      }
    },
    "attackLocksAttackAngle": true
  },
  "16000039": {
    "resourceId": 16000039,
    "skinId": 29000206,
    "confName": "PercenterDefault",
    "weaponSkillId": 20000127,
    "context": {
      "characterType": 0,
      "uniqueProperty": 0,
      "hasSkillOverrides": false,
      "weaponSkillId": 20000127
    },
    "geo": {
      "file": "colette_geo-b2eb9599599c.glb.gz",
      "sourceSha256": "3f3999b799bb87a1f2b54a3351c6651568834597f500989244b8bf76d75617ef",
      "sha256": "dcf1443025076572124aad9903c033b81cb62d6a2639c0c95756ab500fb3bca3"
    },
    "clips": {
      "idle": {
        "file": "colette_idle-2be0577970a9.glb.gz",
        "source": "sc3d/colette_idle.glb",
        "sourceSha256": "9c4ad17b1f2fc2061fe7d1d8be98f9f40379adc2527c1830a1cbd0bfda42d20b",
        "sha256": "b176dd6facaa3fb46492835a6207035b79cb1be58a7d61a0d4908efe0194ee85",
        "csvName": "ColetteIdle",
        "sourceColumn": "IdleAnim",
        "startFrame": 1,
        "endFrame": 29,
        "speed": 1.0,
        "looping": true,
        "priority": "",
        "animation": {
          "firstFrame": 0,
          "lastFrame": 30,
          "frameRate": 30,
          "keyframeCount": 31,
          "staticPose": false
        }
      },
      "walk": {
        "file": "colette_walk-be5606fc01c2.glb.gz",
        "source": "sc3d/colette_walk.glb",
        "sourceSha256": "53fd527b339f0348f34d95945075a7eb46684755c596bb58d7fda969f6e47dd4",
        "sha256": "9cc976abca249026023971bf28a8cc965c4cf18b61d1cc390fcc5ff4d55ba5ea",
        "csvName": "ColetteWalk",
        "sourceColumn": "WalkAnim",
        "startFrame": 1,
        "endFrame": -1,
        "speed": 1.0,
        "looping": true,
        "priority": "1",
        "animation": {
          "firstFrame": 0,
          "lastFrame": 25,
          "frameRate": 30,
          "keyframeCount": 26,
          "staticPose": false
        }
      },
      "attack": {
        "file": "colette_attack-ff027d313d49.glb.gz",
        "source": "sc3d/colette_attack.glb",
        "sourceSha256": "3e1ec5c9ccf0fe6ec3eae49acf6725d249a5ca18eeae74a0a8f6bc14ba3c5028",
        "sha256": "1edab9eb658b85851b961dec0da536d22126e690bcfe63069177740d1ade40e8",
        "csvName": "ColetteAttack",
        "sourceColumn": "PrimarySkillAnim",
        "startFrame": 1,
        "endFrame": 4,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#3+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0,
          "lastFrame": 30,
          "frameRate": 30,
          "keyframeCount": 31,
          "staticPose": false
        }
      },
      "recoil": {
        "file": "colette_attack-ff027d313d49.glb.gz",
        "source": "sc3d/colette_attack.glb",
        "sourceSha256": "3e1ec5c9ccf0fe6ec3eae49acf6725d249a5ca18eeae74a0a8f6bc14ba3c5028",
        "sha256": "1edab9eb658b85851b961dec0da536d22126e690bcfe63069177740d1ade40e8",
        "csvName": "ColetteRecoil",
        "sourceColumn": "PrimarySkillRecoilAnim",
        "startFrame": 3,
        "endFrame": 20,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#4+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0,
          "lastFrame": 30,
          "frameRate": 30,
          "keyframeCount": 31,
          "staticPose": false
        }
      }
    },
    "csv": {
      "attack": {
        "StartFrame": "1",
        "EndFrame": "4",
        "Speed": "",
        "FadingTimeMs": "",
        "Looping": ""
      },
      "recoil": {
        "StartFrame": "3",
        "EndFrame": "20",
        "Speed": "",
        "FadingTimeMs": "100",
        "Looping": ""
      }
    },
    "skills": {
      "20000127": {
        "name": "PercenterWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": 20000635,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      },
      "20000635": {
        "name": "PercenterOverchargedWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": null,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      }
    },
    "attackLocksAttackAngle": true
  },
  "16000042": {
    "resourceId": 16000042,
    "skinId": 29000239,
    "confName": "SnakeOilDefault",
    "weaponSkillId": 20000137,
    "context": {
      "characterType": 0,
      "uniqueProperty": 0,
      "hasSkillOverrides": false,
      "weaponSkillId": 20000137
    },
    "geo": {
      "file": "byron_geo-c1b0d4e03554.glb.gz",
      "sourceSha256": "633478a39e683aacb044097318b728c34f03c353e0f620c93de6a7a8904fcf80",
      "sha256": "ec7815b771fee3ef32ba90cf91c63dcdef3c718ffe3915e19c9fd8fa77d065c5"
    },
    "clips": {
      "idle": {
        "file": "byron_idle-5877821bd236.glb.gz",
        "source": "sc3d/byron_idle.glb",
        "sourceSha256": "a897e4df61345a63c8927efcf8e70255cb71c81d2498674980a0d234e9408229",
        "sha256": "715387404b0641bafef6a552df6a21a182fbc78f68a7abe26b11a0a93311b7c2",
        "csvName": "ByronIdle",
        "sourceColumn": "IdleAnim",
        "startFrame": 1,
        "endFrame": 59,
        "speed": 1.0,
        "looping": true,
        "priority": "",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 60.0,
          "frameRate": 30.0,
          "keyframeCount": 61,
          "staticPose": false
        }
      },
      "walk": {
        "file": "byron_walk-3371f4c58078.glb.gz",
        "source": "sc3d/byron_walk.glb",
        "sourceSha256": "deb8ee7612a0ee6ceda3cdfed170bc39ecc1281c1722d66feab04cf8a741b380",
        "sha256": "6e314921fcde30e88bf1da27a30b4d3b76745903e337f55095a3f99fc84920d8",
        "csvName": "ByronWalk",
        "sourceColumn": "WalkAnim",
        "startFrame": 1,
        "endFrame": -1,
        "speed": 1.0,
        "looping": true,
        "priority": "1",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 25.0,
          "frameRate": 30.0,
          "keyframeCount": 26,
          "staticPose": false
        }
      },
      "attack": {
        "file": "byron_attack-849616cbf253.glb.gz",
        "source": "sc3d/byron_attack.glb",
        "sourceSha256": "ea8323acf944e341d479fd953437e6cc7926d78c3d66163df2e860723f0134b3",
        "sha256": "150d77ebb3892ae85ff7558a1fdcedde3c8e56e24214e7c47114594a633858c6",
        "csvName": "ByronAttack",
        "sourceColumn": "PrimarySkillAnim",
        "startFrame": 1,
        "endFrame": 5,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#3+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 30.0,
          "frameRate": 30.0,
          "keyframeCount": 31,
          "staticPose": false
        }
      },
      "recoil": {
        "file": "byron_attack-849616cbf253.glb.gz",
        "source": "sc3d/byron_attack.glb",
        "sourceSha256": "ea8323acf944e341d479fd953437e6cc7926d78c3d66163df2e860723f0134b3",
        "sha256": "150d77ebb3892ae85ff7558a1fdcedde3c8e56e24214e7c47114594a633858c6",
        "csvName": "ByronRecoil",
        "sourceColumn": "PrimarySkillRecoilAnim",
        "startFrame": 5,
        "endFrame": 30,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#4+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 30.0,
          "frameRate": 30.0,
          "keyframeCount": 31,
          "staticPose": false
        }
      }
    },
    "csv": {
      "attack": {
        "StartFrame": "1",
        "EndFrame": "5",
        "Speed": "",
        "FadingTimeMs": "",
        "Looping": ""
      },
      "recoil": {
        "StartFrame": "5",
        "EndFrame": "30",
        "Speed": "",
        "FadingTimeMs": "120",
        "Looping": ""
      }
    },
    "skills": {
      "20000137": {
        "name": "SnakeOilWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": null,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      }
    },
    "attackLocksAttackAngle": true
  },
  "16000044": {
    "resourceId": 16000044,
    "skinId": 29000261,
    "confName": "RuffsDefault",
    "weaponSkillId": 20000141,
    "context": {
      "characterType": 0,
      "uniqueProperty": 0,
      "hasSkillOverrides": false,
      "weaponSkillId": 20000141
    },
    "geo": {
      "file": "ruffs_geo-5e31ed081a71.glb.gz",
      "sourceSha256": "f086993094fa02116ea0c721e4b36e755073f46a3fe818a917aae5e658dbe350",
      "sha256": "dbfdce482b206d38db607299a3547dabb48f75e506902fce322c02c4102c989a"
    },
    "clips": {
      "idle": {
        "file": "ruffs_idle-bfd9b709b738.glb.gz",
        "source": "sc3d/ruffs_idle.glb",
        "sourceSha256": "dfd1d4ad6459e6682347e0b70ff34656880d103925b6ff95e6f87b9f728e00c6",
        "sha256": "ab62d075110540685779fe779ac9efc2a91fdedc084d1c99ac070673f406bdd6",
        "csvName": "RuffsIdle",
        "sourceColumn": "IdleAnim",
        "startFrame": 1,
        "endFrame": 29,
        "speed": 1.0,
        "looping": true,
        "priority": "",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 30.0,
          "frameRate": 30.0,
          "keyframeCount": 31,
          "staticPose": false
        }
      },
      "walk": {
        "file": "ruffs_walk-f7f5a18c29a6.glb.gz",
        "source": "sc3d/ruffs_walk.glb",
        "sourceSha256": "a23455614a7f801f8cf836e4e8e86835e848157f3076506ecef15535ca103b56",
        "sha256": "b4b3b4d8fa34fea87012efecff9a8dcc0aceb5b55c907e358b407b09317f6c5a",
        "csvName": "RuffsWalk",
        "sourceColumn": "WalkAnim",
        "startFrame": 1,
        "endFrame": 22,
        "speed": 1.0,
        "looping": true,
        "priority": "1",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 23.0,
          "frameRate": 30.0,
          "keyframeCount": 24,
          "staticPose": false
        }
      },
      "attack": {
        "file": "ruffs_attack-3907132b66c7.glb.gz",
        "source": "sc3d/ruffs_attack.glb",
        "sourceSha256": "8f3632b2955223059c43e8e7103fce7f3546401fa41e978a1c92eab12c4206ca",
        "sha256": "ca96fdcc19bd539a86eb886797c1c39007526e749f9fb01ef1cfa25e96576a72",
        "csvName": "RuffsAttack",
        "sourceColumn": "PrimarySkillAnim",
        "startFrame": 1,
        "endFrame": 5,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#3+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 30.0,
          "frameRate": 30.0,
          "keyframeCount": 31,
          "staticPose": false
        }
      },
      "recoil": {
        "file": "ruffs_attack-3907132b66c7.glb.gz",
        "source": "sc3d/ruffs_attack.glb",
        "sourceSha256": "8f3632b2955223059c43e8e7103fce7f3546401fa41e978a1c92eab12c4206ca",
        "sha256": "ca96fdcc19bd539a86eb886797c1c39007526e749f9fb01ef1cfa25e96576a72",
        "csvName": "RuffsRecoil",
        "sourceColumn": "PrimarySkillRecoilAnim",
        "startFrame": 1,
        "endFrame": 30,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#4+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 30.0,
          "frameRate": 30.0,
          "keyframeCount": 31,
          "staticPose": false
        }
      }
    },
    "csv": {
      "attack": {
        "StartFrame": "1",
        "EndFrame": "5",
        "Speed": "",
        "FadingTimeMs": "",
        "Looping": ""
      },
      "recoil": {
        "StartFrame": "1",
        "EndFrame": "30",
        "Speed": "",
        "FadingTimeMs": "120",
        "Looping": ""
      }
    },
    "skills": {
      "20000141": {
        "name": "RuffsWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": null,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      }
    },
    "attackLocksAttackAngle": true
  },
  "16000046": {
    "resourceId": 16000046,
    "skinId": 29000271,
    "confName": "ElectroSniperDefault",
    "weaponSkillId": 20000145,
    "context": {
      "characterType": 0,
      "uniqueProperty": 0,
      "hasSkillOverrides": false,
      "weaponSkillId": 20000145
    },
    "geo": {
      "file": "belle_geo-f92c59c0816d.glb.gz",
      "sourceSha256": "357f0e8ed1d6a0ecdfc35bc949433870a53f7e8fa957fc8ce9a79693b6e15f9f",
      "sha256": "f2af1fb0a17642b9044d3e9ad43934baa76e0ab5f8d0cb369ac8623f5c479e5b"
    },
    "clips": {
      "idle": {
        "file": "belle_idle-364ba7bc5886.glb.gz",
        "source": "sc3d/belle_idle.glb",
        "sourceSha256": "c21510c70a34b5d7285438f2f69212e193ede65a15a8bc5fc0f008559b7946c8",
        "sha256": "c40ad34a362c7e6beae9a7df83a097a1c200ed767a32e1846e19317088ae168c",
        "csvName": "BelleIdle",
        "sourceColumn": "IdleAnim",
        "startFrame": 0,
        "endFrame": -1,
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
        "file": "belle_walk-68dd52f74822.glb.gz",
        "source": "sc3d/belle_walk.glb",
        "sourceSha256": "7d8ee3dbc15fb390a61a85e60b20718872f0b4357f577e6db837def70ae79985",
        "sha256": "19681720b602ea7981c4423a942a6c023124a41aa483466d1ae91da6ac318a3e",
        "csvName": "BelleWalk",
        "sourceColumn": "WalkAnim",
        "startFrame": 0,
        "endFrame": -1,
        "speed": 1.0,
        "looping": true,
        "priority": "1",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 21.0,
          "frameRate": 30.0,
          "keyframeCount": 22,
          "staticPose": false
        }
      },
      "attack": {
        "file": "belle_attack-3c24d1ce8fc2.glb.gz",
        "source": "sc3d/belle_attack.glb",
        "sourceSha256": "65a25ce6a5af32718a17513d872bf5a08ab226b963dbe18aced0aa8f7ef444f3",
        "sha256": "27d848cbbb8bef7691fd6712d019021bcc5d7b5fcf7819caa4be82f5d79958cc",
        "csvName": "BelleAttack",
        "sourceColumn": "PrimarySkillAnim",
        "startFrame": 1,
        "endFrame": 4,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#3+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 28.0,
          "frameRate": 30.0,
          "keyframeCount": 29,
          "staticPose": false
        }
      },
      "recoil": {
        "file": "belle_attack-3c24d1ce8fc2.glb.gz",
        "source": "sc3d/belle_attack.glb",
        "sourceSha256": "65a25ce6a5af32718a17513d872bf5a08ab226b963dbe18aced0aa8f7ef444f3",
        "sha256": "27d848cbbb8bef7691fd6712d019021bcc5d7b5fcf7819caa4be82f5d79958cc",
        "csvName": "BelleRecoil",
        "sourceColumn": "PrimarySkillRecoilAnim",
        "startFrame": 0,
        "endFrame": 25,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#4+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 28.0,
          "frameRate": 30.0,
          "keyframeCount": 29,
          "staticPose": false
        }
      }
    },
    "csv": {
      "attack": {
        "StartFrame": "1",
        "EndFrame": "4",
        "Speed": "",
        "FadingTimeMs": "50",
        "Looping": ""
      },
      "recoil": {
        "StartFrame": "",
        "EndFrame": "25",
        "Speed": "",
        "FadingTimeMs": "200",
        "Looping": ""
      }
    },
    "skills": {
      "20000145": {
        "name": "ElectroSniperWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": null,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      }
    },
    "attackLocksAttackAngle": true
  },
  "16000047": {
    "resourceId": 16000047,
    "skinId": 29000272,
    "confName": "StickyBombDefault",
    "weaponSkillId": 20000147,
    "context": {
      "characterType": 0,
      "uniqueProperty": 0,
      "hasSkillOverrides": false,
      "weaponSkillId": 20000147
    },
    "geo": {
      "file": "squeak_geo-f339c9d24026.glb.gz",
      "sourceSha256": "6b24a2c9f6949eb12b65f86780a77f2fd2ee3854fd93e635482307ea5ab7ef29",
      "sha256": "bed02956aaee5c863ca82477f92ea3b5ed382da322a3372cd652f2752981375e"
    },
    "clips": {
      "idle": {
        "file": "squeak_idle-64213892ef71.glb.gz",
        "source": "sc3d/squeak_idle.glb",
        "sourceSha256": "58abac3762cba893169d7fdcbe0b425e4b5fbe24700da34a1d66973281701c21",
        "sha256": "54672dd8d608b1ee5a3792d8b40d0e51dc7a5bcc38a6e42c6a45f35d0b65a295",
        "csvName": "SqueakIdle",
        "sourceColumn": "IdleAnim",
        "startFrame": 0,
        "endFrame": -1,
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
        "file": "squeak_walk-e0e0221a18b6.glb.gz",
        "source": "sc3d/squeak_walk.glb",
        "sourceSha256": "8f9b28f95f1691d18798875b34697807b5100469dd1e1c53d4bb6c3181de0f8d",
        "sha256": "3694c14be62f1fb0a54287f398885c29271582af04d4a8b540d47a2e5923cc9e",
        "csvName": "SqueakWalk",
        "sourceColumn": "WalkAnim",
        "startFrame": 0,
        "endFrame": -1,
        "speed": 1.0,
        "looping": true,
        "priority": "1",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 19.0,
          "frameRate": 30.0,
          "keyframeCount": 20,
          "staticPose": false
        }
      },
      "attack": {
        "file": "squeak_attack-755f29b58df8.glb.gz",
        "source": "sc3d/squeak_attack.glb",
        "sourceSha256": "7edab3429c599ab691d11739b428ffe8e372ac9126752dc9e8efb3070cddc0ac",
        "sha256": "7a8b60cf7dd8084a1acb699a72ec2c70d8db83b690029ecc0e9a077690231c46",
        "csvName": "SqueakAttack",
        "sourceColumn": "PrimarySkillAnim",
        "startFrame": 5,
        "endFrame": 20,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#3+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 19.0,
          "frameRate": 30.0,
          "keyframeCount": 20,
          "staticPose": false
        }
      },
      "recoil": {
        "file": "squeak_attack-755f29b58df8.glb.gz",
        "source": "sc3d/squeak_attack.glb",
        "sourceSha256": "7edab3429c599ab691d11739b428ffe8e372ac9126752dc9e8efb3070cddc0ac",
        "sha256": "7a8b60cf7dd8084a1acb699a72ec2c70d8db83b690029ecc0e9a077690231c46",
        "csvName": "SqueakRecoil",
        "sourceColumn": "PrimarySkillRecoilAnim",
        "startFrame": 5,
        "endFrame": 20,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#4+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 19.0,
          "frameRate": 30.0,
          "keyframeCount": 20,
          "staticPose": false
        }
      }
    },
    "csv": {
      "attack": {
        "StartFrame": "5",
        "EndFrame": "20",
        "Speed": "",
        "FadingTimeMs": "",
        "Looping": ""
      },
      "recoil": {
        "StartFrame": "5",
        "EndFrame": "20",
        "Speed": "",
        "FadingTimeMs": "100",
        "Looping": ""
      }
    },
    "skills": {
      "20000147": {
        "name": "StickyBombWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": null,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      }
    },
    "attackLocksAttackAngle": true
  },
  "16000048": {
    "resourceId": 16000048,
    "skinId": 29000278,
    "confName": "CrossBomberDefault",
    "weaponSkillId": 20000149,
    "context": {
      "characterType": 0,
      "uniqueProperty": 0,
      "hasSkillOverrides": false,
      "weaponSkillId": 20000149
    },
    "geo": {
      "file": "grom_geo-f964de01bbb8.glb.gz",
      "sourceSha256": "f8a23e64370fbd774a0e1ccf6708c07ebafe30a66c10aa37d208fc875978f986",
      "sha256": "4b6b39ea8432c38a35b936e7bc82f7136a89ae59e63b5f918c76c889feafd50f"
    },
    "clips": {
      "idle": {
        "file": "grom_idle-f6393ab66860.glb.gz",
        "source": "sc3d/grom_idle.glb",
        "sourceSha256": "2aeec009434e3c0c5ab73bc431a08c144f0a366e593b09f8322848dfd18553c6",
        "sha256": "e42e51815b520da6f326a045d6133903a112b558dd8c2258a30cdc5d6e2e6703",
        "csvName": "GromIdle",
        "sourceColumn": "IdleAnim",
        "startFrame": 1,
        "endFrame": 33,
        "speed": 1.0,
        "looping": true,
        "priority": "",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 33.0,
          "frameRate": 30.0,
          "keyframeCount": 34,
          "staticPose": false
        }
      },
      "walk": {
        "file": "grom_walk-0397cf25032e.glb.gz",
        "source": "sc3d/grom_walk.glb",
        "sourceSha256": "8782c084d9751e8b0d8632f66e4ccaf373101a04a9974ff92153df9837d8b9f8",
        "sha256": "d64e01cf661c590c9623591697e4a9d31d79b0de90e9e8d88c3bae5867506444",
        "csvName": "GromWalk",
        "sourceColumn": "WalkAnim",
        "startFrame": 1,
        "endFrame": 26,
        "speed": 1.2,
        "looping": true,
        "priority": "1",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 26.0,
          "frameRate": 30.0,
          "keyframeCount": 27,
          "staticPose": false
        }
      },
      "attack": {
        "file": "grom_attack-5b1b77c813a5.glb.gz",
        "source": "sc3d/grom_attack.glb",
        "sourceSha256": "c07d15c6f92a0ed60fa5a47c98dc51c40af31708e5d67eb71236a4fea7b6273d",
        "sha256": "f92b05a7dfbb4d2f7b7576b4bfb9e3cbf3e3ea852636b2b293c01ae1a685b948",
        "csvName": "GromAttack",
        "sourceColumn": "PrimarySkillAnim",
        "startFrame": 0,
        "endFrame": 5,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#3+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 28.0,
          "frameRate": 30.0,
          "keyframeCount": 29,
          "staticPose": false
        }
      },
      "recoil": {
        "file": "grom_attack-5b1b77c813a5.glb.gz",
        "source": "sc3d/grom_attack.glb",
        "sourceSha256": "c07d15c6f92a0ed60fa5a47c98dc51c40af31708e5d67eb71236a4fea7b6273d",
        "sha256": "f92b05a7dfbb4d2f7b7576b4bfb9e3cbf3e3ea852636b2b293c01ae1a685b948",
        "csvName": "GromRecoil",
        "sourceColumn": "PrimarySkillRecoilAnim",
        "startFrame": 5,
        "endFrame": 20,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#5+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 28.0,
          "frameRate": 30.0,
          "keyframeCount": 29,
          "staticPose": false
        }
      }
    },
    "csv": {
      "attack": {
        "StartFrame": "",
        "EndFrame": "5",
        "Speed": "",
        "FadingTimeMs": "100",
        "Looping": ""
      },
      "recoil": {
        "StartFrame": "5",
        "EndFrame": "20",
        "Speed": "",
        "FadingTimeMs": "50",
        "Looping": ""
      }
    },
    "skills": {
      "20000149": {
        "name": "CrossBomberWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": null,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      }
    },
    "attackLocksAttackAngle": true
  },
  "16000050": {
    "resourceId": 16000050,
    "skinId": 29000289,
    "confName": "AssaultShotgunDefault",
    "weaponSkillId": 20000153,
    "context": {
      "characterType": 0,
      "uniqueProperty": 0,
      "hasSkillOverrides": false,
      "weaponSkillId": 20000153
    },
    "geo": {
      "file": "griff_geo-eb56c0047699.glb.gz",
      "sourceSha256": "f7853f088e1cacde8c0aaf1e51bf57077d2a6f9937abe10964b4ebc4484db565",
      "sha256": "9343c94c3e7e4f2c163942be52f776315ff46d63264437f69453616163be3db2"
    },
    "clips": {
      "idle": {
        "file": "griff_idle-7291cbe805e8.glb.gz",
        "source": "sc3d/griff_idle.glb",
        "sourceSha256": "cb9a949fa307f893eaaa24d2bc10be6420ac9bd40e756c065a0e233ed7d88982",
        "sha256": "dc7544820fd6fc71a24c61a140e2afbbca0cb0e31036c8b46bd027c140633478",
        "csvName": "GriffIdle",
        "sourceColumn": "IdleAnim",
        "startFrame": 0,
        "endFrame": 38,
        "speed": 1.0,
        "looping": true,
        "priority": "",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 38.0,
          "frameRate": 30.0,
          "keyframeCount": 39,
          "staticPose": false
        }
      },
      "walk": {
        "file": "griff_walk-3b24cccba1e6.glb.gz",
        "source": "sc3d/griff_walk.glb",
        "sourceSha256": "d349bee6326d1b00980aaa9d474be8538b8081064ee283a778a8ac5a6892984b",
        "sha256": "da56a56eb755decddbb20332ef0043896f3e5a04fd175a72d157544b8031ce9b",
        "csvName": "GriffWalk",
        "sourceColumn": "WalkAnim",
        "startFrame": 0,
        "endFrame": -1,
        "speed": 1.0,
        "looping": true,
        "priority": "",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 23.0,
          "frameRate": 30.0,
          "keyframeCount": 24,
          "staticPose": false
        }
      },
      "attack": {
        "file": "griff_attack-c3bdc73012a1.glb.gz",
        "source": "sc3d/griff_attack.glb",
        "sourceSha256": "f0d8e2b839ce09c22d1b432ca668fa643659dd71964c9cc0eaab60b79f45d543",
        "sha256": "361ea17aed6799eccb400db29685d2ee443d3e68184558e62d447538a514edbb",
        "csvName": "GriffAttack",
        "sourceColumn": "PrimarySkillAnim",
        "startFrame": 0,
        "endFrame": 3,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#3+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 28.0,
          "frameRate": 30.0,
          "keyframeCount": 29,
          "staticPose": false
        }
      },
      "recoil": {
        "file": "griff_attack-c3bdc73012a1.glb.gz",
        "source": "sc3d/griff_attack.glb",
        "sourceSha256": "f0d8e2b839ce09c22d1b432ca668fa643659dd71964c9cc0eaab60b79f45d543",
        "sha256": "361ea17aed6799eccb400db29685d2ee443d3e68184558e62d447538a514edbb",
        "csvName": "GriffRecoil",
        "sourceColumn": "PrimarySkillRecoilAnim",
        "startFrame": 4,
        "endFrame": -1,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#4+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 28.0,
          "frameRate": 30.0,
          "keyframeCount": 29,
          "staticPose": false
        }
      }
    },
    "csv": {
      "attack": {
        "StartFrame": "",
        "EndFrame": "3",
        "Speed": "",
        "FadingTimeMs": "",
        "Looping": ""
      },
      "recoil": {
        "StartFrame": "4",
        "EndFrame": "-1",
        "Speed": "",
        "FadingTimeMs": "200",
        "Looping": ""
      }
    },
    "skills": {
      "20000153": {
        "name": "AssaultShotgunWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": 20000609,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      },
      "20000609": {
        "name": "AssaultShotgunOverchargedWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": null,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      }
    },
    "attackLocksAttackAngle": true
  },
  "16000054": {
    "resourceId": 16000054,
    "skinId": 29000418,
    "confName": "KickerDudeDefault",
    "weaponSkillId": 20000165,
    "context": {
      "characterType": 0,
      "uniqueProperty": 0,
      "hasSkillOverrides": false,
      "weaponSkillId": 20000165
    },
    "geo": {
      "file": "fang_geo-5f6024b0cf1b.glb.gz",
      "sourceSha256": "f58996e2d1f9c1c890ad664a090fc8dd6ee1827dbcb8e4ae81636d86ecb832c8",
      "sha256": "900aea236abf46ce12e561e03cb4b853d9b56586cceac2f346b35e9bfadfd7e6"
    },
    "clips": {
      "idle": {
        "file": "fang_idle-a0e26bcc94ae.glb.gz",
        "source": "sc3d/fang_idle.glb",
        "sourceSha256": "36510ed20e47cdbf57b4f5ccf764d12275ae8de626e0f4a55d23250260ecc5c4",
        "sha256": "6ddb0512ff962726713cd86bdc32f825056592d9a20bd4ba7f4d6a6b514361c6",
        "csvName": "FangIdle",
        "sourceColumn": "IdleAnim",
        "startFrame": 0,
        "endFrame": -1,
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
        "file": "fang_walk-e9af7989171e.glb.gz",
        "source": "sc3d/fang_walk.glb",
        "sourceSha256": "e9a160c0659f3938770016d71faa9fe5256994b2c90dec41db7631e21bd05364",
        "sha256": "3c41458a6500cef6df37cf36ee1c3f772d2b4d9695e77e28e5721b01f1a5ae1b",
        "csvName": "FangWalk",
        "sourceColumn": "WalkAnim",
        "startFrame": 0,
        "endFrame": -1,
        "speed": 1.0,
        "looping": true,
        "priority": "1",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 25.0,
          "frameRate": 30.0,
          "keyframeCount": 26,
          "staticPose": false
        }
      },
      "attack": {
        "file": "fang_attack-6f81f55773c5.glb.gz",
        "source": "sc3d/fang_attack.glb",
        "sourceSha256": "f2aab87ead705ec0414318463274364da5d9f955451e880b238f1b71480a8fca",
        "sha256": "9a89da238b7d6ade710853db3b0fbd43717995aca1cefb1a8ed2bec9decacd81",
        "csvName": "FangAttack",
        "sourceColumn": "PrimarySkillAnim",
        "startFrame": 0,
        "endFrame": 5,
        "speed": 1.0,
        "looping": false,
        "priority": "3",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 28.0,
          "frameRate": 30.0,
          "keyframeCount": 29,
          "staticPose": false
        }
      },
      "recoil": {
        "file": "fang_attack-6f81f55773c5.glb.gz",
        "source": "sc3d/fang_attack.glb",
        "sourceSha256": "f2aab87ead705ec0414318463274364da5d9f955451e880b238f1b71480a8fca",
        "sha256": "9a89da238b7d6ade710853db3b0fbd43717995aca1cefb1a8ed2bec9decacd81",
        "csvName": "FangRecoil",
        "sourceColumn": "PrimarySkillRecoilAnim",
        "startFrame": 0,
        "endFrame": 25,
        "speed": 1.0,
        "looping": false,
        "priority": "4",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 28.0,
          "frameRate": 30.0,
          "keyframeCount": 29,
          "staticPose": false
        }
      }
    },
    "csv": {
      "attack": {
        "StartFrame": "",
        "EndFrame": "5",
        "Speed": "",
        "FadingTimeMs": "",
        "Looping": ""
      },
      "recoil": {
        "StartFrame": "",
        "EndFrame": "25",
        "Speed": "",
        "FadingTimeMs": "100",
        "Looping": ""
      }
    },
    "skills": {
      "20000165": {
        "name": "KickerDudeWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": null,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      }
    },
    "attackLocksAttackAngle": true
  },
  "16000056": {
    "resourceId": 16000056,
    "skinId": 29000460,
    "confName": "FleaDefault",
    "weaponSkillId": 20000171,
    "context": {
      "characterType": 0,
      "uniqueProperty": 0,
      "hasSkillOverrides": false,
      "weaponSkillId": 20000171
    },
    "geo": {
      "file": "eve_geo-b06268821d5b.glb.gz",
      "sourceSha256": "16f44698af291937e53230d369d56b4cd1053803762001a884e22e646cea19b8",
      "sha256": "1b8337b5704b81d618394b199810b8083bb924928ee59cbc21d9394aba6c672e"
    },
    "clips": {
      "idle": {
        "file": "eve_idle-ac83ca6a843b.glb.gz",
        "source": "sc3d/eve_idle.glb",
        "sourceSha256": "4a0504202fc481e73f00aad98fa0032d20d12ccac4ffa93f771da7c5f899c74e",
        "sha256": "a46ac5bf3fc2c107737a3e2227741fcb6274b03968228bedb8bbf38c4c7a61c8",
        "csvName": "EveIdle",
        "sourceColumn": "IdleAnim",
        "startFrame": 1,
        "endFrame": -1,
        "speed": 1.0,
        "looping": true,
        "priority": "",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 57.0,
          "frameRate": 30.0,
          "keyframeCount": 58,
          "staticPose": false
        }
      },
      "walk": {
        "file": "eve_walk-ee7099401245.glb.gz",
        "source": "sc3d/eve_walk.glb",
        "sourceSha256": "43161d59b972a5421e75f188b917490fc96eed627b1d62c6f6ee199f33ff46b2",
        "sha256": "6d214465e0838e6acc43684578ffcaf7dd707fb2e3555435734d96434f2bb3a4",
        "csvName": "EveWalk",
        "sourceColumn": "WalkAnim",
        "startFrame": 0,
        "endFrame": -1,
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
        "file": "eve_attack-00dc67a06e94.glb.gz",
        "source": "sc3d/eve_attack.glb",
        "sourceSha256": "d95a6e692ac2271cff9bb60122f6fecc07526daa3f688dd849f2dc1c8f4a5eb1",
        "sha256": "7c8a873e2f0dfa9b586bd9e4bc24c5ef8de0ab1651a31bc950a6a6f9ccb513b1",
        "csvName": "EveAttack",
        "sourceColumn": "PrimarySkillAnim",
        "startFrame": 0,
        "endFrame": 4,
        "speed": 1.0,
        "looping": false,
        "priority": "3",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 29.0,
          "frameRate": 30.0,
          "keyframeCount": 30,
          "staticPose": false
        }
      },
      "recoil": {
        "file": "eve_attack-00dc67a06e94.glb.gz",
        "source": "sc3d/eve_attack.glb",
        "sourceSha256": "d95a6e692ac2271cff9bb60122f6fecc07526daa3f688dd849f2dc1c8f4a5eb1",
        "sha256": "7c8a873e2f0dfa9b586bd9e4bc24c5ef8de0ab1651a31bc950a6a6f9ccb513b1",
        "csvName": "EveAttackRecoil",
        "sourceColumn": "PrimarySkillRecoilAnim",
        "startFrame": 5,
        "endFrame": -1,
        "speed": 1.0,
        "looping": false,
        "priority": "4",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 29.0,
          "frameRate": 30.0,
          "keyframeCount": 30,
          "staticPose": false
        }
      }
    },
    "csv": {
      "attack": {
        "StartFrame": "",
        "EndFrame": "4",
        "Speed": "",
        "FadingTimeMs": "",
        "Looping": ""
      },
      "recoil": {
        "StartFrame": "5",
        "EndFrame": "-1",
        "Speed": "",
        "FadingTimeMs": "300",
        "Looping": ""
      }
    },
    "skills": {
      "20000171": {
        "name": "FleaWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": null,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      }
    },
    "attackLocksAttackAngle": true
  },
  "16000057": {
    "resourceId": 16000057,
    "skinId": 29000494,
    "confName": "JetpackGirlDefault",
    "weaponSkillId": 20000173,
    "context": {
      "characterType": 0,
      "uniqueProperty": 0,
      "hasSkillOverrides": false,
      "weaponSkillId": 20000173
    },
    "geo": {
      "file": "janet_geo-770fe4574bad.glb.gz",
      "sourceSha256": "b5d76ca14d42220b61c90dd48905651dce0d456691d229cf44e0a93ede62a919",
      "sha256": "fa5da7f38d9c2e81c7650c5878ab9c2335fe4fd0ab00d4fae645b4bd1f3871fe"
    },
    "clips": {
      "idle": {
        "file": "janet_idle-0be1fa9ccbe9.glb.gz",
        "source": "sc3d/janet_idle.glb",
        "sourceSha256": "a989fa5d958742167938b680fbaab2bc80651413a8508e0e583de239616e8feb",
        "sha256": "391a3fde6f884103bc4d5c426eaa04f368a8dfc5730e2273678278967cee09c6",
        "csvName": "JanetIdle",
        "sourceColumn": "IdleAnim",
        "startFrame": 0,
        "endFrame": -1,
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
        "file": "janet_walk-1850fc066d78.glb.gz",
        "source": "sc3d/janet_walk.glb",
        "sourceSha256": "11ee390678930529abe17b204cad172a59952572ea513c3f0f25977a0f29a003",
        "sha256": "ff50a497ed157b6dc2287193b70fcd686d63def1c7db008b603f35995f205d2e",
        "csvName": "JanetWalk",
        "sourceColumn": "WalkAnim",
        "startFrame": 0,
        "endFrame": -1,
        "speed": 0.8,
        "looping": true,
        "priority": "1",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 23.0,
          "frameRate": 30.0,
          "keyframeCount": 24,
          "staticPose": false
        }
      },
      "attack": {
        "file": "janet_elf_attack-67142654ae07.glb.gz",
        "source": "sc3d/janet_elf_attack.glb",
        "sourceSha256": "d704144218d47a615987c397bea7fdc6e5b3994e7d90c05943359abdb1afafc3",
        "sha256": "7b8d31b4bdf8abe05245f6888c8fa18aca01242ac0786658d014639c7599e6ea",
        "csvName": "JanetAttack",
        "sourceColumn": "PrimarySkillAnim",
        "startFrame": 0,
        "endFrame": 5,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#3+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 23.0,
          "frameRate": 30.0,
          "keyframeCount": 24,
          "staticPose": false
        }
      },
      "recoil": {
        "file": "janet_attack-80601be57611.glb.gz",
        "source": "sc3d/janet_attack.glb",
        "sourceSha256": "5d248eaa41eee0627a62895b2d3e63399bc7d34b2d548aba63b0a62423e0a897",
        "sha256": "31c4ebe0aa416ed88afa4919594ee9e288c202d21411328a007d9a31d92998b3",
        "csvName": "JanetAttackRecoil",
        "sourceColumn": "PrimarySkillRecoilAnim",
        "startFrame": 1,
        "endFrame": -1,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#4+L_upperLeg_s#0+R_upperLeg_s#0",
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
        "StartFrame": "",
        "EndFrame": "5",
        "Speed": "",
        "FadingTimeMs": "",
        "Looping": ""
      },
      "recoil": {
        "StartFrame": "1",
        "EndFrame": "-1",
        "Speed": "",
        "FadingTimeMs": "200",
        "Looping": ""
      }
    },
    "skills": {
      "20000173": {
        "name": "JetpackGirlWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": null,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      }
    },
    "attackLocksAttackAngle": true
  },
  "16000058": {
    "resourceId": 16000058,
    "skinId": 29000496,
    "confName": "CannonGirlDefault",
    "weaponSkillId": 20000175,
    "context": {
      "characterType": 0,
      "uniqueProperty": 0,
      "hasSkillOverrides": false,
      "weaponSkillId": 20000175
    },
    "geo": {
      "file": "clyde_geo-a72dd708d112.glb.gz",
      "sourceSha256": "7cf3f4366c18efe7bbd3bed210948af5fd23c17460b72fd15310fc83bffa1a91",
      "sha256": "18c663e989cb7aeeebc688ed5306d7ac7822960240670a17a95614baf824c3aa"
    },
    "clips": {
      "idle": {
        "file": "clyde_idle_anim-d2ef186d276c.glb.gz",
        "source": "sc3d/clyde_idle_anim.glb",
        "sourceSha256": "a30a49a8d99ed6da4f00b2b591d560450464e59f29b9e8cc2fff463f47fd0aa4",
        "sha256": "12759980d47b67b6ff6eb8ce109753e57ee4d25a44949be7b2d992dbbccfe561",
        "csvName": "CannonGirlDefaultIdle",
        "sourceColumn": "IdleAnim",
        "startFrame": 0,
        "endFrame": 58,
        "speed": 1.0,
        "looping": true,
        "priority": "",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 58.0,
          "frameRate": 30.0,
          "keyframeCount": 59,
          "staticPose": false
        }
      },
      "walk": {
        "file": "clyde_run_anim-c50723b15aad.glb.gz",
        "source": "sc3d/clyde_run_anim.glb",
        "sourceSha256": "ac7728705d9b13cd9a9bf1e2714fb18cf3a02ba83f819838f7067a90d0929c8b",
        "sha256": "3a194e6120f63c3889436c1d4be303004dc5704fdee602d72d2e2e7d8a625c28",
        "csvName": "CannonGirlDefaultWalk",
        "sourceColumn": "WalkAnim",
        "startFrame": 0,
        "endFrame": 68,
        "speed": 1.0,
        "looping": true,
        "priority": "1",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 68.0,
          "frameRate": 30.0,
          "keyframeCount": 69,
          "staticPose": false
        }
      },
      "attack": {
        "file": "clyde_attack_anim-940e336abfe9.glb.gz",
        "source": "sc3d/clyde_attack_anim.glb",
        "sourceSha256": "5023672e59393710f3e694fb55bad85c24c96e94248db56c1c9fea194051b7ee",
        "sha256": "5c5fa94cba94394bc97b8f7ab4d3f7ed8d48b012112fd2975c075a097e93e360",
        "csvName": "CannonGirlDefaultAttack",
        "sourceColumn": "PrimarySkillAnim",
        "startFrame": 0,
        "endFrame": 6,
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
        "file": "clyde_attack_anim-940e336abfe9.glb.gz",
        "source": "sc3d/clyde_attack_anim.glb",
        "sourceSha256": "5023672e59393710f3e694fb55bad85c24c96e94248db56c1c9fea194051b7ee",
        "sha256": "5c5fa94cba94394bc97b8f7ab4d3f7ed8d48b012112fd2975c075a097e93e360",
        "csvName": "CannonGirlDefaultAttackRecoil",
        "sourceColumn": "PrimarySkillRecoilAnim",
        "startFrame": 6,
        "endFrame": 25,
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
        "StartFrame": "",
        "EndFrame": "6",
        "Speed": "",
        "FadingTimeMs": "50",
        "Looping": ""
      },
      "recoil": {
        "StartFrame": "6",
        "EndFrame": "25",
        "Speed": "",
        "FadingTimeMs": "100",
        "Looping": ""
      }
    },
    "skills": {
      "20000175": {
        "name": "CannonGirlWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": null,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      }
    },
    "attackLocksAttackAngle": true
  },
  "16000059": {
    "resourceId": 16000059,
    "skinId": 29000533,
    "confName": "SilencerDefault",
    "weaponSkillId": 20000180,
    "context": {
      "characterType": 0,
      "uniqueProperty": 0,
      "hasSkillOverrides": false,
      "weaponSkillId": 20000180
    },
    "geo": {
      "file": "otis_geo-85697870d2a7.glb.gz",
      "sourceSha256": "7f53343fae3b9f4bcdc51ccc0ee092997d47bf58d989231d24c1daaf370a1396",
      "sha256": "e974c595fa1d46828813cf7e36ef9299b7dec7eb30a3beda6023eeb6dc6a43b9"
    },
    "clips": {
      "idle": {
        "file": "otis_idle-ae95dd52adf9.glb.gz",
        "source": "sc3d/otis_idle.glb",
        "sourceSha256": "e9df3ed50d8dcf6deea79d574badbce71520cfb9cd9255e4d62c40339d1a3ac8",
        "sha256": "44baddf2e90df24e3df2878a6241a0af37e00b74d985b221cf9498f05b26acc0",
        "csvName": "SilencerDefaultIdle",
        "sourceColumn": "IdleAnim",
        "startFrame": 1,
        "endFrame": 60,
        "speed": 1.0,
        "looping": true,
        "priority": "",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 62.0,
          "frameRate": 30.0,
          "keyframeCount": 63,
          "staticPose": false
        }
      },
      "walk": {
        "file": "otis_walk-24875f0c26b9.glb.gz",
        "source": "sc3d/otis_walk.glb",
        "sourceSha256": "77241629390a7bf9f00b27139fcec65033df29593547f71ca76f696f53a2eb30",
        "sha256": "914682448ca328e495099e395416b9f15863bc9506fe2fcd00c53c6e036f6f02",
        "csvName": "SilencerDefaultWalk",
        "sourceColumn": "WalkAnim",
        "startFrame": 1,
        "endFrame": 29,
        "speed": 1.15,
        "looping": true,
        "priority": "1",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 29.0,
          "frameRate": 30.0,
          "keyframeCount": 30,
          "staticPose": false
        }
      },
      "attack": {
        "file": "otis_attack-8a87e88592e1.glb.gz",
        "source": "sc3d/otis_attack.glb",
        "sourceSha256": "df066cb4e9bae96635f62d4762fc794d7adbd965f2f157c302fe412a133a707a",
        "sha256": "4b256e03b7ddddb354a43b77c457736f18f889512e1278c585d5050c863baacb",
        "csvName": "SilencerDefaultAttack",
        "sourceColumn": "PrimarySkillAnim",
        "startFrame": 8,
        "endFrame": 15,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#3+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 23.0,
          "frameRate": 30.0,
          "keyframeCount": 24,
          "staticPose": false
        }
      },
      "recoil": {
        "file": "otis_attack-8a87e88592e1.glb.gz",
        "source": "sc3d/otis_attack.glb",
        "sourceSha256": "df066cb4e9bae96635f62d4762fc794d7adbd965f2f157c302fe412a133a707a",
        "sha256": "4b256e03b7ddddb354a43b77c457736f18f889512e1278c585d5050c863baacb",
        "csvName": "SilencerDefaultRecoil",
        "sourceColumn": "PrimarySkillRecoilAnim",
        "startFrame": 12,
        "endFrame": 23,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#4+L_upperLeg_s#0+R_upperLeg_s#0",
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
        "StartFrame": "8",
        "EndFrame": "15",
        "Speed": "",
        "FadingTimeMs": "100",
        "Looping": ""
      },
      "recoil": {
        "StartFrame": "12",
        "EndFrame": "23",
        "Speed": "",
        "FadingTimeMs": "100",
        "Looping": ""
      }
    },
    "skills": {
      "20000180": {
        "name": "SilencerWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": null,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      }
    },
    "attackLocksAttackAngle": true
  },
  "16000062": {
    "resourceId": 16000062,
    "skinId": 29000586,
    "confName": "ShieldTankDefault",
    "weaponSkillId": 20000188,
    "context": {
      "characterType": 0,
      "uniqueProperty": 0,
      "hasSkillOverrides": false,
      "weaponSkillId": 20000188
    },
    "geo": {
      "file": "buster_geo-621c339932a3.glb.gz",
      "sourceSha256": "410767bf8412f09fba3f1ada0c67988910fc1b814299beccef80f25b77a59e13",
      "sha256": "3ffffb3df4978fffbf4e61e3bc778f8de140235813745a33e2ac916edaa05e71"
    },
    "clips": {
      "idle": {
        "file": "buster_idle-d2314a825461.glb.gz",
        "source": "sc3d/buster_idle.glb",
        "sourceSha256": "ca24339a0e4a9f0f47f8abca21412baa76f9d58bb078113af725a5c4b5925262",
        "sha256": "6f3c2bf76464b514ba77d2c4ba2be65917f99c1c9ed9ec55c3e44379ca7f5e97",
        "csvName": "ShieldTankDefaultIdle",
        "sourceColumn": "IdleAnim",
        "startFrame": 0,
        "endFrame": 28,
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
        "file": "buster_walk-f94807e5f075.glb.gz",
        "source": "sc3d/buster_walk.glb",
        "sourceSha256": "cb8a707163e14e3790e0c0e85a1a5707cf73fccdbc434c85c353e8b0c147ce22",
        "sha256": "aec1d6cb7d0fe032848bb10dc669b3b9b96833bdce68f03608a29e8d2eff4a0c",
        "csvName": "ShieldTankDefaultWalk",
        "sourceColumn": "WalkAnim",
        "startFrame": 0,
        "endFrame": 29,
        "speed": 1.0,
        "looping": true,
        "priority": "1",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 29.0,
          "frameRate": 30.0,
          "keyframeCount": 30,
          "staticPose": false
        }
      },
      "attack": {
        "file": "buster_angel_attack-74afc3813cf4.glb.gz",
        "source": "sc3d/buster_angel_attack.glb",
        "sourceSha256": "05878286c2ba119fd2bf675cfaf47df8c7e49d33a3e5d6f859fbeb42507a117a",
        "sha256": "f66933f1d12f20c62b8143403d2fe68b8b6dcff2d784058dd5b541b1441eab5b",
        "csvName": "ShieldTankDefaultPrimary",
        "sourceColumn": "PrimarySkillAnim",
        "startFrame": 0,
        "endFrame": -1,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#3+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 17.0,
          "frameRate": 30.0,
          "keyframeCount": 18,
          "staticPose": false
        }
      },
      "recoil": {
        "file": "buster_angel_attack-74afc3813cf4.glb.gz",
        "source": "sc3d/buster_angel_attack.glb",
        "sourceSha256": "05878286c2ba119fd2bf675cfaf47df8c7e49d33a3e5d6f859fbeb42507a117a",
        "sha256": "f66933f1d12f20c62b8143403d2fe68b8b6dcff2d784058dd5b541b1441eab5b",
        "csvName": "ShieldTankDefaultRecoil",
        "sourceColumn": "PrimarySkillRecoilAnim",
        "startFrame": 0,
        "endFrame": -1,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#3+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 17.0,
          "frameRate": 30.0,
          "keyframeCount": 18,
          "staticPose": false
        }
      }
    },
    "csv": {
      "attack": {
        "StartFrame": "",
        "EndFrame": "-1",
        "Speed": "",
        "FadingTimeMs": "300",
        "Looping": ""
      },
      "recoil": {
        "StartFrame": "",
        "EndFrame": "-1",
        "Speed": "",
        "FadingTimeMs": "100",
        "Looping": ""
      }
    },
    "skills": {
      "20000188": {
        "name": "ShieldTankWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": null,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      }
    },
    "attackLocksAttackAngle": true
  },
  "16000067": {
    "resourceId": 16000067,
    "skinId": 29000629,
    "confName": "PuppeteerDefault",
    "weaponSkillId": 20000209,
    "context": {
      "characterType": 0,
      "uniqueProperty": 0,
      "hasSkillOverrides": false,
      "weaponSkillId": 20000209
    },
    "geo": {
      "file": "willow_geo-1247b96eabd7.glb.gz",
      "sourceSha256": "48c3ac45f6bc885b8baec030e2b73d19774383925dcd8b7908513ca01f9a6bb2",
      "sha256": "862bf061b696a8d8855fbc96a6b8ae80bc5b6a8cbaf2938618812b78fef464d2"
    },
    "clips": {
      "idle": {
        "file": "willow_idle-e47ed3c5d777.glb.gz",
        "source": "sc3d/willow_idle.glb",
        "sourceSha256": "7a2d9f78d81a1093e3c5c839c023167929b9f0a45410294720f2625afcd9fe8c",
        "sha256": "4bdca45e784075126b842af99da97cfb96d4dd5ba7d8529e14e420751c0aee16",
        "csvName": "PuppeteerDefaultIdle",
        "sourceColumn": "IdleAnim",
        "startFrame": 0,
        "endFrame": 31,
        "speed": 1.0,
        "looping": true,
        "priority": "",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 31.0,
          "frameRate": 30.0,
          "keyframeCount": 32,
          "staticPose": false
        }
      },
      "walk": {
        "file": "willow_walk-32e746a22ba0.glb.gz",
        "source": "sc3d/willow_walk.glb",
        "sourceSha256": "ec68b7d335b26c87419130e34e2135001c9f08904c2f3a6bdaf87e1dfd39c00c",
        "sha256": "be089c4acc406dd5c8368ba3bf9d199e39de96d8d04a31392540e8df301769a0",
        "csvName": "PuppeteerDefaultWalk",
        "sourceColumn": "WalkAnim",
        "startFrame": 1,
        "endFrame": 23,
        "speed": 1.0,
        "looping": true,
        "priority": "1",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 23.0,
          "frameRate": 30.0,
          "keyframeCount": 24,
          "staticPose": false
        }
      },
      "attack": {
        "file": "willow_demon_attack-c0e712fb11e7.glb.gz",
        "source": "sc3d/willow_demon_attack.glb",
        "sourceSha256": "bb3a3819a51575a2e3d865ec77b35a77b28a5fd2d95ddba2dc08ffbda55ea041",
        "sha256": "7e0a692e440dbc85ff3afea671140602f0e2020ec142d99267eb19938276bc32",
        "csvName": "PuppeteerDefaultPrimary",
        "sourceColumn": "PrimarySkillAnim",
        "startFrame": 1,
        "endFrame": 29,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#3+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 29.0,
          "frameRate": 30.0,
          "keyframeCount": 30,
          "staticPose": false
        }
      },
      "recoil": {
        "file": "willow_attack-fe2448ccb531.glb.gz",
        "source": "sc3d/willow_attack.glb",
        "sourceSha256": "4e526fcc5d4d504d89811f6e7d56d6a809bac98e7ef17840bd0ff6f325fc8461",
        "sha256": "502781b1ab921c79a27e71ee653be6a80fb26bfef502068df2dc32cb47f2506e",
        "csvName": "PuppeteerDefaultRecoil",
        "sourceColumn": "PrimarySkillRecoilAnim",
        "startFrame": 6,
        "endFrame": 29,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#4+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 29.0,
          "frameRate": 30.0,
          "keyframeCount": 30,
          "staticPose": false
        }
      }
    },
    "csv": {
      "attack": {
        "StartFrame": "1",
        "EndFrame": "29",
        "Speed": "",
        "FadingTimeMs": "",
        "Looping": ""
      },
      "recoil": {
        "StartFrame": "6",
        "EndFrame": "29",
        "Speed": "",
        "FadingTimeMs": "100",
        "Looping": ""
      }
    },
    "skills": {
      "20000209": {
        "name": "PuppeteerWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": null,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      }
    },
    "attackLocksAttackAngle": true
  },
  "16000068": {
    "resourceId": 16000068,
    "skinId": 29000664,
    "confName": "MaisieDefault",
    "weaponSkillId": 20000211,
    "context": {
      "characterType": 0,
      "uniqueProperty": 0,
      "hasSkillOverrides": false,
      "weaponSkillId": 20000211
    },
    "geo": {
      "file": "maisie_geo-e4a303cc5050.glb.gz",
      "sourceSha256": "4226745e02296392628adb8ee3e37241a0e440efff4fdbddac14005a470d7bce",
      "sha256": "7ac8e926c0a00115225fe73f755a796b36b10653a7cf1c271a73b211303dcc6b"
    },
    "clips": {
      "idle": {
        "file": "maisie_idle-61825d7976cf.glb.gz",
        "source": "sc3d/maisie_idle.glb",
        "sourceSha256": "3059482e8cf1f66d36afbb4595ded4d21911fd58407c9efef2bfd776d2ae65e3",
        "sha256": "ee253d243bb8e98a7c422069c61c4ed3589319dffc0e0bf4aa9f7cfbf76b47e1",
        "csvName": "MaisieDefaultIdle",
        "sourceColumn": "IdleAnim",
        "startFrame": 0,
        "endFrame": -1,
        "speed": 0.5,
        "looping": true,
        "priority": "",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 29.0,
          "frameRate": 30.0,
          "keyframeCount": 30,
          "staticPose": false
        }
      },
      "walk": {
        "file": "maisie_walk-bb32e3521b17.glb.gz",
        "source": "sc3d/maisie_walk.glb",
        "sourceSha256": "ccaae675d352e3e52a192d90dc6d0f44d8dba27e5f5eaed29069e202d27cc363",
        "sha256": "d90fe930fb3e78259bbe52c9eb68e0240ebbfb08b633a743797a3d87a5eb4a7c",
        "csvName": "MaisieDefaultWalk",
        "sourceColumn": "WalkAnim",
        "startFrame": 1,
        "endFrame": -1,
        "speed": 1.0,
        "looping": true,
        "priority": "1",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 21.0,
          "frameRate": 30.0,
          "keyframeCount": 22,
          "staticPose": false
        }
      },
      "attack": {
        "file": "maisie_attack-ed680a3e6da4.glb.gz",
        "source": "sc3d/maisie_attack.glb",
        "sourceSha256": "b3a6e71298aef1e2cfa760c46a7b0335e2d931b634072d36c986bb791dc4bae4",
        "sha256": "d82f830947241e71c06655e71ea5022be82604ba8740516a71ae429103bfc401",
        "csvName": "MaisieDefaultPrimary",
        "sourceColumn": "PrimarySkillAnim",
        "startFrame": 1,
        "endFrame": -1,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#3+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 20.0,
          "frameRate": 30.0,
          "keyframeCount": 21,
          "staticPose": false
        }
      },
      "recoil": {
        "file": "maisie_attack-ed680a3e6da4.glb.gz",
        "source": "sc3d/maisie_attack.glb",
        "sourceSha256": "b3a6e71298aef1e2cfa760c46a7b0335e2d931b634072d36c986bb791dc4bae4",
        "sha256": "d82f830947241e71c06655e71ea5022be82604ba8740516a71ae429103bfc401",
        "csvName": "MaisieDefaultRecoil",
        "sourceColumn": "PrimarySkillRecoilAnim",
        "startFrame": 6,
        "endFrame": -1,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#4+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 20.0,
          "frameRate": 30.0,
          "keyframeCount": 21,
          "staticPose": false
        }
      }
    },
    "csv": {
      "attack": {
        "StartFrame": "1",
        "EndFrame": "-1",
        "Speed": "",
        "FadingTimeMs": "",
        "Looping": ""
      },
      "recoil": {
        "StartFrame": "6",
        "EndFrame": "-1",
        "Speed": "",
        "FadingTimeMs": "100",
        "Looping": ""
      }
    },
    "skills": {
      "20000211": {
        "name": "MaisieWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": null,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      }
    },
    "attackLocksAttackAngle": true
  },
  "16000004": {
    "resourceId": 16000004,
    "skinId": 29000009,
    "confName": "TrickshotDefault",
    "weaponSkillId": 20000008,
    "context": {
      "characterType": 0,
      "uniqueProperty": 87,
      "hasSkillOverrides": false,
      "weaponSkillId": 20000008
    },
    "geo": {
      "file": "rico_redux_geo-d926ca24041a.glb.gz",
      "sourceSha256": "91a83644624c1002713016ed66afb61816dc957117814bb1dd14d7c360d6e657",
      "sha256": "060bd784849cc33476810d5699f33a79e2fb5a98891a0eddb9bd1f542f7acf13"
    },
    "clips": {
      "idle": {
        "file": "rico_idle-6b3725925285.glb.gz",
        "source": "sc3d/rico_idle.glb",
        "sourceSha256": "42d9d094b78313f037f0ed2b7b0c85d15f2891476b4e493971488b7d131513a9",
        "sha256": "ebfb92ff373d2ea08fbae3d1635f358bbdb8834a3880558cdd91ec288aef45f8",
        "csvName": "RicoIdle",
        "sourceColumn": "IdleAnim",
        "startFrame": 0,
        "endFrame": -1,
        "speed": 1.0,
        "looping": true,
        "priority": "",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 150.0,
          "frameRate": 30.0,
          "keyframeCount": 151,
          "staticPose": false
        }
      },
      "walk": {
        "file": "rico_walk-4118e03a16e6.glb.gz",
        "source": "sc3d/rico_walk.glb",
        "sourceSha256": "427cff80a22f301ede0aa99e3a35bcaeeb226c15d7f29e94b5165776884aae5b",
        "sha256": "86f2a753164bd1877d20360d4389e7ff01dcca234f938195291d1ea543581827",
        "csvName": "RicoWalk",
        "sourceColumn": "WalkAnim",
        "startFrame": 0,
        "endFrame": 25,
        "speed": 1.0,
        "looping": true,
        "priority": "1",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 26.0,
          "frameRate": 30.0,
          "keyframeCount": 27,
          "staticPose": false
        }
      },
      "attack": {
        "file": "rico_attack-ea7b9442e7aa.glb.gz",
        "source": "sc3d/rico_attack.glb",
        "sourceSha256": "607f0bd370225398484ba941d353ea0cffd4875fbd1fd70e656308f686271150",
        "sha256": "e91b6d7041c00bd1fd767d2f2dafe05f5f9889215e6bf5b6e6111f31d185f875",
        "csvName": "RicoPrimary",
        "sourceColumn": "PrimarySkillAnim",
        "startFrame": 5,
        "endFrame": 8,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#4+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 30.0,
          "frameRate": 30.0,
          "keyframeCount": 31,
          "staticPose": false
        }
      },
      "recoil": {
        "file": "rico_attack-ea7b9442e7aa.glb.gz",
        "source": "sc3d/rico_attack.glb",
        "sourceSha256": "607f0bd370225398484ba941d353ea0cffd4875fbd1fd70e656308f686271150",
        "sha256": "e91b6d7041c00bd1fd767d2f2dafe05f5f9889215e6bf5b6e6111f31d185f875",
        "csvName": "RicoRecoil",
        "sourceColumn": "PrimarySkillRecoilAnim",
        "startFrame": 8,
        "endFrame": 30,
        "speed": 1.5,
        "looping": false,
        "priority": "hips_s#4+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 30.0,
          "frameRate": 30.0,
          "keyframeCount": 31,
          "staticPose": false
        }
      }
    },
    "csv": {
      "attack": {
        "StartFrame": "5",
        "EndFrame": "8",
        "Speed": "",
        "FadingTimeMs": "100",
        "Looping": ""
      },
      "recoil": {
        "StartFrame": "8",
        "EndFrame": "30",
        "Speed": "150",
        "FadingTimeMs": "100",
        "Looping": ""
      }
    },
    "skills": {
      "20000008": {
        "name": "TrickshotDudeWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": 20000675,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      },
      "20000675": {
        "name": "TrickshotDudeWeaponBuddyOvercharged",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": null,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      }
    },
    "attackLocksAttackAngle": false
  },
  "16000065": {
    "resourceId": 16000065,
    "skinId": 29000601,
    "confName": "BeamerDefault",
    "weaponSkillId": 20000202,
    "context": {
      "characterType": 0,
      "uniqueProperty": 12,
      "hasSkillOverrides": false,
      "weaponSkillId": 20000202
    },
    "geo": {
      "file": "mandy_geo-b08f2a5aad32.glb.gz",
      "sourceSha256": "3834e67b2042125266443e7ad5e6f046a68cf7e04b5fca90de22fc0d36ddd0ce",
      "sha256": "f14c9c64f7d9603b428ba9f26f10e28a80f0670b61ec7c3fd21864a0bb513ed0"
    },
    "clips": {
      "idle": {
        "file": "mandy_idle-d2c6bf457a77.glb.gz",
        "source": "sc3d/mandy_idle.glb",
        "sourceSha256": "fbbd2d3346d8848f9057508327dbd0f642a0edbb8a41b77ffc962e2f9168aa1f",
        "sha256": "586f174bf81e503cbcd0f6af1834453440a2201b77fcd69ec8d9682270de5d32",
        "csvName": "BeamerDefaultIdle",
        "sourceColumn": "IdleAnim",
        "startFrame": 1,
        "endFrame": 46,
        "speed": 1.0,
        "looping": true,
        "priority": "",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 46.0,
          "frameRate": 30.0,
          "keyframeCount": 47,
          "staticPose": false
        }
      },
      "walk": {
        "file": "mandy_walk-b79c506645f1.glb.gz",
        "source": "sc3d/mandy_walk.glb",
        "sourceSha256": "f57516473c39ed5289c8875240feb5ec081f6592b88585ebb440ff9003ee8184",
        "sha256": "67ed569a595fe2329163856f069101c45ea32a993d19190a8a1dae2ba8c9f9a3",
        "csvName": "BeamerDefaultWalk",
        "sourceColumn": "WalkAnim",
        "startFrame": 1,
        "endFrame": 21,
        "speed": 1.0,
        "looping": true,
        "priority": "1",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 21.0,
          "frameRate": 30.0,
          "keyframeCount": 22,
          "staticPose": false
        }
      },
      "attack": {
        "file": "mandy_attack-50134350bd4f.glb.gz",
        "source": "sc3d/mandy_attack.glb",
        "sourceSha256": "e24c679238f509fd9e477b18186d9e2cf8ac93e51acd92bd79c9a4832ae61cb5",
        "sha256": "9c04aa5ed35ea8fd0032df770b0e401f4b1bbf2e2d01602f40875388285a7994",
        "csvName": "BeamerDefaultAttack",
        "sourceColumn": "PrimarySkillAnim",
        "startFrame": 1,
        "endFrame": 5,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#4+L_upperLeg_s#0+R_upperLeg_s#0+R_dress_01_s#0+L_dress_01_s#0+F_dress_01_s#0+B_dress_01_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 38.0,
          "frameRate": 30.0,
          "keyframeCount": 39,
          "staticPose": false
        }
      },
      "recoil": {
        "file": "mandy_attack-50134350bd4f.glb.gz",
        "source": "sc3d/mandy_attack.glb",
        "sourceSha256": "e24c679238f509fd9e477b18186d9e2cf8ac93e51acd92bd79c9a4832ae61cb5",
        "sha256": "9c04aa5ed35ea8fd0032df770b0e401f4b1bbf2e2d01602f40875388285a7994",
        "csvName": "BeamerDefaultRecoil",
        "sourceColumn": "PrimarySkillRecoilAnim",
        "startFrame": 5,
        "endFrame": 30,
        "speed": 1.0,
        "looping": false,
        "priority": "hips_s#5+L_upperLeg_s#0+R_upperLeg_s#0+R_dress_01_s#0+L_dress_01_s#0+F_dress_01_s#0+B_dress_01_s#0",
        "animation": {
          "firstFrame": 0.0,
          "lastFrame": 38.0,
          "frameRate": 30.0,
          "keyframeCount": 39,
          "staticPose": false
        }
      }
    },
    "csv": {
      "attack": {
        "StartFrame": "1",
        "EndFrame": "5",
        "Speed": "",
        "FadingTimeMs": "",
        "Looping": ""
      },
      "recoil": {
        "StartFrame": "5",
        "EndFrame": "30",
        "Speed": "",
        "FadingTimeMs": "100",
        "Looping": ""
      }
    },
    "skills": {
      "20000202": {
        "name": "BeamerWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": 20000203,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      },
      "20000203": {
        "name": "BeamerOverchargedWeapon",
        "castingTime": 0,
        "equipType": 1,
        "behaviorType": 0,
        "overchargedVersionId": null,
        "defaultSkin": "",
        "attackAnimationSpeed": 100
      }
    },
    "attackLocksAttackAngle": true
  }
};
