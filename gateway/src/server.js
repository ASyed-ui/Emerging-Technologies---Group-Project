import dotenv from 'dotenv';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import express from 'express';
import cors from 'cors';
import { ApolloServer } from '@apollo/server';
import { expressMiddleware } from '@as-integrations/express5';
import { ApolloGateway, IntrospectAndCompose, RemoteGraphQLDataSource } from '@apollo/gateway';

dotenv.config({path:fileURLToPath(new URL('../../.env', import.meta.url))});
const port=Number(process.env.GATEWAY_PORT||4000);
const origin=process.env.SHELL_ORIGIN||'http://localhost:3000';
const graphqlUrl=value=>value.trim().replace(/\/+$/,'').replace(/\/graphql$/,'')+'/graphql';
const authUrl=graphqlUrl(process.env.AUTH_URL||'http://127.0.0.1:4001');
const projectsUrl=graphqlUrl(process.env.PROJECTS_URL||'http://127.0.0.1:4002');
const reviewsUrl=graphqlUrl(process.env.REVIEWS_URL||'http://127.0.0.1:4003');

class SessionForwardingDataSource extends RemoteGraphQLDataSource {
  willSendRequest({request,context}) {
    if(context.clientCookie)request.http.headers.set('cookie',context.clientCookie);
  }
  didReceiveResponse({response,context}) {
    // The Auth subgraph sets/deletes the browser's HTTP-only session cookie.
    // Pass Set-Cookie through the Gateway without exposing tokens to JavaScript.
    const headers=response.http?.headers;
    const cookies=typeof headers?.getSetCookie==='function' ? headers.getSetCookie() : [];
    const setCookies=cookies.length ? cookies : (headers?.get('set-cookie')?[headers.get('set-cookie')]:[]);
    for(const cookie of setCookies)context.res.append('Set-Cookie',cookie);
    return response;
  }
}
async function main(){
  const gateway=new ApolloGateway({supergraphSdl:new IntrospectAndCompose({subgraphs:[
    {name:'auth',url:authUrl}, {name:'projects',url:projectsUrl}, {name:'reviews',url:reviewsUrl}
  ]}),buildService:({url})=>new SessionForwardingDataSource({url})});
  const apollo=new ApolloServer({gateway, introspection:true});
  await apollo.start();
  const app=express();app.disable('x-powered-by');
  app.use(cors({origin,credentials:true}));
  app.get('/health',(_req,res)=>res.json({service:'gateway',ok:true}));
  app.use('/graphql',express.json({limit:'1mb'}),expressMiddleware(apollo,{context:async({req,res})=>({clientCookie:req.headers.cookie||'',res})}));
  app.listen(port,process.env.HOST||'127.0.0.1',()=>console.log(`Apollo Gateway http://localhost:${port}/graphql`));
}
main().catch(err=>{console.error('Gateway startup failed:',err);process.exitCode=1;});
