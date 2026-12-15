# 영업 길드 3D · 인천 상경기 (오프닝 + 튜토리얼)

타이틀 → 진영 선택(위드/어반 지점) → 캐릭터 4명(여 2 · 남 2) 중 선택 → 꾸미기(피부톤 → 헤어 → 눈동자 → 코디 세트 → 상의 → 하의 → 신발 → 소품 → 이름)
→ 3D 프롤로그(새벽 기차 · 지점 도착) → 튜토리얼(출석 도장 · 오늘의 기록 · 첫 상담 3턴 · 계약 성공 · 길드 카드) → localStorage 저장.

- `avatar.js`: VRoid 아바타 한 명(자세·표정·시선·동작·옷장·소품). 여러 명을 한 장면에 둘 수 있다.
- `wardrobe.js`, `dress.js`: `../vrm/`과 같은 옷장·소품 모듈. 정장·세미정장·쓰리피스는 재킷 한 겹에 셔츠·조끼 V 부분을 셰이더로 칠한다.
- 실행에 필요한 three.js 0.160, @pixiv/three-vrm 3.6.1, `models/avatar-a~d.vrm`은 저장소에 넣지 않았다 (`../vrm/README.md` 참고).
  - avatar-a/b/c: VRoid 공식 AvatarSample A/B/C (npm `@v-idol/vidol-agent-sample-a/b/c`)
  - avatar-d: npm `@thewulf7/openclaw-avatarcam`의 `models/guy.vrm` (VRoid Hub 라이선스: 상업 이용·수정·재배포 허용, 표기 불필요)
