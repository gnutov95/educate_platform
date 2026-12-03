import {test, expect} from '@playwright/test';
import {incidentLevels, incidents} from '../src/incidents.js';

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
  await expect(page.getByRole('heading',{name:'Освоено навыков · 1/10'})).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
});

test('account progress is saved by the application server', async ({page})=>{
  await page.goto('/#profile');
  await page.getByRole('button',{name:'Создать аккаунт'}).click();
  await page.getByLabel('Email').fill('learner@example.test');
  await page.getByLabel('Пароль').fill('learn-sql-safely');
  await page.getByRole('checkbox',{name:'Даю согласие на обработку персональных данных'}).check();
  await page.getByRole('button',{name:'Создать аккаунт'}).click();
  await expect(page.getByText('learner@example.test')).toBeVisible();
  await page.goto('/#practice/filter');
  await page.locator('.cm-content').fill('SELECT id, service, status FROM requests WHERE status BETWEEN 500 AND 599 ORDER BY id');
  await page.getByRole('button',{name:'Проверить'}).click();
  await expect(page.getByRole('heading',{name:'Задание зачтено'})).toBeVisible({timeout:10000});
  await page.goto('/#profile');
  await expect(page.getByRole('heading',{name:'Освоено навыков · 1/10'})).toBeVisible();
  await page.getByText('Удалить аккаунт и отозвать согласие',{exact:true}).click();
  await page.getByLabel('Подтверди пароль').fill('learn-sql-safely');
  await page.getByRole('button',{name:'Удалить аккаунт',exact:true}).click();
  await expect(page.getByRole('status')).toContainText('Аккаунт удалён');
  await page.getByRole('link',{name:'Политика обработки персональных данных',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Политика обработки персональных данных',exact:true})).toBeVisible();
});

test('beginner module quiz, lab download and local progress', async ({page})=>{
  await page.goto('/#catalog');
  const linux=page.locator('article').filter({has:page.getByRole('heading',{name:'Основы Linux',exact:true})});
  await linux.getByRole('link',{name:'Открыть курс'}).click();
  await expect(page.getByRole('heading',{name:'Основы Linux',exact:true})).toBeVisible();
  await page.getByRole('link',{name:'Локальная лаборатория',exact:true}).click();
  const download=page.waitForEvent('download');
  await page.getByRole('link',{name:'Скачать linux.sh'}).click();
  expect((await download).suggestedFilename()).toBe('linux.sh');
  await page.getByRole('button',{name:'Открыть подсказку 1/5'}).click();
  await expect(page.getByText('Сравни две INFO-строки.',{exact:false})).toBeVisible();
  await page.getByRole('link',{name:'Проверка знаний',exact:true}).click();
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

test('incident requires evidence and recovery verification before recording completion', async ({page})=>{
  await page.goto('/#incident/queue');
  const submit=page.getByRole('button',{name:'Проверить решение'});
  await page.getByRole('radio',{name:'Производитель и воркер используют разные очереди'}).check();
  await submit.click();
  await expect(page.getByRole('status')).toContainText('нужны дополнительные наблюдения');
  await page.getByRole('button',{name:'Очереди',exact:true}).click();
  await page.getByRole('button',{name:'Конфигурация релиза'}).click();
  await page.getByRole('radio',{name:'Воркеры перегружены'}).check();
  await submit.click();
  await expect(page.getByRole('status')).toContainText('этому противоречат');
  await page.getByRole('radio',{name:'Производитель и воркер используют разные очереди'}).check();
  await submit.click();
  await page.getByRole('radio',{name:'Вернуть воркерам подписку на orders.v2'}).check();
  await submit.click();
  await page.getByRole('radio',{name:'Провести тестовый заказ до completed и проверить снижение backlog'}).check();
  await submit.click();
  await expect(page.getByRole('heading',{name:'Инцидент закрыт'})).toBeVisible();
  await page.getByRole('link',{name:'Все инциденты'}).click();
  await expect(page.getByText('Расследование завершено')).toBeVisible();
});

for (const scenario of [
  {id:'gateway', clues:['Ошибки Nginx','Проверка приложения'], decisions:[
    'Прокси продолжает обращаться к старому порту',
    'Переключить upstream на 8081, проверить nginx -t и перечитать конфигурацию',
    'Запросить /catalog через gateway и сопоставить долю 502 до и после'
  ]},
  {id:'disk', clues:['Раздел','Открытые файлы'], decisions:[
    'Удалённый файл остаётся открытым агентом',
    'Переоткрыть журнал агента штатным способом по runbook',
    'Проверить, что блоки освободились и новая запись появилась в журнале'
  ]}
]) {
  test('complete incident '+scenario.id, async ({page})=>{
    await page.goto('/#incident/'+scenario.id);
    for (const clue of scenario.clues) await page.getByRole('button',{name:clue,exact:true}).click();
    for (const decision of scenario.decisions) {
      await page.getByRole('radio',{name:decision,exact:true}).check();
      await page.getByRole('button',{name:'Проверить решение'}).click();
    }
    await expect(page.getByRole('heading',{name:'Инцидент закрыт'})).toBeVisible();
    await page.getByRole('button',{name:'Пройти заново'}).click();
    await expect(page.getByRole('group',{name:'Определи причину'})).toBeVisible();
  });
}

test('Junior modules are listed under the correct level and expose local labs', async ({page})=>{
  await page.goto('/#catalog');
  const course=page.locator('article').filter({has:page.getByRole('heading',{name:'Docker Compose',exact:true})});
  await expect(course.getByText('Junior · Готовность и сетевые зависимости')).toBeVisible();
  await course.getByRole('link',{name:'Открыть курс'}).click();
  await page.getByRole('link',{name:'Локальная лаборатория',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Локальная лаборатория'})).toBeVisible();
  const download=page.waitForEvent('download');
  await page.getByRole('link',{name:'Скачать compose.sh'}).click();
  expect((await download).suggestedFilename()).toBe('compose.sh');
  await expect(page.getByText('docker pull busybox:1.37')).toBeVisible();
});

test('mobile lesson navigation supports deep links, browser back and separate exercises', async ({page})=>{
  await page.setViewportSize({width:390,height:740});
  await page.goto('/#workshop/linux/lesson-5');
  await expect(page.getByRole('heading',{name:'Ссылки, inode и безопасная замена файла'})).toBeVisible();
  await page.getByRole('link',{name:'Далее',exact:true}).click();
  await expect(page.getByText('Лекция 6 из 6')).toBeVisible();
  await page.goBack();
  await expect(page.getByText('Лекция 5 из 6')).toBeVisible();
  await page.getByRole('button',{name:'Оглавление курса'}).click();
  await page.getByRole('link',{name:'Восстановление одного файла',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Восстановление одного файла'})).toBeVisible();
  await expect(page.getByRole('link',{name:'Скачать linux-drills.sh'})).toBeVisible();
});

test('mascot reveals an Easter egg after three activations', async ({page})=>{
  await page.goto('/');
  const mascot=page.getByRole('button',{name:'Постучать по корпусу робота'});
  await mascot.focus();
  await mascot.press('Enter');
  await mascot.press('Enter');
  await expect(page.getByText('Пасхалка!',{exact:false})).toHaveCount(0);
  await mascot.press('Enter');
  await expect(page.getByRole('status')).toContainText('Пасхалка!');
});

for (const course of [
  {id:'git', exercise:'resolve-merge', title:'Объедини изменения конфигурации', sample:'git merge incoming'},
  {id:'python', exercise:'atomic-report', title:'Обнови отчёт без потери предыдущего', sample:'os.replace'}
]) {
  test(course.id+' expanded practice opens from the sixth lecture and downloads its checker', async ({page})=>{
    await page.goto('/#workshop/'+course.id+'/lesson-6');
    await expect(page.getByText('Лекция 6 из 6',{exact:true})).toBeVisible();
    await page.getByRole('link',{name:course.title,exact:true}).click();
    await expect(page).toHaveURL(new RegExp('/'+course.exercise+'$'));
    await expect(page.getByRole('heading',{name:course.title,exact:true})).toBeVisible();
    const download=page.waitForEvent('download');
    await page.getByRole('link',{name:'Скачать '+course.id+'-drills.sh'}).click();
    expect((await download).suggestedFilename()).toBe(course.id+'-drills.sh');
    await page.getByRole('button',{name:'Открыть подсказку 1/2'}).click();
    await page.getByRole('button',{name:'Открыть подсказку 2/2'}).click();
    await expect(page.locator('.workshop-lesson pre').last()).toContainText(course.sample);
  });
}

test('illustrated catalog filters courses by level and search at mobile width', async ({page})=>{
  await page.setViewportSize({width:390,height:760});
  await page.goto('/#catalog');
  await expect(page.locator('.catalog-banner img')).toBeVisible();
  await page.getByRole('button',{name:'Junior',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Основы Linux',exact:true})).toHaveCount(0);
  await page.getByRole('searchbox',{name:'Найти курс'}).fill('compose');
  await expect(page.locator('.catalog .course')).toHaveCount(1);
  await expect(page.getByRole('heading',{name:'Docker Compose',exact:true})).toBeVisible();
  await page.getByRole('searchbox',{name:'Найти курс'}).fill('нет такого курса');
  await expect(page.getByRole('heading',{name:'Курсы не найдены'})).toBeVisible();
  await page.getByRole('button',{name:'Сбросить фильтры'}).click();
  await expect(page.getByRole('heading',{name:'Основы Linux',exact:true})).toBeVisible();
  expect(await page.locator('html').evaluate(element=>element.scrollWidth)).toBe(390);
});

test('incident catalog and navigation fit a narrow screen in dark mode', async ({page})=>{
  await page.setViewportSize({width:320,height:740});
  await page.goto('/#incidents');
  await page.getByRole('button',{name:'Тёмная тема'}).click();
  await expect(page.getByRole('heading',{name:'Тренажёр инцидентов'})).toBeVisible();
  expect(await page.locator('html').evaluate(element=>element.scrollWidth)).toBe(320);
});

test('learning map switches levels and pace without expanding neighboring levels', async ({page})=>{
  await page.goto('/#map');
  await expect(page.getByRole('link',{name:/Основы Linux/})).toBeVisible();
  await page.getByRole('button',{name:'Junior',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Junior',exact:true})).toBeVisible();
  await expect(page.getByRole('link',{name:/Docker Compose/})).toHaveAttribute('href','#workshop/compose');
  await expect(page.getByRole('link',{name:/Основы Linux/})).toHaveCount(0);
  await page.getByRole('button',{name:'Advanced',exact:true}).click();
  await expect(page.getByText('5 из 5 модулей доступны')).toBeVisible();
  await page.getByRole('button',{name:'3 мес.',exact:true}).click();
  await expect(page.getByText('20–25 ч/нед.')).toBeVisible();
});

test('dark progress distinguishes results and reveals the saved SQL attempt on mobile', async ({page})=>{
  await page.setViewportSize({width:320,height:760});
  await page.addInitScript(()=>{
    globalThis.localStorage.setItem('satl-theme','dark');
    globalThis.localStorage.setItem('satl-progress',JSON.stringify({
      completed:['filter'],
      history:[
        {task:'filter',passed:true,time:'2026-12-03T10:00:00Z',source:'SELECT status FROM requests'},
        {task:'group',passed:false,time:'2026-12-03T09:00:00Z',source:'SELECT 1'}
      ]
    }));
  });
  await page.goto('/#profile');
  await expect(page.getByRole('heading',{name:'Освоено навыков · 1/10'})).toBeVisible();
  await expect(page.getByText('Не зачтено',{exact:true})).toBeVisible();
  await page.locator('.attempt summary').first().click();
  await expect(page.getByText('SELECT status FROM requests',{exact:true})).toBeVisible();
  expect(await page.locator('html').evaluate(element=>element.scrollWidth)).toBe(320);
});

test('Middle filter exposes recovery course and switches to its tested WAL practice', async ({page})=>{
  await page.goto('/#catalog');
  await page.getByRole('button',{name:'Middle',exact:true}).click();
  const recovery=page.getByRole('article').filter({has:page.getByRole('heading',{name:'Резервное копирование и восстановление',exact:true})});
  await expect(recovery.getByText('10 практик')).toBeVisible();
  await recovery.getByRole('link',{name:'Открыть курс'}).click();
  await page.getByRole('link',{name:'Учения, runbook и критерии завершения',exact:true}).click();
  await expect(page.getByText('Лекция 6 из 6',{exact:true})).toBeVisible();
  await page.getByRole('link',{name:'Сними копию базы с активным WAL',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Сними копию базы с активным WAL',exact:true})).toBeVisible();
  const download=page.waitForEvent('download');
  await page.getByRole('link',{name:'Скачать backup-drills.sh'}).click();
  expect((await download).suggestedFilename()).toBe('backup-drills.sh');
});

test('interactive practice verifies a deployment artifact and keeps its draft', async ({page})=>{
  await page.goto('/#workshop/delivery/lesson-6');
  await expect(page.getByText('Лекция 6 из 6',{exact:true})).toBeVisible();
  await page.getByRole('link',{name:'Свяжи релиз с исходниками',exact:true}).click();
  const answer=page.getByLabel('Результат в формате JSON');
  await answer.fill('{"release":"1.4","commit":"8fe","digest":"неверный"}');
  await page.getByRole('button',{name:'Проверить результат'}).click();
  await expect(page.getByRole('status')).toContainText('$.digest');
  await answer.fill('{"digest":"d8","commit":"8fe","release":"1.4"}');
  await page.getByRole('button',{name:'Проверить результат'}).click();
  await expect(page.getByRole('status')).toContainText('Зачёт');
  await page.reload();
  await expect(answer).toHaveValue('{"digest":"d8","commit":"8fe","release":"1.4"}');
});

test('Junior+ and Middle expose complete courses on the map and in the catalog', async ({page})=>{
  await page.goto('/#map');
  await page.getByRole('button',{name:'Junior+',exact:true}).click();
  await page.getByRole('link',{name:/Kubernetes/}).click();
  await expect(page.getByRole('heading',{name:'Kubernetes',level:1})).toBeVisible();
  await page.getByRole('link',{name:'Локальная лаборатория',exact:true}).click();
  await expect(page.getByRole('link',{name:'Скачать kubernetes.sh'})).toBeVisible();
  await page.goto('/#catalog');
  await page.getByRole('button',{name:'Middle',exact:true}).click();
  const course=page.getByRole('article').filter({has:page.getByRole('heading',{name:'SRE',exact:true})});
  await expect(course.getByText('10 практик')).toBeVisible();
  await course.getByRole('link',{name:'Открыть курс'}).click();
  await page.getByRole('link',{name:'Оцени скорость расхода',exact:true}).click();
  await page.getByLabel('Результат в формате JSON').fill('4');
  await page.getByRole('button',{name:'Проверить результат'}).click();
  await expect(page.getByRole('status')).toContainText('Зачёт');
});

test('new workflow courses open all lessons, expose labs and grade GitOps results', async ({page})=>{
  const courses=['helm-kustomize','ansible','terraform','rabbitmq','artifact-repos','devsecops','vault','cloud','gitops'];
  for (const id of courses) {
    await page.goto('/#workshop/'+id+'/lesson-6');
    await expect(page.getByText('Лекция 6 из 6',{exact:true})).toBeVisible();
    await page.getByRole('link',{name:'Локальная лаборатория',exact:true}).click();
    await expect(page.getByRole('link',{name:'Скачать workflow.sh'})).toBeVisible();
    await expect(page.getByText('bash ../workflow.sh check '+id+' .',{exact:true})).toBeVisible();
    await page.getByRole('link',{name:'Проверка знаний',exact:true}).click();
    await expect(page.getByRole('button',{name:'Проверить ответы'})).toBeVisible();
  }
  await page.getByRole('link',{name:'Найди расхождения digest',exact:true}).click();
  await page.getByLabel('Результат в формате JSON').fill('["api"]');
  await page.getByRole('button',{name:'Проверить результат'}).click();
  await expect(page.getByRole('status')).toContainText('Зачёт');
});

test('Advanced project links its five courses, validates an answer and runs the interview timer', async ({page})=>{
  await page.setViewportSize({width:390,height:820});
  await page.goto('/#catalog');
  await page.getByRole('button',{name:'Advanced',exact:true}).click();
  await expect(page.locator('.catalog .course')).toHaveCount(5);
  const route=page.getByRole('region',{name:'Проект Полярис'});
  await expect(route.getByRole('link')).toHaveCount(5);
  await route.getByRole('link',{name:'Собрать комплект'}).click();
  await expect(route.getByRole('link',{name:'Собрать комплект'})).toHaveAttribute('aria-current','step');
  expect(await page.locator('html').evaluate(element=>element.scrollWidth)).toBe(390);
  await page.getByRole('button',{name:'Оглавление курса'}).click();
  await page.getByRole('link',{name:'Найди повреждённый вход',exact:true}).click();
  const answer=page.getByLabel('Результат в формате JSON');
  await answer.fill('["app"]');
  await page.getByRole('button',{name:'Проверить результат'}).click();
  await expect(page.getByRole('status')).toContainText('значение не соответствует');
  await answer.fill('["lib"]');
  await page.getByRole('button',{name:'Проверить результат'}).click();
  await expect(page.getByRole('status')).toContainText('Зачёт');
  await page.clock.install();
  await page.goto('/#workshop/devops-interview/lesson-6');
  await page.getByRole('button',{name:'Запустить таймер'}).click();
  await expect(page.getByRole('status')).toContainText('Уточни цель и ограничения');
  await page.clock.fastForward(121_000);
  await expect(page.getByRole('status')).toContainText('Обоснуй решение');
  await page.clock.fastForward(360_000);
  await expect(page.getByRole('timer')).toHaveText('00:00');
  await expect(page.getByRole('status')).toContainText('Время вышло');
  await page.getByRole('link',{name:'Финальная защита',exact:true}).click();
  await expect(page.getByText('bash ../advanced.sh check devops-interview .',{exact:true})).toBeVisible();
  const download=page.waitForEvent('download');
  await page.getByRole('link',{name:'Скачать advanced.sh'}).click();
  expect((await download).suggestedFilename()).toBe('advanced.sh');
});

test('roadmap additions have ten practice pages and expose the OCI lab', async ({page})=>{
  for (const id of ['container-registry','data-operations','service-mesh','serverless']) {
    await page.goto('/#workshop/'+id+'/lesson-6');
    await expect(page.getByText('Лекция 6 из 6',{exact:true})).toBeVisible();
    await expect(page.locator('.outline-group').nth(1).locator('a')).toHaveCount(10);
  }
  await page.getByRole('link',{name:'Составь частичный ответ',exact:true}).click();
  await page.getByLabel('Результат в формате JSON').fill('["m2"]');
  await page.getByRole('button',{name:'Проверить результат'}).click();
  await expect(page.getByRole('status')).toContainText('Зачёт');
  await page.goto('/#workshop/container-registry/lab');
  const download=page.waitForEvent('download');
  await page.getByRole('link',{name:'Скачать roadmap.sh'}).click();
  expect((await download).suggestedFilename()).toBe('roadmap.sh');
});

test('operations courses expose complete outlines and the live lab guide', async ({page})=>{
  for (const id of ['rhel-rpm','dns-mail','http-edge','managed-k8s']) {
    await page.goto('/#workshop/'+id+'/lesson-6');
    await expect(page.getByText('Лекция 6 из 6',{exact:true})).toBeVisible();
    await expect(page.locator('.outline-group').nth(1).locator('a')).toHaveCount(10);
    await page.getByRole('link',{name:'Локальная лаборатория',exact:true}).click();
    await expect(page.getByRole('link',{name:'Открыть инструкцию к расширенному стенду'})).toBeVisible();
  }
});

for (const [level,label,count] of [
  ['basic',incidentLevels[0][1],7],['medium',incidentLevels[1][1],6],['hard',incidentLevels[2][1],5]
]) {
  test('incident catalog and five new investigations: '+level,async ({page})=>{
    await page.goto('/#incidents');
    await page.getByRole('button',{name:label,exact:true}).click();
    await expect(page.locator('.incident-cover-card')).toHaveCount(count);
    const newScenarios=incidents.filter(item=>item.level===level && !['queue','gateway','disk'].includes(item.id));
    expect(newScenarios).toHaveLength(5);
    for (const item of newScenarios) {
      await page.goto('/#incident/'+item.id);
      const submit=page.getByRole('button',{name:'Проверить решение'});
      await page.getByRole('radio',{name:item.diagnosis[item.answer[0]][0],exact:true}).check();
      await submit.click();
      await expect(page.getByRole('status')).toContainText('нужны дополнительные наблюдения');
      for (const index of item.signals) {
        await page.getByRole('button',{name:item.evidence[index][0],exact:true}).click();
      }
      for (const [step,field] of ['diagnosis','fix','verify'].entries()) {
        const wrong=(item.answer[step]+1)%item[field].length;
        await page.getByRole('radio',{name:item[field][wrong][0],exact:true}).check();
        await submit.click();
        await expect(page.getByRole('status')).toHaveText(item[field][wrong][1]);
        await page.getByRole('radio',{name:item[field][item.answer[step]][0],exact:true}).check();
        await submit.click();
      }
      await expect(page.getByRole('heading',{name:'Инцидент закрыт'})).toBeVisible();
      await expect(page.getByRole('link',{name:item.nextLabel})).toHaveAttribute('href',item.next);
    }
    await page.getByRole('link',{name:'Все инциденты'}).click();
    await page.getByRole('button',{name:label,exact:true}).click();
    await expect(page.getByText('Закрыто 5 из '+count,{exact:true})).toBeVisible();
  });
}
