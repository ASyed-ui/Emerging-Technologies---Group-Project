import express from 'express';
import session from 'express-session';
import MongoStore from 'connect-mongo';
import mongoose from 'mongoose';
import {ApolloServer} from '@apollo/server';
import {expressMiddleware} from '@as-integrations/express5';
import {buildSubgraphSchema} from '@apollo/subgraph';
import {typeDefs,createResolvers} from './schema.js';
import {buildReviewEngine} from './engine.js';
import {config,validateConfig} from './config.js';

async function main(){
  validateConfig();
  await mongoose.connect(config.reviewsUri);
  const reviewEngine=await buildReviewEngine({
    ollamaUrl:config.ollamaUrl,chatModel:config.chatModel,embeddingModel:config.embeddingModel
  });
  const app=express();app.disable('x-powered-by');app.set('trust proxy',1);
  app.use(session({
    name:config.cookieName,secret:config.secret,resave:false,saveUninitialized:false,
    store:MongoStore.create({mongoUrl:config.authUri,collectionName:'sessions',ttl:Math.ceil(config.maxAge/1000)}),
    cookie:{path:'/',httpOnly:true,secure:config.secure,sameSite:'lax',maxAge:config.maxAge}
  }));
  const apollo=new ApolloServer({schema:buildSubgraphSchema([{typeDefs,resolvers:createResolvers(reviewEngine)}]),introspection:true});
  await apollo.start();
  app.get('/health',(_req,res)=>res.json({service:'reviews',ok:mongoose.connection.readyState===1}));
  app.use('/graphql',express.json({limit:'1mb'}),expressMiddleware(apollo,{context:async({req})=>({req,config})}));
  app.listen(config.port,config.host,()=>console.log('Review subgraph http://'+config.host+':'+config.port+'/graphql'));
}
main().catch(err=>{console.error('Review Service startup failed:',err);process.exitCode=1;});
