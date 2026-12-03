import React, {useState} from 'react';
import {Activity, ClipboardList, FileSearch} from 'lucide-react';
import {incidents} from './incidents.js';
import {academyArt} from './art.js';

const incidentArt={queue:academyArt.incident,gateway:academyArt.proxy,disk:academyArt.shell};

const progressKey='satl-incidents-v1';
const steps=['Определи причину','Выбери действие','Подтверди восстановление'];
const fields=['diagnosis','fix','verify'];

function readCompleted() {
  try {
    const data=JSON.parse(localStorage.getItem(progressKey));
    return Array.isArray(data)?data:[];
  } catch { return []; }
}

export function IncidentCatalog() {
  const completed=readCompleted();
  return <><h1>Тренажёр инцидентов</h1><p className="lead">Возьми тикет дежурного, собери улики и восстанови сервис в учебном сценарии.</p>
    <div className="incident-cards">{incidents.map(item=><article className="card incident-card incident-cover-card" key={item.id}>
      <img src={incidentArt[item.id]} alt="" width="768" height="512" loading="lazy"/>
      <span className="course-icon"><Activity size={22}/></span><p className="course-meta">{item.topic}</p>
      <h2>{item.title}</h2><p>{item.report}</p>
      {completed.includes(item.id) && <p className="success">Расследование завершено</p>}
      <a className="button primary" href={'#incident/'+item.id}>Открыть тикет</a>
    </article>)}</div></>;
}

export function Incident({item}) {
  const [viewed,setViewed]=useState([]);
  const [active,setActive]=useState(null);
  const [step,setStep]=useState(0);
  const [choice,setChoice]=useState(null);
  const [feedback,setFeedback]=useState(null);
  function restart() {
    setViewed([]);setActive(null);setStep(0);setChoice(null);setFeedback(null);
  }
  function open(index) {
    setActive(index);
    setViewed(previous=>previous.includes(index)?previous:[...previous,index]);
  }
  function submit(event) {
    event.preventDefault();
    if (choice===null) return;
    if (step===0 && !item.signals.every(index=>viewed.includes(index))) {
      setFeedback('Для обоснованного диагноза нужны дополнительные наблюдения. Открой другие источники улик.');
      return;
    }
    const detail=item[fields[step]][choice][1];
    if (choice!==item.answer[step]) {
      setFeedback(detail);
      return;
    }
    const next=step+1;
    setStep(next);setChoice(null);setFeedback(detail);
    if (next===steps.length) {
      localStorage.setItem(progressKey,JSON.stringify([...new Set([...readCompleted(),item.id])]));
    }
  }
  const done=step===steps.length;
  return <><a className="back" href="#incidents">Все инциденты</a><h1>{item.title}</h1><p className="lead">{item.report}</p>
    <div className="incident-layout">
      <section className="card incident-card"><h2><ClipboardList size={19}/> Хронология</h2><ol>{item.timeline.map(event=><li key={event}>{event}</li>)}</ol></section>
      <section className="card incident-card"><h2><FileSearch size={19}/> Источники улик</h2>
        <div className="incident-evidence">{item.evidence.map(([label],index)=><button className="button outline" key={label} aria-pressed={active===index} onClick={()=>open(index)}>{label}</button>)}</div>
        {active!==null && <pre aria-label={item.evidence[active][0]}>{item.evidence[active][1]}</pre>}
      </section>
    </div>
    <section className="card incident-card">
      {feedback && <p role="status">{feedback}</p>}
      {done?<><h2>Инцидент закрыт</h2><p>{item.after}</p><h3>Разбор</h3><p>{item.lesson}</p>
        <div className="incident-evidence"><a className="button primary" href={item.next}>{item.nextLabel}</a><button className="button outline" onClick={restart}>Пройти заново</button></div></>:
        <form onSubmit={submit}>
          <fieldset><legend>{steps[step]}</legend>{item[fields[step]].map(([label],index)=><label key={label}><input type="radio" name="decision" checked={choice===index} required onChange={()=>{setChoice(index);setFeedback(null);}}/>{label}</label>)}</fieldset>
          <button className="button primary">Проверить решение</button>
        </form>}
    </section>
  </>;
}
