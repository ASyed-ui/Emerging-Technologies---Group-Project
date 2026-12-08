import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
const root=resolve(fileURLToPath(new URL('..',import.meta.url)));
const get=path=>readFileSync(resolve(root,path),'utf8');

test('project layout and documentation exist',()=>{
  for(const dir of ['gateway','auth-service','projects-service','review-service','shell','projects-app','ai-review-app']){
    assert.ok(existsSync(resolve(root,dir,'package.json')),dir);
  }
  for(const name of ['README.md','.env.example','.gitignore','compose.mongo.yml','docs/PRESENTATION_RUNBOOK.md','docs/ARCHITECTURE.md','docs/TESTING_AND_STATUS.md']){
    assert.ok(existsSync(resolve(root,name)),name);
  }
});
test('session auth is Mongo backed, HTTP-only and not JWT in localStorage',()=>{
  for(const svc of ['auth-service','projects-service']){
    const src=get(`${svc}/src/server.js`);
    assert.match(src,/MongoStore\.create/);assert.match(src,/saveUninitialized:\s*false/);assert.match(src,/httpOnly:true/);
    assert.match(src,/sameSite:'lax'/);assert.doesNotMatch(src,/jwt\.verify|localStorage/);
  }
  assert.match(get('auth-service/src/schema.js'),/bcrypt\.hash/);
  assert.match(get('auth-service/src/schema.js'),/bcrypt\.compare/);
  assert.match(get('auth-service/src/schema.js'),/req\.session\.regenerate/);
});
test('gateway forwards session cookie and set-cookie back to browser',()=>{
  const src=get('gateway/src/server.js');
  assert.match(src,/RemoteGraphQLDataSource/);assert.match(src,/willSendRequest/);
  assert.match(src,/request\.http\.headers\.set\('cookie'/);
  assert.match(src,/didReceiveResponse/);assert.match(src,/Set-Cookie/);
  assert.match(src,/credentials:true/);assert.match(src,/\/graphql/);
});
test('both federation subgraphs expose mandatory operations',()=>{
  const auth=get('auth-service/src/schema.js'),projects=get('projects-service/src/schema.js');
  for(const op of ['register','login','logout','currentUser']) assert.match(auth,new RegExp(op));
  for(const op of ['createProject','myProjects','addFeatureRequest','submitDraft','draftHistory']) assert.match(projects,new RegExp(op));
  assert.match(auth,/@key\(fields: "id"\)/);
  assert.match(projects,/resolvable:false/);
});
test('projects enforce ownership in service, not the gateway',()=>{
  const src=get('projects-service/src/guards.js');
  assert.match(src,/req\.session\?\.userId/);assert.match(src,/FORBIDDEN/);
  assert.match(src,/Project\.findById/);
  const schema=get('projects-service/src/schema.js');
  assert.ok((schema.match(/ownedProject\(/g)||[]).length>=5);
});
test('single ApolloClient owned by Shell and used via prop in Projects remote',()=>{
  assert.match(get('shell/src/client.js'),/new ApolloClient/);
  assert.match(get('shell/src/client.js'),/credentials:'include'/);
  assert.match(get('shell/src/App.jsx'),/client=\{client\}/);
  assert.doesNotMatch(get('projects-app/src/ProjectsPage.jsx'),/new ApolloClient/);
  assert.match(get('projects-app/src/ProjectsPage.jsx'),/useQuery/);
});
test('both remotes exposed and loaded with Module Federation',()=>{
  assert.match(get('shell/vite.config.js'),/projects.*remoteEntry\.js/);
  assert.match(get('shell/vite.config.js'),/aiReview.*remoteEntry\.js/);
  assert.match(get('projects-app/vite.config.js'),/\.\/ProjectsPage/);
  assert.match(get('ai-review-app/vite.config.js'),/\.\/AIReviewPage/);
  assert.match(get('shell/src/App.jsx'),/React\.lazy\(\(\)=>import\('projects\/ProjectsPage'\)\)/);
});
test('AI remote uses shared Apollo client and genuine review actions',()=>{
  const src=get('ai-review-app/src/AIReviewPage.jsx');
  assert.match(src,/reviewDraft/);assert.match(src,/reviewHistory/);assert.match(src,/decideReviewIssue/);
  assert.doesNotMatch(src,/new ApolloClient|fakeResponse/);
});
test('final project includes three subgraphs and grounded RAG validation',()=>{
  assert.match(get('gateway/src/server.js'),/name:'reviews'/);
  assert.match(get('review-service/src/engine.js'),/retrieve\(query/);
  assert.match(get('review-service/src/engine.js'),/validateGeneratedReview/);
  assert.match(get('review-service/src/engine.js'),/attempt<=2/);
  assert.match(get('review-service/src/projects-client.js'),/getOwnedDraft/);
  assert.match(get('review-service/src/schema.js'),/ensureProjectAccess/);
  assert.ok(existsSync(resolve(root,'review-service/knowledge/manifest.json')));
});
test('seed script, GraphQL live integration tests and docs are included',()=>{
  assert.ok(existsSync(resolve(root,'scripts/seed.mjs')));
  assert.ok(existsSync(resolve(root,'tests/integration.live.test.mjs')));
  assert.match(get('README.md'),/npm run dev/);
});
