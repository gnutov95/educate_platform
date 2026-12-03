import {lesson, task} from '../course-cases.js';

export {lesson as l, task as t};

export function course(fields, lessons, practices, questions, lab) {
  return {
    ...fields, lessons, practices,
    quiz:questions.map(([prompt,choices,answer,explanation])=>({prompt,choices,answer,explanation})),
    labScript:'roadmap.sh', tools:'Python 3',
    labNote:'Стенд проверяет локальные артефакты и учебные данные. Платный облачный аккаунт не нужен.',
    lab
  };
}
