// A constrained JSON Schema contract plus application-level citation checks.
// No dynamic code execution or model-provided HTML is ever accepted.
export const reviewJsonSchema = {
  type:'object',additionalProperties:false,
  required:['summary','confidence','issues'],
  properties:{
    summary:{type:'string',minLength:15,maxLength:900},
    confidence:{type:'number',minimum:0,maximum:1},
    issues:{type:'array',minItems:0,maxItems:6,items:{
      type:'object',additionalProperties:false,
      required:['title','severity','explanation','suggestion','citationIds'],
      properties:{
        title:{type:'string',minLength:4,maxLength:150},
        severity:{type:'string',enum:['low','medium','high']},
        explanation:{type:'string',minLength:12,maxLength:1100},
        suggestion:{type:'string',minLength:10,maxLength:1100},
        citationIds:{type:'array',minItems:1,maxItems:4,items:{type:'string'}}
      }
    }}
  }
};

const isText=(value,min,max)=>typeof value==='string'&&value.trim().length>=min&&value.length<=max;
export function validateGeneratedReview(raw, evidence) {
  const errors=[];
  let input=raw;
  if (typeof raw==='string') {
    try {input=JSON.parse(raw);}catch {return {ok:false,errors:['Model response is not valid JSON']};}
  }
  if (!input || typeof input!=='object' || Array.isArray(input))
    return {ok:false,errors:['Review must be a JSON object']};
  if(Object.keys(input).some(k=>!['summary','confidence','issues'].includes(k))) errors.push('Unexpected fields in review');
  if(!isText(input.summary,15,900))errors.push('Invalid summary');
  if(typeof input.confidence!=='number'||!Number.isFinite(input.confidence)||input.confidence<0||input.confidence>1)
    errors.push('Confidence must be 0 through 1');
  if(!Array.isArray(input.issues)||input.issues.length>6)errors.push('Expected 0–6 issues');
  const ids=new Set(evidence.map(e=>e.id));
  if(Array.isArray(input.issues)) input.issues.forEach((issue,i)=>{
    if(!issue||typeof issue!=='object'||Array.isArray(issue)){errors.push('Issue '+i+' is not an object');return;}
    if(Object.keys(issue).some(k=>!['title','severity','explanation','suggestion','citationIds'].includes(k)))errors.push('Unexpected issue fields');
    if(!isText(issue.title,4,150))errors.push('Invalid issue title at '+i);
    if(!['low','medium','high'].includes(issue.severity))errors.push('Invalid severity at '+i);
    if(!isText(issue.explanation,12,1100))errors.push('Invalid explanation at '+i);
    if(!isText(issue.suggestion,10,1100))errors.push('Invalid suggestion at '+i);
    if(!Array.isArray(issue.citationIds)||issue.citationIds.length<1||issue.citationIds.length>4||
      issue.citationIds.some(id=>typeof id!=='string'||!ids.has(id)))
      errors.push('Unrecognized or missing source citation at '+i);
  });
  // Reflection: duplicate findings usually signal low-quality generation.
  if(Array.isArray(input.issues)){
    const titles=input.issues.filter(x=>x && typeof x.title==='string').map(x=>x.title.trim().toLowerCase());
    if(new Set(titles).size!==titles.length)errors.push('Duplicate findings');
  }
  if(errors.length)return {ok:false,errors};
  const normalized={summary:input.summary.trim(),confidence:input.confidence,
    issues:input.issues.map(issue=>({
      title:issue.title.trim(),severity:issue.severity,explanation:issue.explanation.trim(),
      suggestion:issue.suggestion.trim(),citationIds:[...new Set(issue.citationIds)]
    }))};
  return {ok:true,value:normalized,errors:[]};
}
