"""타워 대장간: the smithy in 타워 광장's second house, built from the fan-made smithy tile sheet.
투발 장인 runs the forge (ui/components/Forge.tsx): ores from the 지하 발굴장 become goods sold for TP."""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from mapkit import Map

smithy = Map.sheet_room('asdal/smithy', 14, 11, name='타워 대장간', door=7)
smithy.warp(7, 10, 'mauville', 6)
smithy.obj('smelter', 1, 5, '용광로다. 광석을 녹여 쇳물을 받아 낸다.')
smithy.obj('weapon_rack', 5, 1)
smithy.obj('hearth', 5, 3, '작은 화덕이다. 집게와 정을 달구는 데 쓴다.')
smithy.obj('furnace', 9, 5, '커다란 풀무 화로다. 불이 꺼진 적이 없다고 한다.')
smithy.obj('anvil', 7, 5, '모루다. 수없이 두드린 자국이 반질반질하다.')
smithy.obj('workbench', 1, 8, '작업대 위에 주문서가 쌓여 있다. 투발 장인에게 말을 걸면 볼 수 있다.')
smithy.obj('grind_bench', 8, 8, '숫돌이 달린 작업대다. 날을 세우는 곳이다.')
smithy.obj('coal', 1, 9); smithy.obj('copper_ore', 3, 9); smithy.obj('barrel', 11, 9)
smithy.npc('smith', 6, 6, 'man_5', '투발 장인', '…', story=True, face='down')
smithy.npc('cd_smithwife', 4, 6, 'woman_4', '대장장이 아내', '우리 집 양반은 하루 종일 망치질이야. 타워에 도전하는 트레이너들이 지닌 물건을 많이 주문하거든.\n\n광석은 타워 엘리베이터로 내려가는 지하 발굴장에서 캐 와. 곡괭이만 있으면 누구든 캘 수 있어.', wander=1)
smithy.save()
