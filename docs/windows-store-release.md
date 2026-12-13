# DevGround Windows 출시 가이드

출시 대상은 `expo-client`의 Expo SDK 57 앱입니다. Windows에서 코드를 편집하고 Expo EAS에서 서명된 Android와 iOS 빌드를 만듭니다. 현재 모바일 쇼케이스는 개발자가 등록한 HTTPS 게임 페이지나 웹 데모를 시스템 브라우저로 엽니다. 게임 실행 파일과 WebGL 빌드 파일 자체를 업로드하거나 호스팅하는 기능은 없습니다.

## 1. 기존 프로젝트와 스토어 계정 확인

- [Node.js](https://nodejs.org/) 22.x 최신 패치와 Git for Windows를 설치합니다. PowerShell 실행 정책에 영향을 받지 않도록 아래 명령은 npm.cmd와 npx.cmd를 사용합니다.
- 기존 Expo 프로젝트 ID는 `203e07bd-49c8-4930-9a76-77a78a35c348`입니다. 해당 프로젝트에 빌드 권한이 있는 계정을 사용합니다. 연결 오류가 나면 소유자와 권한을 먼저 확인합니다.
- 앱 이름은 DevGround입니다. Android 패키지와 iOS Bundle ID는 모두 `com.anwinmin01.expoclient`입니다. 최초 업로드 전에 각 콘솔의 등록 정보와 대조합니다. 기존 앱을 업데이트할 때는 식별자와 서명 키를 유지합니다.
- [Apple Developer Program](https://developer.apple.com/programs/), [App Store Connect](https://appstoreconnect.apple.com/), [Google Play Console](https://play.google.com/console/)에서 가입, 본인 확인, 계약과 앱 등록을 마칩니다. 비밀번호, 인증 코드, 서명 파일, 서비스 계정 키를 저장소에 넣지 않습니다.

## 2. Windows PowerShell에서 준비

변경이 main에 병합되기 전에 테스트하려면 아래 git clone 명령에 `--branch codex/devground-mobile-release`를 추가합니다. 이미 내려받았다면 작업을 보존한 뒤 `git fetch origin`, `git switch codex/devground-mobile-release` 순으로 실행합니다.

main에 병합된 후 새로 내려받을 때는 작업할 상위 폴더에서 실행합니다.

```powershell
git clone https://github.com/youminan200/gamedev-platform.git
Set-Location .\gamedev-platform\expo-client
```

이미 내려받은 경우에는 변경 사항을 먼저 보존하고 main 브랜치에서 `git pull --ff-only`를 실행한 뒤 expo-client로 이동합니다. 아래 단계에서 오류가 나오면 해당 단계에서 멈추고 메시지를 확인합니다.

```powershell
node --version
npm.cmd ci
npx.cmd tsc --noEmit
npm.cmd run store:check
npx.cmd --yes eas-cli@latest login
npx.cmd --yes eas-cli@latest project:info
```

- npm ci가 기존 로고에서 iOS용 불투명 아이콘과 Android용 전경 이미지를 생성합니다. 원본은 512px이므로 실제 스토어 제출 전 고해상도 원본으로 외관을 확인합니다.
- store:check는 링크·검색·차단 테스트와 설정, 아이콘 검사 후 Android 및 iOS 자바스크립트 번들을 내보냅니다. 서명된 설치 파일은 다음 단계에서 만듭니다.
- 기본 API는 `https://gamedev-platform.onrender.com/api`입니다. Expo의 production 환경과 로컬 .env에 EXPO_PUBLIC_API_URL이 있으면 실제 운영용 HTTPS 주소인지 확인합니다. 기기에서 localhost는 개발 PC를 가리키지 않습니다.
- 일반적인 npm run ios는 로컬 Xcode를 사용하므로 Windows에서는 아래 EAS 명령을 사용합니다.

## 3. 기기 테스트와 서명 빌드

```powershell
npm.cmd run preview:android
```

결과 APK를 Android 기기에 설치해 확인합니다. 이후 두 스토어용 빌드를 요청합니다. EAS 사용량이 차감될 수 있습니다.

```powershell
npm.cmd run store:all
```

한쪽만 빌드할 때는 `npm.cmd run store:android` 또는 `npm.cmd run store:ios`를 사용합니다. 처음에는 EAS의 대화형 서명 절차를 진행합니다. 기존 서명 키가 있다면 먼저 확인하고 새로 생성하지 않습니다. 원격 빌드 번호 자동 증가를 사용합니다. 마케팅 버전은 다음 릴리스 때 app.json의 version을 올립니다.

## 4. 업로드와 공개

| 대상 | 명령 | 업로드 후 작업 |
| --- | --- | --- |
| Android AAB | `npm.cmd run submit:android` | Google 서비스 계정 연결 후 해당 빌드 선택. internal 트랙의 draft를 검토하고 테스트 출시. 직접 올리려면 Play Console에서 AAB 선택 |
| iOS IPA | `npm.cmd run submit:ios` | Apple 인증 후 해당 빌드 선택. App Store Connect에서 처리 완료 확인 후 TestFlight로 검증 |

스토어 공개는 별도 절차입니다. 앱 설명, 실제 기기 화면, 지원 URL과 연락처, 연령 등급, 데이터 수집 항목, 심사용 계정과 접근 방법을 입력합니다. iPad 지원을 유지하므로 iPad 화면도 확인합니다. iOS는 테스트한 빌드를 버전에 연결해 심사 제출합니다. Google은 필요한 테스트와 프로덕션 권한 신청을 끝낸 뒤 정식 출시합니다. 2023년 11월 13일 이후 생성한 개인 Play 개발자 계정은 최소 12명이 14일 연속 참여하는 비공개 테스트 요건을 확인합니다.

## 5. 제출 전 점검표

저장소의 Render 설정은 자동 배포를 사용합니다. 서버 빌드 중 운영 DB 동기화에 실패해도 기존 SQLite 파일로 배포가 계속될 수 있으므로 main에 병합하기 전에 운영 데이터 백업과 복구, 배포 중 새로 발생한 쓰기 처리 방식을 확인합니다.

- [ ] API와 웹을 함께 배포하고 신규 회원 가입, 로그인, 로그아웃, 게스트 탐색, 실제 모바일 게임 링크 등록과 열기, 저장·차단 유지, 신고 접수 및 운영자 조치를 확인합니다. 신규 게임 등록은 웹과 앱 모두 로그인해야 합니다.
- [ ] iOS는 자체 로그인만 표시합니다. 기존 소셜 로그인 전용 이용자의 계정 접근 경로를 확인합니다. 대체 로그인을 추가할 때 Apple 4.8을 다시 확인합니다.
- [ ] 임시 계정으로 [계정 삭제 안내](https://gamedev-platform-expo-client.vercel.app/privacy.html#delete-account)와 프로필 탈퇴를 테스트합니다. [개인정보 처리방침](https://gamedev-platform-expo-client.vercel.app/privacy.html)에 운영자 연락처와 모든 데이터의 실제 보관·파기 기준을 반영합니다. 기존 익명 게시물, 업로드 파일, 별도 BaaS 데이터, 백업 삭제 범위는 별도 확인이 필요합니다.
- [ ] 공개 등록 전에 콘텐츠 필터와 연령 분류, 신고 대응 체계 및 게시 권한을 확인합니다. 앱 안에서 제3자 게임을 실행하도록 확장하면 Apple 4.7의 게임별 메타데이터·유니버설 링크·연령 제한·개인정보 보호 요건을 검토합니다.
- [ ] 운영 DB와 업로드 파일이 재배포 후에도 유지되는지, 백업 복구가 되는지 확인합니다. 테스트용 데이터나 타인에게 권리가 있는 스크린샷은 스토어 홍보 자료에서 제외합니다.
- [ ] Expo 설정의 암호화 수출 신고 값과 실제 사용하는 암호화 기능을 대조합니다. 스토어별 최신 SDK, 대상 API 및 심사 지침도 제출일에 재확인합니다.

## 공식 문서

[Expo 빌드](https://docs.expo.dev/build/setup/) · [Expo 스토어 제출](https://docs.expo.dev/deploy/submit-to-app-stores/) · [Apple 심사 지침](https://developer.apple.com/app-store/review/guidelines/) · [Google 테스트 요건](https://support.google.com/googleplay/android-developer/answer/14151465?hl=ko) · [Google 계정 삭제 요건](https://support.google.com/googleplay/android-developer/answer/13327111?hl=ko)
