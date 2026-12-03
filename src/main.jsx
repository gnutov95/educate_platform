import {Consent, ConsentCheckbox, Privacy} from './Privacy.jsx';
import React, {useEffect, useRef, useState, lazy, Suspense} from 'react';
import {createRoot} from 'react-dom/client';
import {Activity, BookOpen, Check, ChevronRight, CircleHelp, Code2, Database, FlaskConical, GitFork, GraduationCap, LayoutDashboard, Map, Menu, Moon, Search, Sun, Terminal, Timer, UserRound} from 'lucide-react';
import {lessons, orders} from './content.js';
import {workshops} from './workshops.js';
import {curriculum} from './curriculum.js';
import {Workshop, WorkshopCards, matchingWorkshopGroups, workshopProgressKey} from './Workshop.jsx';
import {Incident, IncidentCatalog} from './Incidents.jsx';
import {incidents} from './incidents.js';
import {academyArt} from './art.js';
import './style.css';
import './academy.css';
import {LearningMap, ProgressHeader, ProgressPanels} from './StudyViews.jsx';
import './study.css';

const SqlEditor = lazy(()=>import('./SqlEditor.jsx'));
const navigation = [
  ['dashboard','Обзор',LayoutDashboard],['map','Карта обучения',Map],
  ['catalog','Каталог курсов',BookOpen],['practice','Практика',Terminal],['incidents','Инциденты',FlaskConical],['profile','Мой прогресс',Activity]
];
const localProgress = () => {
  try { return JSON.parse(localStorage.getItem('satl-progress')) || {completed:[],history:[]}; }
  catch { return {completed:[],history:[]}; }
};
const readPage = () => {
  const [page, task, panel] = location.hash.slice(1).split('/');
  const workshop=workshops.find(module=>module.id===task);
  if (page==='workshop' && !workshop) return {page:'catalog'};
  const incident=incidents.find(item=>item.id===task);
  if (page==='incident') return incident ? {page,incident} : {page:'incidents'};
  return {workshop,panel,page:navigation.some(([id])=>id===page) || ['lesson','workshop','privacy','consent'].includes(page) ? page : 'dashboard', task:lessons.find(lesson=>lesson.id===task) || lessons[0]};
};
async function api(path, body) {
  const response = await fetch('./api/'+path, body === undefined ? undefined : {
    method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)
  });
  if (!response.headers.get('content-type')?.includes('application/json')) throw new Error('Сервер недоступен.');
  const data = await response.json();
  if (!response.ok) throw new Error(data.error);
  return data;
}

function Mascot() {
  const [taps,setTaps]=useState(0);
  return <div className="hero-mascot">
    <button type="button" aria-label="Постучать по корпусу робота" onClick={()=>setTaps(count=>Math.min(3,count+1))}>
      <img src={import.meta.env.BASE_URL+'art/mascot.webp'} alt="" width="768" height="512" fetchPriority="high"/>
    </button>
    {taps===3 && <p className="mascot-toast" role="status">Пасхалка! Диагноз робота: кабель принял форму продакшена.</p>}
  </div>;
}

function CourseCard({completed}) {
  return <article className="course card tool-card" data-tone="violet">
    <div className="course-cover"><img src={academyArt.data} alt="" width="768" height="512" loading="lazy"/><span className="cover-icon"><Database size={23}/></span></div>
    <div className="course-body"><span className="course-meta">Junior · Наблюдаемость</span>
    <h3>SQL для диагностики сервисов</h3><p>От отдельных HTTP-ошибок до сводки для дежурного инженера.</p></div>
    <div className="course-footer"><span><BookOpen size={16}/> {lessons.length} лекций</span><span><Code2 size={16}/> {lessons.length} практик</span><a href={'#lesson/'+(lessons.find(l=>!completed.includes(l.id)) || lessons[0]).id}>Открыть курс</a></div>
  </article>;
}

function Catalog({completed, workshopCompleted}) {
  const [level,setLevel]=useState('');
  const [search,setSearch]=useState('');
  const query=search.trim().toLocaleLowerCase('ru');
  const sqlCard='sql для диагностики сервисов наблюдаемость'.includes(query) ? <CourseCard completed={completed}/> : null;
  const groups=matchingWorkshopGroups(level,query);
  const hasCourses=groups.some(group=>group.available.length || (group.level==='Junior' && sqlCard));
  return <div className="catalog">
    <header className="catalog-banner">
      <div><h1>Каталог курсов</h1><p>От командной строки до поставки и диагностики сервисов.</p></div>
      <img src={academyArt.delivery} alt="" width="768" height="512"/>
    </header>
    <div className="catalog-controls">
      <div className="catalog-filters" aria-label="Уровень курса">{[['','Все курсы'],...curriculum.filter(group=>group.modules.some(([,id])=>id)).map(({level})=>[level,level])].map(([key,label])=>
        <button type="button" key={key} aria-pressed={level===key} onClick={()=>setLevel(key)}>{label}</button>)}</div>
      <label className="catalog-search"><Search size={19}/><input type="search" aria-label="Найти курс" placeholder="Найти курс" value={search} onChange={event=>setSearch(event.target.value)}/></label>
    </div>
    {hasCourses ? <WorkshopCards completed={workshopCompleted} groups={groups} sqlCard={sqlCard}/> :
      <section className="card catalog-empty"><h2>Курсы не найдены</h2><p>Измени запрос или сбрось фильтры.</p><button type="button" className="button outline" onClick={()=>{setLevel('');setSearch('');}}>Сбросить фильтры</button></section>}
  </div>;
}

const featured=[
  {title:'Основы Linux', label:'Системное администрирование', art:'systems', href:'#workshop/linux'},
  {title:'Docker Compose', label:'Контейнеры и развёртывание', art:'containers', href:'#workshop/compose'},
  {title:'Тренажёр инцидентов', label:'Расследования на дежурстве', art:'incident', href:'#incidents'}
];

function Dashboard({completed, history, workshopCompleted}) {
  const next = lessons.find(l=>!completed.includes(l.id)) || lessons[0];
  const beginner=curriculum[0].modules;
  const nextWorkshop=beginner.find(([,id])=>id && !workshopCompleted.includes(id));
  const nextHref=nextWorkshop && (workshopCompleted.length || !history.length) ? '#workshop/'+nextWorkshop[1] : '#lesson/'+next.id;
  const hasProgress=workshopCompleted.length || history.length;
  return <>
    <section className="hero">
      <Mascot/>
      <div className="hero-content">
        <span className="hero-kicker"><Terminal size={17}/> Satl Academy</span>
        <h1>DevOps начинается<br/>с практики.</h1>
        <p>Разворачивай сервисы, разбирай инциденты и отрабатывай навыки в лабораториях с автоматической проверкой.</p>
        <div className="hero-actions"><a className="button white" href={nextHref}>{hasProgress ? 'Продолжить обучение' : 'Начать обучение'}</a><a className="button ghost" href="#map">Карта обучения</a></div>
      </div>
    </section>
    <section className="feature-section">
      <div className="dashboard-heading"><h2>Учебные направления</h2><a href="#catalog">Весь каталог <ChevronRight size={16}/></a></div>
      <div className="feature-grid">{featured.map(item=><a href={item.href} className="feature-tile" key={item.href} data-art={item.art}>
        <img src={academyArt[item.art]} alt="" width="768" height="512"/>
        <div><small>{item.label}</small><h3>{item.title}</h3></div><ChevronRight className="tile-arrow" size={21}/>
      </a>)}</div>
    </section>
    <section className="metrics" aria-label="Статистика">
      {[[Database,completed.length+'/'+lessons.length,'Навыки SQL'],[FlaskConical,history.length,'Последние попытки'],[Activity,workshopCompleted.length+'/'+beginner.length,'Тесты Beginner']].map(([Icon,value,label])=><div className="card metric" key={label}><span className="metric-icon"><Icon size={20}/></span><div><strong>{value}</strong><span>{label}</span></div></div>)}
    </section>
    <div className="dashboard-grid">
      <section><h2>Практика SQL</h2><CourseCard completed={completed}/><p className="incident-link"><a href="#incidents">Разобрать инцидент на дежурстве</a></p></section>
      <section><h2>Темы курса SQL</h2><div className="card route">{lessons.map(lesson=><a href={'#lesson/'+lesson.id} key={lesson.id}><span className={completed.includes(lesson.id)?'done':''}>{completed.includes(lesson.id)?<Check size={15}/>:<Code2 size={15}/>}</span><div><strong>{lesson.title}</strong><small>{lesson.skill}</small></div><ChevronRight size={16}/></a>)}</div></section>
    </div>
  </>;
}

function LessonNavigation({lesson, completed}) {
  return <nav className="lesson-nav card" aria-label="Лекции модуля">{lessons.map(item=><a key={item.id} href={'#lesson/'+item.id} aria-current={item.id===lesson.id?'page':undefined}>{completed.includes(item.id)?<Check size={16}/>:<BookOpen size={16}/>} {item.title}</a>)}</nav>;
}

function Lecture({lesson,completed}) {
  const index=lessons.indexOf(lesson);
  return <><a className="back" href="#catalog">Каталог / SQL для диагностики</a>
    <h1>{lesson.title}</h1><p className="lead">{lesson.summary}</p>
    <div className="lesson-layout"><LessonNavigation lesson={lesson} completed={completed}/><article className="card lecture">
      <div className="lecture-meta"><Timer size={17}/> {lesson.duration} мин <span>·</span> {lesson.skill}</div>
      {lesson.sections.map(([heading,body],index)=><section key={heading}><h2>{heading}</h2><p>{body}</p>{index===1 && lessons.indexOf(lesson)<3 && <><div className="flow" aria-label="Логический порядок операций SQL">{['FROM','WHERE','GROUP BY','HAVING','SELECT','ORDER BY'].map(step=><code key={step}>{step}</code>)}</div><p className="muted">Логический порядок обработки. Оптимизатор базы может выбрать другой порядок физических операций.</p></>}</section>)}
      <h2>Разбор запроса</h2><pre>{lesson.example}</pre>
      <p><a href="https://www.postgresql.org/docs/current/queries-table-expressions.html">Документация PostgreSQL по табличным выражениям</a></p>
      <nav className="lesson-pager" aria-label="Переход между лекциями">
        {index>0 && <a className="button outline" href={'#lesson/'+lessons[index-1].id}>Предыдущая лекция</a>}
        <a className="button primary" href={'#practice/'+lesson.id}>Перейти к практике</a>
        {index<lessons.length-1 && <a className="button outline" href={'#lesson/'+lessons[index+1].id}>Следующая лекция</a>}
      </nav>
    </article></div>
  </>;
}

function Results({result}) {
  if (!result) return null;
  return <section className="results card" aria-live="polite">
    <h2>{result.tests.length ? (result.passed?'Задание зачтено':'Нужна доработка') : 'Результат запроса'}</h2>
    <p>{result.tests.length ? result.tests.filter(t=>t.passed).length+' из '+result.tests.length+' проверок · ' : ''}{result.ms} мс</p>
    {result.tests.map(test=><p key={test.name} className={test.passed?'success':'failure'}><strong>{test.name}</strong> · {test.detail}</p>)}
    {result.output.map(({columns,values})=><div className="table-wrap" key={columns.join()}><table><thead><tr>{columns.map((column,i)=><th key={i}>{column}</th>)}</tr></thead><tbody>{values.map((row,i)=><tr key={i}>{row.map((cell,j)=><td key={j}>{cell===null?'NULL':String(cell)}</td>)}</tr>)}</tbody></table>{!values.length && <p>Запрос вернул 0 строк.</p>}</div>)}
  </section>;
}

function Practice({lesson,theme,mode,user,record,onServerProgress}) {
  const hints = lesson.hints.length===4 ? [...lesson.hints,lesson.solution] : lesson.hints;
  const draftKey = 'satl-draft-guest-'+lesson.id;
  const [source,setSource]=useState(()=>user ? lesson.starter : localStorage.getItem(draftKey) ?? lesson.starter);
  const [hintCount,setHintCount]=useState(0);
  const [result,setResult]=useState(null);
  const [error,setError]=useState('');
  const [running,setRunning]=useState(false);
  const worker=useRef(null);
  const timer=useRef(null);
  const alive=useRef(true);
  function clearJob() {
    worker.current?.terminate();
    worker.current=null;
    clearTimeout(timer.current);
  }
  useEffect(()=>{alive.current=true;return ()=>{alive.current=false;clearJob();};},[]);
  function save(value) { setSource(value); if (!user) localStorage.setItem(draftKey,value); }
  async function execute(check) {
    setError(''); setResult(null); setRunning(true);
    if (check && mode==='server' && user) {
      try {
        const data = await api('check',{task:lesson.id,source});
        onServerProgress();
        if (alive.current) setResult(data);
      } catch (err) { if (alive.current) setError(err.message); }
      finally { if (alive.current) setRunning(false); }
      return;
    }
    const job = new Worker(new URL('./sql-worker.js',import.meta.url),{type:'module'});
    worker.current=job;
    function finish({result:data,error:message}) {
      clearJob(); setRunning(false);
      if (message) {setError(message); return;}
      setResult(data);
      if (check) record({task:lesson.id,time:new Date().toISOString(),passed:data.passed,source});
    }
    job.onmessage=({data})=>finish(data);
    job.onerror=()=>finish({error:'Не удалось запустить SQLite.'});
    timer.current=setTimeout(()=>finish({error:'Запрос остановлен по таймауту.'}),5000);
    job.postMessage({task:lesson.id,source,check});
  }
  return <><a href={'#lesson/'+lesson.id} className="back">Лекция / {lesson.title}</a><h1>SQL-практика</h1>
    <div className="practice-grid"><section className="card instructions"><h2>{lesson.title}</h2><p>{lesson.task}</p>
    <details><summary>Исходные данные requests</summary><div className="table-wrap"><table><thead><tr>{['id','service','status','duration_ms'].map(column=><th key={column}>{column}</th>)}</tr></thead><tbody>{orders.map(row=><tr key={row[0]}>{row.map((cell,i)=><td key={i}>{cell}</td>)}</tr>)}</tbody></table></div></details>
    <h3><CircleHelp size={19}/> Подсказки</h3>
    <ol>{hints.slice(0,hintCount).map((hint,i)=><li key={hint}>{i===4?<code>{hint}</code>:hint}</li>)}</ol>
    {hintCount<5 && <button className="button outline" onClick={()=>setHintCount(count=>count+1)}>Открыть подсказку {hintCount+1}/5</button>}
    </section>
    <section className="card editor"><header><Code2 size={17}/> solution.sql <small>SQLite</small></header><Suspense fallback={<p className="editor-loading" role="status">Загрузка редактора…</p>}><SqlEditor source={source} save={save} theme={theme} running={running}/></Suspense>
    <div className="editor-actions">
      <button className="button outline" disabled={running} onClick={()=>save(lesson.starter)}>Сбросить</button>
      {running && worker.current ? <button className="button outline" onClick={()=>{clearJob();setRunning(false);setError('Запрос остановлен.');}}>Остановить</button>:<button className="button outline" disabled={running} onClick={()=>execute(false)}>Выполнить</button>}
      <button className="button primary" disabled={running} onClick={()=>execute(true)}>{running?'Выполняется…':'Проверить'}</button>
    </div></section></div>
    {error && <p className="error card" role="alert">{error}</p>}
    <Results result={result}/>
    {result?.passed && lessons.indexOf(lesson)<lessons.length-1 && <a className="button primary next" href={'#lesson/'+lessons[lessons.indexOf(lesson)+1].id}>Следующая лекция</a>}
  </>;
}

function Profile({mode,user,progress,workshopCompleted,onAuth,version}) {
  const [register,setRegister]=useState(false);
  const [message,setMessage]=useState(null);
  const [pending,setPending]=useState(false);
  async function submit(path,body,notice) {
    setMessage(null); setPending(true);
    try {
      const data=await api(path,body);
      onAuth(data.user || null);
      if(notice) setMessage({text:notice});
    } catch (error) { setMessage({text:error.message,error:true}); }
    finally { setPending(false); }
  }
  function authenticate(event) {
    event.preventDefault();
    const form=new FormData(event.currentTarget);
    const credentials={email:form.get('email'),password:form.get('password')};
    if (register && form.has('consent')) credentials.consent=version;
    void submit(register?'register':'login',credentials);
  }
  return <><ProgressHeader mode={mode} user={user} progress={progress} workshopCompleted={workshopCompleted}/>
    {mode==='static' && <p>На GitHub Pages доступен гостевой режим. Учётные записи работают в серверной версии.</p>}
    {mode==='server' && <section className="card account">
      {user ? <>
        <button className="button outline" disabled={pending} onClick={()=>submit('logout',{})}>Выйти</button>
        {user.consentRequired && <form onSubmit={event=>{event.preventDefault();void submit('consent',{consent:version});}}>
          <h2>Подтверди согласие для сохранения прогресса</h2><ConsentCheckbox/>
          <button className="button primary" disabled={pending}>Подтвердить согласие</button>
        </form>}
        <details><summary>Удалить аккаунт и отозвать согласие</summary>
          <p>Будут удалены регистрация и серверная история попыток. Все сеансы завершатся.</p>
          <form onSubmit={event=>{
            event.preventDefault();
            void submit('delete-account',{password:new FormData(event.currentTarget).get('password')},'Аккаунт удалён.');
          }}>
            <label>Подтверди пароль<input name="password" type="password" autoComplete="current-password" maxLength="128" required/></label>
            <button className="button outline" disabled={pending}>Удалить аккаунт</button>
          </form>
        </details>
      </> : <>
        <h2>{register?'Регистрация':'Вход'}</h2>
        <form onSubmit={authenticate}>
          <label>Email<input name="email" type="email" autoComplete="email" maxLength="254" required/></label>
          <label>Пароль<input name="password" type="password" autoComplete={register?'new-password':'current-password'} minLength="10" maxLength="128" required/></label>
          {register && <ConsentCheckbox/>}
          <button className="button primary" disabled={pending}>{register?'Создать аккаунт':'Войти'}</button>
        </form>
        <button type="button" className="text-button" disabled={pending} onClick={()=>{setRegister(!register);setMessage(null);}}>{register?'Уже есть аккаунт':'Создать аккаунт'}</button>
      </>}
      {message && <p className={message.error?'failure':'success'} role={message.error?'alert':'status'}>{message.text}</p>}
    </section>}
    <ProgressPanels progress={progress}/>
    <details className="card account"><summary>Очистить учебные данные этого браузера</summary>
      <p>Очистка удалит гостевой прогресс, черновики и отметки курсов и тренажёров.</p>
      <button className="button outline" onClick={()=>{
        for (const key of Object.keys(localStorage)) if (key.startsWith('satl-')) localStorage.removeItem(key);
        location.reload();
      }}>Очистить данные браузера</button>
    </details>
  </>;
}

function App() {
  const [route,setRoute]=useState(readPage);
  const [theme,setTheme]=useState(()=>localStorage.getItem('satl-theme')==='dark'?'dark':'light');
  const [open,setOpen]=useState(false);
  const [mode,setMode]=useState('static');
  const [privacy,setPrivacy]=useState({});
  const [user,setUser]=useState(null);
  const [guest,setGuest]=useState(localProgress);
  const [workshopCompleted,setWorkshopCompleted]=useState(()=>{
    try {
      const saved=JSON.parse(localStorage.getItem(workshopProgressKey));
      return Array.isArray(saved) ? saved : [];
    } catch { return []; }
  });
  function recordWorkshop(id) {
    const updated=[...new Set([...workshopCompleted,id])];
    localStorage.setItem(workshopProgressKey,JSON.stringify(updated));
    setWorkshopCompleted(updated);
  }
  const [serverProgress,setServerProgress]=useState(null);
  const [serverError,setServerError]=useState('');
  useEffect(()=>{
    const change=()=>{setRoute(readPage());setOpen(false);window.scrollTo(0,0);};
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith('satl-draft-') && !key.startsWith('satl-draft-guest-')) localStorage.removeItem(key);
    }
    addEventListener('hashchange',change);
    api('status').then(status=>{if(status.mode==='server') {setPrivacy(status);setMode('server');return api('me').then(data=>setUser(data.user));}}).catch(()=>{});
    return ()=>removeEventListener('hashchange',change);
  },[]);
  useEffect(()=>{document.documentElement.dataset.theme=theme;localStorage.setItem('satl-theme',theme);},[theme]);
  const userRef=useRef(user);
  userRef.current=user;
  async function refresh(account=userRef.current) {
    try {
      const data = await api('progress');
      if (userRef.current===account) {setServerProgress(data);setServerError('');}
    } catch(err) {if(userRef.current===account)setServerError(err.message);}
  }
  useEffect(()=>{setServerProgress(null);setServerError('');if(user && !user.consentRequired)refresh(user);},[user]);
  function record(entry) {
    setGuest(previous=>{
      const completed=entry.passed?[...new Set([...previous.completed,entry.task])]:previous.completed;
      const updated={completed,history:[entry,...previous.history].slice(0,30)};
      localStorage.setItem('satl-progress',JSON.stringify(updated));
      return updated;
    });
  }
  const progress = user ? serverProgress || {completed:[],history:[]} : guest;
  const sections={
    dashboard:<Dashboard {...progress} workshopCompleted={workshopCompleted}/>,
    map:<LearningMap completed={progress.completed} workshopCompleted={workshopCompleted}/>,
    catalog:<Catalog completed={progress.completed} workshopCompleted={workshopCompleted}/>,
    incidents:<IncidentCatalog/>,
    incident:route.incident && <Incident key={route.incident.id} item={route.incident}/>,
    workshop:route.workshop && <Workshop key={route.workshop.id} module={route.workshop} panel={route.panel} onQuizPassed={recordWorkshop}/>,
    lesson:route.task && <Lecture lesson={route.task} completed={progress.completed}/>,
    practice:route.task && <Practice key={(user?.email || 'guest')+':'+route.task.id} lesson={route.task} theme={theme} mode={mode} user={user} record={record} onServerProgress={refresh}/>,
    profile:<Profile mode={mode} user={user} progress={progress} workshopCompleted={workshopCompleted} onAuth={setUser} version={privacy.consentVersion}/>,
    privacy:<Privacy operator={privacy.operator}/>,
    consent:<Consent operator={privacy.operator} version={privacy.consentVersion}/>
  };
  const sectionName=['privacy','consent'].includes(route.page)?'Персональные данные':route.page==='lesson'?'Лекция':route.page==='workshop'?'Модуль':route.page==='incident'?'Инциденты':navigation.find(([id])=>id===route.page)?.[1];
  return <div className="shell"><a className="skip" href="#main-content" onClick={event=>{event.preventDefault();document.querySelector('main').focus();}}>К содержанию</a>
    <aside className={'sidebar'+(open?' sidebar-open':'')}>
      <a className="brand" href="#dashboard"><span><Terminal size={23}/></span><strong>Satl Academy</strong></a>
      <nav aria-label="Основная навигация">{navigation.map(([id,label,Icon])=><a key={id} aria-current={route.page===id || (id==='incidents' && route.page==='incident') || (id==='catalog' && ['lesson','workshop'].includes(route.page))?'page':undefined} href={'#'+id}><Icon size={19}/>{label}</a>)}</nav>
      <a className="repo" href="https://github.com/gnutov95/educate_platform"><GitFork size={18}/> Репозиторий</a>
    </aside>
    <div className="main-column"><header className="topbar"><button className="icon menu" aria-expanded={open} aria-label="Меню" onClick={()=>setOpen(!open)}><Menu size={21}/></button><div><GraduationCap size={19}/><span>Обучение</span><ChevronRight size={15}/><strong>{sectionName}</strong></div><button className="icon theme" aria-label={theme==='dark'?'Светлая тема':'Тёмная тема'} onClick={()=>setTheme(theme==='dark'?'light':'dark')}>{theme==='dark'?<Sun size={20}/>:<Moon size={20}/>}</button><a className="icon profile" href="#profile" aria-label="Мой профиль"><UserRound size={19}/></a></header>
    <main id="main-content" tabIndex="-1">{serverError && <p className="error card" role="alert">{serverError}</p>}{sections[route.page]}</main><footer className="privacy-footer"><a href="#privacy">Политика обработки персональных данных</a></footer></div>
  </div>;
}

createRoot(document.getElementById('root')).render(<App/>);
