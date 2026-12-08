// Run only against a live local MongoDB + auth/projects/reviews/gateway deployment:
// npm run dev:api (terminal 1) and npm run test:integration (terminal 2)
import test from 'node:test';
import assert from 'node:assert/strict';
const endpoint='http://localhost:4000/graphql';
async function graphql(query,variables={},cookie=''){
  const response=await fetch(endpoint,{method:'POST',headers:{'content-type':'application/json',...(cookie?{cookie}:{})},body:JSON.stringify({query,variables})});
  assert.equal(response.status,200,`Unexpected HTTP status from gateway: ${response.status}`);
  const result=await response.json();
  return {result,cookie:response.headers.get('set-cookie')};
}
const nonce=`${Date.now()}${Math.floor(Math.random()*10000)}`;
const reg=`mutation Reg($username:String!,$email:String!,$password:String!){register(username:$username,email:$email,password:$password){id username email}}`;
const current=`query { currentUser {id username email} }`;
const create=`mutation($input:CreateProjectInput!){createProject(input:$input){id title techStack}}`;
const feature=`mutation($projectId:ID!,$title:String!,$description:String!){addFeatureRequest(projectId:$projectId,title:$title,description:$description){id title status}}`;
const draft=`mutation($projectId:ID!,$title:String!,$description:String!){submitDraft(projectId:$projectId,title:$title,description:$description){id status}}`;
function sid(raw){return raw?.split(';')[0]||'';}

test('live: session cookies, workflow, ownership isolation and logout',async()=>{
  const alice=await graphql(reg,{username:`alice_${nonce}`,email:`alice_${nonce}@example.test`,password:'RealTestPassword!2026'});
  assert.ok(alice.result.data?.register?.id,JSON.stringify(alice.result));
  assert.match(alice.cookie||'',/httponly/i);
  assert.match(alice.cookie||'',/samesite=lax/i);
  const aliceCookie=sid(alice.cookie);
  assert.match(aliceCookie,/devpilot.sid=/);
  const me=await graphql(current,{},aliceCookie);assert.match(me.result.data?.currentUser?.email||'',/@example\.test/);
  const unauth=await graphql('query {myProjects {id}}');
  assert.equal(unauth.result.errors?.[0]?.extensions?.code,'UNAUTHENTICATED');
  const project=await graphql(create,{input:{title:'Test software project',description:'Integration test',techStack:['React','MongoDB']}},aliceCookie);
  const id=project.result.data?.createProject?.id;assert.ok(id,JSON.stringify(project.result));
  const f=await graphql(feature,{projectId:id,title:'Add login',description:'Use secure session cookies'},aliceCookie);
  assert.equal(f.result.data?.addFeatureRequest?.status,'open');
  const featureId=f.result.data.addFeatureRequest.id;
  const featureUpdated=await graphql(
    'mutation($id:ID!){updateFeatureRequest(id:$id,title:"Add secure login",description:"Require an HttpOnly cookie",status:"in_progress"){title status}}',
    {id:featureId},aliceCookie);
  assert.equal(featureUpdated.result.data?.updateFeatureRequest?.status,'in_progress');
  const d=await graphql(draft,{projectId:id,title:'Login v1',description:'export function login() {}'},aliceCookie);
  assert.equal(d.result.data?.submitDraft?.status,'submitted');
  const draftId=d.result.data.submitDraft.id;
  const fetchedDraft=await graphql('query($id:ID!){draft(id:$id){id description}}',{id:draftId},aliceCookie);
  assert.ok(fetchedDraft.result.data?.draft?.description);
  const initialReviews=await graphql('query($projectId:ID!){reviewHistory(projectId:$projectId){id}}',{projectId:id},aliceCookie);
  assert.equal(initialReviews.result.data?.reviewHistory?.length,0);
  const history=await graphql('query($projectId:ID!){draftHistory(projectId:$projectId){title status}}',{projectId:id},aliceCookie);
  assert.equal(history.result.data?.draftHistory?.length,1);
  const own=await graphql('query{myProjects{id title}}',{},aliceCookie);
  assert.ok(own.result.data.myProjects.some(p=>p.id===id));
  const bob=await graphql(reg,{username:`bob_${nonce}`,email:`bob_${nonce}@example.test`,password:'RealTestPassword!2026'});
  assert.ok(bob.result.data?.register?.id);
  const forbidden=await graphql('query($id:ID!){project(id:$id){id title}}',{id},sid(bob.cookie));
  assert.equal(forbidden.result.errors?.[0]?.extensions?.code,'FORBIDDEN');
  const forbiddenDraft=await graphql('query($id:ID!){draft(id:$id){id}}',{id:draftId},sid(bob.cookie));
  assert.equal(forbiddenDraft.result.errors?.[0]?.extensions?.code,'FORBIDDEN');
  const forbiddenReviews=await graphql('query($projectId:ID!){reviewHistory(projectId:$projectId){id}}',{projectId:id},sid(bob.cookie));
  assert.equal(forbiddenReviews.result.errors?.[0]?.extensions?.code,'FORBIDDEN');
  const forbiddenFeatureUpdate=await graphql('mutation($id:ID!){deleteFeatureRequest(id:$id)}',{id:featureId},sid(bob.cookie));
  assert.equal(forbiddenFeatureUpdate.result.errors?.[0]?.extensions?.code,'FORBIDDEN');
  const deleteFeature=await graphql('mutation($id:ID!){deleteFeatureRequest(id:$id)}',{id:featureId},aliceCookie);
  assert.equal(deleteFeature.result.data?.deleteFeatureRequest,true);
  const logout=await graphql('mutation{logout}',{},aliceCookie);assert.equal(logout.result.data?.logout,true);
  const after=await graphql(current,{},aliceCookie);assert.equal(after.result.data?.currentUser,null);
});
