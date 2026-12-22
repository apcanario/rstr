# Lean report: rstr

Measured 2026-12-22. Stack: TypeScript/JavaScript, Python. This report changes no code; the test gate proves each deletion.

Tools: knip 6.53.0, jscpd 5.4.3, size-limit 14.3.0, ruff 0.17.6 (F401, F811, F841), vulture 2.16, deptry 0.25.1 (only those that fit the stack).
Duplication threshold: the jscpd default, a clone of at least 5 lines and 50 tokens (mild mode, no percent limit).

## Findings

priority = (impact + risk) x (6 - effort). Each score is 1 to 5, set by rule for the kind of finding. Risk is the harm of keeping the code.

| what | where | lines | impact | risk | effort | priority |
|---|---|---:|---:|---:|---:|---:|
| unused dependency `pillow` (**false positive**, see Outcome) | requirements.txt | 1 | 3 | 4 | 1 | 35 |
| unused export `isJpFamily` | src/data/pairings.ts:82 | 1 | 2 | 2 | 1 | 20 |
| unused exported type `Roles` | src/data/palettes/index.ts:9 | 1 | 2 | 2 | 1 | 20 |
| unused exported type `Tag` | src/data/palettes/library/index.ts:22 | 1 | 2 | 2 | 1 | 20 |
| unused export `TAG_RULE` | src/data/palettes/library/index.ts:23 | 1 | 2 | 2 | 1 | 20 |
| unused export `FILE_KINDS` | src/engine/export.ts:31 | 1 | 2 | 2 | 1 | 20 |
| unused exported type `Range` | src/engine/graphics/index.ts:69 | 1 | 2 | 2 | 1 | 20 |
| unused export `TOPOGRAPHY` | src/engine/graphics/index.ts:76 | 1 | 2 | 2 | 1 | 20 |
| unused export `BAUHAUS_OWN` | src/engine/graphics/index.ts:80 | 1 | 2 | 2 | 1 | 20 |
| unused export `LANDFORMS` | src/engine/graphics/index.ts:81 | 1 | 2 | 2 | 1 | 20 |
| unused export `TOPO_FAMILY` | src/engine/graphics/index.ts:81 | 1 | 2 | 2 | 1 | 20 |
| unused export `RENDERS` | src/engine/graphics/index.ts:82 | 1 | 2 | 2 | 1 | 20 |
| unused exported type `ShadeRender` | src/engine/graphics/shade.ts:13 | 1 | 2 | 2 | 1 | 20 |
| unused export `solve` | src/engine/index.ts:86 | 1 | 2 | 2 | 1 | 20 |
| unused export `check` | src/engine/index.ts:87 | 1 | 2 | 2 | 1 | 20 |
| unused export `quadBounds` | src/engine/items.ts:80 | 1 | 2 | 2 | 1 | 20 |
| unused export `LOGO_ROLES` | src/engine/logo.ts:29 | 1 | 2 | 2 | 1 | 20 |
| unused export `LOGO_TARGETS` | src/engine/logo.ts:29 | 1 | 2 | 2 | 1 | 20 |
| unused exported type `LogoColour` | src/engine/logo.ts:29 | 1 | 2 | 2 | 1 | 20 |
| unused export `swissAllowed` | src/engine/parts/graphics/swiss.ts:149 | 1 | 2 | 2 | 1 | 20 |
| unused export `VAPOR_SIZE` | src/engine/parts/layout/vapor.ts:25 | 1 | 2 | 2 | 1 | 20 |
| unused export `MODULE_KINDS` | src/engine/parts/shared/tiles.ts:45 | 1 | 2 | 2 | 1 | 20 |
| unused export `BASEL_LEVELS` | src/engine/parts/type/swiss-dialects.ts:26 | 1 | 2 | 2 | 1 | 20 |
| unused export `NOW_LEVELS` | src/engine/parts/type/swiss-dialects.ts:26 | 1 | 2 | 2 | 1 | 20 |
| unused export `PROGRAMME_LEVELS` | src/engine/parts/type/swiss-dialects.ts:26 | 1 | 2 | 2 | 1 | 20 |
| unused export `isData` | src/engine/spec.ts:157 | 1 | 2 | 2 | 1 | 20 |
| unused export `SPEC_V` | src/engine/spec.ts:25 | 1 | 2 | 2 | 1 | 20 |
| unused export `treatKey` | src/engine/treat.ts:49 | 1 | 2 | 2 | 1 | 20 |
| unused export `FILE_HOST` | src/fontcss.ts:10 | 1 | 2 | 2 | 1 | 20 |
| duplicate block (copy of tests/construct.test.ts:85-96) | tests/heavy.test.ts:88-99 | 12 | 2 | 4 | 3 | 18 |
| duplicate block (copy of src/engine/paint.ts:233-241) | src/engine/paint.ts:341-352 | 11 | 2 | 4 | 3 | 18 |
| duplicate block (copy of src/app/App.tsx:507-519) | src/app/App.tsx:532-541 | 10 | 2 | 4 | 3 | 18 |
| duplicate block (copy of src/logos.ts:12-20) | src/photos.ts:33-43 | 10 | 2 | 4 | 3 | 18 |
| duplicate block (copy of src/engine/photo.ts:272-282) | tests/bauhaus.test.ts:68-77 | 10 | 2 | 4 | 3 | 18 |
| duplicate block (copy of tests/dialects.test.ts:515-524) | tests/layers.test.ts:371-380 | 10 | 2 | 4 | 3 | 18 |
| duplicate block (copy of tools/bauhaus_sheet.py:109-120) | tools/tiles_sheet.py:101-112 | 10 | 2 | 4 | 3 | 18 |
| duplicate block (copy of src/engine/parts/graphics/swiss-dialects.ts:79-85) | src/engine/parts/graphics/swiss.ts:82-91 | 9 | 2 | 4 | 3 | 18 |
| duplicate block (copy of tests/dialects.test.ts:524-530) | tests/layers.test.ts:381-389 | 9 | 2 | 4 | 3 | 18 |
| duplicate block (copy of tests/photo.test.ts:20-29) | tests/treat.test.ts:28-37 | 9 | 2 | 4 | 3 | 18 |
| duplicate block (copy of tools/fontsource.py:151-159) | tools/fontsource.py:221-229 | 9 | 2 | 4 | 3 | 18 |
| duplicate block (copy of tools/bauhaus_sheet.py:27-37) | tools/tiles_sheet.py:25-35 | 9 | 2 | 4 | 3 | 18 |
| duplicate block (copy of tools/appcheck.py:1118-1126) | tools/tilescheck.py:216-224 | 9 | 2 | 4 | 3 | 18 |
| duplicate block (copy of src/engine/export.ts:230-238) | src/engine/export.ts:326-333 | 8 | 2 | 4 | 3 | 18 |
| duplicate block (copy of src/engine/paint.ts:97-102) | src/engine/paint.ts:245-252 | 8 | 2 | 4 | 3 | 18 |
| duplicate block (copy of tests/construct.test.ts:41-49) | tests/heavy.test.ts:47-54 | 8 | 2 | 4 | 3 | 18 |
| duplicate block (copy of tests/dialects.test.ts:61-68) | tests/zurich.test.ts:247-254 | 8 | 2 | 4 | 3 | 18 |
| duplicate block (copy of tests/dialects.test.ts:62-69) | tests/zurich.test.ts:248-255 | 8 | 2 | 4 | 3 | 18 |
| duplicate block (copy of tools/sheet.py:23-30) | tools/sheet.py:291-298 | 8 | 2 | 4 | 3 | 18 |
| duplicate block (copy of src/engine/parts/type/pomo.ts:74-81) | src/engine/parts/type/swiss.ts:176-182 | 7 | 2 | 4 | 3 | 18 |
| duplicate block (copy of tests/construct.test.ts:76-83) | tests/heavy.test.ts:80-86 | 7 | 2 | 4 | 3 | 18 |
| duplicate block (copy of tests/pomo.test.ts:251-257) | tests/pomo.test.ts:275-281 | 7 | 2 | 4 | 3 | 18 |
| duplicate block (copy of tests/dialects.test.ts:108-115) | tests/rawneo.test.ts:102-109 | 7 | 2 | 4 | 3 | 18 |
| duplicate block (copy of tests/dialects.test.ts:116-122) | tests/rawneo.test.ts:110-116 | 7 | 2 | 4 | 3 | 18 |
| duplicate block (copy of tools/sheet.py:176-182) | tools/sheet.py:332-338 | 7 | 2 | 4 | 3 | 18 |
| duplicate block (copy of tools/sheet.py:575-581) | tools/sheet.py:584-590 | 7 | 2 | 4 | 3 | 18 |
| duplicate block (copy of tools/bauhaus_sheet.py:88-94) | tools/tiles_sheet.py:91-97 | 7 | 2 | 4 | 3 | 18 |
| duplicate block (copy of src/engine/export.ts:203-208) | src/engine/export.ts:290-295 | 6 | 2 | 4 | 3 | 18 |
| duplicate block (copy of src/engine/parts/layout/bauhaus.ts:112-117) | src/engine/parts/layout/bauhaus.ts:129-134 | 6 | 2 | 4 | 3 | 18 |
| duplicate block (copy of src/engine/parts/layout/bauhaus.ts:392-397) | src/engine/parts/layout/brutal.ts:64-69 | 6 | 2 | 4 | 3 | 18 |
| duplicate block (copy of src/engine/parts/layout/bauhaus.ts:392-397) | src/engine/parts/layout/swiss.ts:195-201 | 6 | 2 | 4 | 3 | 18 |
| duplicate block (copy of src/engine/parts/type/pomo-copy.ts:328-333) | src/engine/parts/type/pomo-copy.ts:341-346 | 6 | 2 | 4 | 3 | 18 |
| duplicate block (copy of src/engine/parts/type/pomo-copy.ts:125-130) | src/engine/parts/type/pomo.ts:79-84 | 6 | 2 | 4 | 3 | 18 |
| duplicate block (copy of src/engine/logoload.ts:19-25) | src/engine/photoload.ts:7-13 | 6 | 2 | 4 | 3 | 18 |
| duplicate block (copy of src/engine/styles/compose.ts:53-59) | src/engine/styles/compose.ts:83-89 | 6 | 2 | 4 | 3 | 18 |
| duplicate block (copy of src/engine/treat.ts:308-313) | src/engine/treat.ts:317-322 | 6 | 2 | 4 | 3 | 18 |
| duplicate block (copy of tests/japanese.test.ts:39-44) | tests/japanese.test.ts:52-57 | 6 | 2 | 4 | 3 | 18 |
| duplicate block (copy of tests/dialects.test.ts:556-562) | tests/rawneo.test.ts:375-381 | 6 | 2 | 4 | 3 | 18 |
| duplicate block (copy of tests/dialects.test.ts:568-574) | tests/rawneo.test.ts:386-391 | 6 | 2 | 4 | 3 | 18 |
| duplicate block (copy of tests/swiss.test.ts:82-87) | tests/swiss.test.ts:144-149 | 6 | 2 | 4 | 3 | 18 |
| duplicate block (copy of tests/photo.test.ts:42-47) | tests/tiles.test.ts:335-340 | 6 | 2 | 4 | 3 | 18 |
| duplicate block (copy of tests/zurich.test.ts:185-190) | tests/zurich.test.ts:208-213 | 6 | 2 | 4 | 3 | 18 |
| duplicate block (copy of tools/fontcheck.py:252-257) | tools/fontcheck.py:307-312 | 6 | 2 | 4 | 3 | 18 |
| duplicate block (copy of tools/glitchbase.py:19-24) | tools/smoke.py:555-560 | 6 | 2 | 4 | 3 | 18 |
| duplicate block (copy of src/engine/layout.ts:306-313) | src/engine/layout.ts:369-373 | 5 | 2 | 4 | 3 | 18 |
| duplicate block (copy of src/engine/parts/graphics/swiss-dialects.ts:127-132) | src/engine/parts/graphics/swiss-dialects.ts:149-153 | 5 | 2 | 4 | 3 | 18 |
| duplicate block (copy of tests/dialects.test.ts:71-76) | tests/rawneo.test.ts:61-65 | 5 | 2 | 4 | 3 | 18 |
| duplicate block (copy of tests/dialects.test.ts:77-83) | tests/rawneo.test.ts:66-70 | 5 | 2 | 4 | 3 | 18 |
| duplicate block (copy of tools/fetch_fonts.py:139-144) | tools/fontsource.py:74-79 | 4 | 2 | 4 | 3 | 18 |
| unused variable: Local variable `before` is assigned to but never used | tools/exportcheck.py:296 | 1 | 1 | 2 | 1 | 15 |
| unused attribute 'flavor' (60% sure) | tools/fontsource.py:113 | 1 | 1 | 2 | 1 | 15 |
| unused variable 'ntl' (60% sure) | tools/smoke.py:849 | 1 | 1 | 2 | 1 | 15 |
| unused export `fileName` (drop `export` only) | src/app/App.tsx:91 | 0 | 1 | 2 | 1 | 15 |
| unused export `fit` (drop `export` only) | src/app/fit.ts:8 | 0 | 1 | 2 | 1 | 15 |
| unused exported type `Stroke` (drop `export` only) | src/app/gesture.ts:96 | 0 | 1 | 2 | 1 | 15 |
| unused export `PLACE_ICON` (drop `export` only) | src/app/optionIcon.ts:12 | 0 | 1 | 2 | 1 | 15 |
| unused export `CUT_ICON` (drop `export` only) | src/app/optionIcon.ts:14 | 0 | 1 | 2 | 1 | 15 |
| unused export `FILL_ICON` (drop `export` only) | src/app/optionIcon.ts:16 | 0 | 1 | 2 | 1 | 15 |
| unused export `moodLayout` (drop `export` only) | src/app/state.ts:12 | 0 | 1 | 2 | 1 | 15 |
| unused export `removePhotoAt` (drop `export` only) | src/app/state.ts:182 | 0 | 1 | 2 | 1 | 15 |
| unused export `PICK_OF` (drop `export` only) | src/app/state.ts:26 | 0 | 1 | 2 | 1 | 15 |
| unused exported type `RecipeElements` (drop `export` only) | src/data/moods.ts:21 | 0 | 1 | 2 | 1 | 15 |
| unused export `JP_FAMILIES` (drop `export` only) | src/data/pairings.ts:81 | 0 | 1 | 2 | 1 | 15 |
| unused export `byChroma` (drop `export` only) | src/data/palettes/library/complete.ts:27 | 0 | 1 | 2 | 1 | 15 |
| unused export `TAG_RULE` (drop `export` only) | src/data/palettes/library/complete.ts:56 | 0 | 1 | 2 | 1 | 15 |
| unused export `MOVEMENT_LISTS` (drop `export` only) | src/data/palettes/library/index.ts:36 | 0 | 1 | 2 | 1 | 15 |
| unused export `OWN_SHELF` (drop `export` only) | src/data/palettes/library/index.ts:38 | 0 | 1 | 2 | 1 | 15 |
| unused exported type `Assigned` (drop `export` only) | src/data/palettes/library/types.ts:13 | 0 | 1 | 2 | 1 | 15 |
| unused export `TRIED` (drop `export` only) | src/engine/advanced.ts:34 | 0 | 1 | 2 | 1 | 15 |
| unused export `designSig` (drop `export` only) | src/engine/advanced.ts:38 | 0 | 1 | 2 | 1 | 15 |
| unused export `changes` (drop `export` only) | src/engine/advanced.ts:48 | 0 | 1 | 2 | 1 | 15 |
| unused export `colourPicker` (drop `export` only) | src/engine/advanced.ts:96 | 0 | 1 | 2 | 1 | 15 |
| unused export `bestInk` (drop `export` only) | src/engine/colour.ts:54 | 0 | 1 | 2 | 1 | 15 |
| unused export `TYPE_CAP` (drop `export` only) | src/engine/controls.ts:212 | 0 | 1 | 2 | 1 | 15 |
| unused export `ADV_TABS` (drop `export` only) | src/engine/controls.ts:34 | 0 | 1 | 2 | 1 | 15 |
| unused export `MAX_COLOURS` (drop `export` only) | src/engine/controls.ts:383 | 0 | 1 | 2 | 1 | 15 |
| unused export `colourUse` (drop `export` only) | src/engine/controls.ts:392 | 0 | 1 | 2 | 1 | 15 |
| unused export `MORE` (drop `export` only) | src/engine/elements.ts:19 | 0 | 1 | 2 | 1 | 15 |
| unused export `turnScale` (drop `export` only) | src/engine/energy.ts:10 | 0 | 1 | 2 | 1 | 15 |
| unused export `bandFor` (drop `export` only) | src/engine/export.ts:140 | 0 | 1 | 2 | 1 | 15 |
| unused export `canvasSink` (drop `export` only) | src/engine/export.ts:186 | 0 | 1 | 2 | 1 | 15 |
| unused export `MIME` (drop `export` only) | src/engine/export.ts:32 | 0 | 1 | 2 | 1 | 15 |
| unused export `EXT` (drop `export` only) | src/engine/export.ts:33 | 0 | 1 | 2 | 1 | 15 |
| unused export `QUALITY` (drop `export` only) | src/engine/export.ts:37 | 0 | 1 | 2 | 1 | 15 |
| unused export `STRIP_BANDS` (drop `export` only) | src/engine/export.ts:45 | 0 | 1 | 2 | 1 | 15 |
| unused export `hasFailed` (drop `export` only) | src/engine/export.ts:70 | 0 | 1 | 2 | 1 | 15 |
| unused export `canMake` (drop `export` only) | src/engine/export.ts:84 | 0 | 1 | 2 | 1 | 15 |
| unused export `GRAIN` (drop `export` only) | src/engine/finish.ts:142 | 0 | 1 | 2 | 1 | 15 |
| unused export `TONER` (drop `export` only) | src/engine/finish.ts:184 | 0 | 1 | 2 | 1 | 15 |
| unused export `SAT_EDGE` (drop `export` only) | src/engine/finish.ts:190 | 0 | 1 | 2 | 1 | 15 |
| unused export `HOLD` (drop `export` only) | src/engine/finish.ts:43 | 0 | 1 | 2 | 1 | 15 |
| unused export `STAMP_EDGE` (drop `export` only) | src/engine/finish.ts:59 | 0 | 1 | 2 | 1 | 15 |
| unused export `SPREAD` (drop `export` only) | src/engine/finish.ts:61 | 0 | 1 | 2 | 1 | 15 |
| unused export `guard` (drop `export` only) | src/engine/finish.ts:856 | 0 | 1 | 2 | 1 | 15 |
| unused export `QUIET_PX` (drop `export` only) | src/engine/finish.ts:906 | 0 | 1 | 2 | 1 | 15 |
| unused export `quietMask` (drop `export` only) | src/engine/finish.ts:913 | 0 | 1 | 2 | 1 | 15 |
| unused exported type `Arc` (drop `export` only) | src/engine/graphics/arcs.ts:10 | 0 | 1 | 2 | 1 | 15 |
| unused export `burstGeom` (drop `export` only) | src/engine/graphics/burst.ts:18 | 0 | 1 | 2 | 1 | 15 |
| unused export `starPts` (drop `export` only) | src/engine/graphics/burst.ts:9 | 0 | 1 | 2 | 1 | 15 |
| unused export `cellsGeom` (drop `export` only) | src/engine/graphics/cells.ts:11 | 0 | 1 | 2 | 1 | 15 |
| unused export `CELL_FORMS` (drop `export` only) | src/engine/graphics/cells.ts:9 | 0 | 1 | 2 | 1 | 15 |
| unused export `multiply` (drop `export` only) | src/engine/graphics/construct.ts:200 | 0 | 1 | 2 | 1 | 15 |
| unused exported type `Grad` (drop `export` only) | src/engine/graphics/construct.ts:65 | 0 | 1 | 2 | 1 | 15 |
| unused exported type `Col` (drop `export` only) | src/engine/graphics/construct.ts:66 | 0 | 1 | 2 | 1 | 15 |
| unused exported type `Line` (drop `export` only) | src/engine/graphics/construct.ts:80 | 0 | 1 | 2 | 1 | 15 |
| unused export `zoomFor` (drop `export` only) | src/engine/graphics/field.ts:196 | 0 | 1 | 2 | 1 | 15 |
| unused export `MAX_ZOOM` (drop `export` only) | src/engine/graphics/field.ts:26 | 0 | 1 | 2 | 1 | 15 |
| unused export `CLOSE_LINES` (drop `export` only) | src/engine/graphics/field.ts:28 | 0 | 1 | 2 | 1 | 15 |
| unused export `DEFAULT_INTERVAL` (drop `export` only) | src/engine/graphics/field.ts:30 | 0 | 1 | 2 | 1 | 15 |
| unused export `FORM_KINDS` (drop `export` only) | src/engine/graphics/form.ts:15 | 0 | 1 | 2 | 1 | 15 |
| unused export `inForm` (drop `export` only) | src/engine/graphics/form.ts:21 | 0 | 1 | 2 | 1 | 15 |
| unused export `ggFactors` (drop `export` only) | src/engine/graphics/gradgrid.ts:16 | 0 | 1 | 2 | 1 | 15 |
| unused exported type `Elem` (drop `export` only) | src/engine/graphics/gradgrid.ts:21 | 0 | 1 | 2 | 1 | 15 |
| unused export `hazardGeom` (drop `export` only) | src/engine/graphics/hazard.ts:11 | 0 | 1 | 2 | 1 | 15 |
| unused export `HAZARD_FORMS` (drop `export` only) | src/engine/graphics/hazard.ts:9 | 0 | 1 | 2 | 1 | 15 |
| unused export `LOOP_FORMS` (drop `export` only) | src/engine/graphics/loop.ts:10 | 0 | 1 | 2 | 1 | 15 |
| unused export `moireGeom` (drop `export` only) | src/engine/graphics/moire.ts:20 | 0 | 1 | 2 | 1 | 15 |
| unused export `OP_INKS` (drop `export` only) | src/engine/graphics/overprint.ts:14 | 0 | 1 | 2 | 1 | 15 |
| unused export `OP_CANDIDATES` (drop `export` only) | src/engine/graphics/overprint.ts:19 | 0 | 1 | 2 | 1 | 15 |
| unused export `OP_MIN` (drop `export` only) | src/engine/graphics/overprint.ts:24 | 0 | 1 | 2 | 1 | 15 |
| unused export `overprintScore` (drop `export` only) | src/engine/graphics/overprint.ts:26 | 0 | 1 | 2 | 1 | 15 |
| unused export `overprintInks` (drop `export` only) | src/engine/graphics/overprint.ts:35 | 0 | 1 | 2 | 1 | 15 |
| unused export `overprintGeom` (drop `export` only) | src/engine/graphics/overprint.ts:47 | 0 | 1 | 2 | 1 | 15 |
| unused export `placeholderGeom` (drop `export` only) | src/engine/graphics/placeholder.ts:8 | 0 | 1 | 2 | 1 | 15 |
| unused export `PLOT_CURVES` (drop `export` only) | src/engine/graphics/plot.ts:10 | 0 | 1 | 2 | 1 | 15 |
| unused export `quarterGeom` (drop `export` only) | src/engine/graphics/quarter.ts:12 | 0 | 1 | 2 | 1 | 15 |
| unused export `segsOf` (drop `export` only) | src/engine/graphics/rulings.ts:14 | 0 | 1 | 2 | 1 | 15 |
| unused export `shadeShape` (drop `export` only) | src/engine/graphics/shade.ts:22 | 0 | 1 | 2 | 1 | 15 |
| unused export `shadeGeom` (drop `export` only) | src/engine/graphics/shade.ts:41 | 0 | 1 | 2 | 1 | 15 |
| unused export `isR5Topo` (drop `export` only) | src/engine/graphics/topo.ts:179 | 0 | 1 | 2 | 1 | 15 |
| unused export `LAYER_TINTS` (drop `export` only) | src/engine/graphics/topo.ts:22 | 0 | 1 | 2 | 1 | 15 |
| unused export `dashes` (drop `export` only) | src/engine/graphics/topo.ts:39 | 0 | 1 | 2 | 1 | 15 |
| unused export `triGeom` (drop `export` only) | src/engine/graphics/tri.ts:11 | 0 | 1 | 2 | 1 | 15 |
| unused export `TRIO_FORMS` (drop `export` only) | src/engine/graphics/trio.ts:14 | 0 | 1 | 2 | 1 | 15 |
| unused exported type `TrioForm` (drop `export` only) | src/engine/graphics/trio.ts:15 | 0 | 1 | 2 | 1 | 15 |
| unused export `TRIO_KEY` (drop `export` only) | src/engine/graphics/trio.ts:17 | 0 | 1 | 2 | 1 | 15 |
| unused exported type `Draw` (drop `export` only) | src/engine/graphics/types.ts:6 | 0 | 1 | 2 | 1 | 15 |
| unused export `paint` (drop `export` only) | src/engine/index.ts:84 | 0 | 1 | 2 | 1 | 15 |
| unused export `paintFinished` (drop `export` only) | src/engine/index.ts:85 | 0 | 1 | 2 | 1 | 15 |
| unused export `layout` (drop `export` only) | src/engine/index.ts:86 | 0 | 1 | 2 | 1 | 15 |
| unused export `FORMATS` (drop `export` only) | src/engine/index.ts:88 | 0 | 1 | 2 | 1 | 15 |
| unused export `cropFailures` (drop `export` only) | src/engine/invariants.ts:101 | 0 | 1 | 2 | 1 | 15 |
| unused export `HALO_MIN` (drop `export` only) | src/engine/invariants.ts:30 | 0 | 1 | 2 | 1 | 15 |
| unused export `CROP_LIMITS` (drop `export` only) | src/engine/invariants.ts:92 | 0 | 1 | 2 | 1 | 15 |
| unused export `cropWaived` (drop `export` only) | src/engine/invariants.ts:94 | 0 | 1 | 2 | 1 | 15 |
| unused export `apply` (drop `export` only) | src/engine/items.ts:81 | 0 | 1 | 2 | 1 | 15 |
| unused export `PHRASE_MAX` (drop `export` only) | src/engine/japanese.ts:127 | 0 | 1 | 2 | 1 | 15 |
| unused export `PHRASE_PART` (drop `export` only) | src/engine/japanese.ts:128 | 0 | 1 | 2 | 1 | 15 |
| unused export `isJpCode` (drop `export` only) | src/engine/japanese.ts:17 | 0 | 1 | 2 | 1 | 15 |
| unused export `VERTICAL_FORMS` (drop `export` only) | src/engine/japanese.ts:174 | 0 | 1 | 2 | 1 | 15 |
| unused export `flaggedOf` (drop `export` only) | src/engine/layout.ts:178 | 0 | 1 | 2 | 1 | 15 |
| unused export `CANDIDATES` (drop `export` only) | src/engine/layout.ts:28 | 0 | 1 | 2 | 1 | 15 |
| unused export `specJp` (drop `export` only) | src/engine/layout.ts:70 | 0 | 1 | 2 | 1 | 15 |
| unused export `withDraws` (drop `export` only) | src/engine/layout.ts:84 | 0 | 1 | 2 | 1 | 15 |
| unused export `PNG_MAX_FLAT` (drop `export` only) | src/engine/logo.ts:39 | 0 | 1 | 2 | 1 | 15 |
| unused export `modeOf` (drop `export` only) | src/engine/logo.ts:77 | 0 | 1 | 2 | 1 | 15 |
| unused export `targetHex` (drop `export` only) | src/engine/logo.ts:85 | 0 | 1 | 2 | 1 | 15 |
| unused export `tintedPng` (drop `export` only) | src/engine/logodraw.ts:112 | 0 | 1 | 2 | 1 | 15 |
| unused export `drawSvg` (drop `export` only) | src/engine/logodraw.ts:39 | 0 | 1 | 2 | 1 | 15 |
| unused export `LOGO_EDGE` (drop `export` only) | src/engine/logoload.ts:13 | 0 | 1 | 2 | 1 | 15 |
| unused export `LOGO_MAX_BYTES` (drop `export` only) | src/engine/logoload.ts:15 | 0 | 1 | 2 | 1 | 15 |
| unused export `LOGO_ROLES` (drop `export` only) | src/engine/logospec.ts:4 | 0 | 1 | 2 | 1 | 15 |
| unused export `LOGO_TARGETS` (drop `export` only) | src/engine/logospec.ts:6 | 0 | 1 | 2 | 1 | 15 |
| unused exported type `LogoColour` (drop `export` only) | src/engine/logospec.ts:8 | 0 | 1 | 2 | 1 | 15 |
| unused export `labelBoxOf` (drop `export` only) | src/engine/marks.ts:212 | 0 | 1 | 2 | 1 | 15 |
| unused export `MARK_KINDS` (drop `export` only) | src/engine/marks.ts:23 | 0 | 1 | 2 | 1 | 15 |
| unused export `markOffKey` (drop `export` only) | src/engine/marks.ts:37 | 0 | 1 | 2 | 1 | 15 |
| unused export `marksAllowed` (drop `export` only) | src/engine/marks.ts:39 | 0 | 1 | 2 | 1 | 15 |
| unused export `carryPalette` (drop `export` only) | src/engine/mood.ts:138 | 0 | 1 | 2 | 1 | 15 |
| unused export `OFFERS` (drop `export` only) | src/engine/mood.ts:23 | 0 | 1 | 2 | 1 | 15 |
| unused export `graphicsOf` (drop `export` only) | src/engine/mood.ts:29 | 0 | 1 | 2 | 1 | 15 |
| unused export `elementsFor` (drop `export` only) | src/engine/mood.ts:36 | 0 | 1 | 2 | 1 | 15 |
| unused export `OUTLINE_MITER` (drop `export` only) | src/engine/paint.ts:188 | 0 | 1 | 2 | 1 | 15 |
| unused export `formRole` (drop `export` only) | src/engine/parts/graphics/bauhaus.ts:27 | 0 | 1 | 2 | 1 | 15 |
| unused export `formColours` (drop `export` only) | src/engine/parts/graphics/bauhaus.ts:29 | 0 | 1 | 2 | 1 | 15 |
| unused export `NEUE_CUT` (drop `export` only) | src/engine/parts/graphics/bauhaus.ts:45 | 0 | 1 | 2 | 1 | 15 |
| unused export `neoColours` (drop `export` only) | src/engine/parts/graphics/brutal-dialects.ts:81 | 0 | 1 | 2 | 1 | 15 |
| unused export `BRUTAL_GRAPHICS_R8` (drop `export` only) | src/engine/parts/graphics/brutal.ts:25 | 0 | 1 | 2 | 1 | 15 |
| unused export `BRUTAL_GRAPHICS_R22` (drop `export` only) | src/engine/parts/graphics/brutal.ts:27 | 0 | 1 | 2 | 1 | 15 |
| unused export `BRUTAL_GRAPHICS_R26` (drop `export` only) | src/engine/parts/graphics/brutal.ts:29 | 0 | 1 | 2 | 1 | 15 |
| unused export `BRUTAL_RANGES` (drop `export` only) | src/engine/parts/graphics/brutal.ts:37 | 0 | 1 | 2 | 1 | 15 |
| unused export `coloursOn` (drop `export` only) | src/engine/parts/graphics/brutal.ts:90 | 0 | 1 | 2 | 1 | 15 |
| unused exported type `BrutalCut` (drop `export` only) | src/engine/parts/graphics/brutal.ts:96 | 0 | 1 | 2 | 1 | 15 |
| unused export `glyphChar` (drop `export` only) | src/engine/parts/graphics/swiss-dialects.ts:173 | 0 | 1 | 2 | 1 | 15 |
| unused exported type `Series` (drop `export` only) | src/engine/parts/graphics/swiss-dialects.ts:185 | 0 | 1 | 2 | 1 | 15 |
| unused export `seriesDraw` (drop `export` only) | src/engine/parts/graphics/swiss-dialects.ts:186 | 0 | 1 | 2 | 1 | 15 |
| unused export `cellTerm` (drop `export` only) | src/engine/parts/graphics/swiss-dialects.ts:201 | 0 | 1 | 2 | 1 | 15 |
| unused export `GLYPH_FACES` (drop `export` only) | src/engine/parts/graphics/swiss-dialects.ts:316 | 0 | 1 | 2 | 1 | 15 |
| unused export `anchored` (drop `export` only) | src/engine/parts/graphics/swiss-dialects.ts:316 | 0 | 1 | 2 | 1 | 15 |
| unused export `area` (drop `export` only) | src/engine/parts/graphics/swiss-dialects.ts:316 | 0 | 1 | 2 | 1 | 15 |
| unused export `BASEL_RENDERS` (drop `export` only) | src/engine/parts/graphics/swiss-dialects.ts:37 | 0 | 1 | 2 | 1 | 15 |
| unused export `NOW_RENDERS` (drop `export` only) | src/engine/parts/graphics/swiss-dialects.ts:39 | 0 | 1 | 2 | 1 | 15 |
| unused export `BASEL_CUT` (drop `export` only) | src/engine/parts/graphics/swiss-dialects.ts:41 | 0 | 1 | 2 | 1 | 15 |
| unused export `NOW_BLEND` (drop `export` only) | src/engine/parts/graphics/swiss-dialects.ts:43 | 0 | 1 | 2 | 1 | 15 |
| unused export `baselParams` (drop `export` only) | src/engine/parts/graphics/swiss-dialects.ts:50 | 0 | 1 | 2 | 1 | 15 |
| unused export `nowParams` (drop `export` only) | src/engine/parts/graphics/swiss-dialects.ts:51 | 0 | 1 | 2 | 1 | 15 |
| unused export `figureOnMap` (drop `export` only) | src/engine/parts/graphics/swiss.ts:107 | 0 | 1 | 2 | 1 | 15 |
| unused exported type `Cut` (drop `export` only) | src/engine/parts/graphics/swiss.ts:121 | 0 | 1 | 2 | 1 | 15 |
| unused export `FIELD_SALT` (drop `export` only) | src/engine/parts/graphics/swiss.ts:311 | 0 | 1 | 2 | 1 | 15 |
| unused export `SWISS_DIALECT_GRAPHICS` (drop `export` only) | src/engine/parts/graphics/swiss.ts:314 | 0 | 1 | 2 | 1 | 15 |
| unused export `SWISS_GRAPHICS_R5` (drop `export` only) | src/engine/parts/graphics/swiss.ts:36 | 0 | 1 | 2 | 1 | 15 |
| unused export `SWISS_GRAPHICS_R22` (drop `export` only) | src/engine/parts/graphics/swiss.ts:38 | 0 | 1 | 2 | 1 | 15 |
| unused export `SWISS_GRAPHICS_R23` (drop `export` only) | src/engine/parts/graphics/swiss.ts:40 | 0 | 1 | 2 | 1 | 15 |
| unused export `SWISS_GRAPHICS_R24` (drop `export` only) | src/engine/parts/graphics/swiss.ts:42 | 0 | 1 | 2 | 1 | 15 |
| unused export `TOPO_WEIGHT` (drop `export` only) | src/engine/parts/graphics/swiss.ts:49 | 0 | 1 | 2 | 1 | 15 |
| unused export `SWISS_RANGES` (drop `export` only) | src/engine/parts/graphics/swiss.ts:71 | 0 | 1 | 2 | 1 | 15 |
| unused export `freeOf` (drop `export` only) | src/engine/parts/graphics/swiss.ts:91 | 0 | 1 | 2 | 1 | 15 |
| unused export `TILES_TREATMENTS` (drop `export` only) | src/engine/parts/graphics/tiles.ts:28 | 0 | 1 | 2 | 1 | 15 |
| unused export `TILES_TOPO` (drop `export` only) | src/engine/parts/graphics/tiles.ts:30 | 0 | 1 | 2 | 1 | 15 |
| unused export `SKY_OBJECTS` (drop `export` only) | src/engine/parts/graphics/vapor.ts:27 | 0 | 1 | 2 | 1 | 15 |
| unused export `FLOORS` (drop `export` only) | src/engine/parts/graphics/vapor.ts:28 | 0 | 1 | 2 | 1 | 15 |
| unused export `VAPOR_CUTS` (drop `export` only) | src/engine/parts/graphics/vapor.ts:41 | 0 | 1 | 2 | 1 | 15 |
| unused export `bauhausDialectControl` (drop `export` only) | src/engine/parts/layout/bauhaus.ts:388 | 0 | 1 | 2 | 1 | 15 |
| unused export `BRUTAL_DIALECTS` (drop `export` only) | src/engine/parts/layout/brutal.ts:33 | 0 | 1 | 2 | 1 | 15 |
| unused export `NEO_LAYOUTS` (drop `export` only) | src/engine/parts/layout/brutal.ts:33 | 0 | 1 | 2 | 1 | 15 |
| unused export `RAW_LAYOUTS` (drop `export` only) | src/engine/parts/layout/brutal.ts:33 | 0 | 1 | 2 | 1 | 15 |
| unused export `brutalDialectControl` (drop `export` only) | src/engine/parts/layout/brutal.ts:59 | 0 | 1 | 2 | 1 | 15 |
| unused export `BRUTAL_MARGIN` (drop `export` only) | src/engine/parts/layout/brutal.ts:78 | 0 | 1 | 2 | 1 | 15 |
| unused export `CROP_END_MAX` (drop `export` only) | src/engine/parts/layout/brutal.ts:80 | 0 | 1 | 2 | 1 | 15 |
| unused export `CROP_SIDE_MAX` (drop `export` only) | src/engine/parts/layout/brutal.ts:80 | 0 | 1 | 2 | 1 | 15 |
| unused export `CROP_SIDES` (drop `export` only) | src/engine/parts/layout/brutal.ts:81 | 0 | 1 | 2 | 1 | 15 |
| unused export `CROP_BY` (drop `export` only) | src/engine/parts/layout/brutal.ts:84 | 0 | 1 | 2 | 1 | 15 |
| unused export `POMO_LAYOUTS` (drop `export` only) | src/engine/parts/layout/pomo.ts:25 | 0 | 1 | 2 | 1 | 15 |
| unused export `askedDialect` (drop `export` only) | src/engine/parts/layout/pomo.ts:40 | 0 | 1 | 2 | 1 | 15 |
| unused export `counterGeom` (drop `export` only) | src/engine/parts/layout/swiss-dialects.ts:178 | 0 | 1 | 2 | 1 | 15 |
| unused export `BASEL_LAYOUTS` (drop `export` only) | src/engine/parts/layout/swiss-dialects.ts:33 | 0 | 1 | 2 | 1 | 15 |
| unused export `NOW_LAYOUTS` (drop `export` only) | src/engine/parts/layout/swiss-dialects.ts:33 | 0 | 1 | 2 | 1 | 15 |
| unused export `PROGRAMME_LAYOUTS` (drop `export` only) | src/engine/parts/layout/swiss-dialects.ts:33 | 0 | 1 | 2 | 1 | 15 |
| unused export `edgeNeed` (drop `export` only) | src/engine/parts/layout/swiss-dialects.ts:582 | 0 | 1 | 2 | 1 | 15 |
| unused export `rectsMeet` (drop `export` only) | src/engine/parts/layout/swiss-dialects.ts:612 | 0 | 1 | 2 | 1 | 15 |
| unused export `diagonalCut` (drop `export` only) | src/engine/parts/layout/swiss.ts:122 | 0 | 1 | 2 | 1 | 15 |
| unused export `centreOf` (drop `export` only) | src/engine/parts/layout/swiss.ts:149 | 0 | 1 | 2 | 1 | 15 |
| unused export `dialectControl` (drop `export` only) | src/engine/parts/layout/swiss.ts:190 | 0 | 1 | 2 | 1 | 15 |
| unused export `SWISS_LAYOUTS_R5` (drop `export` only) | src/engine/parts/layout/swiss.ts:29 | 0 | 1 | 2 | 1 | 15 |
| unused export `SWISS_DIALECTS` (drop `export` only) | src/engine/parts/layout/swiss.ts:35 | 0 | 1 | 2 | 1 | 15 |
| unused export `DIALECT_ODDS` (drop `export` only) | src/engine/parts/layout/swiss.ts:41 | 0 | 1 | 2 | 1 | 15 |
| unused export `DIALECT_SALT` (drop `export` only) | src/engine/parts/layout/swiss.ts:46 | 0 | 1 | 2 | 1 | 15 |
| unused export `CONSTRUCTS` (drop `export` only) | src/engine/parts/layout/swiss.ts:71 | 0 | 1 | 2 | 1 | 15 |
| unused export `SWISS_SHARE` (drop `export` only) | src/engine/parts/layout/swiss.ts:97 | 0 | 1 | 2 | 1 | 15 |
| unused export `moduleControls` (drop `export` only) | src/engine/parts/layout/tiles.ts:20 | 0 | 1 | 2 | 1 | 15 |
| unused export `HORIZON_AT` (drop `export` only) | src/engine/parts/layout/vapor.ts:30 | 0 | 1 | 2 | 1 | 15 |
| unused export `BH_DIALECT_ODDS` (drop `export` only) | src/engine/parts/shared/bauhaus.ts:12 | 0 | 1 | 2 | 1 | 15 |
| unused export `BH_DIALECT_SALT` (drop `export` only) | src/engine/parts/shared/bauhaus.ts:13 | 0 | 1 | 2 | 1 | 15 |
| unused export `NEO_LINE` (drop `export` only) | src/engine/parts/shared/brutal-dialects.ts:38 | 0 | 1 | 2 | 1 | 15 |
| unused export `lineFrom` (drop `export` only) | src/engine/parts/shared/layers.ts:102 | 0 | 1 | 2 | 1 | 15 |
| unused export `SLOT_LEVELS` (drop `export` only) | src/engine/parts/shared/layers.ts:109 | 0 | 1 | 2 | 1 | 15 |
| unused export `setsOf` (drop `export` only) | src/engine/parts/shared/layers.ts:111 | 0 | 1 | 2 | 1 | 15 |
| unused export `plateOf` (drop `export` only) | src/engine/parts/shared/layers.ts:39 | 0 | 1 | 2 | 1 | 15 |
| unused export `inkOnPlate` (drop `export` only) | src/engine/parts/shared/layers.ts:41 | 0 | 1 | 2 | 1 | 15 |
| unused export `modulesOf` (drop `export` only) | src/engine/parts/shared/tiles.ts:102 | 0 | 1 | 2 | 1 | 15 |
| unused exported type `Cell` (drop `export` only) | src/engine/parts/shared/tiles.ts:115 | 0 | 1 | 2 | 1 | 15 |
| unused export `cellRect` (drop `export` only) | src/engine/parts/shared/tiles.ts:125 | 0 | 1 | 2 | 1 | 15 |
| unused export `padOf` (drop `export` only) | src/engine/parts/shared/tiles.ts:131 | 0 | 1 | 2 | 1 | 15 |
| unused export `innerOf` (drop `export` only) | src/engine/parts/shared/tiles.ts:134 | 0 | 1 | 2 | 1 | 15 |
| unused export `cutTo` (drop `export` only) | src/engine/parts/shared/tiles.ts:147 | 0 | 1 | 2 | 1 | 15 |
| unused export `largest` (drop `export` only) | src/engine/parts/shared/tiles.ts:173 | 0 | 1 | 2 | 1 | 15 |
| unused export `MARK_STRIP` (drop `export` only) | src/engine/parts/shared/tiles.ts:25 | 0 | 1 | 2 | 1 | 15 |
| unused export `adjacent` (drop `export` only) | src/engine/parts/shared/tiles.ts:267 | 0 | 1 | 2 | 1 | 15 |
| unused export `TITLE_NEED` (drop `export` only) | src/engine/parts/shared/tiles.ts:29 | 0 | 1 | 2 | 1 | 15 |
| unused export `fits` (drop `export` only) | src/engine/parts/shared/tiles.ts:293 | 0 | 1 | 2 | 1 | 15 |
| unused export `TITLE2_NEED` (drop `export` only) | src/engine/parts/shared/tiles.ts:31 | 0 | 1 | 2 | 1 | 15 |
| unused export `KEY_SIZE` (drop `export` only) | src/engine/parts/shared/tiles.ts:37 | 0 | 1 | 2 | 1 | 15 |
| unused export `bandsTiling` (drop `export` only) | src/engine/parts/shared/tiles.ts:427 | 0 | 1 | 2 | 1 | 15 |
| unused exported type `ModuleKind` (drop `export` only) | src/engine/parts/shared/tiles.ts:44 | 0 | 1 | 2 | 1 | 15 |
| unused export `assign` (drop `export` only) | src/engine/parts/shared/tiles.ts:447 | 0 | 1 | 2 | 1 | 15 |
| unused export `TEXT_KINDS` (drop `export` only) | src/engine/parts/shared/tiles.ts:46 | 0 | 1 | 2 | 1 | 15 |
| unused export `paletteOfForm` (drop `export` only) | src/engine/parts/shared/tiles.ts:479 | 0 | 1 | 2 | 1 | 15 |
| unused exported type `Mod` (drop `export` only) | src/engine/parts/shared/tiles.ts:48 | 0 | 1 | 2 | 1 | 15 |
| unused export `servesTiles` (drop `export` only) | src/engine/parts/shared/tiles.ts:483 | 0 | 1 | 2 | 1 | 15 |
| unused export `fieldIndex` (drop `export` only) | src/engine/parts/shared/tiles.ts:494 | 0 | 1 | 2 | 1 | 15 |
| unused export `textModules` (drop `export` only) | src/engine/parts/shared/tiles.ts:51 | 0 | 1 | 2 | 1 | 15 |
| unused export `MODULES_MAX` (drop `export` only) | src/engine/parts/shared/tiles.ts:61 | 0 | 1 | 2 | 1 | 15 |
| unused export `MODULES_MIN` (drop `export` only) | src/engine/parts/shared/tiles.ts:61 | 0 | 1 | 2 | 1 | 15 |
| unused export `moduleCounts` (drop `export` only) | src/engine/parts/shared/tiles.ts:70 | 0 | 1 | 2 | 1 | 15 |
| unused export `VERTICAL_SALT` (drop `export` only) | src/engine/parts/shared/vertical.ts:12 | 0 | 1 | 2 | 1 | 15 |
| unused export `VERTICAL_SHARE` (drop `export` only) | src/engine/parts/shared/vertical.ts:14 | 0 | 1 | 2 | 1 | 15 |
| unused export `ACROSS_FROM` (drop `export` only) | src/engine/parts/shared/vertical.ts:20 | 0 | 1 | 2 | 1 | 15 |
| unused export `jpTitle` (drop `export` only) | src/engine/parts/shared/vertical.ts:25 | 0 | 1 | 2 | 1 | 15 |
| unused export `mayVertical` (drop `export` only) | src/engine/parts/shared/vertical.ts:41 | 0 | 1 | 2 | 1 | 15 |
| unused export `verticalControls` (drop `export` only) | src/engine/parts/shared/vertical.ts:62 | 0 | 1 | 2 | 1 | 15 |
| unused export `BH_MIN` (drop `export` only) | src/engine/parts/type/bauhaus.ts:23 | 0 | 1 | 2 | 1 | 15 |
| unused export `CASE_SALT_BH` (drop `export` only) | src/engine/parts/type/bauhaus.ts:30 | 0 | 1 | 2 | 1 | 15 |
| unused export `bhCase` (drop `export` only) | src/engine/parts/type/bauhaus.ts:36 | 0 | 1 | 2 | 1 | 15 |
| unused export `BH_LEVELS` (drop `export` only) | src/engine/parts/type/bauhaus.ts:46 | 0 | 1 | 2 | 1 | 15 |
| unused export `NEUE_LEVELS` (drop `export` only) | src/engine/parts/type/bauhaus.ts:54 | 0 | 1 | 2 | 1 | 15 |
| unused export `RAW_TITLE_MIN` (drop `export` only) | src/engine/parts/type/brutal-dialects.ts:33 | 0 | 1 | 2 | 1 | 15 |
| unused export `rawCase` (drop `export` only) | src/engine/parts/type/brutal-dialects.ts:35 | 0 | 1 | 2 | 1 | 15 |
| unused export `BRUTAL_LEVELS` (drop `export` only) | src/engine/parts/type/brutal.ts:27 | 0 | 1 | 2 | 1 | 15 |
| unused export `LINE_FILLS` (drop `export` only) | src/engine/parts/type/brutal.ts:38 | 0 | 1 | 2 | 1 | 15 |
| unused export `STROKE_MAX` (drop `export` only) | src/engine/parts/type/brutal.ts:87 | 0 | 1 | 2 | 1 | 15 |
| unused export `evenStroke` (drop `export` only) | src/engine/parts/type/brutal.ts:94 | 0 | 1 | 2 | 1 | 15 |
| unused export `COVER` (drop `export` only) | src/engine/parts/type/pomo-copy.ts:38 | 0 | 1 | 2 | 1 | 15 |
| unused export `POMO_TRACK` (drop `export` only) | src/engine/parts/type/pomo.ts:26 | 0 | 1 | 2 | 1 | 15 |
| unused export `POMO_LEVELS` (drop `export` only) | src/engine/parts/type/pomo.ts:29 | 0 | 1 | 2 | 1 | 15 |
| unused export `COPY_LEVELS` (drop `export` only) | src/engine/parts/type/pomo.ts:38 | 0 | 1 | 2 | 1 | 15 |
| unused export `PROGRAMME_SIZE` (drop `export` only) | src/engine/parts/type/swiss-dialects.ts:29 | 0 | 1 | 2 | 1 | 15 |
| unused export `BASEL_SIZE` (drop `export` only) | src/engine/parts/type/swiss-dialects.ts:31 | 0 | 1 | 2 | 1 | 15 |
| unused export `NOW_SIZE` (drop `export` only) | src/engine/parts/type/swiss-dialects.ts:33 | 0 | 1 | 2 | 1 | 15 |
| unused export `NOW_TRACK` (drop `export` only) | src/engine/parts/type/swiss-dialects.ts:35 | 0 | 1 | 2 | 1 | 15 |
| unused export `NOW_CASE_SALT` (drop `export` only) | src/engine/parts/type/swiss-dialects.ts:37 | 0 | 1 | 2 | 1 | 15 |
| unused export `widthFaces` (drop `export` only) | src/engine/parts/type/swiss-dialects.ts:54 | 0 | 1 | 2 | 1 | 15 |
| unused export `PROGRAMME_INDEX_TRACK` (drop `export` only) | src/engine/parts/type/swiss-dialects.ts:69 | 0 | 1 | 2 | 1 | 15 |
| unused export `SWISS_LEVELS` (drop `export` only) | src/engine/parts/type/swiss.ts:33 | 0 | 1 | 2 | 1 | 15 |
| unused export `arrowRects` (drop `export` only) | src/engine/parts/type/swiss.ts:345 | 0 | 1 | 2 | 1 | 15 |
| unused export `fitAlt` (drop `export` only) | src/engine/parts/type/swiss.ts:363 | 0 | 1 | 2 | 1 | 15 |
| unused export `titleCase` (drop `export` only) | src/engine/parts/type/swiss.ts:44 | 0 | 1 | 2 | 1 | 15 |
| unused export `CASE_SALT` (drop `export` only) | src/engine/parts/type/swiss.ts:46 | 0 | 1 | 2 | 1 | 15 |
| unused export `LOWER_SHARE` (drop `export` only) | src/engine/parts/type/swiss.ts:48 | 0 | 1 | 2 | 1 | 15 |
| unused export `SWISS_TRACK` (drop `export` only) | src/engine/parts/type/swiss.ts:68 | 0 | 1 | 2 | 1 | 15 |
| unused export `weightControl` (drop `export` only) | src/engine/parts/type/swiss.ts:77 | 0 | 1 | 2 | 1 | 15 |
| unused export `TILES_LEVELS` (drop `export` only) | src/engine/parts/type/tiles.ts:26 | 0 | 1 | 2 | 1 | 15 |
| unused export `VAPOR_TRACK` (drop `export` only) | src/engine/parts/type/vapor.ts:27 | 0 | 1 | 2 | 1 | 15 |
| unused export `VAPOR_LEVELS` (drop `export` only) | src/engine/parts/type/vapor.ts:29 | 0 | 1 | 2 | 1 | 15 |
| unused exported type `PickFor` (drop `export` only) | src/engine/parts/types.ts:219 | 0 | 1 | 2 | 1 | 15 |
| unused exported type `Boxes` (drop `export` only) | src/engine/parts/types.ts:64 | 0 | 1 | 2 | 1 | 15 |
| unused export `GROUND_OVER` (drop `export` only) | src/engine/photo.ts:224 | 0 | 1 | 2 | 1 | 15 |
| unused export `SCALE_MAX` (drop `export` only) | src/engine/photo.ts:63 | 0 | 1 | 2 | 1 | 15 |
| unused export `SCALE_MIN` (drop `export` only) | src/engine/photo.ts:63 | 0 | 1 | 2 | 1 | 15 |
| unused export `LONG_EDGE` (drop `export` only) | src/engine/photo.ts:65 | 0 | 1 | 2 | 1 | 15 |
| unused export `GRID_CELL` (drop `export` only) | src/engine/photo.ts:67 | 0 | 1 | 2 | 1 | 15 |
| unused export `GRID_EDGE` (drop `export` only) | src/engine/photo.ts:67 | 0 | 1 | 2 | 1 | 15 |
| unused export `MEASURE_MARGIN` (drop `export` only) | src/engine/photo.ts:69 | 0 | 1 | 2 | 1 | 15 |
| unused export `forgetPhoto` (drop `export` only) | src/engine/photo.ts:82 | 0 | 1 | 2 | 1 | 15 |
| unused export `thumbRect` (drop `export` only) | src/engine/photothumb.ts:11 | 0 | 1 | 2 | 1 | 15 |
| unused export `MARKER` (drop `export` only) | src/engine/pixels.ts:30 | 0 | 1 | 2 | 1 | 15 |
| unused export `SPILL_TOL` (drop `export` only) | src/engine/pixels.ts:611 | 0 | 1 | 2 | 1 | 15 |
| unused export `edgeWidth` (drop `export` only) | src/engine/pixels.ts:668 | 0 | 1 | 2 | 1 | 15 |
| unused export `scanlines` (drop `export` only) | src/engine/png.ts:24 | 0 | 1 | 2 | 1 | 15 |
| unused export `ppm` (drop `export` only) | src/engine/png.ts:40 | 0 | 1 | 2 | 1 | 15 |
| unused export `tagChunks` (drop `export` only) | src/engine/png.ts:46 | 0 | 1 | 2 | 1 | 15 |
| unused export `linesOf` (drop `export` only) | src/engine/proof.ts:1017 | 0 | 1 | 2 | 1 | 15 |
| unused export `missingChars` (drop `export` only) | src/engine/proof.ts:1059 | 0 | 1 | 2 | 1 | 15 |
| unused export `tilesSig` (drop `export` only) | src/engine/proof.ts:253 | 0 | 1 | 2 | 1 | 15 |
| unused export `VARIETY_TRIES` (drop `export` only) | src/engine/proof.ts:275 | 0 | 1 | 2 | 1 | 15 |
| unused export `bareOf` (drop `export` only) | src/engine/proof.ts:474 | 0 | 1 | 2 | 1 | 15 |
| unused export `editMap` (drop `export` only) | src/engine/recolour.ts:25 | 0 | 1 | 2 | 1 | 15 |
| unused exported type `SceneTile` (drop `export` only) | src/engine/scene.ts:159 | 0 | 1 | 2 | 1 | 15 |
| unused export `DEFAULT_TEXT` (drop `export` only) | src/engine/spec.ts:155 | 0 | 1 | 2 | 1 | 15 |
| unused export `DIALECTS_OF` (drop `export` only) | src/engine/spec.ts:21 | 0 | 1 | 2 | 1 | 15 |
| unused export `FIRST_DIALECT` (drop `export` only) | src/engine/spec.ts:23 | 0 | 1 | 2 | 1 | 15 |
| unused export `colourEdits` (drop `export` only) | src/engine/spec.ts:267 | 0 | 1 | 2 | 1 | 15 |
| unused export `elementsIn` (drop `export` only) | src/engine/spec.ts:281 | 0 | 1 | 2 | 1 | 15 |
| unused export `modulesIn` (drop `export` only) | src/engine/spec.ts:44 | 0 | 1 | 2 | 1 | 15 |
| unused exported type `ColourEdits` (drop `export` only) | src/engine/spec.ts:61 | 0 | 1 | 2 | 1 | 15 |
| unused exported type `TextSlot` (drop `export` only) | src/engine/spec.ts:62 | 0 | 1 | 2 | 1 | 15 |
| unused export `place` (drop `export` only) | src/engine/styles/compose.ts:14 | 0 | 1 | 2 | 1 | 15 |
| unused export `serialize` (drop `export` only) | src/engine/svg.ts:187 | 0 | 1 | 2 | 1 | 15 |
| unused export `mul` (drop `export` only) | src/engine/svg.ts:208 | 0 | 1 | 2 | 1 | 15 |
| unused export `applyM` (drop `export` only) | src/engine/svg.ts:209 | 0 | 1 | 2 | 1 | 15 |
| unused export `parseTransform` (drop `export` only) | src/engine/svg.ts:215 | 0 | 1 | 2 | 1 | 15 |
| unused export `pathPoints` (drop `export` only) | src/engine/svg.ts:308 | 0 | 1 | 2 | 1 | 15 |
| unused exported type `Stop` (drop `export` only) | src/engine/svg.ts:342 | 0 | 1 | 2 | 1 | 15 |
| unused exported type `Clip` (drop `export` only) | src/engine/svg.ts:346 | 0 | 1 | 2 | 1 | 15 |
| unused exported type `SvgShape` (drop `export` only) | src/engine/svg.ts:347 | 0 | 1 | 2 | 1 | 15 |
| unused exported type `XNode` (drop `export` only) | src/engine/svg.ts:40 | 0 | 1 | 2 | 1 | 15 |
| unused export `SOFT_BACK` (drop `export` only) | src/engine/text.ts:7 | 0 | 1 | 2 | 1 | 15 |
| unused export `TILE` (drop `export` only) | src/engine/treat.ts:24 | 0 | 1 | 2 | 1 | 15 |
| unused export `TILE_CONTRAST` (drop `export` only) | src/engine/treat.ts:31 | 0 | 1 | 2 | 1 | 15 |
| unused export `ALL_TREATMENTS` (drop `export` only) | src/engine/treat.ts:37 | 0 | 1 | 2 | 1 | 15 |
| unused export `SMALL_KANA` (drop `export` only) | src/engine/vertical.ts:13 | 0 | 1 | 2 | 1 | 15 |
| unused export `SMALL_SHIFT` (drop `export` only) | src/engine/vertical.ts:14 | 0 | 1 | 2 | 1 | 15 |
| unused export `COL_PITCH` (drop `export` only) | src/engine/vertical.ts:18 | 0 | 1 | 2 | 1 | 15 |
| unused export `COL_GAP` (drop `export` only) | src/engine/vertical.ts:20 | 0 | 1 | 2 | 1 | 15 |
| unused export `ONE_COLUMN` (drop `export` only) | src/engine/vertical.ts:22 | 0 | 1 | 2 | 1 | 15 |
| unused export `setColumns` (drop `export` only) | src/engine/vertical.ts:65 | 0 | 1 | 2 | 1 | 15 |
| unused export `CSS_HOST` (drop `export` only) | src/fontcss.ts:9 | 0 | 1 | 2 | 1 | 15 |
| unused export `WAIT_MS` (drop `export` only) | src/fonts.ts:13 | 0 | 1 | 2 | 1 | 15 |
| unused import: `json` imported but unused | tools/exportcheck.py:6 | 1 | 1 | 1 | 1 | 10 |
| unused import: `os` imported but unused | tools/exportcheck.py:6 | 1 | 1 | 1 | 1 | 10 |
| unused import: `json` imported but unused | tools/jpcheck.py:11 | 1 | 1 | 1 | 1 | 10 |
| unused import: `io` imported but unused | tools/palettes.py:21 | 1 | 1 | 1 | 1 | 10 |
| unused import: `common.idle` imported but unused | tools/smoke.py:5 | 1 | 1 | 1 | 1 | 10 |

## Totals

- Lines of code (non-blank, TypeScript/JavaScript, Python): 46301
- Lines flagged: 380
- Duplicate blocks: 49
- Unused dependencies: 1
- Full test run: not available (no .gate/ledger.json)
- Bundle, dist js: 223958 bytes
- Bundle, dist css: 2873 bytes

## Likely false positives

Not counted above. Check each one before any deletion.

- unused file at `public/sw.js`: `.agent/gate.toml` names `sw.js`.
- unused file at `tools/palette_counts.mjs`: `.agent/gate.toml` names `palette_counts.mjs`.
- unused method 'log_message' (60% sure) at `tools/common.py:35`: its class has a base class, so the method may override one the base calls.
- unused dependency `fonttools` at `requirements.txt`: `tests/fonts.test.ts` names `fonttools`.

Files loaded by HTML, a worker or a worklet. knip got them as entry points for this run. To make that permanent, add an `entry` (not an ignore) to the knip config:

```json
{"entry": ["src/main.tsx"]}
```

- `src/main.tsx`, loaded by `index.html`

## Proposed budgets

Today's value plus 5 %, for `.agent/profile.toml`. A budget stops growth; cutting comes later.

```toml
[budget]
code_lines = 48617
# full_minutes: not proposed, no full-run time
```

## Notes

- Not counted: `docs/`, build output, vendored and minified files; lines in HTML, CSS and other languages.
- deptry: runs outside the project's environment, so it matches a package to a module by name.

## Outcome (step H3, 22 Dec 2026)

The findings above are as measured; this section says what was done with them.

- **False positive: `pillow`.** The tools import it as `PIL` (`tools/appcheck.py`, `tools/exportcheck.py`, `tools/smoke.py`). It stays.
- **False positive: `flavor`** (`tools/fontsource.py:113`): an attribute fontTools reads when it saves; `woff2` depends on it.
- **28 unused exports of priority 20: none needed by a test through the flagged export.**
  - Used by nobody, code deleted (13): `isJpFamily` (and `JP_FAMILIES`, which only it read), `FILE_KINDS`, `TOPOGRAPHY`, `BAUHAUS_OWN`, `ShadeRender`, `quadBounds`, `swissAllowed`, `VAPOR_SIZE`, `MODULE_KINDS`, `isData`, `SPEC_V`, `treatKey`, `FILE_HOST`. The Python tools keep their own copies of `TOPOGRAPHY` and `FILE_HOST`.
  - A re-export nobody imported, line deleted and the name stays where it is defined (15): `Roles`, `Tag`, `TAG_RULE`, `Range`, `LANDFORMS`, `TOPO_FAMILY`, `RENDERS`, `solve`, `check`, `LOGO_ROLES`, `LOGO_TARGETS`, `LogoColour`, `BASEL_LEVELS`, `NOW_LEVELS`, `PROGRAMME_LEVELS`. Four of them are then used only inside their own file and lose `export` there too: `TAG_RULE`, `LOGO_ROLES`, `LOGO_TARGETS`, `LogoColour`. The other eleven stay exported: code or tests import them from the defining module (tests: `LANDFORMS`, `TOPO_FAMILY`, `RENDERS`, `solve`, `check`).
  - No test lost: no test read any deleted code.
- **Priority under 20, taken:** the five unused imports of the table and the two unused locals (`before`, `ntl`) in `tools/`.
- **Priority under 20, left:** the "drop `export` only" rows (0 lines saved each, a wide diff for nothing) and the 49 duplicate blocks (merging those in `src/` changes what ships; those in the sheet tools are run by no check; those in tests would move fixtures between files for a few lines).
