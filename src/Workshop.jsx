import React, {useEffect, useRef, useState} from 'react';
import {BookOpen, Box, Check, ChevronDown, ChevronRight, ClipboardCheck, Code2, GitFork, List, Network, Package, Terminal, Timer} from 'lucide-react';
import {workshops} from './workshops.js';
import {curriculum} from './curriculum.js';
import {courseArt} from './art.js';
import {InterviewTimer, PolarisPath, polarisIcons} from './Polaris.jsx';
import {practiceCount, verifyArtifact} from './course-cases.js';

const liveLabs={
  'rhel-rpm':'rpm', 'dns-mail':'dns', 'http-edge':'edge',
  'managed-k8s':'kubernetes', 'service-mesh':'istio',
  'data-operations':'databases', serverless:'lambda'
};

const byId=new Map(workshops.map(module=>[module.id,module]));
const brands={docker:'docker',compose:'docker',git:'git',remotes:'git',python:'python',nginx:'nginx','go-probe':'go'};
const toolIcons={docker:Box,compose:Box,deb:Package,artifact:Package,git:GitFork,remotes:GitFork,networks:Network,protocols:Network,nginx:Network,python:Code2,'go-probe':Code2};
const courseTone=(id)=>Object.hasOwn(polarisIcons,id)?'polaris':['docker','compose','nginx','networks','protocols'].includes(id)?'ocean':['git','remotes','delivery','artifact','deb'].includes(id)?'sunset':'violet';

export const workshopProgressKey = 'satl-workshop-quiz-v1';

export function matchingWorkshopGroups(levelFilter, query) {
  return curriculum.filter(({level})=>!levelFilter || levelFilter===level).map(({level,modules})=>({
    level,
    available:modules.map(([,id])=>byId.get(id)).filter(module=>
      module && [module.id,module.title,module.topic,module.summary].join(' ').toLocaleLowerCase('ru').includes(query))
  }));
}

export function WorkshopCards({completed, groups, sqlCard}) {
  return groups.map(({level,available})=>{
    const extra=level==='Junior'?sqlCard:null;
    if (!available.length && !extra) return null;
    return <section key={level} className="catalog-level">
      <div className="catalog-section-title"><h2>{level}</h2><span>{available.length+Number(Boolean(extra))} в каталоге</span></div>
      {level==='Advanced' && <PolarisPath/>}
    <div className="workshop-cards">{available.map(module=>{
        const Icon=polarisIcons[module.id] || toolIcons[module.id] || Terminal;
        return <article className="course card tool-card" data-tone={courseTone(module.id)} key={module.id}>
          <div className="course-cover"><img src={courseArt(module.id)} alt="" width="768" height="512" loading="lazy"/><span className="cover-icon">{brands[module.id]?<img className="course-brand" src={import.meta.env.BASE_URL+'art/icons/'+brands[module.id]+'.svg'} alt="" width="23" height="23" loading="lazy"/>:<Icon size={23}/>}</span></div>
          <div className="course-body"><span className="course-meta">{level} · {module.topic}</span><h3>{module.title}</h3><p>{module.summary}</p></div>
          <div className="course-footer"><span><BookOpen size={16}/> {module.lessons.length} {module.lessons.length===3 || module.lessons.length===4?'лекции':'лекций'}</span><span><Timer size={16}/> {module.duration} мин</span>
            <span><Terminal size={16}/> {practiceCount(module)} {practiceCount(module)===1?'практика':'практик'}</span>
            {completed.includes(module.id) && <span className="success"><Check size={16}/> Тест зачтён</span>}
            <a href={'#workshop/'+module.id}>Открыть курс</a>
          </div>
        </article>;
      })}{extra}</div>
    </section>;
  });
}

function CasePractice({module,task}) {
  const draftKey='satl-case-v1/'+module.id+'/'+task.id;
  const [draft,setDraft]=useState(()=>localStorage.getItem(draftKey) || '');
  const [result,setResult]=useState(null);
  const [hint,setHint]=useState(false);
  const [model,setModel]=useState(false);
  function check(event) {
    event.preventDefault();
    let value;
    try {
      value=JSON.parse(draft);
    } catch {
      setResult({message:'Введи корректный JSON. Строки и имена полей заключай в двойные кавычки.'});
      return;
    }
    const error=verifyArtifact(value,task.expected);
    setResult(error?{message:error}:{passed:true,message:'Зачёт. Результат соответствует условию.'});
  }
  return <section className="card lecture workshop-lesson case-practice">
    <p className="course-meta">Интерактивная практика · JSON</p><h2>{task.title}</h2><p>{task.task}</p>
    <h3>Входные данные</h3><pre>{JSON.stringify(task.input,null,2)}</pre>
    <form onSubmit={check}>
      <label htmlFor="case-answer">Результат в формате JSON</label>
      <textarea id="case-answer" value={draft} rows={5} spellCheck={false} autoCapitalize="off" maxLength={8192}
        onChange={event=>{const value=event.target.value;setDraft(value);setResult(null);localStorage.setItem(draftKey,value);}}/>
      <div className="case-actions">
        <button className="button primary">Проверить результат</button>
        {!hint && <button type="button" className="button outline" onClick={()=>setHint(true)}>Подсказка</button>}
        {hint && !model && <button type="button" className="button outline" onClick={()=>setModel(true)}>Показать эталон</button>}
      </div>
    </form>
    {result && <p className={result.passed?'success':'failure'} role="status">{result.message}</p>}
    {hint && <p>{task.hint}</p>}
    {model && <><h3>Эталонный результат</h3><pre>{JSON.stringify(task.expected,null,2)}</pre></>}
  </section>;
}

function Lab({module, task, exercise}) {
  const [hints,setHints]=useState(0);
  const script=exercise?module.id+'-drills.sh':module.labScript || module.id+'.sh';
  const workspace='satl-'+(exercise || module.id);
  const selector=exercise?exercise+' ':module.labScript?module.id+' ':'';
  return <section className="card lecture workshop-lesson">
    <h2>{exercise?task.title:'Локальная лаборатория'}</h2><p>{task.task}</p>
    <p>Понадобится Linux или WSL с Bash{module.tools && ', '+module.tools} и стандартными GNU-утилитами. Сохрани файл рядом с будущей рабочей папкой.</p>
    <a className="button outline" href={import.meta.env.BASE_URL+'labs/'+script} download={script}>Скачать {script}</a>
    {module.labScript && <p>{module.labNote || 'Проверка использует локальные учебные данные. Для этой лаборатории достаточно Bash и Python 3.'}</p>}
    {!exercise && liveLabs[module.id] && <p><a href={'https://github.com/gnutov95/educate_platform/blob/main/docs/live-operations.md#'+liveLabs[module.id]}>Открыть инструкцию к расширенному стенду</a></p>}
    <h3>Подготовка</h3><pre>{'bash '+script+' setup '+selector+workspace+'\ncd '+workspace}</pre>
    {!exercise && module.images && <><p>Подготовь образы для лаборатории.</p><pre>{module.images.map(image=>'docker pull '+image).join('\n')}</pre></>}
    <p>Выполни задание в созданной папке. Чтобы начать заново, передай команде setup имя новой папки.</p>
    <h3>Проверка из рабочей папки</h3><pre>{'bash ../'+script+' check '+selector+'.'}</pre>
    {hints>0 && <ol>{task.hints.slice(0,hints).map(hint=><li key={hint}>{hint}</li>)}</ol>}
    {hints===task.hints.length+1 && <><h3>Разбор решения</h3>{exercise && module.drillFile && <p>Содержимое {module.drillFile}</p>}<pre>{task.solution}</pre><p>Из рабочей папки запусти команду проверки и сравни её вывод со своим результатом.</p></>}
    {hints<=task.hints.length && <button className="button outline" onClick={()=>setHints(hints+1)}>Открыть подсказку {hints+1}/{task.hints.length+1}</button>}
    <p><a href={module.source}>{module.sourceName}</a></p>
  </section>;
}

function WorkshopQuiz({module,onQuizPassed}) {
  const [answers,setAnswers]=useState({});
  const [submitted,setSubmitted]=useState(false);
  const score=module.quiz.filter((item,i)=>answers[i]===item.answer).length;
  function grade(event) {
    event.preventDefault();
    setSubmitted(true);
    if (score===module.quiz.length) onQuizPassed(module.id);
  }
  return <section className="card lecture workshop-lesson">
    <h2>Проверка знаний</h2><p>Зачёт теста сохраняется в браузере. Результат лаборатории проверяется локальной командой.</p>
    <form onSubmit={grade}>
      {module.quiz.map((item,i)=><fieldset key={item.prompt}>
        <legend>{item.prompt}</legend>
        {item.choices.map((choice,j)=><label key={choice}><input type="radio" name={'question-'+i} checked={answers[i]===j} required onChange={()=>{setAnswers({...answers,[i]:j});setSubmitted(false);}}/>{choice}</label>)}
        {submitted && <p className={answers[i]===item.answer?'success':'failure'}>{answers[i]===item.answer?'Верно. ':'Нужно повторить. '}{item.explanation}</p>}
      </fieldset>)}
      <button className="button primary">Проверить ответы</button>
      {submitted && <p role="status">{score===module.quiz.length?'Тест зачтён':'Попробуй ещё раз'} · {score}/{module.quiz.length}</p>}
    </form>
  </section>;
}

export function Workshop({module,panel,onQuizPassed}) {
  const base='#workshop/'+module.id+'/';
  const pages=[
    ...module.lessons.map((lesson,i)=>({id:'lesson-'+(i+1),title:lesson.title,lesson})),
    {id:'lab',title:'Локальная лаборатория',task:module.lab},
    ...(module.drills || []).map(task=>({id:task.id,title:task.title,task,exercise:task.id})),
    ...(module.practices || []).map(practice=>({id:practice.id,title:practice.title,practice})),
    {id:'quiz',title:'Проверка знаний'}
  ];
  const index=Math.max(0,pages.findIndex(page=>page.id===panel));
  const current=pages[index];
  const [menuOpen,setMenuOpen]=useState(false);
  const heading=useRef(null);
  useEffect(()=>{heading.current?.focus({preventScroll:true});},[current.id]);
  const links=(items,Icon,numbered=false)=>items.map((page,position)=><li key={page.id}>
    <a href={base+page.id} aria-current={current.id===page.id?'page':undefined} onClick={()=>setMenuOpen(false)}>
      <span className="outline-marker" aria-hidden="true">{numbered?String(position+1).padStart(2,'0'):<Icon size={15}/>}</span>
      <span>{page.title}</span><ChevronRight className="outline-chevron" size={13}/>
    </a>
  </li>);
  return <><a className="back" href="#catalog">Каталог курсов</a>
    <header className="workshop-banner" data-tone={courseTone(module.id)}>
      <div><span className="course-meta">{module.topic}</span><h1 ref={heading} tabIndex="-1">{module.title}</h1><p className="lead">{module.summary}</p>{module.related && <p className="incident-link"><a href={module.related.href}>{module.related.label}</a></p>}</div>
      <img src={courseArt(module.id)} alt="" width="768" height="512"/>
    </header>
    {Object.hasOwn(polarisIcons,module.id) && <PolarisPath current={module.id}/>}
    <div className="workshop-layout">
      <nav className="card workshop-index" aria-label="Оглавление курса">
        <button type="button" className="workshop-menu" aria-expanded={menuOpen} onClick={()=>setMenuOpen(!menuOpen)}><List size={18}/> Оглавление курса <ChevronDown size={16}/></button>
        <div className="outline-desktop-title"><List size={17}/> Оглавление курса</div>
        <div className={menuOpen?'workshop-links opened':'workshop-links'}>
          <div className="outline-group"><h2><BookOpen size={15}/> Лекции <span>{module.lessons.length}</span></h2><ol role="list">{links(pages.filter(page=>page.lesson),BookOpen,true)}</ol></div>
          <div className="outline-group"><h2><Terminal size={15}/> Практика</h2><ul role="list">{links(pages.filter(page=>page.task || page.practice),Terminal)}</ul></div>
          <div className="outline-group"><h2><ClipboardCheck size={15}/> Итоги</h2><ul role="list">{links(pages.filter(page=>page.id==='quiz'),ClipboardCheck)}</ul></div>
        </div>
      </nav>
      <div className="workshop-page" key={current.id}>
        {current.lesson && <article className="card lecture workshop-lesson">
          <p className="course-meta">Лекция {index+1} из {module.lessons.length}</p><h2>{current.title}</h2>
          {current.lesson.sections.map(([title,body])=><section key={title}><h3>{title}</h3><p>{body}</p></section>)}<pre>{current.lesson.example}</pre>
        </article>}
        {module.id==='devops-interview' && current.id==='lesson-6' && <InterviewTimer/>}
        {current.task && <Lab module={module} task={current.task} exercise={current.exercise}/>}
        {current.practice && <CasePractice module={module} task={current.practice}/>}
        {current.id==='quiz' && <WorkshopQuiz module={module} onQuizPassed={onQuizPassed}/>}
        <nav className="lesson-pager" aria-label="Навигация по курсу">
          {index>0 && <a className="button outline" href={base+pages[index-1].id}>Назад</a>}
          {index<pages.length-1 && <a className="button primary" href={base+pages[index+1].id}>Далее</a>}
        </nav>
      </div>
    </div>
  </>;
}
