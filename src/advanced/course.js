export {lesson as l, task as t} from '../course-cases.js';

export function course(fields, lessons, practices, questions, lab) {
  return {
    ...fields,
    labScript:'advanced.sh',
    labNote:'Стенд работает с локальными артефактами учебной поставки. Системные службы и сетевые настройки хоста менять не нужно.',
    lessons, practices, lab,
    quiz:questions.map(([prompt,choices,answer,explanation])=>({prompt,choices,answer,explanation}))
  };
}
