import React, {useState} from 'react';
import {BookOpen, Check, Terminal, Timer} from 'lucide-react';
import {workshops} from './workshops.js';
import {curriculum} from './curriculum.js';

const byId=new Map(workshops.map(module=>[module.id,module]));

export const workshopProgressKey = 'satl-workshop-quiz-v1';

export function WorkshopCards({completed}) {
  return curriculum.map(({level,modules})=>{
    const available=modules.map(([,id])=>byId.get(id)).filter(Boolean);
    if (!available.length) return null;
    return <section key={level}>
      <h2>{level}</h2>
      <div className="workshop-cards">{available.map(module=><article className="course card" key={module.id}>
        <div className="course-icon"><Terminal size={23}/></div>
        <div className="course-body"><span className="course-meta">{level} · {module.topic}</span><h3>{module.title}</h3><p>{module.summary}</p></div>
        <div className="course-footer"><span><BookOpen size={16}/> {module.lessons.length} лекции</span><span><Timer size={16}/> {module.duration} мин</span>
          {completed.includes(module.id) && <span className="success"><Check size={16}/> Тест зачтён</span>}
          <a href={'#workshop/'+module.id}>Открыть курс</a>
        </div>
      </article>)}</div>
    </section>;
  });
}

export function Workshop({module, onQuizPassed}) {
  const [answers,setAnswers]=useState({});
  const [submitted,setSubmitted]=useState(false);
  const [hintCount,setHintCount]=useState(0);
  const [score,setScore]=useState(0);
  const script=module.id+'.sh';
  const workspace='satl-'+module.id;
  function grade(event) {
    event.preventDefault();
    const total=module.quiz.filter((item,i)=>answers[i]===item.answer).length;
    setScore(total);
    setSubmitted(true);
    if (total===module.quiz.length) onQuizPassed(module.id);
  }
  return <><a className="back" href="#catalog">Каталог курсов</a><h1>{module.title}</h1><p className="lead">{module.summary}</p>
    <div className="workshop-layout">
      <aside className="card workshop-index"><h2>В этом модуле</h2><ol>{module.lessons.map(lesson=><li key={lesson.title}>{lesson.title}</li>)}</ol><p>Локальная лаборатория и тест</p></aside>
      <div>
        {module.lessons.map(lesson=><article className="card lecture workshop-lesson" key={lesson.title}>
          <h2>{lesson.title}</h2>{lesson.sections.map(([title,body])=><section key={title}><h3>{title}</h3><p>{body}</p></section>)}<pre>{lesson.example}</pre>
        </article>)}
        <section className="card lecture workshop-lesson">
          <h2>Локальная лаборатория</h2><p>{module.lab.task}</p>
          <p>Понадобится Linux или WSL с Bash{module.tools && ', '+module.tools} и стандартными GNU-утилитами. Сохрани файл рядом с будущей рабочей папкой.</p>
          <a className="button outline" href={import.meta.env.BASE_URL+'labs/'+script} download={script}>Скачать {script}</a>
          <h3>Подготовка</h3><pre>{'bash '+script+' setup '+workspace+'\ncd '+workspace}</pre>
          {module.images && <><p>Подготовь образы для лаборатории.</p><pre>{module.images.map(image=>'docker pull '+image).join('\n')}</pre></>}
          <p>Выполни задание в созданной папке. Чтобы начать заново, передай команде setup имя новой папки.</p>
          <h3>Проверка из рабочей папки</h3><pre>{'bash ../'+script+' check .'}</pre>
          {hintCount>0 && <ol>{module.lab.hints.slice(0,hintCount).map(hint=><li key={hint}>{hint}</li>)}</ol>}
          {hintCount===5 && <><h3>Разбор решения</h3><pre>{module.lab.solution}</pre><p>Из рабочей папки запусти команду проверки и сравни её вывод со своим результатом.</p></>}
          {hintCount<5 && <button className="button outline" onClick={()=>setHintCount(hintCount+1)}>Открыть подсказку {hintCount+1}/5</button>}
          <p><a href={module.source}>{module.sourceName}</a></p>
        </section>
        <section className="card lecture workshop-lesson">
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
        </section>
      </div>
    </div>
  </>;
}
