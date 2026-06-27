const { chromium } = require('playwright');
const path = require('path');

async function runTest() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();

  // 콘솔 에러 캡처
  const errors = [];
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
  page.on('pageerror', err => errors.push(err.message));

  const filePath = 'file://' + path.resolve(__dirname, 'index.html');
  await page.goto(filePath);

  console.log('=== 동물 원정대 MVP 1 자동 테스트 ===\n');

  // 1. 타이틀 화면 확인
  const titleVisible = await page.isVisible('#title-screen.active');
  console.log(`✅ 타이틀 화면 표시: ${titleVisible}`);

  const titleText = await page.textContent('.game-title');
  console.log(`✅ 게임 제목: "${titleText.trim()}"`);

  // 2. 게임 시작
  await page.click('button:has-text("모험 시작")');
  await page.waitForSelector('#game-screen.active');
  console.log('✅ 게임 시작 성공');

  // 3. 초기 상태 확인
  const hp = await page.textContent('#hp-num');
  const gold = await page.textContent('#gold-num');
  console.log(`✅ 행복도: ${hp.trim()}, 골드: ${gold.trim()}`);

  // 4. 도전 정보 확인
  const chName = await page.textContent('#ch-name');
  const reqLabel = await page.textContent('#req-label');
  const reqNums = await page.textContent('#req-nums');
  console.log(`✅ 도전: "${chName.trim()}"`);
  console.log(`✅ 요구사항: ${reqLabel.trim()} | ${reqNums.trim()}`);

  // 5. 손패 카드 확인
  const cards = await page.$$('.card:not(.empty)');
  console.log(`✅ 손패 카드 수: ${cards.length}장`);

  const cardNames = await page.$$eval('.card:not(.empty) .c-name', els => els.map(e => e.textContent.trim()));
  console.log(`✅ 카드 목록: [${cardNames.join(', ')}]`);

  // 6. 에너지 확인
  const energyDots = await page.$$('.e-dot:not(.off)');
  console.log(`✅ 에너지: ${energyDots.length}칸`);

  // 7. 카드 클릭 테스트
  const firstCard = await page.$('.card:not(.empty):not(.dimmed)');
  if (firstCard) {
    await firstCard.click();
    await page.waitForTimeout(300);
    const newReqNums = await page.textContent('#req-nums');
    console.log(`✅ 카드 플레이 후 스탯: ${newReqNums.trim()}`);

    const playedInfo = await page.textContent('#played-info');
    console.log(`✅ 사용 카드 표시: "${playedInfo.trim()}"`);
  }

  // 8. 쓰다듬기 카드 콤보 테스트 (새 게임에서)
  await page.reload();
  await page.click('button:has-text("모험 시작")');
  await page.waitForSelector('#game-screen.active');

  // 쓰다듬기 카드가 있는지 확인
  const cuddleCard = await page.$('.card.affection:has-text("쓰다듬기")');
  if (cuddleCard) {
    await cuddleCard.click();
    await page.waitForTimeout(300);
    const multHint = await page.isVisible('.mult-hint.show');
    console.log(`✅ 쓰다듬기 플레이 → 배율 힌트 표시: ${multHint}`);
    const multText = await page.textContent('#mult-hint');
    console.log(`✅ 배율 텍스트: "${multText.trim()}"`);
  } else {
    console.log('ℹ️  이 손패에 쓰다듬기 없음 (랜덤 덱 정상)');
  }

  // 9. 도전하기 버튼 테스트
  await page.click('#submit-btn');
  await page.waitForTimeout(200);

  // 결과 오버레이 확인
  const resultVisible = await page.isVisible('#ov-result.on');
  const gameoverVisible = await page.isVisible('#ov-gameover.on');
  const victoryVisible = await page.isVisible('#ov-victory.on');

  if (resultVisible) {
    const resultTitle = await page.textContent('#r-title');
    const resultDesc = await page.textContent('#r-desc');
    console.log(`✅ 결과 팝업: "${resultTitle.trim()}"`);
    console.log(`   ${resultDesc.trim().split('\n')[0]}`);
    await page.click('#r-btn');
    await page.waitForTimeout(300);
    console.log('✅ 다음 도전으로 진행');
  } else if (gameoverVisible) {
    console.log('✅ 게임오버 화면 표시 (첫 도전에서 게임오버는 예외)');
  } else if (victoryVisible) {
    console.log('✅ 승리 화면 표시');
  }

  // 10. 자동 완주 테스트 (3번 모두 도전)
  await page.reload();
  await page.click('button:has-text("모험 시작")');
  await page.waitForSelector('#game-screen.active');

  let runs = 0;
  while (runs < 3) {
    const isGameActive = await page.isVisible('#game-screen.active');
    if (!isGameActive) break;

    // 가능한 카드 모두 플레이
    for (let i = 0; i < 3; i++) {
      const card = await page.$('.card:not(.empty):not(.dimmed):not(.playing)');
      if (!card) break;
      await card.click();
      await page.waitForTimeout(250);
    }

    // 도전 제출
    await page.click('#submit-btn');
    await page.waitForTimeout(400);

    // 오버레이 처리
    const ov = await page.$('.overlay.on');
    if (ov) {
      const ovId = await ov.getAttribute('id');
      if (ovId === 'ov-result') {
        await page.click('#r-btn');
        await page.waitForTimeout(300);
        runs++;
      } else {
        console.log(`✅ 최종 결과 화면: ${ovId}`);
        break;
      }
    } else {
      break;
    }
  }
  console.log(`✅ 전체 완주 테스트: ${runs}번 도전 처리`);

  // 에러 리포트
  if (errors.length > 0) {
    console.log('\n❌ JavaScript 에러 발생:');
    errors.forEach(e => console.log('  ', e));
  } else {
    console.log('\n✅ JavaScript 에러 없음');
  }

  // 스크린샷
  await page.reload();
  await page.setViewportSize({ width: 390, height: 844 }); // iPhone 14
  await page.click('button:has-text("모험 시작")');
  await page.waitForSelector('#game-screen.active');
  await page.waitForTimeout(500);
  await page.screenshot({ path: '/home/ubuntu/game1/screenshot_mobile.png', fullPage: false });
  console.log('✅ 모바일 스크린샷 저장');

  await page.setViewportSize({ width: 1280, height: 800 }); // Desktop
  await page.screenshot({ path: '/home/ubuntu/game1/screenshot_desktop.png', fullPage: false });
  console.log('✅ 데스크톱 스크린샷 저장');

  await browser.close();
  console.log('\n=== 테스트 완료 ===');
}

runTest().catch(e => { console.error('테스트 실패:', e); process.exit(1); });
