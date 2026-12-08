import express from 'express';
import session from 'express-session';
import MongoStore from 'connect-mongo';
import mongoose from 'mongoose';
import { ApolloServer } from '@apollo/server';
import { expressMiddleware } from '@as-integrations/express5';
import { buildSubgraphSchema } from '@apollo/subgraph';
import { typeDefs,resolvers } from './schema.js';
import {config,validateConfig} from './config.js';

async function main(){
  validateConfig();
  await mongoose.connect(config.projectsUri);
  const app=express();app.disable('x-powered-by');app.set('trust proxy',1);
  // Independently validates incoming signed session cookie against the SAME Mongo store.
  // Auth decisions remain in this service; gateway merely forwards the raw Cookie header.
  app.use(session({name:config.cookieName,secret:config.secret,resave:false,saveUninitialized:false,
    store:MongoStore.create({mongoUrl:config.authUri,collectionName:'sessions',ttl:Math.ceil(config.maxAge/1000)}),
    cookie:{path:'/',httpOnly:true,secure:config.secure,sameSite:'lax',maxAge:config.maxAge}
  }));
  const server=new ApolloServer({schema:buildSubgraphSchema([{typeDefs,resolvers}]),introspection:true});
  await server.start();
  app.get('/health',(_req,res)=>res.json({service:'projects',ok:mongoose.connection.readyState===1}));
  app.use('/graphql',express.json({limit:'1mb'}),expressMiddleware(server,{context:async({req})=>({req})}));
  app.listen(config.port,config.host,()=>console.log(`Projects subgraph http://${config.host}:${config.port}/graphql`));
}
main().catch(err=>{console.error('Projects Service startup failed:',err);process.exitCode=1;});
