// The Projects subgraph remains the authorization authority for project-owned drafts.
// The Review service forwards the HttpOnly session cookie; it never receives an API key.
export async function projectsQuery(projectsUrl, cookie, query, variables) {
  const response=await fetch(projectsUrl,{
    method:'POST',headers:{'content-type':'application/json',cookie},
    body:JSON.stringify({query,variables}),signal:AbortSignal.timeout(12000)
  });
  if(!response.ok)throw new Error('Projects subgraph unavailable (HTTP '+response.status+')');
  const body=await response.json();
  if(body.errors?.length){
    const code=body.errors[0].extensions?.code;
    const err=new Error(body.errors[0].message||'Projects authorization failed');
    err.code=['UNAUTHENTICATED','FORBIDDEN','NOT_FOUND','BAD_USER_INPUT'].includes(code)?code:'PROJECTS_ERROR';
    throw err;
  }
  return body.data;
}
export async function getOwnedDraft(projectsUrl,cookie,id){
  const result=await projectsQuery(projectsUrl,cookie,
    'query OwnedDraft($id:ID!){draft(id:$id){id projectId title description status}}',{id});
  if(!result.draft)throw Object.assign(new Error('Draft not found'),{code:'NOT_FOUND'});
  return result.draft;
}
export async function ensureProjectAccess(projectsUrl,cookie,id){
  const result=await projectsQuery(projectsUrl,cookie,
    'query ReviewProject($id:ID!){project(id:$id){id}}',{id});
  if(!result.project)throw Object.assign(new Error('Project not found'),{code:'NOT_FOUND'});
}
