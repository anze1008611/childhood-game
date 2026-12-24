# 小陶坊（暂名）

一个手机陶艺小游戏：捏坯、烧制、上色、拍卖，赚了钱再买新材料。有客人订单、经典器型图鉴、收藏架、名号和成就。

- 游戏在 `game/`，是纯网页，用任意静态服务器打开即可，例如 `python3 -m http.server -d game`。
- 设计在 `docs/superpowers/specs/`，施工计划在 `docs/superpowers/plans/`。
- 规则测试：`npm test`。模拟手机走完整流程：`npm run play`（需要 Playwright）。

配乐是自己写的曲子，用真古筝的单音弹成。单音切自 Pufermufin 的录音 [LOVELY CHINESE GUZHENG PLUCKED](https://freesound.org/people/Pufermufin/sounds/396868/)（CC0，放弃全部版权）。

用到的开源内容：three.js（MIT，`game/vendor/three.LICENSE`）、站酷小薇体（SIL OFL，`game/fonts/xiaowei.LICENSE`）。
