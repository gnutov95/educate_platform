import React, {useEffect, useRef, useState, lazy, Suspense} from 'react';
import {createRoot} from 'react-dom/client';
import {Activity, BookOpen, Check, ChevronRight, CircleHelp, Code2, Database, FlaskConical, GitFork, GraduationCap, LayoutDashboard, Map, Menu, Moon, Sun, Terminal, Timer, UserRound} from 'lucide-react';
import {lessons, orders} from './content.js';
import {workshops} from './workshops.js';
import {curriculum} from './curriculum.js';
import {Workshop, WorkshopCards, workshopProgressKey} from './Workshop.jsx';
import {Incident, IncidentCatalog} from './Incidents.jsx';
import {incidents} from './incidents.js';
import './style.css';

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
  const [page, task] = location.hash.slice(1).split('/');
  const workshop=workshops.find(module=>module.id===task);
  if (page==='workshop' && !workshop) return {page:'catalog'};
  const incident=incidents.find(item=>item.id===task);
  if (page==='incident') return incident ? {page,incident} : {page:'incidents'};
  return {workshop,page:navigation.some(([id])=>id===page) || ['lesson','workshop'].includes(page) ? page : 'dashboard', task:lessons.find(lesson=>lesson.id===task) || lessons[0]};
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

function InfrastructureArt() {
  return <svg className="infra" viewBox="0 0 450 250" fill="none" aria-hidden="true">
    <defs>
      <pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" stroke="#bec8ff" strokeOpacity=".16"/></pattern>
      <linearGradient id="edge" x2="1" y2="1" gradientUnits="objectBoundingBox"><stop stopColor="#dbe4ff"/><stop offset="1" stopColor="#9983ff"/></linearGradient>
    </defs>
    <path d="M0 0H450V250H0z" fill="url(#grid)"/>
    <g stroke="#aab1ff" strokeWidth="1.6" strokeDasharray="5 6"><path d="M75 132l124 70 132-74M187 66l118-4 66 49-6 83M121 61l35 22m104 34 72-39"/></g>
    <g stroke="url(#edge)" strokeWidth="1.5" strokeLinejoin="round">
      <path d="M139 96l86-48 92 50-89 50z" fill="#8d84fa"/><path d="M139 96v54l89 52v-54z" fill="#5452c7"/><path d="M228 148l89-50v55l-89 49z" fill="#373394"/>
      <path d="M139 116l89 51 89-49m-178 16 89 51 89-49" opacity=".65"/>
      <path d="M188 96l36-20 37 20-36 21z" fill="#343181"/><path d="m212 95 8 5 12-8m5 9 7-4" stroke="#bdfde4" strokeWidth="2"/>
      <path d="m66 116 25-14 28 15-26 15z" fill="#9a8fff"/><path d="M66 116v20l27 15v-19zm27 16 26-15v19l-26 15z" fill="#5650be"/>
      <path d="m349 140 24-14 28 15-26 15z" fill="#9a8fff"/><path d="M349 140v20l26 15v-19zm26 16 26-15v19l-26 15z" fill="#5650be"/>
      <path d="m287 47 21-12 23 13-22 12z" fill="#b0a8ff"/><path d="M287 47v14l22 13V60zm22 13 22-12v14l-22 12z" fill="#5650be"/>
    </g>
    <g fill="#bafce6"><circle cx="120" cy="62" r="3"/><circle cx="364" cy="194" r="3"/><circle cx="262" cy="158" r="2"/><circle cx="270" cy="153" r="2"/><circle cx="278" cy="149" r="2"/></g>
  </svg>;
}

function CourseCard({completed}) {
  return <article className="course card">
    <div className="course-icon"><Database size={24}/></div>
    <div className="course-body"><span className="course-meta">Junior · Наблюдаемость</span>
    <h3>SQL для диагностики сервисов</h3><p>От отдельных HTTP-ошибок до сводки для дежурного инженера.</p></div>
    <div className="course-footer"><span><BookOpen size={16}/> {lessons.length} лекций</span><span><Code2 size={16}/> {lessons.length} практик</span><a href={'#lesson/'+(lessons.find(l=>!completed.includes(l.id)) || lessons[0]).id}>Открыть курс</a></div>
  </article>;
}

function Dashboard({completed, history, workshopCompleted}) {
  const next = lessons.find(l=>!completed.includes(l.id)) || lessons[0];
  const beginner=curriculum[0].modules;
  const nextWorkshop=beginner.find(([,id])=>id && !workshopCompleted.includes(id));
  const nextHref=nextWorkshop && (workshopCompleted.length || !history.length) ? '#workshop/'+nextWorkshop[1] : '#lesson/'+next.id;
  const hasProgress=workshopCompleted.length || history.length;
  return <>
    <section className="hero">
      <InfrastructureArt/>
      <div className="hero-content">
        <span className="hero-kicker"><Terminal size={17}/> Satl Academy</span>
        <h1>DevOps начинается<br/>с практики.</h1>
        <p>Разбирайся в работе сервисов, исследуй ошибки и подтверждай навыки на реальных инструментах.</p>
        <div className="hero-actions"><a className="button white" href={nextHref}>{hasProgress ? 'Продолжить обучение' : 'Начать обучение'}</a><a className="button ghost" href="#map">Карта обучения</a></div>
      </div>
    </section>
    <section className="metrics" aria-label="Статистика">
      {[[Database,completed.length+'/'+lessons.length,'Навыки SQL'],[FlaskConical,history.length,'Последние попытки'],[Activity,workshopCompleted.length+'/'+beginner.length,'Тесты Beginner']].map(([Icon,value,label])=><div className="card metric" key={label}><span className="metric-icon"><Icon size={20}/></span><div><strong>{value}</strong><span>{label}</span></div></div>)}
    </section>
    <div className="dashboard-grid">
      <section><h2>Практика SQL</h2><CourseCard completed={completed}/><p className="incident-link"><a href="#incidents">Разобрать инцидент на дежурстве</a></p></section>
      <section><h2>Твой маршрут</h2><div className="card route">{lessons.map(lesson=><a href={'#lesson/'+lesson.id} key={lesson.id}><span className={completed.includes(lesson.id)?'done':''}>{completed.includes(lesson.id)?<Check size={15}/>:<Code2 size={15}/>}</span><div><strong>{lesson.title}</strong><small>{lesson.skill}</small></div><ChevronRight size={16}/></a>)}</div></section>
    </div>
  </>;
}

function LearningMap({completed, workshopCompleted}) {
  const [plan,setPlan] = useState(6);
  return <><h1>Карта обучения</h1><p className="lead">От устройства Linux до эксплуатации распределённых сервисов.</p>
    <div className="plan card"><h2>Интенсив</h2><div className="tabs">{[3,6,12].map(months=><button type="button" key={months} aria-pressed={plan===months} onClick={()=>setPlan(months)}>{months} мес.</button>)}</div><p>{({3:'20–25 ч/нед. · основы и один проект',6:'12–16 ч/нед. · полный маршрут с повторением и разбором инцидентов',12:'7–10 ч/нед. · специализация и портфолио'})[plan]}</p></div>
    <div className="level-list">{curriculum.map(({level,goal,modules})=><section className="card level" key={level}>
      <h2>{level}</h2><p>{goal}</p>
      {level==='Junior' && <p><a href="#lesson/filter">SQL для диагностики сервисов</a> · {completed.length}/{lessons.length} навыков</p>}
      <details open={level==='Beginner'}>
        <summary>Программа уровня</summary>
        <ul>{modules.map(([title,id])=><li key={title}>
          {id?<a href={'#workshop/'+id}>{title}</a>:title}
          <small>{id?(workshopCompleted.includes(id)?'Тест зачтён':'Доступен'):'Запланирован'}</small>
        </li>)}</ul>
      </details>
    </section>)}</div>
  </>;
}

function LessonNavigation({lesson, completed}) {
  return <nav className="lesson-nav card" aria-label="Лекции модуля">{lessons.map(item=><a key={item.id} href={'#lesson/'+item.id} aria-current={item.id===lesson.id?'page':undefined}>{completed.includes(item.id)?<Check size={16}/>:<BookOpen size={16}/>} {item.title}</a>)}</nav>;
}

function Lecture({lesson,completed}) {
  return <><a className="back" href="#catalog">Каталог / SQL для диагностики</a>
    <h1>{lesson.title}</h1><p className="lead">{lesson.summary}</p>
    <div className="lesson-layout"><LessonNavigation lesson={lesson} completed={completed}/><article className="card lecture">
      <div className="lecture-meta"><Timer size={17}/> {lesson.duration} мин <span>·</span> {lesson.skill}</div>
      {lesson.sections.map(([heading,body],index)=><section key={heading}><h2>{heading}</h2><p>{body}</p>{index===1 && lessons.indexOf(lesson)<3 && <><div className="flow" aria-label="Логический порядок операций SQL">{['FROM','WHERE','GROUP BY','HAVING','SELECT','ORDER BY'].map(step=><code key={step}>{step}</code>)}</div><p className="muted">Логический порядок обработки. Оптимизатор базы может выбрать другой порядок физических операций.</p></>}</section>)}
      <h2>Разбор запроса</h2><pre>{lesson.example}</pre>
      <p><a href="https://www.postgresql.org/docs/current/queries-table-expressions.html">Документация PostgreSQL по табличным выражениям</a></p>
      <a className="button primary" href={'#practice/'+lesson.id}>Перейти к практике</a>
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
  const draftKey = 'satl-draft-'+(user?.email || 'guest')+'-'+lesson.id;
  const [source,setSource]=useState(()=>localStorage.getItem(draftKey) ?? lesson.starter);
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
  function save(value) { setSource(value); localStorage.setItem(draftKey,value); }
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

function Profile({mode,user,progress,onAuth}) {
  const [register,setRegister]=useState(false);
  const [message,setMessage]=useState('');
  const [pending,setPending]=useState(false);
  async function authenticate(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setMessage(''); setPending(true);
    try {
      const data=await api(register?'register':'login',{email:form.get('email'),password:form.get('password')});
      onAuth(data.user);
    } catch(err) {setMessage(err.message);}
    finally {setPending(false);}
  }
  return <><h1>Мой прогресс</h1>
    {mode==='server' && <section className="card account">
      {user ? <><p>{user.email}</p><button className="button outline" onClick={async()=>{try{await api('logout',{});onAuth(null);}catch(err){setMessage(err.message);}}}>Выйти</button></>:
        <><h2>{register?'Регистрация':'Вход'}</h2><form onSubmit={authenticate}><label>Email<input name="email" type="email" autoComplete="email" required/></label><label>Пароль<input name="password" type="password" autoComplete={register?'new-password':'current-password'} minLength="10" maxLength="128" required/></label><button className="button primary" disabled={pending}>{register?'Создать аккаунт':'Войти'}</button></form><button type="button" className="text-button" onClick={()=>{setRegister(!register);setMessage('');}}>{register?'Уже есть аккаунт':'Создать аккаунт'}</button></>}
      {message && <p className="failure" role="alert">{message}</p>}
    </section>}
    {mode==='static' && <p className="lead">Прогресс сохраняется в этом браузере.</p>}
    <section className="card progress"><h2>Освоено навыков · {progress.completed.length}/{lessons.length}</h2><progress value={progress.completed.length} max={lessons.length}/><ul>{lessons.map(lesson=><li key={lesson.id}>{progress.completed.includes(lesson.id)?<Check size={18}/>:<Code2 size={18}/>} <a href={'#lesson/'+lesson.id}>{lesson.skill}</a></li>)}</ul></section>
    <section className="card progress"><h2>История попыток</h2>{progress.history.length ? progress.history.map((entry,i)=><details key={entry.time+'-'+i}><summary>{lessons.find(l=>l.id===entry.task)?.title} · {entry.passed?'Зачёт':'Не зачтено'} · {new Date(entry.time).toLocaleString('ru')}</summary><pre>{entry.source}</pre></details>):<p>После первой проверки здесь появится решение и его результат.</p>}</section>
  </>;
}

function App() {
  const [route,setRoute]=useState(readPage);
  const [theme,setTheme]=useState(()=>localStorage.getItem('satl-theme')==='dark'?'dark':'light');
  const [open,setOpen]=useState(false);
  const [mode,setMode]=useState('static');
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
    addEventListener('hashchange',change);
    api('status').then(status=>{if(status.mode==='server') {setMode('server');return api('me').then(data=>setUser(data.user));}}).catch(()=>{});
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
  useEffect(()=>{setServerProgress(null);setServerError('');if(user)refresh(user);},[user]);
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
    catalog:<><h1>Каталог курсов</h1><p className="lead">Лекции и практические задания по DevOps.</p><div className="catalog"><WorkshopCards completed={workshopCompleted}/><CourseCard completed={progress.completed}/></div></>,
    incidents:<IncidentCatalog/>,
    incident:route.incident && <Incident key={route.incident.id} item={route.incident}/>,
    workshop:route.workshop && <Workshop key={route.workshop.id} module={route.workshop} onQuizPassed={recordWorkshop}/>,
    lesson:route.task && <Lecture lesson={route.task} completed={progress.completed}/>,
    practice:route.task && <Practice key={(user?.email || 'guest')+':'+route.task.id} lesson={route.task} theme={theme} mode={mode} user={user} record={record} onServerProgress={refresh}/>,
    profile:<Profile mode={mode} user={user} progress={progress} onAuth={setUser}/>
  };
  const sectionName=route.page==='lesson'?'Лекция':route.page==='workshop'?'Модуль':route.page==='incident'?'Инциденты':navigation.find(([id])=>id===route.page)?.[1];
  return <div className="shell"><a className="skip" href="#main-content" onClick={event=>{event.preventDefault();document.querySelector('main').focus();}}>К содержанию</a>
    <aside className={'sidebar'+(open?' sidebar-open':'')}>
      <a className="brand" href="#dashboard"><span><Terminal size={23}/></span><strong>Satl Academy</strong></a>
      <nav aria-label="Основная навигация">{navigation.map(([id,label,Icon])=><a key={id} aria-current={route.page===id || (id==='incidents' && route.page==='incident') || (id==='catalog' && ['lesson','workshop'].includes(route.page))?'page':undefined} href={'#'+id}><Icon size={19}/>{label}</a>)}</nav>
      <a className="repo" href="https://github.com/gnutov95/educate_platform"><GitFork size={18}/> Репозиторий</a>
    </aside>
    <div className="main-column"><header className="topbar"><button className="icon menu" aria-expanded={open} aria-label="Меню" onClick={()=>setOpen(!open)}><Menu size={21}/></button><div><GraduationCap size={19}/><span>Обучение</span><ChevronRight size={15}/><strong>{sectionName}</strong></div><button className="icon theme" aria-label={theme==='dark'?'Светлая тема':'Тёмная тема'} onClick={()=>setTheme(theme==='dark'?'light':'dark')}>{theme==='dark'?<Sun size={20}/>:<Moon size={20}/>}</button><a className="icon profile" href="#profile" aria-label="Мой профиль"><UserRound size={19}/></a></header>
    <main id="main-content" tabIndex="-1">{serverError && <p className="error card" role="alert">{serverError}</p>}{sections[route.page]}</main></div>
  </div>;
}

createRoot(document.getElementById('root')).render(<App/>);
