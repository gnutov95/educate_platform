import {test, expect} from '@playwright/test';

test('mobile study flow and persisted SQL result', async ({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto('/');
  await expect(page.getByRole('heading',{name:'DevOps начинается с практики.'})).toBeVisible();
  await expect(page.getByRole('link',{name:'Начать обучение'})).toHaveAttribute('href','#workshop/delivery');
  await page.getByRole('link',{name:'Открыть курс'}).click();
  await page.getByRole('link',{name:'Перейти к практике'}).click();
  await page.getByRole('button',{name:'Проверить'}).click();
  await expect(page.getByRole('heading',{name:'Нужна доработка'})).toBeVisible({timeout:10000});
  await page.locator('.cm-content').fill('SELECT id, service, status FROM requests WHERE status BETWEEN 500 AND 599 ORDER BY id');
  await page.getByRole('button',{name:'Проверить'}).click();
  await expect(page.getByRole('heading',{name:'Задание зачтено'})).toBeVisible({timeout:10000});
  await page.getByRole('button',{name:'Тёмная тема'}).click();
  await page.getByRole('link',{name:'Мой профиль'}).click();
  await page.reload();
  await expect(page.getByRole('heading',{name:'Освоено навыков · 1/3'})).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
});

test('account progress is saved by the application server', async ({page})=>{
  await page.goto('/#profile');
  await page.getByRole('button',{name:'Создать аккаунт'}).click();
  await page.getByLabel('Email').fill('learner@example.test');
  await page.getByLabel('Пароль').fill('learn-sql-safely');
  await page.getByRole('button',{name:'Создать аккаунт'}).click();
  await expect(page.getByText('learner@example.test')).toBeVisible();
  await page.goto('/#practice/filter');
  await page.locator('.cm-content').fill('SELECT id, service, status FROM requests WHERE status BETWEEN 500 AND 599 ORDER BY id');
  await page.getByRole('button',{name:'Проверить'}).click();
  await expect(page.getByRole('heading',{name:'Задание зачтено'})).toBeVisible({timeout:10000});
  await page.goto('/#profile');
  await expect(page.getByRole('heading',{name:'Освоено навыков · 1/3'})).toBeVisible();
});

test('beginner module quiz, lab download and local progress', async ({page})=>{
  await page.goto('/#catalog');
  const linux=page.locator('article').filter({has:page.getByRole('heading',{name:'Основы Linux',exact:true})});
  await linux.getByRole('link',{name:'Открыть курс'}).click();
  await expect(page.getByRole('heading',{name:'Основы Linux',exact:true})).toBeVisible();
  const download=page.waitForEvent('download');
  await page.getByRole('link',{name:'Скачать linux.sh'}).click();
  expect((await download).suggestedFilename()).toBe('linux.sh');
  await page.getByRole('button',{name:'Открыть подсказку 1/5'}).click();
  await expect(page.getByText('Сравни две INFO-строки.',{exact:false})).toBeVisible();
  await page.getByRole('radio',{name:'640',exact:true}).check();
  await page.getByRole('radio',{name:'Оболочка усечёт файл до чтения'}).check();
  await page.getByRole('radio',{name:'x на каждом родительском каталоге'}).check();
  await page.getByRole('button',{name:'Проверить ответы'}).click();
  await expect(page.getByRole('status')).toHaveText('Попробуй ещё раз · 2/3');
  await page.getByRole('radio',{name:'600',exact:true}).check();
  await page.getByRole('button',{name:'Проверить ответы'}).click();
  await expect(page.getByRole('status')).toHaveText('Тест зачтён · 3/3');
  await page.goto('/#catalog');
  await page.reload();
  await expect(linux.getByText('Тест зачтён')).toBeVisible();
});
