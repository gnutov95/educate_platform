import {workflowQuiz} from './workflow-quiz.js';

export function workflowCourse(fields, lessons, practices, task, hints, code) {
  return {
    ...fields,
    tools:'Python 3',labScript:'workflow.sh',
    lessons,practices,quiz:workflowQuiz(fields.id),
    lab:{task,hints,solution:"cat > solution.py <<'PY'\n"+code+'\nPY'}
  };
}
