# 执行规格

1. `ui/widgets.ts`：UITransform 使用 `setAnchorPoint(0.5,0.5)`；Label 非换行用 `Overflow.SHRINK`、换行用 `Overflow.CLAMP`。
2. `ui/UiLayer.ts`：
   - 重写 `buildMenu`：竖屏/横屏均为居中列（行标题在选项条上方居中，移除左侧竖排标签），动态 tagline 两侧短线，调整 seal/note/pill/start/music 间距与宽度；横屏 phone/desktop 不再溢出。
   - `buildRuleCards`：徽章行居中/横排左侧对齐，字体与位置适配；`makeHudChip`：图标、左对齐文案、右对齐数值分列。
   - `SWORD_CUE_ROTATION` 使用 Cocos 正方向（逆时针）；提示条增加武器图标，blade `0xffd58a` / shield `0xbfe8ff`。
   - 结算 NewBest 独立一行，暂停遮罩更暗。
3. `render/shading.ts` + `render/cocos.ts` + `render/geometry.ts`：烘焙平面法线明暗顶点色并开启 `USE_VERTEX_COLOR`；自定义网格（盾/星/刃/耳/披风/高领/地面）写入顶点色。
4. `render/world.ts`/`player.ts`/`enemy.ts`：暗色哥特配色、顶点色竞技场地面、收敛火把/雾气、角色比例与阴影调整。
5. 验证：`node scripts/build.mjs`、`node tests/run-logic.mjs`、`node tests/browser-smoke.mjs --out ...`；额外截图检查 390×844、844×390、1280×720 视口。
