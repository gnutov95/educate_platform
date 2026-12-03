export function lesson(title, introduction, method, verification, example) {
  return {title,sections:[['В рабочем сценарии',introduction],['Как действовать',method],['Чем подтвердить',verification]],example};
}

export function task(id,title,task,input,expected,hint) {
  return {id,title,task,input,expected,hint};
}

export function material(lessons,practices) {
  return {lessons,practices};
}

export function verifyArtifact(observed,expected,path='$') {
  if (Array.isArray(expected)) {
    if (!Array.isArray(observed)) return path+' — ожидался массив.';
    if (observed.length!==expected.length) return path+' — другое количество элементов.';
    for (let i=0;i<expected.length;i++) {
      const problem=verifyArtifact(observed[i],expected[i],path+'['+i+']');
      if (problem) return problem;
    }
  } else if (expected && typeof expected==='object') {
    if (!observed || typeof observed!=='object' || Array.isArray(observed)) return path+' — ожидался объект.';
    for (const [key,value] of Object.entries(expected)) {
      if (!Object.hasOwn(observed,key)) return path+'.'+key+' — отсутствует поле.';
      const problem=verifyArtifact(observed[key],value,path+'.'+key);
      if (problem) return problem;
    }
    const unexpected=Object.keys(observed).filter(key=>!Object.hasOwn(expected,key));
    if (unexpected.length) return path+' — поля вне контракта: '+unexpected.join(', ')+'.';
  } else if (!Object.is(observed,expected)) return path+' — значение не соответствует условию.';
  return null;
}

export function practiceCount(module) {
  return 1+(module.drills?.length || 0)+(module.practices?.length || 0);
}
