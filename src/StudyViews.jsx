import React, {useState} from 'react';
import {Activity, BookOpen, Check, ChevronDown, ChevronRight, Clock3, Code2, Compass, Database, FlaskConical, Layers3, Map, Network, Rocket, Server, ShieldCheck} from 'lucide-react';
import {academyArt} from './art.js';
import {lessons} from './content.js';
import {curriculum} from './curriculum.js';

const stages=[
  {icon:Compass,color:'mint',art:'systems'},
  {icon:Layers3,color:'violet',art:'containers'},
  {icon:Network,color:'blue',art:'proxy'},
  {icon:Server,color:'amber',art:'incident'},
  {icon:Rocket,color:'pink',art:'delivery'}
];
const plans={
  3:['20–25 ч/нед.','Основы и один проект'],
  6:['12–16 ч/нед.','Полный маршрут с повторением и разбором инцидентов'],
  12:['7–10 ч/нед.','Специализация и портфолио']
};

function TopicRow({icon:Icon, title, href, status, tone='neutral'}) {
  const content=<><span className="study-row-icon"><Icon size={17}/></span><span className="study-row-title">{title}</span><span className="study-status" data-status={tone}>{status}</span>{href && <ChevronRight className="study-row-chevron" size={16}/>}</>;
  return <li>{href?<a className="study-row" href={href}>{content}</a>:<div className="study-row">{content}</div>}</li>;
}

export function LearningMap({completed,workshopCompleted}) {
  const [plan,setPlan]=useState(6);
  const [selected,setSelected]=useState(0);
  const {level,goal,modules}=curriculum[selected];
  const stage=stages[selected];
  const Icon=stage.icon;
  const available=modules.filter(([,id])=>id).length;
  return <div className="study-map">
    <header className="study-hero">
      <div><span className="study-hero-icon"><Map size={21}/></span><h1>Карта обучения</h1><p>От устройства Linux до эксплуатации распределённых сервисов.</p></div>
      <img src={academyArt.proxy} alt="" width="768" height="512"/>
    </header>

    <section className="card pace-card" aria-label="Темп обучения">
      <div className="pace-label"><span className="study-row-icon"><Clock3 size={20}/></span><h2>Темп обучения</h2></div>
      <div className="pace-options">{[3,6,12].map(months=><button type="button" key={months} aria-pressed={plan===months} onClick={()=>setPlan(months)}>{months} мес.</button>)}</div>
      <p><strong>{plans[plan][0]}</strong><span>{plans[plan][1]}</span></p>
    </section>

    <section className="map-journey" aria-labelledby="map-journey-title">
      <h2 id="map-journey-title">Уровни подготовки</h2>
      <div className="stage-picker" aria-label="Выбрать уровень">
        {curriculum.map((item,i)=>{
          const ItemIcon=stages[i].icon;
          return <button type="button" key={item.level} data-color={stages[i].color} aria-pressed={selected===i} aria-controls="level-program" onClick={()=>setSelected(i)}>
            <span className="stage-icon"><ItemIcon size={20}/></span><span>{item.level}</span>
          </button>;
        })}
      </div>
    </section>

    <section id="level-program" className="card stage-program" data-color={stage.color} aria-labelledby="stage-level-title">
      <header className="stage-program-head">
        <div><span className="stage-icon"><Icon size={21}/></span><h2 id="stage-level-title">{level}</h2><p>{goal}</p></div>
        <img src={academyArt[stage.art]} alt="" width="768" height="512"/>
      </header>
      <div className="stage-program-body">
        <div className="study-section-title"><h3>Программа уровня</h3><span>{available} из {modules.length} модулей доступны</span></div>
        <ul className="study-rows map-topics">
          {modules.map(([title,id])=>{
            const done=id && workshopCompleted.includes(id);
            return <TopicRow key={title} title={title} icon={done?Check:id?BookOpen:Clock3} href={id?'#workshop/'+id:null} status={done?'Тест зачтён':id?'Доступен':'В плане'} tone={done?'done':id?'open':'neutral'}/>;
          })}
          {selected===1 && <TopicRow title="SQL для диагностики сервисов" icon={Database} href="#lesson/filter" status={completed.length+'/'+lessons.length+' навыков'} tone="open"/>}
        </ul>
      </div>
    </section>
  </div>;
}

export function ProgressHeader({mode,user,progress,workshopCompleted}) {
  return <>
    <header className="study-hero profile-hero">
      <div><span className="study-hero-icon"><Activity size={21}/></span><h1>Мой прогресс</h1><p>{mode==='server' && user ? user.email : 'Прогресс сохраняется в этом браузере.'}</p></div>
      <img src={academyArt.data} alt="" width="768" height="512"/>
    </header>
    <section className="profile-summary" aria-label="Сводка обучения">
      {[
        [Database,progress.completed.length+'/'+lessons.length,'Навыки SQL','violet'],
        [ShieldCheck,workshopCompleted.length,'Зачтённые тесты курсов','mint'],
        [FlaskConical,progress.history.length,'Последние попытки SQL','amber']
      ].map(([Icon,value,label,color])=><div className="card profile-stat" key={label} data-color={color}>
        <span className="stage-icon"><Icon size={21}/></span><div><strong>{value}</strong><span>{label}</span></div>
      </div>)}
    </section>
  </>;
}

export function ProgressPanels({progress}) {
  const completed=progress.completed.length;
  return <div className="profile-panels">
    <section className="card profile-panel" aria-labelledby="skill-panel-title">
      <div className="profile-panel-head"><div><span className="course-meta">SQL для диагностики сервисов</span><h2 id="skill-panel-title">Освоено навыков · {completed}/{lessons.length}</h2></div><span className="profile-percent">{Math.round(completed/lessons.length*100)}%</span></div>
      <progress className="study-progress" aria-label="Освоено навыков SQL" value={completed} max={lessons.length}/>
      <ul className="study-rows">{lessons.map(lesson=>{
        const done=progress.completed.includes(lesson.id);
        return <TopicRow key={lesson.id} title={lesson.skill} icon={done?Check:Code2} href={'#lesson/'+lesson.id} status={done?'Освоено':'К изучению'} tone={done?'done':'neutral'}/>;
      })}</ul>
    </section>
    <section className="card profile-panel" aria-labelledby="history-panel-title">
      <div className="profile-panel-head"><div><span className="course-meta">Практика SQL</span><h2 id="history-panel-title">История попыток</h2></div></div>
      {progress.history.length?<div className="attempt-list">{progress.history.map((entry,i)=>{
        const title=lessons.find(lesson=>lesson.id===entry.task)?.title || entry.task;
        const time=new Date(entry.time);
        return <details className="attempt" key={entry.time+'-'+i}>
          <summary><span className="study-row-icon"><Code2 size={17}/></span><span className="attempt-copy"><strong>{title}</strong><time dateTime={entry.time}>{time.toLocaleString('ru')}</time></span>
            <span className="study-status" data-status={entry.passed?'done':'retry'}>{entry.passed?'Зачёт':'Не зачтено'}</span><ChevronDown className="attempt-chevron" size={16}/></summary>
          <pre>{entry.source}</pre>
        </details>;
      })}</div>:<div className="history-empty"><span className="stage-icon"><FlaskConical size={23}/></span><h3>Пока нет попыток</h3><p>Здесь появятся решения и результаты проверки.</p><a className="button primary" href="#practice/filter">Открыть практику SQL</a></div>}
    </section>
  </div>;
}
