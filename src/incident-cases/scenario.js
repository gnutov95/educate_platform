export function scenario(level, fields, diagnosis, fix, verify) {
  const {course, ...incident}=fields;
  return {...incident,level,diagnosis,fix,verify,
    next:'#workshop/'+course,nextLabel:'Курс по теме инцидента'};
}
