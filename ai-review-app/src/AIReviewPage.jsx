import React,{useEffect,useState} from 'react';
import {gql} from '@apollo/client';
import {useMutation,useQuery} from '@apollo/client/react';
import './styles.css';

// ApolloClient is owned by the Shell and passed to this independent remote.
const PROJECTS=gql`query AIProjects {myProjects{id title}}`;
const DRAFTS=gql`query AIDrafts($projectId:ID!){draftHistory(projectId:$projectId){id title description createdAt}}`;
const HISTORY=gql`query ReviewHistory($projectId:ID!){reviewHistory(projectId:$projectId){
  id projectId draftId draftTitle summary confidence retrievalMode model reflectionAttempts createdAt
  evidence{id sourceId title heading sourceUrl text score}
  issues{index title severity explanation suggestion citationIds decision decisionNote}
}}`;
const REVIEW=gql`mutation ReviewDraft($draftId:ID!){reviewDraft(draftId:$draftId){
  status reason review{
    id projectId draftId draftTitle summary confidence retrievalMode model reflectionAttempts createdAt
    evidence{id sourceId title heading sourceUrl text score}
    issues{index title severity explanation suggestion citationIds decision decisionNote}
  }
}}`;
const DECIDE=gql`mutation DecideIssue($reviewId:ID!,$issueIndex:Int!,$decision:String!,$note:String){
  decideReviewIssue(reviewId:$reviewId,issueIndex:$issueIndex,decision:$decision,note:$note){id}
}`;

function EvidenceCard({source}){
  return <div className="ai-evidence" key={source.id}>
    <div className="ai-evidence-title"><span className="ai-source-id">{source.id}</span><strong>{source.title}</strong><small>{Math.round(source.score*100)}% match</small></div>
    <p>{source.text}</p>
    {source.sourceUrl.startsWith('https://')?<a href={source.sourceUrl} target="_blank" rel="noopener noreferrer">Read source ↗</a>:<small>Internal DevPilot knowledge base</small>}
  </div>;
}
function IssueCard({issue,evidence,onDecision,deciding}){
  const selected=evidence.filter(e=>issue.citationIds.includes(e.id));
  return <article className="ai-issue">
    <div className="ai-issue-head"><h4>{issue.title}</h4><span className={'ai-severity '+issue.severity}>{issue.severity}</span></div>
    <p>{issue.explanation}</p>
    <div className="ai-suggestion"><b>Suggested fix</b><p>{issue.suggestion}</p></div>
    <details><summary>View supporting evidence ({selected.length})</summary>{selected.map(e=><EvidenceCard key={e.id} source={e}/>)}</details>
    <div className="ai-decision">
      <span>Human decision: <strong>{issue.decision}</strong></span>
      {issue.decision==='pending'&&<>
        <button type="button" onClick={()=>onDecision(issue.index,'accepted')} disabled={deciding}>Accept</button>
        <button type="button" className="ai-reject" onClick={()=>onDecision(issue.index,'rejected')} disabled={deciding}>Reject</button>
      </>}
    </div>
    {issue.decisionNote&&<p className="ai-decision-note">{issue.decisionNote}</p>}
  </article>;
}
const dateText=value=>new Date(value).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'});

export default function AIReviewPage({currentUser=null,client}){
  const [projectId,setProjectId]=useState('');
  const [draftId,setDraftId]=useState('');
  const [reviewId,setReviewId]=useState('');
  const [notice,setNotice]=useState('');
  const [decisionBusy,setDecisionBusy]=useState(false);
  const {data:projectsData,loading:projectsLoading,error:projectsError}=useQuery(PROJECTS,{client,skip:!currentUser});
  const projects=projectsData?.myProjects||[];
  useEffect(()=>{if(projects.length&&!projects.some(p=>p.id===projectId))setProjectId(projects[0].id);},[projects,projectId]);
  const {data:draftsData,loading:draftsLoading,error:draftsError}=useQuery(DRAFTS,{client,skip:!projectId,variables:{projectId},fetchPolicy:'network-only'});
  const drafts=draftsData?.draftHistory||[];
  useEffect(()=>{if(drafts.length&&!drafts.some(d=>d.id===draftId))setDraftId(drafts[0].id);},[drafts,draftId]);
  const {data:historyData,error:historyError,refetch:refetchHistory}=useQuery(HISTORY,{client,skip:!projectId,variables:{projectId},fetchPolicy:'network-only'});
  const history=historyData?.reviewHistory||[];
  const active=history.find(r=>r.id===reviewId)||history[0]||null;
  const [reviewDraft,{loading:reviewing}]=useMutation(REVIEW,{client});
  const [decide]=useMutation(DECIDE,{client});

  async function startReview(){
    if(!draftId)return;
    setNotice('');
    try{
      const {data}=await reviewDraft({variables:{draftId}});
      const outcome=data.reviewDraft;
      if(outcome.status==='complete'){
        await refetchHistory();setReviewId(outcome.review.id);
        setNotice('Review completed, validated, and saved. Check each citation before accepting feedback.');
      }else setNotice(outcome.reason||('Review status: '+outcome.status));
    }catch(err){setNotice(err.message||'Review failed.');}
  }
  async function recordDecision(index,decision){
    if(!active)return;
    setDecisionBusy(true);setNotice('');
    try{
      await decide({variables:{reviewId:active.id,issueIndex:index,decision,note:''}});
      await refetchHistory();setReviewId(active.id);
    }catch(err){setNotice(err.message);}
    finally{setDecisionBusy(false);}
  }
  const selectedDraft=drafts.find(d=>d.id===draftId);
  return <main className="ai-page">
    <div className="ai-backdrop" aria-hidden="true"/>
    <div className="ai-content">
      <header className="ai-topline"><span className="ai-brand"><span className="ai-brand-icon">D</span> DEV<span>PILOT</span></span><span className="ai-version">COMP308 · FINAL PROJECT</span></header>
      <section className="ai-hero"><div className="ai-kicker"><span className="ai-kicker-dot"/> RAG + HUMAN-IN-THE-LOOP</div>
        <h1>Review with <em>evidence.</em></h1>
        <p>Evaluate real submitted drafts against our engineering knowledge base. AI findings are validated, cited, saved to MongoDB, and require your judgement.</p>
        <span className="ai-status"><span className="ai-status-dot"/> Retrieval → Model → JSON validation → Reflection → Human decision</span>
      </section>
      <div className="ai-layout">
        <section className="ai-panel ai-editor">
          <div className="ai-panel-top"><div><span className="ai-eyebrow">SUBMITTED DRAFTS</span><h2>Run grounded review</h2></div><span className="ai-small-pill">Real Ollama model</span></div>
          {projectsError&&<p role="alert" className="ai-alert">{projectsError.message}</p>}
          <label className="ai-label" htmlFor="review-project">Select your project</label>
          <select id="review-project" value={projectId} onChange={e=>{setProjectId(e.target.value);setDraftId('');setReviewId('');setNotice('');}} disabled={projectsLoading||reviewing}>
            {!projects.length&&<option value="">No projects yet</option>}
            {projects.map(p=><option value={p.id} key={p.id}>{p.title}</option>)}
          </select>
          <label className="ai-label ai-spaced" htmlFor="review-draft">Select a saved implementation draft</label>
          <select id="review-draft" value={draftId} onChange={e=>setDraftId(e.target.value)} disabled={!projectId||draftsLoading||reviewing}>
            {!drafts.length&&<option value="">Submit a draft in Projects first</option>}
            {drafts.map(d=><option value={d.id} key={d.id}>{d.title} · {dateText(d.createdAt)}</option>)}
          </select>
          {draftsError&&<p role="alert" className="ai-alert">{draftsError.message}</p>}
          <div className="ai-label-row"><label className="ai-label">Draft preview (read only)</label><span>{selectedDraft?.description.length||0} characters</span></div>
          <pre className="ai-draft-preview">{selectedDraft?.description||'Create a project and submit an implementation draft in the Projects workspace first.'}</pre>
          <div className="ai-submit-row"><span className="ai-privacy">This sends your saved draft to the locally configured Ollama model. No simulated results.</span>
            <button type="button" onClick={startReview} disabled={!draftId||reviewing}>{reviewing?'Retrieving + reviewing…':'Run AI Review'}</button>
          </div>
          {notice&&<p className="ai-notice" role="status">{notice}</p>}
          <p className="ai-user">Signed in as {currentUser?.username}</p>
        </section>
        <aside className="ai-side">
          <section className="ai-panel ai-ready"><span className="ai-eyebrow">REVIEW HISTORY</span><h2>Saved decisions</h2>
            <p>Past generated reviews are stored in the Reviews database and remain visible after refresh.</p>
            {historyError&&<p role="alert" className="ai-alert">{historyError.message}</p>}
            {!history.length?<p className="ai-muted">No generated reviews for this project yet.</p>:<div className="ai-history">{history.map(r=><button type="button" key={r.id} className={active?.id===r.id?'active':''} onClick={()=>setReviewId(r.id)}><strong>{r.draftTitle}</strong><small>{dateText(r.createdAt)} · {r.issues.length} findings</small></button>)}</div>}
          </section>
          <section className="ai-panel ai-capabilities"><span className="ai-eyebrow">REVIEW GUARANTEES</span><div className="ai-features">
            <div className="ai-feature"><span className="ai-feature-icon">⌕</span><div><strong>Vector retrieval</strong><small>Document chunks and scored evidence</small></div></div>
            <div className="ai-feature"><span className="ai-feature-icon">{'{}'}</span><div><strong>Structured output</strong><small>Schema + citation validation; one retry</small></div></div>
            <div className="ai-feature"><span className="ai-feature-icon">✓</span><div><strong>Human ownership</strong><small>Accept or reject every finding</small></div></div>
          </div></section>
        </aside>
      </div>
      {active&&<section className="ai-panel ai-results" aria-label="AI review results">
        <span className="ai-eyebrow">VALIDATED REVIEW RESULT</span><div className="ai-result-title"><h2>{active.draftTitle}</h2><span>{Math.round(active.confidence*100)}% model confidence</span></div>
        <p>{active.summary}</p>
        <div className="ai-result-meta"><span>Model: {active.model}</span><span>Retriever: {active.retrievalMode}</span><span>Validation attempts: {active.reflectionAttempts}</span><span>Sources: {active.evidence.length}</span></div>
        <h3>Findings ({active.issues.length})</h3><div className="ai-issue-grid">{active.issues.map(issue=><IssueCard key={issue.index} issue={issue} evidence={active.evidence} onDecision={recordDecision} deciding={decisionBusy}/>)}</div>
        <p className="ai-caution">AI-generated suggestions may be incorrect. Citations show retrieved sources; inspect applicability before accepting a finding.</p>
      </section>}
      <footer className="ai-footer">DevPilot · COMP308 Final Group Project <span>Federated remote: <code>aiReview/AIReviewPage</code></span></footer>
    </div>
  </main>;
}
