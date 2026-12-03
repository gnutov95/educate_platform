import React, {useEffect, useState} from 'react';
import {ArrowRight, Box, Clock3, Mic, Network, Package, ShieldCheck} from 'lucide-react';
import {courseArt} from './art.js';

const stages = [
  ['hardening','Защитить агент',ShieldCheck],
  ['offline-build','Собрать комплект',Box],
  ['isolated-networks','Проверить сеть',Network],
  ['linux-fleet','Подготовить парк',Package],
  ['devops-interview','Защитить решение',Mic]
];

export const polarisIcons=Object.fromEntries(stages.map(([id,,Icon])=>[id,Icon]));

export function PolarisPath({current}) {
  return <section className="polaris-path" aria-label="Проект Полярис">
    {!current && <img src={courseArt('polaris')} alt="" width="960" height="640"/>}
    <div>
      <h3>Проект «Полярис»</h3>
      {!current && <p>Подготовь выпуск агента для изолированного Linux-парка и защити решение о поставке.</p>}
      <ol>{stages.map(([id,label,Icon])=><li key={id}>
        <a href={'#workshop/'+id} aria-current={current===id?'step':undefined}><Icon aria-hidden="true" size={16}/> {label}</a>
      </li>)}</ol>
    </div>
  </section>;
}

const phases = [
  [120,'Уточни цель и ограничения'],
  [180,'Обоснуй решение'],
  [120,'Назови проверки и план отката'],
  [60,'Подведи итог']
];
const totalSeconds=phases.reduce((sum,[length])=>sum+length,0);

export function InterviewTimer() {
  const [startedAt,setStartedAt]=useState(null);
  const [elapsed,setElapsed]=useState(0);
  const remaining=totalSeconds-elapsed;
  useEffect(()=>{
    if (startedAt===null) return;
    const timer=setInterval(()=>{
      const seconds=Math.min(totalSeconds,Math.floor((Date.now()-startedAt)/1000));
      setElapsed(seconds);
      if (seconds===totalSeconds) clearInterval(timer);
    },250);
    return ()=>clearInterval(timer);
  },[startedAt]);

  function start() {
    setElapsed(0);
    setStartedAt(Date.now());
  }

  function reset() {
    setStartedAt(null);
    setElapsed(0);
  }

  let checkpoint=0;
  const phase=phases.find(([length])=>{
    checkpoint+=length;
    return elapsed<checkpoint;
  });
  const minutes=String(Math.floor(remaining/60)).padStart(2,'0');
  const seconds=String(remaining%60).padStart(2,'0');

  return <section className="card polaris-timer" aria-label="Репетиция собеседования">
    <div><Clock3 size={20} aria-hidden="true"/><h3>Репетиция собеседования</h3></div>
    <p role="timer" aria-label="Оставшееся время">{minutes}:{seconds}</p>
    <p role="status">{remaining===0?'Время вышло. Сверь ответ с рубрикой защиты.':startedAt===null?'8 минут на ответ по сценарию «Полярис».':phase[1]}</p>
    {startedAt===null || remaining===0
      ? <button className="button primary" onClick={start}>{startedAt===null?'Запустить таймер':'Начать заново'}</button>
      : <button className="button outline" onClick={reset}>Сбросить таймер</button>}
    <a className="polaris-lab-link" href="#workshop/devops-interview/lab">Финальная защита <ArrowRight size={16} aria-hidden="true"/></a>
  </section>;
}
