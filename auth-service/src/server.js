import express from 'express';
import session from 'express-session';
import MongoStore from 'connect-mongo';
import mongoose from 'mongoose';
import { ApolloServer } from '@apollo/server';
import { expressMiddleware } from '@as-integrations/express5';
import { buildSubgraphSchema } from '@apollo/subgraph';
import { typeDefs, resolvers } from './schema.js';
import { config, validateConfig } from './config.js';

async function main() {
  validateConfig();
  await mongoose.connect(config.mongoAuthUri);
  await mongoose.connection.db.collection('users').createIndex({email: 1},{unique: true});
  await mongoose.connection.db.collection('users').createIndex({username: 1},{unique: true});
  const app = express();
  app.disable('x-powered-by');app.set('trust proxy',1);
  app.use(session({
    name: config.cookieName,
    secret: config.secret,
    resave: false, saveUninitialized: false,
    store: MongoStore.create({mongoUrl:config.mongoAuthUri, collectionName:'sessions', ttl:Math.ceil(config.maxAge / 1000)}),
    cookie: {httpOnly:true, secure:config.secure, sameSite:'lax', path:'/', maxAge:config.maxAge}
  }));
  const server = new ApolloServer({schema:buildSubgraphSchema([{typeDefs,resolvers}]), introspection:true});
  await server.start();
  app.get('/health', (_req,res) => res.json({service:'auth',ok:mongoose.connection.readyState===1}));
  app.use('/graphql', express.json({limit:'1mb'}), expressMiddleware(server, {context:async ({req,res})=>({req,res,cookieName:config.cookieName,secure:config.secure})}));
  app.listen(config.port, config.host, () => console.log(`Auth subgraph http://${config.host}:${config.port}/graphql`));
}
main().catch(err => {console.error('Auth Service startup failed:',err);process.exitCode=1;});
