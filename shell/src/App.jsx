import React,{Suspense,useEffect,useState} from 'react';
import {gql} from '@apollo/client';
import {useMutation,useQuery} from '@apollo/client/react';
import {client} from './client.js';

const ProjectsPage=React.lazy(()=>import('projects/ProjectsPage'));
const AIReviewPage=React.lazy(()=>import('aiReview/AIReviewPage'));
const CURRENT_USER=gql`query CurrentUser {currentUser {id username email role}}`;
const LOGIN=gql`mutation Login($email:String!,$password:String!){login(email:$email,password:$password){id username email role}}`;
const REGISTER=gql`mutation Register($username:String!,$email:String!,$password:String!){register(username:$username,email:$email,password:$password){id username email role}}`;
const LOGOUT=gql`mutation Logout {logout}`;

function routeFromHash(){const route=window.location.hash.replace(/^#/,'');return ['/projects','/ai-review'].includes(route)?route:'/projects';}
function RemoteErrorBoundary({children}){
  // This wrapper delegates render-failure display to a class-boundary implementation.
  return <RemoteBoundary>{children}</RemoteBoundary>;
}
class RemoteBoundary extends React.Component{
  constructor(props){super(props);this.state={error:null};}
  static getDerivedStateFromError(error){return {error};}
  render(){return this.state.error?<section className="dp-panel dp-alert"><h2>Micro-frontend unavailable</h2><p>{this.state.error.message}</p><p>Build both remotes, then start their preview servers on ports 3001 and 3002.</p></section>:this.props.children;}
}
function AuthForm({onAuthenticated}){
  const [mode,setMode]=useState('login');
  const [username,setUsername]=useState('');const [email,setEmail]=useState('');const [password,setPassword]=useState('');
  const [login,{loading:logging}]=useMutation(LOGIN,{client});
  const [register,{loading:registering}]=useMutation(REGISTER,{client});
  const [error,setError]=useState('');
  async function submit(event){
    event.preventDefault();setError('');
    try{
      if(mode==='login')await login({variables:{email,password}});
      else await register({variables:{username,email,password}});
      setPassword('');await client.clearStore();await onAuthenticated();
    }catch(err){setError(err.message||'Authentication failed.');}
  }
  return <section className="dp-auth dp-panel" aria-labelledby="auth-title">
    <div className="dp-eyebrow">DEV TEAM WORKSPACE</div>
    <h1 id="auth-title">Build better, <span>together.</span></h1>
    <p className="dp-muted">Track feature ideas, submit implementation drafts and get citation-backed AI review.</p>
    <div className="dp-tabs" role="group" aria-label="Authentication mode">
      <button type="button" aria-pressed={mode==='login'} onClick={()=>{setMode('login');setError('');}}>Sign in</button>
      <button type="button" aria-pressed={mode==='register'} onClick={()=>{setMode('register');setError('');}}>Create account</button>
    </div>
    <form onSubmit={submit} className="dp-form">
      {mode==='register'&&<label>Username<input required minLength={3} maxLength={40} value={username} onChange={e=>setUsername(e.target.value)} autoComplete="username"/></label>}
      <label>Email address<input required type="email" value={email} onChange={e=>setEmail(e.target.value)} autoComplete="email"/></label>
      <label>Password<input required type="password" minLength={mode==='register'?10:1} value={password} onChange={e=>setPassword(e.target.value)} autoComplete={mode==='login'?'current-password':'new-password'}/></label>
      {error&&<p className="dp-error" role="alert">{error}</p>}
      <button className="dp-primary" type="submit" disabled={logging||registering}>{logging||registering?'Please wait…':mode==='login'?'Sign in to DevPilot':'Create account'}</button>
    </form>
    <p className="dp-footnote">Secure sessions are stored in MongoDB. Your browser receives an HTTP-only cookie.</p>
  </section>;
}
export default function App(){
  const [route,setRoute]=useState(routeFromHash);
  const {data,loading,error,refetch}=useQuery(CURRENT_USER,{client,fetchPolicy:'network-only'});
  const [logout,{loading:loggingOut}]=useMutation(LOGOUT,{client});
  const [authMessage,setAuthMessage]=useState('');
  const user=data?.currentUser??null;
  useEffect(()=>{const listener=()=>setRoute(routeFromHash());window.addEventListener('hashchange',listener);return ()=>window.removeEventListener('hashchange',listener);},[]);
  async function signOut(){setAuthMessage('');try{await logout();await client.clearStore();await refetch();window.location.hash='/projects';}catch(e){setAuthMessage(e.message);}}
  return <div className="dp-app">
    <header className="dp-header"><a className="dp-logo" href="#/projects"><span className="dp-logo-mark">D</span>Dev<span>Pilot</span></a>
      <div className="dp-header-right"><span className="dp-milestone">COMP308 · FINAL PROJECT</span>{user&&<span className="dp-identity">{user.username} <small>({user.role})</small></span>}{user&&<button className="dp-outline" type="button" onClick={signOut} disabled={loggingOut}>Sign out</button>}</div>
    </header>
    {loading?<main className="dp-center">Checking your secure session…</main>:
      error?<main className="dp-panel dp-alert"><h2>Connection unavailable</h2><p>{error.message}</p><p>Start MongoDB and the four GraphQL services, then refresh.</p><button onClick={()=>refetch()}>Try again</button></main>:
      !user?<main className="dp-auth-container min-h-screen"><AuthForm onAuthenticated={refetch}/></main>:
      <><nav className="dp-nav flex flex-wrap" aria-label="DevPilot navigation"><a aria-current={route==='/projects'?'page':undefined} href="#/projects">Projects workspace</a><a aria-current={route==='/ai-review'?'page':undefined} href="#/ai-review">Grounded AI Review</a></nav>
        {authMessage&&<p className="dp-error" role="alert">{authMessage}</p>}
        <RemoteErrorBoundary key={route}><Suspense fallback={<main className="dp-center">Loading the {route==='/projects'?'Projects':'AI Review'} remote…</main>}>
          {route==='/projects'?<ProjectsPage currentUser={user} client={client}/>:<AIReviewPage currentUser={user} client={client}/>}
        </Suspense></RemoteErrorBoundary>
      </>}
    <footer className="dp-global-footer">DevPilot · Federated Dev Collaboration Platform <span>Software Engineering Technology · Final Project</span></footer>
  </div>;
}
