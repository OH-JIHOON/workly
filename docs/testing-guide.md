# 🧪 Workly 테스트 가이드

## 개요

Workly 프로젝트는 다음과 같은 테스트 환경을 갖추고 있습니다:

- **단위 테스트**: Jest + React Testing Library
- **E2E 테스트**: Playwright
- **접근성 테스트**: jest-axe + @axe-core/playwright
- **상태 관리 테스트**: Zustand 스토어 테스트

## 🛠️ 설정된 도구들

### 1. Jest + React Testing Library
- Next.js 15에 최적화된 Jest 설정
- TypeScript 지원
- DOM 테스팅을 위한 jsdom 환경
- Supabase 및 Next.js 라우터 모킹

### 2. Playwright
- 크로스 브라우저 E2E 테스트 (Chrome, Firefox, Safari)
- 모바일 뷰포트 테스트
- 스크린샷 및 비디오 캡처
- CI/CD 최적화

### 3. 접근성 테스트
- WCAG 2.1 AA 준수 검증
- 키보드 네비게이션 테스트
- 색상 대비 검증
- 스크린 리더 지원 확인

## 📋 테스트 스크립트

### 단위 테스트
```bash
# 단위 테스트 실행
npm run test

# 변경사항 감시 모드
npm run test:watch

# 커버리지 리포트 생성
npm run test:coverage

# CI 환경용 테스트
npm run test:ci
```

### E2E 테스트
```bash
# E2E 테스트 실행
npm run test:e2e

# UI 모드로 실행 (개발 중 유용)
npm run test:e2e:ui

# 브라우저 화면을 보며 실행
npm run test:e2e:headed

# 테스트 리포트 확인
npm run test:e2e:report
```

### 전체 테스트
```bash
# 모든 테스트 실행 (단위 + E2E)
npm run test:all
```

## 🏗️ 테스트 구조

### 디렉토리 구조
```
src/
├── components/
│   ├── __tests__/           # 컴포넌트 단위 테스트
│   │   ├── GoogleLoginButton.test.tsx
│   │   └── WorkspaceCard.test.tsx
│   └── ...
├── lib/
│   └── stores/
│       └── __tests__/       # Zustand 스토어 테스트
│           ├── auth.store.test.ts
│           └── workspaces.store.test.ts
└── ...

e2e/                         # E2E 테스트
├── example.spec.ts          # 기본 페이지 테스트
├── auth.spec.ts             # 인증 플로우 테스트
└── accessibility.spec.ts    # 접근성 테스트

jest.config.js              # Jest 설정
jest.setup.js               # Jest 전역 설정
playwright.config.ts        # Playwright 설정
```

## ✅ 테스트 작성 가이드라인

### 1. 단위 테스트
```tsx
import { render, screen, fireEvent } from '@testing-library/react';
import { axe, toHaveNoViolations } from 'jest-axe';

expect.extend(toHaveNoViolations);

describe('Component', () => {
  it('렌더링 확인', () => {
    render(<Component />);
    expect(screen.getByRole('button')).toBeInTheDocument();
  });

  it('접근성 검증', async () => {
    const { container } = render(<Component />);
    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });
});
```

### 2. E2E 테스트
```ts
import { test, expect } from '@playwright/test';

test('기능 테스트', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('main')).toBeVisible();
  await page.click('text=버튼');
  await expect(page).toHaveURL('/expected-page');
});
```

### 3. 스토어 테스트
```ts
import { renderHook, act } from '@testing-library/react';
import { useStore } from '../store';

describe('Store', () => {
  it('상태 변경 확인', () => {
    const { result } = renderHook(() => useStore());
    
    act(() => {
      result.current.setValue('new value');
    });
    
    expect(result.current.value).toBe('new value');
  });
});
```

## 🎯 테스트 범위

### 현재 구현된 테스트
- ✅ Google OAuth 로그인 버튼
- ✅ 워크스페이스 카드 컴포넌트
- ✅ 인증 스토어 (Zustand)
- ✅ 워크스페이스 스토어 (Zustand)
- ✅ E2E 기본 플로우
- ✅ 접근성 검증 (WCAG 2.1 AA)

### 추가 테스트 권장 사항
- [ ] API 라우트 테스트
- [ ] 실시간 협업 기능 테스트
- [ ] 에러 바운더리 테스트
- [ ] 성능 테스트 (Lighthouse CI)

## 🚀 CI/CD 통합

### GitHub Actions 예시
```yaml
- name: Run Unit Tests
  run: npm run test:ci

- name: Run E2E Tests
  run: npm run test:e2e
  env:
    CI: true
```

### 커버리지 임계값
- 브랜치: 75%
- 함수: 75%
- 라인: 75%
- 구문: 75%

## 🔧 트러블슈팅

### 일반적인 문제들

1. **Supabase 모킹 이슈**
   - `jest.setup.js`에서 Supabase 클라이언트가 올바르게 모킹되었는지 확인

2. **Next.js 라우터 모킹**
   - `useRouter`와 `useNavigation` 모킹 확인

3. **Playwright 브라우저 설치**
   ```bash
   npx playwright install
   ```

4. **테스트 시간 초과**
   - `jest.config.js`의 `testTimeout` 설정 확인
   - `playwright.config.ts`의 타임아웃 설정 확인

## 📊 테스트 메트릭

### 품질 지표
- 단위 테스트 커버리지: 목표 75%+
- E2E 테스트 성공률: 목표 95%+
- 접근성 위반: 0개
- 테스트 실행 시간: 단위 테스트 <30초, E2E <5분

### 모니터링
- 테스트 결과는 CI/CD 파이프라인에서 자동 확인
- 커버리지 리포트는 `coverage/` 디렉토리에 생성
- Playwright 리포트는 `playwright-report/` 디렉토리에 생성

---

이 테스트 환경은 지속적으로 개선하며, 새로운 기능 추가 시 해당하는 테스트도 함께 작성해주세요.