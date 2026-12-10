# ISSUE 40 — 40대 남성 아날로그 패션 매거진

GitHub Pages 기반 한국어 매거진입니다. ChatGPT 예약 작업이 매일 기사 5건을 `data/articles.json`에 직접 반영하면 GitHub Actions가 개별 SEO 페이지와 사이트맵을 만들고 GitHub Pages에 배포합니다. Gemini API 키는 사용하지 않습니다.

## 준비 및 배포

1. `ojungin` 계정에 `issue40-magazine` 이름의 **Public** 저장소를 만듭니다.
2. 프로젝트 파일을 저장소 루트에 업로드합니다.
3. **Settings → Pages**에서 배포 방식을 **GitHub Actions**로 설정합니다.
4. `main` 브랜치에 파일이 올라오면 `Deploy ISSUE 40` workflow가 사이트를 배포합니다.
5. GitHub의 `ojungin/issue40-magazine` 저장소만 ChatGPT GitHub 커넥터에 연결합니다.
6. ChatGPT에서 `ISSUE 40 기자 Agent` 예약 작업을 만들고 매일 20:00 KST에 실행합니다.

사이트 주소: `https://ojungin.github.io/issue40-magazine/`

## 운영 방식

- 매일 ChatGPT가 웹 검색으로 근거를 확인한 기사 5건을 작성해 `data/articles.json`에 업로드합니다.
- `main`에 반영된 기사는 자동 공개됩니다. 출처, 사실, 제휴 고지, 문장 품질을 확인한 뒤 공개하려면 예약 작업을 PR 승인 방식으로 변경해야 합니다.
- ChatGPT 예약 작업이 연결된 GitHub 계정을 사용할 수 없거나 파일 갱신에 실패하면 업로드 완료로 보고하지 않습니다.
- 실제 화보 사진은 별도로 제작하기 전까지 넣지 않습니다. 현재는 레이아웃 안에 편집용 이미지 칸이 표시됩니다.

## 로컬 미리보기

`index.html`을 열어 미리 볼 수 있습니다. 기사별 HTML 및 SEO 파일을 다시 만들려면 Node.js로 `node scripts/build_site.js`를 실행합니다.

## 주소 변경

저장소 이름이나 도메인을 바꾸면 `data/articles.json`의 `baseUrl`을 함께 바꿉니다. 개인 도메인을 사용하면 `CNAME` 파일도 추가합니다.

