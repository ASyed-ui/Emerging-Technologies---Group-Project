import React,{useEffect,useMemo,useState} from 'react';
import {gql} from '@apollo/client';
import {useMutation,useQuery} from '@apollo/client/react';
import './styles.css';
import './feature-actions.css';

// This remote intentionally DOES NOT instantiate ApolloClient. The Shell passes its one client.
const MY_PROJECTS=gql`query MyProjects {myProjects{id title description techStack createdAt owner{id username}}}`;
const FEATURE_REQUESTS=gql`query FeatureRequests($projectId:ID!){featureRequests(projectId:$projectId){id title description status createdAt submittedBy{id username}}}`;
const DRAFT_HISTORY=gql`query DraftHistory($projectId:ID!){draftHistory(projectId:$projectId){id title description status createdAt submittedBy{id username}}}`;
const CREATE_PROJECT=gql`mutation CreateProject($input:CreateProjectInput!){createProject(input:$input){id title description techStack createdAt}}`;
const ADD_FEATURE=gql`mutation AddFeatureRequest($projectId:ID!,$title:String!,$description:String!){addFeatureRequest(projectId:$projectId,title:$title,description:$description){id title status}}`;
const UPDATE_FEATURE=gql`mutation UpdateFeatureRequest($id:ID!,$title:String!,$description:String!,$status:String!){updateFeatureRequest(id:$id,title:$title,description:$description,status:$status){id title status}}`;
const DELETE_FEATURE=gql`mutation DeleteFeatureRequest($id:ID!){deleteFeatureRequest(id:$id)}`;
const SUBMIT_DRAFT=gql`mutation SubmitDraft($projectId:ID!,$title:String!,$description:String!){submitDraft(projectId:$projectId,title:$title,description:$description){id title status}}`;

const dateValue=(value)=>{const dt=new Date(value);return Number.isNaN(dt.valueOf())?'—':dt.toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'});};
function Notice({message,type='info'}){return message?<p className={'pj-notice pj-'+type} role={type==='error'?'alert':'status'}>{message}</p>:null;}
function CreateProject({client,onCreated}){
  const [title,setTitle]=useState('');const [description,setDescription]=useState('');const [techStack,setTechStack]=useState('React, GraphQL, MongoDB');
  const [create,{loading}]=useMutation(CREATE_PROJECT,{client});const [message,setMessage]=useState('');
  async function submit(event){event.preventDefault();setMessage('');try{
    const input={title:title.trim(),description:description.trim(),techStack:techStack.split(',').map(s=>s.trim()).filter(Boolean)};
    const result=await create({variables:{input},refetchQueries:['MyProjects'],awaitRefetchQueries:true});
    setTitle('');setDescription('');onCreated(result.data.createProject.id);
  }catch(err){setMessage(err.message);}}
  return <form className="pj-panel pj-form" onSubmit={submit}>
    <div className="pj-eyebrow">NEW WORKSPACE</div><h2>Create a project</h2><p className="pj-muted">Turn a product idea into an organized feature and implementation workflow.</p>
    <label>Project title<input required maxLength={120} value={title} onChange={e=>setTitle(e.target.value)} placeholder="e.g. Customer Support API"/></label>
    <label>Description<textarea required maxLength={2000} value={description} onChange={e=>setDescription(e.target.value)} placeholder="Describe the goal and scope of this project" rows={3}/></label>
    <label>Technology stack (comma separated)<input value={techStack} onChange={e=>setTechStack(e.target.value)} placeholder="React, Node.js, MongoDB"/></label>
    <Notice message={message} type="error"/>
    <button type="submit" className="pj-primary" disabled={loading}>{loading?'Creating…':'+ Create project'}</button>
  </form>;
}
function Workspace({projectId,client}){
  const [tab,setTab]=useState('features');const [featureTitle,setFeatureTitle]=useState('');const [featureDescription,setFeatureDescription]=useState('');
  const [draftTitle,setDraftTitle]=useState('');const [draftDescription,setDraftDescription]=useState('');
  const [editing,setEditing]=useState(null);
  const [notification,setNotification]=useState('');
  const {data:featuresData,loading:featuresLoading,error:featuresError,refetch:refetchFeatures}=useQuery(FEATURE_REQUESTS,{client,variables:{projectId},fetchPolicy:'cache-and-network'});
  const {data:draftsData,loading:draftsLoading,error:draftsError,refetch:refetchDrafts}=useQuery(DRAFT_HISTORY,{client,variables:{projectId},fetchPolicy:'cache-and-network'});
  const [addFeature,{loading:adding}]=useMutation(ADD_FEATURE,{client});
  const [updateFeature,{loading:updating}]=useMutation(UPDATE_FEATURE,{client});
  const [deleteFeature,{loading:deleting}]=useMutation(DELETE_FEATURE,{client});
  const [submitDraft,{loading:submitting}]=useMutation(SUBMIT_DRAFT,{client});
  async function createFeature(event){event.preventDefault();setNotification('');try{
    await addFeature({variables:{projectId,title:featureTitle.trim(),description:featureDescription.trim()}});
    setFeatureTitle('');setFeatureDescription('');await refetchFeatures();setNotification('Feature request added.');setTab('features');
  }catch(err){setNotification(err.message);}}
  async function createDraft(event){event.preventDefault();setNotification('');try{
    await submitDraft({variables:{projectId,title:draftTitle.trim(),description:draftDescription.trim()}});
    setDraftTitle('');setDraftDescription('');await refetchDrafts();setNotification('Implementation draft submitted and added to history.');setTab('drafts');
  }catch(err){setNotification(err.message);}}
  async function saveFeature(event){event.preventDefault();if(!editing)return;setNotification('');try{
    await updateFeature({variables:{id:editing.id,title:editing.title,description:editing.description,status:editing.status}});
    setEditing(null);await refetchFeatures();setNotification('Feature updated.');
  }catch(err){setNotification(err.message);}}
  async function removeFeature(id){if(!window.confirm('Delete this feature request? This cannot be undone.'))return;setNotification('');try{
    await deleteFeature({variables:{id}});await refetchFeatures();setNotification('Feature removed.');
    if(editing?.id===id)setEditing(null);
  }catch(err){setNotification(err.message);}}
  const features=featuresData?.featureRequests||[];const drafts=draftsData?.draftHistory||[];
  return <section className="pj-workspace pj-panel" aria-label="Selected project workspace">
    <header className="pj-workspace-head"><div><div className="pj-eyebrow">PROJECT WORKFLOW</div><h2>Feature requests &amp; drafts</h2><p className="pj-muted">Every item belongs to the selected project. Access is checked in the Projects Service.</p></div>
    <div className="pj-metrics"><div><strong>{features.length}</strong><span>Features</span></div><div><strong>{drafts.length}</strong><span>Drafts</span></div></div></header>
    <div className="pj-actions" role="group" aria-label="Workflow views"><button type="button" aria-pressed={tab==='features'} onClick={()=>setTab('features')}>Feature requests</button><button type="button" aria-pressed={tab==='drafts'} onClick={()=>setTab('drafts')}>Draft history</button></div>
    <Notice message={notification} type={notification.toLowerCase().includes('error')?'error':'info'}/>
    {tab==='features'?<>
      <form className="pj-card pj-form" onSubmit={createFeature}><h3>Add feature request</h3>
        <label>Feature title<input required maxLength={120} value={featureTitle} onChange={e=>setFeatureTitle(e.target.value)} placeholder="e.g. Add project search"/></label>
        <label>Requirement details<textarea required value={featureDescription} onChange={e=>setFeatureDescription(e.target.value)} rows={3} placeholder="User story or acceptance criteria"/></label>
        <button type="submit" className="pj-primary" disabled={adding}>{adding?'Saving…':'Add feature request'}</button>
      </form>
      <div className="pj-listhead"><h3>Feature backlog</h3><button type="button" onClick={()=>refetchFeatures()}>Refresh</button></div>
      {editing&&<form className="pj-card pj-form" onSubmit={saveFeature}><h3>Edit feature request</h3>
        <label>Title<input required maxLength={120} value={editing.title} onChange={e=>setEditing({...editing,title:e.target.value})}/></label>
        <label>Description<textarea required maxLength={20000} value={editing.description} onChange={e=>setEditing({...editing,description:e.target.value})}/></label>
        <label>Status<select value={editing.status} onChange={e=>setEditing({...editing,status:e.target.value})}><option value="open">Open</option><option value="in_progress">In progress</option><option value="submitted">Submitted</option></select></label>
        <div className="pj-edit-actions"><button className="pj-primary" type="submit" disabled={updating}>{updating?'Saving…':'Save changes'}</button><button type="button" onClick={()=>setEditing(null)}>Cancel</button></div>
      </form>}
      {featuresLoading&&!features.length?<p className="pj-muted">Loading feature requests…</p>:featuresError?<Notice message={featuresError.message} type="error"/>:!features.length?<p className="pj-empty">No features yet. Add the first request above.</p>:<div className="pj-items">{features.map(item=><article className="pj-item" key={item.id}><div><strong>{item.title}</strong><p>{item.description}</p><small>{dateValue(item.createdAt)} · {item.submittedBy?.username||'Developer'}</small><div className="pj-edit-actions"><button type="button" onClick={()=>setEditing({...item})}>Edit</button><button type="button" disabled={deleting} onClick={()=>removeFeature(item.id)}>Delete</button></div></div><span className="pj-chip">{item.status.replace('_',' ')}</span></article>)}</div>}
    </>:<>
      <form className="pj-card pj-form" onSubmit={createDraft}><h3>Submit an implementation draft</h3>
        <label>Draft title<input required maxLength={120} value={draftTitle} onChange={e=>setDraftTitle(e.target.value)} placeholder="e.g. API route implementation v1"/></label>
        <label>Implementation draft<textarea className="pj-code" required value={draftDescription} onChange={e=>setDraftDescription(e.target.value)} rows={7} placeholder={'// Paste code, design notes, or an implementation proposal\nfunction doWork() { ... }'}/></label>
        <button type="submit" className="pj-primary" disabled={submitting}>{submitting?'Submitting…':'Submit draft'}</button>
      </form>
      <div className="pj-listhead"><h3>Draft history</h3><button type="button" onClick={()=>refetchDrafts()}>Refresh</button></div>
      {draftsLoading&&!drafts.length?<p className="pj-muted">Loading draft history…</p>:draftsError?<Notice message={draftsError.message} type="error"/>:!drafts.length?<p className="pj-empty">No drafts yet. Submit the first draft above.</p>:<div className="pj-items">{drafts.map(item=><article className="pj-item pj-draft" key={item.id}><div className="pj-item-top"><strong>{item.title}</strong><span className="pj-chip">{item.status}</span></div><pre>{item.description}</pre><small>{dateValue(item.createdAt)} · {item.submittedBy?.username||'Developer'}</small></article>)}</div>}
    </>}
  </section>;
}
export default function ProjectsPage({currentUser,client}){
  const [selectedId,setSelectedId]=useState(null);
  const {data,loading,error,refetch}=useQuery(MY_PROJECTS,{client,skip:!currentUser,fetchPolicy:'cache-and-network'});
  const projects=data?.myProjects||[];
  useEffect(()=>{if(projects.length&&(!selectedId||!projects.some(p=>p.id===selectedId)))setSelectedId(projects[0].id);},[projects,selectedId]);
  const selected=useMemo(()=>projects.find(p=>p.id===selectedId),[projects,selectedId]);
  if(!currentUser)return <section className="pj-root mx-auto"><p>Sign in to create and manage projects.</p></section>;
  return <main className="pj-root mx-auto">
    <header className="pj-hero"><div><span className="pj-eyebrow">YOUR DEVELOPMENT COMMAND CENTRE</span><h1>Projects that <em>move forward.</em></h1><p>Plan work, record feature requests, submit drafts, and keep every iteration discoverable.</p></div><span className="pj-active"><i/> Active session · {currentUser.username}</span></header>
    <div className="pj-layout"><aside className="pj-sidebar"><section className="pj-panel pj-listpanel"><div className="pj-listhead"><h2>My projects</h2><button type="button" onClick={()=>refetch()}>↻</button></div>
      {loading&&!projects.length?<p className="pj-muted">Loading projects…</p>:error?<Notice message={error.message} type="error"/>:!projects.length?<p className="pj-empty">Your project list is empty. Create one below.</p>:<div className="pj-projectlist">{projects.map(p=><button type="button" className="pj-project" key={p.id} aria-pressed={p.id===selectedId} onClick={()=>setSelectedId(p.id)}><strong>{p.title}</strong><small>{p.techStack.slice(0,3).join(' · ')||'No technologies yet'}</small></button>)}</div>}</section>
      <CreateProject client={client} onCreated={async id=>{await refetch();setSelectedId(id);}}/>
    </aside>
    <div className="pj-main">{selected?<><section className="pj-panel pj-selected"><span className="pj-eyebrow">CURRENT PROJECT</span><h2>{selected.title}</h2><p>{selected.description}</p><div className="pj-tags">{selected.techStack.map(t=><span key={t}>{t}</span>)}</div><small>Created {dateValue(selected.createdAt)}</small></section><Workspace key={selectedId} projectId={selectedId} client={client}/></>:<section className="pj-panel pj-selected"><h2>Start with a project</h2><p>Your feature backlog and implementation drafts will appear here once you create a project.</p></section>}</div></div>
  </main>;
}
